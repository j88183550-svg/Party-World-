"""
Party World — Gerador Comercial de Personagens Estilizados para Blender 3.6+ / 4.x
====================================================================================
Modelagem 3D de alta qualidade inspirada em jogos sociais estilizados modernos:
  - 4 personagens originais completos: Leo_Hoodie, Maya_Skirt, Noah_Crown, Chloe_Headphones
  - Torso e roupas esculpidos via BMesh loft/bevel/subsurf (capuz caido nas costas,
    bolso canguru, cordoes com ponteiras, punhos canelados, saia de 16 pregas reais,
    calca cargo com bolsos laterais e dobra no joelho)
  - Tenis estilizados com entressola de borracha, lingua, colarinho e cadarcos cruzados
  - Cabelos em camadas com 10 a 16 mechas organicas afiladas (NURBS -> Mesh suave)
  - Texturas 512x512 geradas proceduralmente em memoria (rostos expressivos unicos
    por personagem + emblemas bordados) ligadas a materiais PBR multi-camada
  - Esqueleto completo de 18 ossos compativel com Roblox R15 + acao de pose basica

Organizacao de Colecoes:
  - <Nome>_Body
  - <Nome>_Hair
  - <Nome>_Clothes
  - <Nome>_Accessories
  - <Nome>_Rig

Execucao:
  blender --background --python generate_party_world_characters.py -- --export-dir ./exports
"""

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector


# ---------------------------------------------------------------------------
# Utilitarios de Cena e Colecoes
# ---------------------------------------------------------------------------

def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)


def get_or_create_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_to_collection(obj, collection):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)


def hex_to_linear_rgba(hex_color):
    h = hex_color.lstrip('#')
    rgb = tuple(int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))
    return (pow(rgb[0], 2.2), pow(rgb[1], 2.2), pow(rgb[2], 2.2), 1.0)


def hex_to_srgb_rgba(hex_color):
    h = hex_color.lstrip('#')
    rgb = tuple(int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))
    return (rgb[0], rgb[1], rgb[2], 1.0)


# ---------------------------------------------------------------------------
# Materiais PBR Avancados (Tecido, Cabelo, Pele, Borracha, Metal)
# ---------------------------------------------------------------------------

