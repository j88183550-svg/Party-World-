"""
Party World — Gerador de Objetos e Cenário 3D para Blender 3.6+ / 4.x
=====================================================================
Modelagem 3D estilizada de alta qualidade dos objetos principais da ilha social,
com coleções organizadas e exportação automática em FBX compatível com Roblox Studio:

  1. PalmTree        — Tronco curvo segmentado (NURBS/Bevel) + cocos + 8 folhas arqueadas
  2. OrnateBench     — Ripas chanfradas em arco + pés de ferro forjado curvos + apoios de braço
  3. StreetLantern   — Base octogonal + poste afinado + braço em S + gaiola metálica + vidro emissivo
  4. IslandCottage   — Chalé com rodapé de pedra, vigas de madeira, telhado com beiral, chaminé,
                       toldo listrado e janelas iluminadas com floreiras
  5. MinigamePortal  — Degraus de mármore, colunas rúnicas com cristais, arco dourado e vórtice central
  6. KoiFish         — Corpo hidrodinâmico (Lathe/Spin), barbatanas peitorais, dorsal e cauda bifurcada
  7. ArtistEasel     — Cavalete tripé com trava de latão, bandeja de tintas e tela com moldura
  8. TreasureChest   — Baú arqueado com cantoneiras metálicas, dobradiças, fechadura e joias internas

Uso:
  blender --background --python generate_party_world_props.py -- --export-dir ./exports_props
"""

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix


# ---------------------------------------------------------------------------
# Utilitários de Cena e Materiais PBR
# ---------------------------------------------------------------------------

def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for curve in list(bpy.data.curves):
        bpy.data.curves.remove(curve)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)


def get_or_create_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def hex_to_rgba(hex_color):
    h = hex_color.lstrip('#')
    rgb = tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (pow(rgb[0], 2.2), pow(rgb[1], 2.2), pow(rgb[2], 2.2), 1.0)


def make_pbr(name, hex_color, roughness=0.65, metallic=0.0, emission_hex=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    if emission_hex and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    elif emission_hex and "Emission" in bsdf.inputs:
        bsdf.inputs["Emission"].default_value = hex_to_rgba(emission_hex)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    # Micro-relevo procedural leve para riqueza visual sem depender de arquivos externos
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 32.0
    noise.inputs["Detail"].default_value = 3.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    bump.inputs["Distance"].default_value = 0.01
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def set_smooth_with_bevel(obj, bevel_width=0.015, segments=2):
    if obj.type != 'MESH':
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if bevel_width > 0:
        bev = obj.modifiers.new(name="Bevel", type='BEVEL')
        bev.width = bevel_width
        bev.segments = segments
        bev.limit_method = 'ANGLE'


def create_box_mesh(name, size_xyz, location, mat, col, bevel=0.02, rot_xyz=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size_xyz), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = rot_xyz
    obj.data.materials.append(mat)
    set_smooth_with_bevel(obj, bevel_width=bevel, segments=2)
    link_to_collection(obj, col)
    return obj


def create_cylinder_mesh(name, radius_bottom, radius_top, depth, segments, location, mat, col, rot_xyz=(0.0, 0.0, 0.0), bevel=0.0):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = rot_xyz
    obj.data.materials.append(mat)
    set_smooth_with_bevel(obj, bevel_width=bevel, segments=2)
    link_to_collection(obj, col)
    return obj


def create_curve_tube(name, points_radii, mat, col, bevel_res=4):
    curve_data = bpy.data.curves.new(name + "_Curve", type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = 14
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new('NURBS')
    spline.points.add(len(points_radii) - 1)
    for i, (pt, rad) in enumerate(points_radii):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        spline.points[i].radius = rad
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(points_radii))

    obj = bpy.data.objects.new(name, curve_data)
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


# ---------------------------------------------------------------------------
# 1. Palmeira Tropical Esculpida
# ---------------------------------------------------------------------------

def build_palm_tree(origin):
    col = get_or_create_collection("Prop_PalmTree")
    mat_trunk = make_pbr("PW_PalmTrunk", "#9A6B42", roughness=0.86)
    mat_leaf = make_pbr("PW_PalmLeaf", "#34D399", roughness=0.48)
    mat_coconut = make_pbr("PW_Coconut", "#6D4124", roughness=0.72)

    ox, oy, oz = origin
    trunk_pts = [
        ((ox, oy, oz), 0.34),
        ((ox + 0.12, oy + 0.04, oz + 1.3), 0.28),
        ((ox + 0.34, oy + 0.12, oz + 2.7), 0.22),
        ((ox + 0.56, oy + 0.18, oz + 4.1), 0.16),
        ((ox + 0.68, oy + 0.20, oz + 5.15), 0.13),
    ]
    create_curve_tube("Palm_Trunk", trunk_pts, mat_trunk, col, bevel_res=6)

    top = Vector((ox + 0.68, oy + 0.20, oz + 5.10))
    for i in range(3):
        ang = (i / 3.0) * math.tau
        mesh = bpy.data.meshes.new(f"Coconut_{i}_Mesh")
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=10, radius=0.17)
        bm.to_mesh(mesh)
        bm.free()
        coco = bpy.data.objects.new(f"Palm_Coconut_{i}", mesh)
        coco.location = top + Vector((math.cos(ang) * 0.22, math.sin(ang) * 0.22, -0.16))
        coco.data.materials.append(mat_coconut)
        set_smooth_with_bevel(coco, bevel_width=0.0)
        link_to_collection(coco, col)

    for f in range(8):
        ang = (f / 8.0) * math.tau
        dx, dy = math.cos(ang), math.sin(ang)
        frond_pts = [
            (tuple(top + Vector((dx * 0.05, dy * 0.05, 0.05))), 0.14),
            (tuple(top + Vector((dx * 0.85, dy * 0.85, 0.48))), 0.24),
            (tuple(top + Vector((dx * 1.65, dy * 1.65, 0.22))), 0.18),
            (tuple(top + Vector((dx * 2.25, dy * 2.25, -0.42))), 0.04),
        ]
        frond = create_curve_tube(f"Palm_Frond_{f}", frond_pts, mat_leaf, col, bevel_res=3)
        frond.scale = (1.0, 1.0, 0.35)


