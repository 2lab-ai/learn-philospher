#!/usr/bin/env python3
"""
Stylized Commercial Parisian Twilight "Cafe of Existence" 3D Environment Builder (Blender 5.2+)
Replaces the primitive greybox cafe with a rich, warmly lit stylized Telltale Sam & Max 3D terrace:
  - Warm limestone Parisian bistro facade with glowing arched French windows, wrought-iron balconies,
    and scalloped burgundy-and-cream striped cafe awnings
  - Stylized cobblestone / warm sandstone checker courtyard with sculpted low stone balustrades
  - Ornate wrought-iron Parisian streetlamps with glowing amber glass lanterns
  - Marble-top brass bistro tables, curved bentwood cafe chairs, and espresso cups
  - 3 Iconic Stylized Modern Philosophy Monuments:
      * Nietzsche: Ornate sculpted brass & glowing-sand Eternal Recurrence Hourglass on carved stone plinth
      * Wittgenstein: Warm timber Ladder to the stars + hovering glowing geometric Duck-Rabbit prism
      * Sartre: Carved baroque gilded Mirror of Existence with deep indigo cosmic reflection
"""
import math
import os
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, rough=0.72, metal=0.05, emis=None, emis_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emis and emis_strength > 0:
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = (*emis, 1.0)
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = emis_strength
    return m


M_TILE_A    = make_mat('TileWarm',   (0.24, 0.22, 0.27), rough=0.68)
M_TILE_B    = make_mat('TileCool',   (0.16, 0.16, 0.21), rough=0.72)
M_LIMESTONE = make_mat('Limestone',  (0.42, 0.36, 0.31), rough=0.82)
M_STONE_DK  = make_mat('StoneDark',  (0.18, 0.17, 0.22), rough=0.85)
M_WOOD      = make_mat('WarmWood',   (0.32, 0.18, 0.10), rough=0.62)
M_BURGUNDY  = make_mat('Burgundy',   (0.52, 0.11, 0.14), rough=0.76)
M_CREAM     = make_mat('Cream',      (0.84, 0.77, 0.65), rough=0.74)
M_IRON      = make_mat('WroughtIron',(0.10, 0.11, 0.14), rough=0.45, metal=0.65)
M_BRASS     = make_mat('AntiqueBrass',(0.78, 0.58, 0.22), rough=0.32, metal=0.82)
M_WIN_GLOW  = make_mat('WindowGlow', (1.00, 0.80, 0.44), rough=0.2, emis=(1.0, 0.76, 0.36), emis_strength=1.8)
M_LAMP_GLOW = make_mat('LampGlow',   (1.00, 0.88, 0.56), rough=0.1, emis=(1.0, 0.85, 0.48), emis_strength=2.6)
M_SAND      = make_mat('GoldenSand', (0.94, 0.78, 0.44), rough=0.55, emis=(0.95, 0.72, 0.30), emis_strength=0.45)
M_MIRROR    = make_mat('ExistMirror',(0.28, 0.54, 0.78), rough=0.12, metal=0.65, emis=(0.18, 0.42, 0.72), emis_strength=0.55)
M_PRISM     = make_mat('DuckPrism',  (0.58, 0.40, 0.86), rough=0.25, metal=0.35, emis=(0.42, 0.26, 0.78), emis_strength=0.65)
M_MARBLE    = make_mat('CafeMarble', (0.86, 0.83, 0.78), rough=0.30)


def add_box(name, loc, scale, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat)
    return o


