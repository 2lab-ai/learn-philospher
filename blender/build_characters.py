#!/usr/bin/env python3
"""
Blender 5.x stylized handcrafted character sculptor (Art-Directed Pass v2) for:
  Aporia Detectives: Evolution of Philosophy (2lab-ai/learn-philospher)

All torsos, shoulders, limbs, drapery, collars, hair, and facial features use
organic rounded forms (zero raw flat cylinder shelves), smooth normals,
expressive single-brow eyes with tucked blink lids, and named articulation
hierarchies (Torso, Head, Jaw, EarL, EarR, EyelidL, EyelidR, ArmL, ArmR, LegL, LegR).
"""
import math
from pathlib import Path
import bpy
from mathutils import Vector, Euler

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "game" / "assets" / "models"
PREVIEW_DIR = ROOT / ".cache" / "blender-previews"
MODELS_DIR.mkdir(parents=True, exist_ok=True)
PREVIEW_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.68, metallic=0.0, emission=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e


def parent_obj(obj, parent):
    if parent:
        obj.parent = parent
    return obj


def add_sphere(name, loc, scale, mat, parent=None, segs=20, rings=14, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    set_smooth(obj)
    return parent_obj(obj, parent)


def add_cylinder(name, loc, r1, r2, depth, mat, parent=None, verts=20, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    set_smooth(obj)
    return parent_obj(obj, parent)


def add_capsule_limb(name, top_r, bot_r, length, mat, parent, rot=(0, 0, 0)):
    """Organic capsule limb with hemispherical shoulder & cuff caps (zero flat cylinder tops)."""
    grp = add_empty(name, (0, 0, 0), parent)
    grp.rotation_euler = Euler(rot, "XYZ")
    add_sphere(f"{name}_Top", (0, 0, 0), (top_r, top_r, top_r * 0.92), mat, grp, 16, 10)
    add_cylinder(f"{name}_Shaft", (0, 0, -length * 0.5), bot_r, top_r, length, mat, grp, verts=18)
    add_sphere(f"{name}_Bot", (0, 0, -length), (bot_r, bot_r, bot_r * 0.85), mat, grp, 14, 10)
    return grp


def add_capsule_box(name, loc, scale, mat, parent=None, rot=(0, 0, 0), bevel_w=0.22):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = min(scale) * bevel_w
    mod.segments = 3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.materials.append(mat)
    set_smooth(obj)
    return parent_obj(obj, parent)


def add_torus(name, loc, major_r, minor_r, mat, parent=None, rot=(0, 0, 0), scale=(1, 1, 1), major_seg=26, minor_seg=12):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=major_seg, minor_segments=minor_seg,
        location=loc, rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    set_smooth(obj)
    return parent_obj(obj, parent)


def add_ico(name, loc, radius, mat, parent=None, subdiv=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return parent_obj(obj, parent)


def add_expressive_eyes(head_node, y_front, z_eye, x_sep, iris_color, brow_color, skin_color, brow_angle=0.06, eye_scale=1.0):
    m_sclera = make_mat("Sclera", (0.97, 0.96, 0.93), roughness=0.22)
    m_iris = make_mat(f"Iris_{iris_color}", iris_color, roughness=0.20)
    m_pupil = make_mat("Pupil", (0.04, 0.04, 0.05), roughness=0.10)
    m_shine = make_mat("Catchlight", (1.0, 1.0, 1.0), roughness=0.05, emission=(1.0, 1.0, 1.0), emission_strength=1.8)
    m_brow = make_mat(f"Brow_{brow_color}", brow_color, roughness=0.72)
    m_lid = make_mat(f"Lid_{skin_color}", tuple(c * 0.92 for c in skin_color), roughness=0.66)

    for side, sx in (("L", -1.0), ("R", 1.0)):
        eye = add_empty(f"Eye{side}", (sx * x_sep, y_front, z_eye), head_node)
        r = 0.052 * eye_scale
        add_sphere(f"EyeWhite{side}", (0, 0, 0), (r, r * 0.72, r * 1.08), m_sclera, eye, 16, 12)
        add_sphere(f"EyeIris{side}", (0, -r * 0.56, 0), (r * 0.62, r * 0.34, r * 0.68), m_iris, eye, 14, 10)
        add_sphere(f"EyePupil{side}", (0, -r * 0.75, 0), (r * 0.34, r * 0.22, r * 0.38), m_pupil, eye, 12, 8)
        add_sphere(f"EyeShine{side}", (sx * -r * 0.20, -r * 0.89, r * 0.26), (r * 0.16, r * 0.11, r * 0.16), m_shine, eye, 8, 6)

        # Skin-matched subtle curved eyelid shell tucked snugly into the upper rim (scales down cleanly on blink)
        lid = add_empty(f"Eyelid{side}", (sx * x_sep, y_front - r * 0.02, z_eye + r * 0.72), head_node)
        add_sphere(f"LidShell{side}", (0, 0, 0), (r * 1.08, r * 0.80, r * 0.36), m_lid, lid, 14, 8)

        # Single crisp sculpted curved eyebrow (tapered capsule, no double-bar look!)
        add_sphere(
            f"Brow{side}",
            (sx * x_sep, y_front - r * 0.48, z_eye + r * 1.44),
            (r * 1.18, r * 0.32, r * 0.26),
            m_brow,
            head_node,
            14, 10,
            rot=(0.0, sx * brow_angle, sx * -0.10),
        )


def add_rounded_coat_torso(torso, m_coat, m_accent, style="trench"):
    """Smooth organic sculpted torso with natural curved shoulders (zero flat shelf!)."""
    # Softly flared lower skirt/coat
    add_cylinder("LowerBody", (0, 0, 0.58), 0.35, 0.255, 0.48, m_coat, torso, verts=24, scale=(1.04, 0.84, 1.0))
    # Smooth rounded chest/shoulder dome (ovoid) bridging waist to neck seamlessly
    add_sphere("ChestDome", (0, 0, 0.94), (0.315, 0.245, 0.285), m_coat, torso, 24, 16)
    add_sphere("ShoulderBridge", (0, 0, 1.06), (0.325, 0.215, 0.135), m_coat, torso, 24, 12)
    # Soft waist fill
    add_sphere("WaistBlend", (0, 0, 0.78), (0.27, 0.22, 0.16), m_coat, torso, 20, 12)


def build_gyeonyu():
    """Gyeon-yu: Charismatic Stylized Noir Hound Detective in Fedora & Belted Trenchcoat."""
    root = add_empty("CharacterRoot")
    torso = add_empty("Torso", (0, 0, 0.0), root)

    m_coat = make_mat("CoatKhaki", (0.60, 0.49, 0.35), roughness=0.74)
    m_coat_dark = make_mat("CoatBelt", (0.30, 0.22, 0.16), roughness=0.66)
    m_shirt = make_mat("ShirtCream", (0.93, 0.91, 0.86), roughness=0.68)
    m_tie = make_mat("TieCrimson", (0.68, 0.13, 0.15), roughness=0.48)
    m_fur = make_mat("HoundFur", (0.69, 0.49, 0.30), roughness=0.70)
    m_fur_light = make_mat("HoundMuzzle", (0.86, 0.73, 0.56), roughness=0.68)
    m_fur_ear = make_mat("HoundEar", (0.39, 0.24, 0.15), roughness=0.74)
    m_nose = make_mat("WetNose", (0.09, 0.08, 0.09), roughness=0.16)
    m_hat = make_mat("FedoraCharcoal", (0.17, 0.18, 0.22), roughness=0.62)
    m_brass = make_mat("Brass", (0.88, 0.71, 0.30), roughness=0.25, metallic=0.84)
    m_shoe = make_mat("NoirShoe", (0.12, 0.10, 0.10), roughness=0.35)

    # Legs & shoes
    for side, sx in (("L", -1.0), ("R", 1.0)):
        leg = add_empty(f"Leg{side}", (sx * 0.13, 0, 0.45), root)
        add_capsule_limb(f"LegLimb{side}", 0.092, 0.080, 0.38, m_coat_dark, leg)
        add_capsule_box(f"Shoe{side}", (0, -0.055, -0.42), (0.13, 0.24, 0.09), m_shoe, leg, bevel_w=0.38)

    add_rounded_coat_torso(torso, m_coat, m_shirt, "trench")
    # Belt & brass buckle
    add_torus("BeltRing", (0, 0, 0.78), 0.24, 0.040, m_coat_dark, torso, scale=(1.08, 0.88, 1.0))
    add_capsule_box("BeltBuckle", (0, -0.24, 0.78), (0.088, 0.038, 0.086), m_brass, torso, bevel_w=0.25)

    # Clean tucked V-shirt & crimson tie
    add_sphere("ShirtV", (0, -0.17, 1.03), (0.12, 0.09, 0.14), m_shirt, torso, 16, 12)
    add_sphere("TieKnot", (0, -0.245, 1.09), (0.038, 0.032, 0.036), m_tie, torso, 12, 10)
    add_sphere("TieBlade", (0, -0.245, 0.96), (0.044, 0.022, 0.125), m_tie, torso, 14, 10)
    # Sculpted lapels + popped collar wrap
    for side, sx in (("L", -1.0), ("R", 1.0)):
        add_capsule_box(f"Lapel{side}", (sx * 0.135, -0.215, 1.00), (0.10, 0.05, 0.24), m_coat, torso, rot=(0.08, sx * 0.24, sx * -0.16), bevel_w=0.34)
    add_torus("CollarWrap", (0, 0.02, 1.15), 0.165, 0.058, m_coat, torso, rot=(0.14, 0, 0), scale=(1.08, 0.95, 1.15))

    # Coat buttons
    for bz in (0.68, 0.87, 0.95):
        for sx in (-0.095, 0.095):
            add_sphere(f"Btn_{bz}_{sx}", (sx, -0.245, bz), (0.017, 0.012, 0.017), m_coat_dark, torso, 10, 8)

    # Organic capsule arms seamlessly emerging from rounded shoulders
    for side, sx in (("L", -1.0), ("R", 1.0)):
        arm = add_empty(f"Arm{side}", (sx * 0.315, 0, 1.06), torso)
        add_capsule_limb(f"Sleeve{side}", 0.092, 0.076, 0.36, m_coat, arm, rot=(0.06, sx * -0.12, 0))
        add_sphere(f"Paw{side}", (sx * 0.045, -0.025, -0.39), (0.068, 0.072, 0.062), m_fur, arm, 14, 10)

    # Neck & Head
    add_cylinder("Neck", (0, 0, 1.20), 0.105, 0.115, 0.14, m_fur, torso)
    head = add_empty("Head", (0, 0, 1.38), torso)
    add_sphere("Cranium", (0, 0.02, 0.03), (0.215, 0.225, 0.225), m_fur, head, 22, 16)
    add_sphere("CheekL", (-0.115, -0.10, -0.04), (0.11, 0.11, 0.092), m_fur_light, head, 16, 12)
    add_sphere("CheekR", (0.115, -0.10, -0.04), (0.11, 0.11, 0.092), m_fur_light, head, 16, 12)
    # Upper hound snout + glossy nose
    add_capsule_box("UpperSnout", (0, -0.225, -0.025), (0.17, 0.23, 0.11), m_fur_light, head, rot=(0.05, 0, 0), bevel_w=0.40)
    add_sphere("Nose", (0, -0.345, 0.01), (0.056, 0.044, 0.042), m_nose, head, 16, 12)

    # Articulated Jaw
    jaw = add_empty("Jaw", (0, -0.09, -0.092), head)
    add_capsule_box("LowerJawMesh", (0, -0.115, -0.014), (0.14, 0.19, 0.058), m_fur_light, jaw, bevel_w=0.40)
    add_sphere("TongueHint", (0, -0.105, 0.010), (0.046, 0.060, 0.014), m_tie, jaw, 10, 8)

    add_expressive_eyes(head, -0.175, 0.075, 0.086, (0.24, 0.18, 0.11), (0.25, 0.15, 0.10), (0.69, 0.49, 0.30), brow_angle=0.14, eye_scale=1.08)

    # Floppy articulated Hound Ears
    for side, sx in (("L", -1.0), ("R", 1.0)):
        ear = add_empty(f"Ear{side}", (sx * 0.205, 0.02, 0.07), head)
        add_sphere(f"EarMesh{side}", (sx * 0.032, 0.0, -0.135), (0.062, 0.088, 0.185), m_fur_ear, ear, 16, 12, rot=(0.06, sx * 0.16, sx * -0.10))

    # Iconic Noir Fedora
    hat = add_empty("Hat", (0, -0.01, 0.205), head)
    hat.rotation_euler = Euler((0.12, -0.06, 0.0), "XYZ")
    add_cylinder("HatBrim", (0, 0, 0.0), 0.355, 0.345, 0.028, m_hat, hat, verts=30, scale=(0.95, 1.08, 1.0))
    add_cylinder("HatCrown", (0, 0.01, 0.095), 0.212, 0.170, 0.18, m_hat, hat, verts=26, scale=(0.94, 1.08, 1.0))
    add_sphere("HatTopRound", (0, 0.01, 0.182), (0.162, 0.185, 0.038), m_hat, hat, 20, 10)
    add_cylinder("HatRibbon", (0, 0.01, 0.034), 0.216, 0.208, 0.050, m_tie, hat, verts=26, scale=(0.95, 1.08, 1.0))

    return root


def build_apo():
    """Apo: Adorable Chaotic White Rabbit Partner with Seamless Articulated Ears & Bowtie."""
    root = add_empty("CharacterRoot")
    torso = add_empty("Torso", (0, 0, 0.0), root)

    m_white = make_mat("RabbitCream", (0.96, 0.94, 0.90), roughness=0.64)
    m_pink = make_mat("RabbitPink", (0.93, 0.56, 0.63), roughness=0.56)
    m_bow = make_mat("BowtieRed", (0.84, 0.17, 0.21), roughness=0.46)
    m_vest = make_mat("ApoVest", (0.21, 0.34, 0.56), roughness=0.68)
    m_brass = make_mat("BadgeGold", (0.93, 0.75, 0.26), roughness=0.24, metallic=0.86)
    m_tooth = make_mat("ToothWhite", (0.99, 0.99, 0.98), roughness=0.18)

    for side, sx in (("L", -1.0), ("R", 1.0)):
        leg = add_empty(f"Leg{side}", (sx * 0.11, 0, 0.32), root)
        add_capsule_limb(f"LegLimb{side}", 0.072, 0.064, 0.24, m_white, leg)
        add_sphere(f"Foot{side}", (0, -0.075, -0.26), (0.085, 0.155, 0.058), m_white, leg, 16, 10)

    # Organic pear belly + smoothly fitted vest + fluffy tail
    add_sphere("Belly", (0, 0, 0.54), (0.25, 0.22, 0.29), m_white, torso, 22, 16)
    add_sphere("VestBody", (0, 0.005, 0.64), (0.245, 0.215, 0.195), m_vest, torso, 22, 14)
    add_sphere("FluffyTail", (0, 0.23, 0.42), (0.095, 0.095, 0.095), m_white, torso, 14, 10)

    # Bowtie + star badge
    add_sphere("BowCenter", (0, -0.205, 0.79), (0.036, 0.030, 0.036), m_bow, torso, 12, 8)
    for sx in (-1.0, 1.0):
        add_cylinder(f"BowWing{sx}", (sx * 0.068, -0.205, 0.79), 0.052, 0.022, 0.09, m_bow, torso, verts=14, rot=(0, sx * -math.pi / 2, 0))
    add_cylinder("Badge", (0.115, -0.205, 0.69), 0.042, 0.042, 0.016, m_brass, torso, verts=6, rot=(math.pi / 2, 0, 0))

    # Organic capsule arms
    for side, sx in (("L", -1.0), ("R", 1.0)):
        arm = add_empty(f"Arm{side}", (sx * 0.24, 0, 0.73), torso)
        add_capsule_limb(f"ArmLimb{side}", 0.064, 0.052, 0.25, m_white, arm, rot=(0.12, sx * -0.20, 0))
        add_sphere(f"Hand{side}", (sx * 0.052, -0.035, -0.26), (0.058, 0.058, 0.058), m_white, arm, 14, 10)

    # Charming Head
    head = add_empty("Head", (0, 0, 1.00), torso)
    add_sphere("HeadMain", (0, 0.0, 0.02), (0.235, 0.215, 0.212), m_white, head, 24, 16)
    add_sphere("CheekL", (-0.128, -0.088, -0.038), (0.112, 0.098, 0.092), m_white, head, 16, 12)
    add_sphere("CheekR", (0.128, -0.088, -0.038), (0.112, 0.098, 0.092), m_white, head, 16, 12)
    add_sphere("BlushL", (-0.155, -0.155, -0.032), (0.046, 0.024, 0.030), m_pink, head, 12, 8)
    add_sphere("BlushR", (0.155, -0.155, -0.032), (0.046, 0.024, 0.030), m_pink, head, 12, 8)
    add_sphere("BunnyNose", (0, -0.225, 0.002), (0.040, 0.030, 0.028), m_pink, head, 14, 10)

    # Smiling Mouth + Buck Teeth + Jaw
    jaw = add_empty("Jaw", (0, -0.08, -0.088), head)
    add_sphere("LowerChin", (0, -0.088, -0.015), (0.105, 0.085, 0.055), m_white, jaw, 14, 10)
    add_capsule_box("BuckToothL", (-0.020, -0.205, -0.058), (0.030, 0.022, 0.046), m_tooth, head, bevel_w=0.25)
    add_capsule_box("BuckToothR", (0.020, -0.205, -0.058), (0.030, 0.022, 0.046), m_tooth, head, bevel_w=0.25)

    add_expressive_eyes(head, -0.175, 0.068, 0.090, (0.18, 0.50, 0.76), (0.48, 0.45, 0.47), (0.96, 0.94, 0.90), brow_angle=-0.12, eye_scale=1.20)

    # Seamless Articulated Rabbit Ears!
    ear_l = add_empty("EarL", (-0.095, 0.0, 0.19), head)
    add_sphere("EarLOuter", (-0.015, 0.0, 0.24), (0.070, 0.046, 0.275), m_white, ear_l, 18, 12, rot=(0.06, -0.10, 0))
    add_sphere("EarLInner", (-0.015, -0.026, 0.23), (0.040, 0.020, 0.205), m_pink, ear_l, 14, 10, rot=(0.06, -0.10, 0))

    ear_r = add_empty("EarR", (0.095, 0.0, 0.19), head)
    add_sphere("EarRBase", (0.018, 0.0, 0.145), (0.068, 0.046, 0.165), m_white, ear_r, 18, 12, rot=(0.08, 0.12, 0))
    add_sphere("EarRInner", (0.018, -0.025, 0.14), (0.038, 0.020, 0.12), m_pink, ear_r, 14, 10, rot=(0.08, 0.12, 0))
    # Smooth fold knuckle & drooping tip connected directly at top of EarRBase!
    add_sphere("EarRFold", (0.036, -0.012, 0.285), (0.058, 0.046, 0.054), m_white, ear_r, 14, 10)
    add_sphere("EarRTip", (0.082, -0.075, 0.265), (0.058, 0.042, 0.135), m_white, ear_r, 16, 12, rot=(0.88, 0.42, 0))

    return root


def build_philosopher(spec):
    """Art-directed stylized philosopher sculptor with smooth organic shoulders, draped cloth folds & iconic traits."""
    root = add_empty("CharacterRoot")
    torso = add_empty("Torso", (0, 0, 0.0), root)

    m_skin = make_mat(f"{spec['id']}_Skin", spec["skin"], roughness=0.64)
    m_robe = make_mat(f"{spec['id']}_Robe", spec["robe"], roughness=0.72)
    m_accent = make_mat(f"{spec['id']}_Accent", spec["accent"], roughness=0.56)
    m_hair = make_mat(f"{spec['id']}_Hair", spec["hair"], roughness=0.72)
    m_gold = make_mat("PhilosopherGold", (0.91, 0.73, 0.29), roughness=0.24, metallic=0.86)
    m_dark = make_mat("PhilosopherDark", (0.14, 0.13, 0.16), roughness=0.52)
    m_cream = make_mat("PorcelainIvory", (0.96, 0.94, 0.90), roughness=0.22)
    m_coffee = make_mat("Espresso", (0.16, 0.09, 0.05), roughness=0.14)
    m_glow = make_mat(
        f"{spec['id']}_Glow",
        spec.get("glow", (1.0, 0.85, 0.45)),
        roughness=0.16,
        emission=spec.get("glow", (1.0, 0.85, 0.45)),
        emission_strength=2.4,
    )

    if spec["outfit"] == "robe":
        # Smooth organic ancient chiton/himation with natural curved shoulders & visible draped sash!
        add_cylinder("RobeSkirt", (0, 0, 0.46), 0.37, 0.26, 0.92, m_robe, torso, verts=24, scale=(1.04, 0.86, 1.0))
        add_sphere("RobeChest", (0, 0, 0.95), (0.315, 0.245, 0.285), m_robe, torso, 24, 16)
        add_sphere("RobeShoulders", (0, 0, 1.06), (0.33, 0.22, 0.13), m_robe, torso, 24, 12)
        # Neckline trim
        add_torus("TunicNeck", (0, -0.01, 1.15), 0.14, 0.032, m_accent, torso, rot=(0.15, 0, 0))
        # Prominent diagonal draped himation sash wrapping OUTSIDE the chest!
        add_torus("HimationSash", (0.01, 0.0, 0.94), 0.305, 0.064, m_accent, torso, rot=(0.12, 0.56, 0.0), scale=(1.04, 0.86, 1.08))
        add_sphere("FibulaBrooch", (-0.18, -0.17, 1.11), (0.044, 0.026, 0.044), m_gold, torso, 14, 10)
    else:
        for side, sx in (("L", -1.0), ("R", 1.0)):
            leg = add_empty(f"Leg{side}", (sx * 0.13, 0, 0.45), root)
            add_capsule_limb(f"LegLimb{side}", 0.090, 0.078, 0.38, m_dark, leg)
            add_capsule_box(f"Shoe{side}", (0, -0.055, -0.42), (0.12, 0.22, 0.085), m_dark, leg, bevel_w=0.38)
        add_rounded_coat_torso(torso, m_robe, m_accent, spec["outfit"])

        if spec["outfit"] == "collar":
            # Descartes iconic crisp wide white lace collar resting OVER the dark rounded shoulders!
            add_cylinder("LaceCollar", (0, -0.01, 1.145), 0.295, 0.135, 0.085, m_accent, torso, verts=28, scale=(1.10, 0.95, 1.0))
            add_torus("LaceTrim", (0, -0.01, 1.11), 0.275, 0.022, m_accent, torso, scale=(1.10, 0.95, 1.0))
        elif spec["outfit"] == "turtleneck":
            # Sartre black turtleneck + Paris trenchcoat V-lapels
            add_cylinder("Turtle", (0, 0, 1.16), 0.135, 0.125, 0.12, m_accent, torso, verts=20)
            for sx in (-1.0, 1.0):
                add_capsule_box(f"CoatLapel{sx}", (sx * 0.13, -0.21, 1.01), (0.095, 0.048, 0.23), m_robe, torso, rot=(0.08, sx * 0.24, sx * -0.16), bevel_w=0.34)
        elif spec["outfit"] == "cravat":
            # Kant ruffled Enlightenment cravat & brass waistcoat buttons
            add_sphere("CravatTop", (0, -0.19, 1.11), (0.095, 0.068, 0.082), m_accent, torso, 16, 12)
            add_sphere("CravatFrill", (0, -0.22, 1.02), (0.075, 0.052, 0.092), m_accent, torso, 14, 10)
            for sx in (-1.0, 1.0):
                add_capsule_box(f"FrockLapel{sx}", (sx * 0.14, -0.20, 1.01), (0.095, 0.045, 0.24), m_robe, torso, rot=(0.08, sx * 0.25, sx * -0.15), bevel_w=0.34)
            for bz in (0.82, 0.92):
                add_sphere(f"BrassBtn_{bz}", (0.11, -0.23, bz), (0.020, 0.014, 0.020), m_gold, torso, 10, 8)
        else:
            # Wrapped scarf & V-lapels (Nietzsche / Wittgenstein)
            add_torus("ScarfWrap", (0, -0.01, 1.14), 0.165, 0.055, m_accent, torso, rot=(0.12, 0, 0), scale=(1.08, 0.96, 1.0))
            add_sphere("ScarfTail", (0.05, -0.22, 1.00), (0.062, 0.036, 0.135), m_accent, torso, 14, 10, rot=(0.05, 0.12, 0))
            for sx in (-1.0, 1.0):
                add_capsule_box(f"OverLapel{sx}", (sx * 0.14, -0.20, 1.01), (0.095, 0.048, 0.22), m_robe, torso, rot=(0.08, sx * 0.22, sx * -0.15), bevel_w=0.34)

    # Organic capsule arms
    for side, sx in (("L", -1.0), ("R", 1.0)):
        arm = add_empty(f"Arm{side}", (sx * 0.315, 0, 1.055), torso)
        add_capsule_limb(f"Sleeve{side}", 0.090, 0.075, 0.34, m_robe, arm, rot=(0.10, sx * -0.13, 0))
        add_sphere(f"Hand{side}", (sx * 0.045, -0.045, -0.365), (0.062, 0.066, 0.058), m_skin, arm, 14, 10)

    # Neck & Head
    add_cylinder("Neck", (0, 0, 1.20), 0.10, 0.11, 0.14, m_skin, torso)
    head = add_empty("Head", (0, 0, 1.385), torso)
    add_sphere("Cranium", (0, 0.0, 0.02), (0.205, 0.215, 0.235), m_skin, head, 24, 16)
    for sx in (-1.0, 1.0):
        add_sphere(f"Ear_{sx}", (sx * 0.20, 0.01, 0.01), (0.040, 0.052, 0.066), m_skin, head, 12, 8)
    nose_s = (0.045, 0.042, 0.036) if spec["id"] == "socrates" else (0.034, 0.050, 0.048)
    add_sphere("Nose", (0, -0.208, 0.016), nose_s, m_skin, head, 14, 10)

    # Smooth flush Jaw (moves cleanly with audio envelope!)
    jaw = add_empty("Jaw", (0, -0.05, -0.105), head)
    add_sphere("Chin", (0, -0.068, -0.024), (0.112, 0.092, 0.068), m_skin, jaw, 16, 12)

    add_expressive_eyes(
        head, -0.175, 0.062, 0.078,
        spec.get("iris", (0.20, 0.24, 0.28)),
        spec["hair"],
        spec["skin"],
        brow_angle=spec.get("brow_angle", 0.05),
        eye_scale=1.0,
    )

    # Facial hair (cleanly below nose!)
    beard = spec.get("beard", "none")
    if beard == "full":
        add_sphere("BeardMain", (0, -0.105, -0.065), (0.152, 0.125, 0.155), m_hair, jaw, 18, 12)
        add_sphere("BeardTip", (0, -0.115, -0.172), (0.095, 0.088, 0.098), m_hair, jaw, 14, 10)
        add_sphere("MustacheL", (-0.052, -0.195, -0.038), (0.068, 0.042, 0.032), m_hair, head, 14, 10, rot=(0, 0.18, 0.15))
        add_sphere("MustacheR", (0.052, -0.195, -0.038), (0.068, 0.042, 0.032), m_hair, head, 14, 10, rot=(0, -0.18, -0.15))
    elif beard == "trimmed":
        add_sphere("BeardTrim", (0, -0.102, -0.048), (0.138, 0.108, 0.112), m_hair, jaw, 16, 12)
        add_sphere("MustacheL", (-0.048, -0.195, -0.038), (0.062, 0.036, 0.026), m_hair, head, 12, 8, rot=(0, 0.15, 0.15))
        add_sphere("MustacheR", (0.048, -0.195, -0.038), (0.062, 0.036, 0.026), m_hair, head, 12, 8, rot=(0, -0.15, -0.15))
    elif beard == "goatee":
        add_sphere("MustacheL", (-0.044, -0.198, -0.036), (0.054, 0.028, 0.020), m_hair, head, 12, 8, rot=(0, 0.12, 0.18))
        add_sphere("MustacheR", (0.044, -0.198, -0.036), (0.054, 0.028, 0.020), m_hair, head, 12, 8, rot=(0, -0.12, -0.18))
        add_sphere("Goatee", (0, -0.125, -0.048), (0.048, 0.046, 0.064), m_hair, jaw, 14, 10)
    elif beard == "walrus":
        # Nietzsche's unmistakable sweeping heroic walrus mustache BELOW his nose!
        add_sphere("WalrusL", (-0.068, -0.205, -0.052), (0.105, 0.062, 0.058), m_hair, jaw, 16, 12, rot=(0.08, 0.30, 0.25))
        add_sphere("WalrusR", (0.068, -0.205, -0.052), (0.105, 0.062, 0.058), m_hair, jaw, 16, 12, rot=(0.08, -0.30, -0.25))
        add_sphere("WalrusDropL", (-0.125, -0.175, -0.095), (0.056, 0.048, 0.062), m_hair, jaw, 12, 10)
        add_sphere("WalrusDropR", (0.125, -0.175, -0.095), (0.056, 0.048, 0.062), m_hair, jaw, 12, 10)

    # Hair styles
    hair_style = spec.get("hair_style", "classic")
    if hair_style == "bald_ring":
        add_torus("HairRing", (0, 0.035, 0.045), 0.185, 0.054, m_hair, head, rot=(0.20, 0, 0))
    elif hair_style == "laurel":
        add_sphere("HairCap", (0, 0.03, 0.10), (0.215, 0.215, 0.168), m_hair, head, 20, 12)
        # Golden laurel wreath cleanly ABOVE eyebrows!
        add_torus("Laurel", (0, 0.01, 0.172), 0.195, 0.022, m_gold, head, rot=(0.14, 0, 0))
    elif hair_style == "long_parted":
        add_sphere("HairTop", (0, 0.02, 0.105), (0.222, 0.222, 0.175), m_hair, head, 20, 12)
        for sx in (-1.0, 1.0):
            add_sphere(f"HairSide{sx}", (sx * 0.188, 0.02, -0.055), (0.065, 0.105, 0.185), m_hair, head, 16, 12, rot=(0, sx * 0.08, 0))
    elif hair_style == "wig":
        add_sphere("WigTop", (0, 0.03, 0.12), (0.23, 0.23, 0.178), m_hair, head, 20, 12)
        for sx in (-1.0, 1.0):
            add_sphere(f"WigCurl{sx}", (sx * 0.20, 0.01, -0.01), (0.080, 0.102, 0.135), m_hair, head, 16, 10)
        add_cylinder("WigTail", (0, 0.21, -0.10), 0.042, 0.062, 0.22, m_hair, head, rot=(0.2, 0, 0))
    elif hair_style == "windswept":
        add_sphere("HairBase", (0, 0.02, 0.11), (0.215, 0.215, 0.165), m_hair, head, 20, 12)
        add_sphere("Tuft1", (-0.06, -0.06, 0.225), (0.10, 0.085, 0.065), m_hair, head, 14, 10, rot=(-0.22, -0.20, 0.2))
        add_sphere("Tuft2", (0.07, -0.03, 0.235), (0.095, 0.082, 0.062), m_hair, head, 14, 10, rot=(-0.15, 0.28, -0.1))
    else:
        add_sphere("HairClassic", (0, 0.03, 0.10), (0.218, 0.220, 0.172), m_hair, head, 20, 12)

    if spec.get("glasses"):
        g_mat = m_gold if spec["id"] == "kant" else m_dark
        for sx in (-1.0, 1.0):
            add_torus(f"GlassRim{sx}", (sx * 0.082, -0.226, 0.062), 0.055, 0.009, g_mat, head, rot=(math.pi / 2, 0, 0), major_seg=20, minor_seg=8)
        add_capsule_box("GlassBridge", (0, -0.226, 0.066), (0.052, 0.012, 0.012), g_mat, head, bevel_w=0.2)

    # Signature Props
    prop = spec.get("prop")
    if prop == "astrolabe":
        p = add_empty("Prop", (0.40, -0.16, 0.96), torso)
        add_torus("Ring1", (0, 0, 0), 0.12, 0.014, m_gold, p)
        add_torus("Ring2", (0, 0, 0), 0.095, 0.012, m_gold, p, rot=(math.pi / 2, 0.4, 0))
        add_sphere("WaterDrop", (0, 0, 0), (0.048, 0.048, 0.062), m_glow, p, 14, 10)
    elif prop == "flame":
        p = add_empty("Prop", (-0.40, -0.16, 0.98), torso)
        add_cylinder("TorchStick", (0, 0, -0.14), 0.024, 0.038, 0.28, m_dark, p)
        add_sphere("FlameCore", (0, 0, 0.06), (0.066, 0.066, 0.115), m_glow, p, 14, 10)
    elif prop == "sphere":
        add_sphere("EleaticSphere", (0.40, -0.16, 0.98), (0.115, 0.115, 0.115), m_glow, torso, 20, 14)
    elif prop == "lantern":
        p = add_empty("Prop", (0.40, -0.18, 0.96), torso)
        add_cylinder("LanternTop", (0, 0, 0.10), 0.085, 0.02, 0.07, m_gold, p, verts=10)
        add_cylinder("LanternCore", (0, 0, 0.01), 0.064, 0.064, 0.13, m_glow, p, verts=12)
        add_cylinder("LanternBot", (0, 0, -0.07), 0.08, 0.08, 0.03, m_gold, p, verts=10)
    elif prop == "icosahedron":
        add_ico("IdeaSolid", (0.40, -0.16, 1.00), 0.11, m_glow, torso, subdiv=1)
    elif prop == "scroll":
        add_cylinder("Scroll", (0.39, -0.18, 0.94), 0.042, 0.042, 0.28, m_cream, torso, rot=(0.4, 0.3, 0.5))
    elif prop == "watch":
        add_cylinder("PocketWatch", (0.39, -0.18, 0.94), 0.085, 0.085, 0.03, m_gold, torso, rot=(math.pi / 2, 0, 0))
    elif prop == "coffee":
        p = add_empty("Prop", (0.39, -0.18, 0.92), torso)
        add_cylinder("Cup", (0, 0, 0), 0.056, 0.070, 0.10, m_cream, p)
        add_cylinder("EspressoTop", (0, 0, 0.046), 0.060, 0.060, 0.01, m_coffee, p)
        add_cylinder("Saucer", (0, 0, -0.056), 0.105, 0.082, 0.018, m_cream, p)

    return root


PHILOSOPHER_SPECS = [
    {"id": "thales", "skin": (0.83, 0.66, 0.51), "robe": (0.89, 0.86, 0.79), "accent": (0.18, 0.38, 0.58), "hair": (0.88, 0.88, 0.90), "outfit": "robe", "beard": "full", "hair_style": "laurel", "prop": "astrolabe", "glow": (0.38, 0.82, 1.0)},
    {"id": "heraclitus", "skin": (0.81, 0.63, 0.49), "robe": (0.28, 0.21, 0.23), "accent": (0.82, 0.28, 0.14), "hair": (0.18, 0.15, 0.14), "outfit": "robe", "beard": "trimmed", "hair_style": "windswept", "prop": "flame", "glow": (1.0, 0.50, 0.16), "brow_angle": 0.15},
    {"id": "parmenides", "skin": (0.85, 0.70, 0.57), "robe": (0.92, 0.91, 0.89), "accent": (0.32, 0.46, 0.70), "hair": (0.84, 0.86, 0.90), "outfit": "robe", "beard": "full", "hair_style": "laurel", "prop": "sphere", "glow": (0.82, 0.90, 1.0)},
    {"id": "socrates", "skin": (0.82, 0.64, 0.50), "robe": (0.78, 0.73, 0.64), "accent": (0.56, 0.42, 0.28), "hair": (0.78, 0.77, 0.76), "outfit": "robe", "beard": "full", "hair_style": "bald_ring", "prop": "lantern", "glow": (1.0, 0.84, 0.38), "brow_angle": -0.06},
    {"id": "plato", "skin": (0.84, 0.67, 0.53), "robe": (0.88, 0.83, 0.74), "accent": (0.72, 0.34, 0.18), "hair": (0.34, 0.26, 0.22), "outfit": "robe", "beard": "full", "hair_style": "classic", "prop": "icosahedron", "glow": (1.0, 0.88, 0.44)},
    {"id": "aristotle", "skin": (0.84, 0.68, 0.54), "robe": (0.89, 0.86, 0.80), "accent": (0.16, 0.48, 0.50), "hair": (0.44, 0.31, 0.22), "outfit": "robe", "beard": "trimmed", "hair_style": "classic", "prop": "scroll"},
    {"id": "descartes", "skin": (0.86, 0.72, 0.60), "robe": (0.16, 0.15, 0.21), "accent": (0.96, 0.95, 0.93), "hair": (0.14, 0.11, 0.10), "outfit": "collar", "beard": "goatee", "hair_style": "long_parted", "brow_angle": 0.12},
    {"id": "kant", "skin": (0.87, 0.73, 0.62), "robe": (0.18, 0.24, 0.40), "accent": (0.95, 0.93, 0.89), "hair": (0.89, 0.88, 0.85), "outfit": "cravat", "beard": "none", "hair_style": "wig", "glasses": True, "prop": "watch"},
    {"id": "nietzsche", "skin": (0.85, 0.70, 0.58), "robe": (0.17, 0.16, 0.20), "accent": (0.58, 0.22, 0.18), "hair": (0.24, 0.18, 0.14), "outfit": "coat", "beard": "walrus", "hair_style": "classic", "brow_angle": 0.16},
    {"id": "wittgenstein", "skin": (0.86, 0.71, 0.60), "robe": (0.50, 0.40, 0.30), "accent": (0.92, 0.91, 0.88), "hair": (0.28, 0.22, 0.17), "outfit": "coat", "beard": "none", "hair_style": "windswept", "brow_angle": 0.10},
    {"id": "sartre", "skin": (0.85, 0.70, 0.58), "robe": (0.24, 0.25, 0.29), "accent": (0.10, 0.10, 0.12), "hair": (0.44, 0.43, 0.44), "outfit": "turtleneck", "beard": "none", "hair_style": "classic", "glasses": True, "prop": "coffee"},
]


def export_glb(filepath: Path):
    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_materials="EXPORT",
    )


def render_preview(filepath: Path):
    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except Exception:
            continue
    scene.render.resolution_x = 420
    scene.render.resolution_y = 480
    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.07, 0.09, 0.14, 1.0)
        bg.inputs["Strength"].default_value = 0.75

    for name, loc, energy, color in [
        ("Key", (-2.2, -2.6, 2.6), 190, (1.0, 0.94, 0.85)),
        ("Fill", (2.4, -1.8, 1.6), 85, (0.68, 0.82, 1.0)),
        ("Rim", (0.2, 2.2, 2.2), 180, (1.0, 0.82, 0.52)),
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
    cam.location = (0.22, -2.15, 1.16)
    direction = Vector((0.0, 0.0, 1.08)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.filepath = str(filepath)
    bpy.ops.render.render(write_still=True)


def main():
    builders = [("gyeonyu", build_gyeonyu), ("apo", build_apo)]
    for spec in PHILOSOPHER_SPECS:
        builders.append((spec["id"], lambda s=spec: build_philosopher(s)))

    for cid, fn in builders:
        clear_scene()
        fn()
        glb_path = MODELS_DIR / f"{cid}.glb"
        export_glb(glb_path)
        if cid in ("gyeonyu", "apo", "thales", "socrates", "descartes", "nietzsche", "sartre"):
            render_preview(PREVIEW_DIR / f"char_{cid}_v2.png")
        print(f"EXPORTED {glb_path.name} ({glb_path.stat().st_size} bytes)", flush=True)


if __name__ == "__main__":
    main()