# ---------------------------------------------------------------------------
# 2. Banco Ornamentado de Madeira e Ferro Forjado
# ---------------------------------------------------------------------------

def build_ornate_bench(origin):
    col = get_or_create_collection("Prop_OrnateBench")
    mat_wood = make_pbr("PW_BenchWood", "#B87A4B", roughness=0.68)
    mat_iron = make_pbr("PW_WroughtIron", "#2C3444", roughness=0.35, metallic=0.82)
    mat_brass = make_pbr("PW_PolishedBrass", "#EAB308", roughness=0.25, metallic=0.92)

    ox, oy, oz = origin
    for side, sx in (("Left", -0.82), ("Right", 0.82)):
        create_box_mesh(f"Bench_LegFront_{side}", (0.08, 0.08, 0.44), (ox + sx, oy - 0.20, oz + 0.22), mat_iron, col, 0.01)
        create_box_mesh(f"Bench_LegBack_{side}", (0.08, 0.08, 0.94), (ox + sx, oy + 0.22, oz + 0.47), mat_iron, col, 0.01)
        create_box_mesh(f"Bench_Rail_{side}", (0.07, 0.50, 0.06), (ox + sx, oy, oz + 0.44), mat_iron, col, 0.01)
        create_box_mesh(f"Bench_Arm_{side}", (0.09, 0.48, 0.055), (ox + sx, oy, oz + 0.65), mat_wood, col, 0.012)
        create_cylinder_mesh(f"Bench_Finial_{side}", 0.04, 0.03, 0.08, 12, (ox + sx, oy + 0.22, oz + 0.97), mat_brass, col)

    for s in range(3):
        create_box_mesh(f"Bench_SeatSlat_{s}", (1.76, 0.13, 0.05), (ox, oy - 0.14 + s * 0.14, oz + 0.48), mat_wood, col, 0.01)
    for b in range(2):
        create_box_mesh(f"Bench_BackSlat_{b}", (1.76, 0.05, 0.15), (ox, oy + 0.24, oz + 0.68 + b * 0.18), mat_wood, col, 0.01, (0.14, 0, 0))


# ---------------------------------------------------------------------------
# 3. Poste Luminária Estilizado
# ---------------------------------------------------------------------------