def add_cyl(name, loc, r, h, mat, verts=20, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    return o


def add_cone(name, loc, r1, r2, h, mat, verts=20, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    return o


# 1. Stylized Parisian Bistro Courtyard Floor (warm checkered sandstone tiles + border curb)
for ix in range(-7, 8):
    for iy in range(-6, 7):
        mat = M_TILE_A if (ix + iy) % 2 == 0 else M_TILE_B
        add_box(f'Floor_{ix}_{iy}', (ix * 1.0, iy * 1.0, -0.06), (0.98, 0.98, 0.12), mat)

# Raised perimeter Parisian terrace curb & low balustrade walls on Left, Right, and Back!
add_box('CurbBack', (0, 5.4, 0.22), (15.2, 0.55, 0.44), M_LIMESTONE)
add_box('CurbLeft', (-7.3, 0.0, 0.22), (0.55, 11.4, 0.44), M_LIMESTONE)
add_box('CurbRight', (7.3, 0.0, 0.22), (0.55, 11.4, 0.44), M_LIMESTONE)

# Sculpted stone balustrade posts along Left & Right terrace edges
for side_x in (-7.3, 7.3):
    for py in (-4.0, -2.0, 0.0, 2.0, 4.0):
        add_box(f'Post_{side_x}_{py}', (side_x, py, 0.62), (0.36, 0.36, 0.85), M_LIMESTONE)
        add_box(f'Cap_{side_x}_{py}', (side_x, py, 1.08), (0.44, 0.44, 0.10), M_CREAM)
    add_box(f'Rail_{side_x}', (side_x, 0.0, 0.96), (0.14, 10.6, 0.10), M_IRON)

# 2. Warm Parisian Bistro Facade Wall in the Background (Y = +5.9 in Blender -> Z = -5.9 in Three.js!)
add_box('BistroWall', (0, 6.1, 3.2), (16.4, 0.65, 6.4), M_LIMESTONE)
add_box('BistroCornice', (0, 5.75, 4.65), (16.6, 0.45, 0.28), M_CREAM)
add_box('BistroTrimLow', (0, 5.75, 1.05), (16.5, 0.35, 0.20), M_STONE_DK)
add_box('BistroSign', (0, 5.72, 4.18), (5.8, 0.14, 0.56), M_BURGUNDY)
add_box('BistroSignRim', (0, 5.70, 4.18), (5.96, 0.10, 0.64), M_BRASS)

# 5 Warm Glowing Arched Parisian Cafe Windows (strictly separated Y-depths -> ZERO z-fighting moire!)
for wx in (-5.2, -2.6, 0.0, 2.6, 5.2):
    add_box(f'WinFrame_{wx}', (wx, 5.76, 2.35), (1.76, 0.14, 2.35), M_WOOD)
    add_box(f'WinGlass_{wx}', (wx, 5.66, 2.35), (1.46, 0.04, 2.05), M_WIN_GLOW)
    # Crisp protruding cross mullions well clear of glass plane
    add_box(f'WinMulV_{wx}', (wx, 5.60, 2.35), (0.08, 0.06, 2.05), M_WOOD)
    add_box(f'WinMulH_{wx}', (wx, 5.60, 2.35), (1.46, 0.06, 0.08), M_WOOD)

# Striped Burgundy & Cream Slanted Parisian Awning along the bistro front!
for i in range(-12, 13):
    mat = M_BURGUNDY if i % 2 == 0 else M_CREAM
    add_box(f'Awning_{i}', (i * 0.62, 5.15, 3.55), (0.61, 1.35, 0.10), mat, rot=(-0.34, 0, 0))
    add_box(f'Valance_{i}', (i * 0.62, 4.52, 3.22), (0.61, 0.08, 0.26), mat)

# 3. Ornate Wrought-Iron Parisian Streetlamps with Glowing Amber Lanterns!
for lx, ly in ((-5.4, 4.3), (0.0, 4.5), (5.4, 4.3), (-6.4, -1.8), (6.4, -1.8)):
    add_cyl(f'LampBase_{lx}_{ly}', (lx, ly, 0.28), 0.22, 0.56, M_IRON, 12)
    add_cyl(f'LampPole_{lx}_{ly}', (lx, ly, 2.05), 0.075, 3.45, M_IRON, 10)
    add_cone(f'LampCup_{lx}_{ly}', (lx, ly, 3.72), 0.10, 0.24, 0.22, M_IRON, 8)
    add_cyl(f'LampGlass_{lx}_{ly}', (lx, ly, 4.02), 0.22, 0.44, M_LAMP_GLOW, 8)
    add_cone(f'LampCap_{lx}_{ly}', (lx, ly, 4.38), 0.28, 0.04, 0.28, M_IRON, 8)

# 4. Parisian Bistro Marble Tables & Curved Cafe Chairs (cleanly clear of all 3 philosophy monuments!)
for tx, ty in ((-5.3, -0.6), (5.5, -1.6)):
    add_cyl(f'TabBase_{tx}', (tx, ty, 0.06), 0.34, 0.12, M_IRON, 16)
    add_cyl(f'TabStem_{tx}', (tx, ty, 0.48), 0.07, 0.84, M_IRON, 12)
    add_cyl(f'TabTop_{tx}', (tx, ty, 0.92), 0.72, 0.07, M_MARBLE, 24)
    add_cyl(f'TabRim_{tx}', (tx, ty, 0.91), 0.74, 0.05, M_BRASS, 24)
    # Espresso cup & saucer
    add_cyl(f'Saucer_{tx}', (tx + 0.18, ty - 0.12, 0.97), 0.12, 0.02, M_CREAM, 14)
    add_cyl(f'Cup_{tx}', (tx + 0.18, ty - 0.12, 1.03), 0.07, 0.10, M_CREAM, 14)
    # Pair of cafe chairs tucked beside table
    for side, ang in ((1, 0.35), (-1, -0.45)):
        cx = tx + side * 0.98
        cy = ty + side * 0.18
        add_cyl(f'ChairSeat_{tx}_{side}', (cx, cy, 0.52), 0.28, 0.06, M_BURGUNDY, 16)
        for lx2 in (-0.18, 0.18):
            for ly2 in (-0.18, 0.18):
                add_cyl(f'Leg_{tx}_{side}_{lx2}_{ly2}', (cx + lx2, cy + ly2, 0.26), 0.03, 0.52, M_WOOD, 8)
        add_box(f'Back_{tx}_{side}', (cx + side * 0.22, cy, 0.86), (0.07, 0.46, 0.62), M_WOOD, rot=(0, 0, ang))

# 5. MONUMENT 1 (Left, X=-3.6, Y=+1.4 -> Three Z=-1.4): Nietzsche's Eternal Recurrence Hourglass!
hx, hy = -3.6, 1.4
add_box('HourPlinth', (hx, hy, 0.32), (1.35, 1.35, 0.64), M_STONE_DK)
add_box('HourPlinthTop', (hx, hy, 0.68), (1.46, 1.46, 0.10), M_BRASS)
add_cyl('HourBase', (hx, hy, 0.82), 0.62, 0.16, M_BRASS, 24)
add_cyl('HourTop', (hx, hy, 2.78), 0.62, 0.16, M_BRASS, 24)
for a in range(4):
    ang = a * math.pi * 0.5 + math.pi * 0.25
    add_cyl(f'HourRod_{a}', (hx + math.cos(ang) * 0.50, hy + math.sin(ang) * 0.50, 1.80), 0.045, 1.92, M_BRASS, 10)
add_cone('SandLower', (hx, hy, 1.32), 0.48, 0.05, 0.92, M_SAND, 24)
add_cone('SandUpper', (hx, hy, 2.28), 0.05, 0.48, 0.92, M_SAND, 24)

# 6. MONUMENT 2 (Center, X=0.0, Y=+2.5 -> Three Z=-2.5): Wittgenstein's Ladder & Duck-Rabbit Prism!
lx, ly = 0.0, 2.5
add_cyl('LadRailL', (lx - 0.42, ly, 2.25), 0.065, 4.5, M_WOOD, 10)
add_cyl('LadRailR', (lx + 0.42, ly, 2.25), 0.065, 4.5, M_WOOD, 10)
for r in range(8):
    add_cyl(f'LadRung_{r}', (lx, ly, 0.48 + r * 0.52), 0.045, 0.86, M_BRASS if r % 2 == 0 else M_WOOD, 10, rot=(0, math.pi / 2, 0))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.46, location=(lx, ly - 0.55, 1.68))
prism = bpy.context.active_object
prism.name = 'DuckRabbitPoly'
prism.data.materials.append(M_PRISM)

# 7. MONUMENT 3 (Right, X=+3.6, Y=+1.4 -> Three Z=-1.4): Sartre's Ornate Baroque Mirror of Existence!
mx, my = 3.6, 1.4
add_box('MirPedestal', (mx, my, 0.22), (1.75, 0.65, 0.44), M_STONE_DK)
add_box('MirFrame', (mx, my, 1.88), (1.68, 0.18, 2.86), M_BRASS)
add_box('MirCrown', (mx, my, 3.38), (1.15, 0.22, 0.28), M_BRASS)
add_box('MirGlass', (mx, my - 0.06, 1.88), (1.36, 0.08, 2.52), M_MIRROR)

out_glb = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'game', 'assets', 'models', 'modern-cafe.glb'))
bpy.ops.export_scene.gltf(
    filepath=out_glb,
    export_format='GLB',
    export_yup=True,
    export_apply=True,
)
print(f'[CAFE] Exported stylized Parisian modern-cafe.glb ({os.path.getsize(out_glb)/1024:.1f} KB)')