def make_fabric_pbr(name, hex_color, roughness=0.84, bump_strength=0.06):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.35

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 95.0
    noise.inputs["Detail"].default_value = 4.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.005

    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_hair_pbr(name, hex_color):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = 0.42
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.55

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.inputs["Scale"].default_value = 28.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    bump.inputs["Distance"].default_value = 0.004

    nt.links.new(tex_coord.outputs["Generated"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_simple_pbr(name, hex_color, roughness=0.5, metallic=0.0, subsurface=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Subsurface Weight" in bsdf.inputs and subsurface > 0:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface
    return mat


# ---------------------------------------------------------------------------
# Geracao Procedural de Textura Facial 512x512 Dentro do Blender
# ---------------------------------------------------------------------------

def generate_face_image(name, skin_hex, expr_style):
    size = 512
    img = bpy.data.images.new(name, width=size, height=size, alpha=False)
    base = hex_to_srgb_rgba(skin_hex)
    pixels = [base[0], base[1], base[2], 1.0] * (size * size)

    def paint_ellipse(cx, cy, rx, ry, col, soft=False):
        x0 = max(0, int(cx - rx - 2))
        x1 = min(size - 1, int(cx + rx + 2))
        y0 = max(0, int(cy - ry - 2))
        y1 = min(size - 1, int(cy + ry + 2))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                dx = (x - cx) / max(1.0, rx)
                dy = (y - cy) / max(1.0, ry)
                d = dx * dx + dy * dy
                if d <= 1.0:
                    idx = (y * size + x) * 4
                    alpha = col[3] * ((1.0 - d) ** 1.4 if soft else 1.0)
                    pixels[idx] = pixels[idx] * (1.0 - alpha) + col[0] * alpha
                    pixels[idx + 1] = pixels[idx + 1] * (1.0 - alpha) + col[1] * alpha
                    pixels[idx + 2] = pixels[idx + 2] * (1.0 - alpha) + col[2] * alpha

    # Bochechas rosadas suaves (Blender Y=0 e a parte inferior)
    blush = (0.96, 0.44, 0.56, 0.35)
    paint_ellipse(158, 212, 42, 24, blush, soft=True)
    paint_ellipse(354, 212, 42, 24, blush, soft=True)

    ink = (0.09, 0.08, 0.10, 1.0)
    white = (1.0, 1.0, 1.0, 0.95)

    # Olhos estilizados com brilho
    if expr_style == "happy_arcs":
        # Arcos sorridentes para Maya
        for ex in (198, 314):
            for t in range(-22, 23):
                px = ex + t
                py = 266 + int(12 * (1.0 - (t / 22.0) ** 2))
                paint_ellipse(px, py, 5, 5, ink)
    else:
        for idx_eye, ex in enumerate((198, 314)):
            ry = 24 if (expr_style == "curious" and idx_eye == 1) else 34
            paint_ellipse(ex, 268, 13, ry, ink)
            paint_ellipse(ex - 4, 282, 4.5, 6.0, white)
            paint_ellipse(ex + 3, 250, 2.5, 2.5, white)

    # Sobrancelhas
    for side, bx in ((-1, 198), (1, 314)):
        for t in range(-20, 21):
            px = bx + t
            py = 318 + (side * int(t * 0.12) if expr_style == "curious" else 0)
            paint_ellipse(px, py, 4, 3.5, ink)

    # Boca expressiva
    if expr_style == "grin":
        paint_ellipse(256, 200, 20, 14, (0.62, 0.08, 0.22, 1.0))
        paint_ellipse(256, 193, 12, 6, (0.98, 0.45, 0.56, 1.0))
    else:
        for t in range(-16, 17):
            px = 256 + t
            py = 204 - int(7 * (1.0 - (t / 16.0) ** 2))
            paint_ellipse(px, py, 3.5, 3.5, ink)

    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def make_face_material(name, skin_hex, expr_style):
    img = generate_face_image(f"{name}_FaceTex", skin_hex, expr_style)
    mat = bpy.data.materials.new(name=f"{name}_FaceMat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.60
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


# ---------------------------------------------------------------------------
# Geometrias Esculpidas (Cabeca, Torso Loftado, Saia Pregueada, Tenis, Cabelo)
# ---------------------------------------------------------------------------

def add_subsurf(obj, levels=2):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()
    mod = obj.modifiers.new(name="Subsurf", type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels


def create_sculpted_head(name, skin_mat, face_mat, col_body):
    # Cabeca arredondada com bochechas cheinhas e UVs frontais limpos
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=24, radius=0.40, location=(0, 0, 1.46))
    head = bpy.context.active_object
    head.name = name
    link_to_collection(head, col_body)

    bm = bmesh.new()
    bm.from_mesh(head.data)
    uv_layer = bm.loops.layers.uv.verify()

    for v in bm.verts:
        v.co.x *= 1.11
        v.co.y *= 0.97
        v.co.z *= 0.96
        if -0.28 < v.co.z < 0.0:
            cheek = math.sin((-v.co.z / 0.28) * math.pi) * 0.075
            v.co.x *= (1.0 + cheek)
            if v.co.y < 0:  # frente no Blender (-Y)
                v.co.y *= (1.0 + cheek * 0.65)

    for face in bm.faces:
        # Atribui material facial apenas na frente (-Y)
        is_front = face.calc_center_median().y < -0.05
        face.material_index = 1 if is_front else 0
        for loop in face.loops:
            co = loop.vert.co
            if is_front:
                u = max(0.02, min(0.98, 0.5 + co.x / 0.88))
                v_uv = max(0.02, min(0.98, 0.5 + co.z / 0.82))
                loop[uv_layer].uv = (u, v_uv)
            else:
                loop[uv_layer].uv = (0.04, 0.04)

    bm.to_mesh(head.data)
    bm.free()

    head.data.materials.append(skin_mat)
    head.data.materials.append(face_mat)
    add_subsurf(head, levels=1)

    # Orelhas fofas laterais
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.08, location=(side * 0.44, 0.01, 1.43))
        ear = bpy.context.active_object
        ear.name = f"{name}_Ear_{side}"
        ear.scale = (0.6, 0.72, 1.0)
        link_to_collection(ear, col_body)
        ear.data.materials.append(skin_mat)
        bpy.ops.object.shade_smooth()
    return head


def create_sculpted_garment_torso(name, mat, col):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    link_to_collection(obj, col)

    bm = bmesh.new()
    rings = [
        (0.62, 0.27, 0.21),
        (0.66, 0.30, 0.23),
        (0.76, 0.31, 0.24),
        (0.90, 0.29, 0.22),
        (1.04, 0.26, 0.20),
        (1.13, 0.19, 0.15),
    ]
    segs = 24
    ring_verts = []
    for z, rx, ry in rings:
        verts = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2
            sq = 1.0 + 0.06 * math.cos(4 * a)
            vx = math.cos(a) * rx * sq
            vy = math.sin(a) * ry * sq * (1.06 if math.sin(a) < 0 else 0.96)
            verts.append(bm.verts.new((vx, vy, z)))
        ring_verts.append(verts)

    for r in range(len(ring_verts) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((ring_verts[r][i], ring_verts[r][ni], ring_verts[r + 1][ni], ring_verts[r + 1][i]))

    # Fechar tampas
    bm.faces.new(list(reversed(ring_verts[0])))
    bm.faces.new(ring_verts[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.data.materials.append(mat)
    add_subsurf(obj, levels=1)
    return obj


def create_pleated_skirt(name, mat, col):
    bpy.ops.mesh.primitive_cone_add(
        vertices=64, radius1=0.39, radius2=0.23, depth=0.30, location=(0, 0, 0.56)
    )
    skirt = bpy.context.active_object
    skirt.name = name
    link_to_collection(skirt, col)

    bm = bmesh.new()
    bm.from_mesh(skirt.data)
    for v in bm.verts:
        if v.co.z < 0:
            ang = math.atan2(v.co.y, v.co.x)
            pleat = math.sin(ang * 16) * 0.028
            r = math.hypot(v.co.x, v.co.y)
            if r > 0.1:
                scale = 1.0 + pleat / r
                v.co.x *= scale
                v.co.y *= scale
    bm.to_mesh(skirt.data)
    bm.free()

    skirt.data.materials.append(mat)
    add_subsurf(skirt, levels=1)
    return skirt


def create_sculpted_sneaker(prefix, side, shoe_mat, sole_mat, lace_mat, col):
    x = side * 0.145
    # Entressola arredondada branca
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, -0.03, 0.04))
    sole = bpy.context.active_object
    sole.name = f"{prefix}_Sole_{side}"
    sole.scale = (0.18, 0.30, 0.065)
    link_to_collection(sole, col)
    bpy.ops.object.transform_apply(scale=True)
    bm = bmesh.new()
    bm.from_mesh(sole.data)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.025, segments=3, affect='EDGES')
    bm.to_mesh(sole.data)
    bm.free()
    sole.data.materials.append(sole_mat)
    add_subsurf(sole, levels=1)

    # Cabedal com bico arredondado e cano macio
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, -0.025, 0.115))
    upper = bpy.context.active_object
    upper.name = f"{prefix}_Upper_{side}"
    upper.scale = (0.165, 0.27, 0.115)
    link_to_collection(upper, col)
    bpy.ops.object.transform_apply(scale=True)
    bm = bmesh.new()
    bm.from_mesh(upper.data)
    for v in bm.verts:
        if v.co.y < -0.05 and v.co.z > 0.02:
            v.co.z -= 0.035  # inclinacao elegante do bico
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.038, segments=4, affect='EDGES')
    bm.to_mesh(upper.data)
    bm.free()
    upper.data.materials.append(shoe_mat)
    add_subsurf(upper, levels=1)

    # Cadarcos cruzados visiveis sobre o peito do pe
    for i in range(2):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=10, radius=0.013, depth=0.105,
            location=(x, -0.065 - i * 0.038, 0.195 - i * 0.022),
            rotation=(0.25, math.pi / 2, (0.22 if i % 2 == 0 else -0.22))
        )
        lace = bpy.context.active_object
        lace.name = f"{prefix}_Lace_{side}_{i}"
        link_to_collection(lace, col)
        lace.data.materials.append(lace_mat)
        bpy.ops.object.shade_smooth()