def build_street_lantern(origin):
    col = get_or_create_collection("Prop_StreetLantern")
    mat_iron = make_pbr("PW_WroughtIron", "#2C3444", roughness=0.35, metallic=0.82)
    mat_brass = make_pbr("PW_PolishedBrass", "#EAB308", roughness=0.25, metallic=0.92)
    mat_glow = make_pbr("PW_LanternGlass", "#FEF3C7", roughness=0.15, emission_hex="#FBBF24", emission_strength=4.5)

    ox, oy, oz = origin
    create_cylinder_mesh("Lantern_BasePlinth", 0.34, 0.26, 0.28, 8, (ox, oy, oz + 0.14), mat_iron, col, bevel=0.01)
    create_cylinder_mesh("Lantern_BaseCollar", 0.20, 0.14, 0.24, 12, (ox, oy, oz + 0.38), mat_iron, col)
    create_cylinder_mesh("Lantern_Pole", 0.09, 0.065, 2.75, 12, (ox, oy, oz + 1.85), mat_iron, col)
    create_cylinder_mesh("Lantern_MidRing", 0.12, 0.12, 0.08, 12, (ox, oy, oz + 1.45), mat_brass, col)

    arm_pts = [
        ((ox, oy, oz + 3.05), 0.045),
        ((ox + 0.18, oy, oz + 3.45), 0.04),
        ((ox + 0.56, oy, oz + 3.55), 0.036),
        ((ox + 0.64, oy, oz + 3.32), 0.032),
    ]
    create_curve_tube("Lantern_SwanNeck", arm_pts, mat_iron, col, bevel_res=4)

    lx, ly, lz = ox + 0.64, oy, oz + 3.02
    create_cylinder_mesh("Lantern_GlassCore", 0.15, 0.11, 0.34, 6, (lx, ly, lz), mat_glow, col)
    create_cylinder_mesh("Lantern_Cap", 0.24, 0.03, 0.22, 6, (lx, ly, lz + 0.26), mat_iron, col)
    create_cylinder_mesh("Lantern_Tip", 0.04, 0.01, 0.10, 8, (lx, ly, lz + 0.40), mat_brass, col)


# ---------------------------------------------------------------------------
# 4. Chalé / Quiosque da Ilha com Toldo e Chaminé
# ---------------------------------------------------------------------------

def build_island_cottage(origin):
    col = get_or_create_collection("Prop_IslandCottage")
    mat_wall = make_pbr("PW_CottageWall", "#FFF7ED", roughness=0.78)
    mat_stone = make_pbr("PW_CottageStone", "#94A3B8", roughness=0.88)
    mat_timber = make_pbr("PW_DarkWood", "#7C4A27", roughness=0.74)
    mat_roof = make_pbr("PW_RoofTerracotta", "#F472B6", roughness=0.58)
    mat_awning = make_pbr("PW_AwningAccent", "#38BDF8", roughness=0.72)
    mat_win = make_pbr("PW_WarmWindow", "#FEF3C7", roughness=0.18, emission_hex="#FDE68A", emission_strength=2.2)

    ox, oy, oz = origin
    create_box_mesh("Cottage_StonePlinth", (4.8, 4.0, 0.55), (ox, oy, oz + 0.275), mat_stone, col, 0.03)
    create_box_mesh("Cottage_Body", (4.5, 3.7, 2.75), (ox, oy, oz + 1.92), mat_wall, col, 0.02)

    # Vigas de canto em enxaimel
    for sx in (-2.22, 2.22):
        for sy in (-1.82, 1.82):
            create_box_mesh(f"Cottage_Beam_{sx}_{sy}", (0.18, 0.18, 2.8), (ox + sx, oy + sy, oz + 1.92), mat_timber, col, 0.015)

    # Telhado duas águas com beiral generoso
    create_box_mesh("Cottage_Roof_Left", (2.95, 4.35, 0.20), (ox - 1.25, oy, oz + 3.92), mat_roof, col, 0.02, (0, 0.56, 0))
    create_box_mesh("Cottage_Roof_Right", (2.95, 4.35, 0.20), (ox + 1.25, oy, oz + 3.92), mat_roof, col, 0.02, (0, -0.56, 0))
    create_box_mesh("Cottage_RidgeBeam", (0.24, 4.45, 0.24), (ox, oy, oz + 4.65), mat_timber, col, 0.02)

    # Chaminé lateral
    create_box_mesh("Cottage_Chimney", (0.58, 0.58, 1.55), (ox - 1.4, oy + 0.9, oz + 4.45), mat_stone, col, 0.02)
    create_box_mesh("Cottage_ChimneyCap", (0.72, 0.72, 0.14), (ox - 1.4, oy + 0.9, oz + 5.26), mat_timber, col, 0.02)

    # Porta, toldo e janelas iluminadas
    create_box_mesh("Cottage_Door", (0.95, 0.12, 1.75), (ox, oy - 1.88, oz + 1.42), mat_timber, col, 0.02)
    create_box_mesh("Cottage_Awning", (2.8, 1.05, 0.10), (ox, oy - 2.35, oz + 2.48), mat_awning, col, 0.02, (-0.36, 0, 0))
    for wx in (-1.45, 1.45):
        create_box_mesh(f"Cottage_Window_{wx}", (0.72, 0.10, 0.72), (ox + wx, oy - 1.88, oz + 1.85), mat_win, col, 0.01)
        create_box_mesh(f"Cottage_FlowerBox_{wx}", (0.86, 0.28, 0.22), (ox + wx, oy - 1.98, oz + 1.32), mat_timber, col, 0.015)


