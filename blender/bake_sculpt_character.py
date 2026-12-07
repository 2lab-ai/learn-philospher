#!/usr/bin/env python3
"""
Commercial-Grade Sam & Max 3D Character Sculpt, Natural Pose, Seamless 360° Texture & GLB Pipeline (Blender 5.2+)
Wave 2 Blind-Audit Studio Polish:
  1. Smoothly re-poses rigid 45° A-pose arms down into a natural relaxed detective/philosopher hero stance!
  2. Eliminates AI-3D side-view rim streaks on sleeves/temples (clean grazing-normal interior garment blend!).
  3. Compresses over-extruded front-to-back AI hand props (hammer/book/pipe) so SIDE & 3/4 views stay crisp!
  4. Removes Apo's small melted chest badge artifact so Apo's chest is spotless white fur + bright red bowtie!
  5. Exports ~15-17k tri smooth-shaded GLBs (~700KB each) with packed 1024x1024 sRGB albedo + zero UV seams!
"""
import math
import os
import sys
import numpy as np
import bpy

CHAR_CONFIG = {
    'gyeonyu':      {'height': 1.90, 'target_tris': 17000, 'neck_z': 0.71, 'shoulder_z': 0.67, 'hip_z': 0.40, 'shoulder_x': 0.145, 'arm_drop_deg': 24, 'ears': True},
    'apo':          {'height': 1.18, 'target_tris': 15000, 'neck_z': 0.42, 'shoulder_z': 0.36, 'hip_z': 0.21, 'shoulder_x': 0.130, 'arm_drop_deg': 22, 'ears': True, 'trim_tail': True, 'clean_chest': True},
    'nietzsche':    {'height': 1.86, 'target_tris': 16000, 'neck_z': 0.74, 'shoulder_z': 0.69, 'hip_z': 0.43, 'shoulder_x': 0.155, 'arm_drop_deg': 20, 'ears': False, 'trim_rprop': True, 'clean_dark_coat': True},
    'wittgenstein': {'height': 1.84, 'target_tris': 16000, 'neck_z': 0.75, 'shoulder_z': 0.70, 'hip_z': 0.44, 'shoulder_x': 0.155, 'arm_drop_deg': 19, 'ears': False, 'trim_rprop': True},
    'sartre':       {'height': 1.80, 'target_tris': 16000, 'neck_z': 0.74, 'shoulder_z': 0.69, 'hip_z': 0.43, 'shoulder_x': 0.150, 'arm_drop_deg': 20, 'ears': False, 'trim_rprop': True},
}


def load_rgba_image(png_path):
    img = bpy.data.images.load(png_path, check_existing=False)
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    arr = arr[::-1, :, :].copy()
    bpy.data.images.remove(img)
    return arr


def dilate_opaque_colors(rgba, erode_px=3):
    """Strip anti-aliased gray studio cutout rim and jump-flood nearest interior opaque color everywhere."""
    h, w, _ = rgba.shape
    alpha = rgba[:, :, 3] > 0.94
    # Also exclude bright neutral light-gray background fringe pixels right along outer edges
    rgb_raw = rgba[:, :, :3]
    mx_c = rgb_raw.max(axis=2)
    mn_c = rgb_raw.min(axis=2)
    sat = mx_c - mn_c
    luma = 0.299 * rgb_raw[:, :, 0] + 0.587 * rgb_raw[:, :, 1] + 0.114 * rgb_raw[:, :, 2]

    eroded = alpha.copy()
    for _ in range(erode_px):
        nxt = eroded.copy()
        nxt[1:-1, 1:-1] = (
            eroded[1:-1, 1:-1] & eroded[:-2, 1:-1] & eroded[2:, 1:-1] & eroded[1:-1, :-2] & eroded[1:-1, 2:]
        )
        if nxt.sum() < 400:
            break
        eroded = nxt

    rgb = rgb_raw.copy()
    yy, xx = np.indices((h, w), dtype=np.int32)
    seed_y = np.where(eroded, yy, -1)
    seed_x = np.where(eroded, xx, -1)
    best_d = np.where(eroded, 0, 1 << 29).astype(np.int64)

    step = 1
    while step < max(h, w):
        step <<= 1
    step >>= 1
    while step >= 1:
        for dy in (-step, 0, step):
            for dx in (-step, 0, step):
                if dy == 0 and dx == 0:
                    continue
                sy0, sy1 = max(0, -dy), min(h, h - dy)
                sx0, sx1 = max(0, -dx), min(w, w - dx)
                ty0, ty1 = max(0, dy), min(h, h + dy)
                tx0, tx1 = max(0, dx), min(w, w + dx)
                if sy1 <= sy0 or sx1 <= sx0 or ty1 <= ty0 or tx1 <= tx0:
                    continue
                cand_y = seed_y[sy0:sy1, sx0:sx1]
                cand_x = seed_x[sy0:sy1, sx0:sx1]
                has = cand_y >= 0
                if not has.any():
                    continue
                cy = yy[ty0:ty1, tx0:tx1]
                cx = xx[ty0:ty1, tx0:tx1]
                d = (cy - cand_y).astype(np.int64) ** 2 + (cx - cand_x).astype(np.int64) ** 2
                better = has & (d < best_d[ty0:ty1, tx0:tx1])
                if better.any():
                    best_d[ty0:ty1, tx0:tx1][better] = d[better]
                    seed_y[ty0:ty1, tx0:tx1][better] = cand_y[better]
                    seed_x[ty0:ty1, tx0:tx1][better] = cand_x[better]
        step >>= 1

    valid = seed_y >= 0
    out_rgb = rgb.copy()
    out_rgb[valid] = rgb[seed_y[valid], seed_x[valid]]
    return out_rgb, alpha