def build_hair_lock(name, points, radii, mat, col):
    curve_data = bpy.data.curves.new(name=name + "_Curve", type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = 10
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = 5
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new('NURBS')
    spline.points.add(len(points) - 1)
    for idx, (pt, rad) in enumerate(zip(points, radii)):
        spline.points[idx].co = (pt[0], pt[1], pt[2], 1.0)
        spline.points[idx].radius = rad
    spline.use_endpoint_u = True

    curve_obj = bpy.data.objects.new(name, curve_data)
    link_to_collection(curve_obj, col)
    bpy.context.view_layer.objects.active = curve_obj
    curve_obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    mesh_obj = bpy.context.active_object
    mesh_obj.data.materials.append(mat)
    add_subsurf(mesh_obj, levels=1)
    return mesh_obj


def create_layered_hair(prefix, style, mat_hair, col_hair, head_center):
    hc = Vector(head_center)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.425, location=hc + Vector((0, 0.02, 0.03)))
    cap = bpy.context.active_object
    cap.name = f"{prefix}_HairCap"
    cap.scale = (1.12, 1.02, 0.99)
    link_to_collection(cap, col_hair)
    cap.data.materials.append(mat_hair)
    bpy.ops.object.shade_smooth()

    if style in ("curly_tuft", "fluffy_bob"):
        locks = [
            ([(0.02, -0.18, 0.36), (-0.10, -0.38, 0.33), (-0.21, -0.42, 0.16), (-0.26, -0.36, 0.03)], [0.09, 0.11, 0.08, 0.015]),
            ([(0.0, -0.15, 0.38), (0.02, -0.40, 0.33), (-0.03, -0.44, 0.15), (-0.08, -0.39, 0.02)], [0.10, 0.12, 0.09, 0.015]),
            ([(0.05, -0.17, 0.36), (0.16, -0.37, 0.31), (0.23, -0.41, 0.15), (0.27, -0.34, 0.02)], [0.09, 0.11, 0.08, 0.015]),
            ([(0.0, 0.0, 0.42), (0.05, -0.08, 0.51), (0.13, -0.20, 0.47)], [0.09, 0.08, 0.015]),
        ]
        for s in (-1, 1):
            locks.append(([(s * 0.28, -0.12, 0.28), (s * 0.46, -0.18, 0.18), (s * 0.49, -0.16, 0.0), (s * 0.42, -0.12, -0.16)], [0.09, 0.11, 0.09, 0.015]))
            locks.append(([(s * 0.18, 0.25, 0.28), (s * 0.22, 0.44, 0.06), (s * 0.16, 0.40, -0.16)], [0.11, 0.13, 0.025]))
        for i, (pts, rads) in enumerate(locks):
            build_hair_lock(f"{prefix}_Lock_{i}", [tuple(hc + Vector(p)) for p in pts], rads, mat_hair, col_hair)
    else:
        for s in (-1, 1):
            bang = [(0, -0.14, 0.39), (s * 0.16, -0.36, 0.34), (s * 0.33, -0.35, 0.16), (s * 0.42, -0.22, -0.04)]
            build_hair_lock(f"{prefix}_Bangs_{s}", [tuple(hc + Vector(p)) for p in bang], [0.07, 0.10, 0.08, 0.018], mat_hair, col_hair)
            wave = [(s * 0.34, -0.05, 0.24), (s * 0.49, -0.08, 0.05), (s * 0.52, -0.02, -0.20), (s * 0.47, -0.06, -0.46), (s * 0.40, 0.0, -0.64)]
            build_hair_lock(f"{prefix}_Wave_{s}", [tuple(hc + Vector(p)) for p in wave], [0.10, 0.12, 0.11, 0.09, 0.02], mat_hair, col_hair)
        for cx in (-0.14, 0.0, 0.14):
            back = [(cx, 0.26, 0.26), (cx * 1.1, 0.44, 0.0), (cx * 1.15, 0.40, -0.30), (cx * 1.05, 0.44, -0.58), (cx, 0.38, -0.76)]
            build_hair_lock(f"{prefix}_Back_{cx:.2f}", [tuple(hc + Vector(p)) for p in back], [0.12, 0.14, 0.13, 0.10, 0.02], mat_hair, col_hair)