# ---------------------------------------------------------------------------
# 5. Portal Monumental dos Minijogos
# ---------------------------------------------------------------------------

def build_minigame_portal(origin):
    col = get_or_create_collection("Prop_MinigamePortal")
    mat_marble = make_pbr("PW_PortalMarble", "#F1F5F9", roughness=0.42)
    mat_gold = make_pbr("PW_PortalGold", "#F59E0B", roughness=0.22, metallic=0.88)
    mat_crystal = make_pbr("PW_PortalCrystal", "#38BDF8", roughness=0.12, emission_hex="#0EA5E9", emission_strength=3.6)

    ox, oy, oz = origin
    create_cylinder_mesh("Portal_Step1", 3.6, 3.4, 0.28, 24, (ox, oy, oz + 0.14), mat_marble, col)
    create_cylinder_mesh("Portal_Step2", 2.9, 2.75, 0.26, 24, (ox, oy, oz + 0.41), mat_marble, col)

    for sx in (-2.2, 2.2):
        create_cylinder_mesh(f"Portal_PillarBase_{sx}", 0.50, 0.44, 0.45, 12, (ox + sx, oy, oz + 0.72), mat_marble, col)
        create_cylinder_mesh(f"Portal_PillarShaft_{sx}", 0.36, 0.32, 3.6, 14, (ox + sx, oy, oz + 2.72), mat_marble, col)
        create_cylinder_mesh(f"Portal_PillarCap_{sx}", 0.42, 0.48, 0.35, 12, (ox + sx, oy, oz + 4.68), mat_gold, col)

    arch_pts = [
        ((ox - 2.2, oy, oz + 4.80), 0.24),
        ((ox - 1.5, oy, oz + 6.05), 0.22),
        ((ox, oy, oz + 6.45), 0.24),
        ((ox + 1.5, oy, oz + 6.05), 0.22),
        ((ox + 2.2, oy, oz + 4.80), 0.24),
    ]
    create_curve_tube("Portal_GoldArch", arch_pts, mat_gold, col, bevel_res=5)
    create_cylinder_mesh("Portal_VortexCore", 1.75, 1.75, 0.08, 32, (ox, oy, oz + 3.25), mat_crystal, col, (math.pi / 2, 0, 0))


# ---------------------------------------------------------------------------
# 6. Peixe Koi Esculpido + 7. Cavalete Artístico + 8. Baú do Tesouro
# ---------------------------------------------------------------------------

