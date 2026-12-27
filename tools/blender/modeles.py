"""Modèles 3D du jeu (lots 53 et 55 à 58), fabriqués avec Blender 5.3. Voir README.md.

Repère du jeu : x et y au sol, z en hauteur, en cases. Un poste part du coin arrière de son bureau et
son occupant regarde vers -x. Blender a l'axe y inversé ; le fichier produit suit three.js (x, hauteur, y).
"""
import json
import math
import random
import struct
import sys
from functools import partial
from pathlib import Path

import bpy  # avant bmesh et mathutils, qu'il fournit
import bmesh
import numpy as np
from mathutils import Matrix, Vector

OUT = Path(__file__).resolve().parents[2] / 'src/ui/game/scene/models'
TOP = 34 / 60  # hauteur d'un bureau et de l'établi : 34 pixels du modèle
TABLE = 0.55  # table d'emballage et banc de test, comme dans `production.ts`
WHITE = '#ffffff'  # parties teintées par le jeu
DARK, CREAM, METAL, SLATE, IVORY = '#2b2a33', '#e2d8c2', '#9aa1a9', '#4b5364', '#fdf6e3'
OAK, WALNUT, PINE = '#c98a55', '#8c5a33', '#a56b3d'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 128
scene.cycles.seed = 1
scene.world = bpy.data.worlds.new('monde')
scene.world.light_settings.distance = 0.7
scene.render.bake.target = 'VERTEX_COLORS'

pieces = []
PAS = 0  # découpe la plus fine permise, réglée par `asset`


def linear(hexa):
    def one(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(one(int(hexa[i:i + 2], 16) / 255) for i in (1, 3, 5))


# --- Formes de base -----------------------------------------------------------------------------

def add(bm, color, smooth, place=Matrix()):
    mesh = bpy.data.meshes.new('piece')
    bm.transform(place)
    bm.to_mesh(mesh)
    bm.free()
    mat = bpy.data.materials.get(color) or bpy.data.materials.new(color)
    mat.use_nodes = True
    mesh.materials.append(mat)
    mesh.polygons.foreach_set('use_smooth', [smooth] * len(mesh.polygons))
    obj = bpy.data.objects.new('piece', mesh)
    bpy.context.collection.objects.link(obj)
    pieces.append(obj)


def box(x, y, z, w, d, h, color, bevel=0.03, step=0.2, turn=None):
    """Pavé aux arêtes arrondies ; `step` découpe les grandes faces pour que l'ombre douce s'y inscrive."""
    step = max(step, PAS)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    for axis, length in enumerate((w, d, h)):
        cuts = min(30, int(length / step))
        if cuts:
            along = [e for e in bm.edges if abs(abs((e.verts[0].co - e.verts[1].co)[axis]) - length) < 1e-5]
            bmesh.ops.subdivide_edges(bm, edges=along, cuts=cuts, use_grid_fill=True)
    bevel = min(bevel, min(w, d, h) * 0.45)
    if bevel > 0.004:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1]
        bmesh.ops.bevel(bm, geom=sharp, offset=bevel, segments=2, affect='EDGES', profile=0.5, clamp_overlap=True)
    place = Matrix.Translation((x + w / 2, -(y + d / 2), z + h / 2))
    add(bm, color, bevel > 0.004, place @ turn if turn else place)


def ball(x, y, z, r, color, scale=(1, 1, 1), seg=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2 + 1, radius=r)
    add(bm, color, True, Matrix.Translation((x, -y, z)) @ Matrix.Diagonal((*scale, 1)))


def cylinder(x, y, z, r, h, color, r2=None, seg=16, turn=Matrix()):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1])
    add(bm, color, True, Matrix.Translation((x, -y, z + h / 2)) @ turn)


def limb(a, b, r, color, ends=(True, True), seg=10):
    a, b = Vector((a[0], -a[1], a[2])), Vector((b[0], -b[1], b[2]))
    v = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=r, radius2=r * 0.88, depth=v.length)
    add(bm, color, True, Matrix.Translation((a + b) / 2) @ v.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    for p, on, k in ((a, ends[0], 1), (b, ends[1], 0.88)):
        if on:
            ball(p.x, -p.y, p.z, r * k, color, seg=seg)


def ring(x, y, z, r, thick, color, seg=20, flat=False, sides=6):
    """Anneau face au joueur, ou posé à plat (`flat`)."""
    p = [(x + r * math.cos(k * math.tau / seg), r * math.sin(k * math.tau / seg)) for k in range(seg)]
    at = [(a, y + b, z) if flat else (a, y, z + b) for a, b in p]
    for k in range(seg):
        limb(at[k], at[(k + 1) % seg], thick, color, (False, True), sides)


UP_X = Matrix.Rotation(math.pi / 2, 4, 'Y')  # cylindre couché, face vers +x
UP_Y = Matrix.Rotation(math.pi / 2, 4, 'X')  # cylindre couché, face vers le joueur


# --- Fabrication : ombre douce, puis écriture ----------------------------------------------------

def asset(name, build, ground=0.0, shade=0.62, pas=0):
    """Construit une partie et inscrit dans ses couleurs l'ombre douce qu'elle reçoit. `ground` : hauteur du support."""
    global PAS
    PAS = pas
    pieces.clear()
    build()
    bpy.ops.object.select_all(action='DESELECT')
    for p in pieces:
        p.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    if len(pieces) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    mesh = obj.data
    colors = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    mesh.color_attributes.active_color = colors
    support = None
    if ground is not None:
        plane = bpy.data.meshes.new('support')
        plane.from_pydata([(-60, -60, ground - 0.002), (60, -60, ground - 0.002), (60, 60, ground - 0.002), (-60, 60, ground - 0.002)], [], [(0, 1, 2, 3)])
        support = bpy.data.objects.new('support', plane)
        bpy.context.collection.objects.link(support)
    bpy.ops.object.bake(type='AO')
    if support:
        bpy.data.objects.remove(support)

    mesh.calc_loop_triangles()
    n = len(mesh.loops)
    ao = np.empty(n * 4, np.float32)
    colors.data.foreach_get('color', ao)
    ao = np.clip(ao.reshape(-1, 4)[:, 0] / 0.95, 0, 1)
    vertex = np.empty(n, np.int64)
    mesh.loops.foreach_get('vertex_index', vertex)
    # Sommet partagé entre facettes lisses : même ombre partout, sinon le calcul laisse des traces.
    total, count = np.zeros(len(mesh.vertices)), np.zeros(len(mesh.vertices))
    np.add.at(total, vertex, ao)
    np.add.at(count, vertex, 1)
    ao = (total / np.maximum(count, 1))[vertex]
    palette = np.array([linear(m.name) for m in mesh.materials], np.float32)
    which = np.empty(n, np.int64)
    for poly in mesh.polygons:
        which[poly.loop_start:poly.loop_start + poly.loop_total] = poly.material_index
    k = (1 - shade + shade * ao)[:, None]
    color = palette[which] * k ** np.array([[0.85, 1.0, 1.12]])  # ombres un peu chaudes
    co = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)[vertex]
    normal = np.empty(n * 3, np.float32)
    mesh.corner_normals.foreach_get('vector', normal)
    normal = normal.reshape(-1, 3)
    tri = np.empty(len(mesh.loop_triangles) * 3, np.int64)
    mesh.loop_triangles.foreach_get('loops', tri)
    # Blender (x, -y, hauteur) vers three.js (x, hauteur, y).
    swap = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    row = np.concatenate([np.round(swap(co), 4), np.round(swap(normal) * 127), np.round(np.clip(color, 0, 1) * 65535 / 64) * 64], 1)
    unique, inverse = np.unique(row, axis=0, return_inverse=True)
    index = inverse.reshape(-1)[tri]
    bpy.data.objects.remove(obj)
    print(f'{name:16} {len(tri) // 3:6} triangles {len(unique):6} sommets')
    return name, unique, index