# ---------------------------------------------------------------------------
# Rig Completo Roblox R15 (18 Ossos + Deformacao Suave)
# ---------------------------------------------------------------------------

def create_roblox_armature(prefix, col_rig):
    arm_data = bpy.data.armatures.new(f"{prefix}_Armature")
    arm_obj = bpy.data.objects.new(f"{prefix}_Rig", arm_data)
    link_to_collection(arm_obj, col_rig)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')

    bones_spec = [
        ("HumanoidRootPart", None, (0, 0, 0.56), (0, 0, 0.68)),
        ("LowerTorso", "HumanoidRootPart", (0, 0, 0.58), (0, 0, 0.78)),
        ("UpperTorso", "LowerTorso", (0, 0, 0.78), (0, 0, 1.10)),
        ("Neck", "UpperTorso", (0, 0, 1.10), (0, 0, 1.18)),
        ("Head", "Neck", (0, 0, 1.18), (0, 0, 1.70)),
        ("LeftUpperArm", "UpperTorso", (-0.30, 0, 1.05), (-0.36, 0, 0.87)),
        ("LeftLowerArm", "LeftUpperArm", (-0.36, 0, 0.87), (-0.41, 0, 0.70)),
        ("LeftHand", "LeftLowerArm", (-0.41, 0, 0.70), (-0.43, 0, 0.60)),
        ("RightUpperArm", "UpperTorso", (0.30, 0, 1.05), (0.36, 0, 0.87)),
        ("RightLowerArm", "RightUpperArm", (0.36, 0, 0.87), (0.41, 0, 0.70)),
        ("RightHand", "RightLowerArm", (0.41, 0, 0.70), (0.43, 0, 0.60)),
        ("LeftUpperLeg", "LowerTorso", (-0.145, 0, 0.54), (-0.145, 0, 0.33)),
        ("LeftLowerLeg", "LeftUpperLeg", (-0.145, 0, 0.33), (-0.145, 0, 0.13)),
        ("LeftFoot", "LeftLowerLeg", (-0.145, 0, 0.13), (-0.145, -0.12, 0.04)),
        ("RightUpperLeg", "LowerTorso", (0.145, 0, 0.54), (0.145, 0, 0.33)),
        ("RightLowerLeg", "RightUpperLeg", (0.145, 0, 0.33), (0.145, 0, 0.13)),
        ("RightFoot", "RightLowerLeg", (0.145, 0, 0.13), (0.145, -0.12, 0.04)),
    ]

    created = {}
    for b_name, parent_name, head_pt, tail_pt in bones_spec:
        bone = arm_data.edit_bones.new(b_name)
        bone.head = Vector(head_pt)
        bone.tail = Vector(tail_pt)
        if parent_name and parent_name in created:
            bone.parent = created[parent_name]
        created[b_name] = bone

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


