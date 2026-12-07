#!/usr/bin/env python3
"""
Blender 5.x Art-Directed Handcrafted 3D Diorama Renderer & Modern Cafe GLB Exporter (Pass v2):
- Procedural noise/bump/color-variation shaders (stone, wood, sea, marble, cobble, rock)
- Vertical atmospheric sky gradients (Aegean twilight/morning, Prussian starlight, noir moonlight)
- Punchy theatrical AgX contrast & rim lighting (zero washed-out pastel flat surfaces!)
- Proper open window frames, slatted benches, framed shadow walls, clock dial ticks, rich props
"""
import math
import subprocess
from pathlib import Path
import bpy
from mathutils import Vector, Euler

ROOT = Path(__file__).resolve().parent.parent
SCENES_DIR = ROOT / "game" / "assets" / "scenes"
MODELS_DIR = ROOT / "game" / "assets" / "models"
TMP_DIR = ROOT / ".cache" / "scene-renders"
SCENES_DIR.mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)
TMP_DIR.mkdir(parents=True, exist_ok=True)


def reset_scene(horizon_col, zenith_col, bg_strength=0.95):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except Exception:
            continue
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"
    # Rich cinematic Steam-indie color grading
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        pass
    scene.view_settings.exposure = -0.15

    # Procedural Gradient Sky World!
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = bg_strength
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.02
    ramp.color_ramp.elements[0].color = (*horizon_col, 1.0)
    ramp.color_ramp.elements[1].position = 0.42
    ramp.color_ramp.elements[1].color = (*zenith_col, 1.0)
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return scene