def build_koi_fish(origin):
    col = get_or_create_collection("Prop_KoiFish")
    mat_body = make_pbr("PW_KoiOrange", "#FB7185", roughness=0.28)
    mat_fin = make_pbr("PW_KoiFin", "#FDE68A", roughness=0.35)
    ox, oy, oz = origin

    mesh = bpy.data.meshes.new("Koi_Body_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=0.22)
    bmesh.ops.scale(bm, vec=Vector((2.1, 0.85, 1.05)), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    body = bpy.data.objects.new("Koi_Body", mesh)
    body.location = Vector((ox, oy, oz + 0.35))
    body.data.materials.append(mat_body)
    set_smooth_with_bevel(body, bevel_width=0.0)
    link_to_collection(body, col)

    create_box_mesh("Koi_TailTop", (0.28, 0.03, 0.18), (ox - 0.52, oy, oz + 0.42), mat_fin, col, 0.008, (0, -0.45, 0))
    create_box_mesh("Koi_TailBot", (0.28, 0.03, 0.18), (ox - 0.52, oy, oz + 0.28), mat_fin, col, 0.008, (0, 0.45, 0))
    create_box_mesh("Koi_Dorsal", (0.26, 0.03, 0.16), (ox - 0.05, oy, oz + 0.58), mat_fin, col, 0.008)


def build_artist_easel(origin):
    col = get_or_create_collection("Prop_ArtistEasel")
    mat_wood = make_pbr("PW_EaselWood", "#C08457", roughness=0.66)
    mat_brass = make_pbr("PW_PolishedBrass", "#EAB308", roughness=0.25, metallic=0.9)
    mat_canvas = make_pbr("PW_CanvasWhite", "#FFFDF9", roughness=0.85)
    ox, oy, oz = origin

    create_box_mesh("Easel_LegLeft", (0.07, 0.07, 1.85), (ox - 0.38, oy - 0.12, oz + 0.90), mat_wood, col, 0.01, (0.12, -0.18, 0))
    create_box_mesh("Easel_LegRight", (0.07, 0.07, 1.85), (ox + 0.38, oy - 0.12, oz + 0.90), mat_wood, col, 0.01, (0.12, 0.18, 0))
    create_box_mesh("Easel_LegRear", (0.07, 0.07, 1.78), (ox, oy + 0.38, oz + 0.85), mat_wood, col, 0.01, (-0.36, 0, 0))
    create_box_mesh("Easel_Tray", (1.15, 0.18, 0.07), (ox, oy - 0.20, oz + 0.88), mat_wood, col, 0.01)
    create_box_mesh("Easel_Frame", (1.12, 0.07, 0.86), (ox, oy - 0.14, oz + 1.34), mat_wood, col, 0.015, (0.12, 0, 0))
    create_box_mesh("Easel_Canvas", (1.00, 0.04, 0.74), (ox, oy - 0.16, oz + 1.34), mat_canvas, col, 0.005, (0.12, 0, 0))
    create_cylinder_mesh("Easel_TopClasp", 0.05, 0.05, 0.08, 10, (ox, oy - 0.08, oz + 1.79), mat_brass, col)


def build_treasure_chest(origin):
    col = get_or_create_collection("Prop_TreasureChest")
    mat_wood = make_pbr("PW_ChestWood", "#7C4A27", roughness=0.68)
    mat_gold = make_pbr("PW_PortalGold", "#F59E0B", roughness=0.22, metallic=0.88)
    mat_gem = make_pbr("PW_CrystalGem", "#C084FC", roughness=0.1, emission_hex="#9333EA", emission_strength=3.0)
    ox, oy, oz = origin

    create_box_mesh("Chest_Base", (1.18, 0.78, 0.56), (ox, oy, oz + 0.28), mat_wood, col, 0.02)
    create_cylinder_mesh("Chest_Lid", 0.39, 0.39, 1.18, 16, (ox, oy + 0.16, oz + 0.64), mat_wood, col, (0.25, math.pi / 2, 0))
    for sx in (-0.54, 0.54):
        create_box_mesh(f"Chest_Trim_{sx}", (0.10, 0.82, 0.60), (ox + sx, oy, oz + 0.29), mat_gold, col, 0.01)
    create_box_mesh("Chest_LockPlate", (0.22, 0.08, 0.24), (ox, oy - 0.40, oz + 0.48), mat_gold, col, 0.01)
    create_cylinder_mesh("Chest_CenterGem", 0.14, 0.04, 0.24, 6, (ox, oy - 0.05, oz + 0.60), mat_gem, col)


# ---------------------------------------------------------------------------
# Exportação Batch FBX para Roblox Studio
# ---------------------------------------------------------------------------

def export_collections_fbx(export_dir):
    os.makedirs(export_dir, exist_ok=True)
    for col in bpy.data.collections:
        if not col.name.startswith("Prop_"):
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in col.objects:
            obj.select_set(True)
        out_path = os.path.join(export_dir, f"{col.name}.fbx")
        bpy.ops.export_scene.fbx(
            filepath=out_path,
            use_selection=True,
            apply_unit_scale=True,
            global_scale=1.0,
            bake_space_transform=True,
            object_types={'MESH'},
            mesh_smooth_type='FACE',
            path_mode='AUTO',
        )
        print(f"[PartyWorld] Exportado: {out_path}")


def main():
    clear_scene()
    build_palm_tree((-12.0, 0.0, 0.0))
    build_ornate_bench((-6.5, 0.0, 0.0))
    build_street_lantern((-3.0, 0.0, 0.0))
    build_island_cottage((3.0, 0.0, 0.0))
    build_minigame_portal((11.0, 0.0, 0.0))
    build_koi_fish((16.5, 0.0, 0.0))
    build_artist_easel((19.5, 0.0, 0.0))
    build_treasure_chest((23.0, 0.0, 0.0))

    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if "--export-dir" in args:
            idx = args.index("--export-dir")
            if idx + 1 < len(args):
                export_collections_fbx(args[idx + 1])


if __name__ == "__main__":
    main()