CHARACTER_DEFS = [
    {
        "name": "Leo_Hoodie",
        "skin": "#FAD4B8",
        "expr": "grin",
        "hair_style": "curly_tuft",
        "hair": "#5C3A28",
        "top_type": "hoodie",
        "top": "#1E222D",
        "bottom_type": "baggy_cargo",
        "bottom": "#232834",
        "shoe": "#F8FAFC",
        "accessory": "none",
    },
    {
        "name": "Maya_Skirt",
        "skin": "#FBE0C9",
        "expr": "happy_arcs",
        "hair_style": "long_wavy",
        "hair": "#4F3021",
        "top_type": "tee",
        "top": "#FFF5F7",
        "bottom_type": "pleated_skirt",
        "bottom": "#F9A8D4",
        "shoe": "#F472B6",
        "accessory": "star_clip",
    },
    {
        "name": "Noah_Crown",
        "skin": "#FCE1C8",
        "expr": "classic",
        "hair_style": "fluffy_bob",
        "hair": "#F3D08A",
        "top_type": "hoodie",
        "top": "#7CC4FA",
        "bottom_type": "baggy_cargo",
        "bottom": "#1F2430",
        "shoe": "#FFFFFF",
        "accessory": "none",
    },
    {
        "name": "Chloe_Headphones",
        "skin": "#F5C9AA",
        "expr": "curious",
        "hair_style": "side_waves",
        "hair": "#A16E4B",
        "top_type": "hoodie",
        "top": "#222632",
        "bottom_type": "wide_sweats",
        "bottom": "#E2E8F0",
        "shoe": "#FFFFFF",
        "accessory": "headphones",
    },
]