def mat(name, color, roughness=0.72, metallic=0.0, emission=None, emission_strength=0.0, noise_scale=0.0, noise_mix=0.18, bump=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    # Handcrafted tactile surface texture (subtle painterly noise + bump!)
    if noise_scale > 0.0:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = noise_scale
        noise.inputs["Detail"].default_value = 6.0
        noise.inputs["Roughness"].default_value = 0.6
        nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

        ramp = nt.nodes.new("ShaderNodeValToRGB")
        dark = tuple(max(0.0, c * (1.0 - noise_mix)) for c in color)
        lite = tuple(min(1.0, c * (1.0 + noise_mix * 0.7)) for c in color)
        ramp.color_ramp.elements[0].position = 0.28
        ramp.color_ramp.elements[0].color = (*dark, 1.0)
        ramp.color_ramp.elements[1].position = 0.72
        ramp.color_ramp.elements[1].color = (*lite, 1.0)
        nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

        if bump > 0.0:
            bmp = nt.nodes.new("ShaderNodeBump")
            bmp.inputs["Strength"].default_value = bump
            bmp.inputs["Distance"].default_value = 0.08
            nt.links.new(noise.outputs["Fac"], bmp.inputs["Height"])
            nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def box(name, loc, scale, material, rot=(0, 0, 0), bevel=0.06):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = min(scale) * bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.materials.append(material)
    smooth(o)
    return o


def cyl(name, loc, r1, r2, h, material, verts=20, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    smooth(o)
    return o


def sph(name, loc, scale, material, segs=20, rings=14, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    smooth(o)
    return o


def torus(name, loc, maj, minr, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=maj, minor_radius=minr, major_segments=26, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    smooth(o)
    return o


def add_open_frame(prefix, cx, cy, cz, w, h, thick, depth, m_frame, m_pane):
    """Proper hollow 4-bar frame so the glass pane shines clearly from inside!"""
    box(f"{prefix}_Top", (cx, cy, cz + h * 0.5), (w + thick, depth, thick), m_frame, bevel=0.08)
    box(f"{prefix}_Bot", (cx, cy, cz - h * 0.5), (w + thick, depth, thick), m_frame, bevel=0.08)
    box(f"{prefix}_L", (cx - w * 0.5, cy, cz), (thick, depth, h), m_frame, bevel=0.08)
    box(f"{prefix}_R", (cx + w * 0.5, cy, cz), (thick, depth, h), m_frame, bevel=0.08)
    box(f"{prefix}_Glass", (cx, cy + depth * 0.25, cz), (w - thick * 0.3, 0.06, h - thick * 0.3), m_pane, bevel=0.0)


def light(name, ltype, loc, energy, color=(1, 1, 1), rot=(0, 0, 0), size=1.0):
    ld = bpy.data.lights.new(name=name, type=ltype)
    ld.energy = energy
    ld.color = color
    if ltype == "AREA":
        ld.size = size
    elif ltype == "POINT":
        ld.shadow_soft_size = size
    lo = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = Euler(rot, "XYZ")
    return lo


def set_camera(loc, target, lens=26):
    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    c = bpy.data.objects.new("Cam", cd)
    bpy.context.collection.objects.link(c)
    c.location = loc
    d = Vector(target) - c.location
    c.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = c
    return c


def add_doric_column(prefix, x, y, h, r, m_marble):
    box(f"{prefix}_Base", (x, y, 0.16), (r * 2.7, r * 2.7, 0.32), m_marble, bevel=0.1)
    cyl(f"{prefix}_Shaft", (x, y, 0.32 + h * 0.5), r * 1.06, r * 0.88, h, m_marble, verts=16)
    box(f"{prefix}_Cap", (x, y, 0.32 + h + 0.16), (r * 2.6, r * 2.6, 0.30), m_marble, bevel=0.12)


def add_cypress(prefix, x, y, h, m_bark, m_leaf):
    cyl(f"{prefix}_Trunk", (x, y, h * 0.18), 0.16, 0.12, h * 0.36, m_bark)
    sph(f"{prefix}_C1", (x, y, h * 0.56), (0.58, 0.58, h * 0.40), m_leaf)
    sph(f"{prefix}_C2", (x, y, h * 0.85), (0.36, 0.36, h * 0.26), m_leaf)


def add_olive_tree(prefix, x, y, m_bark, m_leaf):
    cyl(f"{prefix}_Trunk", (x, y, 0.9), 0.24, 0.16, 1.8, m_bark, rot=(0.06, 0.08, 0))
    sph(f"{prefix}_L1", (x - 0.55, y, 2.2), (0.92, 0.82, 0.68), m_leaf)
    sph(f"{prefix}_L2", (x + 0.55, y - 0.1, 2.35), (0.88, 0.78, 0.65), m_leaf)
    sph(f"{prefix}_L3", (x, y + 0.1, 2.75), (0.82, 0.76, 0.58), m_leaf)


def render_jpg(slug: str):
    png_path = TMP_DIR / f"{slug}.png"
    jpg_path = SCENES_DIR / f"{slug}.jpg"
    bpy.context.scene.render.filepath = str(png_path)
    bpy.ops.render.render(write_still=True)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(png_path), "-q:v", "3", str(jpg_path)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    print(f"RENDERED SCENE {jpg_path.name} ({jpg_path.stat().st_size} bytes)", flush=True)


# 0. NOIR DETECTIVE OFFICE (Prologue — 2-bit 320x200 source)
def build_office():
    reset_scene((0.03, 0.04, 0.07), (0.01, 0.02, 0.04), bg_strength=0.45)
    m_floor = mat("WoodFloor", (0.24, 0.18, 0.14), roughness=0.68, noise_scale=3.2, noise_mix=0.28, bump=0.16)
    m_wall = mat("WallPlaster", (0.18, 0.19, 0.22), roughness=0.86, noise_scale=2.5, noise_mix=0.22, bump=0.12)
    m_wood = mat("DeskMahogany", (0.34, 0.21, 0.13), roughness=0.52, noise_scale=5.0, noise_mix=0.20, bump=0.08)
    m_metal = mat("SteelCabinet", (0.28, 0.31, 0.35), roughness=0.38, metallic=0.65)
    m_paper = mat("Paper", (0.92, 0.90, 0.84), roughness=0.78)
    m_glass = mat("WindowGlow", (0.58, 0.72, 0.92), roughness=0.1, emission=(0.55, 0.72, 0.95), emission_strength=2.2)
    m_lamp = mat("LampGlow", (1.0, 0.94, 0.76), roughness=0.1, emission=(1.0, 0.94, 0.72), emission_strength=3.8)
    m_pill = mat("PillGlow", (0.92, 0.98, 1.0), roughness=0.08, emission=(0.92, 0.99, 1.0), emission_strength=5.5)
    m_dark = mat("NoirDark", (0.08, 0.09, 0.11), roughness=0.55)
    m_cork = mat("Cork", (0.48, 0.34, 0.21), roughness=0.88, noise_scale=12.0, noise_mix=0.24, bump=0.15)
    m_string = mat("RedString", (0.86, 0.18, 0.18), roughness=0.5, emission=(0.5, 0.08, 0.08), emission_strength=0.6)

    box("Floor", (0, 0, -0.1), (18, 10, 0.2), m_floor, bevel=0.0)
    box("BackWall", (0, 3.8, 3.2), (18, 0.3, 7.0), m_wall, bevel=0.0)
    box("Baseboard", (0, 3.6, 0.2), (18, 0.14, 0.4), m_wood, bevel=0.05)

    # Open noir window with glowing rainy moonlight + angled Venetian blinds!
    add_open_frame("OfficeWin", -4.4, 3.55, 3.15, 3.1, 2.9, 0.18, 0.24, m_dark, m_glass)
    for s in range(9):
        box(f"Blind_{s}", (-4.4, 3.44, 1.92 + s * 0.30), (2.95, 0.05, 0.09), m_dark, rot=(0.40, 0, 0), bevel=0.02)

    # Detective Corkboard with pinned clues & red mystery strings
    box("CorkFrame", (0.2, 3.55, 3.25), (3.1, 0.14, 1.9), m_wood, bevel=0.08)
    box("CorkInner", (0.2, 3.47, 3.25), (2.8, 0.06, 1.65), m_cork, bevel=0.02)
    notes = [(-0.8, 3.6, 0.08), (0.1, 3.35, -0.05), (0.95, 3.55, 0.06), (-0.2, 2.75, 0.12), (0.75, 2.75, -0.09)]
    for idx, (nx, nz, rz) in enumerate(notes):
        box(f"Note_{idx}", (nx, 3.41, nz), (0.62, 0.02, 0.50), m_paper, rot=(0, rz, 0), bevel=0.0)
    cyl("Str1", (-0.35, 3.38, 3.48), 0.014, 0.014, 1.0, m_string, rot=(0, 1.32, 0))
    cyl("Str2", (0.52, 3.38, 3.45), 0.014, 0.014, 0.9, m_string, rot=(0, -1.35, 0))

    # Mahogany Detective Desk + Banker Lamp + Glowing LOGOS PILL
    box("DeskTop", (0.8, 1.9, 1.25), (3.6, 1.55, 0.16), m_wood, bevel=0.08)
    box("DeskLeft", (-0.65, 1.9, 0.62), (0.65, 1.35, 1.18), m_wood, bevel=0.06)
    box("DeskRight", (2.25, 1.9, 0.62), (0.65, 1.35, 1.18), m_wood, bevel=0.06)
    box("DeskFilePaper", (-0.15, 1.65, 1.35), (0.75, 0.55, 0.04), m_paper, rot=(0, 0, 0.12), bevel=0.0)
    cyl("LampBase", (1.95, 2.15, 1.38), 0.22, 0.18, 0.10, m_metal)
    cyl("LampStem", (1.95, 2.15, 1.72), 0.04, 0.04, 0.65, m_metal)
    box("LampShade", (1.95, 2.02, 2.04), (0.58, 0.34, 0.22), m_lamp, rot=(0.25, 0, 0), bevel=0.22)
    # Glowing LOGOS PILL on pedestal!
    cyl("PillPedestal", (0.72, 1.55, 1.37), 0.24, 0.22, 0.08, m_dark)
    sph("LogosPill", (0.72, 1.55, 1.58), (0.20, 0.11, 0.11), m_pill, rot=(0.2, 0.3, 0.4))
    torus("PillHalo", (0.72, 1.55, 1.58), 0.32, 0.024, m_pill, rot=(math.pi / 2, 0.25, 0))

    box("Cabinet", (4.7, 2.7, 1.35), (1.15, 1.05, 2.7), m_metal, bevel=0.06)
    for dr in range(3):
        box(f"CabDrawer_{dr}", (4.7, 2.16, 0.55 + dr * 0.80), (0.92, 0.08, 0.64), m_dark, bevel=0.08)
    box("Bookshelf", (-6.9, 2.6, 1.6), (1.4, 0.9, 3.2), m_wood, bevel=0.06)
    for sh in range(4):
        box(f"Books_{sh}", (-6.9, 2.35, 0.55 + sh * 0.72), (1.15, 0.5, 0.42), m_paper if sh % 2 else m_dark, bevel=0.05)

    light("WindowMoon", "SPOT", (-4.4, 1.4, 4.4), 680, (0.76, 0.88, 1.0), rot=(0.62, 0.25, -0.35), size=0.5)
    light("DeskSpot", "POINT", (1.6, 1.3, 2.25), 280, (1.0, 0.92, 0.78), size=0.35)
    light("PillSpot", "POINT", (0.72, 1.2, 1.9), 150, (0.92, 0.99, 1.0), size=0.25)
    light("Fill", "AREA", (0.0, -4.5, 3.5), 110, (0.72, 0.80, 0.92), rot=(1.1, 0, 0), size=6.0)

    set_camera((0.0, -7.8, 2.35), (0.0, 1.8, 1.65), lens=27)
    render_jpg("office-prologue")


# 1. MILETUS HARBOR (Golden Aegean Afternoon!)
def build_miletus():
    reset_scene((0.92, 0.72, 0.48), (0.14, 0.36, 0.68), bg_strength=0.95)
    m_stone = mat("AegeanStone", (0.68, 0.62, 0.52), roughness=0.82, noise_scale=3.5, noise_mix=0.24, bump=0.18)
    m_stone_dk = mat("StoneDark", (0.48, 0.43, 0.36), roughness=0.86, noise_scale=4.0, noise_mix=0.22, bump=0.20)
    m_water = mat("AegeanSea", (0.05, 0.26, 0.54), roughness=0.16, metallic=0.18, noise_scale=6.5, noise_mix=0.25, bump=0.22)
    m_wood = mat("TriremeWood", (0.40, 0.23, 0.12), roughness=0.72, noise_scale=6.0, noise_mix=0.24, bump=0.14)
    m_sail = mat("SailCream", (0.94, 0.86, 0.72), roughness=0.78, noise_scale=4.0, noise_mix=0.12)
    m_bronze = mat("KettleBronze", (0.34, 0.20, 0.12), roughness=0.32, metallic=0.82)
    m_ice = mat("IceBlock", (0.62, 0.88, 1.0), roughness=0.10, emission=(0.30, 0.68, 0.95), emission_strength=0.6)
    m_fire = mat("FireEmber", (1.0, 0.38, 0.06), roughness=0.18, emission=(1.0, 0.42, 0.08), emission_strength=3.5)
    m_steam = mat("SteamPuff", (0.92, 0.94, 0.98), roughness=0.85)
    m_hill = mat("OliveHill", (0.24, 0.38, 0.22), roughness=0.88, noise_scale=1.6, noise_mix=0.28, bump=0.22)
    m_marble = mat("Marble", (0.88, 0.84, 0.76), roughness=0.52, noise_scale=4.0, noise_mix=0.15, bump=0.08)
    m_terra = mat("TerraRoof", (0.68, 0.26, 0.14), roughness=0.76)
    m_gold = mat("TridentGold", (0.92, 0.70, 0.18), roughness=0.22, metallic=0.90)

    box("Sea", (0, 6.5, -0.55), (38, 22, 0.2), m_water, bevel=0.0)
    sph("HillL", (-7.8, 13.5, -0.2), (6.8, 4.0, 3.2), m_hill)
    sph("HillC", (1.2, 15.0, -0.3), (8.2, 4.5, 3.8), m_hill)
    sph("HillR", (9.2, 13.2, -0.2), (6.0, 4.0, 3.0), m_hill)
    # Distant whitewashed Milesian village houses on hill!
    for hx, hz in [(-5.8, 1.7), (-4.6, 1.5), (1.8, 2.2), (3.0, 1.9)]:
        box(f"House_{hx}", (hx, 11.2, hz), (0.9, 0.8, 0.85), m_marble, bevel=0.04)
        box(f"Roof_{hx}", (hx, 11.2, hz + 0.52), (1.05, 0.95, 0.22), m_terra, bevel=0.05)

    # Walkable Aegean cobblestone harbor quay
    box("QuayMain", (0.6, -0.6, -0.25), (18.5, 6.2, 0.5), m_stone, bevel=0.06)
    for i in range(-8, 9):
        box(f"Flag_{i}", (i * 1.08, -1.2, 0.01), (0.98, 2.4, 0.04), m_stone if i % 2 else m_stone_dk, bevel=0.05)
    for bx in (-6.2, -2.5, 1.8, 5.4):
        cyl(f"Bollard_{bx}", (bx, 2.15, 0.36), 0.22, 0.18, 0.72, m_stone_dk)

    # Greek Trireme Ship
    box("Hull", (-5.4, 4.4, 0.05), (4.6, 1.5, 0.95), m_wood, rot=(0, 0, -0.08), bevel=0.22)
    box("HullTrim", (-5.4, 3.65, 0.32), (4.2, 0.12, 0.22), m_terra, rot=(0, 0, -0.08))
    cyl("Mast", (-5.4, 4.4, 2.3), 0.11, 0.08, 4.2, m_wood)
    box("Yard", (-5.4, 4.2, 3.6), (3.4, 0.12, 0.12), m_wood)
    box("Sail", (-5.4, 4.05, 2.45), (3.0, 0.10, 2.2), m_sail, rot=(0.12, 0, 0), bevel=0.1)

    # Boiling Kettle Tripod & Rising Steam
    for ang in (0, 2.1, 4.2):
        cyl(f"Tripod_{ang}", (-1.75 + math.cos(ang) * 0.42, 1.35 + math.sin(ang) * 0.35, 0.75), 0.05, 0.04, 1.65, m_wood, rot=(0.22 * math.sin(ang), -0.22 * math.cos(ang), 0))
    sph("Kettle", (-1.75, 1.35, 0.82), (0.48, 0.48, 0.38), m_bronze)
    sph("FireUnder", (-1.75, 1.35, 0.20), (0.34, 0.34, 0.28), m_fire)
    for k, (sx, sz, sr) in enumerate([(-1.75, 1.52, 0.26), (-1.62, 1.98, 0.34), (-1.85, 2.48, 0.40)]):
        sph(f"Steam_{k}", (sx, 1.35, sz), (sr, sr * 0.7, sr * 0.82), m_steam)

    # Ice Crates
    box("Crate1", (-3.55, 0.85, 0.36), (0.95, 0.85, 0.72), m_wood, bevel=0.06)
    box("IceBlock1", (-3.55, 0.82, 0.96), (0.68, 0.56, 0.52), m_ice, rot=(0, 0, 0.18), bevel=0.14)
    box("IceBlock2", (-2.85, 0.62, 0.26), (0.48, 0.42, 0.46), m_ice, rot=(0, 0, -0.22), bevel=0.14)

    # Thales's Stone Well
    cyl("WellWall", (1.85, 1.15, 0.58), 0.98, 0.95, 1.16, m_stone_dk, verts=22)
    cyl("WellWater", (1.85, 1.15, 1.02), 0.74, 0.74, 0.12, m_water, verts=20)
    torus("WellRim", (1.85, 1.15, 1.16), 0.86, 0.14, m_stone)

    # Poseidon Temple Archway + Golden Trident
    box("ShrineStep", (5.5, 1.85, 0.22), (3.4, 2.2, 0.44), m_marble, bevel=0.06)
    add_doric_column("PosL", 4.35, 1.65, 2.6, 0.24, m_marble)
    add_doric_column("PosR", 6.65, 1.65, 2.6, 0.24, m_marble)
    box("PosLint", (5.5, 1.65, 3.28), (3.1, 0.8, 0.42), m_marble, bevel=0.08)
    cyl("PosPediment", (5.5, 1.65, 3.85), 1.75, 0.05, 0.82, m_terra, verts=3, rot=(math.pi / 2, 0, 0), scale=(1.0, 0.35, 1.0))
    cyl("TridentStaff", (5.5, 1.15, 1.75), 0.045, 0.045, 1.9, m_gold)
    box("TridentBar", (5.5, 1.15, 2.45), (0.72, 0.08, 0.08), m_gold)
    for tx in (5.16, 5.5, 5.84):
        cyl(f"Prong_{tx}", (tx, 1.15, 2.75), 0.045, 0.01, 0.56, m_gold)

    cyl("SignPost", (7.4, -0.35, 0.95), 0.08, 0.07, 1.9, m_wood)
    box("SignBoard", (7.6, -0.35, 1.68), (1.0, 0.08, 0.34), m_wood, rot=(0, 0, 0.12), bevel=0.08)

    light("Sun", "SUN", (6, -6, 10), 2.8, (1.0, 0.86, 0.64), rot=(0.74, 0.28, -0.58))
    light("SkyFill", "AREA", (0, -6, 6), 110, (0.58, 0.78, 1.0), rot=(0.9, 0, 0), size=10.0)
    light("KettleGlow", "POINT", (-1.75, 0.8, 0.55), 180, (1.0, 0.48, 0.14), size=0.4)

    set_camera((0.2, -8.8, 2.45), (0.2, 1.8, 1.45), lens=26)
    render_jpg("miletus-harbor")


# 2. EPHESUS RIVER & ELEA STONE GATE (Dramatic Twilight Contrast: Fire vs Marble!)
def build_ephesus():
    reset_scene((0.86, 0.48, 0.32), (0.14, 0.20, 0.44), bg_strength=0.85)
    m_earth = mat("WarmEarth", (0.38, 0.28, 0.20), roughness=0.86, noise_scale=4.0, noise_mix=0.25, bump=0.20)
    m_grass = mat("Meadow", (0.22, 0.36, 0.20), roughness=0.88, noise_scale=3.5, noise_mix=0.26, bump=0.18)
    m_river = mat("FlowRiver", (0.06, 0.38, 0.62), roughness=0.10, metallic=0.16, emission=(0.04, 0.20, 0.36), emission_strength=0.45, noise_scale=8.0, noise_mix=0.30, bump=0.25)
    m_stone = mat("BridgeStone", (0.62, 0.56, 0.48), roughness=0.80, noise_scale=4.2, noise_mix=0.22, bump=0.18)
    m_marble = mat("EleaMarble", (0.86, 0.88, 0.92), roughness=0.36, noise_scale=3.2, noise_mix=0.14, bump=0.06)
    m_sphere = mat("BeingSphere", (0.72, 0.86, 1.0), roughness=0.14, metallic=0.32, emission=(0.35, 0.62, 0.96), emission_strength=1.1)
    m_fire = mat("HeraclitusFire", (1.0, 0.34, 0.04), roughness=0.15, emission=(1.0, 0.38, 0.06), emission_strength=3.6)
    m_bronze = mat("BrazierBronze", (0.24, 0.16, 0.12), roughness=0.34, metallic=0.84)
    m_wood = mat("FerryWood", (0.38, 0.22, 0.12), roughness=0.74)

    box("WalkBank", (0, -1.6, -0.25), (18.5, 4.4, 0.5), m_earth, bevel=0.05)
    box("River", (0, 3.8, -0.45), (7.6, 16.0, 0.2), m_river, bevel=0.0)
    box("LeftBank", (-6.4, 3.8, -0.15), (6.5, 11.0, 0.7), m_grass, bevel=0.08)
    box("RightBank", (6.4, 3.8, -0.15), (6.5, 11.0, 0.7), m_stone, bevel=0.08)
    box("BridgeDeck", (0, 1.6, 0.18), (7.6, 2.3, 0.36), m_stone, bevel=0.08)
    for px in (-2.8, -1.0, 1.0, 2.8):
        box(f"BridgePost_{px}", (px, 2.65, 0.75), (0.34, 0.34, 0.95), m_stone, bevel=0.08)
    box("BridgeRail", (0, 2.65, 1.12), (6.2, 0.22, 0.18), m_stone, bevel=0.06)
    box("FerryBoat", (0.0, 4.4, -0.15), (2.4, 1.0, 0.52), m_wood, rot=(0, 0, 0.18), bevel=0.22)

    cyl("BrazierBase", (-4.8, 1.5, 0.65), 0.75, 0.55, 1.3, m_bronze)
    cyl("BrazierBowl", (-4.8, 1.5, 1.48), 0.45, 0.95, 0.52, m_bronze)
    sph("Flame1", (-4.8, 1.5, 1.95), (0.58, 0.52, 0.85), m_fire)
    sph("Flame2", (-4.55, 1.4, 2.38), (0.32, 0.32, 0.52), m_fire)

    box("EleaPlinth", (4.9, 1.6, 0.45), (3.2, 2.4, 0.9), m_marble, bevel=0.08)
    add_doric_column("EleaL", 3.8, 1.6, 2.9, 0.24, m_marble)
    add_doric_column("EleaR", 6.0, 1.6, 2.9, 0.24, m_marble)
    box("EleaTop", (4.9, 1.6, 3.68), (3.1, 0.85, 0.44), m_marble, bevel=0.08)
    sph("MarbleSphere", (4.9, 1.55, 2.02), (0.76, 0.76, 0.76), m_sphere)

    add_cypress("CypL", -7.2, 4.5, 4.6, m_wood, m_grass)
    add_cypress("CypR", 7.4, 4.5, 4.8, m_wood, m_grass)

    light("Sun", "SUN", (-4, -5, 9), 2.2, (1.0, 0.76, 0.54), rot=(0.78, -0.22, 0.48))
    light("FireLight", "POINT", (-4.8, 0.5, 2.3), 480, (1.0, 0.40, 0.10), size=0.6)
    light("SphereLight", "POINT", (4.9, 0.5, 2.2), 340, (0.52, 0.78, 1.0), size=0.6)
    light("Fill", "AREA", (0, -6, 6), 95, (0.62, 0.74, 0.96), rot=(0.95, 0, 0), size=10.0)

    set_camera((0.0, -8.8, 2.5), (0.0, 1.8, 1.5), lens=26)
    render_jpg("ephesus-elea")


# 3. ATHENS AGORA (Sunlit Golden Greek Plaza + Vibrant Market Stall + Acropolis!)
def build_agora():
    reset_scene((0.94, 0.80, 0.58), (0.16, 0.42, 0.78), bg_strength=0.95)
    m_pave = mat("AgoraPave", (0.72, 0.63, 0.50), roughness=0.80, noise_scale=3.8, noise_mix=0.24, bump=0.18)
    m_marble = mat("PentelicMarble", (0.90, 0.86, 0.78), roughness=0.46, noise_scale=4.5, noise_mix=0.14, bump=0.08)
    m_terracotta = mat("Terracotta", (0.72, 0.26, 0.15), roughness=0.72, noise_scale=5.0, noise_mix=0.18)
    m_gold = mat("AgoraGold", (0.92, 0.72, 0.22), roughness=0.22, metallic=0.88)
    m_crimson = mat("StallRed", (0.72, 0.12, 0.14), roughness=0.68)
    m_cream = mat("StallCream", (0.94, 0.88, 0.76), roughness=0.72)
    m_wood = mat("OliveBark", (0.38, 0.24, 0.15), roughness=0.82, noise_scale=6.0, noise_mix=0.22, bump=0.15)
    m_leaf = mat("OliveLeaf", (0.24, 0.40, 0.22), roughness=0.84, noise_scale=5.0, noise_mix=0.28, bump=0.20)
    m_hill = mat("AcropolisHill", (0.48, 0.40, 0.32), roughness=0.88, noise_scale=2.0, noise_mix=0.25, bump=0.22)
    m_portal = mat("ReasonGlow", (1.0, 0.80, 0.34), roughness=0.1, emission=(1.0, 0.78, 0.30), emission_strength=2.4)

    box("Plaza", (0, 0.5, -0.25), (20, 12, 0.5), m_pave, bevel=0.04)
    sph("AcropHill", (0.5, 16.0, 0.8), (8.5, 3.8, 4.2), m_hill)
    box("ParthenonBase", (0.5, 14.5, 4.35), (4.6, 1.4, 0.4), m_marble)
    for px in (-1.6, -0.8, 0.0, 0.8, 1.6):
        cyl(f"PartCol_{px}", (0.5 + px, 14.4, 5.15), 0.14, 0.12, 1.4, m_marble)
    box("PartRoof", (0.5, 14.4, 5.95), (4.8, 1.5, 0.35), m_terracotta)

    box("StoaFloor", (-3.8, 4.6, 0.2), (8.2, 2.4, 0.4), m_marble)
    for cx in (-7.0, -5.4, -3.8, -2.2, -0.6):
        add_doric_column(f"Stoa_{cx}", cx, 3.9, 2.9, 0.21, m_marble)
    box("StoaRoof", (-3.8, 4.4, 3.65), (8.6, 2.6, 0.45), m_terracotta, bevel=0.08)

    box("DelphiBase", (-4.8, 1.35, 0.22), (1.4, 1.0, 0.44), m_marble, bevel=0.08)
    box("DelphiSlab", (-4.8, 1.35, 1.45), (0.95, 0.34, 2.15), m_marble, bevel=0.08)
    box("DelphiPlaque", (-4.8, 1.15, 1.65), (0.64, 0.05, 0.72), m_gold, bevel=0.04)

    for sx in (0.6, 3.2):
        for sy in (1.4, 2.8):
            cyl(f"StallPole_{sx}_{sy}", (sx, sy, 1.35), 0.07, 0.07, 2.7, m_wood)
    box("StallCounter", (1.9, 1.75, 0.55), (2.7, 0.95, 1.1), m_wood, bevel=0.06)
    for i in range(6):
        box(f"Awning_{i}", (0.78 + i * 0.45, 2.05, 2.75), (0.44, 1.85, 0.14), m_crimson if i % 2 == 0 else m_cream, rot=(0.22, 0, 0), bevel=0.05)
    for bx in (1.2, 1.65, 2.15, 2.55):
        cyl(f"Tonic_{bx}", (bx, 1.55, 1.25), 0.10, 0.06, 0.32, m_gold)

    add_doric_column("GateL", 5.2, 2.2, 3.1, 0.26, m_marble)
    add_doric_column("GateR", 7.4, 2.2, 3.1, 0.26, m_marble)
    box("GateArch", (6.3, 2.2, 3.85), (3.1, 0.9, 0.52), m_terracotta, bevel=0.1)
    box("GateShimmer", (6.3, 2.4, 1.85), (1.7, 0.10, 3.2), m_portal, bevel=0.0)

    add_olive_tree("OliveL", -7.4, 1.8, m_wood, m_leaf)
    add_olive_tree("OliveC", -1.4, 3.2, m_wood, m_leaf)

    light("Sun", "SUN", (-5, -6, 10), 2.9, (1.0, 0.88, 0.68), rot=(0.72, -0.25, 0.52))
    light("PortalGlow", "POINT", (6.3, 1.2, 1.9), 220, (1.0, 0.82, 0.38), size=0.6)
    light("Fill", "AREA", (0, -6, 6), 110, (0.64, 0.82, 1.0), rot=(0.95, 0, 0), size=10.0)

    set_camera((0.0, -8.8, 2.5), (0.0, 1.8, 1.5), lens=26)
    render_jpg("athens-agora")


# 4. PLATO'S CAVE (Cleanly framed Shadow Wall, Firepit, Sunlit Stairs!)
def build_cave():
    reset_scene((0.05, 0.03, 0.05), (0.02, 0.02, 0.04), bg_strength=0.35)
    m_rock = mat("CaveRock", (0.20, 0.16, 0.15), roughness=0.92, noise_scale=3.0, noise_mix=0.30, bump=0.28)
    m_wall = mat("ShadowWall", (0.58, 0.44, 0.32), roughness=0.88, noise_scale=3.8, noise_mix=0.22, bump=0.20)
    m_shadow = mat("PuppetShadow", (0.04, 0.03, 0.04), roughness=0.95)
    m_fire = mat("CaveFire", (1.0, 0.40, 0.06), roughness=0.15, emission=(1.0, 0.44, 0.08), emission_strength=4.5)
    m_sun = mat("IdeaSun", (1.0, 0.92, 0.62), roughness=0.05, emission=(1.0, 0.90, 0.55), emission_strength=6.0)
    m_wood = mat("BenchWood", (0.34, 0.21, 0.13), roughness=0.78, noise_scale=6.0, noise_mix=0.22, bump=0.14)
    m_iron = mat("ChainIron", (0.20, 0.22, 0.25), roughness=0.38, metallic=0.88)

    box("CaveFloor", (0, 0.5, -0.25), (19, 12, 0.5), m_rock, bevel=0.04)
    box("CaveCeiling", (-1.5, 2.5, 5.4), (16, 10, 1.2), m_rock, rot=(0.08, -0.06, 0), bevel=0.15)
    box("CaveBack", (-1.8, 4.4, 2.5), (14, 1.2, 5.5), m_rock, bevel=0.12)
    # Framing boulders ONLY on far edges so Shadow Wall & Firepit read crystal-clear!
    sph("RockFarL", (-8.0, 2.0, 1.6), (1.4, 1.4, 2.2), m_rock)
    sph("RockArchTop", (2.6, 4.1, 4.4), (1.5, 1.2, 1.1), m_rock)

    # Unobstructed Shadow Wall with iconic puppet silhouettes!
    box("WallPanel", (-4.4, 3.65, 2.35), (5.2, 0.35, 3.2), m_wall, bevel=0.08)
    sph("ShadHorse", (-5.5, 3.44, 2.35), (0.65, 0.05, 0.55), m_shadow)
    box("ShadNeck", (-5.0, 3.44, 2.85), (0.32, 0.05, 0.72), m_shadow, rot=(0, 0.25, 0))
    sph("ShadBeast", (-3.4, 3.44, 2.30), (0.58, 0.05, 0.78), m_shadow)

    # Prisoner's Bench & Iron Chains
    box("Bench", (-3.8, 0.65, 0.45), (2.2, 0.78, 0.90), m_wood, bevel=0.08)
    torus("Chain1", (-4.2, 0.24, 0.55), 0.18, 0.04, m_iron)
    torus("Chain2", (-3.4, 0.24, 0.55), 0.18, 0.04, m_iron)

    # Central Firepit & Low Puppet Parapet
    cyl("FireRing", (0.6, 1.85, 0.24), 1.15, 1.05, 0.48, m_rock, verts=16)
    sph("FireCore1", (0.6, 1.85, 0.78), (0.55, 0.52, 0.78), m_fire)
    sph("FireCore2", (0.85, 1.75, 1.12), (0.30, 0.30, 0.48), m_fire)
    box("PuppetWall", (-1.15, 2.2, 0.80), (0.35, 2.2, 1.6), m_rock, bevel=0.08)

    # Ascending Golden Sunlit Steps!
    for st in range(5):
        box(f"Step_{st}", (4.2 + st * 0.75, 2.2 + st * 0.25, 0.22 + st * 0.32), (0.95, 2.2, 0.44), m_wall, bevel=0.06)
    sph("SunDisc", (6.8, 3.9, 3.7), (1.30, 0.45, 1.30), m_sun)

    light("FireLight", "POINT", (0.6, 0.8, 1.5), 680, (1.0, 0.46, 0.12), size=0.6)
    light("SunShaft", "SPOT", (7.4, 2.2, 5.2), 1400, (1.0, 0.90, 0.62), rot=(0.45, 0.65, -0.3), size=1.0)
    light("WallBounce", "POINT", (-4.4, 1.2, 2.4), 160, (1.0, 0.64, 0.28), size=0.8)

    set_camera((0.0, -8.8, 2.4), (0.0, 1.8, 1.6), lens=26)
    render_jpg("plato-cave")


# 5. ARISTOTLE'S LYCEUM (Warm Terracotta Courtyard & Golden Mean Scales!)
def build_lyceum():
    reset_scene((0.95, 0.78, 0.54), (0.18, 0.44, 0.76), bg_strength=0.92)
    m_tile = mat("LyceumTile", (0.68, 0.54, 0.40), roughness=0.76, noise_scale=4.2, noise_mix=0.22, bump=0.16)
    m_marble = mat("LyceumMarble", (0.90, 0.88, 0.82), roughness=0.40, noise_scale=3.8, noise_mix=0.14, bump=0.08)
    m_gold = mat("GoldenMean", (0.94, 0.72, 0.20), roughness=0.22, metallic=0.90)
    m_wood = mat("CypressBark", (0.36, 0.22, 0.14), roughness=0.82)
    m_leaf = mat("CypressLeaf", (0.14, 0.34, 0.18), roughness=0.82, noise_scale=5.0, noise_mix=0.28, bump=0.18)
    m_scroll = mat("ScrollCream", (0.94, 0.86, 0.68), roughness=0.74)
    m_terracotta = mat("LyceumRoof", (0.72, 0.28, 0.15), roughness=0.72)

    box("Courtyard", (0, 0.5, -0.25), (20, 12, 0.5), m_tile, bevel=0.04)
    box("BackStep", (0, 4.6, 0.22), (16, 2.6, 0.44), m_marble)
    for cx in (-6.4, -4.4, -2.4, -0.4, 1.6, 3.6, 5.6):
        add_doric_column(f"Lyc_{cx}", cx, 3.9, 3.0, 0.21, m_marble)
    box("LycRoof", (-0.4, 4.4, 3.75), (15.5, 2.8, 0.48), m_terracotta, bevel=0.08)

    box("StatuePlinth", (-4.2, 1.5, 0.62), (1.5, 1.4, 1.24), m_marble, bevel=0.08)
    cyl("StatueBase", (-4.2, 1.5, 1.95), 0.46, 0.32, 1.45, m_marble)
    sph("StatueTorso", (-4.2, 1.5, 2.62), (0.36, 0.28, 0.44), m_marble)
    sph("StatueHead", (-4.2, 1.5, 3.16), (0.20, 0.20, 0.24), m_marble)

    box("ScaleBase", (0.6, 1.6, 0.45), (1.8, 1.3, 0.90), m_marble, bevel=0.08)
    cyl("ScalePillar", (0.6, 1.6, 1.95), 0.14, 0.10, 2.2, m_gold)
    box("ScaleBeam", (0.6, 1.6, 2.95), (2.7, 0.12, 0.12), m_gold, rot=(0, 0.04, 0), bevel=0.04)
    for sx in (-0.65, 1.85):
        cyl(f"ScaleWire_{sx}", (sx, 1.6, 2.45), 0.025, 0.025, 0.95, m_gold)
        cyl(f"ScalePan_{sx}", (sx, 1.6, 1.92), 0.48, 0.56, 0.14, m_gold)

    box("Lectern", (4.6, 1.4, 0.72), (1.1, 0.85, 1.44), m_wood, bevel=0.08)
    cyl("Scroll1", (4.35, 1.35, 1.54), 0.12, 0.12, 0.75, m_scroll, rot=(0.3, 0.4, 0.6))
    cyl("Scroll2", (4.78, 1.42, 1.56), 0.12, 0.12, 0.72, m_scroll, rot=(-0.2, 0.5, -0.4))

    add_cypress("LycCyp1", -7.2, 2.8, 4.8, m_wood, m_leaf)
    add_cypress("LycCyp2", 7.2, 2.8, 4.8, m_wood, m_leaf)

    light("Sun", "SUN", (5, -6, 10), 2.8, (1.0, 0.88, 0.68), rot=(0.72, 0.24, -0.48))
    light("Fill", "AREA", (0, -6, 6), 110, (0.62, 0.80, 1.0), rot=(0.95, 0, 0), size=10.0)

    set_camera((0.0, -8.8, 2.5), (0.0, 1.8, 1.5), lens=26)
    render_jpg("aristotle-lyceum")


# 6. OCKHAM & DESCARTES STUDY (Candlelit Library with Real Open Starry Window!)
def build_study():
    reset_scene((0.05, 0.04, 0.08), (0.02, 0.02, 0.05), bg_strength=0.45)
    m_floor = mat("OakFloor", (0.24, 0.15, 0.10), roughness=0.66, noise_scale=3.5, noise_mix=0.25, bump=0.15)
    m_wall = mat("StudyWall", (0.19, 0.15, 0.13), roughness=0.86, noise_scale=3.0, noise_mix=0.20, bump=0.12)
    m_wood = mat("WalnutWood", (0.30, 0.18, 0.10), roughness=0.56, noise_scale=5.0, noise_mix=0.22, bump=0.10)
    m_stone = mat("HearthStone", (0.36, 0.32, 0.30), roughness=0.86, noise_scale=4.0, noise_mix=0.28, bump=0.24)
    m_fire = mat("HearthFire", (1.0, 0.40, 0.08), roughness=0.15, emission=(1.0, 0.44, 0.10), emission_strength=4.8)
    m_wax = mat("Beeswax", (0.94, 0.84, 0.56), roughness=0.36)
    m_silver = mat("OckhamRazor", (0.88, 0.90, 0.94), roughness=0.14, metallic=0.94)
    m_night = mat("NightGlass", (0.12, 0.24, 0.52), roughness=0.10, emission=(0.18, 0.34, 0.72), emission_strength=2.2)
    m_book1 = mat("BookRed", (0.58, 0.14, 0.14), roughness=0.70)
    m_book2 = mat("BookBlue", (0.16, 0.28, 0.52), roughness=0.70)
    m_book3 = mat("BookGold", (0.76, 0.56, 0.18), roughness=0.58)

    box("Floor", (0, 0.5, -0.2), (18, 11, 0.4), m_floor, bevel=0.0)
    box("BackWall", (0, 4.0, 3.0), (18, 0.4, 6.6), m_wall, bevel=0.0)

    box("HearthBody", (-5.2, 3.1, 2.2), (3.0, 1.5, 4.4), m_stone, bevel=0.08)
    box("HearthMantel", (-5.2, 2.35, 2.6), (3.4, 0.55, 0.28), m_wood, bevel=0.08)
    box("HearthOpening", (-5.2, 2.38, 1.05), (1.7, 0.65, 1.85), mat("Soot", (0.03, 0.02, 0.02)), bevel=0.04)
    sph("HearthFlame1", (-5.2, 2.25, 0.82), (0.52, 0.40, 0.70), m_fire)
    sph("HearthFlame2", (-4.9, 2.22, 1.12), (0.28, 0.26, 0.45), m_fire)

    # Real hollow window frame with glowing blue moonlight & cross mullions!
    add_open_frame("StudyWin", 0.0, 3.72, 3.1, 2.2, 2.8, 0.18, 0.24, m_wood, m_night)
    box("WinMullV", (0.0, 3.66, 3.1), (0.10, 0.12, 2.75), m_wood)
    box("WinMullH", (0.0, 3.66, 3.1), (2.15, 0.12, 0.10), m_wood)

    box("TableTop", (0.0, 1.9, 1.25), (3.8, 1.6, 0.16), m_wood, bevel=0.08)
    for lx in (-1.6, 1.6):
        for ly in (1.25, 2.55):
            cyl(f"TLeg_{lx}_{ly}", (lx, ly, 0.62), 0.10, 0.12, 1.24, m_wood)
    cyl("WaxCandle", (-0.9, 1.6, 1.56), 0.14, 0.12, 0.48, m_wax)
    sph("CandleFlame", (-0.9, 1.6, 1.92), (0.08, 0.08, 0.16), m_fire)
    box("RazorHandle", (0.85, 1.65, 1.42), (0.72, 0.14, 0.10), m_wood, rot=(0, 0, 0.25), bevel=0.06)
    box("RazorBlade", (1.35, 1.72, 1.44), (0.86, 0.04, 0.22), m_silver, rot=(0.2, 0, -0.35), bevel=0.04)

    box("ShelfBody", (5.0, 3.1, 2.2), (3.6, 1.1, 4.4), m_wood, bevel=0.06)
    b_mats = [m_book1, m_book2, m_book3]
    for r in range(4):
        for c in range(7):
            box(f"Bk_{r}_{c}", (3.65 + c * 0.44, 2.65, 0.65 + r * 0.92), (0.34, 0.48, 0.62), b_mats[(r + c) % 3], bevel=0.05)

    light("HearthGlow", "POINT", (-5.2, 1.1, 1.4), 620, (1.0, 0.48, 0.14), size=0.6)
    light("CandleGlow", "POINT", (-0.9, 1.1, 2.2), 340, (1.0, 0.78, 0.38), size=0.4)
    light("MoonWin", "SPOT", (0.0, 2.2, 4.2), 380, (0.45, 0.68, 1.0), rot=(0.6, 0, 0), size=0.8)
    light("Fill", "AREA", (0, -6, 5), 110, (0.82, 0.72, 0.64), rot=(1.0, 0, 0), size=8.0)

    set_camera((0.0, -8.5, 2.4), (0.0, 1.9, 1.65), lens=27)
    render_jpg("ockham-descartes-study")


# 7. KANT'S KONIGSBERG WALK (Starry Sky, Clock Ticks, Slatted Bench & Door of Existence!)
def build_kant():
    reset_scene((0.10, 0.16, 0.34), (0.03, 0.05, 0.14), bg_strength=0.85)
    m_cobble = mat("PrussianCobble", (0.28, 0.30, 0.36), roughness=0.76, noise_scale=5.5, noise_mix=0.28, bump=0.22)
    m_brick = mat("PrussianBrick", (0.44, 0.22, 0.18), roughness=0.82, noise_scale=6.0, noise_mix=0.22, bump=0.18)
    m_stone = mat("TrimStone", (0.68, 0.66, 0.62), roughness=0.68, noise_scale=4.0, noise_mix=0.18, bump=0.12)
    m_gold = mat("ClockGold", (0.94, 0.76, 0.24), roughness=0.22, metallic=0.90)
    m_clock = mat("ClockFace", (0.98, 0.94, 0.80), roughness=0.2, emission=(1.0, 0.92, 0.68), emission_strength=1.8)
    m_lamp = mat("GasLamp", (1.0, 0.84, 0.42), roughness=0.1, emission=(1.0, 0.80, 0.36), emission_strength=4.8)
    m_iron = mat("LampIron", (0.12, 0.13, 0.16), roughness=0.38, metallic=0.85)
    m_wood = mat("BenchOak", (0.38, 0.24, 0.15), roughness=0.68)
    m_door = mat("ExistenceDoor", (0.26, 0.82, 1.0), roughness=0.08, emission=(0.30, 0.84, 1.0), emission_strength=3.6)
    m_star = mat("StarDot", (1.0, 0.98, 0.90), roughness=0.1, emission=(1.0, 0.98, 0.90), emission_strength=5.0)

    box("Promenade", (0, 0.5, -0.25), (20, 12, 0.5), m_cobble, bevel=0.04)
    box("Parapet", (0, 3.2, 0.55), (18, 0.45, 1.1), m_stone, bevel=0.06)

    for sx, sz in [(-7.5, 6.2), (-5.2, 7.0), (-2.8, 6.5), (1.8, 7.2), (4.6, 6.4), (7.0, 6.8), (-0.5, 6.1), (3.2, 5.8), (-1.4, 5.4), (5.8, 5.7)]:
        sph(f"Star_{sx}_{sz}", (sx, 11.0, sz), (0.09, 0.09, 0.09), m_star)

    # Clocktower with 12 golden dial markers!
    box("TowerBase", (-3.8, 3.8, 2.2), (2.7, 2.4, 4.4), m_brick, bevel=0.06)
    box("TowerTrim", (-3.8, 3.8, 4.45), (3.0, 2.7, 0.35), m_stone, bevel=0.06)
    cyl("TowerSpire", (-3.8, 3.8, 5.55), 1.65, 0.08, 2.0, m_iron, verts=4, rot=(0, 0, math.pi / 4))
    cyl("ClockRim", (-3.8, 2.55, 3.25), 0.92, 0.92, 0.18, m_gold, rot=(math.pi / 2, 0, 0))
    cyl("ClockDial", (-3.8, 2.46, 3.25), 0.78, 0.78, 0.08, m_clock, rot=(math.pi / 2, 0, 0))
    for h in range(12):
        ang = h * (math.pi / 6.0)
        box(f"Tick_{h}", (-3.8 + math.sin(ang) * 0.64, 2.39, 3.25 + math.cos(ang) * 0.64), (0.06, 0.03, 0.10), m_iron, rot=(0, ang, 0), bevel=0.0)
    box("ClockHand1", (-3.8, 2.38, 3.45), (0.08, 0.04, 0.46), m_iron)
    box("ClockHand2", (-3.58, 2.38, 3.25), (0.40, 0.04, 0.08), m_iron)

    for lx in (-6.5, -0.4, 3.2):
        cyl(f"Pole_{lx}", (lx, 2.55, 1.65), 0.08, 0.06, 3.3, m_iron)
        sph(f"Bulb_{lx}", (lx, 2.55, 3.35), (0.24, 0.24, 0.30), m_lamp)
        light(f"LampL_{lx}", "POINT", (lx, 2.0, 3.25), 260, (1.0, 0.80, 0.38), size=0.45)

    # Proper handcrafted wooden slatted park bench with iron legs!
    box("BenchSeat", (0.2, 1.55, 0.56), (2.25, 0.62, 0.10), m_wood, bevel=0.06)
    box("BenchBack", (0.2, 1.84, 0.96), (2.25, 0.10, 0.46), m_wood, rot=(-0.15, 0, 0), bevel=0.06)
    for bx in (-0.75, 1.15):
        box(f"BenchLegF_{bx}", (bx, 1.32, 0.30), (0.10, 0.10, 0.60), m_iron)
        box(f"BenchLegB_{bx}", (bx, 1.82, 0.55), (0.10, 0.10, 1.10), m_iron)

    # Iridescent Door of Existence with dimensional halo ring!
    box("DoorFrameL", (5.1, 2.1, 1.95), (0.42, 0.52, 3.9), m_stone, bevel=0.08)
    box("DoorFrameR", (7.1, 2.1, 1.95), (0.42, 0.52, 3.9), m_stone, bevel=0.08)
    box("DoorTop", (6.1, 2.1, 3.95), (2.6, 0.60, 0.48), m_gold, bevel=0.08)
    box("DoorVoid", (6.1, 2.22, 1.92), (1.65, 0.12, 3.65), m_door, bevel=0.0)
    torus("DoorRing", (6.1, 2.05, 1.95), 0.72, 0.045, m_gold, rot=(math.pi / 2, 0, 0))

    light("DoorGlow", "POINT", (6.1, 1.0, 2.0), 380, (0.32, 0.84, 1.0), size=0.6)
    light("Moon", "SUN", (4, -6, 10), 1.4, (0.62, 0.76, 1.0), rot=(0.75, 0.2, -0.4))

    set_camera((0.0, -8.8, 2.5), (0.0, 1.8, 1.65), lens=26)
    render_jpg("kant-clocktower")


# 8. MODERN CAFE 3D GLB (already great — keep consistent!)
def build_modern_cafe_glb():
    reset_scene((0.05, 0.08, 0.16), (0.02, 0.04, 0.10), bg_strength=0.8)
    m_tile_a = mat("CafeTileA", (0.14, 0.17, 0.24), roughness=0.42)
    m_tile_b = mat("CafeTileB", (0.21, 0.25, 0.34), roughness=0.46)
    m_brass = mat("CafeBrass", (0.92, 0.74, 0.28), roughness=0.24, metallic=0.88)
    m_gold_glow = mat("NietzscheGlow", (1.0, 0.84, 0.32), roughness=0.15, emission=(1.0, 0.82, 0.28), emission_strength=2.2)
    m_cyan_glow = mat("WittGlow", (0.38, 0.86, 1.0), roughness=0.18, emission=(0.36, 0.84, 1.0), emission_strength=2.0)
    m_violet = mat("DuckRabbit", (0.68, 0.52, 0.96), roughness=0.30, metallic=0.25)
    m_velvet = mat("CafeVelvet", (0.72, 0.16, 0.22), roughness=0.72)
    m_wood = mat("BistroWood", (0.34, 0.21, 0.14), roughness=0.58)
    m_obsidian = mat("Obsidian", (0.10, 0.10, 0.14), roughness=0.28, metallic=0.35)
    m_mirror = mat("ExistMirror", (0.62, 0.86, 1.0), roughness=0.06, metallic=0.75, emission=(0.24, 0.56, 0.78), emission_strength=1.1)
    m_iron = mat("ParisIron", (0.14, 0.16, 0.20), roughness=0.38, metallic=0.82)
    m_lamp = mat("ParisLamp", (1.0, 0.88, 0.54), roughness=0.1, emission=(1.0, 0.86, 0.48), emission_strength=5.5)

    for gx in range(-6, 6):
        for gz in range(-5, 5):
            box(f"Tile_{gx}_{gz}", (gx * 1.2 + 0.6, gz * 1.2 + 0.6, -0.1), (1.18, 1.18, 0.2), m_tile_a if (gx + gz) % 2 == 0 else m_tile_b, bevel=0.04)

    for lx in (-4.8, 0.0, 4.8):
        cyl(f"PLampPole_{lx}", (lx, 4.4, 1.9), 0.08, 0.06, 3.8, m_iron)
        sph(f"PLampOrb_{lx}", (lx, 4.4, 3.9), (0.26, 0.26, 0.30), m_lamp)
    box("CafeCurb", (0, 5.2, 0.22), (14.4, 0.7, 0.44), m_obsidian, bevel=0.06)

    box("NietzschePlinth", (-3.6, 1.4, 0.35), (1.8, 1.5, 0.70), m_obsidian, bevel=0.08)
    cyl("HG_Base", (-3.6, 1.4, 0.78), 0.62, 0.62, 0.14, m_brass)
    cyl("HG_Top", (-3.6, 1.4, 2.52), 0.62, 0.62, 0.14, m_brass)
    cyl("HG_ConeBot", (-3.6, 1.4, 1.25), 0.52, 0.08, 0.82, m_gold_glow)
    cyl("HG_ConeTop", (-3.6, 1.4, 2.05), 0.08, 0.52, 0.82, m_gold_glow)
    for ang in (0, 2.09, 4.19):
        cyl(f"HG_Rod_{ang}", (-3.6 + math.cos(ang) * 0.50, 1.4 + math.sin(ang) * 0.50, 1.65), 0.035, 0.035, 1.72, m_brass)

    for sx in (-0.42, 0.42):
        cyl(f"LadderRail_{sx}", (sx, 2.9, 2.2), 0.055, 0.055, 4.4, m_cyan_glow)
    for r in range(7):
        box(f"Rung_{r}", (0.0, 2.9, 0.55 + r * 0.58), (0.86, 0.08, 0.08), m_cyan_glow, bevel=0.02)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.46, location=(0.0, 1.8, 1.65))
    dr = bpy.context.active_object
    dr.name = "DuckRabbitPoly"
    dr.data.materials.append(m_violet)

    cyl("TableStem", (3.2, 1.1, 0.55), 0.28, 0.08, 1.10, m_iron)
    cyl("TableDisc", (3.2, 1.1, 1.12), 0.72, 0.72, 0.08, m_wood)
    box("ChairSeat", (4.25, 0.9, 0.56), (0.72, 0.68, 0.12), m_velvet, rot=(0, 0, -0.35), bevel=0.14)
    box("ChairBack", (4.55, 1.12, 1.12), (0.68, 0.12, 1.05), m_velvet, rot=(0, 0, -0.35), bevel=0.14)
    for cx, cy in ((3.95, 0.65), (4.52, 0.68), (4.02, 1.15), (4.58, 1.18)):
        cyl(f"CLeg_{cx}_{cy}", (cx, cy, 0.28), 0.04, 0.04, 0.56, m_wood)
    box("MirrorFrame", (3.8, 2.55, 1.85), (1.55, 0.16, 2.45), m_brass, bevel=0.1)
    box("MirrorPane", (3.8, 2.45, 1.85), (1.28, 0.06, 2.15), m_mirror, bevel=0.0)

    glb_out = MODELS_DIR / "modern-cafe.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(glb_out),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_materials="EXPORT",
    )
    print(f"EXPORTED 3D SCENE {glb_out.name} ({glb_out.stat().st_size} bytes)", flush=True)


def main():
    build_office()
    build_miletus()
    build_ephesus()
    build_agora()
    build_cave()
    build_lyceum()
    build_study()
    build_kant()
    build_modern_cafe_glb()


if __name__ == "__main__":
    main()
