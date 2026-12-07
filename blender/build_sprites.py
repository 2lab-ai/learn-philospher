#!/usr/bin/env python3
"""
Render crisp transparent-background 2D side-3/4 character walk-cycle & NPC sprites
directly from our handcrafted Blender GLB models, so 2D eras (2-bit -> 8-bit -> 16-bit -> SVGA)
share the EXACT visual identity of the Top-70% 3D Portrait Stage & Part 3 Real-Time 3D World!

Outputs:
  game/assets/sprites/gyeonyu_walk.png  (4 frames horizontal strip: 192x256 each = 768x256)
  game/assets/sprites/apo_walk.png      (4 frames horizontal strip: 192x256 each = 768x256)
  game/assets/sprites/<philosopher>.png (192x256 transparent PNG per philosopher NPC)
"""
import math
import subprocess
from pathlib import Path
import bpy
from mathutils import Vector, Euler

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "game" / "assets" / "models"
SPRITES_DIR = ROOT / "game" / "assets" / "sprites"
TMP_DIR = ROOT / ".cache" / "sprite-frames"
SPRITES_DIR.mkdir(parents=True, exist_ok=True)
TMP_DIR.mkdir(parents=True, exist_ok=True)


def setup_scene(res_x=192, res_y=256):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except Exception:
            continue
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    # Studio adventure lighting (warm key + cool fill + rim so sprites pop on every diorama!)
    for name, loc, energy, color in [
        ("Key", (-2.2, -3.2, 3.0), 260, (1.0, 0.95, 0.86)),
        ("Fill", (2.6, -2.0, 1.8), 115, (0.72, 0.85, 1.0)),
        ("Rim", (0.2, 2.4, 2.4), 210, (1.0, 0.86, 0.60)),
    ]:
        ldata = bpy.data.lights.new(name=name, type="POINT")
        ldata.energy = energy
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 55
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -3.55, 0.94)
    direction = Vector((0.0, 0.0, 0.88)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    return scene


def import_char(glb_path: Path):
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    root = bpy.data.objects.get("CharacterRoot")
    if not root:
        # fallback to top-level object
        roots = [o for o in bpy.context.scene.objects if o.parent is None and o.type not in ("CAMERA", "LIGHT")]
        root = roots[0]
    return root


def find_node(prefix: str):
    for obj in bpy.data.objects:
        if obj.name == prefix or obj.name.startswith(prefix + "."):
            return obj
    return None


def render_walk_strip(char_id: str, facing_angle: float = 0.42):
    """Render 4-frame walk cycle (idle, step-L, pass, step-R) facing right-3/4, stitched horizontally."""
    poses = [
        # (legL, legR, armL, armR, bobZ, earTilt, torsoYaw)
        (0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
        (0.58, -0.54, -0.46, 0.46, 0.055, 0.18, 0.08),
        (0.06, -0.06, 0.0, 0.0, 0.02, -0.06, 0.0),
        (-0.54, 0.58, 0.46, -0.46, 0.055, -0.16, -0.08),
    ]
    frame_paths = []
    for idx, (legL, legR, armL, armR, bobZ, earTilt, torsoYaw) in enumerate(poses):
        scene = setup_scene(192, 256)
        root = import_char(MODELS_DIR / f"{char_id}.glb")
        for o in bpy.data.objects:
            o.rotation_mode = "XYZ"
        # Turn character toward right-3/4 for Sam & Max side-scroll adventure feel
        root.rotation_euler = Euler((0.0, 0.0, facing_angle + torsoYaw), "XYZ")
        root.location.z = bobZ
        for name, rx in [("LegL", legL), ("LegR", legR), ("ArmL", armL), ("ArmR", armR)]:
            n = find_node(name)
            if n:
                n.rotation_euler = Euler((rx, 0.0, 0.0), "XYZ")
        for ename, mult in [("EarL", 1.0), ("EarR", -1.0)]:
            en = find_node(ename)
            if en:
                en.rotation_euler = Euler((earTilt * mult, 0.0, 0.0), "XYZ")
        out_f = TMP_DIR / f"{char_id}_{idx}.png"
        scene.render.filepath = str(out_f)
        bpy.ops.render.render(write_still=True)
        frame_paths.append(str(out_f))

    strip_out = SPRITES_DIR / f"{char_id}_walk.png"
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-i", frame_paths[0], "-i", frame_paths[1],
            "-i", frame_paths[2], "-i", frame_paths[3],
            "-filter_complex", "hstack=inputs=4",
            str(strip_out),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"SPRITE STRIP {strip_out.name} ({strip_out.stat().st_size} bytes)", flush=True)


def render_npc_sprite(char_id: str, facing_angle: float = -0.35):
    scene = setup_scene(192, 256)
    root = import_char(MODELS_DIR / f"{char_id}.glb")
    for o in bpy.data.objects:
        o.rotation_mode = "XYZ"
    root.rotation_euler = Euler((0.0, 0.0, facing_angle), "XYZ")
    out_p = SPRITES_DIR / f"{char_id}.png"
    scene.render.filepath = str(out_p)
    bpy.ops.render.render(write_still=True)
    print(f"NPC SPRITE {out_p.name} ({out_p.stat().st_size} bytes)", flush=True)


def main():
    render_walk_strip("gyeonyu", facing_angle=0.72)
    render_walk_strip("apo", facing_angle=0.72)
    for npc, ang in [
        ("thales", -0.35),
        ("heraclitus", 0.35),
        ("parmenides", -0.38),
        ("socrates", -0.32),
        ("plato", -0.35),
        ("aristotle", -0.35),
        ("descartes", -0.35),
        ("kant", -0.35),
    ]:
        render_npc_sprite(npc, facing_angle=ang)


if __name__ == "__main__":
    main()