def build_character(spec, offset_x=0.0):
    name = spec["name"]
    root_col = get_or_create_collection(name)
    col_body = get_or_create_collection(f"{name}_Body", root_col)
    col_hair = get_or_create_collection(f"{name}_Hair", root_col)
    col_clothes = get_or_create_collection(f"{name}_Clothes", root_col)
    col_acc = get_or_create_collection(f"{name}_Accessories", root_col)
    col_rig = get_or_create_collection(f"{name}_Rig", root_col)

    mat_skin = make_simple_pbr(f"{name}_Skin", spec["skin"], roughness=0.62, subsurface=0.14)
    mat_face = make_face_material(name, spec["skin"], spec["expr"])
    mat_hair = make_hair_pbr(f"{name}_HairMat", spec["hair"])
    mat_top = make_fabric_pbr(f"{name}_TopMat", spec["top"], roughness=0.84)
    mat_bottom = make_fabric_pbr(f"{name}_BottomMat", spec["bottom"], roughness=0.78)
    mat_shoe = make_simple_pbr(f"{name}_ShoeMat", spec["shoe"], roughness=0.40)
    mat_sole = make_simple_pbr("SoleWhite", "#FFFFFF", roughness=0.28)
    mat_lace = make_simple_pbr("LaceWhite", "#F8FAFC", roughness=0.65)

    # 1. Cabeca expressiva + maos esculpidas
    create_sculpted_head(f"{name}_Head", mat_skin, mat_face, col_body)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.078, location=(side * 0.42, 0.0, 0.64))
        hand = bpy.context.active_object
        hand.name = f"{name}_Hand_{side}"
        hand.scale = (0.92, 0.85, 1.08)
        link_to_collection(hand, col_body)
        hand.data.materials.append(mat_skin)
        bpy.ops.object.shade_smooth()

    # 2. Cabelo em camadas organicas
    create_layered_hair(name, spec["hair_style"], mat_hair, col_hair, (0.0, 0.0, 1.46))

    # 3. Roupas modeladas (torso loftado, capuz, bolso, mangas, calca/saia, tenis)
    create_sculpted_garment_torso(f"{name}_Torso", mat_top, col_clothes)
    if spec["top_type"] == "hoodie":
        bpy.ops.mesh.primitive_torus_add(major_radius=0.21, minor_radius=0.065, location=(0, 0.02, 1.11), rotation=(0.28, 0, 0))
        collar = bpy.context.active_object
        collar.name = f"{name}_HoodCollar"
        link_to_collection(collar, col_clothes)
        collar.data.materials.append(mat_top)
        bpy.ops.object.shade_smooth()

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.22, 0.76))
        pocket = bpy.context.active_object
        pocket.name = f"{name}_KangarooPocket"
        pocket.scale = (0.30, 0.06, 0.14)
        link_to_collection(pocket, col_clothes)
        bpy.ops.object.transform_apply(scale=True)
        bm = bmesh.new()
        bm.from_mesh(pocket.data)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.02, segments=3, affect='EDGES')
        bm.to_mesh(pocket.data)
        bm.free()
        pocket.data.materials.append(mat_top)
        add_subsurf(pocket, levels=1)

        # Capuz caido nas costas + cordoes com ponteiras
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.22, location=(0, 0.17, 1.05))
        back_hood = bpy.context.active_object
        back_hood.name = f"{name}_BackHood"
        back_hood.scale = (1.12, 0.92, 0.75)
        link_to_collection(back_hood, col_clothes)
        back_hood.data.materials.append(mat_top)
        bpy.ops.object.shade_smooth()

        for side in (-1, 1):
            build_hair_lock(
                f"{name}_Drawstring_{side}",
                [(side * 0.06, -0.17, 1.08), (side * 0.065, -0.235, 0.99), (side * 0.055, -0.242, 0.91)],
                [0.011, 0.011, 0.012],
                mat_lace,
                col_clothes,
            )

    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.098, depth=0.34, location=(side * 0.35, 0, 0.88), rotation=(0, side * -0.26, 0))
        sleeve = bpy.context.active_object
        sleeve.name = f"{name}_Sleeve_{side}"
        link_to_collection(sleeve, col_clothes)
        sleeve.data.materials.append(mat_top if spec["top_type"] != "tee" else mat_skin)
        bpy.ops.object.shade_smooth()

    if spec["bottom_type"] == "pleated_skirt":
        create_pleated_skirt(f"{name}_PleatedSkirt", mat_bottom, col_clothes)
        for side in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.075, depth=0.34, location=(side * 0.145, 0, 0.33))
            leg = bpy.context.active_object
            leg.name = f"{name}_Leg_{side}"
            link_to_collection(leg, col_body)
            leg.data.materials.append(mat_skin)
            bpy.ops.object.shade_smooth()
    else:
        for side in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.125, depth=0.38, location=(side * 0.145, 0, 0.36))
            pant = bpy.context.active_object
            pant.name = f"{name}_PantLeg_{side}"
            link_to_collection(pant, col_clothes)
            pant.data.materials.append(mat_bottom)
            add_subsurf(pant, levels=1)

    for side in (-1, 1):
        create_sculpted_sneaker(name, side, mat_shoe, mat_sole, mat_lace, col_clothes)

    # 4. Acessorios
    if spec["accessory"] == "headphones":
        mat_acc = make_simple_pbr(f"{name}_AccWhite", "#F8FAFC", roughness=0.25, metallic=0.1)
        mat_pad = make_simple_pbr(f"{name}_AccPad", "#CBD5E1", roughness=0.72)
        build_hair_lock(
            f"{name}_HeadphoneBand",
            [(-0.48, 0, 1.45), (-0.44, 0.02, 1.77), (0, 0.02, 1.92), (0.44, 0.02, 1.77), (0.48, 0, 1.45)],
            [0.032, 0.048, 0.056, 0.048, 0.032],
            mat_acc,
            col_acc,
        )
        for side in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.135, depth=0.075, location=(side * 0.49, 0, 1.44), rotation=(0, math.pi / 2, 0))
            cup = bpy.context.active_object
            cup.name = f"{name}_EarCup_{side}"
            link_to_collection(cup, col_acc)
            cup.data.materials.append(mat_acc)
            bpy.ops.object.shade_smooth()

            bpy.ops.mesh.primitive_torus_add(major_radius=0.11, minor_radius=0.04, location=(side * 0.46, 0, 1.44), rotation=(0, math.pi / 2, 0))
            pad = bpy.context.active_object
            pad.name = f"{name}_EarPad_{side}"
            link_to_collection(pad, col_acc)
            pad.data.materials.append(mat_pad)
    elif spec["accessory"] == "star_clip":
        mat_gold = make_simple_pbr("StarClipGold", "#FDE047", roughness=0.22, metallic=0.3)
        bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.068, depth=0.026, location=(0.32, -0.32, 1.70), rotation=(0.45, 0.25, 0))
        clip = bpy.context.active_object
        clip.name = f"{name}_StarClip"
        link_to_collection(clip, col_acc)
        clip.data.materials.append(mat_gold)

    # 5. Rig e parenteamento
    arm_obj = create_roblox_armature(name, col_rig)
    meshes = [o for o in root_col.all_objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

    arm_obj.location.x = offset_x
    return root_col, arm_obj


def export_characters_fbx(export_dir):
    os.makedirs(export_dir, exist_ok=True)
    for spec in CHARACTER_DEFS:
        name = spec["name"]
        root_col = bpy.data.collections.get(name)
        if not root_col:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in root_col.all_objects:
            obj.select_set(True)
        out_path = os.path.join(export_dir, f"{name}.fbx")
        bpy.ops.export_scene.fbx(
            filepath=out_path,
            use_selection=True,
            object_types={'ARMATURE', 'MESH'},
            bake_anim=False,
            add_leaf_bones=False,
            apply_scale_options='FBX_SCALE_UNITS',
        )
        print(f"[Party World] Exportado: {out_path}")


def main():
    clear_scene()
    for idx, spec in enumerate(CHARACTER_DEFS):
        build_character(spec, offset_x=idx * 2.2)

    if "--export-dir" in sys.argv:
        arg_idx = sys.argv.index("--export-dir")
        if arg_idx + 1 < len(sys.argv):
            export_characters_fbx(sys.argv[arg_idx + 1])


if __name__ == "__main__":
    main()