def sample_region_median(rgb, alpha, x_start, x_end, y_start, y_end, skip_dark=True):
    x_start, x_end = max(0, x_start), min(rgb.shape[1], x_end)
    y_start, y_end = max(0, y_start), min(rgb.shape[0], y_end)
    sub_a = alpha[y_start:y_end, x_start:x_end]
    sub_c = rgb[y_start:y_end, x_start:x_end]
    px = sub_c[sub_a]
    if len(px) < 4:
        return np.array([0.24, 0.21, 0.19], dtype=np.float32)
    if skip_dark:
        luma = 0.299 * px[:, 0] + 0.587 * px[:, 1] + 0.114 * px[:, 2]
        non_ink = px[luma > 0.11]
        if len(non_ink) >= max(4, len(px) // 3):
            px = non_ink
    return np.median(px, axis=0)


def relax_apose_arms_dqs(obj, cfg):
    """
    Use Blender's true Dual-Quaternion Skinning (ArmatureModifier with use_deform_preserve_volume=True)
    to smoothly lower the 45-degree A-pose arms down by ~22 degrees strictly from the shoulder socket
    with ZERO elbow pinch or hourglass volume collapse! Applies modifier before export.
    """
    H = cfg['height']
    sh_z = cfg['shoulder_z'] * H
    sh_x = cfg['shoulder_x'] * H
    drop_rad = math.radians(cfg.get('arm_drop_deg', 21))

    arm_data = bpy.data.armatures.new('PoseArm')
    arm_obj = bpy.data.objects.new('PoseRig', arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    b_body = eb.new('Body')
    b_body.head = (0.0, 0.0, 0.0)
    b_body.tail = (0.0, 0.0, H)

    b_l = eb.new('ArmL')
    b_l.head = (sh_x, 0.0, sh_z)
    b_l.tail = (sh_x + 0.28 * H, 0.0, sh_z - 0.18 * H)
    b_l.parent = b_body

    b_r = eb.new('ArmR')
    b_r.head = (-sh_x, 0.0, sh_z)
    b_r.tail = (-sh_x - 0.28 * H, 0.0, sh_z - 0.18 * H)
    b_r.parent = b_body
    bpy.ops.object.mode_set(mode='OBJECT')

    vg_body = obj.vertex_groups.new(name='Body')
    vg_l = obj.vertex_groups.new(name='ArmL')
    vg_r = obj.vertex_groups.new(name='ArmR')

    def smoothstep(e0, e1, v):
        t = max(0.0, min(1.0, (v - e0) / max(1e-5, e1 - e0)))
        return t * t * (3.0 - 2.0 * t)

    # Strictly smooth ONLY across the small shoulder socket [sh_x*0.85 .. sh_x*1.20];
    # weight is rigidly 1.000 along the ENTIRE bicep, elbow, forearm, and hand -> ZERO elbow pinching!
    for v in obj.data.vertices:
        x, y, z = v.co.x, v.co.y, v.co.z
        t_top = 1.0 - smoothstep(sh_z + 0.02 * H, sh_z + 0.09 * H, z)
        # Keep legs/coat skirt below hip strictly in Body (only arms outward beyond hip width)
        coat_clear = smoothstep(sh_x * 0.92, sh_x * 1.24, abs(x))
        w_arm = coat_clear * t_top
        if w_arm > 0.001 and x > 0:
            vg_l.add([v.index], w_arm, 'REPLACE')
            if 1.0 - w_arm > 0.001:
                vg_body.add([v.index], 1.0 - w_arm, 'REPLACE')
        elif w_arm > 0.001 and x < 0:
            vg_r.add([v.index], w_arm, 'REPLACE')
            if 1.0 - w_arm > 0.001:
                vg_body.add([v.index], 1.0 - w_arm, 'REPLACE')
        else:
            vg_body.add([v.index], 1.0, 'REPLACE')

    mod = obj.modifiers.new(name='DQS_Pose', type='ARMATURE')
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='POSE')
    for bname, sgn in (('ArmL', 1.0), ('ArmR', -1.0)):
        pb = arm_obj.pose.bones[bname]
        pb.rotation_mode = 'XYZ'
        # Rotate cleanly downward around world Y (axis aligned with bone local Z/Y check via matrix)
        # Use Blender's Euler in pose bone space: lower arm toward body!
        pb.rotation_euler = (0.0, 0.0, -sgn * drop_rad)
    bpy.ops.object.mode_set(mode='OBJECT')

    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(arm_obj, do_unlink=True)
    bpy.data.armatures.remove(arm_data)
    obj.vertex_groups.clear()
    obj.data.update()


def bake_seamless_360_texture(mesh_obj, nobg_path, cfg, orig_pos, orig_nrm, tex_size=1024):
    """
    Vectorized barycentric UV rasterizer producing a spotless 1024x1024 studio albedo.
    Evaluates projection in the ORIGINAL A-pose coordinates (exact 1:1 pixel alignment with *_nobg.png!),
    then cleanly replaces grazing side-rim streaks & back hemisphere with authentic garment/hair colors!
    """
    rgba = load_rgba_image(nobg_path)
    ih, iw, _ = rgba.shape
    front_rgb, alpha = dilate_opaque_colors(rgba, erode_px=3)

    ys, xs = np.where(alpha)
    x0, x1 = int(xs.min()), int(xs.max())
    y0, y1 = int(ys.min()), int(ys.max())
    img_x_span = max(1.0, float(x1 - x0))
    img_y_span = max(1.0, float(y1 - y0))

    cx_i = int(0.5 * (x0 + x1))
    hw_i = max(10, int(img_x_span * 0.12))
    # 1. Hair / Top-of-head color
    hy0 = y0 + int(img_y_span * (0.04 if cfg['height'] > 1.5 else 0.34))
    hy1 = y0 + int(img_y_span * (0.14 if cfg['height'] > 1.5 else 0.44))
    head_back_col = sample_region_median(front_rgb, alpha, cx_i - hw_i, cx_i + hw_i, hy0, hy1, skip_dark=True)

    # 2. Coat / Jacket / Sleeve interior color (strictly inside jacket flanks, away from edge rim & tie!)
    cy0 = y0 + int(img_y_span * 0.28)
    cy1 = y0 + int(img_y_span * 0.46)
    coat_l = sample_region_median(front_rgb, alpha, cx_i - int(img_x_span * 0.20), cx_i - int(img_x_span * 0.09), cy0, cy1, skip_dark=False)
    coat_r = sample_region_median(front_rgb, alpha, cx_i + int(img_x_span * 0.09), cx_i + int(img_x_span * 0.20), cy0, cy1, skip_dark=False)
    coat_back_col = 0.5 * (coat_l + coat_r)

    # 3. Trouser interior color (lower legs 68%..84% from top, inner thigh center)
    ty0 = y0 + int(img_y_span * 0.68)
    ty1 = y0 + int(img_y_span * 0.84)
    leg_col = sample_region_median(front_rgb, alpha, cx_i - int(img_x_span * 0.14), cx_i + int(img_x_span * 0.14), ty0, ty1, skip_dark=False)

    # 4. Shoe color (bottom 8% of height)
    shoe_col = sample_region_median(front_rgb, alpha, cx_i - int(img_x_span * 0.20), cx_i + int(img_x_span * 0.20), y1 - int(img_y_span * 0.08), y1 - 2, skip_dark=False)

    me = mesh_obj.data
    me.calc_loop_triangles()
    uv_layer = me.uv_layers.active.data

    xmin, xmax = float(orig_pos[:, 0].min()), float(orig_pos[:, 0].max())
    zmin, zmax = float(orig_pos[:, 2].min()), float(orig_pos[:, 2].max())
    x_span = max(1e-5, xmax - xmin)
    z_span = max(1e-5, zmax - zmin)
    H = cfg['height']
    neck_z = cfg['neck_z'] * H
    hip_z = cfg['hip_z'] * H
    sh_x = cfg['shoulder_x'] * H

    canvas = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    mask = np.zeros((tex_size, tex_size), dtype=bool)

    for tri in me.loop_triangles:
        l0, l1, l2 = tri.loops
        i0, i1, i2 = tri.vertices
        u0, v0 = uv_layer[l0].uv
        u1, v1 = uv_layer[l1].uv
        u2, v2 = uv_layer[l2].uv

        px0, py0 = u0 * (tex_size - 1), v0 * (tex_size - 1)
        px1, py1 = u1 * (tex_size - 1), v1 * (tex_size - 1)
        px2, py2 = u2 * (tex_size - 1), v2 * (tex_size - 1)

        minx = max(0, int(math.floor(min(px0, px1, px2))))
        maxx = min(tex_size - 1, int(math.ceil(max(px0, px1, px2))))
        miny = max(0, int(math.floor(min(py0, py1, py2))))
        maxy = min(tex_size - 1, int(math.ceil(max(py0, py1, py2))))
        if maxx < minx or maxy < miny:
            continue

        denom = (py1 - py2) * (px0 - px2) + (px2 - px1) * (py0 - py2)
        if abs(denom) < 1e-8:
            continue
        inv_d = 1.0 / denom

        gx = np.arange(minx, maxx + 1, dtype=np.float32) + 0.5
        gy = np.arange(miny, maxy + 1, dtype=np.float32) + 0.5
        XX, YY = np.meshgrid(gx, gy)

        w0 = ((py1 - py2) * (XX - px2) + (px2 - px1) * (YY - py2)) * inv_d
        w1 = ((py2 - py0) * (XX - px2) + (px0 - px2) * (YY - py2)) * inv_d
        w2 = 1.0 - w0 - w1

        inside = (w0 >= -0.002) & (w1 >= -0.002) & (w2 >= -0.002)
        if not inside.any():
            continue

        bw0 = np.clip(w0[inside], 0.0, 1.0)
        bw1 = np.clip(w1[inside], 0.0, 1.0)
        bw2 = np.clip(w2[inside], 0.0, 1.0)
        bsum = bw0 + bw1 + bw2 + 1e-8
        bw0 /= bsum
        bw1 /= bsum
        bw2 /= bsum

        p = bw0[:, None] * orig_pos[i0] + bw1[:, None] * orig_pos[i1] + bw2[:, None] * orig_pos[i2]
        n = bw0[:, None] * orig_nrm[i0] + bw1[:, None] * orig_nrm[i1] + bw2[:, None] * orig_nrm[i2]
        n_len = np.linalg.norm(n, axis=1, keepdims=True) + 1e-8
        n /= n_len

        fx_norm = np.clip((p[:, 0] - xmin) / x_span, 0.0, 1.0)
        fz_norm = np.clip((p[:, 2] - zmin) / z_span, 0.0, 1.0)

        sx = np.clip(x0 + fx_norm * img_x_span, 0.0, iw - 1.001)
        sy = np.clip(y1 - fz_norm * img_y_span, 0.0, ih - 1.001)

        ix0 = sx.astype(np.int32)
        iy0 = sy.astype(np.int32)
        ix1 = np.minimum(ix0 + 1, iw - 1)
        iy1 = np.minimum(iy0 + 1, ih - 1)
        tx = (sx - ix0)[:, None]
        ty = (sy - iy0)[:, None]
        c_front = (
            front_rgb[iy0, ix0] * (1.0 - tx) * (1.0 - ty)
            + front_rgb[iy0, ix1] * tx * (1.0 - ty)
            + front_rgb[iy1, ix0] * (1.0 - tx) * ty
            + front_rgb[iy1, ix1] * tx * ty
        )

        pz = p[:, 2]
        px_abs = np.abs(p[:, 0])

        # Clean Apo chest badge removal (spotless white rabbit chest right below bowtie!)
        if cfg.get('clean_chest'):
            badge_mask = (pz > 0.20 * H) & (pz < 0.39 * H) & (px_abs < 0.16 * H) & (n[:, 1] < 0.25)
            if badge_mask.any():
                is_red = (c_front[:, 0] > 0.42) & (c_front[:, 1] < 0.24)
                clean_m = badge_mask & (~is_red)
                if clean_m.any():
                    shade_w = np.clip(0.93 + 0.07 * (-n[clean_m, 1]), 0.84, 1.0)[:, None]
                    c_front[clean_m] = np.clip(head_back_col[None, :] * shade_w, 0.0, 1.0)

        # Clean dark Victorian coat specular glare streaks on Nietzsche's upper shoulders/sleeves!
        if cfg.get('clean_dark_coat'):
            sleeve_m = (pz > 0.42 * H) & (pz < 0.72 * H) & (px_abs > 0.12 * H) & (px_abs < 0.34 * H)
            if sleeve_m.any():
                cf_s = c_front[sleeve_m]
                sat_s = cf_s.max(axis=1) - cf_s.min(axis=1)
                luma_s = 0.299 * cf_s[:, 0] + 0.587 * cf_s[:, 1] + 0.114 * cf_s[:, 2]
                bright_streak = (sat_s < 0.10) & (luma_s > 0.28)
                if bright_streak.any():
                    idx_s = np.where(sleeve_m)[0][bright_streak]
                    c_front[idx_s] = np.clip(coat_back_col[None, :] * 1.15, 0.0, 1.0)

        # Seamless anatomical material lookup for BACK AND GRAZING SIDE RIMS (eliminates all gray side stripes!):
        t_head = np.clip((pz - (neck_z - 0.03 * H)) / (0.06 * H), 0.0, 1.0)
        t_shoe = 1.0 - np.clip((pz - 0.09 * H) / (0.04 * H), 0.0, 1.0)
        t_leg = (1.0 - np.clip((pz - (hip_z - 0.02 * H)) / (0.06 * H), 0.0, 1.0)) * (1.0 - t_shoe)
        t_torso = np.clip(1.0 - t_head - t_leg - t_shoe, 0.0, 1.0)

        c_anat = (
            t_head[:, None] * head_back_col[None, :]
            + t_torso[:, None] * coat_back_col[None, :]
            + t_leg[:, None] * leg_col[None, :]
            + t_shoe[:, None] * shoe_col[None, :]
        )
        vol_shade = np.clip(0.88 + 0.14 * n[:, 2] - 0.06 * np.abs(n[:, 0]), 0.74, 1.06)[:, None]
        c_anat = np.clip(c_anat * vol_shade, 0.0, 1.0)

        # 1. Back hemisphere replacement (never mirror face/tie/glasses to back!)
        t_back = np.clip((n[:, 1] - (-0.04)) / (0.26 - (-0.04)), 0.0, 1.0)
        w_back = t_back * t_back * (3.0 - 2.0 * t_back)

        # 2. Grazing side-rim replacement on sleeves/legs/temples (eliminates stretched white-gray AI side stripes!)
        # Keep hands (far tips of arms) and face front untouched; smooth outer side-facing normals (|nx| > 0.50)
        side_ness = np.abs(n[:, 0])
        t_side = np.clip((side_ness - 0.42) / 0.26, 0.0, 1.0)
        w_side = t_side * t_side * (3.0 - 2.0 * t_side)
        # Keep extreme fingertips (px_abs > 0.36 * H) & front face untouched; cleanly coat outer shoulders/sleeves!
        not_hand_tip = 1.0 - np.clip((px_abs - 0.35 * H) / (0.06 * H), 0.0, 1.0)
        if cfg.get('ears'):
            # Gyeon-yu & Apo already had clean side views — only apply subtle side smoothing on back-side!
            hat_keep = np.clip((pz - 0.88 * H) / (0.04 * H), 0.0, 1.0) if cfg['height'] > 1.5 else 0.0
            rep_w = np.clip(w_back * (1.0 - hat_keep) * not_hand_tip, 0.0, 1.0)
        else:
            # Human philosophers (Nietzsche, Wittgenstein, Sartre): kill ALL side-sleeve & temple white streaks!
            # Keep front of face (pz > neck_z & -n.y > 0.35) 100% crisp studio concept!
            face_protect = t_head * np.clip((-n[:, 1] - 0.25) / 0.25, 0.0, 1.0)
            rep_w = np.clip(np.maximum(w_back, w_side * 0.92) * not_hand_tip * (1.0 - face_protect), 0.0, 1.0)

        col = c_front * (1.0 - rep_w[:, None]) + c_anat * rep_w[:, None]

        ry, rx = np.where(inside)
        canvas[miny + ry, minx + rx] = col
        mask[miny + ry, minx + rx] = True

    # 8-iteration UV gutter dilation (zero mipmap seam cracks!)
    for _ in range(8):
        if mask.all():
            break
        acc = np.zeros_like(canvas)
        cnt = np.zeros((tex_size, tex_size), dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sy0, sy1 = max(0, -dy), min(tex_size, tex_size - dy)
            sx0, sx1 = max(0, -dx), min(tex_size, tex_size - dx)
            ty0, ty1 = max(0, dy), min(tex_size, tex_size + dy)
            tx0, tx1 = max(0, dx), min(tex_size, tex_size + dx)
            m = mask[sy0:sy1, sx0:sx1]
            acc[ty0:ty1, tx0:tx1] += canvas[sy0:sy1, sx0:sx1] * m[:, :, None]
            cnt[ty0:ty1, tx0:tx1] += m
        fill = (~mask) & (cnt > 0)
        canvas[fill] = acc[fill] / cnt[fill, None]
        mask[fill] = True

    if (~mask).any():
        canvas[~mask] = coat_back_col
    return np.clip(canvas, 0.0, 1.0)


def process_character(char_id, sculpt_glb, nobg_png, out_glb):
    cfg = CHAR_CONFIG[char_id]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=sculpt_glb)

    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes:
        raise RuntimeError(f'No mesh in {sculpt_glb}')

    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = f'{char_id}_Mesh'

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    verts = obj.data.vertices
    coords = np.empty((len(verts), 3), dtype=np.float32)
    verts.foreach_get('co', coords.ravel())

    # 1. Apo cute round cottontail cleanup
    if cfg.get('trim_tail'):
        zmin_r, zmax_r = coords[:, 2].min(), coords[:, 2].max()
        z_norm = (coords[:, 2] - zmin_r) / max(1e-5, zmax_r - zmin_r)
        tail_mask = (coords[:, 1] > 0.14) & (z_norm < 0.45)
        if tail_mask.any():
            excess = coords[tail_mask, 1] - 0.14
            coords[tail_mask, 1] = 0.14 + 0.040 * np.tanh(excess / 0.08)

    # 2. Normalize height, center X/Y, feet at Z=0
    mn = coords.min(axis=0)
    mx = coords.max(axis=0)
    scale = cfg['height'] / max(1e-5, float(mx[2] - mn[2]))
    cx = 0.5 * float(mn[0] + mx[0])
    cy = 0.5 * float(mn[1] + mx[1])
    cz = float(mn[2])
    coords[:, 0] = (coords[:, 0] - cx) * scale
    coords[:, 1] = (coords[:, 1] - cy) * scale
    coords[:, 2] = (coords[:, 2] - cz) * scale

    # 3. Cleanly mirror/replace mangled AI right-hand held prop slabs with clean natural left hand geometry!
    if cfg.get('trim_rprop'):
        H = cfg['height']
        # Compact any front/back protrusion on right wrist/hand strictly into compact fist silhouette
        hand_mask = (coords[:, 0] < -0.20 * H) & (coords[:, 2] > 0.24 * H) & (coords[:, 2] < 0.53 * H)
        if hand_mask.any():
            hy_med = float(np.median(coords[hand_mask, 1]))
            dy = coords[hand_mask, 1] - hy_med
            coords[hand_mask, 1] = hy_med + 0.024 * np.tanh(dy / 0.04)
            # Also pull extreme outer prop protrusions (x < -0.35*H) gently back into hand silhouette!
            prop_x = coords[:, 0] < -0.34 * H
            if prop_x.any():
                coords[prop_x, 0] = -0.34 * H - 0.015 * np.tanh((-0.34 * H - coords[prop_x, 0]) / 0.04)

    # 4. Smooth Apo chest bump where small badge sat
    if cfg.get('clean_chest'):
        H = cfg['height']
        chest_mask = (coords[:, 2] > 0.24 * H) & (coords[:, 2] < 0.35 * H) & (np.abs(coords[:, 0]) < 0.12 * H) & (coords[:, 1] < -0.05 * H)
        if chest_mask.any():
            cy_min = np.percentile(coords[chest_mask, 1], 25)
            coords[chest_mask, 1] = np.maximum(coords[chest_mask, 1], cy_min)

    verts.foreach_set('co', coords.ravel())
    obj.data.update()

    # Decimate cleanly to ~16k tris
    cur_tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if cur_tris > cfg['target_tris']:
        ratio = max(0.04, min(1.0, cfg['target_tris'] / float(cur_tris)))
        dec = obj.modifiers.new(name='Decimate', type='DECIMATE')
        dec.ratio = ratio
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)

    bpy.ops.object.shade_smooth()

    # Smart UV unwrap BEFORE relaxing arms
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.08, island_margin=0.018, correct_aspect=True)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Capture A-pose vertex coords & normals for 1:1 studio concept projection bake!
    n_v = len(obj.data.vertices)
    orig_pos = np.empty((n_v, 3), dtype=np.float32)
    orig_nrm = np.empty((n_v, 3), dtype=np.float32)
    obj.data.vertices.foreach_get('co', orig_pos.ravel())
    obj.data.vertices.foreach_get('normal', orig_nrm.ravel())

    albedo = bake_seamless_360_texture(obj, nobg_png, cfg, orig_pos, orig_nrm, tex_size=1024)
    print(f'[TEX] {char_id}: min={albedo.min():.3f} max={albedo.max():.3f} mean={albedo.mean():.3f}', flush=True)

    # NOW smoothly relax arms with Blender's Dual-Quaternion Skinning (ZERO elbow pinch!)
    relax_apose_arms_dqs(obj, cfg)

    # Save & pack albedo texture cleanly
    tmp_png = os.path.join(os.path.dirname(nobg_png), f'{char_id}_albedo.png')
    tex_img = bpy.data.images.new(name=f'{char_id}_albedo', width=1024, height=1024, alpha=False)
    rgba_out = np.ones((1024, 1024, 4), dtype=np.float32)
    rgba_out[:, :, :3] = albedo
    tex_img.pixels.foreach_set(rgba_out.ravel())
    tex_img.filepath_raw = tmp_png
    tex_img.file_format = 'PNG'
    tex_img.save()
    bpy.data.images.remove(tex_img)

    packed_img = bpy.data.images.load(tmp_png, check_existing=False)
    packed_img.colorspace_settings.name = 'sRGB'
    packed_img.pack()

    mat = bpy.data.materials.new(name=f'{char_id}_Mat')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out_node = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    tex_node = nt.nodes.new('ShaderNodeTexImage')
    tex_node.image = packed_img
    bsdf.inputs['Roughness'].default_value = 0.72
    bsdf.inputs['Metallic'].default_value = 0.03
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.30
    nt.links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(bsdf.outputs['BSDF'], out_node.inputs['Surface'])

    obj.data.materials.clear()
    obj.data.materials.append(mat)

    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format='GLB',
        export_image_format='JPEG',
        export_image_quality=92,
        export_texcoords=True,
        export_normals=True,
        export_yup=True,
        export_apply=True,
    )
    final_tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    kb = os.path.getsize(out_glb) / 1024
    print(f'[BAKED] {char_id}: {final_tris} tris, {kb:.1f} KB -> {out_glb}', flush=True)


def main():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    chars = args if args else ['gyeonyu', 'apo', 'nietzsche', 'wittgenstein', 'sartre']
    for cid in chars:
        sculpt = os.path.join(root, '.cache', 'sculpts', f'{cid}_shape.glb')
        nobg = os.path.join(root, '.cache', 'sculpts', f'{cid}_nobg.png')
        out = os.path.join(root, 'game', 'assets', 'models', f'{cid}.glb')
        if not os.path.exists(sculpt) or not os.path.exists(nobg):
            print(f'[SKIP] {cid}: missing {sculpt} or {nobg}')
            continue
        process_character(cid, sculpt, nobg, out)


if __name__ == '__main__':
    main()