def write(path, assets):
    """Fichier .glb minimal : positions, directions et couleurs compactes, lues par three.js sans décodeur."""
    blob = bytearray()
    views, accessors, meshes, nodes = [], [], [], []

    def store(array, kind, component, target, stride=None, normalized=False, bounds=False):
        view = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': array.nbytes, 'target': target}
        if stride:
            view['byteStride'] = stride
        views.append(view)
        acc = {'bufferView': len(views) - 1, 'componentType': component, 'count': len(array), 'type': kind}
        if normalized:
            acc['normalized'] = True
        if bounds:
            acc['min'], acc['max'] = array.min(0).tolist(), array.max(0).tolist()
        accessors.append(acc)
        blob.extend(array.tobytes())
        blob.extend(b'\0' * (-len(blob) % 4))
        return len(accessors) - 1

    for name, rows, index in assets:
        n = len(rows)
        normal = np.zeros((n, 4), np.int8)
        normal[:, :3] = rows[:, 3:6]
        color = np.full((n, 4), 65535, np.uint16)
        color[:, :3] = np.minimum(rows[:, 6:9], 65535)
        attributes = {
            'POSITION': store(rows[:, :3].astype(np.float32), 'VEC3', 5126, 34962, bounds=True),
            'NORMAL': store(normal, 'VEC3', 5120, 34962, stride=4, normalized=True),
            'COLOR_0': store(color, 'VEC4', 5123, 34962, stride=8, normalized=True),
        }
        small = n <= 65535
        indices = store(index.astype(np.uint16 if small else np.uint32), 'SCALAR', 5123 if small else 5125, 34963)
        meshes.append({'primitives': [{'attributes': attributes, 'indices': indices, 'material': 0}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1})
    doc = {
        'asset': {'version': '2.0', 'generator': 'tools/blender/modeles.py'},
        'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
        'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
        'materials': [{'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.75}}],
        'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
    }
    head = json.dumps(doc, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(blob)) + struct.pack('<I4s', len(head), b'JSON') + head
                     + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    print(path.name, path.stat().st_size, 'octets')


# --- Postes de travail ---------------------------------------------------------------------------

def plateau():
    box(0, 0, TOP - 0.05, 0.95, 1.6, 0.05, WHITE, step=0.16)


def pieds():
    for y in (0.04, 1.49):
        box(0.06, y, 0, 0.8, 0.07, TOP - 0.05, WHITE, 0.02)
    box(0.06, 0.1, 0.18, 0.05, 1.4, 0.3, WHITE, 0.015)


def caisson():
    box(0.13, 1.05, 0.07, 0.6, 0.43, TOP - 0.13, WHITE)
    for i in range(3):
        z = 0.095 + i * 0.13
        box(0.72, 1.08, z, 0.025, 0.37, 0.115, WHITE, 0.008)
        box(0.745, 1.2, z + 0.05, 0.02, 0.13, 0.02, SLATE, 0)


def dessin():
    tilt = Matrix.Rotation(0.42, 4, 'Y')
    box(0.2, 1.08, TOP, 0.05, 0.36, 0.2, WALNUT, 0.01)
    box(0.12, 0.98, TOP + 0.09, 0.62, 0.56, 0.03, '#f7f3ea', 0.008, turn=tilt)

    def trait(u, v, w, d, color, h=0.004):
        """Posé sur la planche inclinée : u et v partent de son centre."""
        p = Vector((0.43, 1.26, TOP + 0.105)) + (tilt @ Vector((u, 0, 0.015 + h / 2)))
        box(p.x - w / 2, p.y + v - d / 2, p.z - h / 2, w, d, h, color, 0, 9, tilt)
    for v in (-0.17, 0.02):
        trait(0, v, 0.34, 0.012, '#2f6fb3')
    for u in (-0.17, 0.17):
        trait(u, -0.075, 0.012, 0.19, '#2f6fb3')
    trait(0, 0.12, 0.26, 0.012, '#2f6fb3')
    trait(0.05, 0.18, 0.16, 0.012, '#2f6fb3')
    trait(-0.25, 0, 0.03, 0.5, '#e85d4a', 0.015)


def labo():
    cylinder(0.35, 0.8, TOP, 0.13, 0.04, DARK)
    box(0.2, 0.76, TOP + 0.03, 0.06, 0.08, 0.38, '#e6e9ee')
    lean = Matrix.Rotation(-0.35, 4, 'Y')
    cylinder(0.38, 0.8, TOP + 0.17, 0.05, 0.24, '#e6e9ee', turn=lean)
    cylinder(0.43, 0.8, TOP + 0.38, 0.035, 0.08, DARK, turn=lean)
    box(0.28, 0.71, TOP + 0.11, 0.2, 0.18, 0.02, DARK, 0)
    for i, (c, h, r) in enumerate((('#7fb2e5', 0.13, 0.03), ('#3ddc84', 0.1, 0.065), ('#f2c230', 0.15, 0.03))):
        x, y = 0.22 + 0.11 * i, 1.2 + 0.12 * i
        cylinder(x, y, TOP, 0.065, h, c, r)
        cylinder(x, y, TOP + h, 0.022, 0.07, '#dfe9f2', seg=10)
    box(0.55, 0.2, TOP, 0.24, 0.32, 0.02, '#fdf6e3', 0)
    for i in range(3):
        box(0.1, 0.12 + i * 0.12, TOP, 0.16, 0.1, 0.16, ('#e85d4a', '#2f8fd0', '#f2c230')[i], 0.008)


def soudure():
    box(0.12, 1.02, TOP, 0.4, 0.5, 0.3, '#5a6474')
    cylinder(0.525, 1.19, TOP + 0.05, 0.1, 0.02, DARK, turn=UP_X)
    for i in range(3):
        cylinder(0.525, 1.41, TOP + 0.05 + i * 0.08, 0.025, 0.03, '#e9e4d8', seg=10, turn=UP_X)
    box(0.6, 0.98, TOP, 0.24, 0.2, 0.02, '#3aa676', 0)
    for i in range(4):
        box(0.63 + (i % 2) * 0.1, 1.01 + (i // 2) * 0.09, TOP + 0.02, 0.06, 0.05, 0.025, DARK, 0)
    limb((0.74, 1.24, TOP + 0.03), (0.68, 1.48, TOP + 0.1), 0.018, '#e85d4a')


def scope():
    cylinder(0.538, 1.19, TOP + 0.13, 0.075, 0.012, '#0f5a36', turn=UP_X)
    for i in range(8):
        box(0.544, 1.13 + i * 0.015, TOP + 0.135 + 0.03 * math.sin(i * 0.8), 0.004, 0.014, 0.012, '#7dff9a', 0, 9)


# Écrans : centrés sur y = 0, le jeu les place selon le métier.
def clavier(color, keys):
    box(0.55, -0.28, TOP, 0.2, 0.56, 0.035, color, 0.012)
    for r in range(4):
        for k in range(11):
            box(0.572 + r * 0.042, -0.255 + k * 0.047, TOP + 0.032, 0.032, 0.037, 0.018, keys[1] if r == 3 else keys[0], 0, 9)


def ecran_vert():
    box(0.08, -0.31, TOP, 0.42, 0.62, 0.1, CREAM)
    box(0.1, -0.27, TOP + 0.1, 0.36, 0.54, 0.42, CREAM, 0.05)
    clavier(CREAM, ('#3b3f4a', '#8a5a3b'))


def dalle_vert():
    box(0.452, -0.21, TOP + 0.17, 0.015, 0.42, 0.29, '#0f4a30', 0, 9)
    for i, w in enumerate((0.3, 0.2, 0.26, 0.12, 0.28, 0.16)):
        box(0.468, -0.17, TOP + 0.4 - i * 0.037, 0.004, w, 0.014, '#7dff9a', 0, 9)


def ecran_couleur():
    c = '#d5d3cb'
    box(0.06, -0.34, TOP, 0.46, 0.68, 0.12, c, 0.02)
    box(0.5, -0.05, TOP + 0.04, 0.03, 0.3, 0.03, SLATE, 0)
    cylinder(0.28, 0, TOP + 0.12, 0.14, 0.04, c)
    box(0.08, -0.29, TOP + 0.16, 0.38, 0.58, 0.46, c, 0.04)
    clavier(c, ('#f4f2ec', '#b9b6ac'))


def dalle_couleur():
    x, z = 0.452, TOP + 0.22
    box(x, -0.23, z, 0.015, 0.46, 0.34, '#2f7fb8', 0, 9)
    box(x + 0.016, -0.23, z, 0.003, 0.46, 0.03, '#c9ccd0', 0, 9)
    box(x + 0.016, -0.17, z + 0.08, 0.003, 0.28, 0.2, '#f7f5ee', 0, 9)
    box(x + 0.02, -0.17, z + 0.255, 0.003, 0.28, 0.025, '#1f3f86', 0, 9)
    for i, w in enumerate((0.2, 0.14, 0.18)):
        box(x + 0.02, -0.15, z + 0.2 - i * 0.04, 0.003, w, 0.012, '#6b7280', 0, 9)


def ecran_plat():
    box(0.12, -0.16, TOP, 0.24, 0.32, 0.02, DARK, 0.008)
    box(0.18, -0.04, TOP + 0.02, 0.05, 0.08, 0.2, DARK, 0.01)
    box(0.22, -0.46, TOP + 0.14, 0.05, 0.92, 0.52, DARK, 0.015)
    clavier('#d9dbe0', ('#fafafa', '#c3c7ce'))


def dalle_plat():
    x, z = 0.271, TOP + 0.165
    box(x, -0.435, z, 0.004, 0.87, 0.47, '#24445f', 0, 9)
    box(x + 0.004, -0.4, z + 0.03, 0.003, 0.42, 0.4, '#eef4fa', 0, 9)
    box(x + 0.004, 0.05, z + 0.24, 0.003, 0.35, 0.19, '#7fc4f0', 0, 9)
    for i, h in enumerate((0.06, 0.11, 0.08, 0.15)):
        box(x + 0.004, 0.06 + i * 0.09, z + 0.03, 0.003, 0.06, h, ('#3ddc84', '#f2c230', '#e85d4a', '#3ddc84')[i], 0, 9)
    for i, w in enumerate((0.3, 0.22, 0.34, 0.26, 0.18)):
        box(x + 0.008, -0.37, z + 0.36 - i * 0.06, 0.003, w, 0.018, '#8a97a8', 0, 9)


def tel_cadran():
    box(0.5, 1.22, TOP, 0.26, 0.26, 0.08, '#e85d4a')
    box(0.55, 1.19, TOP + 0.1, 0.09, 0.32, 0.05, '#c94a39')
    for y in (1.25, 1.4):
        box(0.565, y, TOP + 0.07, 0.06, 0.04, 0.05, '#c94a39', 0.01)
    cylinder(0.7, 1.35, TOP + 0.08, 0.05, 0.015, '#fdf6e3')


def tel_touches():
    box(0.5, 1.22, TOP, 0.24, 0.28, 0.06, '#e9e4d8', 0.02)
    box(0.52, 1.23, TOP + 0.06, 0.2, 0.08, 0.05, '#d3ccbc', 0.025)
    for i in range(9):
        box(0.55 + (i // 3) * 0.05, 1.34 + (i % 3) * 0.045, TOP + 0.06, 0.035, 0.032, 0.012, '#6f7680', 0, 9)


def tel_smartphone():
    box(0.55, 1.26, TOP, 0.24, 0.13, 0.018, DARK, 0.008)
    box(0.562, 1.27, TOP + 0.017, 0.215, 0.11, 0.003, '#7fc4f0', 0, 9)


def dossier():
    box(0.52, 0.06, TOP, 0.34, 0.26, 0.012, '#f7f3ea', 0)
    box(0.5, 0.05, TOP + 0.012, 0.38, 0.28, 0.03, '#e9c46a', 0.008)
    box(0.62, 0.32, TOP + 0.015, 0.14, 0.04, 0.02, '#f2dba0', 0)


# --- Personnages (assis en x = 1,28 ; y = 0,8) -----------------------------------------------------
PX_, PY_, HEAD, HZ = 1.28, 0.8, 0.185, 1.12
JEANS = '#3c5a86'


def jambes(color=JEANS, seg=10, bevel=0.03):
    for s in (-1, 1):
        y = PY_ + s * 0.1
        limb((PX_ + 0.04, y, 0.49), (PX_ - 0.28, y, 0.47), 0.075, color, (False, True), seg)
        limb((PX_ - 0.28, y, 0.47), (PX_ - 0.31, y, 0.1), 0.062, color, (False, False), seg)
        box(PX_ - 0.45, y - 0.05, 0, 0.2, 0.1, 0.08, DARK, bevel, 1)


def assise():
    box(PX_ - 0.2, PY_ - 0.22, 0.36, 0.44, 0.44, 0.07, SLATE, step=0.25)
    box(PX_ + 0.22, PY_ - 0.2, 0.46, 0.06, 0.4, 0.42, SLATE, step=0.25)
    cylinder(PX_ + 0.02, PY_, 0.08, 0.03, 0.3, DARK, seg=8)
    for k in range(5):
        a = k * math.tau / 5
        limb((PX_ + 0.02, PY_, 0.08), (PX_ + 0.02 + 0.22 * math.cos(a), PY_ + 0.22 * math.sin(a), 0.045), 0.022, DARK, (False, True), 6)
    jambes()


def buste():
    ball(PX_ + 0.05, PY_, 0.7, 0.2, WHITE, (0.8, 1, 1.35), 16)


def bras():
    for s in (-1, 1):
        limb((PX_ + 0.02, PY_ + s * 0.2, 0.86), (PX_ - 0.16, PY_ + s * 0.24, 0.69), 0.055, WHITE)
        limb((PX_ - 0.16, PY_ + s * 0.24, 0.69), (PX_ - 0.45, PY_ + s * 0.14, 0.645), 0.046, WHITE, (False, False))


def mains():
    for s in (-1, 1):
        ball(PX_ - 0.49, PY_ + s * 0.13, 0.64, 0.048, WHITE, (1.25, 1, 0.8), 10)


def tete():
    cylinder(PX_ + 0.03, PY_, 0.9, 0.055, 0.12, WHITE, seg=10)
    ball(PX_, PY_, HZ, HEAD, WHITE, (1, 0.95, 1.05), 18)
    ball(PX_ - HEAD, PY_, HZ - 0.04, 0.024, WHITE, seg=6)
    for s in (-1, 1):
        ball(PX_ - HEAD * 0.93, PY_ + s * HEAD * 0.38, HZ, 0.02, DARK, seg=8)
        ball(PX_, PY_ + s * HEAD * 0.95, HZ - 0.02, 0.035, WHITE, seg=6)


def calotte():
    ball(PX_ + 0.035, PY_, HZ + 0.035, HEAD * 1.07, WHITE, seg=18)


def coiffure_courte():
    calotte()
    ball(PX_ - 0.1, PY_ + 0.03, HZ + 0.15, 0.075, WHITE, (1, 1.3, 0.7), 10)


def coiffure_longue():
    calotte()
    ball(PX_ + 0.09, PY_, HZ - 0.11, HEAD * 0.95, WHITE, (0.6, 1.02, 1.15), 14)


def coiffure_chignon():
    calotte()
    ball(PX_ + 0.14, PY_, HZ + 0.19, 0.085, WHITE, seg=12)


# Debout (lot 64) : une jambe et un bras, sur leur axe. Le jeu les pose deux fois et les fait pivoter ;
# le haut du corps est celui d'une personne assise, 0,4 case plus haut (`people.ts`).
# Jusqu'à 30 par étage : moins de facettes que les employés du rez-de-chaussée.

def jambe():
    limb((0, 0, 0.86), (-0.01, 0, 0.46), 0.078, WHITE, seg=8)
    limb((-0.01, 0, 0.46), (0.02, 0, 0.08), 0.066, WHITE, (False, False), 8)
    box(-0.13, -0.052, 0, 0.21, 0.104, 0.085, DARK, 0, 1)


def bras_long():
    limb((0, 0, 1.24), (0.02, 0, 1), 0.056, WHITE, seg=8)
    limb((0.02, 0, 1), (-0.03, 0, 0.78), 0.048, WHITE, (False, False), 8)


def main():
    ball(-0.035, 0, 0.745, 0.05, WHITE, (1, 0.85, 1.2), 8)


# --- Atelier : pièce de 9 × 7 cases ---------------------------------------------------------------

def plante(x, y, big=1.0):
    cylinder(x, y, 0, 0.14 * big, 0.3 * big, '#c8643c', 0.2 * big)
    cylinder(x, y, 0.27 * big, 0.175 * big, 0.035 * big, '#4a2d1c', seg=14)
    for k in range(13):
        a = k * 2.4
        r = (0.05 + 0.008 * k) * big
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=0.16 * big)
        spin = Matrix.Rotation(-a, 4, 'Z') @ Matrix.Rotation(-0.35 - 0.05 * k, 4, 'Y') @ Matrix.Diagonal((1.15, 0.5, 0.2, 1))
        z = (0.4 + 0.035 * k) * big
        add(bm, ('#3aa676', '#2f8f62', '#4fbf85')[k % 3], True, Matrix.Translation((x + r * math.cos(a) * 1.7, -(y + r * math.sin(a) * 1.7), z)) @ spin)


def murs(w, d, h, right, left, top, joint):
    """Deux murs, corniche d'un seul tenant, plinthes, et sous-sol sombre visible dans les joints du sol."""
    box(-0.25, -0.25, -0.06, w + 0.25, 0.25, h, right, 0.02, 0.3)
    box(-0.25, 0, -0.06, 0.25, d, h, left, 0.02, 0.3)
    bm = bmesh.new()
    corner = [(-0.27, -0.27), (w + 0.02, -0.27), (w + 0.02, 0.02), (0.02, 0.02), (0.02, d + 0.02), (-0.27, d + 0.02)]
    base = bm.faces.new([bm.verts.new((x, -y, h - 0.06)) for x, y in corner])
    raised = bmesh.ops.extrude_face_region(bm, geom=[base])['geom']
    bmesh.ops.translate(bm, vec=(0, 0, 0.08), verts=[v for v in raised if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rim = [e for e in bm.edges if all(v.co.z > h for v in e.verts)]
    bmesh.ops.bevel(bm, geom=rim, offset=0.02, segments=1, affect='EDGES', clamp_overlap=True)
    add(bm, top, False)
    box(0, 0, 0, w, 0.05, 0.14, '#f3ead7', 0.01, 0.3)
    box(0, 0, 0, 0.05, d, 0.14, '#f3ead7', 0.01, 0.3)
    box(0, 0, -0.05, w, d, 0.046, joint, 0, 99)


def fenetre(z):
    box(0, 1.5, z, 0.07, 1.9, 1.1, IVORY)
    box(0.05, 1.6, z + 0.09, 0.03, 1.7, 0.92, '#cfeaf6', 0)
    for y in (2.15, 2.7):
        box(0.06, y, z + 0.09, 0.03, 0.04, 0.92, IVORY, 0)
    box(0.06, 1.6, z + 0.53, 0.03, 1.7, 0.035, IVORY, 0)
    box(0, 1.42, z - 0.07, 0.16, 2.06, 0.06, IVORY)


def porte(y, color, panel, h=1.9):
    """`h` : le cadre ne doit pas s'arrêter juste au-dessus d'une ligne de sommets du mur, qui resterait noire."""
    box(0, y, 0, 0.07, 1.06, h, IVORY)
    box(0.04, y + 0.08, 0, 0.05, 0.9, h - 0.1, color)
    for z in (0.2, 0.98):
        box(0.085, y + 0.2, z, 0.02, 0.66, 0.65, panel, 0.01)
    ball(0.13, y + 0.2, 0.92, 0.04, '#f2c230')


def cartons(w, d):
    box(w - 1.4, d - 1.5, 0, 0.8, 0.7, 0.45, '#d0a46a', 0.015)
    box(w - 1.03, d - 1.51, 0, 0.08, 0.72, 0.455, '#e9d9b0', 0)
    box(w - 1.25, d - 1.4, 0.45, 0.55, 0.5, 0.34, '#dcb680', 0.015)
    box(w - 0.55, d - 1, 0, 0.45, 0.5, 0.3, '#c99a5e', 0.015)


def tapis(x, y, w, d, color, band):
    box(x, y, 0, w, d, 0.012, color, 0.004, 0.3)
    box(x + 0.1, y + 0.1, 0.012, w - 0.2, d - 0.2, 0.004, band, 0, 0.3)
    box(x + 0.18, y + 0.18, 0.016, w - 0.36, d - 0.36, 0.004, color, 0, 0.3)


def atelier():
    w, d, h = 9, 7, 160 / 60
    for i in range(d):  # parquet
        x = -(i % 3) * 0.9
        while x < w:
            a, b = max(0, x), min(w, x + 2.7)
            if b - a > 0.05:
                box(a + 0.006, i + 0.006, -0.06, b - a - 0.012, 0.988, 0.06, ('#e3c597', '#dcbc8c', '#e8cda3', '#d8b684')[(i * 5 + int(x * 3)) % 4], 0.006, 0.35)
            x += 2.7
    murs(w, d, h, '#5c70a6', '#7488bd', '#3f5080', '#a98a5e')
    # lambris, cimaise
    box(0, 0, 0.1, w, 0.02, 0.8, '#cf9f6b', 0, 0.3)
    box(0, 0, 0.1, 0.02, d, 0.8, '#d8ab78', 0, 0.3)
    for i in range(1, 15):
        box(i * 0.6, 0.02, 0.14, 0.012, 0.004, 0.75, '#a9764a', 0, 9)
    for i in range(1, 12):
        box(0.02, i * 0.6, 0.14, 0.004, 0.012, 0.75, '#b07d50', 0, 9)
    box(0, 0, 0.88, w, 0.05, 0.05, WALNUT, 0.01, 0.4)
    box(0, 0, 0.88, 0.05, d, 0.05, WALNUT, 0.01, 0.4)
    fenetre(1.05)
    porte(5.65, OAK, '#b87843')
    # étagère garnie
    box(0, 0.15, 0, 0.5, 1.2, 0.06, WALNUT)
    for y in (0.15, 1.3):
        box(0, y, 0, 0.5, 0.05, 1.78, PINE)
    for k in range(5):
        z = 0.06 + k * 0.42
        box(0, 0.18, z, 0.48, 1.14, 0.04, '#b87843', 0.008)
        y = 0.24
        while k < 4 and y < 1.2:
            wide = random.uniform(0.05, 0.09) if k % 2 else random.uniform(0.2, 0.3)
            if y + wide > 1.28:
                break
            if k % 2:
                box(0.1, y, z + 0.04, 0.33, wide - 0.01, random.uniform(0.24, 0.33), random.choice(['#e85d4a', '#2f8fd0', '#f2c230', '#3aa676', '#7a5bd1', '#fdf6e3']), 0.008, 1)
            else:
                box(0.08, y, z + 0.04, 0.36, wide - 0.03, random.uniform(0.16, 0.28), random.choice(['#d0a46a', '#7fb2e5', '#e6bc80', METAL]), 0.02, 1)
            y += wide
    # tableau blanc : schéma d'un circuit
    box(5.5, 0, 1.15, 2.3, 0.05, 1.15, METAL, 0.015, 0.4)
    box(5.56, 0.045, 1.21, 2.18, 0.01, 1.03, '#fdfdfb', 0, 0.4)
    box(5.9, 0.03, 1.12, 1.4, 0.1, 0.03, METAL, 0.008)
    for x, z, a, b, c in ((5.75, 1.85, 0.4, 0.22, '#2f6fb3'), (6.45, 1.85, 0.4, 0.22, '#2f6fb3'), (6.1, 1.4, 0.45, 0.24, '#e85d4a')):
        for part in ((x, z, a, 0.018), (x, z + b, a, 0.018), (x, z, 0.018, b), (x + a, z, 0.018, b + 0.018)):
            box(part[0], 0.055, part[1], part[2], 0.004, part[3], c, 0, 9)
    for part in ((6.15, 1.95, 0.3, 0.014), (6.32, 1.65, 0.014, 0.3), (7.05, 2.0, 0.5, 0.02), (7.05, 1.9, 0.38, 0.02), (7.05, 1.8, 0.45, 0.02), (7.05, 1.7, 0.3, 0.02)):
        box(part[0], 0.055, part[1], part[2], 0.004, part[3], SLATE, 0, 9)
    for i, c in enumerate(('#e85d4a', '#2f6fb3', '#3aa676')):
        box(6.2 + i * 0.16, 0.06, 1.15, 0.12, 0.025, 0.025, c, 0, 9)
    # meuble bas, imprimante, plante
    box(6.9, 0.06, 0.05, 1.2, 0.46, 0.66, OAK)
    for i in range(2):
        box(6.96 + i * 0.56, 0.51, 0.12, 0.52, 0.02, 0.54, '#dca06a', 0.008)
        box(7.38 + i * 0.2, 0.53, 0.38, 0.04, 0.02, 0.1, WALNUT, 0)
    box(7.02, 0.12, 0.71, 0.56, 0.36, 0.2, CREAM, 0.03)
    box(7.08, 0.3, 0.91, 0.44, 0.03, 0.12, '#fffaf0', 0)
    box(7.08, 0.47, 0.76, 0.44, 0.02, 0.04, DARK, 0)
    cylinder(7.85, 0.28, 0.71, 0.08, 0.14, '#2f8fd0', 0.1)
    for k in range(7):
        ball(7.85 + 0.07 * math.cos(k * 2.4), 0.28 + 0.07 * math.sin(k * 2.4), 0.9 + 0.025 * k, 0.07, '#4fbf85', (0.6, 0.6, 1.2), 8)
    tapis(6.2, 1.2, 2.4, 1.9, '#b5483c', '#e6c78f')
    cartons(w, d)
    plante(1.38, 6.6)
    plante(8.55, 0.42, 1.15)


def etabli(w=1.6):
    box(0, 0, TOP - 0.07, w, 1.1, 0.07, OAK, step=0.16)
    box(0.1, 0.1, 0.14, w - 0.2, 0.9, 0.04, PINE, 0.01)
    for x in (0.05, w - 0.15):
        for y in (0.05, 0.95):
            box(x, y, 0, 0.1, 0.1, TOP - 0.07, WALNUT)
    box(0.25, 0.25, 0.18, 0.5, 0.4, 0.18, '#dcb680', 0.015)
    box(0.95, 0.3, 0.18, 0.35, 0.45, 0.12, '#7fb2e5', 0.02)


def outils():
    box(0.08, 0.1, TOP, 0.34, 0.24, 0.14, '#c8443a')
    box(0.13, 0.2, TOP + 0.14, 0.24, 0.04, 0.04, SLATE, 0.01)
    box(0.12, 0.34, TOP + 0.05, 0.06, 0.015, 0.05, '#f2c230', 0)
    box(0.32, 0.34, TOP + 0.05, 0.06, 0.015, 0.05, '#f2c230', 0)


# --- Garage --------------------------------------------------------------------------------------

def velo(x, y, color):
    r, z = 0.33, 0.35
    rear, front = x + 0.35, x + 1.4
    for cx in (rear, front):
        ring(cx, y, z, r, 0.028, DARK)
        ring(cx, y, z, r - 0.04, 0.01, METAL, 16)
        for k in range(4):
            c, s = math.cos(k * math.pi / 4 + 0.2) * (r - 0.05), math.sin(k * math.pi / 4 + 0.2) * (r - 0.05)
            limb((cx - c, y, z - s), (cx + c, y, z + s), 0.005, METAL, (False, False), 4)
        ball(cx, y, z, 0.035, METAL, seg=8)
    crank, seat, head = (x + 0.8, y, 0.32), (x + 0.68, y, 0.82), (x + 1.25, y, 0.86)
    for a, b in (((rear, y, z), crank), ((rear, y, z), seat), (crank, seat), (crank, head), (seat, head), (head, (front, y, z))):
        limb(a, b, 0.024, color, seg=8)
    limb(seat, (x + 0.66, y, 0.92), 0.018, METAL, seg=6)
    box(x + 0.53, y - 0.05, 0.92, 0.26, 0.1, 0.05, DARK, 0.02)
    limb(head, (x + 1.23, y, 0.98), 0.018, METAL, seg=6)
    limb((x + 1.23, y - 0.18, 0.99), (x + 1.23, y + 0.2, 0.99), 0.018, DARK, seg=6)
    cylinder(crank[0], y, 0.31, 0.09, 0.02, METAL, turn=UP_Y)


def servante(x, y):
    box(x, y, 0.12, 0.85, 0.5, 0.78, '#c8443a')
    z = 0.16
    for high in (0.3, 0.2, 0.18):
        box(x + 0.04, y + 0.49, z, 0.77, 0.025, high - 0.03, '#e06a55', 0.008)
        box(x + 0.2, y + 0.51, z + high - 0.09, 0.45, 0.03, 0.03, '#e8e4da', 0.008)
        z += high
    box(x + 0.02, y + 0.02, 0.9, 0.81, 0.46, 0.03, DARK, 0.01)
    for a in (0.08, 0.77):
        for b in (0.08, 0.42):
            ball(x + a, y + b, 0.06, 0.06, DARK, seg=8)
    box(x + 0.1, y + 0.12, 0.93, 0.3, 0.14, 0.05, METAL, 0.01)
    cylinder(x + 0.62, y + 0.24, 0.93, 0.07, 0.16, '#f2c230')


def panneau(x, z, w, h):
    """Panneau perforé et ses outils."""
    box(x, 0, z, w, 0.04, h, '#d9a86c', 0.01, 0.3)
    for i in range(1, int(w / 0.12)):
        for j in range(1, int(h / 0.12)):
            box(x + i * 0.12 - 0.008, 0.04, z + j * 0.12 - 0.008, 0.016, 0.002, 0.016, '#7a5533', 0, 9)
    y = 0.07
    limb((x + 0.2, y, z + 0.5), (x + 0.2, y, z + 0.92), 0.025, METAL, seg=8)  # clé
    ring(x + 0.2, y, z + 0.98, 0.055, 0.022, METAL, 10)
    limb((x + 0.43, y, z + 0.45), (x + 0.43, y, z + 0.92), 0.022, OAK, seg=8)  # marteau
    box(x + 0.32, 0.045, z + 0.88, 0.24, 0.06, 0.09, SLATE, 0.015)
    box(x + 0.62, 0.05, z + 0.72, 0.5, 0.012, 0.15, '#d5d9de', 0, 9)  # scie
    box(x + 1.1, 0.045, z + 0.68, 0.16, 0.04, 0.22, '#c8443a', 0.02)
    for i, color in enumerate(('#f2c230', '#c8443a', '#2f6fb3', '#3aa676')):  # tournevis
        limb((x + 0.66 + i * 0.13, y, z + 0.46), (x + 0.66 + i * 0.13, y, z + 0.58), 0.026, color, seg=8)
        limb((x + 0.66 + i * 0.13, y, z + 0.3), (x + 0.66 + i * 0.13, y, z + 0.46), 0.01, METAL, (False, False), 6)
    ring(x + 1.45, y, z + 0.42, 0.14, 0.03, '#e07b39', 16)  # rallonge
    ring(x + 1.45, y, z + 0.42, 0.1, 0.025, '#c95f24', 16)
    box(x + 0.15, 0.045, z + 0.1, 0.42, 0.04, 0.08, '#f2c230', 0.01)  # niveau


def plan_travail(x, w):
    top = TOP + 0.2
    box(x, 0, top - 0.07, w, 0.55, 0.07, OAK, step=0.2)
    for a in (x + 0.04, x + w - 0.12):
        box(a, 0.42, 0, 0.08, 0.08, top - 0.07, WALNUT, 0.01)
    box(x + 0.1, 0.05, 0.16, w - 0.2, 0.42, 0.04, PINE, 0.008)
    box(x + 0.18, 0.1, 0.2, 0.4, 0.32, 0.26, '#7fb2e5', 0.02)
    box(x + 0.68, 0.1, 0.2, 0.34, 0.3, 0.2, '#d0a46a', 0.015)
    # radio
    box(x + 0.12, 0.14, top, 0.42, 0.18, 0.26, '#c97a3a')
    box(x + 0.16, 0.315, top + 0.04, 0.16, 0.012, 0.18, '#3a2f28', 0)
    cylinder(x + 0.44, 0.31, top + 0.1, 0.05, 0.03, CREAM, turn=UP_Y)
    limb((x + 0.5, 0.2, top + 0.26), (x + 0.68, 0.16, top + 0.55), 0.008, METAL, seg=5)
    # bocaux, étau
    for i, color in enumerate(('#cfe0dc', '#e8d3a0', '#cfe0dc')):
        cylinder(x + 0.8 + i * 0.17, 0.2, top, 0.065, 0.14, color)
        cylinder(x + 0.8 + i * 0.17, 0.2, top + 0.14, 0.068, 0.03, SLATE)
    box(x + 1.38, 0.28, top, 0.2, 0.22, 0.09, '#2f6fb3', 0.015)
    for a in (1.4, 1.51):
        box(x + a, 0.3, top + 0.09, 0.05, 0.18, 0.1, '#3b7fc6', 0.01)


def rayonnage():
    for x in (0.02, 0.44):
        for y in (0.25, 1.3):
            box(x, y, 0, 0.05, 0.05, 1.75, PINE, 0.008)
    rows = (
        (('#d0a46a', 0.5, 0.36), ('#e6bc80', 0.4, 0.28)),
        (('#2f6fb3', 0.18, 0.2), ('#c8443a', 0.18, 0.2), ('#f2c230', 0.18, 0.2), ('#3aa676', 0.18, 0.2), (CREAM, 0.18, 0.2)),
        (('#c8443a', 0.42, 0.24), ('#7fb2e5', 0.45, 0.3)),
        (('#dcb680', 0.55, 0.3), ('#7a5bd1', 0.3, 0.22)),
    )
    for k, row in enumerate(rows):
        z = 0.14 + k * 0.43
        box(0.02, 0.25, z - 0.04, 0.47, 1.1, 0.04, '#b87843', 0.008)
        y = 0.32
        for color, wide, high in row:
            if k == 1:  # pots de peinture
                cylinder(0.27, y + 0.09, z, 0.085, high, color)
                cylinder(0.27, y + 0.09, z + high, 0.088, 0.015, METAL)
            else:
                box(0.07, y, z, 0.38, wide, high, color, 0.015, 1)
            y += wide + 0.02


def garage():
    w, d, h = 7, 6, 150 / 60
    for i in range(4):  # dalle de béton
        for j in range(3):
            box(i * 2 + 0.008, j * 2 + 0.008, -0.06, min(2, w - i * 2) - 0.016, 1.984, 0.06, ('#d6cbb9', '#d0c4b1', '#dbd0be')[(i * 2 + j) % 3], 0.006, 0.35)
    murs(w, d, h, '#4f9393', '#65a9a8', '#35706f', '#8f8a80')
    for k in range(1, 9):  # planches
        box(0, 0, k * 0.27, w, 0.006, 0.014, '#3f7f7f', 0, 0.5)
        box(0, 0, k * 0.27, 0.006, d, 0.014, '#539493', 0, 0.5)
    for i in range(28):  # seuil
        box(i * w / 28, d - 0.16, 0, w / 28, 0.16, 0.006, DARK if i % 2 else '#f2c230', 0, 9)
    fenetre(1.0)
    porte(4.65, '#d9634b', '#c4523c', 1.86)
    rayonnage()
    velo(1.0, 0.24, '#d9634b')
    servante(2.95, 0.08)
    for k in range(2):  # pneus
        ring(4.4 + 0.03 * k, 0.45, 0.12 + k * 0.23, 0.27, 0.115, DARK, 20, True, 10)
    panneau(5.05, 1.12, 1.7, 1.15)
    plan_travail(5.0, 1.8)
    tapis(0.15, 1.45, 2.3, 2.35, '#2f6fb3', '#f0d9a4')
    cartons(w, d)
    plante(6.62, 3.95, 0.9)


# --- Voiture : sa place mesure 0,9 × 1,5 case, l'avant est vers le joueur ---------------------------

def cabine(x, y, z, w, d, h, color, side, back, front, bevel):
    """Pavé dont le dessus est plus petit : habitacle."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        up = v.co.z > 0
        a = x + (w - side if v.co.x > 0 else side) if up else x + (w if v.co.x > 0 else 0)
        b = y + ((back if v.co.y > 0 else d - front) if up else (0 if v.co.y > 0 else d))
        v.co = (a, -b, z + (h if up else 0))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', profile=0.5, clamp_overlap=True)
    add(bm, color, True)


def voiture_caisse():
    """Berline compacte de 3,71 × 1,61 m, avant vers la rue."""
    box(0.03, 0.05, 0.2, 1.44, 3.3, 0.5, WHITE, 0.11, 0.6)
    box(0.12, 2.42, 0.66, 1.26, 0.86, 0.08, WHITE, 0.035, 0.5)  # capot
    box(0.12, 0.1, 0.66, 1.26, 0.2, 0.06, WHITE, 0.025, 0.5)  # coffre
    box(0.25, 0.52, 1.205, 1, 1.2, 0.07, WHITE, 0.03, 0.5)  # toit
    for x, inside in ((0.14, 0.29), (1.36, 1.21)):  # montants
        for y, up in ((0.2, 0.55), (2.44, 1.68)):
            limb((x, y, 0.7), (inside, up, 1.23), 0.035, WHITE, (False, False), 6)
        limb((x, 1.2, 0.7), (inside, 1.15, 1.23), 0.028, WHITE, (False, False), 6)


def voiture_details():
    cabine(0.13, 0.18, 0.68, 1.24, 2.28, 0.54, '#bfe3f2', 0.13, 0.33, 0.76, 0.03)
    for x in (0.1, 1.4):
        for y in (0.68, 2.74):
            cylinder(x, y, 0.27 - 0.1, 0.27, 0.2, DARK, seg=16, turn=UP_X)
            cylinder(x, y, 0.27 - 0.105, 0.14, 0.205, '#d5d9de', seg=10, turn=UP_X)
    for x in (0.14, 1.12):
        box(x, 3.33, 0.46, 0.24, 0.04, 0.15, '#fff3c4', 0.012, 9)  # phares
        box(x, 0.03, 0.46, 0.24, 0.04, 0.13, '#c8443a', 0.012, 9)  # feux
    box(0.42, 3.34, 0.46, 0.66, 0.03, 0.14, DARK, 0.008, 9)  # calandre
    for y in (0.0, 3.34):
        box(0.06, y, 0.26, 1.38, 0.06, 0.12, SLATE, 0.02, 9)  # pare-chocs
    box(0.5, 3.385, 0.29, 0.5, 0.015, 0.09, '#ffffff', 0, 9)  # plaque
    for x in (0.0, 1.4):  # rétroviseurs
        box(x, 2.08, 0.72, 0.1, 0.09, 0.09, DARK, 0.015, 9)


def fourgonnette():
    """Fourgon de livraison de 4,07 × 1,78 m (lot 67), avant vers la rue. Le jeu pose le logo sur le flanc droit de l'image."""
    w, bas = 1.62, '#d9634b'
    box(0.03, 0.05, 0.22, w - 0.06, 3.58, 0.66, bas, 0.1, 0.5)  # bas de caisse
    box(0.04, 0.05, 0.84, w - 0.08, 2.32, 0.89, '#f5f1e8', 0.09, 0.4)  # caisse
    box(0.02, 0.12, 0.84, w - 0.04, 2.2, 0.05, METAL, 0.01, 0.6)  # jonc
    cabine(0.06, 2.3, 0.86, w - 0.12, 1.24, 0.72, '#bfe3f2', 0.09, 0, 0.36, 0.03)
    box(0.14, 2.2, 1.55, w - 0.28, 1.04, 0.17, '#f5f1e8', 0.06, 0.5)  # toit de la cabine
    for x, inside in ((0.08, 0.17), (w - 0.08, w - 0.17)):  # montants
        limb((x, 3.5, 0.86), (inside, 3.17, 1.6), 0.035, '#f5f1e8', (False, False), 6)
        limb((x, 2.72, 0.86), (inside, 2.72, 1.6), 0.03, '#f5f1e8', (False, False), 6)
    for x in (0.1, w - 0.1):
        for y in (0.72, 2.9):
            cylinder(x, y, 0.27 - 0.1, 0.27, 0.2, DARK, seg=16, turn=UP_X)
            cylinder(x, y, 0.27 - 0.105, 0.14, 0.205, '#d5d9de', seg=10, turn=UP_X)
    # Portes arrière : joint, vitres, poignée.
    box(w / 2 - 0.01, 0.04, 0.32, 0.02, 0.02, 1.3, SLATE, 0, 9)
    for x in (0.24, w / 2 + 0.1):
        box(x, 0.035, 1.16, 0.47, 0.02, 0.34, '#bfe3f2', 0, 9)
        box(x + 0.02, 0.03, 0.36, 0.2, 0.03, 0.12, '#c8443a', 0.01, 9)  # feux
    box(w / 2 + 0.05, 0.02, 0.96, 0.16, 0.03, 0.04, DARK, 0, 9)
    for x in (w - 0.05, 0.03):  # portes de la cabine et poignées
        box(x, 2.36, 0.4, 0.02, 0.015, 0.46, SLATE, 0, 9)
        box(x, 3.2, 0.62, 0.02, 0.015, 0.24, SLATE, 0, 9)
        box(x - 0.005, 2.44, 0.74, 0.03, 0.14, 0.035, METAL, 0, 9)
    for x in (0.2, w - 0.2):
        cylinder(x, 3.63, 0.62, 0.11, 0.05, '#fff3c4', seg=14, turn=UP_Y)  # phares ronds
        cylinder(x, 3.62, 0.62, 0.13, 0.04, METAL, seg=14, turn=UP_Y)
    box(0.42, 3.62, 0.56, w - 0.84, 0.025, 0.14, DARK, 0.008, 9)  # calandre
    for y in (0.0, 3.62):
        box(0.08, y, 0.26, w - 0.16, 0.08, 0.12, SLATE, 0.02, 9)  # pare-chocs
    box(w / 2 - 0.25, 3.695, 0.28, 0.5, 0.01, 0.09, '#ffffff', 0, 9)  # plaque
    for x in (0.0, w - 0.1):  # rétroviseurs
        box(x, 3.3, 1.0, 0.1, 0.06, 0.16, DARK, 0.015, 9)


# --- Usine : bureaux de 12 × 9 cases et bâtiment de production de 8 × 6 cases ------------------------

BRIQUES = ('#b8654a', '#c0704f', '#ad5b43', '#c67a58')
VERT, ACIER, JAUNE, CARTON = '#5b7f6a', '#6d7683', '#f2c230', '#d0a46a'


def briques(w, d, z0, z1, high=0.2, long=0.55):
    """Rangs de briques en quinconce devant les deux murs ; le mur derrière fait le joint."""
    for k in range(int((z1 - z0) / high + 0.01)):
        z = z0 + k * high
        for side, length in ((0, w), (1, d)):
            x = -long / 2 if k % 2 else 0
            while x < length:
                a, b = max(0, x) + 0.012, min(length, x + long) - 0.012
                if b - a > 0.03:
                    color = random.choice(BRIQUES)
                    if side:
                        box(-0.02, a, z + 0.012, 0.026, b - a, high - 0.024, color, 0, 9)
                    else:
                        box(a, -0.02, z + 0.012, b - a, 0.026, high - 0.024, color, 0, 9)
                x += long


def dalles(w, d, cell, tones):
    for i in range(math.ceil(w / cell)):
        for j in range(math.ceil(d / cell)):
            a, b = min(cell, w - i * cell), min(cell, d - j * cell)
            box(i * cell + 0.006, j * cell + 0.006, -0.06, a - 0.012, b - 0.012, 0.06, tones[(i * 2 + j) % len(tones)], 0, 0.5)


def classeur(x, y, color, drawers=3, w=0.5):
    box(x, y, 0, w, 0.5, drawers * 0.33 + 0.06, color, 0.02, 0.4)
    for i in range(drawers):
        z = 0.05 + i * 0.33
        box(x + 0.03, y + 0.49, z, w - 0.06, 0.02, 0.3, color, 0.008, 9)
        box(x + w / 2 - 0.08, y + 0.51, z + 0.19, 0.16, 0.02, 0.03, METAL, 0, 9)


def copieur(x, y):
    box(x, y, 0, 0.75, 0.55, 0.75, '#e9e6dd', 0.03, 0.4)
    box(x + 0.05, y + 0.04, 0.75, 0.65, 0.45, 0.07, SLATE, 0.02, 9)
    box(x + 0.75, y + 0.1, 0.45, 0.2, 0.35, 0.03, '#fffaf0', 0, 9)
    for z in (0.08, 0.3):
        box(x + 0.08, y + 0.54, z, 0.59, 0.02, 0.18, '#d3cfc4', 0.008, 9)
    box(x + 0.5, y + 0.44, 0.82, 0.15, 0.06, 0.01, '#3aa676', 0, 9)


def fontaine(x, y):
    box(x, y, 0, 0.36, 0.36, 0.85, '#f1efe9', 0.03, 0.4)
    cylinder(x + 0.18, y + 0.18, 0.85, 0.12, 0.08, '#cfe6f5', 0.15)
    cylinder(x + 0.18, y + 0.18, 0.93, 0.15, 0.3, '#8fc4ea')
    box(x + 0.1, y + 0.35, 0.6, 0.16, 0.04, 0.05, '#2f6fb3', 0.01, 9)


def canape(x, y, w, color):
    box(x + 0.04, y + 0.04, 0, w - 0.08, 0.5, 0.12, WALNUT, 0, 9)
    box(x, y, 0.3, w, 0.18, 0.36, color, 0.06, 0.4)
    for a in (x, x + w - 0.16):
        box(a, y, 0.1, 0.16, 0.62, 0.4, color, 0.06, 0.4)
    seat = (w - 0.32) / 2
    for i in (0, 1):
        box(x + 0.16 + i * seat, y + 0.12, 0.12, seat - 0.01, 0.52, 0.24, color, 0.05, 0.4)


def table_basse(x, y):
    box(x, y, 0.24, 1, 0.5, 0.05, OAK, 0.02, 0.3)
    for a in (x + 0.05, x + 0.9):
        for b in (y + 0.05, y + 0.4):
            box(a, b, 0, 0.05, 0.05, 0.24, WALNUT, 0, 9)
    cylinder(x + 0.3, y + 0.2, 0.29, 0.05, 0.09, '#c8443a', seg=12)
    box(x + 0.55, y + 0.1, 0.29, 0.26, 0.19, 0.02, IVORY, 0, 9)
    box(x + 0.6, y + 0.13, 0.31, 0.16, 0.05, 0.003, '#2f6fb3', 0, 9)


def etagere(y, d):
    for a in (y, y + d - 0.05):
        box(0, a, 0, 0.48, 0.05, 1.7, WALNUT, 0.01, 0.6)
    for k in range(4):
        z = 0.06 + k * 0.42
        box(0, y + 0.03, z, 0.46, d - 0.06, 0.04, PINE, 0.008, 0.6)
        if k == 3:
            break
        for i in range(4 if k % 2 else 9):  # boîtes, ou classeurs debout
            if k % 2:
                box(0.07, y + 0.1 + i * 0.24, z + 0.04, 0.34, 0.2, 0.2 + 0.04 * (i % 3), (CARTON, '#7fb2e5', '#dcb680', VERT)[i], 0.012, 9)
            else:
                box(0.1, y + 0.1 + i * 0.1, z + 0.04, 0.32, 0.085, 0.28 + 0.02 * (i % 2), ('#c8443a', '#2f6fb3', '#e9d9b0', '#3aa676', JAUNE)[(i + k) % 5], 0.008, 9)
    box(0.08, y + 0.15, 1.36, 0.34, 0.4, 0.22, CARTON, 0.015, 9)
    box(0.08, y + 0.65, 1.36, 0.34, 0.3, 0.16, '#7fb2e5', 0.015, 9)


def planning(x, z, w, h):
    box(x, 0, z, w, 0.05, h, METAL, 0.015, 0.4)
    box(x + 0.06, 0.045, z + 0.06, w - 0.12, 0.01, h - 0.12, '#fdfdfb', 0, 9)  # sans découpe : l'ombre des fiches la tacherait
    for i in range(5):
        for j in range(4):
            if (i * 3 + j * 5) % 4:
                box(x + 0.16 + i * 0.48, 0.055, z + 0.14 + j * 0.25, 0.4 - 0.12 * ((i + j) % 2), 0.004, 0.16, (JAUNE, '#7fb2e5', '#e98a7a', '#8fd0a8')[(i + j * 2) % 4], 0, 9)


def horloge(x, z):
    cylinder(x, 0.03, z - 0.03, 0.27, 0.06, SLATE, turn=UP_Y, seg=24)
    cylinder(x, 0.05, z - 0.025, 0.23, 0.05, '#fdfdfb', turn=UP_Y, seg=24)
    box(x - 0.01, 0.075, z, 0.02, 0.01, 0.17, DARK, 0, 9)
    box(x - 0.01, 0.075, z - 0.01, 0.13, 0.01, 0.02, DARK, 0, 9)


def usine():
    w, d = 12, 9
    dalles(w, d, 1.5, ('#cfa878', '#c79f6e', '#d6b083'))
    murs(w, d, 175 / 60, '#e6dcc8', '#f1e8d6', SLATE, '#8c6a48')
    briques(w, d, 0.14, 0.94)
    box(0, 0, 0.94, w, 0.05, 0.05, SLATE, 0.01, 0.6)
    box(0, 0, 0.94, 0.05, d, 0.05, SLATE, 0.01, 0.6)
    fenetre(1.18)
    porte(7.65, '#3d5a6c', '#324b5b', 1.86)
    etagere(0.2, 1.13)
    for i, color in enumerate((VERT, VERT, OAK, VERT)):
        classeur(2.1 + i * 0.54, 0.06, color)
    copieur(4.65, 0.08)
    plante(6.05, 0.4, 0.9)
    planning(7.4, 1.3, 2.6, 1.25)
    horloge(10.9, 1.95)
    for x in (10.4, 11.05):
        classeur(x, 0.06, VERT, 2, 0.6)
    tapis(4.3, 6.95, 2.6, 1.75, '#b5483c', '#e6d9b8')
    canape(4.7, 7, 1.8, '#3f6f5c')
    table_basse(5.1, 7.95)
    fontaine(2.9, 8.3)
    plante(1.3, 8.45)
    plante(2.15, 8.45, 0.9)
    cartons(w, d)


def palette(x, y, high):
    for i in range(4):
        box(x + i * 0.22, y, 0.06, 0.18, 0.62, 0.035, '#b98a52', 0, 9)
    for a in (0, 0.28, 0.56):
        box(x, y + a, 0, 0.84, 0.06, 0.06, '#a37742', 0, 9)
    box(x + 0.05, y + 0.05, 0.1, 0.42, 0.5, 0.36, CARTON, 0.012, 9)
    box(x + 0.5, y + 0.1, 0.1, 0.3, 0.4, 0.26, '#dcb680', 0.012, 9)
    if high:
        box(x + 0.1, y + 0.08, 0.46, 0.34, 0.4, 0.26, '#c99a5e', 0.012, 9)


def verriere(x, z, w, h):
    box(x, 0, z, w, 0.07, h, SLATE, 0.015, 0.4)
    box(x + 0.06, 0.05, z + 0.06, w - 0.12, 0.03, h - 0.12, '#cfeaf6', 0, 0.4)
    for k in (1, 2, 3):
        box(x + k * w / 4 - 0.015, 0.07, z + 0.06, 0.03, 0.02, h - 0.12, SLATE, 0, 9)


def rayonnages(y, d, arete=0.012):
    """Grand rayonnage à palettes, contre le mur gauche ou en îlot (`arete` nulle : moins de triangles)."""
    for a in (0.06, 0.6):
        for b in (y, y + d / 2 - 0.03, y + d - 0.06):
            box(a, b, 0, 0.06, 0.06, 1.95, '#c8443a', min(0.008, arete), 9)
    for k in range(3):
        z = 0.1 + k * 0.62
        for a in (0.06, 0.6):
            box(a, y, z, 0.05, d, 0.08, SLATE, 0, 0.5)
        box(0.08, y + 0.02, z + 0.08, 0.56, d - 0.04, 0.02, '#b98a52', 0, 0.4)
        at, i = y + 0.1, 0
        while True:
            wide = (0.42, 0.34, 0.5)[(i + k) % 3]
            if at + wide > y + d - 0.06:
                break
            box(0.12, at, z + 0.1, 0.46, wide, (0.3, 0.4, 0.24)[(i * 2 + k) % 3], (CARTON, '#dcb680', '#7fb2e5', '#c99a5e')[(i + k * 2) % 4], arete, 9)
            at += wide + 0.06
            i += 1


def chariot(x, y):
    """Chariot élévateur, fourches vers +x."""
    box(x, y, 0.14, 0.95, 0.6, 0.3, '#e8a51e', 0.06, 0.4)
    box(x - 0.04, y + 0.03, 0.2, 0.22, 0.54, 0.36, SLATE, 0.05, 9)
    box(x + 0.32, y + 0.14, 0.44, 0.28, 0.32, 0.08, DARK, 0.02, 9)
    box(x + 0.26, y + 0.14, 0.44, 0.07, 0.32, 0.34, DARK, 0.02, 9)
    for a, lean in ((0.12, 0.06), (0.82, -0.06)):
        for b in (0.05, 0.55):
            limb((x + a, y + b, 0.42), (x + a + lean, y + b, 1.15), 0.02, DARK, (False, False), 6)
    box(x + 0.12, y + 0.02, 1.14, 0.72, 0.56, 0.04, '#e8a51e', 0.015, 9)
    limb((x + 0.78, y + 0.3, 0.44), (x + 0.68, y + 0.3, 0.66), 0.015, DARK, seg=6)
    ring(x + 0.67, y + 0.3, 0.67, 0.08, 0.014, DARK, 12, True, 5)
    for b in (0.1, 0.44):
        box(x + 0.97, y + b, 0.05, 0.05, 0.06, 1.35, ACIER, 0.008, 9)
    for z in (0.35, 0.8, 1.34):
        box(x + 0.97, y + 0.1, z, 0.04, 0.4, 0.05, ACIER, 0, 9)
    for b in (0.12, 0.4):
        box(x + 1.02, y + b, 0.07, 0.55, 0.08, 0.025, METAL, 0, 9)
    for a in (0.2, 0.78):
        for b in (0.04, 0.56):
            roue(x + a, y + b, 0.13, 0.09)


def roue(x, y, r, wide):
    cylinder(x, y, r - wide / 2, r, wide, DARK, seg=16, turn=UP_Y)
    cylinder(x, y, r - wide / 2 - 0.005, r * 0.5, wide + 0.01, '#d5d9de', seg=12, turn=UP_Y)


HALLE = (20, 13)  # comme `HALL` dans `sceneModel.ts`


def logistique(trait):
    """Commun aux deux halles : allées et palettes. Rayonnages et machines viennent avec les achats, dans `machines.glb`."""
    for x, y, a, b in ((1.95, 1.7, 11.8, 0.07), (1.95, 11.6, 16.8, 0.07), (1.95, 1.77, 0.07, 9.83), (2.02, 6.6, 16.7, 0.07), (18.7, 4.6, 0.07, 7.07)):
        box(x, y, 0, a, b, 0.006, trait, 0, 2)
    for x, y, high in ((15, 7.8, True), (15, 9.2, False), (16.6, 7.8, False), (16.6, 9.2, True)):
        palette(x, y, high)


def production():
    """Décor fixe du bâtiment ; les machines sont dans leur propre fichier."""
    (w, d), h = HALLE, 175 / 60
    dalles(w, d, 2, ('#c3c0b8', '#bdbab2', '#c8c5bd'))
    murs(w, d, h, '#cbb7a4', '#d6c4b2', SLATE, '#8f8a80')
    briques(w, d, 0.14, h - 0.17, 0.26, 0.8)
    for i in range(7):
        verriere(0.7 + i * 2.7, 1.75, 2.2, 0.85)
    logistique(JAUNE)
    pose(0, 6.95, porte_service)
    chariot(15.6, 10.6)
    cylinder(1.75, 0.12, 0.5, 0.075, 0.34, '#c8443a', seg=12)  # extincteur
    cylinder(1.75, 0.12, 0.84, 0.03, 0.07, DARK, seg=8)
    bacs(('#2f6fb3', VERT))


def porte_service():
    """Porte vers le passage, sur le mur gauche."""
    box(0, 4.75, 0, 0.07, 1.02, 1.86, SLATE)
    box(0.04, 4.82, 0, 0.05, 0.88, 1.77, '#3d5a6c')
    for z in (0.2, 0.98):
        box(0.085, 4.93, z, 0.02, 0.66, 0.62, '#324b5b', 0.01)
    ball(0.13, 4.94, 0.92, 0.04, JAUNE)


def bacs(couleurs):
    for i, color in enumerate(couleurs):  # bacs de tri
        box(17 + i * 0.55, 12.2, 0, 0.45, 0.42, 0.5, color, 0.03, 9)
        box(16.98 + i * 0.55, 12.18, 0.5, 0.49, 0.46, 0.06, SLATE, 0.02, 9)


# --- Campus : bureaux de 14 × 11 cases et halle de production de 20 × 13 cases ------------------------

FRENE, NUIT, ORANGE, BLEU = '#dcb98a', '#35566e', '#e08a4a', '#2f6fb3'
CLAIR = ('#d3d8da', '#cdd3d6', '#d9dddf')
CAMPUS_H = 185 / 60


def moquette(x, y, w, d):
    for i in range(round(w)):
        for j in range(round(d)):
            a, b = w / round(w), d / round(d)
            box(x + i * a + 0.004, y + j * b + 0.004, 0, a - 0.008, b - 0.008, 0.012, ('#7f9bb0', '#7893a8', '#86a2b7')[(i * 2 + j) % 3], 0, 0.5)


def baie(x, z, w, h, n):
    """Baie vitrée du mur du fond, en `n` vantaux."""
    box(x, 0, z, w, 0.07, h, NUIT, 0.015, 0.4)
    k = (w - 0.06) / n
    for i in range(n):
        box(x + 0.06 + i * k, 0.05, z + 0.06, k - 0.06, 0.03, h - 0.12, '#cfeaf6', 0, 0.4)
        box(x + 0.06 + i * k, 0.05, z + h * 0.62, k - 0.06, 0.035, 0.03, NUIT, 0, 9)


def baie_gauche(y, z, d, h, n):
    box(0, y, z, 0.07, d, h, NUIT, 0.015, 0.4)
    k = (d - 0.06) / n
    for i in range(n):
        box(0.05, y + 0.06 + i * k, z + 0.06, 0.03, k - 0.06, h - 0.12, '#cfeaf6', 0, 0.4)
        box(0.05, y + 0.06 + i * k, z + h * 0.62, 0.035, k - 0.06, 0.03, NUIT, 0, 9)


def lattes(x0, x1, z0, z1):
    """Lattes de bois sur le mur du fond, moins épaisses que les cadres des affiches."""
    for i in range(round((x1 - x0) / 0.14)):
        box(x0 + i * 0.14, 0, z0, 0.095, 0.012, z1 - z0, (FRENE, '#d3ae7d', '#e3c296')[i * 2 % 3], 0, 0.6)


def credence(x, w):
    box(x, 0.08, 0.08, w, 0.5, 0.62, '#f4f2ec', 0.012, 0.35)
    box(x - 0.02, 0.06, 0.7, w + 0.04, 0.54, 0.05, FRENE, 0.012, 0.35)
    n = round(w / 0.75)
    for i in range(n):
        box(x + i * w / n + 0.015, 0.575, 0.12, w / n - 0.03, 0.015, 0.54, '#7f9bb0' if i % 3 == 1 else '#fbfaf6', 0.006, 9)
        box(x + (i + 0.5) * w / n - 0.08, 0.59, 0.56, 0.16, 0.015, 0.025, SLATE, 0, 9)


def ecran_mural(x, z, w, h):
    box(x, 0, z, w, 0.07, h, '#20242c', 0.02, 0.5)
    box(x + 0.05, 0.065, z + 0.05, w - 0.1, 0.008, h - 0.1, '#17344f', 0, 9)
    for i, p in enumerate((0.2, 0.34, 0.3, 0.5, 0.46, 0.68, 0.8)):
        box(x + 0.15 + i * w / 14, 0.073, z + 0.15, w / 23, 0.006, p * (h - 0.4), '#4fb4ff', 0, 9)
    for i, (c, long) in enumerate((('#3adf8a', 0.8), ('#ffb347', 0.55), ('#ff7a6b', 0.66), ('#9bd0ff', 0.4))):
        box(x + w * 0.6, 0.073, z + h - 0.32 - i * 0.2, long * w * 0.33, 0.006, 0.08, c, 0, 9)


def mur_vegetal(x, z, w, h):
    box(x, 0, z, w, 0.08, h, '#5b4632', 0.01, 9)
    nx, nz = round(w / 0.2), round(h / 0.2)
    for i in range(nx):
        for j in range(nz):
            a, b = i + 0.5 + random.uniform(-0.2, 0.2), j + 0.5 + random.uniform(-0.2, 0.2)
            ball(x + a * w / nx, 0.1, z + b * h / nz, random.uniform(0.11, 0.15), random.choice(('#3aa676', '#2f8f62', '#4fbf85', '#6fcf7f')), (1, 0.6, 0.9), 6)


def tabouret(x, y, color, r=0.21):
    cylinder(x, y, 0, r * 0.75, 0.02, SLATE, seg=12)
    cylinder(x, y, 0.02, 0.025, 0.3, ACIER, seg=8)
    cylinder(x, y, 0.32, r, 0.07, color, seg=16)


def table_ronde(x, y, r, color, seats, seat_color):
    cylinder(x, y, 0, r * 0.55, 0.03, SLATE, seg=18)
    cylinder(x, y, 0.03, 0.05, 0.5, ACIER, seg=10)
    cylinder(x, y, 0.53, r, 0.045, color, seg=26)
    for k in range(seats):
        a = k * 2 * math.pi / seats + 0.78 + x
        tabouret(x + (r + 0.3) * math.cos(a), y + (r + 0.3) * math.sin(a), seat_color, 0.21 if r > 0.5 else 0.16)


def murs_campus(w, d):
    """Murs clairs, bas de mur en bois à gauche."""
    murs(w, d, CAMPUS_H, '#e9ebe9', '#f6f6f2', NUIT, '#a9b0b4')
    box(0, 0, 0.14, 0.03, d, 0.8, FRENE, 0.006, 0.4)


def campus():
    w, d = 14, 11
    dalles(w, d, 2, CLAIR)
    murs_campus(w, d)
    box(0, 0, 0.94, 0.05, d, 0.04, NUIT, 0, 0.6)
    moquette(2.2, 2, 9.6, 1.9)
    for y in (4.7, 7.4):
        moquette(0.1, y, 13.4, 1.9)
    lattes(0.55, 7.35, 0.14, CAMPUS_H - 0.2)
    fenetre(1.18)
    baie_gauche(4.9, 1.1, 4.2, 1.5, 4)
    porte(9.6, NUIT, '#2b475c', 1.86)
    etagere(0.2, 1.13)
    credence(2.3, 4.6)
    for i, c in enumerate(('#e85d4a', '#2f8fd0', JAUNE, '#3aa676', IVORY)):  # classeurs
        box(2.5 + i * 0.09, 0.15, 0.75, 0.07, 0.26, 0.3 - (i % 2) * 0.05, c, 0.006, 9)
    box(3.5, 0.14, 0.75, 0.34, 0.34, 0.4, SLATE, 0.03, 9)  # café
    box(3.56, 0.48, 0.8, 0.22, 0.03, 0.12, '#c8443a', 0, 9)
    for k in range(3):
        cylinder(4.05 + k * 0.13, 0.3, 0.75, 0.045, 0.09, '#ffffff', seg=10)
    cylinder(5, 0.3, 0.75, 0.09, 0.05, SLATE, seg=12)  # trophée
    cylinder(5, 0.3, 0.8, 0.04, 0.12, JAUNE, seg=10)
    ball(5, 0.3, 0.98, 0.09, JAUNE)
    cylinder(6.4, 0.3, 0.75, 0.09, 0.14, '#ffffff', 0.11)
    for k in range(9):
        ball(6.4 + 0.09 * math.cos(k * 2.4), 0.3 + 0.09 * math.sin(k * 2.4), 0.95 + 0.02 * k, 0.08, '#4fbf85', (0.6, 0.6, 1.2), 8)
    copieur(7.2, 0.08)
    ecran_mural(8.15, 1.2, 2.5, 1.4)
    mur_vegetal(11, 0.95, 2.7, 1.8)
    box(11, 0.05, 0.1, 2.7, 0.5, 0.42, FRENE, 0.02, 0.4)  # banquette
    box(11.05, 0.08, 0.52, 2.6, 0.46, 0.1, ORANGE, 0.03, 0.4)
    tapis(11.95, 2.05, 1.95, 1.95, '#e7dcc8', '#c9a77c')
    table_ronde(12.9, 3, 0.55, FRENE, 4, ORANGE)
    box(12.7, 2.85, 0.575, 0.3, 0.22, 0.012, '#ffffff', 0, 9)
    tapis(5.4, 9.42, 2.9, 1.5, '#e7dcc8', '#c9a77c')
    canape(5.8, 9.45, 2, ORANGE)
    table_basse(6.3, 10.3)
    fontaine(3.9, 10.35)
    for x, big in ((1.4, 1), (2.2, 1.15), (3.05, 0.95), (8.6, 1)):
        plante(x, 10.45, big)
    cartons(w, d)


def production_campus():
    w, d = HALLE
    dalles(w, d, 2, ('#dfe4e7', '#d8dee2', '#e4e8eb'))
    murs_campus(w, d)
    lattes(0, w, 0.14, 0.95)
    box(0, 0, 0.95, w, 0.05, 0.05, BLEU, 0, 0.6)
    box(0, 0, 0.95, 0.05, d, 0.05, BLEU, 0, 0.6)
    baie(0.6, 1.5, 9.2, 1.15, 8)
    baie(10.2, 1.5, 9.2, 1.15, 8)
    logistique(BLEU)
    pose(0, 6.95, porte_service)
    chariot(15.6, 10.6)
    bacs((BLEU, VERT, JAUNE))


# --- Étages du bâtiment et leurs pièces (lots 57, 60 et 61) ------------------------------------------------

ANNEXE_H = 2.25  # comme `WALL` dans `map.ts`
ETAGE, ETAGE_H = (14, 11), 2.7  # comme `TOWER` et `LEVEL_H`
CLOISON = 0.95
PARQUET = ('#d9b98c', '#cfae80', '#e0c197')
TEINTES = ('#e85d4a', '#ffb347', JAUNE, '#3aa676', '#2f8fd0', '#7a5bd1', '#e086b0')


def pose(x, y, *parties):
    """Pose des meubles déjà modelés ailleurs dans le fichier."""
    debut = len(pieces)
    for partie in parties:
        partie()
    for p in pieces[debut:]:
        p.location.x += x
        p.location.y -= y


def chaise(x, y):
    """Chaise vide, tournée vers -x comme celles des postes."""
    cylinder(x, y, 0, 0.17, 0.02, SLATE, seg=10)
    cylinder(x, y, 0.02, 0.025, 0.34, ACIER, seg=6)
    box(x - 0.2, y - 0.2, 0.36, 0.42, 0.4, 0.07, SLATE, 0.03, 9)
    box(x + 0.2, y - 0.19, 0.44, 0.06, 0.38, 0.42, SLATE, 0.02, 9)


def salle(w, d, sol, right, left, bas, fond=True, cote=True, passage=None, carreau=1.5):
    """Sol et murs d'une pièce. `fond` et `cote` : le mur extérieur de l'étage est derrière, à gauche ; la pièce l'habille.
    Sinon une cloison basse, ouverte devant à gauche, laisse voir la pièce de derrière. `passage` : ouverture dans celle du fond."""
    dalles(w, d, carreau, sol)
    if fond:
        box(0, 0, 0, w, 0.014, ANNEXE_H - 0.08, right, 0, 0.75)
        box(0, 0, 0.14, w, 0.03, 0.75, bas, 0, 0.75)
    else:
        a = 0 if cote else -0.2
        for x0, x1 in ((a, passage[0]), (passage[1], w)) if passage else ((a, w),):
            box(x0, -0.2, -0.04, x1 - x0, 0.2, CLOISON - 0.04, bas, 0, 0.6)
            box(x0, -0.21, CLOISON - 0.08, x1 - x0, 0.22, 0.06, IVORY, 0.01, 0.6)
    if cote:
        box(0, 0, 0, 0.014, d, ANNEXE_H - 0.08, left, 0, 0.75)
        box(0, 0, 0.14, 0.03, d, 0.75, bas, 0, 0.75)
    else:
        box(-0.2, 0, -0.04, 0.2, d - 1.4, CLOISON - 0.04, bas, 0, 0.6)
        box(-0.21, 0, CLOISON - 0.08, 0.22, d - 1.38, 0.06, IVORY, 0.01, 0.6)


def etage():
    """Sol commun, murs extérieurs et ascenseur. Le jeu pose les pièces dessus et colore le haut des murs."""
    w, d = ETAGE
    dalles(w, d, 1.5, ('#e6dfd1', '#ded6c6', '#ede7da'))
    murs(w, d, ANNEXE_H, '#efece4', '#f6f4ee', NUIT, '#a9b0b4')
    box(0, 5.04, 0, 0.06, 0.68, 1.75, SLATE, 0.01, 9)
    for y in (5.09, 5.39):
        box(0.05, y, 0.02, 0.03, 0.28, 1.65, METAL, 0, 9)


def facade(bas=False):
    """Un niveau fermé, vu de la rue : seules les faces avant et droite se montrent à la caméra."""
    w, d = ETAGE
    h = ETAGE_H
    brique, joint = '#ad5b43', '#8f4835'
    box(0, d - 0.2, 0, w, 0.2, h - 0.2, brique, 0, 0.9)
    box(w - 0.2, 0, 0, 0.2, d - 0.2, h - 0.2, brique, 0, 0.9)
    # Un peu plus basse que le sol de l'étage : à la même hauteur, les deux scintilleraient.
    box(0, d - 0.25, h - 0.2, w + 0.1, 0.35, 0.17, IVORY, 0.02, 0.9)
    box(w - 0.25, 0, h - 0.2, 0.35, d - 0.25, 0.17, IVORY, 0.02, 0.9)
    for k in range(5):  # rangs de briques
        z = 0.42 + k * 0.42
        box(0, d, z, w, 0.006, 0.02, joint, 0, 99)
        box(w, 0, z, 0.006, d, 0.02, joint, 0, 99)
    for i in range(6):
        if bas and i == 5:
            continue
        x = 0.6 + i * 2.22
        box(x, d - 0.02, 0.7, 1.6, 0.08, 1.35, IVORY, 0, 0.8)
        for k in range(2):
            box(x + 0.1 + k * 0.72, d + 0.05, 0.8, 0.68, 0.02, 1.15, '#a9d3e6', 0, 0.7)
        box(x - 0.08, d - 0.02, 0.6, 1.76, 0.16, 0.1, IVORY, 0, 9)
    for i in range(5):
        if bas and i == 2:
            continue
        y = 0.35 + i * 2.18
        box(w - 0.02, y, 0.7, 0.08, 1.6, 1.35, IVORY, 0, 0.8)
        for k in range(2):
            box(w + 0.05, y + 0.1 + k * 0.72, 0.8, 0.02, 0.68, 1.15, '#a9d3e6', 0, 0.7)
        box(w - 0.02, y - 0.08, 0.6, 0.16, 1.76, 0.1, IVORY, 0, 9)
    if bas:  # entrée sur la rue, et porte vers la halle
        box(11.5, d - 0.02, 0, 1.9, 0.08, 2.1, IVORY, 0, 0.8)
        for k in range(2):
            box(11.6 + k * 0.87, d + 0.05, 0.05, 0.83, 0.03, 1.9, NUIT, 0, 0.8)
            box(11.7 + k * 0.87, d + 0.08, 0.75, 0.63, 0.01, 1.05, '#a9d3e6', 0, 9)
        box(11.3, d - 0.02, 2.14, 2.3, 0.3, 0.1, NUIT, 0.02, 9)
        box(w - 0.02, 4.6, 0, 0.08, 1.8, 2.1, IVORY, 0, 0.8)
        for k in range(2):
            box(w + 0.05, 4.7 + k * 0.82, 0.05, 0.03, 0.78, 1.9, NUIT, 0, 0.8)
            box(w + 0.08, 4.8 + k * 0.82, 0.75, 0.01, 0.58, 1.05, '#a9d3e6', 0, 9)


def bureau_etudes():
    w, d = 6, 5
    salle(w, d, PARQUET, '#dfe8f0', '#eef4f8', '#5f86a8', cote=False)
    for i in range(4):  # plans au mur
        a = 0.5 + i * 1.3
        box(a, 0, 1, 1.1, 0.04, 0.8, BLEU, 0.008, 9)
        for k in range(3):
            box(a + 0.12, 0.04, 1.2 + k * 0.2, 0.3 + 0.1 * ((i + k * 2) % 3), 0.004, 0.02, WHITE, 0, 9)
        ring(a + 0.82, 0.045, 1.4, 0.13, 0.012, WHITE, 14, sides=4)
    for i in range(6):  # rouleaux
        cylinder(0.4 + (i % 3) * 0.17, 0.45 + (i // 3) * 0.17, 0, 0.065, 0.9 + (i % 2) * 0.12, (IVORY, '#9bc4ea')[i % 2], seg=8)
    for x, y in ((1.6, 1.3), (3.9, 1.3), (1.6, 3.1)):
        pose(x, y, plateau, pieds, dessin)
        chaise(x + 1.35, y + 0.8)
    box(4, 3.4, 0, 1.3, 1, 0.5, '#f1f3f5', 0.03, 0.5)  # prototype
    box(4.25, 3.6, 0.5, 0.8, 0.6, 0.3, '#ffb347', 0.05, 9)
    cylinder(4.65, 3.9, 0.8, 0.16, 0.2, ACIER, seg=14)
    plante(5.45, 0.55)


def paillasse(x, y, w):
    box(x, y, 0, w, 0.65, 0.6, '#eef2f4', 0.02, 0.65)
    box(x - 0.03, y - 0.02, 0.6, w + 0.06, 0.7, 0.05, SLATE, 0.01, 0.5)
    for i in range(round((w - 0.4) / 0.42)):
        a = x + 0.25 + i * 0.42
        c = ('#3adf8a', '#4fb4ff', '#ff7a6b', '#c58bff', '#ffd24a')[(i * 2 + round(w)) % 5]
        cylinder(a, y + 0.3, 0.65, 0.08, 0.12, c, 0.03, seg=10)
        cylinder(a, y + 0.3, 0.77, 0.03, 0.09, '#e6f4fb', seg=8)


def labo_rd():
    w, d = 6, 5
    salle(w, d, ('#e6ecee', '#dde5e8', '#edf2f4'), '#d9ece4', '#e9f6f0', '#6fb89a')
    paillasse(0.4, 0.1, 3.2)
    box(0.6, 0, 1.2, 2.8, 0.25, 0.04, IVORY, 0.01, 0.5)  # étagère
    for i in range(8):
        cylinder(0.78 + i * 0.34, 0.13, 1.24, 0.07, 0.2 + 0.05 * (i % 3), TEINTES[(i * 3) % 7], seg=10)
    for x in (1.4, 3.6):
        pose(x, 1.5, plateau, pieds, labo)
        chaise(x + 1.35, 2.3)
    for i, c in enumerate(('#6fe0a8', '#7fc4f5')):  # cuves
        a = 4.3 + i * 0.85
        cylinder(a, 0.45, 0, 0.34, 0.2, SLATE, seg=20)
        cylinder(a, 0.45, 0.2, 0.29, 1.2, c, seg=20)
        cylinder(a, 0.45, 1.4, 0.34, 0.16, SLATE, seg=20)
    paillasse(2.2, 3.8, 2.6)
    box(0, 1.5, 1.05, 0.06, 1.5, 0.85, WHITE, 0.01, 9)
    for k in range(4):  # molécule au tableau
        ball(0.08, 1.8 + k * 0.32, 1.42 + 0.16 * (k % 2), 0.075, TEINTES[k * 2 % 7], (0.4, 1, 1), 10)
        if k < 3:
            limb((0.075, 1.8 + k * 0.32, 1.42 + 0.16 * (k % 2)), (0.075, 2.12 + k * 0.32, 1.42 + 0.16 * ((k + 1) % 2)), 0.014, SLATE, (False, False), 5)


def centre_design():
    w, d = 6, 5
    salle(w, d, PARQUET, '#f3ddd2', '#faeae2', '#d97f63', fond=False)
    for i in range(7):  # nuancier
        for j in range(3):
            box(0, 0.35 + i * 0.32, 1.02 + j * 0.34, 0.03, 0.27, 0.28, TEINTES[(i + j * 2) % 7], 0.006, 9)
    box(0, 2.85, 1.02, 0.04, 1.8, 0.96, WHITE, 0.01, 9)
    for i in range(4):
        ball(0.05, 3.15 + i * 0.4, 1.45 + 0.12 * (i % 2), 0.15, TEINTES[i], (0.15, 1, 1), 12)
    tapis(1.4, 1.5, 3.2, 2.2, '#f2d7c9', '#d97f63')
    box(1.9, 1.95, 0.48, 2.2, 1.2, 0.06, FRENE, 0.02, 0.4)
    for a in (2, 3.95):
        for b in (2.05, 3):
            box(a, b, 0, 0.07, 0.07, 0.48, SLATE, 0, 9)
    box(2.15, 2.2, 0.54, 0.4, 0.3, 0.22, TEINTES[4], 0.06, 9)  # maquettes
    cylinder(2.95, 2.4, 0.54, 0.15, 0.3, TEINTES[1], 0.09)
    ball(3.5, 2.6, 0.7, 0.17, TEINTES[0])
    box(2.7, 2.75, 0.54, 0.4, 0.25, 0.012, WHITE, 0, 9)
    for i, a in enumerate((2.2, 3, 3.8)):
        cylinder(a, 3.5, 0, 0.17, 0.36, TEINTES[3 + i], seg=16)
    canape(0.9, 3.95, 1.8, '#d97f63')
    plante(5.4, 4.4, 1.1)
    plante(5.5, 0.5)


def reunion():
    w, d = 6, 5
    salle(w, d, CLAIR, '#e9ebe9', '#f6f6f2', FRENE, fond=False, cote=False)
    ecran_mural(1.6, 0.32, 2.7, 0.92)
    tapis(1, 1.2, 4, 2.9, '#e7dcc8', '#c9a77c')
    box(1.6, 2.1, 0.5, 2.8, 1.1, 0.06, FRENE, 0.03, 0.4)
    box(2.4, 2.45, 0, 1.2, 0.4, 0.5, SLATE, 0.02, 9)
    for a in (1.85, 2.55, 3.25, 3.95):
        for b, back, papier in ((1.7, -0.2, 2.25), (3.6, 0.2, 2.85)):
            cylinder(a, b, 0, 0.16, 0.02, SLATE, seg=10)
            cylinder(a, b, 0.02, 0.025, 0.27, ACIER, seg=6)
            box(a - 0.2, b - 0.2, 0.29, 0.4, 0.4, 0.07, ORANGE, 0.03, 9)
            box(a - 0.2, b + back - 0.03, 0.36, 0.4, 0.06, 0.38, ORANGE, 0.02, 9)
            box(a - 0.12, papier, 0.56, 0.24, 0.17, 0.012, WHITE, 0, 9)
    credence(0.3, 0.9)
    plante(5.4, 0.6)
    plante(5.45, 4.4, 1.1)


def cafeteria():
    w, d = 6, 5
    salle(w, d, ('#e9dcc6', '#d8c4a4', '#efe4d2'), '#f5e3c4', '#fbeed6', '#c8443a', fond=False, cote=False)
    box(0.3, 0.75, 0, 3.6, 0.55, 0.62, '#c8443a', 0.02, 0.6)
    box(0.25, 0.7, 0.62, 3.7, 0.65, 0.06, FRENE, 0.015, 0.4)
    box(4.25, 0.02, 0.1, 0.85, 0.05, 1.05, '#2f3a35', 0.01, 9)  # ardoise
    for k in range(5):
        box(4.35, 0.07, 0.3 + k * 0.16, 0.62 - 0.12 * (k % 3), 0.004, 0.05, IVORY, 0, 9)
    box(0.5, 0.85, 0.68, 0.5, 0.36, 0.42, METAL, 0.03, 9)  # machine à café
    box(0.56, 1.21, 0.86, 0.38, 0.03, 0.16, DARK, 0.01, 9)
    for i in range(5):
        ball(1.4 + i * 0.24, 1.02, 0.74, 0.09, ('#e8a13a', '#d98b3a', '#c8443a')[i % 3], (1, 1, 0.7), 8)
    box(2.8, 0.8, 0.68, 0.9, 0.4, 0.3, '#bfe3f2', 0.02, 9)
    for k in range(3):
        cylinder(2.98 + k * 0.27, 1, 0.98, 0.09, 0.08, TEINTES[k * 2], 0.06, seg=10)
    for a, b in ((1.4, 2.5), (3.4, 2.9), (4.9, 1.4), (1.9, 4)):
        table_ronde(a, b, 0.42, WHITE, 3, JAUNE)
        cylinder(a + 0.1, b, 0.575, 0.05, 0.1, '#c8443a', seg=8)
        cylinder(a - 0.15, b + 0.1, 0.575, 0.12, 0.015, '#e2e6ea', seg=14)
    plante(5.45, 4.4, 1.15)


def console():
    """Vieille console de jeu et sa manette."""
    box(0.1, 0.1, TOP, 0.55, 0.45, 0.12, WALNUT, 0.02, 9)
    box(0.14, 0.14, TOP + 0.12, 0.47, 0.37, 0.03, DARK, 0.01, 9)
    box(0.25, 0.25, TOP + 0.15, 0.25, 0.1, 0.1, '#e85d4a', 0.01, 9)
    box(0.3, 0.64, TOP, 0.22, 0.2, 0.06, DARK, 0.02, 9)
    limb((0.41, 0.74, TOP + 0.06), (0.41, 0.74, TOP + 0.2), 0.022, METAL, (False, False), 6)
    ball(0.41, 0.74, TOP + 0.22, 0.045, '#e85d4a', seg=8)


def musee():
    w, d = 7.6, 5
    salle(w, d, ('#e8e2d6', '#ddd6c8', '#efeadf'), '#ece4d3', '#f7f1e4', '#b99a5b')
    box(0.8, 1.9, 0, w - 1, 1.3, 0.012, '#b0412d', 0, 0.6)
    objets = ((ecran_vert, dalle_vert), (ecran_couleur, dalle_couleur), (ecran_plat, dalle_plat), (console,), (tel_cadran,))
    for i, objet in enumerate(objets):
        a = 0.9 + i * 1.4
        box(a, 0.4, 0, 0.95, 0.95, 0.5, WHITE, 0, 0.5)
        box(a - 0.03, 0.37, 0.5, 1.01, 1.01, TOP - 0.5, '#d9b26a', 0, 0.5)
        pose(a + 0.1, (0.87, 0.87, 0.87, 0.37, -0.5)[i], *objet)
        box(a + 0.1, 0, 1.45, 0.75, 0.04, 0.5, TEINTES[(i * 2) % 7], 0, 9)
        box(a + 0.2, 0.04, 1.55, 0.55, 0.004, 0.3, IVORY, 0, 9)
    for i in range(6):  # poteaux et cordons
        a = 0.9 + i * 1.3
        cylinder(a, 1.75, 0, 0.09, 0.02, '#d9b26a', seg=12)
        cylinder(a, 1.75, 0.02, 0.02, 0.5, '#d9b26a', seg=6)
        ball(a, 1.75, 0.55, 0.04, '#d9b26a', seg=8)
        if i < 5:
            limb((a, 1.75, 0.5), (a + 0.65, 1.75, 0.38), 0.018, '#b0412d', (False, False), 4)
            limb((a + 0.65, 1.75, 0.38), (a + 1.3, 1.75, 0.5), 0.018, '#b0412d', (False, False), 4)
    cylinder(4, 3.95, 0, 0.7, 0.16, WHITE, seg=28)  # borne d'arcade
    box(3.65, 3.55, 0.16, 0.7, 0.8, 0.55, WALNUT, 0.02, 9)
    box(3.65, 3.55, 0.71, 0.7, 0.45, 0.6, WALNUT, 0.02, 9)
    box(3.72, 4, 0.8, 0.56, 0.02, 0.42, '#3adf8a', 0, 9)
    box(3.65, 3.55, 1.31, 0.7, 0.55, 0.16, '#c8443a', 0.02, 9)
    for k in range(3):
        ball(3.8 + k * 0.2, 4.18, 0.72, 0.04, TEINTES[k * 2], seg=8)
    for x in (1.4, 5.5):
        box(x, 4, 0, 1.1, 0.4, 0.28, OAK, 0.02, 0.5)


def boutique():
    w, d = 5.4, 4
    salle(w, d, CLAIR, '#e9ebe9', '#f6f6f2', NUIT, fond=False)
    for k in range(2):
        z = 0.45 + k * 0.5
        box(0.4, 0, z, 4.4, 0.32, 0.04, FRENE, 0, 0.6)
        for i in range(9):
            box(0.52 + i * 0.48, 0.06, z + 0.04, 0.26 + 0.05 * ((i + k) % 2), 0.2, 0.18 + 0.05 * ((i * 2 + k) % 3), (WHITE, '#2f8fd0', '#e85d4a', DARK, JAUNE)[(i * 2 + k) % 5], 0.01, 9)
    for a in (1, 3):  # tables de démonstration
        box(a + 0.1, 1.6, 0, 1.3, 0.6, 0.45, FRENE, 0.02, 0.5)
        box(a, 1.5, 0.45, 1.5, 0.8, 0.05, WHITE, 0.02, 0.5)
        for i in range(3):
            box(a + 0.15 + i * 0.45, 1.75, 0.5, 0.28, 0.2, 0.015 if i % 2 else 0.2, (DARK, '#9bd0ff', '#e85d4a')[i], 0.005, 9)
    box(3.6, 3, 0, 1.2, 0.5, 0.65, NUIT, 0.02, 0.5)  # caisse
    box(3.55, 2.95, 0.65, 1.3, 0.6, 0.05, FRENE, 0, 0.5)
    box(3.9, 3.1, 0.7, 0.35, 0.25, 0.25, SLATE, 0.02, 9)
    plante(0.65, 3.35)


def siege():
    """Hall d'accueil. Le jeu pose le logo de l'entreprise au mur, au-dessus du comptoir."""
    w, d = 6, 5
    salle(w, d, ('#e9e6de', '#dfdbd1', '#f2efe8'), '#e9ebe9', '#f6f6f2', NUIT, cote=False)
    lattes(1.2, 4.85, 0.9, 2.1)
    for x in (0.25, 5.15):
        box(x, 0, 0.95, 0.6, 0.05, 1.05, JAUNE, 0.01, 9)  # bannières
        box(x + 0.12, 0.05, 1.1, 0.36, 0.006, 0.75, NUIT, 0, 9)
    box(1.6, 1.55, 0, 2.8, 0.8, 0.62, FRENE, 0.03, 0.5)  # comptoir
    box(1.5, 1.45, 0.62, 3, 1, 0.06, '#ffffff', 0.02, 0.5)
    box(1.6, 2.35, 0.1, 2.8, 0.02, 0.06, JAUNE, 0, 9)
    box(2.2, 1.7, 0.68, 0.5, 0.08, 0.34, SLATE, 0.015, 9)
    box(3.5, 1.7, 0.68, 0.5, 0.08, 0.34, SLATE, 0.015, 9)
    chaise(3, 1.05)
    tapis(1.1, 2.95, 3.7, 1.7, '#e7dcc8', '#c9a77c')
    canape(1.4, 3.1, 1.8, ORANGE)
    table_basse(1.9, 4.05)
    cylinder(4.9, 3.7, 0, 0.42, 0.3, '#ffffff', seg=24)  # premier ordinateur, en vitrine
    pose(4.42, 2.6, lambda: box(0.12, 0.85, 0.3, 0.7, 0.5, 0.34, IVORY, 0.05, 9), lambda: box(0.2, 1.35, 0.38, 0.4, 0.02, 0.2, '#3adf8a', 0, 9))
    plante(0.55, 0.6, 1.25)
    plante(5.45, 0.6, 1.25)
    plante(5.5, 4.5, 1.1)


# Grands chantiers (lot 61) : taille, sol, murs du fond et de gauche, bas des murs, puis les options de `salle`.
VIOLET, OR, BETON = '#7a5bd1', '#e0b23c', ('#b9b6ae', '#b1aea6', '#c1beb6')
COQUES = {
    'fonderie': (6, 5, ('#f1f5f7', '#e7edf0', '#f6f9fa'), '#eef4f7', '#f6fafb', '#a9c4d2', {}),
    'satellites': (6, 5, ('#4d5870', '#465167', '#546079'), '#2c3a55', '#c3cad6', '#3d4f78', {'cote': False}),
    'labo-ia': (6, 5, ('#e6e2ee', '#dcd7e8', '#eeebf4'), '#e3dcf3', '#efeaf8', VIOLET, {'fond': False}),
    'datacenter': (6, 5, ('#cfd6db', '#c5cdd3', '#d9dfe3'), '#e9ebe9', '#f6f6f2', '#3f6f8f', {'fond': False, 'cote': False}),
    'fondation': (6, 5, PARQUET, '#fbe6b8', '#fdf0d2', '#3aa676', {}),
    'campus-monumental': (14, 5, ('#efe9dc', '#e4dccb', '#f6f1e6'), '#efe9dc', '#f5efe0', NUIT, {'fond': False, 'passage': (6, 8)}),
}


def coque(nom, chantier=False):
    """Sol et murs d'un grand chantier ; en travaux, le sol reste en béton."""
    w, d, sol, right, left, bas, options = COQUES[nom]
    salle(w, d, BETON if chantier else sol, right, left, bas, **options, **({'carreau': 3} if chantier else {}))
    return w, d


def echafaudage(x, y, w, h):
    tube = '#c9cdd2'
    for a in (x, x + w / 2, x + w):
        for b in (y, y + 0.6):
            box(a - 0.02, b - 0.02, 0, 0.04, 0.04, h, tube, 0, 9)
    for z in (h * 0.45, h * 0.82):
        box(x - 0.08, y - 0.04, z, w + 0.16, 0.68, 0.05, '#c9a25b', 0, 0.9)
        for b in (y, y + 0.6):
            box(x, b - 0.015, z + 0.2, w, 0.03, 0.03, tube, 0, 9)
    for k in range(2):
        a = x + k * w / 2
        limb((a, y + 0.6, 0.05), (a + w / 2, y + 0.6, h * 0.45), 0.018, tube, (False, False), 5)


def pot(x, y, color):
    cylinder(x, y, 0, 0.13, 0.22, '#e6e8ea', seg=12)
    cylinder(x, y, 0.2, 0.115, 0.03, color, seg=12)


def en_travaux(nom):
    """Murs et cloisons posés, échafaudage et pots de peinture."""
    w, d = coque(nom, True)
    bas = COQUES[nom][5]
    haut = 1.9 if COQUES[nom][6].get('fond', True) else 1.45
    for x in (0.7, 9.6) if w > 8 else (0.7,):
        echafaudage(x, 0.35, 2.6, haut)
    for i, (x, y) in enumerate(((3.9, 1.1), (4.25, 1.3), (4, 1.5))):
        pot(x, y, (bas, WHITE, OR)[i])
    box(4.6, 2.2, 0, 1, 0.5, 0.012, '#dfe7ec', 0, 9)  # bâche et rouleau
    limb((4.8, 2.45, 0.05), (5.4, 2.4, 0.05), 0.045, bas, (False, False), 8)
    box(1, 3.1, 0, 1.3, 0.7, 0.1, '#a87a4a', 0, 9)  # meubles encore emballés
    for a, b, h in ((1.05, 3.15, 0.5), (1.65, 3.2, 0.36)):
        box(a, b, 0.1, 0.52, 0.5, h, CARTON, 0.01, 9)
        box(a + 0.22, b - 0.004, 0.1, 0.08, 0.508, h + 0.004, '#ecd9b0', 0, 9)


def barriere(x, y):
    for a in (x + 0.1, x + 1.05):
        box(a, y - 0.14, 0, 0.06, 0.34, 0.05, SLATE, 0, 9)
        box(a, y, 0, 0.06, 0.06, 0.62, SLATE, 0, 9)
    for z in (0.26, 0.46):
        for k in range(6):
            box(x + k * 0.2, y + 0.06, z, 0.2, 0.03, 0.13, ('#c8443a', '#fdfdfb')[k % 2], 0, 9)


def chantier():
    """Sol nu : petite grue, barrières, palettes. Le jeu dessine le béton dessous."""
    x, y, h = 3.1, 1.9, 1.95
    box(x - 0.45, y - 0.45, 0, 1.1, 1.1, 0.14, '#8d8a83', 0.02, 9)
    for a in (x, x + 0.16):
        for b in (y, y + 0.16):
            box(a, b, 0.14, 0.04, 0.04, h - 0.14, JAUNE, 0, 9)
    for k in range(7):
        z = 0.2 + k * 0.24
        box(x, y + 0.165, z, 0.2, 0.03, 0.03, JAUNE, 0, 9)
        box(x + 0.165, y, z, 0.03, 0.2, 0.03, JAUNE, 0, 9)
        if k < 6:
            limb((x + 0.02, y + 0.19, z), (x + 0.18, y + 0.19, z + 0.24), 0.012, JAUNE, (False, False), 4)
    box(x - 0.08, y + 0.2, h - 0.42, 0.32, 0.26, 0.32, '#2f6fb3', 0.02, 9)  # cabine
    box(x - 0.03, y + 0.46, h - 0.34, 0.22, 0.01, 0.18, '#a9d3e6', 0, 9)
    for b in (y, y + 0.16):  # flèche
        box(x - 2.4, b, h, 3.5, 0.04, 0.04, JAUNE, 0, 9)
    box(x - 2.4, y + 0.08, h + 0.2, 3.1, 0.04, 0.04, JAUNE, 0, 9)
    for k in range(9):
        a = x - 2.35 + k * 0.34
        limb((a, y + 0.18, h + 0.03), (a + 0.17, y + 0.1, h + 0.2), 0.012, JAUNE, (False, False), 4)
        limb((a + 0.17, y + 0.1, h + 0.2), (a + 0.34, y + 0.18, h + 0.03), 0.012, JAUNE, (False, False), 4)
    box(x + 0.7, y - 0.06, h - 0.22, 0.36, 0.32, 0.28, '#8d8a83', 0.02, 9)  # contrepoids
    limb((x - 1.9, y + 0.1, 1.05), (x - 1.9, y + 0.1, h), 0.012, DARK, (False, False), 4)
    box(x - 2.35, y + 0.04, 0.6, 0.9, 0.12, 0.4, '#d8d3c6', 0.01, 9)  # panneau levé
    for s in (-0.4, 0.4):
        limb((x - 1.9 + s, y + 0.1, 1), (x - 1.9, y + 0.1, 1.2), 0.01, DARK, (False, False), 4)
    for a, b in ((0.4, 0.4), (4.3, 0.5)):  # briques et sacs
        box(a, b, 0, 1.2, 0.8, 0.1, '#a87a4a', 0, 9)
        for i in range(3):
            for j in range(2):
                if a < 1:
                    box(a + 0.05 + i * 0.37, b + 0.05 + j * 0.36, 0.1, 0.35, 0.33, 0.42 - 0.13 * ((i + j) % 2), BRIQUES[(i + j) % 4], 0.01, 9)
                else:
                    box(a + 0.05 + i * 0.37, b + 0.05 + j * 0.36, 0.1, 0.35, 0.34, 0.28 + 0.12 * (i % 2), ('#d9d4c5', '#cbc5b4')[(i + j) % 2], 0.06, 9)
    for k in range(5):  # poutres
        box(0.5 + (k % 3) * 0.16, 2.9, 0.12 * (k // 3), 0.13, 1.3, 0.11, METAL, 0, 9)
    for a in (0.5, 4.2):
        barriere(a, 4.4)
    for a, b in ((4.6, 2.9), (5.1, 3.3)):
        box(a - 0.15, b - 0.15, 0, 0.3, 0.3, 0.03, ORANGE, 0, 9)
        cylinder(a, b, 0.03, 0.11, 0.36, ORANGE, 0.03, seg=10)
        cylinder(a, b, 0.14, 0.085, 0.09, WHITE, 0.065, seg=10)


def pause():
    """Panneau rouge posé à l'avant d'un chantier arrêté."""
    for a in (-0.62, 0.56):
        box(a, -0.2, 0, 0.06, 0.4, 0.05, SLATE, 0, 9)
        box(a, -0.03, 0, 0.06, 0.06, 1.2, SLATE, 0, 9)
    box(-0.72, 0.03, 0.42, 1.44, 0.06, 0.9, '#fdfdfb', 0.03, 9)
    box(-0.66, 0.09, 0.48, 1.32, 0.02, 0.78, '#c8443a', 0.01, 9)
    for a in (-0.26, 0.08):
        box(a, 0.11, 0.62, 0.18, 0.02, 0.5, WHITE, 0, 9)


def machine_blanche(x, y, w, vitre):
    """Machine de salle blanche : façade à hublot et colonne à voyants."""
    box(x, y, 0, w, 0.95, 1.35, '#f7f9fa', 0.03, 0.6)
    box(x + 0.05, y + 0.95, 0.1, w - 0.1, 0.02, 0.32, '#cdd8de', 0, 9)
    box(x + 0.12, y + 0.95, 0.55, w - 0.55, 0.03, 0.6, SLATE, 0.01, 9)
    box(x + 0.17, y + 0.98, 0.6, w - 0.65, 0.01, 0.5, vitre, 0, 9)
    box(x + w - 0.34, y + 0.95, 0.75, 0.24, 0.05, 0.3, DARK, 0.01, 9)
    box(x + w - 0.31, y + 1, 0.79, 0.18, 0.006, 0.22, '#3adf8a', 0, 9)
    box(x + 0.15, y + 0.15, 1.35, w - 0.3, 0.55, 0.12, '#dbe3e7', 0.02, 9)
    for k, c in enumerate(('#3aa676', JAUNE, '#c8443a')):
        cylinder(x + w - 0.15, y + 0.78, 1.35 + k * 0.09, 0.045, 0.085, c, seg=8)


def tranche(x, y, z, r, teinte):
    """Tranche de silicium debout, face au joueur, avec ses puces."""
    cylinder(x, y, z - 0.02, r, 0.04, '#7d8798', turn=UP_Y, seg=28)
    n = 7
    pas = 2 * r / n
    for i in range(n):
        for j in range(n):
            a, b = (i + 0.5) * pas - r, (j + 0.5) * pas - r
            if math.hypot(abs(a) + pas / 2, abs(b) + pas / 2) < r * 1.02:
                box(x + a - pas * 0.42, y + 0.02, z + b - pas * 0.42, pas * 0.84, 0.008, pas * 0.84, teinte[(i + j) % len(teinte)], 0, 9)


def fonderie():
    w, d = coque('fonderie')
    for i, vitre in enumerate(('#8fd3f0', '#b9a4ee', '#8fe0c0')):
        machine_blanche(1.15 + i * 1.6, 0.25, 1.35, vitre)
    # Lithographie : lumière jaune, qui ne marque pas la résine des tranches.
    box(0.03, 1.9, 0, 2.7, 2.9, 0.012, '#ffe27a', 0, 0.7)
    box(0.03, 1.95, 0.95, 0.02, 2.75, 1.15, '#ffd84a', 0, 0.7)
    for k in range(3):
        box(0.05, 2.12 + k * 0.88, 1.15, 0.03, 0.72, 0.75, '#fff3b0', 0, 9)
    box(0.55, 2.35, 0, 1.15, 1.6, 0.95, '#fbf3cf', 0.03, 0.6)
    box(0.7, 2.5, 0.95, 0.8, 0.9, 0.42, '#f3e6ae', 0.03, 9)
    cylinder(1.1, 2.95, 1.37, 0.2, 0.3, SLATE, seg=16)
    box(1.7, 2.55, 0.3, 0.03, 1.2, 0.5, '#5b4b12', 0.01, 9)
    box(1.73, 2.6, 0.35, 0.01, 1.1, 0.4, '#ffcf33', 0, 9)
    box(0.75, 3.95, 0.35, 0.75, 0.03, 0.4, '#5b4b12', 0.01, 9)
    box(0.8, 3.98, 0.4, 0.65, 0.01, 0.3, '#ffcf33', 0, 9)
    for k in range(3):  # bord de la zone
        box(2.62, 2 + k * 0.95, 0, 0.05, 0.05, 0.9, OR, 0, 9)
        if k < 2:
            box(2.63, 2.05 + k * 0.95, 0.82, 0.03, 0.9, 0.05, OR, 0, 9)
    # Présentoir de tranches.
    box(3.35, 3.3, 0, 2.2, 0.75, 0.5, WHITE, 0.03, 0.5)
    box(3.3, 3.25, 0.5, 2.3, 0.85, 0.04, SLATE, 0.01, 9)
    for i, t in enumerate((('#5bc0de', '#7a5bd1', '#e086b0'), ('#e8a13a', '#e86a8a', '#7a5bd1'), ('#3aa676', '#5bc0de', '#c9e265'))):
        a = 3.72 + i * 0.73
        box(a - 0.14, 3.55, 0.54, 0.28, 0.2, 0.05, METAL, 0, 9)
        tranche(a, 3.65, 0.9, 0.33, t)
    chariot_boites(3.6, 2)


def chariot_boites(x, y):
    """Boîtes à tranches sur un chariot."""
    for z in (0.12, 0.5):
        box(x, y, z, 1.1, 0.5, 0.04, METAL, 0, 9)
    for a in (x + 0.02, x + 1.04):
        for b in (y + 0.02, y + 0.44):
            box(a, b, 0.04, 0.04, 0.04, 0.6, METAL, 0, 9)
            ball(a + 0.02, b + 0.02, 0.05, 0.05, DARK, seg=6)
    for i in range(2):
        box(x + 0.1 + i * 0.5, y + 0.06, 0.54, 0.4, 0.38, 0.32, ('#f29d52', '#9bd0ff')[i], 0.03, 9)
        box(x + 0.18 + i * 0.5, y + 0.44, 0.6, 0.24, 0.01, 0.2, WHITE, 0, 9)


def armoire(x, y, face, k):
    """Armoire de serveurs. `face` : ses voyants se montrent au joueur ; sinon on voit ses ventilateurs."""
    box(x, y, 0, 0.6, 0.85, 1.28, '#2b313c', 0.015, 0.7)
    front = y + 0.85
    if face:
        box(x + 0.04, front, 0.06, 0.52, 0.015, 1.16, '#1a1f28', 0, 9)
        for i in range(7):
            z = 0.12 + i * 0.155
            box(x + 0.07, front + 0.015, z, 0.46, 0.01, 0.12, ('#3b4453', '#465165')[(i + k) % 2], 0, 9)
            for j in range(3):
                box(x + 0.1 + j * 0.08, front + 0.025, z + 0.04, 0.05, 0.006, 0.04, ('#3adf8a', '#4fb4ff', '#ffb347', '#3adf8a')[(i * 2 + j + k) % 4], 0, 9)
    else:
        for i in range(3):
            box(x + 0.08, front, 0.12 + i * 0.38, 0.44, 0.012, 0.32, '#414a5a', 0, 9)
            cylinder(x + 0.3, front + 0.012, 0.27 + i * 0.38, 0.13, 0.02, '#8a93a3', turn=UP_Y, seg=12)


def datacenter():
    w, d = coque('datacenter')
    box(0.95, 1.55, 0, 4.3, 1.5, 0.012, '#9fd4ee', 0, 0.7)  # allée froide, entre les façades des deux rangées
    for i in range(7):
        for j in range(2):
            box(1.08 + i * 0.6, 1.75 + j * 0.65, 0.012, 0.44, 0.44, 0.004, '#cdeaf7', 0, 9)
    for k in range(7):
        armoire(1 + k * 0.61, 0.65, True, k)
        armoire(1 + k * 0.61, 3.05, False, k)
    for y in (0.95, 3.35):  # chemins de câbles
        for b in (y, y + 0.28):
            box(0.95, b, 1.46, 4.4, 0.03, 0.06, METAL, 0, 9)
        for i, c in enumerate(('#2f8fd0', JAUNE, '#c8443a')):
            box(0.95, y + 0.06 + i * 0.075, 1.47, 4.4, 0.05, 0.04, c, 0, 9)
        for k in range(4):
            box(1.02 + k * 1.41, y + 0.13, 1.27, 0.04, 0.04, 0.2, METAL, 0, 9)
    for k in range(2):
        box(1.35 + k * 3.3, 0.95, 1.52, 0.3, 2.7, 0.04, METAL, 0, 0.9)
    # Climatiseur au bout de l'allée, qui souffle le froid.
    box(0.2, 1.5, 0, 0.55, 1.6, 1.2, '#eef2f4', 0.03, 0.6)
    for i in range(7):
        box(0.75, 1.62, 0.18 + i * 0.12, 0.015, 1.36, 0.06, '#8fb4c6', 0, 9)
    box(0.75, 2.6, 1.05, 0.02, 0.36, 0.1, '#3adf8a', 0, 9)
    box(4.75, 4.35, 0, 0.7, 0.4, 0.55, FRENE, 0.02, 9)  # poste de contrôle
    box(4.9, 4.45, 0.55, 0.42, 0.05, 0.32, DARK, 0.01, 9)
    box(4.93, 4.5, 0.58, 0.36, 0.006, 0.26, '#4fb4ff', 0, 9)


def labo_ia():
    w, d = coque('labo-ia')
    tapis(1.75, 1.05, 2.8, 2.8, '#d5caf0', VIOLET)
    x, y = 3.15, 2.45
    cylinder(x, y, 0.01, 0.95, 0.2, SLATE, seg=32)
    cylinder(x, y, 0.21, 0.86, 0.05, '#c9b8f4', seg=32)
    cylinder(x, y, 0.26, 0.42, 1.25, '#4d35a0', seg=24)
    for k in range(6):  # anneaux de calcul
        cylinder(x, y, 0.34 + k * 0.2, 0.5, 0.09, ('#b79cff', '#8f6bf0')[k % 2], seg=24)
    for k in range(12):
        a = k * math.tau / 12
        box(x + 0.5 * math.cos(a) - 0.03, y + 0.5 * math.sin(a) - 0.03, 0.36 + 0.2 * (k % 5), 0.06, 0.06, 0.05, '#ffffff', 0, 9)
    for k in range(8):  # cage de verre : seuls ses montants se voient
        a = (k + 0.5) * math.tau / 8
        box(x + 0.8 * math.cos(a) - 0.02, y + 0.8 * math.sin(a) - 0.02, 0.26, 0.04, 0.04, 1.4, '#d8ecf6', 0, 9)
    ring(x, y, 1.66, 0.8, 0.03, '#d8ecf6', 24, True)
    cylinder(x, y, 1.51, 0.3, 0.12, SLATE, 0.2, seg=20)
    for a, b in ((0.35, 0.35), (4.55, 0.35), (4.55, 2.9)):
        pose(a, b, plateau, pieds, ecran_plat_haut)
        chaise(a + 1.2, b + 0.8) if a < 4 else None
    # Tableau : un réseau de neurones.
    box(0.014, 2.35, 0.95, 0.05, 2.3, 1.05, WHITE, 0.01, 9)
    couches = ((2.6, 3), (3.2, 4), (3.8, 4), (4.4, 2))
    noeuds = [[(0.075, b, 1.475 + (i - (n - 1) / 2) * 0.23) for i in range(n)] for b, n in couches]
    for c, suite in zip(noeuds, noeuds[1:]):
        for i, p in enumerate(c):
            for j, q in enumerate(suite):
                if (i + j) % 2 == 0 or abs(i - j) < 2:
                    limb(p, q, 0.008, '#a7a0c4', (False, False), 4)
    for i, c in enumerate(noeuds):
        for p in c:
            ball(*p, 0.055, (VIOLET, '#2f8fd0', '#e086b0', '#3aa676')[i], (0.4, 1, 1), 8)
    plante(0.5, 4.5)


def ecran_plat_haut():
    """Grand écran d'atelier de calcul, courbes et réseau."""
    box(0.12, 0.62, TOP, 0.26, 0.36, 0.02, DARK, 0.008, 9)
    box(0.2, 0.76, TOP + 0.02, 0.05, 0.08, 0.16, DARK, 0, 9)
    box(0.22, 0.12, TOP + 0.14, 0.05, 1.36, 0.6, DARK, 0.015, 9)
    box(0.27, 0.16, TOP + 0.18, 0.006, 1.28, 0.52, '#2a2050', 0, 9)
    for i, h in enumerate((0.1, 0.16, 0.14, 0.24, 0.3, 0.38)):
        box(0.276, 0.24 + i * 0.1, TOP + 0.24, 0.004, 0.06, h, '#b79cff', 0, 9)
    for i, long in enumerate((0.42, 0.3, 0.38, 0.22)):
        box(0.276, 0.95, TOP + 0.6 - i * 0.1, 0.004, long, 0.04, ('#3adf8a', '#ffb347', '#4fb4ff', '#e086b0')[i], 0, 9)
    clavier('#d9dbe0', ('#fafafa', '#c3c7ce'))


def fauteuil(x, y, color):
    """Siège tourné vers le fond : on voit son dossier."""
    cylinder(x, y, 0, 0.16, 0.02, SLATE, seg=10)
    cylinder(x, y, 0.02, 0.025, 0.3, ACIER, seg=6)
    box(x - 0.2, y - 0.2, 0.32, 0.4, 0.4, 0.07, color, 0.03, 9)
    box(x - 0.19, y + 0.16, 0.4, 0.38, 0.06, 0.36, color, 0.02, 9)


def pupitres(x, y, n):
    """Rangée de la salle de contrôle : les écrans se montrent au joueur, comme aux opérateurs."""
    w = n * 0.95
    box(x, y, 0, w, 0.55, 0.5, '#6b7893', 0.02, 0.7)
    box(x - 0.04, y - 0.04, 0.5, w + 0.08, 0.68, 0.05, '#e4e8ee', 0.01, 0.7)
    for i in range(n):
        a = x + 0.12 + i * 0.95
        box(a, y + 0.06, 0.55, 0.7, 0.05, 0.36, DARK, 0.01, 9)
        box(a + 0.03, y + 0.11, 0.58, 0.64, 0.006, 0.3, ('#16405f', '#1d4b3e', '#3d2f63')[i % 3], 0, 9)
        for k in range(3):
            box(a + 0.08, y + 0.116, 0.64 + k * 0.08, 0.2 + 0.1 * ((i + k) % 3), 0.004, 0.035, ('#4fb4ff', '#3adf8a', '#ffb347')[(i + k) % 3], 0, 9)
        box(a + 0.1, y + 0.32, 0.55, 0.45, 0.16, 0.02, '#aab3c4', 0, 9)
        fauteuil(a + 0.35, y + 0.95, '#c8443a' if i == n // 2 else SLATE)


def satellites():
    w, d = coque('satellites')
    # Carte du monde et orbites.
    box(0.35, 0, 0.72, 3.5, 0.06, 1.38, DARK, 0.02, 0.9)
    box(0.41, 0.06, 0.78, 3.38, 0.01, 1.26, '#123a5c', 0, 9)
    for k in range(1, 6):
        box(0.41 + k * 0.565, 0.07, 0.78, 0.008, 0.002, 1.26, '#2b5c82', 0, 9)
    for k in range(1, 4):
        box(0.41, 0.07, 0.78 + k * 0.315, 3.38, 0.002, 0.008, '#2b5c82', 0, 9)
    terres = ((0.55, 1.62, 0.62, 0.26), (0.72, 1.42, 0.38, 0.22), (0.98, 1.05, 0.3, 0.36), (1.06, 0.92, 0.16, 0.16), (1.2, 1.82, 0.28, 0.12),
              (1.86, 1.62, 0.36, 0.2), (1.82, 1.2, 0.46, 0.34), (1.98, 0.98, 0.24, 0.26), (2.22, 1.58, 0.94, 0.32), (2.4, 1.36, 0.3, 0.24), (2.75, 1.38, 0.34, 0.24), (3.02, 1.0, 0.4, 0.2), (3.1, 1.7, 0.3, 0.14))
    for a, z, l, h in terres:
        box(a, 0.072, z, l, 0.006, h, '#4fb98a', 0, 9)
    for phase, color in ((0, '#ffd24a'), (2.1, '#ff7a6b')):
        trace = [(0.45 + i * 0.165, 0.09, 1.41 + 0.46 * math.sin(phase + i * 0.33)) for i in range(21)]
        for p, q in zip(trace, trace[1:]):
            limb(p, q, 0.011, color, (False, False), 4)
        ball(*trace[13], 0.05, color, seg=8)
    for j in range(2):  # écrans de mesures
        z = 0.72 + j * 0.71
        box(4, 0, z, 1.1, 0.06, 0.66, DARK, 0.015, 9)
        box(4.04, 0.06, z + 0.04, 1.02, 0.008, 0.58, ('#1d2f55', '#2f2350')[j], 0, 9)
        for i in range(6):
            box(4.12 + i * 0.15, 0.068, z + 0.1, 0.09, 0.005, 0.1 + 0.07 * ((i * 2 + j) % 5), ('#3adf8a', '#4fb4ff')[j], 0, 9)
    pupitres(0.7, 1.25, 3)
    pupitres(0.7, 3.05, 4)
    # Maquette de satellite.
    x, y = 4.95, 1.45
    cylinder(x, y, 0, 0.42, 0.24, WHITE, seg=24)
    cylinder(x, y, 0.24, 0.03, 0.42, METAL, seg=8)
    box(x - 0.2, y - 0.2, 0.62, 0.4, 0.4, 0.5, OR, 0.02, 9)
    for s in (-1, 1):
        box(x - 0.03, y + s * 0.2 - (0.12 if s < 0 else 0), 0.84, 0.06, 0.12, 0.05, METAL, 0, 9)
        for k in range(2):
            b = y + s * (0.32 + k * 0.32) - (0.3 if s < 0 else 0)
            box(x - 0.02, b, 0.68, 0.04, 0.3, 0.38, '#2f56a8', 0, 9)
            for j in range(2):
                box(x + 0.02, b + 0.02, 0.7 + j * 0.18, 0.006, 0.26, 0.15, '#4f7fd8', 0, 9)
    cylinder(x, y, 1.12, 0.05, 0.12, METAL, 0.05, seg=8)
    cylinder(x, y, 1.2, 0.05, 0.14, '#f3f5f7', 0.26, seg=18)
    limb((x, y, 1.24), (x, y, 1.5), 0.014, SLATE, seg=5)


def fondation():
    w, d = coque('fondation')
    box(1.1, 0, 0.8, 2.7, 0.05, 1.15, OAK, 0.01, 9)  # tableau
    box(1.17, 0.05, 0.87, 2.56, 0.01, 1.01, '#2f6b52', 0, 9)
    for i, (a, z, l) in enumerate(((1.35, 1.65, 0.9), (1.35, 1.45, 0.6), (1.35, 1.25, 0.75), (2.6, 1.7, 0.5))):
        box(a, 0.06, z, l, 0.004, 0.04, ('#fdf6e3', '#ffd24a', '#fdf6e3', '#ff9b8a')[i], 0, 9)
    ring(3.1, 0.065, 1.25, 0.2, 0.012, '#fdf6e3', 16, sides=4)
    box(1.3, 0.05, 0.74, 2.3, 0.1, 0.04, OAK, 0, 9)
    dessins = ((4.1, 1.55), (4.75, 1.6), (5.35, 1.5), (4.15, 0.95), (4.8, 1), (5.4, 0.9))  # dessins d'enfants
    for i, (a, z) in enumerate(dessins):
        box(a, 0.014, z, 0.5, 0.015, 0.42, '#fffdf6', 0, 9)
        c = TEINTES[i % 7]
        if i % 3 == 0:  # soleil et maison
            box(a + 0.1, 0.029, z + 0.06, 0.2, 0.004, 0.16, c, 0, 9)
            cylinder(a + 0.38, 0.029, z + 0.3, 0.05, 0.006, JAUNE, turn=UP_Y, seg=10)
        elif i % 3 == 1:  # bonhomme
            cylinder(a + 0.25, 0.029, z + 0.28, 0.06, 0.006, c, turn=UP_Y, seg=10)
            box(a + 0.22, 0.029, z + 0.08, 0.06, 0.004, 0.15, c, 0, 9)
            box(a + 0.13, 0.029, z + 0.16, 0.24, 0.004, 0.03, c, 0, 9)
        else:  # fleurs
            for k in range(3):
                box(a + 0.1 + k * 0.14, 0.029, z + 0.05, 0.02, 0.004, 0.14, '#3aa676', 0, 9)
                cylinder(a + 0.11 + k * 0.14, 0.029, z + 0.22, 0.05, 0.006, TEINTES[(i + k * 2) % 7], turn=UP_Y, seg=8)
    etagere(0.75, 1.4)
    for i in range(3):  # affiches de l'alphabet
        box(0.014, 2.5 + i * 0.75, 1.15, 0.02, 0.6, 0.7, TEINTES[(i * 2 + 1) % 7], 0, 9)
        box(0.034, 2.58 + i * 0.75, 1.23, 0.006, 0.44, 0.54, '#fffdf6', 0, 9)
        limb((0.045, 2.68 + i * 0.75, 1.32), (0.045, 2.8 + i * 0.75, 1.68), 0.022, SLATE, seg=5)
        limb((0.045, 2.92 + i * 0.75, 1.32), (0.045, 2.8 + i * 0.75, 1.68), 0.022, SLATE, seg=5)
    box(4.35, 0.75, 0, 1.1, 0.5, 0.5, FRENE, 0.02, 9)  # bureau et globe
    cylinder(4.65, 1, 0.5, 0.08, 0.05, WALNUT, seg=10)
    ball(4.65, 1, 0.72, 0.17, '#4fb4ff')
    ball(4.7, 1.06, 0.76, 0.13, '#3aa676', seg=8)
    for i in range(3):
        box(5.05, 0.85, 0.5 + i * 0.06, 0.3, 0.22, 0.055, TEINTES[i * 2], 0.01, 9)
    for j in range(2):
        for i in range(3):
            a, b = 1.35 + i * 1.45, 1.75 + j * 1.35
            box(a, b, 0.38, 1, 0.5, 0.05, (FRENE, '#f6e3c0')[(i + j) % 2], 0.02, 9)
            for p in (a + 0.05, a + 0.89):
                for q in (b + 0.04, b + 0.4):
                    box(p, q, 0, 0.05, 0.05, 0.38, ACIER, 0, 9)
            box(a + 0.12, b + 0.12, 0.43, 0.3, 0.22, 0.02, TEINTES[(i + j * 3) % 7], 0, 9)
            box(a + 0.55, b + 0.08, 0.43, 0.32, 0.05, 0.24, DARK, 0.01, 9)
            box(a + 0.57, b + 0.13, 0.45, 0.28, 0.005, 0.19, '#9bd0ff', 0, 9)
            tabouret(a + 0.5, b + 0.78, TEINTES[(i * 2 + j) % 7], 0.17)
    plante(5.5, 4.5)


def arbre_en_bac(x, y, k):
    box(x - 0.34, y - 0.34, 0, 0.68, 0.68, 0.42, ('#f6f1e6', NUIT)[k % 2], 0.03, 9)
    box(x - 0.28, y - 0.28, 0.41, 0.56, 0.56, 0.02, '#4a2d1c', 0, 9)
    cylinder(x, y, 0.42, 0.06, 0.7, '#7a5230', 0.045, seg=8)
    for a, b, z, r, c in ((0, 0, 1.5, 0.45, '#3f9e63'), (0.24, 0.12, 1.28, 0.3, '#4bb072'), (-0.22, 0.14, 1.3, 0.3, '#378d57')):
        ball(x + a, y + b, z, r, c, seg=10)


def banquette(x, y, w, d, color):
    box(x + 0.05, y + 0.05, 0, w - 0.1, d - 0.1, 0.2, FRENE, 0, 9)
    box(x, y, 0.2, w, d, 0.16, color, 0.06, 0.7)


def monumental():
    """Atrium du campus monumental. Le jeu pose le logo de l'entreprise sur le médaillon, à droite."""
    w, d = coque('campus-monumental')
    # Fontaine.
    x, y = 7, 2.5
    cylinder(x, y, 0, 1.45, 0.03, '#d8cdb6', seg=40)
    cylinder(x, y, 0.03, 1.2, 0.32, '#f6f1e6', seg=40)
    cylinder(x, y, 0.33, 1.06, 0.035, '#5aa9c9', seg=40)
    cylinder(x, y, 0.36, 0.2, 0.42, '#f6f1e6', 0.14, seg=20)
    cylinder(x, y, 0.72, 0.2, 0.14, '#f6f1e6', 0.58, seg=30)
    cylinder(x, y, 0.85, 0.52, 0.03, '#7cc4de', seg=30)
    cylinder(x, y, 0.87, 0.1, 0.32, '#f6f1e6', 0.07, seg=14)
    ball(x, y, 1.27, 0.15, OR)
    for k in range(10):  # jets
        a = k * math.tau / 10
        c, s = math.cos(a), math.sin(a)
        arc = [(x + c * r, y + s * r, z) for r, z in ((0.5, 0.88), (0.68, 1), (0.82, 0.82), (0.9, 0.37))]
        for p, q in zip(arc, arc[1:]):
            limb(p, q, 0.022, '#cdeaf5', (False, True), 5)
    # Maquette géante du site.
    box(1.5, 1.35, 0, 3, 1.9, 0.42, NUIT, 0.03, 0.8)
    box(1.4, 1.25, 0.42, 3.2, 2.1, 0.06, FRENE, 0.02, 0.8)
    box(1.55, 1.4, 0.48, 2.9, 1.8, 0.02, '#9cc47a', 0, 9)
    box(1.55, 2.55, 0.5, 2.9, 0.22, 0.006, '#6b717a', 0, 9)
    box(1.55, 1.4, 0.5, 0.4, 1.15, 0.006, '#5aa9c9', 0, 9)
    for k in range(4):
        box(2.15, 1.6, 0.5 + k * 0.15, 0.7, 0.55, 0.13, '#ad5b43', 0, 9)
        box(2.13, 1.58, 0.63 + k * 0.15, 0.74, 0.59, 0.02, ('#3aa676', '#e07b39', VIOLET, OR)[k], 0, 9)
    box(3.05, 1.5, 0.5, 1.2, 0.8, 0.28, '#e9ebe9', 0.01, 9)
    for k in range(4):
        box(3.1 + k * 0.29, 1.52, 0.78, 0.2, 0.76, 0.05, '#7fb2e5', 0, 9)
    for k in range(9):
        a = 1.7 + (k * 0.71) % 2.6
        ball(a, 2.95 + 0.12 * (k % 2), 0.58, 0.09, ('#3f9e63', '#4bb072')[k % 2], seg=6)
    for k in range(5):
        box(1.75 + k * 0.5, 2.6, 0.506, 0.17, 0.09, 0.06, TEINTES[k], 0.01, 9)
    # Médaillon du logo.
    cylinder(10.9, 2.5, 0, 1.4, 0.012, OR, seg=48)
    cylinder(10.9, 2.5, 0.012, 1.3, 0.006, '#fdf6e3', seg=48)
    for k, (a, b) in enumerate(((0.6, 0.6), (5.3, 0.6), (8.7, 0.6), (13.4, 0.6), (0.6, 4.4), (10.9, 4.45))):
        arbre_en_bac(a, b, k)
    for a, b in ((1.6, 0.25), (3.3, 0.25), (10, 0.25), (11.6, 0.25)):
        banquette(a, b, 1.4, 0.5, OR if b < 1 else ORANGE)
    for a in (1.8, 3.6, 12):
        banquette(a, 4.25, 1.4, 0.5, ORANGE)
    for k in range(3):  # bannières
        box(0.014, 1.15 + k * 1.05, 1, 0.03, 0.6, 1.1, (OR, NUIT, OR)[k], 0, 9)
        box(0.044, 1.27 + k * 1.05, 1.15, 0.006, 0.36, 0.8, (NUIT, OR, NUIT)[k], 0, 9)


PROJETS = {'fonderie': fonderie, 'datacenter': datacenter, 'labo-ia': labo_ia, 'satellites': satellites, 'fondation': fondation, 'campus-monumental': monumental}


def dalle():
    """Une case du passage, étirée et teintée par le jeu."""
    box(0.012, 0.012, 0, 0.976, 0.976, 0.014, WHITE, 0, 9)


def arbre():
    cylinder(0, 0, 0, 0.12, 0.9, '#7a5230', 0.08, seg=8)
    for a, b, z, r, c in ((0, 0, 1.5, 0.62, '#3f9e63'), (0.32, 0.15, 1.2, 0.42, '#4bb072'), (-0.3, 0.2, 1.25, 0.44, '#378d57'), (0.05, -0.3, 1.3, 0.42, '#3f9e63')):
        ball(a, b, z, r, c, seg=10)


def lampadaire():
    cylinder(0, 0, 0, 0.09, 0.1, SLATE, seg=10)
    cylinder(0, 0, 0.1, 0.035, 2, SLATE, seg=8)
    ball(0, 0, 2.2, 0.16, '#fff3c4', seg=12)


def banc():
    box(0, 0, 0.24, 1.3, 0.42, 0.06, OAK, 0.01, 0.4)
    for a in (0.12, 1.1):
        box(a, 0.05, 0, 0.08, 0.32, 0.24, SLATE, 0, 9)


ANNEXES = {
    'bureau-etudes': bureau_etudes, 'labo-rd': labo_rd, 'centre-design': centre_design, 'musee': musee,
    'boutiques': boutique, 'bureaux': reunion, 'cafeteria': cafeteria, 'siege': siege,
}


# --- Machines : usine et campus. Chaque partie part du coin de sa place dans `sceneModel.ts` -----------

BLEU_MACHINE = '#4f7f9f'


def tapis_roulant():
    """Une case de chaîne : le jeu la répète sur toute la longueur."""
    box(0, 0.08, 0.3, 1, 0.64, 0.08, '#3a3d42', 0, 0.25)
    for y in (0, 0.72):
        box(0, y, 0.27, 1, 0.08, 0.15, BLEU_MACHINE, 0, 0.25)
        box(0.46, y + 0.01, 0, 0.08, 0.06, 0.28, ACIER, 0, 9)
        box(0.42, y - 0.01 if y else 0, 0, 0.16, 0.09, 0.02, ACIER, 0, 9)
    box(0.48, 0.07, 0.1, 0.04, 0.66, 0.04, ACIER, 0, 9)
    for i in range(6):
        box(0.07 + i / 6, 0.09, 0.38, 0.015, 0.62, 0.004, '#5d626b', 0, 9)


def tapis_bout():
    cylinder(0, 0.4, 0.27, 0.075, 0.66, METAL, turn=UP_Y, seg=14)
    for y in (0.03, 0.77):
        cylinder(0, y, 0.25, 0.095, 0.06, BLEU_MACHINE, turn=UP_Y, seg=14)


def robot_socle():
    cylinder(0, 0, 0, 0.14, 0.08, SLATE, seg=18)
    cylinder(0, 0, 0.08, 0.12, 0.24, JAUNE, 0.1, seg=16)
    cylinder(0, 0, 0.32, 0.11, 0.03, SLATE, seg=16)


def robot_bras():
    """Pivote autour de l'axe du socle."""
    shoulder, elbow, wrist = (0, 0, 0.42), (-0.12, 0.04, 1.02), (0.06, 0.52, 1)
    ball(*shoulder, 0.12, JAUNE)
    limb(shoulder, elbow, 0.08, JAUNE)
    ball(*elbow, 0.1, SLATE)
    limb(elbow, wrist, 0.062, JAUNE)
    limb(wrist, (wrist[0], wrist[1], 0.82), 0.04, METAL)
    box(wrist[0] - 0.1, wrist[1] - 0.05, 0.77, 0.2, 0.1, 0.05, SLATE, 0.01, 9)
    for a in (-0.09, 0.065):
        box(wrist[0] + a, wrist[1] - 0.03, 0.68, 0.025, 0.06, 0.1, SLATE, 0, 9)


def carton():
    """Posé autour de son centre."""
    box(-0.19, -0.19, 0, 0.38, 0.38, 0.24, CARTON, 0.012, 9)
    box(-0.03, -0.195, 0.002, 0.06, 0.39, 0.243, '#ecd9b0', 0, 9)


def palettes():
    palette(0.03, 0.05, True)
    palette(0.75, 0.56, False)


def table(w, d, color):
    box(0, 0, TABLE - 0.05, w, d, 0.05, color, 0.012, 0.25)
    for x in (0.02, w - 0.09):
        for y in (0.02, d - 0.09):
            box(x, y, 0, 0.07, 0.07, TABLE - 0.05, ACIER, 0.01, 9)
    box(0.06, 0.06, 0.15, w - 0.12, d - 0.12, 0.03, ACIER, 0, 0.3)


def banc_test():
    table(1.4, 0.9, SLATE)
    box(0.12, 0.1, TABLE, 0.46, 0.3, 0.36, CREAM, 0.03, 9)
    box(0.17, 0.39, TABLE + 0.05, 0.36, 0.015, 0.26, '#9bd0ff', 0, 9)
    box(0.75, 0.15, TABLE, 0.45, 0.4, 0.14, '#5b6270', 0.02, 9)
    for i, color in enumerate(('#c8443a', JAUNE, '#3aa676')):
        box(0.17 + i * 0.13, 0.55, TABLE, 0.08, 0.08, 0.03, color, 0.01, 9)
    limb((0.62, 0.62, TABLE + 0.02), (0.95, 0.5, TABLE + 0.03), 0.015, DARK, seg=5)
    cylinder(0.98, 0.35, TABLE + 0.14, 0.07, 0.03, DARK, seg=12)
    box(0.2, 0.2, 0.18, 0.4, 0.4, 0.2, '#7fb2e5', 0.015, 9)


def voyant():
    cylinder(0.98, 0.35, TABLE + 0.17, 0.05, 0.09, WHITE, 0.045, seg=12)


def emballage():
    table(1.4, 1, OAK)
    ring(1.2, 0.8, TABLE + 0.035, 0.07, 0.03, '#c99a5e', 12, True)
    box(0.2, 0.2, 0.18, 0.6, 0.5, 0.14, CARTON, 0.01, 9)


def quai():
    w, d = 0.9, 2
    box(0, 0, 0, w, d, 0.012, JAUNE, 0, 9)
    box(0.08, 0.08, 0.012, w - 0.16, d - 0.16, 0.004, '#4a4d55', 0, 0.4)
    for y in (-0.12, d):
        box(w - 0.12, y, 0, 0.14, 0.12, 2, SLATE, 0.015, 0.5)
        for k in range(4):
            box(w - 0.125, y - 0.004, 0.1 + k * 0.24, 0.15, 0.128, 0.12, JAUNE, 0, 9)
    box(w - 0.2, -0.14, 1.9, 0.3, d + 0.28, 0.3, METAL, 0.05, 0.4)


def camion():
    """Porteur de 8 m, arrière contre le quai, avant vers +x. Le jeu pose le logo de l'entreprise sur le flanc."""
    w, d = 7.3, 2.3
    box(0, 0.02, 0.75, 5.1, d - 0.04, 2.4, '#f5f1e8', 0.05, 0.8)
    box(0.05, 0.35, 0.55, 5.6, d - 0.7, 0.2, SLATE, 0, 9)
    box(0.1, d - 0.03, 0.95, 4.9, 0.02, 0.14, '#c8443a', 0, 9)
    tracteur(5.3, w - 5.35, d, 0.5, 0.95, 0.95, BLEU)
    for x in (1, 2.05, 6.4):
        for y in (0.17, d - 0.17):
            roue(x, y, 0.46, 0.32)


# --- Éléments achetés (lot 59) : places dans `equipment.ts` ----------------------------------------------

TRAIT, ALERTE = '#f4f6f8', '#e8a51e'


def feux(x, y, z):
    """Colonne lumineuse rouge, jaune, verte."""
    for i, color in enumerate(('#3aa676', JAUNE, '#c8443a')):
        cylinder(x, y, z + i * 0.07, 0.035, 0.065, color, seg=10)


def poste_manuel():
    """Établi de montage, devant la chaîne : lampe, bacs de pièces, carte en cours et tabouret."""
    box(0, 0, 0.5, 1.1, 0.42, 0.05, OAK, 0.012, 0.25)
    for x in (0.02, 1.01):
        for y in (0.02, 0.33):
            box(x, y, 0, 0.07, 0.07, 0.5, ACIER, 0, 9)
    for i, color in enumerate((BLEU_MACHINE, '#c8443a', JAUNE)):
        box(0.05 + i * 0.17, 0.03, 0.55, 0.14, 0.14, 0.09, color, 0.01, 9)
    box(0.42, 0.21, 0.55, 0.3, 0.18, 0.015, '#3aa676', 0, 9)
    for x, y in ((0.47, 0.25), (0.6, 0.3), (0.55, 0.23)):
        box(x, y, 0.565, 0.06, 0.05, 0.025, DARK, 0, 9)
    limb((0.98, 0.1, 0.55), (0.94, 0.1, 0.95), 0.015, ACIER, seg=6)
    limb((0.94, 0.1, 0.95), (0.7, 0.24, 0.98), 0.015, ACIER, seg=6)
    cylinder(0.68, 0.25, 0.9, 0.09, 0.08, JAUNE, 0.04, seg=12)
    limb((0.84, 0.3, 0.57), (0.95, 0.34, 0.57), 0.016, '#c8443a', seg=6)
    cylinder(0.55, 0.56, 0.3, 0.13, 0.05, DARK, seg=14)
    cylinder(0.55, 0.56, 0.03, 0.02, 0.28, METAL, seg=8)
    cylinder(0.55, 0.56, 0, 0.12, 0.03, SLATE, seg=14)


def machine_pose():
    """Pose de composants : le tapis la traverse, ouverte de chaque côté."""
    w, d = 1.25, 1.7
    box(0, 0, 0, w, 0.17, 1.2, TRAIT, 0.03, 0.4)  # flanc arrière
    box(0, 1.03, 0, w, d - 1.03, 0.72, TRAIT, 0.03, 0.4)  # pupitre avant
    box(0, 0, 0.7, w, 1.5, 0.52, TRAIT, 0.05, 0.4)  # capot au-dessus du tapis
    box(0.12, 1.49, 0.8, 0.72, 0.025, 0.32, '#3d5a6c', 0, 9)  # vitre
    box(0.16, 1.505, 0.84, 0.64, 0.02, 0.05, '#9bd0ff', 0, 9)
    box(-0.004, 0.2, 0.7, w + 0.008, 1.31, 0.05, BLEU_MACHINE, 0, 0.4)
    box(0.9, 1.48, 0.84, 0.28, 0.05, 0.24, SLATE, 0.015, 9)
    box(0.93, 1.53, 0.88, 0.22, 0.012, 0.16, '#3ddc84', 0, 9)
    for i in range(6):  # bobines de composants
        cylinder(0.14 + i * 0.19, 1.6, 0.44, 0.1, 0.05, ('#e8eaed', '#7fb2e5')[i % 2], seg=16, turn=UP_X)
        cylinder(0.135 + i * 0.19, 1.6, 0.44, 0.035, 0.065, DARK, seg=10, turn=UP_X)
    box(0.04, 1.42, 0.72, 1.17, 0.26, 0.04, SLATE, 0, 9)
    feux(1.1, 0.25, 1.22)


def cabine_mesure():
    """Contrôle qualité : deux parois vitrées, marbre, instrument de mesure et carte de contrôle."""
    w, d, h = 2.6, 2, 1.6
    box(0, 0, 0, w, d, 0.02, '#e4e8eb', 0, 0.4)
    for x, y in ((0, 0), (w - 0.06, 0), (0, d - 0.06)):
        box(x, y, 0, 0.06, 0.06, h, BLEU_MACHINE, 0, 9)
    for z in (0.02, 0.72, h - 0.06):
        box(0, 0, z, w, 0.06, 0.06, BLEU_MACHINE, 0, 0.6)
        box(0, 0, z, 0.06, d, 0.06, BLEU_MACHINE, 0, 0.6)
    for z, k, color in ((0.08, 0.64, TRAIT), (0.78, 0.76, '#cfeaf6')):
        box(0.06, 0.02, z, w - 0.12, 0.02, k, color, 0, 0.4)
        box(0.02, 0.06, z, 0.02, d - 0.12, k, color, 0, 0.4)
    for x in (0.9, 1.72):
        box(x, 0.01, 0.78, 0.04, 0.04, 0.76, BLEU_MACHINE, 0, 9)
    # Carte de contrôle : limites en rouge, mesures en bleu.
    box(1.02, 0.045, 0.84, 0.64, 0.02, 0.56, IVORY, 0, 9)
    for z, color in ((0.95, '#c8443a'), (1.11, '#9aa1a9'), (1.27, '#c8443a')):
        box(1.06, 0.066, z, 0.56, 0.006, 0.012, color, 0, 9)
    for i, z in enumerate((1.08, 1.16, 1.03, 1.12, 1.2, 1.09)):
        box(1.09 + i * 0.09, 0.066, z, 0.035, 0.012, 0.035, BLEU, 0, 9)
    # Machine à mesurer : marbre, portique et palpeur.
    box(0.35, 0.45, 0.02, 1, 0.75, 0.38, SLATE, 0.02, 0.4)
    box(0.3, 0.4, 0.4, 1.1, 0.85, 0.1, '#5d626b', 0.015, 0.3)
    for y in (0.44, 1.11):
        box(0.72, y, 0.5, 0.12, 0.1, 0.5, TRAIT, 0.015, 9)
    box(0.7, 0.42, 1, 0.16, 0.81, 0.12, TRAIT, 0.02, 0.4)
    box(0.74, 0.74, 0.76, 0.08, 0.1, 0.4, BLEU_MACHINE, 0.01, 9)
    limb((0.78, 0.79, 0.76), (0.78, 0.79, 0.62), 0.012, METAL, seg=6)
    ball(0.78, 0.79, 0.62, 0.022, '#c8443a', seg=8)
    box(0.62, 0.65, 0.5, 0.32, 0.26, 0.1, CREAM, 0.015, 9)  # pièce mesurée
    # Bureau du contrôleur.
    box(1.75, 0.95, 0.5, 0.7, 0.5, 0.05, OAK, 0.01, 0.3)
    for x in (1.77, 2.37):
        box(x, 0.98, 0.02, 0.06, 0.44, 0.48, ACIER, 0, 9)
    box(1.9, 1, 0.55, 0.36, 0.24, 0.28, CREAM, 0.02, 9)
    box(1.94, 1.235, 0.59, 0.28, 0.012, 0.2, '#9be3b4', 0, 9)
    box(2.3, 1.15, 0.55, 0.12, 0.2, 0.02, IVORY, 0, 9)
    tabouret(2.08, 1.7, BLEU, 0.17)


def rayon_bacs():
    """Juste-à-temps : bacs sur trois niveaux inclinés, et tableau d'étiquettes."""
    for i in range(5):
        for y, h in ((0, 1.25), (0.52, 1.05)):
            box(i * 1.06, y, 0, 0.05, 0.05, h, ACIER, 0, 9)
    tones = (BLEU, '#c8443a', JAUNE, '#3aa676')
    for k in range(3):
        z = 0.18 + k * 0.36
        box(0, 0.02, z, 4.29, 0.54, 0.03, METAL, 0, 0.6)
        for i in range(12):
            a = 0.08 + i * 0.35 + (i // 3) * 0.01
            tone = tones[(i // 3 + k) % 4]
            box(a, 0.06, z + 0.03, 0.29, 0.46, 0.17, tone, 0, 9)
            box(a + 0.03, 0.09, z + 0.2, 0.23, 0.4, 0.005, DARK if (i * 5 + k) % 4 else '#dcb680', 0, 9)
            box(a + 0.09, 0.52, z + 0.09, 0.11, 0.006, 0.07, IVORY, 0, 9)
    for x in (4.52, 5.5):
        box(x, 0.24, 0, 0.05, 0.05, 1.3, ACIER, 0, 9)
        box(x - 0.02, 0.06, 0, 0.09, 0.42, 0.03, ACIER, 0, 9)
    box(4.5, 0.28, 0.55, 1.08, 0.03, 0.8, IVORY, 0, 0.4)
    box(4.5, 0.312, 1.23, 1.08, 0.008, 0.12, BLEU, 0, 9)
    for i in range(5):
        for k in range(4):
            if (i * 3 + k) % 5:
                box(4.57 + i * 0.2, 0.312, 0.61 + k * 0.15, 0.14, 0.01, 0.1, (JAUNE, '#3aa676', '#e07b39')[(i + k) % 3], 0, 9)


def petit_train():
    """Tracteur et trois wagons, vers +x."""
    for i in range(3):
        x = 0.02 + i * 1.44
        box(x, 0.04, 0.16, 1.26, 0.5, 0.06, SLATE, 0.012, 9)
        for a in (0.2, 1.04):
            for b in (0.07, 0.51):
                roue(x + a, b, 0.09, 0.06)
        box(x + 1.26, 0.27, 0.17, 0.2, 0.04, 0.03, DARK, 0, 9)
        for a in (0.02, 1.2):
            for b in (0.06, 0.48):
                box(x + a, b, 0.22, 0.04, 0.04, 0.62, ACIER, 0, 9)
        for z in (0.22, 0.54):
            box(x + 0.02, 0.06, z, 1.22, 0.46, 0.02, METAL, 0, 9)
            for k in range(3):
                if z < 0.5 or (i + k) % 3:
                    box(x + 0.09 + k * 0.37, 0.09, z + 0.02, 0.32, 0.4, 0.17, (BLEU, '#c8443a', JAUNE, '#3aa676')[(i + k) % 4], 0.01, 9)
    x = 4.4
    box(x, 0.04, 0.12, 1.12, 0.52, 0.24, ALERTE, 0.05, 9)
    box(x + 0.72, 0.08, 0.34, 0.36, 0.44, 0.24, ALERTE, 0.05, 9)
    box(x + 0.02, 0.06, 0.34, 0.1, 0.48, 0.5, DARK, 0.03, 9)
    box(x + 0.12, 0.12, 0.36, 0.3, 0.36, 0.08, DARK, 0.02, 9)
    limb((x + 0.76, 0.3, 0.56), (x + 0.6, 0.3, 0.74), 0.015, DARK, seg=6)
    ring(x + 0.59, 0.3, 0.75, 0.08, 0.013, DARK, 12, True, 5)
    for y in (0.14, 0.4):
        cylinder(x + 1.075, y + 0.03, 0.42, 0.04, 0.03, IVORY, seg=10, turn=UP_X)
    for a in (0.22, 0.88):
        for b in (0.08, 0.52):
            roue(x + a, b, 0.12, 0.08)


def portique_lecture():
    """Suivi des colis : le carton passe entre les montants, sous les lecteurs."""
    w, d = 0.7, 2
    box(0.05, 0.22, 0, 0.6, d - 0.44, 0.012, '#3a3d42', 0, 0.4)
    for y in (0, d - 0.16):
        box(0.2, y, 0, 0.3, 0.16, 1.4, SLATE, 0.02, 0.5)
        box(0.12, y, 0, 0.46, 0.16, 0.05, JAUNE, 0, 9)
        for z in (0.35, 0.65, 0.95):
            box(0.31, 0.16 if not y else y - 0.02, z, 0.08, 0.02, 0.12, '#c8443a', 0, 9)
    box(0.2, 0, 1.4, 0.3, d, 0.16, SLATE, 0.02, 0.5)
    box(0.27, 0.3, 1.36, 0.16, d - 0.6, 0.04, '#c8443a', 0, 0.5)
    box(0.5, 0.45, 1.44, 0.012, 1.1, 0.05, '#4fb4ff', 0, 9)
    # Écran : colis et trajet.
    box(0.44, 0.62, 1.52, 0.05, 0.76, 0.4, DARK, 0.012, 9)
    box(0.49, 0.66, 1.56, 0.012, 0.68, 0.32, '#cfeaf6', 0, 9)
    for i, (y, z) in enumerate(((0.72, 1.62), (0.9, 1.74), (1.08, 1.66), (1.24, 1.78))):
        box(0.5, y, z, 0.01, 0.06, 0.06, ('#3aa676', '#3aa676', JAUNE, '#9aa1a9')[i], 0, 9)
    box(w - 0.1, 0.04, 0, 0.1, 0.1, 0.02, JAUNE, 0, 9)


def cellule():
    """Tests automatisés : table sous le bras, console à droite, barrière jaune ; ouverte vers le joueur."""
    w, d = 2.4, 1.8
    box(0, 0, 0, w, d, 0.012, '#565b66', 0, 0.4)
    box(0.06, 0.06, 0.012, w - 0.12, d - 0.12, 0.004, '#c9ccd2', 0, 0.4)
    for x in (0, 0.78, 1.57, w - 0.05):
        box(x, 0, 0, 0.05, 0.05, 1.5, JAUNE, 0, 9)
    for i in range(3):  # panneaux du fond
        a = 0.05 + i * 0.785
        box(a, 0.015, 0.1, 0.735, 0.02, 1.36, '#dfe4e7', 0, 0.4)
        box(a + 0.08, 0.034, 0.75, 0.57, 0.01, 0.55, '#9ccbe0', 0, 9)
    box(0, 0, 1.46, w, 0.05, 0.05, JAUNE, 0, 0.6)
    for y in (0.6, 1.2, d - 0.05):
        box(0, y, 0, 0.05, 0.05, 0.75, JAUNE, 0, 9)
    for z in (0.35, 0.7):
        box(0, 0.05, z, 0.05, d - 0.05, 0.05, JAUNE, 0, 0.6)
    # Table de test sous la pince.
    box(0.72, 0.72, 0.42, 0.96, 0.5, 0.05, SLATE, 0.012, 0.3)
    for x in (0.76, 1.57):
        for y in (0.76, 1.11):
            box(x, y, 0.012, 0.07, 0.07, 0.41, ACIER, 0, 9)
    box(1.03, 0.8, 0.47, 0.34, 0.3, 0.08, CREAM, 0.012, 9)
    for i in range(4):
        box(1.08 + i * 0.065, 0.98, 0.55, 0.045, 0.05, 0.012, DARK, 0, 9)
    for x, color in ((0.76, '#3aa676'), (1.44, '#c8443a')):  # bons, à revoir
        box(x, 0.8, 0.47, 0.2, 0.32, 0.1, color, 0.01, 9)
    # Console et résultats.
    box(1.95, 0.3, 0.012, 0.34, 0.5, 0.72, TRAIT, 0.02, 9)
    box(2, 0.34, 0.73, 0.06, 0.42, 0.36, DARK, 0.012, 9)
    box(2.06, 0.37, 0.76, 0.012, 0.36, 0.3, '#9be3b4', 0, 9)
    for i, k in enumerate((0.1, 0.2, 0.15, 0.24)):
        box(2.07, 0.41 + i * 0.08, 0.78, 0.01, 0.045, k, '#1f7a4d', 0, 9)
    feux(2.14, 0.42, 0.73 + 0.36)


def robot_mobile():
    """Robot de transport, vers +x, autour de son centre : 0,73 × 0,53 case."""
    box(-0.365, -0.265, 0.04, 0.73, 0.53, 0.2, TRAIT, 0.05, 9)
    box(-0.37, -0.2, 0.11, 0.74, 0.4, 0.03, '#4fb4ff', 0, 9)
    box(-0.3, -0.27, 0.11, 0.6, 0.54, 0.03, '#4fb4ff', 0, 9)
    box(-0.33, -0.235, 0.24, 0.66, 0.47, 0.02, SLATE, 0, 9)
    for a in (-0.2, 0.2):
        for b in (-0.21, 0.21):
            roue(a, b, 0.07, 0.05)
    box(0.355, -0.1, 0.16, 0.012, 0.2, 0.04, DARK, 0, 9)
    box(-0.27, -0.19, 0.26, 0.32, 0.38, 0.3, CARTON, 0.012, 9)
    box(0.08, -0.17, 0.26, 0.2, 0.34, 0.2, '#7fb2e5', 0.012, 9)


def borne():
    """Borne de recharge d'un robot mobile."""
    box(0, 0, 0, 0.8, 0.5, 0.012, JAUNE, 0, 9)
    box(0.04, 0.04, 0.012, 0.72, 0.42, 0.004, '#4a4d55', 0, 9)
    box(0.2, 0.28, 0.012, 0.4, 0.2, 0.62, TRAIT, 0.03, 9)
    box(0.24, 0.27, 0.12, 0.32, 0.02, 0.1, DARK, 0, 9)
    box(0.24, 0.476, 0.42, 0.32, 0.012, 0.12, '#3ddc84', 0, 9)
    box(0.36, 0.478, 0.16, 0.08, 0.012, 0.18, '#4fb4ff', 0, 9)
    box(0.24, 0.31, 0.632, 0.32, 0.14, 0.012, '#4fb4ff', 0, 9)


def tracteur(x, w, d, z, bas, haut, color):
    """Cabine de camion : caisse, vitres, toit, phares et pare-chocs."""
    box(x, 0.06, z, w, d - 0.12, bas, color, 0.09, 0.6)
    cabine(x + 0.03, 0.09, z + bas, w - 0.1, d - 0.18, haut, '#bfe3f2', 0.06, 0.05, 0.05, 0.03)
    box(x + 0.06, 0.13, z + bas + haut - 0.05, w - 0.24, d - 0.26, 0.14, color, 0.05, 9)
    for y in (0.2, d - 0.55):
        box(x + w - 0.01, y, z + 0.2, 0.05, 0.35, 0.18, '#fff3c4', 0.015, 9)
    box(x + w - 0.04, 0.1, z - 0.12, 0.09, d - 0.2, 0.2, METAL, 0.02, 9)


# --- Transports : route, port et aéroport, à l'échelle (lot 58). Chacun part du coin de sa place ---------

def semi():
    """Semi-remorque de 16,50 m, avant vers +x."""
    w, d = 15, 2.3
    box(0, 0, 0.95, 12.2, d, 2.6, '#2f6fb3', 0.05, 99)  # sans découpe : un sommet sous une nervure serait noir
    box(0.1, 0.3, 0.72, 12, d - 0.6, 0.2, SLATE, 0, 9)
    for i in range(20):
        box(0.4 + i * 0.6, d - 0.015, 1.1, 0.06, 0.03, 2.3, '#2a639f', 0, 9)
    box(0.05, d - 0.01, 2.9, 12.1, 0.03, 0.16, '#f5f1e8', 0, 9)
    box(9.8, 0.35, 0.5, 4.7, d - 0.7, 0.25, SLATE, 0, 9)
    tracteur(12.6, 2.35, d, 0.5, 1.1, 1.2, '#e9e4d8')
    box(12.75, 0.2, 2.86, 1.5, d - 0.4, 0.45, '#e9e4d8', 0.08, 9)  # déflecteur
    for x in (1.2, 2.35, 3.5, 10.6, 13.9):
        for y in (0.18, d - 0.18):
            roue(x, y, 0.46, 0.34)


def conteneur(long=5.5, wide=2.2, turned=False):
    """Conteneur de 20 pieds, blanc : le jeu lui donne sa couleur."""
    w, d = (wide, long) if turned else (long, wide)
    box(0, 0, 0, w, d, 2.36, WHITE, 0.02, 99)
    for i in range(13):
        if turned:
            box(w - 0.01, 0.25 + i * 0.4, 0.15, 0.03, 0.12, 2.06, WHITE, 0, 9)
        else:
            box(0.25 + i * 0.4, d - 0.01, 0.15, 0.12, 0.03, 2.06, WHITE, 0, 9)
    for i in range(4):  # barres des portes
        if turned:
            box(0.25 + i * 0.5, d - 0.01, 0.12, 0.05, 0.03, 2.1, '#d5d9de', 0, 9)
        else:
            box(w - 0.01, 0.25 + i * 0.5, 0.12, 0.03, 0.05, 2.1, '#d5d9de', 0, 9)


def peniche():
    """Péniche au gabarit Freycinet, 38,50 × 5,05 m, le long de y ; l'eau est 0,3 case sous le quai."""
    w, d = 4.6, 35
    box(0, 2.2, -0.34, w, d - 4.4, 0.98, '#2b3d52', 0.06, 2)
    for y in (2.3, d - 2.3):
        cylinder(w / 2, y, -0.34, 2.3, 0.98, '#2b3d52', seg=28)
        cylinder(w / 2, y, 0.64, 2.2, 0.04, '#b8ab93', seg=28)
    box(0.25, 2.6, 0.6, w - 0.5, d - 5.2, 0.12, '#b8ab93', 0, 2)  # pont
    box(0.5, 3.2, 0.7, w - 1, 23.2, 0.22, '#c8443a', 0.02, 2)  # cale
    for i in range(24):
        box(0.55, 3.45 + i * 0.97, 0.91, w - 1.1, 0.05, 0.01, '#a4372f', 0, 9)
    box(0.7, d - 6.9, 0.7, w - 1.4, 3.9, 1.4, '#f5f1e8', 0.06, 0.8)  # timonerie
    box(0.55, d - 7.05, 2.08, w - 1.1, 4.2, 0.12, NUIT, 0.03, 9)
    for i in range(4):
        box(w - 0.71, d - 6.6 + i * 0.9, 1.2, 0.03, 0.6, 0.6, '#bfe3f2', 0, 9)
    for i in range(3):
        box(1 + i * 0.95, d - 3.01, 1.2, 0.7, 0.03, 0.6, '#bfe3f2', 0, 9)
    limb((w / 2, 1.2, 0.68), (w / 2, 1.2, 2.3), 0.05, '#ffffff', seg=8)
    for x in (0.7, w - 0.7):
        cylinder(x, 1.9, 0.68, 0.12, 0.25, SLATE, seg=10)


def portique():
    """Portique de quai, bras au-dessus de l'eau (vers -x)."""
    jaune = '#e8a51e'
    for y in (0.2, 4.8):
        for x, top in ((0.2, 0.9), (4.8, 4.1)):
            limb((x, y, 0.2), (top, y, 7.5), 0.17, jaune, (False, False), 8)
            box(x - 0.2, y - 0.2, 0, 0.4, 0.4, 0.3, SLATE, 0.02, 9)
        limb((0.55, y, 3.6), (4.45, y, 3.6), 0.1, jaune, (False, False), 6)
    box(-8.5, 2, 7.45, 15, 0.25, 0.55, jaune, 0.03, 1.5)
    box(-8.5, 2.75, 7.45, 15, 0.25, 0.55, jaune, 0.03, 1.5)
    for i in range(11):
        box(-8.3 + i * 1.45, 2.2, 7.5, 0.1, 0.6, 0.1, jaune, 0, 9)
    for x in (0.65, 3.85):
        box(x, 0.05, 7.35, 0.5, 4.9, 0.4, jaune, 0.03, 1.5)
    box(-5.2, 1.85, 6.8, 1.7, 1.3, 0.65, SLATE, 0.04, 9)
    box(-3.5, 2.05, 6.75, 0.9, 0.9, 0.75, '#bfe3f2', 0.04, 9)
    for y in (2, 3):
        limb((-4.9, y, 6.8), (-4.9, y, 4.2), 0.025, DARK, (False, False), 5)
        limb((-3.8, y, 6.8), (-3.8, y, 4.2), 0.025, DARK, (False, False), 5)
    box(-5.45, 1.8, 4.05, 2.2, 1.4, 0.16, '#c8443a', 0.02, 9)


def fuseau(y, sections, color, plus=0.0, de=0, a=360, seg=28):
    """Coque ronde le long de x, d'après des coupes (x, hauteur du centre, rayon) ; `de` et `a` n'en gardent qu'une bande."""
    bm = bmesh.new()
    plein = a - de >= 360
    n = seg if plein else max(2, round(seg * (a - de) / 360))
    angles = [math.radians(de + (a - de) * k / n) for k in range(n if plein else n + 1)]
    rangs = [[bm.verts.new((x, -(y + (r + plus) * math.cos(t)), z + (r + plus) * math.sin(t))) for t in angles] for x, z, r in sections]
    for u, v in zip(rangs, rangs[1:]):
        for k in range(n):
            j = (k + 1) % len(angles)
            bm.faces.new([u[k], v[k], v[j], u[j]])
    if plein:
        bm.faces.new(rangs[0])
        bm.faces.new(rangs[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, color, True)


def avion():
    """Avion-cargo à hélices de 27,17 × 27,05 m (ATR 72-600F), nez vers +x."""
    c, z, blanc, gris, rouge = 12.35, 1.95, '#f7f4ec', '#dfe4e9', '#c8443a'

    def tube(x0, x1, r0, r1, color, seg=28, y=c, h=z):
        cylinder((x0 + x1) / 2, y, h - (x1 - x0) / 2, r0, x1 - x0, color, r1, seg, UP_X)
    nez = [(21.2, z, 1.3), (22, z - 0.02, 1.27), (22.7, z - 0.07, 1.15), (23.4, z - 0.16, 0.95), (24.1, z - 0.28, 0.66), (24.6, z - 0.36, 0.34), (24.8, z - 0.4, 0.08)]
    fuseau(c, [(0.3, z + 1.05, 0.12), (0.7, z + 0.98, 0.34), (2, z + 0.72, 0.68), (3.6, z + 0.38, 1.02), (5.2, z + 0.1, 1.24), (6.6, z, 1.3), (11, z, 1.3), (16, z, 1.3), *nez], blanc)
    fuseau(c, [(22.35, z - 0.045, 1.21), (22.7, z - 0.07, 1.15), (23.15, z - 0.125, 1.02)], '#2b3d52', 0.02, 18, 162)  # poste de pilotage
    for de in (-24, 196):  # bande
        fuseau(c, [(3.6, z + 0.38, 1.02), (5.2, z + 0.1, 1.24), (6.6, z, 1.3), (14, z, 1.3), (21.2, z, 1.3), (22, z - 0.02, 1.27), (22.7, z - 0.07, 1.15), (23.4, z - 0.16, 0.95)], rouge, 0.015, de, de + 8)
    for y in (c - 1.31, c + 1.27):  # hublots
        for i in range(3):
            box(17.8 + i * 0.8, y, z + 0.12, 0.3, 0.04, 0.4, '#7fb2d8', 0, 9)
    box(8, c + 1.28, z - 0.2, 2.6, 0.05, 1.05, gris, 0.01, 9)  # porte cargo
    # Aile haute, dièdre nul, moteurs et hélices à six pales.
    box(11.1, 0, z + 1.3, 2.2, 24.7, 0.26, gris, 0.1, 99)
    box(10.8, c - 4.6, z + 1.27, 2.8, 9.2, 0.31, gris, 0.12, 99)
    box(10.6, c - 1.25, z + 0.95, 3.4, 2.5, 0.68, blanc, 0.2, 99)
    for y in (c - 4.1, c + 4.1):
        tube(10.4, 14.6, 0.3, 0.52, blanc, 18, y, z + 1.0)
        tube(14.6, 15.1, 0.5, 0.3, rouge, 18, y, z + 1.0)
        ball(15.15, y, z + 1.0, 0.24, SLATE, seg=10)
        for t in range(6):
            a = t * math.pi / 3 + 0.3
            limb((15.15, y, z + 1.0), (15.15, y + 1.78 * math.cos(a), z + 1.0 + 1.78 * math.sin(a)), 0.08, DARK, (False, False), 6)
    # Dérive et empennage en T.
    bm = bmesh.new()
    fin = [(0.35, 6.55), (1.95, 6.55), (5.2, z + 1.1), (0.75, z + 1.1)]
    faces = [bm.faces.new([bm.verts.new((x, -(c + s), h)) for x, h in fin]) for s in (-0.1, 0.1)]
    for i in range(4):
        a, b = faces[0].verts[i], faces[0].verts[(i + 1) % 4]
        bm.faces.new([a, b, faces[1].verts[(i + 1) % 4], faces[1].verts[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, rouge, False)
    box(0, c - 3.3, 6.5, 1.9, 6.6, 0.2, gris, 0.08, 2)
    box(0.1, c - 0.16, 6.42, 2.2, 0.32, 0.56, rouge, 0.12, 9)
    # Train : une roue double à l'avant, deux sur les côtés.
    for x, y in ((20.6, c), (12.2, c - 1.85), (12.2, c + 1.85)):
        for k in (-0.17, 0.17):
            roue(x, y + k, 0.38, 0.22)
        limb((x, y, 0.4), (x, y if y == c else c + (0.8 if y > c else -0.8), 1.1), 0.09, METAL, (False, False), 8)
    for y in (c - 1.5, c + 0.7):
        box(10.6, y, 0.72, 3.4, 0.8, 0.7, blanc, 0.25, 9)


def mat():
    """Mât d'éclairage de l'aire de stationnement."""
    cylinder(0.2, 0.2, 0, 0.2, 0.4, SLATE, seg=10)
    cylinder(0.2, 0.2, 0.4, 0.08, 6.7, METAL, 0.05, seg=8)
    box(-0.35, 0.1, 7, 1.1, 0.2, 0.12, SLATE, 0.01, 9)
    for x in (-0.32, 0.06, 0.44):
        box(x, 0.08, 7.08, 0.28, 0.3, 0.22, '#fff3c4', 0.02, 9)


def postes():
    return [
        asset('plateau', plateau, None), asset('pieds', pieds), asset('caisson', caisson),
        asset('dessin', dessin, TOP), asset('labo', labo, TOP), asset('soudure', soudure, TOP),
        asset('dalle-scope', scope, None, 0),
        asset('ecran-vert', ecran_vert, TOP), asset('ecran-couleur', ecran_couleur, TOP), asset('ecran-plat', ecran_plat, TOP),
        asset('dalle-vert', dalle_vert, None, 0), asset('dalle-couleur', dalle_couleur, None, 0), asset('dalle-plat', dalle_plat, None, 0),
        asset('tel-cadran', tel_cadran, TOP), asset('tel-touches', tel_touches, TOP), asset('tel-smartphone', tel_smartphone, TOP),
        asset('dossier', dossier, TOP),
        asset('assise', assise), asset('buste', buste, None), asset('bras', bras, None), asset('mains', mains, None, 0.3), asset('tete', tete, None, 0.4),
        asset('coiffure-0', coiffure_courte, None), asset('coiffure-1', coiffure_longue, None), asset('coiffure-2', coiffure_chignon, None),
        asset('etabli', etabli), asset('outils', outils, TOP), asset('voiture-caisse', voiture_caisse), asset('voiture-details', voiture_details), asset('fourgonnette', fourgonnette),
        asset('jambes', lambda: jambes(WHITE, 8, 0)), asset('jambe', jambe), asset('bras-long', bras_long, None), asset('main', main, None, 0.3),
    ]


FICHIERS = {
    'postes': postes,
    'atelier': lambda: [asset('piece', atelier, None)],
    'garage': lambda: [asset('piece', garage, None)],
    'usine': lambda: [asset('piece', usine, None), asset('production', production, None, pas=0.8)],
    'campus': lambda: [asset('piece', campus, None), asset('production', production_campus, None, pas=0.8), asset('etabli', lambda: etabli(2.4))],
    'annexes': lambda: [
        *(asset(nom, build, None, pas=0.45) for nom, build in ANNEXES.items()),
        *(asset(nom, build, None, pas=0.7) for nom, build in PROJETS.items()),
        *(asset(f'{nom}-murs', partial(en_travaux, nom), None, pas=1.2) for nom in PROJETS),
        asset('chantier', chantier), asset('pause', pause),
        asset('etage', etage, None, pas=0.8), asset('facade', facade), asset('facade-bas', lambda: facade(True)),
        *(asset(f.__name__, f) for f in (dalle, arbre, lampadaire, banc)),
        asset('plante', lambda: plante(0, 0, 1.3)),
    ],
    'machines': lambda: [
        asset('tapis', tapis_roulant), asset('tapis-bout', tapis_bout, None), asset('robot-socle', robot_socle), asset('robot-bras', robot_bras, None),
        asset('carton', carton), asset('palettes', palettes), asset('banc-test', banc_test), asset('voyant', voyant, None, 0),
        asset('emballage', emballage), asset('quai', quai), asset('camion', camion),
        asset('rayonnage', lambda: rayonnages(0, 3.4, 0), pas=0.8), asset('poste-manuel', poste_manuel), asset('machine-pose', machine_pose), asset('cabine', cabine_mesure),
        asset('rayon-bacs', rayon_bacs), asset('petit-train', petit_train), asset('portique-lecture', portique_lecture), asset('cellule', cellule),
        asset('robot-mobile', robot_mobile), asset('borne', borne),
    ],
    'transports': lambda: [
        asset('semi', semi), asset('conteneur', conteneur), asset('conteneur-long', lambda: conteneur(turned=True)),
        asset('peniche', peniche, -0.34), asset('portique', portique), asset('avion', avion), asset('mat', mat),
    ],
}
OUT.mkdir(parents=True, exist_ok=True)
for nom in sys.argv[1:] or FICHIERS:  # tout, ou seulement les fichiers nommés
    random.seed(4)
    write(OUT / f'{nom}.glb', FICHIERS[nom]())
sys.stdout.flush()
