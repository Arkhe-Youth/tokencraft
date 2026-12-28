"""Bake the first island village, mechanisms and characters in Blender.

Run from the repository root:
  blender --background --factory-startup --python tools/gen-island1-glb.py
"""
import base64
import json
import math
import random
import re
import struct
import time
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

T0 = time.perf_counter()
TAU = math.tau
GOLDEN_ANGLE = math.pi * (3.0 - math.sqrt(5.0))
POSITION_SCALE = 1024

STANDARD_BATCHES = (
    "stone",
    "timber",
    "roof",
    "metal",
    "foliage",
    "crystal",
    "ember",
    "cloth", "glint", "lens", "cape",
)
SOLID_BATCHES = set(STANDARD_BATCHES) - {"ember", "crystal", "lens", "glint"}
pivots = {}

# Base sRGB palette for 24-ray BVH AO + curvature wear + moss/rain-streak vertex baking.
PAINT = {
    # Stone masonry & cobbles
    "cobble_light": 0xCFC5B4,
    "cobble_warm": 0xC2B39C,
    "cobble_cool": 0xA9A89E,
    "cobble_dark": 0x8D887E,
    "stone_trim": 0xDDD3C0,
    "stone_moss": 0x8E9D77,
    "mortar_deep": 0x5E574F,
    # Fachwerk timber & stucco
    "stucco_cream": 0xF5E7CE,
    "stucco_warm": 0xECD7B6,
    "stucco_blush": 0xF0DFC8,
    "oak_beam": 0x593622,
    "oak_dark": 0x3F2416,
    "walnut": 0x4B2D1D,
    "cedar_plank": 0x8E5636,
    "pine_warm": 0xB88358,
    "shutter_teal": 0x4B7F75,
    "shutter_sage": 0x5C8868,
    "rope_hemp": 0xC8A97E,
    # Tint-ready neutral light roof tiles for cottages (multiplies cleanly with world.js def.roof tint!)
    "roof_tint_light": 0xEFE8DD,
    "roof_tint_mid": 0xDFD6C8,
    "roof_tint_shade": 0xCCC1B1,
    "roof_tint_warm": 0xE9DFCF,
    # Pre-tinted terracotta & slate tiles for standalone watermill
    "mill_tile_red": 0xB65F43,
    "mill_tile_ochre": 0xC9764F,
    "mill_slate": 0x51787A,
    # Forged iron & gleaming brass
    "iron_forged": 0x3E3A44,
    "iron_dark": 0x28242C,
    "brass_warm": 0xE6AE58,
    "brass_bright": 0xF6C978,
    "copper_aged": 0xC57248,
    "patina": 0x538F84,
    # Foliage, moss & geranium blossoms
    "leaf_deep": 0x437A3E,
    "leaf_fresh": 0x629E4E,
    "moss_olive": 0x6D8C49,
    "geranium_red": 0xE24B45,
    "geranium_coral": 0xF27961,
    "blossom_gold": 0xFFD25A,
    "blossom_cream": 0xFFF3D6,
    # Interior warm study books, lamps & glowing windows
    "ember_lamp": 0xFFE6A3,
    "ember_warm": 0xFFB856,
    "ember_amber": 0xFF8E36,
    "book_crimson": 0xA83B36,
    "book_cobalt": 0x3B6384,
    "book_emerald": 0x437452,
    "book_ochre": 0xD49B45,
    # Cloth awnings & flour sacks
    "cloth_cream": 0xF4E6CC,
    "cloth_berry": 0xC65346,
    "cloth_teal": 0x4E8680,
    "sack_linen": 0xD7C19E,
    # Crystal accent
    "crystal_sky": 0x8CE6DF,
    "pearl": 0xFFFEFA, "silver": 0xFFF9E6, "glass": 0xBEF4F7, "blush": 0xFF7055,
    "skin": 0xF5AE83, "rose": 0xBE644C, "ivory": 0xFFF0D5, "hair": 0xD9CEB6,
    "pine": 0x255F52, "fir": 0x498360, "apple": 0x88AE4E, "ink": 0x282137,
    "navy": 0x25435D, "sea": 0x326C7C, "wine": 0x923E39, "ochre": 0xDA943A,
}


def srgb_to_linear(channel):
    t = channel / 255.0
    return t / 12.92 if t <= 0.04045 else ((t + 0.055) / 1.055) ** 2.4


LINEAR_PALETTE = {
    name: tuple(srgb_to_linear((hex_val >> shift) & 255) for shift in (16, 8, 0))
    for name, hex_val in PAINT.items()
}

HEMI_RAYS = []
for _i in range(24):
    _u = (_i + 0.5) / 24.0
    _sin_t = math.sqrt(_u)
    _cos_t = math.sqrt(max(0.0, 1.0 - _u))
    _phi = _i * GOLDEN_ANGLE
    HEMI_RAYS.append((_sin_t * math.cos(_phi), _sin_t * math.sin(_phi), _cos_t))


COLLECTION = None
parts = []
part_counter = 0


def reset_scene():
    global COLLECTION, parts, part_counter
    bpy.ops.wm.read_factory_settings(use_empty=True)
    COLLECTION = bpy.context.collection
    parts = []
    pivots.clear()
    part_counter = 0


def register_mesh(verts, faces, paint, batch, smooth=False, shade=1.0, edge_flags=None, matrix=None):
    global part_counter
    assert batch in STANDARD_BATCHES, f"Unknown batch {batch}"
    assert paint in LINEAR_PALETTE, f"Unknown paint {paint}"
    part_counter += 1
    name = f"{batch}_{paint}_{part_counter:04d}"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    if matrix is not None:
        obj.matrix_world = matrix
    COLLECTION.objects.link(obj)
    parts.append((obj, paint, batch, shade, edge_flags))
    return obj


def xform_matrix(location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), order="XYZ"):
    rot = Euler(rotation, order).to_matrix().to_4x4()
    rot.translation = Vector(location)
    return rot


def orient_convex_faces(verts, faces):
    center_all = sum((Vector(v) for v in verts), Vector((0.0, 0.0, 0.0))) / max(1, len(verts))
    fixed = []
    for f in faces:
        v0, v1, v2 = Vector(verts[f[0]]), Vector(verts[f[1]]), Vector(verts[f[2]])
        f_center = sum((Vector(verts[idx]) for idx in f), Vector((0.0, 0.0, 0.0))) / len(f)
        if (v1 - v0).cross(v2 - v0).dot(f_center - center_all) < 0.0:
            fixed.append(tuple(reversed(f)))
        else:
            fixed.append(f)
    return fixed


def chamfer_box(center, size, paint, batch, bevel=0.024, rotation=(0.0, 0.0, 0.0), order="XYZ", shade=1.0, matrix=None):
    """24-vertex, 44-triangle 3D chamfered solid box with crisp beveled edges."""
    sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    b = min(bevel, sx * 0.42, sy * 0.42, sz * 0.42)
    ix, iy, iz = sx - b, sy - b, sz - b
    verts = []
    edge_flags = []
    signs = [
        (-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
        (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1),
    ]
    for dx, dy, dz in signs:
        verts.append((dx * sx, dy * iy, dz * iz))
        verts.append((dx * ix, dy * sy, dz * iz))
        verts.append((dx * ix, dy * iy, dz * sz))
        edge_flags.extend((0.86, 0.86, 0.86))

    def c(octant, axis):
        return octant * 3 + axis

    faces = orient_convex_faces(verts, [
        (c(0, 0), c(4, 0), c(7, 0), c(3, 0)),
        (c(1, 0), c(2, 0), c(6, 0), c(5, 0)),
        (c(0, 1), c(1, 1), c(5, 1), c(4, 1)),
        (c(3, 1), c(7, 1), c(6, 1), c(2, 1)),
        (c(0, 2), c(3, 2), c(2, 2), c(1, 2)),
        (c(4, 2), c(5, 2), c(6, 2), c(7, 2)),
        (c(0, 1), c(4, 1), c(4, 0), c(0, 0)),
        (c(1, 0), c(5, 0), c(5, 1), c(1, 1)),
        (c(3, 0), c(7, 0), c(7, 1), c(3, 1)),
        (c(2, 1), c(6, 1), c(6, 0), c(2, 0)),
        (c(0, 2), c(1, 2), c(1, 1), c(0, 1)),
        (c(3, 1), c(2, 1), c(2, 2), c(3, 2)),
        (c(4, 1), c(5, 1), c(5, 2), c(4, 2)),
        (c(7, 2), c(6, 2), c(6, 1), c(7, 1)),
        (c(0, 0), c(3, 0), c(3, 2), c(0, 2)),
        (c(1, 2), c(2, 2), c(2, 0), c(1, 0)),
        (c(4, 2), c(7, 2), c(7, 0), c(4, 0)),
        (c(5, 0), c(6, 0), c(6, 2), c(5, 2)),
        (c(0, 0), c(0, 2), c(0, 1)),
        (c(1, 0), c(1, 1), c(1, 2)),
        (c(2, 0), c(2, 2), c(2, 1)),
        (c(3, 0), c(3, 1), c(3, 2)),
        (c(4, 0), c(4, 1), c(4, 2)),
        (c(5, 0), c(5, 2), c(5, 1)),
        (c(6, 0), c(6, 1), c(6, 2)),
        (c(7, 0), c(7, 2), c(7, 1)),
    ])
    mat = matrix if matrix is not None else xform_matrix(center, rotation, order)
    return register_mesh(verts, faces, paint, batch, smooth=True, shade=shade, edge_flags=edge_flags, matrix=mat)


def simple_box(center, size, paint, batch, rotation=(0.0, 0.0, 0.0), order="XYZ", shade=1.0, matrix=None):
    """8-vertex, 12-triangle box for compact trim, book spines, and mullions."""
    sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    verts = [
        (-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
        (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz),
    ]
    faces = orient_convex_faces(verts, [
        (0, 4, 7, 3), (1, 2, 6, 5),
        (0, 1, 5, 4), (3, 7, 6, 2),
        (0, 3, 2, 1), (4, 5, 6, 7),
    ])
    mat = matrix if matrix is not None else xform_matrix(center, rotation, order)
    return register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=[0.52] * 8, matrix=mat)


def cobble_stone(center, radii, paint, batch="stone", rotation=(0.0, 0.0, 0.0), shade=1.0, rng=None):
    """10-vertex, 16-triangle faceted river cobble block with organic pillowed bevels."""
    rx, ry, rz = radii
    verts = []
    edge_flags = []
    for y_fac, r_fac, ef in ((-0.48, 0.92, 0.48), (0.48, 0.88, 0.90)):
        for i in range(4):
            a = (i + 0.5) * math.pi * 0.5
            jx = rng.uniform(-0.06, 0.06) if rng else 0.0
            jz = rng.uniform(-0.06, 0.06) if rng else 0.0
            verts.append((rx * r_fac * (math.cos(a) * 1.26 + jx), ry * y_fac, rz * r_fac * (math.sin(a) * 1.26 + jz)))
            edge_flags.append(ef)
    verts.append((0.0, -ry, 0.0))
    verts.append((0.0, ry, 0.0))
    edge_flags.extend((0.35, 0.92))
    faces = []
    for i in range(4):
        j = (i + 1) % 4
        faces.append((i, j, 4 + j, 4 + i))
        faces.append((8, j, i))
        faces.append((9, 4 + i, 4 + j))
    faces = orient_convex_faces(verts, faces)
    return register_mesh(verts, faces, paint, batch, smooth=True, shade=shade, edge_flags=edge_flags, matrix=xform_matrix(center, rotation))


def roof_shingle(matrix, width, length, thick, paint, shade=1.0):
    """The roof deck closes the concealed back of each tile."""
    hw, hl, ht = width * 0.5, length * 0.5, thick * 0.5
    bev = min(0.026, width * 0.16)
    verts = [
        (-hw, -ht, -hl), (hw, -ht, -hl), (hw, ht * 0.65, -hl), (-hw, ht * 0.65, -hl),
        (-hw, -ht, hl - bev), (hw, -ht, hl - bev), (hw - bev * 0.5, ht, hl - bev), (-hw + bev * 0.5, ht, hl - bev),
        (-hw + bev * 0.8, 0.0, hl), (hw - bev * 0.8, 0.0, hl),
    ]
    edge_flags = [0.22, 0.22, 0.38, 0.38, 0.45, 0.45, 0.90, 0.90, 1.0, 1.0]
    faces = orient_convex_faces(verts, [
        (3, 7, 6, 2),
        (7, 8, 9, 6),
        (4, 5, 9, 8),
        (0, 4, 7, 3),
        (4, 8, 7),
        (1, 2, 6, 5),
        (5, 6, 9),
    ])
    return register_mesh(verts, faces, paint, "roof", smooth=False, shade=shade, edge_flags=edge_flags, matrix=matrix)


def gable_prism(center, width, height, depth, paint, batch, rotation=(0.0, 0.0, 0.0), shade=1.0):
    """Triangular gable prism (ridge along Z axis, base at -height/2, apex at +height/2)."""
    hw, hh, hd = width * 0.5, height * 0.5, depth * 0.5
    verts = [
        (-hw, -hh, -hd), (hw, -hh, -hd), (0.0, hh, -hd),
        (-hw, -hh, hd), (hw, -hh, hd), (0.0, hh, hd),
    ]
    faces = orient_convex_faces(verts, [
        (0, 2, 1), (3, 4, 5),
        (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5),
    ])
    return register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=[0.5] * 6, matrix=xform_matrix(center, rotation))


def lathe_part(profile, paint, batch, matrix=None, steps=16, smooth=True, shade=1.0, cap=True):
    """Revolve [(y, rx, rz, edge_wear), ...] around local Y axis."""
    verts = []
    edge_flags = []
    steps = min(steps, 12)
    for item in profile:
        y, rx, rz = item[0], item[1], item[2]
        ef = item[3] if len(item) > 3 else 0.45
        for i in range(steps):
            a = TAU * i / steps
            verts.append((rx * math.cos(a), y, rz * math.sin(a)))
            edge_flags.append(ef)
    faces = []
    for r in range(len(profile) - 1):
        r0 = r * steps
        r1 = (r + 1) * steps
        for i in range(steps):
            j = (i + 1) % steps
            faces.append((r0 + i, r1 + i, r1 + j, r0 + j))
    if cap and len(profile) >= 2:
        bot_c = len(verts)
        verts.append((0.0, profile[0][0], 0.0))
        edge_flags.append(0.35)
        top_c = len(verts)
        verts.append((0.0, profile[-1][0], 0.0))
        edge_flags.append(0.75)
        last = (len(profile) - 1) * steps
        for i in range(steps):
            j = (i + 1) % steps
            faces.append((bot_c, i, j))
            faces.append((top_c, last + j, last + i))
    return register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags, matrix=matrix)


def pipe_sweep(points, radius, paint, batch, sides=8, closed=False, smooth=True, shade=1.0, cap=True):
    """Parallel-transport swept tube along 3D polyline."""
    sides = min(sides, 8)
    pts = [Vector(p) for p in points]
    n_pts = len(pts)
    tangents = []
    for i in range(n_pts):
        if closed:
            d = pts[(i + 1) % n_pts] - pts[(i - 1) % n_pts]
        elif i == 0:
            d = pts[1] - pts[0]
        elif i == n_pts - 1:
            d = pts[-1] - pts[-2]
        else:
            d = pts[i + 1] - pts[i - 1]
        tangents.append(d.normalized() if d.length > 1e-6 else Vector((0, 1, 0)))

    t0 = tangents[0]
    ref = Vector((0, 1, 0)) if abs(t0.y) < 0.9 else Vector((1, 0, 0))
    normal = ref.cross(t0).normalized()
    verts = []
    edge_flags = []
    for i, (pt, tan) in enumerate(zip(pts, tangents)):
        if i > 0:
            prev_t = tangents[i - 1]
            axis = prev_t.cross(tan)
            if axis.length > 1e-6:
                angle = math.acos(max(-1.0, min(1.0, prev_t.dot(tan))))
                normal = Quaternion(axis.normalized(), angle) @ normal
            normal = (normal - tan * normal.dot(tan)).normalized()
        binorm = tan.cross(normal).normalized()
        r = radius[i] if isinstance(radius, (list, tuple)) else radius
        for j in range(sides):
            a = TAU * j / sides
            verts.append(pt + (normal * math.cos(a) + binorm * math.sin(a)) * r)
            edge_flags.append(0.45)

    faces = []
    limit = n_pts if closed else n_pts - 1
    for i in range(limit):
        a0 = i * sides
        b0 = ((i + 1) % n_pts) * sides
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((a0 + j, a0 + k, b0 + k, b0 + j))
    if not closed and cap:
        faces.append(tuple(range(sides - 1, -1, -1)))
        last = (n_pts - 1) * sides
        faces.append(tuple(last + j for j in range(sides)))
    return register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags)


def foliage_puff(center, radius, paint, batch="foliage", shade=1.0, seed=0):
    """Organic 8-vertex, 12-triangle rounded blossom/foliage cluster."""
    raw_v = [
        (0.0, 1.0, 0.0), (0.0, -1.0, 0.0),
        (1.0, 0.15, 0.0), (-1.0, 0.15, 0.0),
        (0.0, 0.15, 1.0), (0.0, 0.15, -1.0),
        (0.68, -0.35, 0.68), (-0.68, -0.35, -0.68),
    ]
    rx, ry, rz = radius if isinstance(radius, (tuple, list)) else (radius, radius * 0.88, radius)
    verts = []
    for idx, (vx, vy, vz) in enumerate(raw_v):
        wobble = 1.0 + 0.12 * math.sin(seed * 3.7 + idx * 2.1)
        verts.append((vx * rx * wobble, vy * ry * wobble, vz * rz * wobble))
    faces = orient_convex_faces(verts, [
        (0, 4, 2), (0, 2, 5), (0, 5, 3), (0, 3, 4),
        (4, 6, 2), (2, 6, 5), (5, 7, 3), (3, 7, 4),
        (1, 2, 6), (1, 6, 4), (1, 4, 7), (1, 7, 5),
    ])
    return register_mesh(verts, faces, paint, batch, smooth=True, shade=shade, edge_flags=[0.55] * 8, matrix=xform_matrix(center))


def bevel_beam_box(size, paint, batch, bevel=0.016, shade=1.0, matrix=None):
    """Reserve full chamfers for load-bearing beams."""
    if min(size)<.10:
        return simple_box((0,0,0), size, paint, batch, shade=shade, matrix=matrix)
    sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    b = min(bevel, sx * 0.40, sz * 0.40)
    ring_xz = [
        (-sx, -sz + b), (-sx + b, -sz),
        (sx - b, -sz), (sx, -sz + b),
        (sx, sz - b), (sx - b, sz),
        (-sx + b, sz), (-sx, sz - b),
    ]
    verts = []
    for y_val in (-sy, sy):
        for rx, rz in ring_xz:
            verts.append((rx, y_val, rz))
    faces = []
    for i in range(8):
        j = (i + 1) % 8
        faces.append((i, j, 8 + j, 8 + i))
    for i in range(1, 7):
        faces.append((0, i + 1, i))
        faces.append((8, 8 + i, 8 + i + 1))
    faces = orient_convex_faces(verts, faces)
    return register_mesh(verts, faces, paint, batch, smooth=True, shade=shade, edge_flags=[0.86] * 16, matrix=matrix)


def beam_between(p0, p1, width, thick, paint="oak_beam", batch="timber", bevel=0.016, shade=1.0):
    """Place a chamfered timber beam connecting 3D endpoints p0 and p1."""
    v0, v1 = Vector(p0), Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-4:
        return None
    mid = (v0 + v1) * 0.5
    y_ax = diff.normalized()
    ref = Vector((0, 0, 1)) if abs(y_ax.z) < 0.92 else Vector((1, 0, 0))
    x_ax = ref.cross(y_ax).normalized()
    z_ax = x_ax.cross(y_ax).normalized()
    mat = Matrix((
        (x_ax.x, y_ax.x, z_ax.x, mid.x),
        (x_ax.y, y_ax.y, z_ax.y, mid.y),
        (x_ax.z, y_ax.z, z_ax.z, mid.z),
        (0.0, 0.0, 0.0, 1.0),
    ))
    return bevel_beam_box((width, length, thick), paint, batch, bevel=bevel, shade=shade, matrix=mat)


# ==============================================================================
# SHARED STORYBOOK ARCHITECTURAL ASSEMBLIES
# ==============================================================================
def build_cobble_plinth(rng, radius=2.48, height=0.82):
    """Circular river-cobble foundation terrace (~2.48m outer radius) + step flight."""
    # Stepped stone core drum
    lathe_part([
        (0.0, radius + 0.14, radius + 0.14, 0.35),
        (height * 0.48, radius + 0.06, radius + 0.06, 0.65),
        (height * 0.94, radius - 0.04, radius - 0.04, 0.92),
        (height, radius - 0.12, radius - 0.12, 0.80),
    ], "mortar_deep", "stone", matrix=xform_matrix((0, 0, 0)), steps=14, smooth=False, shade=0.82)

    # Top stone terrace paving cap & oak sill ring
    lathe_part([
        (height - 0.04, radius - 0.05, radius - 0.05, 0.5),
        (height + 0.05, radius - 0.02, radius - 0.02, 0.95),
        (height + 0.08, radius - 0.10, radius - 0.10, 0.85),
    ], "stone_trim", "stone", matrix=xform_matrix((0, 0, 0)), steps=14, smooth=False, shade=0.98)

    # 34 Individually sculpted 3D river cobbles ringing the plinth in 2 staggered courses
    cobble_paints = ("cobble_light", "cobble_warm", "cobble_cool", "cobble_dark", "stone_moss")
    for row, (cy, count, r_off) in enumerate(((0.24, 17, 0.07), (0.58, 17, 0.01))):
        for i in range(count):
            ang = TAU * (i + (row * 0.5)) / count
            # Leave front stair opening around +Z (angle near pi/2 in x=cos, z=sin)
            px = (radius + r_off) * math.sin(ang)
            pz = (radius + r_off) * math.cos(ang)
            if abs(px) < 0.72 and pz > radius * 0.75:
                continue
            p_name = cobble_paints[(i + row * 3) % len(cobble_paints)]
            cobble_stone(
                (px, cy + rng.uniform(-0.02, 0.02), pz),
                (0.34 + rng.uniform(-0.03, 0.04), 0.18 + rng.uniform(-0.02, 0.02), 0.22),
                p_name, "stone",
                rotation=(rng.uniform(-0.05, 0.05), ang, rng.uniform(-0.05, 0.05)),
                shade=rng.uniform(0.86, 1.08),
                rng=rng,
            )

    # Front porch stone staircase leading from y=0 up to y=height at +Z
    for step_i in range(3):
        sy = 0.14 + step_i * 0.24
        sz = radius + 0.34 - step_i * 0.28
        sw = 1.32 - step_i * 0.10
        bevel_beam_box((sw, 0.24, 0.38), "stone_trim" if step_i == 2 else "cobble_light", "stone", bevel=0.026, matrix=xform_matrix((0.0, sy, sz)))
    for side in (-1, 1):
        bevel_beam_box((0.18, 0.68, 0.78), "cobble_warm", "stone", bevel=0.024, matrix=xform_matrix((side * 0.72, 0.42, radius + 0.14)))

# Small reliefs use four visible facets. Their back is seated in the parent surface.
def boss(p, w, h=None, paint="brass_bright", rot=(0, 0, 0), batch="metal", depth=None):
    h = h or w
    vs = [(-w, 0, 0), (0, -h, 0), (w, 0, 0), (0, h, 0), (0, 0, depth or min(w, h)*.65)]
    return register_mesh(vs, [(i, (i+1)%4, 4) for i in range(4)], paint, batch,
                         matrix=xform_matrix(p, rot, "YXZ"))


def trim(p, size, paint="oak_dark", batch="timber", rot=(0, 0, 0)):
    return simple_box(p, size, paint, batch, rotation=rot, order="YXZ")


def spindle(p, profile, paint, batch="metal", steps=8, rot=(0, 0, 0), smooth=False):
    return lathe_part([(y, r, r if not dz else dz[0], .65) for y, r, *dz in profile],
                      paint, batch, xform_matrix(p, rot, "YXZ"), steps, smooth=smooth)


def rod(a, b, radius, paint="oak_beam", batch="timber", end=None, sides=5):
    return pipe_sweep([a, b], [radius, end or radius], paint, batch, sides=sides, cap=False)


def ring(p, radius, wire, paint="brass_warm", count=12, front=False, batch="metal", sides=4):
    pts = []
    for i in range(count):
        a = TAU*i/count
        u, v = radius*math.sin(a), radius*math.cos(a)
        pts.append((p[0]+u, p[1]+(v if front else 0), p[2]+(0 if front else v)))
    return pipe_sweep(pts, wire, paint, batch, closed=True, sides=sides)


def panel(points, paint="cloth_cream", batch="cloth"):
    return register_mesh(points, [tuple(range(len(points)))], paint, batch)


def joint(first, key, pivot):
    for obj, *_ in parts[first:]:
        obj["joint"] = key
    pivots[key] = pivot


def finish_cottage(idx):
    # Each roof has its own gable plane, valley and gutter stop.
    x, y, z, half, drop = [(0, 5.04, 1.49, 1.66, 1.52), (-.38, 4.88, 1.25, 1.46, 1.38),
                           (.24, 5.0, 1.50, 1.06, 1.28)][idx]
    enamel = ("shutter_teal", "book_crimson", "mill_slate")[idx]
    for s in (-1, 1):
        # Scalloped bargeboards and hand-cut diamond nail heads.
        ang = s*math.atan2(drop, half)
        trim((x+s*half*.5, y-drop*.5-.045, z), (math.hypot(half,drop)+.06,.12,.075),
             "oak_dark", rot=(0,0,-ang))
        for i in range(9):
            t=(i+.6)/9.3
            px,py=x+s*half*t, y-t*drop
            boss((px, py-.135, z+.035), .072, .115, "cedar_plank", (0,0,-ang), "timber")
            boss((px, py-.053, z+.041), .028, .038)
        # A copper gutter with straps, a dog-leg into the wall and a kicked-out shoe.
        end = -1.44 if idx != 2 else -.05
        if idx == 1 and s > 0:
            stop = -.53
        else:
            stop = z-.02
        gx=x+s*half
        gy=y-drop-.06
        rod((gx,gy,end),(gx,gy,stop),.072,"copper_aged","metal",sides=8)
        for i in range(5):
            gz=end+(stop-end)*(i+.45)/5
            trim((gx,gy-.035,gz),(.17,.048,.045),"iron_forged","metal")
            boss((gx+s*.085,gy-.033,gz),.021,rot=(0,s*math.pi/2,0))
        # Front downspout on the projecting wing, rear on the other eaves.
        dz = (1.42 if idx == 2 else -1.37)
        dx = x+s*(half-.16)
        if idx == 1 and s>0:
            dx=.68
        pipe_sweep([(gx,gy,dz),(gx,gy-.18,dz),(dx,gy-.32,dz),(dx,1.18,dz),
                    (dx,1.05,dz+(.2 if idx==2 else -.2))],.054,"copper_aged","metal",sides=8)
        for h in (1.25,1.95,2.68,gy-.35):
            spindle((dx,h,dz),[(-.036,.069),(.036,.069)],"patina")
            trim((dx,h,dz+(-.10 if idx==2 else .10)),(.07,.045,.18),"iron_forged","metal")
        for k in range(3):
            boss((x+s*(.054+k*.053),y-.19-.078*k,z+.061),.042,.074,enamel,(0,0,s*.57),"timber")
    trim((x,y-.14,z+.044),(.082,.43,.08),"cedar_plank")
    boss((x,y-.32,z+.086),.088,.125)
    # Finial, compass arrow, split tail and pierced sun.
    vp=(x,y,.06 if idx != 2 else .58)
    spindle(vp,[(0,.095),(.11,.065),(.18,.026),(.79,.024)],"copper_aged")
    for h in (.18,.38,.60,.76):
        spindle((x,y+h,vp[2]),[(-.028,.043),(0,.075),(.025,.045)],"brass_bright")
    trim((x,y+.53,vp[2]),(1.06,.029,.032),"brass_warm","metal")
    for s in (-1,1):
        panel([(x+.35,y+.53,vp[2]),(x+.35,y+.53+s*.145,vp[2]),(x+.65,y+.53,vp[2])],"brass_bright")
        for i in range(3):
            trim((x-.26-.102*i,y+.060*s+.53,vp[2]),(.055,.19,.038),"patina","metal",(0,0,s*.66))
    ring((x,y+.79,vp[2]),.105,.022,count=8,front=True)
    # Recessed bench by the front steps, with pegged back and seat.
    bx,bz=1.15,1.69
    for i in range(3):
        trim((bx,1.218,bz-.128+i*.128),(.91,.053,.113),"pine_warm")
    for i in range(2):
        trim((bx,1.38+.13*i,bz-.17),(.94,.105,.055),"cedar_plank")
    for s in (-1,1):
        xx=bx+s*.35
        for zz in (bz-.145,bz+.145):
            trim((xx,1.045,zz),(.082,.37,.075))
            boss((xx,1.245,zz),.024,rot=(-math.pi/2,0,0))
        trim((xx,1.38,bz-.195),(.065,.46,.062))
        trim((xx,1.16,bz),(.078,.075,.46))
        for i in range(2):
            boss((xx,1.38+.13*i,bz-.14),.023)
    # Firewood crib, cut end grain and retaining timbers on the rear terrace.
    for i in range(2):
        trim((-.28+i*.66,.96,-1.78),(.13,.12,.66))
        trim((-.86+i*1.79,1.26,-1.78),(.082,.76,.095))
    for j in range(3):
        for i in range(7-j):
            xx,yy=(i-(6-j)/2)*.238,1.13+j*.198
            zz=-2.02-.034*((i+j+idx)%3)
            rod((xx,yy,-1.51),(xx,yy,zz),.123,"walnut","timber",.115,6)
            boss((xx,yy,zz),.116,.116,"pine_warm",(0,math.pi,0),"timber",.025)
    # Hooded village letterbox, slit, postal flag, raised envelope and brass feet.
    mx,mz=.67,2.18
    trim((mx,1.19,mz),(.115,.79,.11))
    for h in (.94,1.38):
        trim((mx,h,mz),(.18,.055,.16),"brass_warm","metal")
    trim((mx,1.59,mz),(.42,.39,.33),enamel)
    for s in (-1,1):
        trim((mx+s*.114,1.815,mz),(.28,.05,.41),"copper_aged","metal",(0,0,-s*.46))
        trim((mx+s*.187,1.59,mz+.17),(.028,.37,.031),"brass_warm","metal")
        trim((mx+s*.059,1.535,mz+.18),(.145,.017,.015),"cloth_cream","timber",(0,0,s*.5))
        for h in (1.44,1.73):
            boss((mx+s*.186,h,mz+.19),.018)
    trim((mx,1.69,mz+.17),(.295,.048,.022),"iron_dark","metal")
    trim((mx+.236,1.785,mz),(.032,.35,.044),"brass_warm","metal")
    trim((mx+.307,1.91,mz),(.15,.115,.034),"cloth_berry","cloth")
    # Curled sign bracket, hanging links, signboard and radiating brass star.
    tx,tz=-1.01,1.695
    trim((tx,2.53,1.37),(.066,.08,.85),"iron_forged","metal")
    pipe_sweep([(tx,2.22,1.01),(tx,2.28,1.29),(tx,2.48,1.56),(tx,2.48,1.69),
                (tx,2.40,1.70),(tx,2.39,1.62)],.028,"iron_forged","metal",sides=5)
    trim((tx,2.52,tz),(.65,.054,.065),"iron_forged","metal")
    for s in (-1,1):
        ring((tx+s*.205,2.39,tz),.093,.017,"brass_warm",8,True)
        trim((tx+s*.293,2.52,tz),(.048,.11,.11),"brass_bright","metal")
        trim((tx,2.147+s*.159,tz),(.64,.034,.085),"copper_aged","metal")
    trim((tx,2.147,tz),(.595,.295,.072),enamel)
    for i in range(8):
        a=TAU*i/8
        boss((tx+.083*math.sin(a),2.147+.083*math.cos(a),tz+.038),.026,.063,rot=(0,0,-a))
    # Pennant staff and collar follow the animated cloth anchor.
    spindle((1.22,3.55,.82),[(0,.062),(.16,.045),(1.25,.029)],"oak_beam","timber")
    for h in (4.18,4.73,4.83):
        spindle((1.22,h,.82),[(-.035,.059),(.035,.049)],"brass_bright")


def build_recessed_study_window(center, yaw, width=0.68, height=0.78, shutters=True, flowerbox=True, shutter_paint="shutter_teal", rng=None):
    """Cut-out timber window frame with warm recessed bookshelf & lamp interior, shutters, and geranium flowerbox."""
    rot_m = xform_matrix(center, (0.0, yaw, 0.0))

    def place_box(lx, ly, lz, sx, sy, sz, paint, batch, chamfer=False, ry=0.0, rz=0.0, shade=1.0):
        m = rot_m @ xform_matrix((lx, ly, lz), (0.0, ry, rz))
        if chamfer:
            return bevel_beam_box((sx, sy, sz), paint, batch, bevel=0.015, shade=shade, matrix=m)
        return simple_box((0, 0, 0), (sx, sy, sz), paint, batch, shade=shade, matrix=m)

    # 1. Warm backlit interior study alcove + miniature bookshelf + brass table lamp
    place_box(0.0, 0.0, -0.08, width * 0.88, height * 0.88, 0.14, "ember_warm", "ember", shade=1.02)
    place_box(0.0, -height * 0.12, -0.01, width * 0.78, 0.045, 0.09, "oak_dark", "timber")
    book_paints = ("book_crimson", "book_cobalt", "book_emerald", "book_ochre")
    n_books = 4
    start_x = -width * 0.28
    for bi in range(n_books):
        bx = start_x + bi * 0.105
        bh = 0.16 + (bi % 3) * 0.035
        place_box(bx, -height * 0.12 + bh * 0.5 + 0.02, 0.005, 0.075, bh, 0.07, book_paints[bi % 4], "timber")
    # Miniature glowing reading lamp on window desk
    place_box(width * 0.22, -height * 0.26, 0.015, 0.09, 0.12, 0.08, "brass_bright", "metal")
    place_box(width * 0.22, -height * 0.14, 0.02, 0.15, 0.13, 0.12, "ember_lamp", "ember", shade=1.12)

    # 2. Outer chamfered oak window casing + cross mullions
    ft = 0.075
    fd = 0.13
    place_box(0.0, height * 0.5 + ft * 0.35, 0.04, width + ft * 2.2, ft * 1.15, fd * 1.15, "oak_beam", "timber", chamfer=True)
    place_box(0.0, -height * 0.5 - ft * 0.35, 0.05, width + ft * 2.4, ft * 1.1, fd * 1.35, "oak_beam", "timber", chamfer=True)
    for side in (-1, 1):
        place_box(side * (width * 0.5 + ft * 0.4), 0.0, 0.04, ft, height, fd, "oak_beam", "timber", chamfer=True)
    place_box(0.0, 0.0, 0.045, 0.042, height * 0.92, 0.055, "oak_dark", "timber")
    place_box(0.0, height * 0.06, 0.045, width * 0.92, 0.042, 0.055, "oak_dark", "timber")

    # Diamond glazing. Each lead strip has a ridge, two sloping faces and seated edges.
    for sign in (-1,1):
        for k in range(-2,3):
            lo, hi = max(-.48,k*.32-.48), min(.48,k*.32+.48)
            pts = []
            for u in (lo, hi):
                for v,d in ((-.010,.084),(0,.097),(.010,.084)):
                    pts.append((u*width+v, sign*(u-k*.32)*height, d))
            faces = [(0,3,4,1),(1,4,5,2)]
            if sign > 0:
                faces = [f[::-1] for f in faces]
            register_mesh(pts,faces,"iron_forged","metal",matrix=rot_m)

    # 3. Louvered timber shutters swung open on both sides
    if shutters:
        sw = width * 0.44
        for side in (-1, 1):
            sx = side * (width * 0.5 + ft + sw * 0.48)
            s_yaw = -side * 0.28
            for slat in range(5):
                place_box(sx, (slat-2)*height*.152, .106, sw*.91, .035, .038, shutter_paint, "timber", ry=s_yaw, shade=.87+.05*(slat%3))
            place_box(sx, 0.0, 0.07, sw, height * 0.94, 0.048, shutter_paint, "timber", chamfer=True, ry=s_yaw)
            place_box(sx, height * 0.22, 0.095, sw * 0.78, 0.045, 0.03, "iron_forged", "metal", ry=s_yaw)
            place_box(sx, -height * 0.22, 0.095, sw * 0.78, 0.045, 0.03, "iron_forged", "metal", ry=s_yaw)

    # 4. Under-sill timber flowerbox with wrought-iron brackets & blooming geraniums
    if flowerbox:
        box_y = -height * 0.5 - 0.17
        place_box(0.0, box_y, 0.16, width + 0.18, 0.20, 0.24, "cedar_plank", "timber", chamfer=True)
        for side in (-1, 1):
            place_box(side * (width * 0.36), box_y - 0.08, 0.11, 0.048, 0.16, 0.18, "iron_forged", "metal")
        blossom_cols = ("geranium_red", "geranium_coral", "blossom_cream", "blossom_gold")
        for fi in range(5):
            fx = (fi - 2) * (width * 0.22)
            leaf_p = rot_m @ Vector((fx, box_y + 0.12, 0.19 + (fi % 2) * 0.03))
            foliage_puff(leaf_p, (0.11, 0.09, 0.10), "leaf_fresh" if fi % 2 == 0 else "leaf_deep", "foliage", seed=fi + 1)
            if fi % 2 == 0 or fi == 1:
                fl_p = rot_m @ Vector((fx + 0.02, box_y + 0.20, 0.21))
                c_name = blossom_cols[(fi + (rng.randint(0, 3) if rng else 0)) % len(blossom_cols)]
                foliage_puff(fl_p, (0.078, 0.072, 0.078), c_name, "foliage", shade=1.06, seed=fi + 9)


def build_arched_oak_door(center, yaw=0.0, width=0.92, height=1.52):
    """Arched oak plank front door with stone voussoir surround, iron strap hinges, and brass ring knocker."""
    rot_m = xform_matrix(center, (0.0, yaw, 0.0))

    # Stone arch surround (9 wedge voussoirs + jamb blocks)
    arch_r = width * 0.52
    spring_y = height * 0.56
    for side in (-1, 1):
        for jy in (0.20, 0.54):
            m = rot_m @ xform_matrix((side * (arch_r + 0.08), jy, 0.04))
            bevel_beam_box((0.18, 0.32, 0.20), "stone_trim" if jy > 0.3 else "cobble_warm", "stone", bevel=0.022, matrix=m)
    for iv in range(7):
        ang = math.pi * (0.06 + 0.88 * iv / 6.0)
        vx = (arch_r + 0.07) * math.cos(ang)
        vy = spring_y + (arch_r + 0.07) * math.sin(ang)
        m = rot_m @ xform_matrix((vx, vy, 0.05), (0.0, 0.0, ang - math.pi * 0.5))
        is_key = iv == 3
        bevel_beam_box((0.17 if is_key else 0.14, 0.21 if is_key else 0.17, 0.22), "stone_trim" if is_key else "cobble_light", "stone", bevel=0.02, matrix=m)

    # Vertical oak door planks trimmed to the arch curve
    n_planks = 5
    pw = width / n_planks
    for pi in range(n_planks):
        lx = (pi - (n_planks - 1) * 0.5) * pw
        arch_h = spring_y + math.sqrt(max(0.02, arch_r * arch_r - lx * lx)) * 0.92
        m = rot_m @ xform_matrix((lx, arch_h * 0.5, 0.01))
        bevel_beam_box((pw * 0.94, arch_h, 0.09), "cedar_plank" if pi % 2 == 0 else "oak_beam", "timber", bevel=0.014, matrix=m)

    # Wrought-iron strap hinges
    for hy in (0.34, 0.86):
        m = rot_m @ xform_matrix((-width * 0.22, hy, 0.065))
        simple_box((0, 0, 0), (width * 0.52, 0.055, 0.03), "iron_forged", "metal", matrix=m)

    # Gleaming brass backplate & hanging ring knocker
    knocker_c = rot_m @ Vector((width * 0.18, 0.74, 0.075))
    knocker_m = rot_m @ xform_matrix((width * 0.18, 0.74, 0.075), (math.pi * 0.5, 0.0, 0.0))
    lathe_part([
        (0.0, 0.065, 0.065, 0.7),
        (0.022, 0.055, 0.055, 1.0),
        (0.035, 0.025, 0.025, 0.9),
    ], "brass_bright", "metal", matrix=knocker_m, steps=10)
    ring_pts = []
    for ri in range(10):
        a = TAU * ri / 10
        ring_pts.append(rot_m @ Vector((width * 0.18 + 0.062 * math.cos(a), 0.68 + 0.062 * math.sin(a), 0.098)))
    pipe_sweep(ring_pts, 0.015, "brass_bright", "metal", sides=6, closed=True)
    return knocker_c


def build_hanging_lantern(hook_pos, arm_root=None):
    """Wrought-iron scrollwork bracket + hexagonal warm glowing brass-and-iron storm lantern."""
    hp = Vector(hook_pos)
    if arm_root is not None:
        ar = Vector(arm_root)
        mid = (ar + hp) * 0.5 + Vector((0.0, 0.10, 0.0))
        pipe_sweep([ar, mid, hp], 0.024, "iron_forged", "metal", sides=6)
        pipe_sweep([ar - Vector((0.0, 0.24, 0.0)), ar.lerp(hp, 0.66)], 0.018, "brass_warm", "metal", sides=5)

    pipe_sweep([hp, hp - Vector((0.0, 0.14, 0.0))], 0.014, "iron_dark", "metal", sides=5)
    l_mat = xform_matrix(hp - Vector((0.0, 0.28, 0.0)))
    # Forged iron hood & base cup
    lathe_part([
        (0.05, 0.14, 0.14, 1.0),
        (0.13, 0.06, 0.06, 0.85),
        (0.16, 0.02, 0.02, 0.9),
    ], "iron_forged", "metal", matrix=l_mat, steps=6, smooth=False)
    lathe_part([
        (-0.14, 0.04, 0.04, 0.8),
        (-0.10, 0.11, 0.11, 1.0),
        (-0.07, 0.10, 0.10, 0.7),
    ], "brass_warm", "metal", matrix=l_mat, steps=6, smooth=False)
    # Warm glowing lantern core
    lathe_part([
        (-0.08, 0.088, 0.088, 0.5),
        (0.05, 0.104, 0.104, 0.5),
    ], "ember_lamp", "ember", matrix=l_mat, steps=6, smooth=False, shade=1.12)


def build_stone_chimney(base_pos, top_y=5.62, rng=None):
    """Tapered stone-masonry cottage chimney with staggered corner quoins & terracotta flue pot."""
    bx, by, bz = base_pos
    h = top_y - by
    chamfer_box((bx, by + h * 0.5, bz), (0.48, h, 0.48), "mortar_deep", "stone", bevel=0.025, shade=0.82)
    paints = ("cobble_light", "cobble_warm", "cobble_cool", "stone_trim")
    n_courses = 7
    for c_idx in range(n_courses):
        cy = by + 0.16 + c_idx * ((h - 0.30) / max(1, n_courses - 1))
        taper = 1.0 - 0.10 * (c_idx / n_courses)
        for side_i in range(2):
            ang = (c_idx + side_i) * math.pi * 0.5
            ox = math.cos(ang) * 0.15 * taper
            oz = math.sin(ang) * 0.15 * taper
            bevel_beam_box(
                (0.28 * taper, 0.17, 0.28 * taper),
                paints[(c_idx + side_i) % 4],
                "stone",
                bevel=0.022,
                shade=rng.uniform(0.88, 1.06) if rng else 1.0,
                matrix=xform_matrix((bx + ox, cy, bz + oz)),
            )
    # Molded stone cornice & flue pot
    chamfer_box((bx, top_y + 0.04, bz), (0.62, 0.12, 0.62), "stone_trim", "stone", bevel=0.024)
    chamfer_box((bx, top_y + 0.13, bz), (0.52, 0.07, 0.52), "cobble_dark", "stone", bevel=0.016)
    lathe_part([
        (0.15, 0.15, 0.15, 0.5),
        (0.34, 0.13, 0.13, 0.9),
        (0.39, 0.16, 0.16, 1.0),
        (0.41, 0.11, 0.11, 0.6),
    ], "copper_aged", "metal", matrix=xform_matrix((bx, top_y, bz)), steps=10)


def tile_gable_slope(ridge_start, ridge_end, eave_drop_y, eave_out_x, rows, cols, tile_paints, rng, sag_curve=0.0, yaw=0.0, origin=(0, 0, 0)):
    """Populate overlapping staggered 3D roof shingles on one side of a pitched or swooping roof."""
    rot_all = xform_matrix(origin, (0.0, yaw, 0.0))
    z0, z1 = ridge_start, ridge_end
    span_z = z1 - z0
    sign_x = 1.0 if eave_out_x >= 0 else -1.0
    abs_x = abs(eave_out_x)
    slope_angle = math.atan2(abs(eave_drop_y), abs_x)
    shingle_len = math.hypot(eave_drop_y, abs_x) / rows * 1.24
    shingle_w = (span_z / cols) * 0.96

    # Dark timber roof deck liner underneath shingles so no daylight leaks through tile gaps
    mid_v = Vector((eave_out_x * 0.5, -eave_drop_y * 0.5 - 0.045, (z0 + z1) * 0.5))
    deck_m = rot_all @ xform_matrix(mid_v, (0.0, 0.0, -sign_x * slope_angle))
    simple_box((0, 0, 0), (math.hypot(eave_drop_y, abs_x) * 0.98, 0.06, span_z * 0.98), "oak_dark", "timber", matrix=deck_m, shade=0.72)

    count = 0
    for r in range(rows):
        v = (r + 0.5) / rows
        # Optional storybook swooping eave curve (concave sag in middle, kick at eave)
        sag = sag_curve * math.sin(math.pi * v)
        lx = sign_x * (v * abs_x)
        ly = -v * eave_drop_y - sag
        local_pitch = slope_angle + sag_curve * math.pi / max(0.5, abs_x) * math.cos(math.pi * v) * 0.32
        stagger = (r % 2) * 0.5
        n_c = cols - (1 if r % 2 == 1 else 0)
        for c in range(n_c):
            lz = z0 + (c + 0.5 + stagger) * (span_z / cols)
            jitter_pitch = rng.uniform(-0.045, 0.045)
            jitter_yaw = rng.uniform(-0.04, 0.04)
            # roof_shingle local +Z is drip edge, local +Y is outward normal
            # Rotate so +Z points down the slope (toward sign_x * X, -Y)
            tile_rot = Euler((local_pitch + jitter_pitch, sign_x * math.pi * 0.5 + jitter_yaw, 0.0), "YXZ").to_matrix().to_4x4()
            tile_rot.translation = Vector((lx, ly, lz))
            mat = rot_all @ tile_rot
            p_name = tile_paints[(r * 3 + c + rng.randint(0, 2)) % len(tile_paints)]
            roof_shingle(mat, shingle_w, shingle_len, 0.055, p_name, shade=rng.uniform(0.92, 1.07))
            count += 1
    return count


def build_ridge_crest(z0, z1, y_ridge, tile_paint="roof_tint_light", finial_brass=True, yaw=0.0, origin=(0, 0, 0)):
    """Overlapping half-round ridge tiles + brass weather finial spikes."""
    rot_all = xform_matrix(origin, (0.0, yaw, 0.0))
    span = abs(z1 - z0)
    n_caps = max(3, int(round(span / 0.38)))
    for i in range(n_caps):
        cz = z0 + (i + 0.5) * ((z1 - z0) / n_caps)
        m = rot_all @ xform_matrix((0.0, y_ridge + 0.04, cz))
        bevel_beam_box((0.26, 0.14, (span / n_caps) * 1.06), tile_paint, "roof", bevel=0.032, matrix=m)
    if finial_brass:
        for fz in (z0 + 0.06, z1 - 0.06):
            fm = rot_all @ xform_matrix((0.0, y_ridge + 0.08, fz))
            lathe_part([
                (0.0, 0.09, 0.09, 0.7),
                (0.10, 0.05, 0.05, 1.0),
                (0.20, 0.075, 0.075, 1.0),
                (0.36, 0.015, 0.015, 0.95),
            ], "brass_bright", "metal", matrix=fm, steps=8)


# ==============================================================================
# PROTOTYPE 1: COTTAGE A - GABLED DORMER BOOKSHOP FACHWERK COTTAGE (~5.05m ridge)
# ==============================================================================
def build_cottage_a():
    reset_scene()
    rng = random.Random(7101)
    tint_tiles = ("roof_tint_light", "roof_tint_mid", "roof_tint_shade", "roof_tint_warm")

    # 1. Cobble masonry plinth (y = 0..0.84, r ~ 2.48m)
    build_cobble_plinth(rng, radius=2.46, height=0.84)

    # 2. Ground floor stucco core + overhanging jettied upper book-loft
    bevel_beam_box((2.56, 1.56, 2.32), "stucco_cream", "timber", bevel=0.03, matrix=xform_matrix((0.0, 1.66, -0.06)))
    bevel_beam_box((2.78, 1.32, 2.52), "stucco_warm", "timber", bevel=0.03, matrix=xform_matrix((0.0, 3.06, -0.04)))
    # Gable triangles front (+Z) & back (-Z) up to ridge y = 5.02m
    gable_prism((0.0, 4.36, -0.04), 2.74, 1.32, 2.46, "stucco_cream", "timber")

    # Right-side (+X) cozy reading annex bay + moss & flower accents
    bevel_beam_box((0.94, 1.52, 1.48), "stucco_blush", "timber", bevel=0.025, matrix=xform_matrix((1.58, 1.64, -0.10)))
    for mp in ((-1.92, 0.86, 1.12), (1.92, 0.86, 1.12), (-1.66, 0.86, -1.28), (1.66, 0.86, -1.28)):
        foliage_puff(mp, (0.18, 0.09, 0.16), "moss_olive", "foliage", seed=5)
    gable_prism((1.58, 2.76, -0.10), 1.46, 0.78, 0.94, "stucco_warm", "timber", rotation=(0, math.pi * 0.5, 0))

    # 3. Exposed Fachwerk Dark-Oak Timber Framing (posts, sill/wall plates, jetty corbels, St. Andrew crosses)
    # Horizontal sill & jetty beams
    for by, bw, bd in ((0.92, 2.66, 2.42), (2.40, 2.90, 2.64), (3.70, 2.88, 2.62)):
        bevel_beam_box((bw, 0.13, bd), "oak_beam", "timber", bevel=0.02, matrix=xform_matrix((0.0, by, -0.04)))
    # Jetty carved corbel brackets along front & back
    for cx in (-1.18, -0.42, 0.42, 1.18):
        for sz in (-1, 1):
            bevel_beam_box((0.12, 0.24, 0.20), "oak_dark", "timber", bevel=0.018, matrix=xform_matrix((cx, 2.26, -0.04 + sz * 1.24)))

    # Corner & intermediate vertical oak posts (ground + upper floor)
    for px in (-1.25, -0.58, 0.58, 1.25):
        for pz in (-1.18, 1.10):
            if abs(px) < 0.7 and pz > 0:
                # Frame around front door
                beam_between((px, 0.92, 1.13), (px, 2.38, 1.13), 0.12, 0.12, "oak_beam")
            elif abs(px) > 1.0:
                beam_between((px, 0.92, pz), (px, 2.38, pz), 0.13, 0.13, "oak_dark")
    for px in (-1.36, -0.68, 0.68, 1.36):
        for pz in (-1.27, 1.19):
            beam_between((px, 2.42, pz), (px, 3.68, pz), 0.12, 0.12, "oak_beam")

    # Diagonal Fachwerk braces on front, back & side walls + gable rafters
    braces = [
        ((-1.32, 2.46, 1.21), (-0.72, 3.64, 1.21)),
        ((1.32, 2.46, 1.21), (0.72, 3.64, 1.21)),
        ((-1.32, 2.46, -1.29), (-0.72, 3.64, -1.29)),
        ((1.32, 2.46, -1.29), (0.72, 3.64, -1.29)),
        ((-1.38, 2.46, -1.18), (-1.38, 3.64, -0.22)),
        ((-1.38, 2.46, 1.10), (-1.38, 3.64, 0.16)),
        ((-1.42, 3.66, 1.23), (0.0, 5.04, 1.23)),
        ((1.42, 3.66, 1.23), (0.0, 5.04, 1.23)),
        ((-1.42, 3.66, -1.31), (0.0, 5.04, -1.31)),
        ((1.42, 3.66, -1.31), (0.0, 5.04, -1.31)),
    ]
    for p0, p1 in braces:
        beam_between(p0, p1, 0.11, 0.11, "oak_dark")

    # 4. Individual Overlapping 3D Roof Shingles (left & right main pitches + dormer + side bay!)
    tile_gable_slope(-1.46, 1.40, 1.52, -1.68, rows=4, cols=7, tile_paints=tint_tiles, rng=rng, sag_curve=0.05, origin=(0.0, 5.04, 0.0))
    tile_gable_slope(-1.46, 1.40, 1.52, 1.68, rows=4, cols=7, tile_paints=tint_tiles, rng=rng, sag_curve=0.05, origin=(0.0, 5.04, 0.0))
    build_ridge_crest(-1.46, 1.40, 5.04, "roof_tint_light", finial_brass=True)

    # Front Roof Dormer Book-Attic Window (facing +Z, centered at x=0, y=4.22, z=1.02)
    chamfer_box((0.0, 4.18, 0.96), (0.94, 0.78, 0.86), "stucco_cream", "timber", bevel=0.02)
    gable_prism((0.0, 4.74, 0.96), 1.02, 0.44, 0.92, "stucco_warm", "timber")
    tile_gable_slope(0.42, 1.48, 0.52, -0.64, rows=2, cols=3, tile_paints=tint_tiles, rng=rng, origin=(0.0, 4.98, 0.0))
    tile_gable_slope(0.42, 1.48, 0.52, 0.64, rows=2, cols=3, tile_paints=tint_tiles, rng=rng, origin=(0.0, 4.98, 0.0))
    build_ridge_crest(0.44, 1.46, 4.98, "roof_tint_warm", finial_brass=False)
    build_recessed_study_window((0.0, 4.20, 1.39), 0.0, width=0.46, height=0.50, shutters=False, flowerbox=True, rng=rng)

    # Side bay roof tiles (+X annex)
    tile_gable_slope(1.06, 2.16, 0.54, -0.88, rows=2, cols=3, tile_paints=tint_tiles, rng=rng, yaw=math.pi * 0.5, origin=(0.0, 3.16, -0.10))
    tile_gable_slope(1.06, 2.16, 0.54, 0.88, rows=2, cols=3, tile_paints=tint_tiles, rng=rng, yaw=math.pi * 0.5, origin=(0.0, 3.16, -0.10))

    # 5. Front Porch Canopy, Arched Oak Door + Brass Knocker + Hanging Iron Lantern
    build_arched_oak_door((0.0, 0.88, 1.12), yaw=0.0, width=0.88, height=1.44)
    for side in (-1, 1):
        beam_between((side * 0.66, 0.86, 1.66), (side * 0.66, 2.16, 1.66), 0.11, 0.11, "oak_beam")
        beam_between((side * 0.66, 1.78, 1.66), (side * 0.66, 2.14, 1.22), 0.09, 0.09, "oak_dark")
    tile_gable_slope(1.14, 1.82, 0.36, -0.84, rows=2, cols=3, tile_paints=tint_tiles, rng=rng, origin=(0.0, 2.46, 0.0))
    tile_gable_slope(1.14, 1.82, 0.36, 0.84, rows=2, cols=3, tile_paints=tint_tiles, rng=rng, origin=(0.0, 2.46, 0.0))
    build_hanging_lantern((0.88, 2.10, 1.72), arm_root=(0.68, 2.14, 1.64))

    # 6. Recessed Warm Study Windows with Shutters & Geranium Flowerboxes
    build_recessed_study_window((-0.64, 3.06, 1.22), 0.0, width=0.58, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_teal", rng=rng)
    build_recessed_study_window((0.64, 3.06, 1.22), 0.0, width=0.58, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_teal", rng=rng)
    build_recessed_study_window((2.05, 1.72, -0.10), math.pi * 0.5, width=0.62, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_sage", rng=rng)
    build_recessed_study_window((-1.39, 3.06, -0.04), -math.pi * 0.5, width=0.64, height=0.68, shutters=False, flowerbox=True, shutter_paint="shutter_teal", rng=rng)
    build_recessed_study_window((0.0, 3.04, -1.30), math.pi, width=0.72, height=0.68, shutters=False, flowerbox=False, shutter_paint="shutter_teal", rng=rng)

    # 7. Stone Masonry Chimney (offset aft-left so y=7.55m roof banner stays 100% clear)
    build_stone_chimney((-0.94, 3.85, -0.78), top_y=5.58, rng=rng)

    finish_cottage(0)
    return bake_current_model("cottageA")


# ==============================================================================
# PROTOTYPE 2: COTTAGE B - OCTAGONAL TURRET & CONSERVATORY COTTAGE (~5.25m spire)
# ==============================================================================
def build_cottage_b():
    reset_scene()
    rng = random.Random(7102)
    tint_tiles = ("roof_tint_light", "roof_tint_mid", "roof_tint_shade", "roof_tint_warm")

    # 1. Cobble plinth
    build_cobble_plinth(rng, radius=2.50, height=0.84)

    # 2. Main Cottage Wing (shifted slightly left x=-0.38) + Octagonal Corner Tower (x=+1.06, z=+0.34)
    chamfer_box((-0.38, 1.66, -0.12), (2.18, 1.56, 2.24), "stucco_cream", "timber", bevel=0.03)
    chamfer_box((-0.38, 3.00, -0.12), (2.34, 1.24, 2.38), "stucco_blush", "timber", bevel=0.03)
    gable_prism((-0.38, 4.24, -0.12), 2.32, 1.26, 2.34, "stucco_cream", "timber")

    # Fachwerk framing on main wing
    for by, bw, bd in ((0.92, 2.28, 2.32), (2.38, 2.46, 2.48), (3.60, 2.44, 2.46)):
        chamfer_box((-0.38, by, -0.12), (bw, 0.12, bd), "oak_beam", "timber", bevel=0.018)
    for px in (-1.52, -0.92, 0.18):
        for pz in (-1.28, 1.04):
            beam_between((px, 0.92, pz), (px, 3.60, pz), 0.12, 0.12, "oak_dark")
    for p0, p1 in [
        ((-1.50, 2.42, 1.08), (-0.96, 3.56, 1.08)),
        ((-1.54, 2.42, -1.22), (-1.54, 3.56, -0.18)),
        ((-1.56, 3.58, 1.10), (-0.38, 4.88, 1.10)),
        ((0.80, 3.58, 1.10), (-0.38, 4.88, 1.10)),
    ]:
        beam_between(p0, p1, 0.11, 0.11, "oak_dark")

    # Main wing roof shingles (ridge at x=-0.38, y=4.88)
    tile_gable_slope(-1.42, 1.22, 1.38, -1.48, rows=4, cols=7, tile_paints=tint_tiles, rng=rng, sag_curve=0.04, origin=(-0.38, 4.88, 0.0))
    tile_gable_slope(-1.42, 1.22, 1.38, 1.44, rows=4, cols=7, tile_paints=tint_tiles, rng=rng, sag_curve=0.04, origin=(-0.38, 4.88, 0.0))
    build_ridge_crest(-1.42, 1.22, 4.88, "roof_tint_light", finial_brass=False, origin=(-0.38, 0.0, 0.0))

    # 3. Octagonal Storybook Star-Tower (center x=1.06, z=0.34, base y=0.86 to eaves y=3.92, spire apex y=5.26)
    tx, tz = 1.06, 0.34
    t_mat = xform_matrix((tx, 0.0, tz))
    lathe_part([
        (0.86, 0.92, 0.92, 0.5),
        (2.42, 0.89, 0.89, 0.7),
        (2.50, 0.98, 0.98, 0.95),
        (3.86, 0.96, 0.96, 0.85),
    ], "stucco_warm", "timber", matrix=t_mat, steps=8, smooth=False)
    # 8 Vertical corner oak posts + 2 octagonal timber belt rings around turret
    for ring_y, rr in ((2.46, 1.02), (3.84, 1.01)):
        lathe_part([
            (ring_y - 0.06, rr, rr, 0.9),
            (ring_y + 0.06, rr, rr, 0.95),
        ], "oak_beam", "timber", matrix=t_mat, steps=8, smooth=False)
    for oi in range(8):
        ang = TAU * oi / 8
        ox = tx + 0.97 * math.cos(ang)
        oz = tz + 0.97 * math.sin(ang)
        beam_between((ox, 0.88, oz), (ox, 3.86, oz), 0.095, 0.095, "oak_dark")

    # Octagonal Layered Shingle Witch-Hat Spire (5 rings x 16 tapered shingles = 80 3D tiles!)
    lathe_part([
        (3.82, 1.12, 1.12, 0.5),
        (5.18, 0.06, 0.06, 0.8),
    ], "oak_dark", "timber", matrix=t_mat, steps=8, smooth=False, shade=0.72)
    spire_base_y = 3.82
    spire_h = 1.38
    for r_idx in range(4):
        v = (r_idx + 0.45) / 4.0
        ry = spire_base_y + (1.0 - v) * spire_h
        rad = 0.14 + v * 1.04
        n_ring = 14 if r_idx >= 2 else 10
        pitch = math.atan2(spire_h, 1.08)
        for si in range(n_ring):
            ang = TAU * (si + (r_idx % 2) * 0.5) / n_ring
            sx = tx + rad * math.sin(ang)
            sz = tz + rad * math.cos(ang)
            t_rot = Euler((pitch, ang, 0.0), "YXZ").to_matrix().to_4x4()
            t_rot.translation = Vector((sx, ry, sz))
            p_name = tint_tiles[(r_idx * 3 + si) % 4]
            roof_shingle(t_rot, (TAU * rad / n_ring) * 1.08, 0.44, 0.05, p_name, shade=rng.uniform(0.92, 1.07))

    # Brass spire weathervane finial atop octagonal turret (y = 5.20..5.62)
    lathe_part([
        (5.14, 0.14, 0.14, 0.9),
        (5.26, 0.06, 0.06, 1.0),
        (5.38, 0.10, 0.10, 1.0),
        (5.60, 0.018, 0.018, 0.95),
    ], "brass_bright", "metal", matrix=t_mat, steps=10)

    # 4. Striped Cloth Conservatory Awning + Sunroom Flower Shelf on Left Front (-X, +Z)
    for stripe_i in range(5):
        ax = -1.16 + stripe_i * 0.28
        c_paint = "cloth_berry" if stripe_i % 2 == 0 else "cloth_cream"
        chamfer_box((ax, 2.24, 1.28), (0.285, 0.07, 0.62), c_paint, "cloth", bevel=0.015, rotation=(0.38, 0.0, 0.0))
    for side_x in (-1.26, -0.06):
        beam_between((side_x, 1.78, 1.02), (side_x, 2.12, 1.52), 0.055, 0.055, "iron_forged", "metal")

    # 5. Arched Oak Door (centered at x=-0.12, z=1.02) + Lantern + Windows
    build_arched_oak_door((-0.08, 0.88, 1.02), yaw=0.0, width=0.86, height=1.42)
    build_hanging_lantern((0.52, 2.14, 1.46), arm_root=(0.44, 2.20, 1.16))

    build_recessed_study_window((-0.88, 1.66, 1.03), 0.0, width=0.58, height=0.66, shutters=False, flowerbox=True, rng=rng)
    build_recessed_study_window((-0.64, 3.04, 1.08), 0.0, width=0.64, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_sage", rng=rng)
    build_recessed_study_window((1.06, 3.12, 1.29), 0.0, width=0.46, height=0.58, shutters=False, flowerbox=True, rng=rng)
    build_recessed_study_window((1.99, 1.82, 0.34), math.pi * 0.5, width=0.48, height=0.60, shutters=False, flowerbox=True, rng=rng)
    build_recessed_study_window((-1.56, 2.98, -0.12), -math.pi * 0.5, width=0.62, height=0.66, shutters=True, flowerbox=True, shutter_paint="shutter_sage", rng=rng)

    # 6. Stone Chimney on back-left slope
    build_stone_chimney((-1.08, 3.72, -0.86), top_y=5.48, rng=rng)

    finish_cottage(1)
    return bake_current_model("cottageB")


# ==============================================================================
# PROTOTYPE 3: COTTAGE C - SWOOPING-EAVE ARTISAN WORKSHOP COTTAGE (~5.12m ridge)
# ==============================================================================
def build_cottage_c():
    reset_scene()
    rng = random.Random(7103)
    tint_tiles = ("roof_tint_light", "roof_tint_mid", "roof_tint_shade", "roof_tint_warm")

    # 1. Cobble plinth
    build_cobble_plinth(rng, radius=2.48, height=0.84)

    # 2. Cross-Gabled Artisan Hall (main N-S ridge + bold projecting front +Z gable wing)
    chamfer_box((0.0, 1.66, -0.16), (2.68, 1.56, 2.16), "stucco_warm", "timber", bevel=0.03)
    chamfer_box((0.0, 3.02, -0.16), (2.86, 1.28, 2.30), "stucco_cream", "timber", bevel=0.03)
    gable_prism((0.0, 4.34, -0.16), 2.28, 1.44, 2.84, "stucco_warm", "timber", rotation=(0.0, math.pi * 0.5, 0.0))

    # Projecting front artisan gable wing (x = 0.24, z = 0.62..1.32)
    chamfer_box((0.24, 2.34, 0.66), (1.68, 2.88, 1.32), "stucco_blush", "timber", bevel=0.03)
    gable_prism((0.24, 4.36, 0.66), 1.68, 1.24, 1.30, "stucco_cream", "timber")

    # 3. Swooping Fachwerk Timber Frame + Curved Bargeboards
    for by, bw, bd in ((0.92, 2.76, 2.24), (2.38, 2.96, 2.40), (3.64, 2.94, 2.38)):
        chamfer_box((0.0, by, -0.16), (bw, 0.12, bd), "oak_beam", "timber", bevel=0.02)
    chamfer_box((0.24, 2.38, 0.72), (1.80, 0.12, 1.38), "oak_dark", "timber", bevel=0.02)
    chamfer_box((0.24, 3.74, 0.72), (1.82, 0.12, 1.40), "oak_beam", "timber", bevel=0.02)

    for px in (-1.38, 1.38):
        for pz in (-1.26, 0.94):
            beam_between((px, 0.92, pz), (px, 3.64, pz), 0.13, 0.13, "oak_dark")
    for px in (-0.60, 1.08):
        beam_between((px, 0.92, 1.32), (px, 3.74, 1.32), 0.12, 0.12, "oak_beam")

    # Herringbone Fachwerk braces
    for p0, p1 in [
        ((-1.36, 2.42, 0.98), (-0.72, 3.60, 0.98)),
        ((-1.42, 2.42, -0.16), (-1.42, 3.60, 0.88)),
        ((-1.42, 2.42, -0.16), (-1.42, 3.60, -1.20)),
        ((1.42, 2.42, -0.16), (1.42, 3.60, 0.88)),
        ((1.42, 2.42, -0.16), (1.42, 3.60, -1.20)),
        ((-0.64, 3.74, 1.36), (0.24, 5.00, 1.36)),
        ((1.12, 3.74, 1.36), (0.24, 5.00, 1.36)),
    ]:
        beam_between(p0, p1, 0.11, 0.11, "oak_dark")

    # 4. Deeply Swooping Storybook Shingle Roofs (main E-W ridge y=5.08 + front N-S cross-gable y=5.00)
    tile_gable_slope(-1.56, 1.56, 1.54, -1.48, rows=5, cols=8, tile_paints=tint_tiles, rng=rng, sag_curve=0.14, yaw=math.pi * 0.5, origin=(0.0, 5.08, -0.16))
    tile_gable_slope(-1.56, 1.56, 1.54, 1.48, rows=5, cols=8, tile_paints=tint_tiles, rng=rng, sag_curve=0.14, yaw=math.pi * 0.5, origin=(0.0, 5.08, -0.16))
    build_ridge_crest(-1.56, 1.56, 5.08, "roof_tint_light", finial_brass=True, yaw=math.pi * 0.5, origin=(0.0, 0.0, -0.16))

    # Front cross-gable roof tiles
    tile_gable_slope(0.02, 1.48, 1.28, -1.06, rows=3, cols=4, tile_paints=tint_tiles, rng=rng, sag_curve=0.08, origin=(0.24, 5.00, 0.0))
    tile_gable_slope(0.02, 1.48, 1.28, 1.06, rows=3, cols=4, tile_paints=tint_tiles, rng=rng, sag_curve=0.08, origin=(0.24, 5.00, 0.0))
    build_ridge_crest(0.05, 1.46, 5.00, "roof_tint_warm", finial_brass=False, origin=(0.24, 0.0, 0.0))

    # 5. Artisan Brass Steam Pipe Accent + Round Rose Attic Window + Study Windows + Door
    pipe_sweep([(1.22, 1.15, 1.05), (1.46, 1.85, 1.05), (1.46, 3.35, 0.85), (1.18, 3.85, 0.65)], 0.045, "copper_aged", "metal", sides=7)
    lathe_part([
        (-0.04, 0.28, 0.28, 0.9),
        (0.05, 0.30, 0.30, 1.0),
    ], "oak_beam", "timber", matrix=xform_matrix((0.24, 4.24, 1.33), (math.pi * 0.5, 0.0, 0.0)), steps=12)
    lathe_part([
        (-0.02, 0.22, 0.22, 0.5),
        (0.04, 0.22, 0.22, 0.5),
    ], "ember_lamp", "ember", matrix=xform_matrix((0.24, 4.24, 1.34), (math.pi * 0.5, 0.0, 0.0)), steps=12, shade=1.12)

    build_arched_oak_door((0.24, 0.88, 1.32), yaw=0.0, width=0.90, height=1.46)
    build_hanging_lantern((-0.42, 2.18, 1.62), arm_root=(-0.54, 2.24, 1.32))

    build_recessed_study_window((0.24, 3.06, 1.33), 0.0, width=0.68, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_teal", rng=rng)
    build_recessed_study_window((-0.96, 1.68, 0.93), 0.0, width=0.52, height=0.62, shutters=False, flowerbox=True, rng=rng)
    build_recessed_study_window((-1.45, 3.02, -0.16), -math.pi * 0.5, width=0.66, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_sage", rng=rng)
    build_recessed_study_window((1.45, 3.02, -0.16), math.pi * 0.5, width=0.66, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_teal", rng=rng)

    # 6. Heavy Cobble Artisan Chimney on aft-right + subtle moss & flower accents
    for mp in ((-1.88, 0.86, 1.15), (1.88, 0.86, 1.15), (1.62, 0.86, -1.25), (-1.62, 0.86, -1.25)):
        foliage_puff(mp, (0.18, 0.09, 0.16), "moss_olive", "foliage", seed=4)
    build_stone_chimney((0.96, 3.78, -0.92), top_y=5.62, rng=rng)

    finish_cottage(2)
    return bake_current_model("cottageC")


# ==============================================================================
# ARCH BRIDGE: STONE VOUSSOIR & OAK DECK ARCH BRIDGE (spans X in [-3.4, +3.4])
# ==============================================================================
def build_arch_bridge():
    reset_scene()
    rng = random.Random(7104)

    def deck_y(x):
        u = max(-1.0, min(1.0, x / 3.15))
        return 0.22 + math.cos(u * math.pi * 0.5) * 0.98

    # 1. Twin Stone Abutment Piers & Wing Walls on Left (-X) & Right (+X) Shores
    for side in (-1, 1):
        ax = side * 3.08
        chamfer_box((ax, 0.22, 0.0), (0.92, 0.88, 3.12), "cobble_warm", "stone", bevel=0.035)
        for sz in (-1, 1):
            chamfer_box((ax + side * 0.22, 0.48, sz * 1.42), (0.98, 0.94, 0.42), "stone_trim", "stone", bevel=0.03)
            # Moss tufts clinging to wet abutment stones
            foliage_puff((ax - side * 0.28, 0.14, sz * 1.48), (0.24, 0.12, 0.20), "moss_olive", "foliage", seed=side + sz + 5)

    # 2. Twin Sculpted Radial Stone Arch Rings (17 wedge voussoirs per side + central carved keystone!)
    n_voussoirs = 17
    for sz in (-1, 1):
        az = sz * 1.32
        for iv in range(n_voussoirs):
            u = -1.0 + 2.0 * iv / (n_voussoirs - 1)
            ang = u * 1.08  # radians from crown
            rad = 2.86
            vx = rad * math.sin(ang)
            vy = -1.78 + rad * math.cos(ang)
            is_key = iv == n_voussoirs // 2
            p_name = "stone_trim" if is_key else ("cobble_light" if iv % 2 == 0 else "cobble_cool")
            chamfer_box(
                (vx, vy, az),
                (0.36 if not is_key else 0.40, 0.44 if is_key else 0.36, 0.36),
                p_name, "stone", bevel=0.025,
                rotation=(0.0, 0.0, -ang),
                shade=1.05 if is_key else rng.uniform(0.88, 1.04),
            )
            # Spandrel masonry filler blocks between arch ring and curved timber deck
            top_y = deck_y(vx) - 0.10
            arch_top = vy + 0.18
            if top_y - arch_top > 0.14:
                chamfer_box(
                    (vx, (top_y + arch_top) * 0.5, az * 0.96),
                    (0.38, top_y - arch_top, 0.26),
                    "cobble_dark" if iv % 2 else "cobble_warm",
                    "stone", bevel=0.02,
                )

    # Solid vaulted under-arch masonry barrel soffit connecting the two stone arch rings
    soffit_pts = []
    for iv in range(15):
        u = -1.0 + 2.0 * iv / 14.0
        ang = u * 1.06
        soffit_pts.append((2.76 * math.sin(ang), -1.78 + 2.76 * math.cos(ang)))
    s_verts = []
    for vx, vy in soffit_pts:
        s_verts.extend([(vx, vy, -1.30), (vx, vy, 1.30), (vx, vy + 0.16, 1.30), (vx, vy + 0.16, -1.30)])
    s_faces = []
    for i in range(len(soffit_pts) - 1):
        b0, b1 = i * 4, (i + 1) * 4
        s_faces.extend([
            (b0 + 0, b0 + 1, b1 + 1, b1 + 0),
            (b0 + 3, b1 + 3, b1 + 2, b0 + 2),
        ])
    register_mesh(s_verts, s_faces, "mortar_deep", "stone", smooth=True, shade=0.80)

    # 3. Curved Longitudinal Timber Stringers & 19 Chamfered Oak Deck Planks
    for sz in (-0.98, 0.0, 0.98):
        str_pts = [(-3.0 + 6.0 * i / 12.0, deck_y(-3.0 + 6.0 * i / 12.0) - 0.10, sz) for i in range(13)]
        pipe_sweep(str_pts, 0.075, "oak_dark", "timber", sides=6, smooth=False)

    n_planks = 19
    for ip in range(n_planks):
        px = -2.98 + ip * (5.96 / (n_planks - 1))
        py = deck_y(px)
        dx = 0.08
        slope = math.atan2(deck_y(px + dx) - deck_y(px - dx), 2.0 * dx)
        p_paint = "cedar_plank" if ip % 3 == 0 else ("pine_warm" if ip % 2 == 0 else "oak_beam")
        chamfer_box(
            (px, py, 0.0),
            (0.285, 0.11, 2.74),
            p_paint, "timber", bevel=0.018,
            rotation=(0.0, 0.0, slope),
            shade=rng.uniform(0.90, 1.06),
        )

    # 4. Timber Newel Posts, Hemp Rope Swags, Top Oak Handrails & 4 Bridgehead Storm Lanterns
    for sz in (-1, 1):
        rz = sz * 1.28
        post_xs = [-2.85, -1.42, 0.0, 1.42, 2.85]
        for idx, px in enumerate(post_xs):
            py = deck_y(px)
            is_end = idx in (0, len(post_xs) - 1)
            ph = 1.04 if is_end else 0.88
            chamfer_box((px, py + ph * 0.5, rz), (0.15 if is_end else 0.12, ph, 0.15 if is_end else 0.12), "oak_beam", "timber", bevel=0.018)
            chamfer_box((px, py + ph + 0.03, rz), (0.19 if is_end else 0.15, 0.06, 0.19 if is_end else 0.15), "brass_warm" if is_end else "oak_dark", "metal" if is_end else "timber", bevel=0.014)

        # Curved top oak handrail
        rail_pts = [(-2.92 + 5.84 * i / 16.0, deck_y(-2.92 + 5.84 * i / 16.0) + 0.86, rz) for i in range(17)]
        pipe_sweep(rail_pts, 0.052, "oak_beam", "timber", sides=6)

        # Sagging braided hemp rope swags between posts
        for seg in range(len(post_xs) - 1):
            x0, x1 = post_xs[seg], post_xs[seg + 1]
            rope_pts = []
            for k in range(9):
                t = k / 8.0
                rx = x0 + (x1 - x0) * t
                sag = math.sin(math.pi * t) * 0.14
                rope_pts.append((rx, deck_y(rx) + 0.54 - sag, rz))
            pipe_sweep(rope_pts, 0.028, "rope_hemp", "timber", sides=6)

    # Twin wrought-iron & warm glowing storm lanterns at the +Z entrance bridgeheads (plus brass finials opposite)
    for sx in (-1, 1):
        px = sx * 2.85
        py = deck_y(px)
        build_hanging_lantern((px + sx * 0.24, py + 1.48, 1.28), arm_root=(px, py + 1.06, 1.28))
        build_hanging_lantern((px + sx * 0.24, py + 1.48, -1.28), arm_root=(px, py + 1.06, -1.28))

    return bake_current_model("archBridge")


# ==============================================================================
# WATERMILL: STORYBOOK STONE-TIMBER MILLHOUSE + 12-PADDLE WATERWHEEL & FLUME
# ==============================================================================
def build_watermill():
    reset_scene()
    rng = random.Random(7105)
    mill_tiles = ("mill_tile_red", "mill_tile_ochre", "mill_tile_red", "mill_slate")

    # 1. Heavy River-Stone Mill Foundation & Arch Tailrace Channel (y = -0.35..1.85)
    chamfer_box((-0.36, 0.78, 0.0), (3.12, 2.10, 2.82), "cobble_warm", "stone", bevel=0.04)
    # Recessed dark tailrace arch niche on +X wheel side
    chamfer_box((1.16, 0.45, 0.0), (0.30, 1.35, 1.96), "mortar_deep", "stone", bevel=0.02, shade=0.72)
    # Rustic protruding corner quoins & river cobbles on ground floor
    for row in range(4):
        cy = 0.12 + row * 0.42
        for side_z in (-1, 1):
            for col in range(4):
                cx = -1.55 + col * 0.78 + (row % 2) * 0.18
                cobble_stone((cx, cy, side_z * 1.43), (0.28, 0.16, 0.14), "cobble_light" if (row + col) % 2 == 0 else "cobble_cool", "stone", rng=rng)

    # 2. Jettied Upper Fachwerk Mill Loft (y = 1.86..3.52, ridge at y = 5.15)
    chamfer_box((-0.36, 2.68, 0.0), (3.34, 1.62, 3.04), "stucco_cream", "timber", bevel=0.03)
    gable_prism((-0.36, 4.32, 0.0), 3.02, 1.66, 3.30, "stucco_warm", "timber", rotation=(0.0, math.pi * 0.5, 0.0))

    for by in (1.86, 3.48):
        chamfer_box((-0.36, by, 0.0), (3.46, 0.13, 3.16), "oak_beam", "timber", bevel=0.02)
    for px in (-2.02, -0.92, 0.22, 1.28):
        for pz in (-1.52, 1.52):
            beam_between((px, 1.88, pz), (px, 3.48, pz), 0.12, 0.12, "oak_dark")
    for p0, p1 in [
        ((-2.00, 1.92, 1.54), (-1.00, 3.44, 1.54)),
        ((1.26, 1.92, 1.54), (0.28, 3.44, 1.54)),
        ((1.32, 3.48, -1.54), (1.32, 5.14, 0.0)),
        ((1.32, 3.48, 1.54), (1.32, 5.14, 0.0)),
        ((-2.04, 3.48, -1.54), (-2.04, 5.14, 0.0)),
        ((-2.04, 3.48, 1.54), (-2.04, 5.14, 0.0)),
    ]:
        beam_between(p0, p1, 0.11, 0.11, "oak_dark")

    # Gable hoist beam + brass pulley wheel under right gable peak
    beam_between((1.20, 4.62, 0.0), (1.88, 4.62, 0.0), 0.12, 0.12, "oak_beam")
    lathe_part([
        (-0.04, 0.16, 0.16, 1.0),
        (0.0, 0.11, 0.11, 0.5),
        (0.04, 0.16, 0.16, 1.0),
    ], "brass_bright", "metal", matrix=xform_matrix((1.78, 4.44, 0.0), (math.pi * 0.5, 0.0, 0.0)), steps=12)

    # 3. Layered Terracotta & Slate Shingle Roof (E-W ridge at y = 5.16)
    tile_gable_slope(-1.82, 1.82, 1.72, -1.74, rows=4, cols=7, tile_paints=mill_tiles, rng=rng, sag_curve=0.09, yaw=math.pi * 0.5, origin=(-0.36, 5.16, 0.0))
    tile_gable_slope(-1.82, 1.82, 1.72, 1.74, rows=4, cols=7, tile_paints=mill_tiles, rng=rng, sag_curve=0.09, yaw=math.pi * 0.5, origin=(-0.36, 5.16, 0.0))
    build_ridge_crest(-1.82, 1.82, 5.16, "mill_tile_ochre", finial_brass=True, yaw=math.pi * 0.5, origin=(-0.36, 0.0, 0.0))

    # 4. Grand 3D 12-Paddle Overshot Timber Waterwheel (mounted on +X side at x=1.78, y=1.36, z=0.0, radius=1.56m!)
    wx, wy, wz = 1.78, 1.36, 0.0
    # Heavy oak & iron drive axle piercing into mill wall + outer stone bearing pier
    pipe_sweep([(1.05, wy, wz), (2.36, wy, wz)], 0.14, "oak_dark", "timber", sides=10)
    chamfer_box((2.34, 0.42, wz), (0.42, 1.48, 0.56), "cobble_dark", "stone", bevel=0.03)
    chamfer_box((2.34, wy, wz), (0.34, 0.28, 0.38), "iron_forged", "metal", bevel=0.02)

    first=len(parts)
    # Twin wheel rims on either side of the axle.
    n_paddles = 12
    for side_w in (-0.28, 0.28):
        rim_yz_out = [(wx + side_w, wy + 1.52 * math.sin(TAU * i / 24), wz + 1.52 * math.cos(TAU * i / 24)) for i in range(24)]
        rim_yz_in = [(wx + side_w * 0.92, wy + 1.14 * math.sin(TAU * i / 24), wz + 1.14 * math.cos(TAU * i / 24)) for i in range(24)]
        pipe_sweep(rim_yz_out, 0.068, "oak_beam", "timber", sides=6, closed=True)
        pipe_sweep(rim_yz_in, 0.052, "oak_dark", "timber", sides=6, closed=True)
        # Iron hub flange
        lathe_part([
            (-0.05, 0.28, 0.28, 0.9),
            (0.05, 0.28, 0.28, 0.95),
        ], "iron_forged", "metal", matrix=xform_matrix((wx + side_w, wy, wz), (0.0, 0.0, math.pi * 0.5)), steps=12)

    # 8 Heavy radial oak spokes (4 per side) + 12 angled 3D wooden bucket paddles!
    for sp_i in range(4):
        ang = math.pi * sp_i / 4
        dy, dz = math.sin(ang), math.cos(ang)
        for side_w in (-0.26, 0.26):
            beam_between(
                (wx + side_w, wy - dy * 1.48, wz - dz * 1.48),
                (wx + side_w, wy + dy * 1.48, wz + dz * 1.48),
                0.085, 0.075, "oak_dark"
            )
    for pi in range(n_paddles):
        ang = TAU * pi / n_paddles
        py = wy + 1.36 * math.sin(ang)
        pz = wz + 1.36 * math.cos(ang)
        # Bucket paddle angled across X axis
        chamfer_box(
            (wx, py, pz),
            (0.66, 0.36, 0.065),
            "cedar_plank" if pi % 2 == 0 else "pine_warm",
            "timber", bevel=0.012,
            rotation=(-ang + 0.32, 0.0, 0.0),
        )

    joint(first,"wheel",(wx,wy,wz))

    # Elevated Timber Aqueduct Flume feeding top of waterwheel from aft (-Z)
    chamfer_box((wx, 3.06, -1.55), (0.54, 0.08, 1.96), "cedar_plank", "timber", bevel=0.015, rotation=(0.06, 0.0, 0.0))
    for side_f in (-0.24, 0.24):
        chamfer_box((wx + side_f, 3.18, -1.55), (0.06, 0.24, 1.96), "oak_beam", "timber", bevel=0.012, rotation=(0.06, 0.0, 0.0))
    for fz in (-1.25, -2.28):
        beam_between((wx - 0.20, 0.0, fz), (wx - 0.20, 3.02, fz), 0.11, 0.11, "oak_dark")
        beam_between((wx + 0.20, 0.0, fz), (wx + 0.20, 3.02, fz), 0.11, 0.11, "oak_dark")

    # 5. Mill Door, Windows, Flour Sacks, Lantern & Stone Chimney
    for extra_sack in ((-1.18, 0.18, 1.72), (-1.42, 0.18, 1.88), (0.92, 0.18, 1.56), (1.12, 0.18, 1.48), (1.02, 0.42, 1.52)):
        foliage_puff(extra_sack, (0.20, 0.15, 0.18), "sack_linen", "cloth", shade=0.96, seed=7)
    for moss_pos in ((-1.85, 0.12, 1.46), (0.85, 0.12, 1.46), (1.65, 0.15, 0.95), (1.65, 0.15, -0.95)):
        foliage_puff(moss_pos, (0.22, 0.10, 0.18), "moss_olive", "foliage", seed=3)
    build_arched_oak_door((-0.42, 0.04, 1.42), yaw=0.0, width=0.90, height=1.48)
    build_hanging_lantern((0.28, 1.56, 1.72), arm_root=(0.20, 1.62, 1.42))
    # Linen flour sacks stacked by the mill entrance
    for sx, sy, sz, rot_y in ((-1.36, 0.22, 1.68, 0.25), (-1.68, 0.20, 1.58, -0.35), (-1.50, 0.48, 1.62, 0.10)):
        foliage_puff((sx, sy, sz), (0.24, 0.18, 0.20), "sack_linen", "cloth", shade=0.98, seed=int(abs(sx * 10)))

    build_recessed_study_window((-0.96, 2.68, 1.53), 0.0, width=0.62, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_teal", rng=rng)
    build_recessed_study_window((0.42, 2.68, 1.53), 0.0, width=0.62, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_teal", rng=rng)
    build_recessed_study_window((-1.90, 2.68, 0.0), -math.pi * 0.5, width=0.66, height=0.68, shutters=True, flowerbox=True, shutter_paint="shutter_sage", rng=rng)

    build_stone_chimney((-1.35, 3.85, -0.88), top_y=5.68, rng=rng)

    return bake_current_model("watermill")


# ==============================================================================
# 24-RAY COSINE-WEIGHTED HEMISPHERE BVH AO + CURVATURE + MOSS & DRIP BAKING
# ==============================================================================
HALF = math.pi/2


def radial(a, r, y):
    return (r*math.sin(a), y, r*math.cos(a))


def build_boiler():
    reset_scene()
    for level,(y,b,t,h,paint) in enumerate(((0,3.46,3.17,.2,"cobble_warm"),
                                            (.2,2.74,2.58,.29,"mortar_deep"),
                                            (.49,2.64,2.75,.16,"stone_trim"))):
        spindle((0,y,0),[(0,b),(.78*h,t), (h,t-.045)],paint,"stone",rot=(0,TAU/16,0))
        for i in range(8):
            a=i*TAU/8
            r=.924*(b+t)*.5
            for s in (-1,1):
                f=a+.169*s
                boss(radial(f,r/math.cos(.169),y+h*.48),.23,.065,"cobble_light",
                     (-.4 if not level else 0,a,0),"stone",.078)
    for i in range(8):
        a=(i+.5)*TAU/8
        trim(radial(a,2.663,.415),(.23,.46,.23),"iron_forged","metal",(0,a,0))
        for h in (.278,.542):
            boss(radial(a,2.782,h),.06,rot=(0,a,0))
        spindle(radial(a,2.568,.64),[(0,.138),(.08,.135),(.14,.092)],"brass_warm")
        for s in (-1,1):
            trim(radial(a+s*.155,2.374,.663),(.28,.038,.045),"patina","metal",(0,a+s*.155,0))
        if i%2:
            continue
        u=i*TAU/8
        for h,rad,w in ((.075,3.36,1.18),(.185,3,.98)):
            bevel_beam_box((w,h*2,.48),"cobble_light","stone",matrix=xform_matrix(radial(u,rad,h),(0,u,0)))
        pipe_sweep([radial(u,r,h) for r,h in [(3,.25),(2.79,.35),(2.63,.73),(2.34,.76)]],
                   .078,"copper_aged","metal",sides=8)
        for r in (2.42,2.61):
            spindle(radial(u,r,.76),[(-.041,.108),(.041,.108)],"patina",rot=(HALF,u,0))
        center=Vector(radial(u,2.51,.943))
        spindle(radial(u,2.51,.75),[(0,.054),(.21,.041)],"brass_warm")
        ring(center,.168,.022,"wine",10)
        for k in range(4):
            rod(center,center+Vector(radial(k*HALF,.17,0)),.019,"copper_aged","metal",sides=4)
    for key,y,r,n in (("outer",.72,1.997,56),("inner",.76,1.382,36)):
        first=len(parts)
        for dr,paint in ((-.122,"copper_aged"),(.115,"brass_bright")):
            ring((0,y,0),r+dr,.048,paint,n//2)
        for i in range(n):
            a=TAU*i/n
            main=i%4==0
            trim(radial(a,r+.05,y),(.129 if main else .092,.084,.418 if main else .355),
                 "brass_warm" if main else "copper_aged","metal",(0,a,0))
            boss(radial(a,r,y+.043),.035,.083 if main else .039,
                 "patina" if main else "brass_bright",(-HALF,a,0))
        joint(first,key,(0,y,0))
    spindle((0,.625,0),[(0,1),(.11,1.11),(.15,.99)],"iron_dark",steps=12)
    ring((0,.78,0),.923,.05,"brass_bright",16)
    for i in range(16):
        a=TAU*i/16
        trim(radial(a,.792,.778),(.085,.052,.227),"copper_aged","metal",(0,a,0))
    first=len(parts)
    for i in range(9):
        a=TAU*i/8
        r,h,w=(.407,.24+.08*(i%3),.128) if i<8 else (0,.47,.225)
        spindle(radial(a,r,.735),[(0,w*.65),(.103,w),(h,.012)],
                "ember_amber" if i%2 else "ember_warm","crystal",6,(.27 if r else 0,a,0))
    joint(first,"stones",(0,.765,0))
    spindle((2.46,.21,1.34),[(0,.078),(.6,.044),(.73,.071)],"iron_forged")
    trim((2.66,.91,1.34),(.59,.047,.055),"brass_warm","metal")
    return bake_current_model("astrolabeBoiler")


def build_lamp(clue):
    reset_scene()
    # A lantern is centred on the local axis. The mirrored socket sits below its glass.
    y = 1.95 if clue else 2.45
    w = .47 if clue else .31
    h = y-w
    spindle((0,0,0),[(0,.51),(.18,.46),(.26,.395),(.35,.328),(.56,.295),(.61,.355)],
            "stone_trim","stone")
    spindle((0,.58,0),[(0,.24),(.14,.178),(.24,.114),(h-.77,.114),(h-.58,w*.7)],"iron_dark")
    for j,(cy,r) in enumerate(((.22,.45),(.60,.364),(.788,.152),(h-.21,.161),(h-.06,.295))):
        spindle((0,cy,0),[(-.039,r),(.04,r*.95)],"copper_aged" if j%2 else "brass_warm")
    for i in range(8):
        a=i*TAU/8
        boss(radial(a,.318,.446),.077,.119,"cobble_dark",(0,a,0),"stone",.05)
        trim(radial(a,.115,(.84+h-.18)/2),(.043,h-1.02,.04),"patina","metal",(0,a,0))
        if i%2==0 or clue:
            pipe_sweep([radial(a,r,cy) for r,cy in [(.1,h-.5),(.23,h-.35),(.365,h-.274),(.352,h-.16),
                        (.275,h-.168),(.277,h-.238)]],.022,"iron_forged","metal",sides=4)
            rod(radial(a,.15,h-.455),radial(a,w*.79,h+.095),.024,"iron_dark","metal",sides=4)
        for sign in (-1,1):
            cy=y+sign*w*.756
            boss(radial(a,w*.81,cy),.033,.066,rot=(0,a,0))
            if clue:
                boss(radial(a,.463,.193 if sign<0 else .258),.039,rot=(0,a,0))
                trim(radial(a,w*.54,y+sign*w*.918),(.043,.055,w*.49),"brass_bright","metal",(0,a,0))
        if clue:
            for cy in (.854,1.186):
                boss(radial(a,.14,cy),.024,.047,rot=(0,a,0))
            trim(radial(a,.339,.603),(.071,.097,.087),"iron_forged","metal",(0,a,0))
        pipe_sweep([radial(a,w*r,y+w*dy) for r,dy in ((.48,-.91),(.79,-.74),(1.061,0),(.79,.74),(.48,.91))],
                   .021,"brass_warm","metal",sides=4)
    for off,r in ((-.91,.54),(-.75,.79),(.75,.79),(.91,.54)):
        ring((0,y+w*off,0),w*r,.03,"brass_bright",8)
    for sign in (-1,1):
        spindle((0,y+sign*w*.97,0),[(-.039,.58*w),(.039,.56*w)],"iron_forged")
    spindle((0,y,0),[(-.93*w,.42*w),(-.61*w,.8*w),(0,w),(.61*w,.8*w),(.93*w,.42*w)],
            "ivory" if clue else "ember_lamp","crystal" if clue else "ember",12,smooth=True)
    spindle((0,y+w,0),[(0,.215),(.095,.126),(.17,.081),(.286,.016)],"brass_warm")
    if clue:
        for i in range(16):
            a=i*TAU/16
            boss(radial(a,.468,.084),.058,.054,"cobble_warm",(0,a,0),"stone",.063)
            boss(radial(a,.288,1.407),.041,.045,rot=(0,a,0))
    return bake_current_model("clueLanternPedestal" if clue else "streetLamp")


def build_sky_ring():
    reset_scene()
    ring((0,0,0),5.2,.163,"brass_warm",48,True,sides=8)
    ring((0,0,.116),5.11,.069,"ivory",40,True,"crystal")
    first=len(parts)
    for r,paint in ((5.48,"iron_forged"),(5.99,"brass_bright")):
        ring((0,0,0),r,.082,paint,40,True)
    for i in range(64):
        a=i*TAU/64
        m=xform_matrix(rotation=(0,0,a))
        def xy(x,y,z):
            return m @ Vector((x,y,z))
        trim(xy(0,6.08,0),(.268,.336,.205),"copper_aged" if i%4 else "brass_bright","metal",(0,0,a))
        boss(xy(0,6.038,.11),.077,.077,"brass_bright",rot=(0,0,a))
        trim(xy(0,5.81 if i%2 else 5.75,.026),(.058,.36 if i%2 else .63,.091),
             "brass_warm","metal",(0,0,a))
        if i%4==0:
            trim(xy(0,5.616,-.079),(.185,.819,.148),"patina","metal",(0,0,a))
            for s in (-1,1):
                boss(xy(.057*s,5.627,.004),.036,.058,rot=(0,0,a))
        if i%8:
            continue
        # Cambered canvas fills the spaces between radial copper spars.
        for side in (-1,1):
            rod(xy(.41*side,5.94,-.10),xy(.68*side-.398,7.32,-.28),.065,"brass_warm","metal")
        for k in range(3):
            def edge(t,side):
                return xy((.41+.27*t)*side-.398*t,5.97+1.33*t,-.10-.18*t+.173*math.sin(math.pi*t))
            t=k/3
            panel([edge(t,-1),edge(t,1),edge(t+1/3,1),edge(t+1/3,-1)],
                  "cloth_cream" if k!=1 else ("cloth_berry" if i%16 else "cloth_teal"))
            rod(edge(t+1/3,-1),edge(t+1/3,1),.04,"rope_hemp","timber",sides=4)
        spindle(xy(0,5.54,.127),[(-.08,.221),(.109,.179)],"iron_dark",rot=(HALF,0,0))
        foliage_puff(xy(0,5.54,.246),(.169,.17,.15),"ember_lamp","ember",seed=i)
        ring(xy(0,5.54,.23),.175,.029,count=8,front=True)
    joint(first,"dial",(0,0,0))
    return bake_current_model("skyChoiceRing")


def build_keeper():
    reset_scene()
    sin, cos, exp = math.sin, math.cos, math.exp

    def sculpt(obj, levels=1, deform=None):
        # Apply the cage before displacing its surface and computing split normals.
        if levels:
            mod = obj.modifiers.new("Silhouette", "SUBSURF")
            mod.subdivision_type = "CATMULL_CLARK"
            mod.levels = mod.render_levels = levels
            src = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
            cage = obj.data
            obj.data = bpy.data.meshes.new_from_object(src)
            obj.modifiers.clear()
            bpy.data.meshes.remove(cage)
        if deform:
            for v in obj.data.vertices:
                deform(v.co)
            obj.data.update()

    def turn(p, profile, paint, steps=12, levels=0, batch="cloth", deform=None, cap=False, rot=(0, 0, 0)):
        obj = lathe_part(profile, paint, batch, xform_matrix(p, rot), steps, cap=cap)
        sculpt(obj, levels, deform)
        return obj

    def roundel(p, radii, paint, levels=1, rot=(0, 0, 0)):
        # Rounded box cage with the radii compensated for Catmull-Clark shrinkage.
        obj = simple_box(p, tuple(v * 2.85 for v in radii), paint, "cloth", rotation=rot)
        sculpt(obj, levels)

    def disc(p, rx, ry, bulge, paint, batch="cloth", steps=12, yaw=0):
        rim = [(rx*cos(TAU*i/steps), ry*sin(TAU*i/steps), 0) for i in range(steps)]
        faces = [(i, (i+1) % steps, steps) for i in range(steps)]
        return register_mesh(rim+[(0, 0, bulge)], faces, paint, batch, True, matrix=xform_matrix(p, (0, yaw, 0)))

    def ribbon(points, width, paint, batch="cloth", axis=(0, 0, 1)):
        pts = [Vector(p) for p in points]
        vs, fs = [], []
        for i, p in enumerate(pts):
            tangent = pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]
            w = width[i] if isinstance(width, tuple) else width
            side = tangent.cross(Vector(axis)).normalized() * (w * .5)
            vs.extend((p-side, p+side))
            if i:
                j = 2*i
                fs.append((j-1, j+1, j, j-2))
        return register_mesh(vs, fs, paint, batch, True)

    def lock(points, radius, paint, resolution=2):
        # Clamped cubic NURBS, swept with a flattened, tapering leaf section.
        curve = bpy.data.curves.new("Silver curl", "CURVE")
        curve.dimensions = "3D"
        curve.resolution_u = resolution
        spline = curve.splines.new("NURBS")
        spline.points.add(len(points)-1)
        for ctrl, p in zip(spline.points, points):
            ctrl.co = (*p, 1)
        spline.order_u = 4
        spline.use_endpoint_u = True
        obj = bpy.data.objects.new("Curl", curve)
        COLLECTION.objects.link(obj)
        src = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        path = [v.co.copy() for v in src.to_mesh().vertices]
        src.to_mesh_clear()
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(curve)
        widths = [radius*(.07 + sin(.42 + 2.72*i/(len(path)-1))**.82)
                  for i in range(len(path))]
        strand = pipe_sweep(path, widths, paint, "cloth", sides=7, cap=False)
        for v in strand.data.vertices:
            c = path[v.index//7]
            radial = Vector((c.x, 0, c.z)).normalized()
            v.co -= radial * ((v.co-c).dot(radial)*.37)
        strand.data.update()

    # Soft boots, gaiters and crossed bootlaces.
    for s in (-1, 1):
        x = s*.123
        turn((x, 0, .043), [(0, .095, .164), (.036, .107, .176), (.108, .104, .168),
                             (.142, .083, .092)], "walnut", 9, 1, cap=True)
        turn((x, 0, .043), [(.006, .097, .166), (.033, .101, .173)], "oak_dark")
        turn((x, 0, 0), [(.088, .09, .101), (.197, .075, .081), (.309, .103, .096)], "cedar_plank")
        turn((x, 0, 0), [(.256, .099, .095), (.294, .113, .107), (.53, .136, .126)], "navy")
        for y, r in ((.133, .092), (.281, .105)):
            turn((x, y, 0), [(-.014, r+.008, r+.007), (.018, r+.012, r+.008)], "oak_dark")
        ribbon([(x+s*.077, .266, .087), (x+s*.077, .299, .089)], .009, "brass_warm")
        for u in (-1, 1):
            ribbon([(x+s*.083, .282+.014*u, .089), (x+s*.044, .282+.014*u, .113)],
                   .008, "brass_warm")
        ribbon([(x+s*.044, .266, .113), (x+s*.044, .298, .113)], .009, "brass_bright")
        disc((x+s*.063, .282, .102), .006, .007, .004, "brass_warm")
        for i in range(3):
            y = .17+i*.035
            for u in (-1, 1):
                disc((x+u*.039, y, .085), .011, .011, .005, "brass_warm", steps=6)
                ribbon([(x+u*.039, y, .089), (x, y+.014, .1), (x-u*.039, y+.027, .09)], .009, "rope_hemp")

    def pleat(p):
        a = math.atan2(p.x/.322, p.z/.24)
        fold = .022*max(0, 1-(p.y-.39)/.44)*(cos(8*a) + .28*sin(16*a))
        p.x += fold*sin(a)
        p.z += fold*cos(a)

    # Full-skirted coat, overlapping front and turned-up lower binding.
    coat = turn((0, 0, 0), [(.368, .351, .26), (.47, .328, .249), (.75, .265, .212),
                      (1.01, .286, .237), (1.16, .316, .19), (1.24, .12, .108)],
         "navy", 12, 1, deform=pleat)
    turn((0, .752, 0), [(-.029, .289, .231), (.029, .286, .229)], "oak_dark")
    for u in (-1, 1):
        ribbon([(u*.042, .72, .234), (u*.042, .784, .234)], .012, "brass_warm")
        ribbon([(-.048, .752+u*.03, .235), (.048, .752+u*.03, .235)], .01, "brass_bright")
    ribbon([(0, .752, .235), (.046, .752, .236)], .01, "brass_warm")
    for s in (-1, 1):
        for i in range(4):
            y = (.494, .592, .69, .856)[i]
            z = (.232, .22, .21, .212)[i]
            disc((s*.062, y, z), .025, .025, .008, "oak_dark", steps=8)
            disc((s*.062, y, z+.006), .02, .02, .009, "brass_bright", steps=10)
            ribbon([(s*.062-.009, y, z+.016), (s*.062+.009, y, z+.016)], .004, "ochre")
    edge = sorted((v.co.copy() for v in coat.data.vertices if v.co.y<.37), key=lambda p:math.atan2(p.x, p.z))
    for i, p in enumerate(edge):
        def hem(t, y):
            v = p.lerp(edge[(i+1) % len(edge)], t) * 1.012
            v.y = y
            return v
        panel([hem(0, .369), hem(1, .369), hem(1, .389), hem(0, .389)], "ochre")
        panel([hem(.12, .397), hem(.5, .428), hem(.88, .397)], "sea")
    turn((0, 1.16, 0), [(0, .121, .122), (.139, .114, .107)], "skin")

    # Two independent scalloped capes. Binding and gilt embroidery share the hem's wind mask.
    first = len(parts)
    for layer, paint in enumerate(("wine", "cloth_berry")):
        def cape(a, t, offset=0):
            wave = cos(12*a + .32*layer)
            r = (.01*wave + .005*sin(6*a))*t + offset
            w = .136 + (.283 - layer*.042)*sin(1.37*t) + layer*.018
            d = .139 + (.139 - layer*.01)*sin(1.37*t) + layer*.021
            y = 1.259 + layer*.017 - (.257 - .087*layer)*t**1.48 - wave*.019*t**2 + .044*sin(a)**4*t
            return ((w+r)*sin(a), y, (d+r)*cos(a))
        for band, color in (([0, .34, .68, .94], paint), ([.94, 1], "brass_warm")):
            vs = [cape(i*TAU/48, t) for t in band for i in range(48)]
            fs = []
            for row in range(len(band)-1):
                for i in range(48):
                    j = row*48+i
                    k = row*48+(i+1)%48
                    fs.append((j, j+48, k+48, k))
            register_mesh(vs, fs, color, "cape", True)
        for i in range(12):
            a = (TAU*i - .32*layer)/12
            for s in (-1, 1):
                panel([cape(a, .89, .004), cape(a+s*.064, .79, .005),
                       cape(a+s*.115, .763, .005), cape(a+s*.065, .861, .005)], "ochre", "cape")
            panel([cape(a-.038, .74, .005), cape(a, .625, .007),
                   cape(a+.038, .74, .005), cape(a, .82, .006)], "ivory", "cape")
    joint(first, "capeHem", (0, 1.25, 0))
    disc((0, 1.12, .296), .043, .048, .012, "brass_bright")
    disc((0, 1.12, .305), .028, .035, .011, "patina")

    # Shoulder strap and saddle stitching, leather bellows bag and wax-sealed mail.
    strap = [(-.185, 1.054, .197), (-.088, .968, .262),
             (.045, .865, .258), (.193, .742, .229)]
    ribbon(strap, .069, "cedar_plank")
    for a, b in zip(strap, strap[1:]):
        for i in range(4):
            for s in (-1, 1):
                stitch = Vector((s*.016, s*.019, .003))
                ribbon([Vector(a).lerp(Vector(b), u)+stitch for u in ((i+.12)/4, (i+.72)/4)], .005, "rope_hemp")
    bx = .249
    for z, color in ((.163, "oak_beam"), (.263, "cedar_plank")):
        bag = chamfer_box((bx, .622, z), (.372, .309, .103), color, "cloth", .029)
        if color == "cedar_plank":
            sculpt(bag)
    ribbon([(.078, .688, .317), (.121, .678, .318), (.252, .667, .319),
            (.389, .678, .318), (.42, .688, .317)], .014, "oak_beam")
    for i in range(10):
        x = .113+i*.028
        ribbon([(x, .492, .314), (x+.016, .492, .314)], .005, "rope_hemp")
    for i, s in enumerate((-1, 1)):
        x = bx+s*.026
        trim((x, .785+i*.044, .224+i*.033), (.203, .156, .013),
             "sack_linen" if i == 0 else "ivory", "cloth", (0, 0, -.125*s))
    panel([(.185, .91, .265), (.288, .804, .266), (.385, .887, .265)], "sack_linen")
    disc((.285, .825, .269), .032, .033, .013, "book_crimson")
    disc((.285, .825, .281), .018, .018, .006, "geranium_red")
    ribbon([(.274, .818, .289), (.286, .834, .29), (.297, .818, .289)], .005, "brass_warm")
    for s in (-1, 1):
        x = bx+s*.099
        ribbon([(x, .756, .311), (x, .669, .321), (x, .551, .32), (x, .516, .315)], .047, "pine_warm")
        for u in (-1, 1):
            ribbon([(x+.034*u, .576, .324), (x+.034*u, .641, .325)], .011, "brass_bright")
            ribbon([(x-.04, .608+.031*u, .325), (x+.04, .608+.031*u, .325)], .011, "brass_warm")
        for i in range(3):
            disc((x, .544+.03*i, .326), .0075, .0075, .002, "oak_dark", steps=8)
        disc((x, .705, .32), .016, .016, .008, "brass_warm")
    for i in range(11):
        x = bx-.142+i*.027
        ribbon([(x, .679, .327), (x+.016, .679, .327)], .005, "rope_hemp")

    first = len(parts)

    def shape_face(p):
        # Continuous eye beds, plump malar pads, nose bridge and round tip.
        if p.z <= 0:
            return
        x, y = abs(p.x), p.y
        def bell(dx, dy, w, h):
            return exp(-.5*(((x-dx)/w)**2 + ((y-dy)/h)**2))
        p.z += (.019*bell(.119, -.044, .044, .04) - .021*bell(.081, .027, .046, .036)
                + .018*bell(0, .009, .028, .068) + .056*bell(0, -.028, .036, .029))

    turn((0, 1.424, 0), [(-.216, .053, .061), (-.129, .206, .186), (-.014, .246, .22),
                          (.104, .224, .217), (.212, .088, .102)],
         "skin", 10, 2, deform=shape_face, cap=True)
    for s in (-1, 1):
        roundel((s*.211, 1.425, .003), (.044, .065, .049), "skin")
        disc((s*.224, 1.421, .045), .022, .037, .008, "rose")
        for i in range(6):
            a = 1.03 + i*.378
            lock([(s*r*sin(a+da), y-.038*i/5, d*cos(a+da))
                  for da, y, r, d in ((-.17, 1.546, .19, .195), (.094, 1.507, .238, .197),
                                      (.23, 1.41, .232, .19), (.03, 1.36, .204, .169))],
                 .054, "silver" if i%2 else "hair", 2 if i<2 else 1)
        # Warm, inset eye with two corneal glints, rim shadow and silvery brows.
        ex = s*.081
        disc((ex, 1.448, .181), .048, .037, .013, "ivory", yaw=s*.33, steps=16)
        disc((ex, 1.45, .197), .028, .031, -.004, "ink", yaw=s*.22)
        disc((ex, 1.448, .198), .024, .026, .004, "fir", yaw=s*.22)
        disc((ex-.002, 1.453, .205), .017, .022, .003, "ink", yaw=s*.22)
        disc((ex-.008, 1.463, .211), .009, .009, .003, "pearl", "glint", 9)
        disc((ex+.009, 1.441, .211), .0045, .0045, .002, "pearl", "glint", 8)
        for u, color in ((1, "ink"), (-1, "rose")):
            ribbon([(s*(.081+.046*cos(TAU*i/24)), 1.448+u*.036*sin(TAU*i/24), .188-.016*cos(TAU*i/24))
                    for i in range(13)], .009 if u>0 else .006, color)
        lock([(s*.025, 1.511, .192), (s*.075, 1.551, .185), (s*.121, 1.526, .154),
              (s*.148, 1.506, .134)], .018, "silver")
        ring((s*.085, 1.444, .243), .066, .0057, "brass_bright", 20, True, "cloth", 7)
        disc((s*.085, 1.444, .242), .065, .065, .007, "glass", "lens", 20)
        ribbon([(s*.085-.049, 1.453, .247), (s*.085-.043, 1.475, .248),
                (s*.085-.02, 1.493, .247)], (.002, .005, .002), "pearl", "glint")
        pipe_sweep([(s*.148, 1.444, .243), (s*.196, 1.461, .175), (s*.223, 1.465, .015)],
                   .0058, "brass_bright", "cloth", 8, cap=False)
        # Interleaved tiers of a handlebar moustache with turned-up tapered ends.
        for i in range(4):
            lock([(s*.006, 1.369-.005*i, .224), (s*.044, 1.391-.012*i, .274-i*.007),
                  (s*.076, 1.319-.012*i, .265-i*.008), (s*(.148-.009*i), 1.317-.009*i, .188-i*.007),
                  (s*(.177-.011*i), 1.369-.012*i, .158)], .023, "silver" if i%2==0 else "hair")
    lock([(-.027, 1.367, .219), (-.016, 1.365, .251), (.021, 1.365, .248),
          (.028, 1.348, .218)], .019, "silver")
    ribbon([(.047*cos(TAU*i/20), 1.325-.022*sin(TAU*i/20), .19)
            for i in range(11)], .012, "wine")
    pipe_sweep([(-.025, 1.45, .245), (0, 1.473, .248), (.025, 1.45, .245)], .0057,
               "brass_warm", "cloth", 8, cap=False)

    # Peaked postal cap. Winged letter cockade and short brim above the spectacles.
    turn((0, 0, 0), [(1.513, .206, .184), (1.568, .236, .226), (1.683, .293, .258),
                      (1.728, .191, .174), (1.74, .068, .068)], "sea", 10, 1, cap=True)
    turn((0, 0, 0), [(1.54, .222, .205), (1.589, .246, .228)], "navy")
    turn((0, 0, 0), [(1.578, .249, .23), (1.59, .25, .234)], "ochre")
    for i in range(24):
        ribbon([(.24*sin(a), 1.566, .222*cos(a)) for a in ((i+.18)*TAU/24, (i+.76)*TAU/24)],
               .006, "brass_warm", axis=(sin(i*TAU/24), 0, cos(i*TAU/24)))
    roundel((0, 1.548, .16), (.208, .018, .133), "oak_dark", levels=2, rot=(-.051, 0, 0))
    disc((0, 1.631, .244), .048, .052, .012, "brass_bright")
    disc((0, 1.631, .255), .034, .038, .006, "patina")
    panel([(-.025, 1.617, .263), (.025, 1.617, .263), (.025, 1.645, .263), (-.025, 1.645, .263)], "ivory")
    ribbon([(-.025, 1.645, .265), (0, 1.626, .266), (.025, 1.645, .265)], .0045, "ochre")
    for s in (-1, 1):
        for i in range(3):
            y = 1.607 + .018*i
            ribbon([(s*.034, y, .248), (s*.082, y+.01, .239), (s*(.103+.012*i), y+.031, .222)],
                   (.012, .012, .003), "brass_bright")
    joint(first, "head", (0, 1.225, 0))

    # Sockets hidden inside the shoulder cape and the elbow cuffs.
    elbow_l = (-.409, .877, .098)
    elbow_r = (.427, .909, .126)
    for s, elbow, key, fore, wrist in (
        (-1, elbow_l, "left", "grip", (-.53, 1.013, .298)),
        (1, elbow_r, "right", "wave", (.519, 1.211, .196)),
    ):
        shoulder = (s*.231, 1.085, .008)
        first = len(parts)
        roundel(shoulder, (.124, .112, .121), "sea")
        sleeve = pipe_sweep([shoulder, (s*.333, .997, .027), elbow], [.102, .103, .096],
                            "sea", "cloth")
        sculpt(sleeve)
        roundel(elbow, (.114, .112, .11), "navy", levels=2)
        joint(first, key, shoulder)
        first = len(parts)
        axis = Vector(wrist)-Vector(elbow)
        def along(t):
            return Vector(elbow) + axis*t
        forearm = pipe_sweep([along(t) for t in (-.12, .18, .52, .94, 1.06)],
                             [.074, .108, .096, .071, .052], "navy", "cloth", 7, cap=False)
        sculpt(forearm)
        for u, v, r, color in ((.673, .89, .088, "wine"), (.68, .72, .092, "ochre"),
                               (.86, .9, .084, "brass_warm")):
            pipe_sweep([along(u), along(v)], [r, r-.005], color, "cloth", 8, cap=False)
        # The fleshy thumb pad is seated in the palm.
        if s > 0:
            roundel((.531, 1.264, .204), (.071, .086, .044), "skin", levels=2)
            roundel((.492, 1.256, .225), (.035, .045, .031), "skin")
            fingers = [[(.492, 1.25, .216), (.462, 1.276, .238), (.439, 1.313, .251), (.441, 1.32, .252)]]
            for i, h in enumerate((.091, .105, .094, .072)):
                x, dx = .486+i*.031, (i-1.42)*.016
                fingers.append([(x+dx*t, 1.3+h*t, z)
                                for t, z in ((0, .205), (.53, .203), (.92, .218), (1, .225))])
        else:
            roundel((-.537, 1.024, .323), (.075, .063, .05), "skin", levels=2)
            roundel((-.493, 1.033, .33), (.037, .044, .032), "skin")
            fingers = [[(-.498, 1.035, .32), (-.479, 1.055, .355), (-.49, 1.032, .391), (-.51, 1.02, .39)]]
            for i in range(4):
                x = -.59+i*.029
                fingers.append([(x, 1.051, .331), (x, 1.064, .373), (x, 1.001, .387), (x, .99, .35)])
        for i, finger in enumerate(fingers):
            r = (.024, .018, .018, .017, .016)[i]
            obj = pipe_sweep(finger, [r*1.12, r*1.08, r, r*.4], "skin", "cloth", 4)
            sculpt(obj)
        joint(first, fore, elbow)

    first = len(parts)
    lx, lz = -.544, .355
    ring((lx, .925, lz), .1, .009, "iron_forged", 12, True, "cloth", 7)
    turn((lx, 0, lz), [(.534, .098, .098), (.636, .118, .118), (.768, .094, .094)],
         "ember_lamp", 6, batch="ember")
    for y, r, h in ((.508, .131, .052), (.756, .139, .069)):
        turn((lx, y, lz), [(0, r, r), (.015, r+.004, r+.004), (h, .078, .078)], "iron_forged", 6, cap=True)
        turn((lx, y, lz), [(.006, r+.007, r+.007), (.021, r+.006, r+.006)], "brass_warm", 6)
    turn((lx, .809, lz), [(0, .06, .06), (.057, .025, .025)], "brass_warm", 9, cap=True)
    for i in range(6):
        a = i*TAU/6
        x, z = lx+.123*cos(a), lz+.123*sin(a)
        rod((x, .518, z), (x, .763, z), .011, "brass_bright", "cloth", sides=7)
        for y in (.553, .739):
            # Copper ferrules open on the hidden side against the glass.
            angles = [a + j*.82 for j in range(-2, 3)]
            register_mesh([(x+.017*cos(t), y+h, z+.017*sin(t))
                           for h in (-.014, .014) for t in angles],
                          [(j, j+5, j+6, j+1) for j in range(4)], "copper_aged", "cloth", True)
    joint(first, "lantern", (lx, 1.025, lz))

    for obj, paint, *_ in parts:
        obj.data.shade_smooth()
        obj.data.set_sharp_from_angle(angle=math.radians(110 if paint == "skin" else 52))
        obj.data.update()
    return bake_current_model("plazaKeeperNpc")


def build_tree(pine):
    reset_scene()
    rng=random.Random(730 if pine else 741)
    path=[(0,-.26,0),(-.093,.65,.09),(.101,1.28,-.035),(-.099,2.15,.12),(.038,3.18,0)]
    pipe_sweep(path,[.315,.246,.21,.14,.065],"oak_beam","timber",sides=8,smooth=False)
    for i in range(6):
        a=i*TAU/6
        rod((-.042,.54,.046),radial(a,.63,-.046),.137,"oak_beam","timber",.058,5)
    # A tier of five hanging sprays per whorl, or five forked oak boughs.
    for i in range(5):
        a=i*GOLDEN_ANGLE
        if pine:
            h=1.07+i*.526
            r=1.13-.18*i
            for j in range(5):
                u=a+j*TAU/5
                root=Vector((.055*math.cos(i*2),h+.26,.049))
                tip=Vector(radial(u,r*.92,h+rng.uniform(-.16,.06)))
                rod(root,tip,.069,"oak_beam","timber",.023,4)
                foliage_puff(root.lerp(tip,.585),(.521*r,.325+.307*r,.541*r),
                             ("pine","fir","leaf_deep")[(i+j)%3],shade=.856+.045*i,seed=i*5+j)["spray"]=True
                if j%2==0:
                    foliage_puff(tip,(.246*r,.30,.256*r),"fir",seed=j*4+i)
        else:
            fork=Vector(radial(a,.84,1.75+.227*i))
            pipe_sweep([path[1+i%2],radial(a,.475,1.54+.131*i),fork],[.173,.127,.087],
                       "cedar_plank","timber",sides=5)
            for j in (-1,0,1):
                tip=Vector(radial(a+.44*j,1.29+.149*abs(j),2.28+i*.193+.243*(1-abs(j))))
                rod(fork,tip,.082,"oak_beam","timber",.035,4)
                foliage_puff(tip,(.854,.786,.837),("leaf_fresh","leaf_deep","apple")[(i+j)%3],seed=5*i+j)["spray"]=True
                foliage_puff(tip+Vector((.16,.487,.212)),(.519,.481,.528),"leaf_fresh",shade=1.14,seed=i*5+j)
                if j:
                    foliage_puff(tip+Vector(radial(a,.46,-.44)),(.44,.406,.421),"leaf_deep",seed=j*i)
    foliage_puff((0,3.47,0),(.452,.989,.432) if pine else (1.04,.92,.96),"fir" if pine else "apple",seed=5)["spray"]=True
    return bake_current_model("pineTree" if pine else "oakTree")


def build_fence():
    reset_scene()
    for s in (-1,1):
        x=s*1.104
        for i in range(4):
            trim((x,.104+i*.237,0),(.35-.014*i,.232,.416-.014*i),
                 ("cobble_dark","cobble_warm","stone_trim","cobble_cool")[i],"stone",(0,.068*s*(-1)**i,0))
        bevel_beam_box((.417,.145,.486),"stone_trim","stone",.049,matrix=xform_matrix((x,.98,0)))
        spindle((x,1.05,0),[(0,.115),(.059,.08),(.14,.016)],"copper_aged",steps=6)
        for u in (-1,1):
            for h in (.35,.782):
                trim((x-s*.19,h,u*.092),(.125,.194,.035),"iron_forged","metal")
                boss((x-s*.19,h,u*.11),.033,rot=(0,0 if u>0 else math.pi,0))
        for k in range(3):
            foliage_puff((x+.086*(k-1),1.061,.172),(.071,.054,.068),"moss_olive",seed=k)
    for h in (.35,.782):
        trim((0,h,0),(1.964,.143,.143),"cedar_plank")
    for s in (-1,1):
        trim((0,.565,.066*s),(1.837,.076,.061),"oak_beam",rot=(0,0,s*.236))
        for i in range(3):
            rod((s*.72+.035*i,.242,0),(s*.72+.035*i,.892,0),.021,"rope_hemp",sides=4)
    return bake_current_model("stoneTimberFence")


def build_pier():
    reset_scene()
    # Origin at the water line, deck runs out along local +Z.
    for s in (-1,1):
        trim((s*.565,.251,2.43),(.164,.174,5.57),"oak_dark")
        for i in range(4):
            z=i*1.61+.081
            x=.898*s
            spindle((x,0,z),[(-1.36,.134),(.32,.125),(.832,.107)],"oak_beam","timber")
            spindle((x,.815,z),[(0,.136),(.061,.114)],"brass_warm")
            for k in range(3):
                spindle((x,.58+.047*k,z),[(0,.135),(.039,.135)],"rope_hemp","timber",6)
            if i and (s<0 or i<2):
                pipe_sweep([(x,.639,z-1.609),(x,.522,z-1.16),(x,.461,z-.805),(x,.523,z-.42),
                            (x,.64,z)],.029,"rope_hemp","timber",sides=4)
    for i in range(21):
        z=-.22+i*.26
        trim((0,.364,z),(1.686+.041*math.sin(i*7),.119,.247),
             ("pine_warm","cedar_plank","cedar_plank")[i%3],rot=(0,.009*math.sin(i*3),0))
        for s in (-1,1):
            boss((.575*s,.425,z),.029,.033,"iron_forged",(-HALF,0,0))
    # Measured hull stations. The keel, bent frames and lapstrakes are distinct solids.
    bx,bz=2.042,3.22
    def station(i,level,side):
        t=i/5
        w=.75*(1-.944*t*t)
        return (bx+side*w*(.12+.88*math.sqrt(level)), -.184+.732*level+t*t*.224,bz+1.96*t)
    pipe_sweep([station(i,0,0) for i in range(-5,6)],.075,"oak_dark","timber",sides=5)
    for i in range(-5,6):
        rib=[station(i,u,s) for s,u in ((-1,1),(-1,.54),(-1,.23),(0,0),(1,.23),(1,.54),(1,1))]
        pipe_sweep(rib,.043,"pine_warm","timber",sides=4)
        if abs(i) in (0,3):
            trim((bx,.399,bz+i*.392),(1.329*(1-.035*i*i),.067,.276),"pine_warm")
    for s in (-1,1):
        pipe_sweep([station(i,1,s) for i in range(-5,6)],.056,"oak_beam","timber",sides=5)
        for i in range(-5,5):
            for j in range(4):
                u,v=j/4,(j+1)/4
                pts=[station(i,u,s),station(i+1,u,s),station(i+1,v,s),station(i,v,s)]
                panel(pts if s<0 else pts[::-1],("walnut","cedar_plank","pine_warm","sea")[j])
        for i in range(-4,5):
            p=Vector(station(i,.897,s))
            boss(p,.033,.033,"brass_warm",(0,s*HALF,0))
        rod((bx+s*.407,.478,bz-1.25),(bx-s*.494,.487,bz+.766),.039,"cedar_plank")
        trim((bx-s*.551,.492,bz+.884),(.172,.063,.491),"pine_warm",rot=(0,-s*.389,0))
        spindle((bx,.448,bz+s*1.925),[(-.41,.065),(.407,.077)],"oak_dark","timber",6)
        pipe_sweep([(bx,.789,bz+s*1.925),(1.59,.548,bz+s*1.901),(1.206,.498,bz+s*1.831),
                    (.898,.628,3.301+s*1.61)],.031,"rope_hemp","timber",sides=5)
    return bake_current_model("lakesidePierBoat")


def build_windmill():
    reset_scene()
    spindle((0,0,0),[(-.26,2.04),(5.83,1.487)],"cobble_cool","stone",12)
    for i in range(12):
        r=2.052-i*.044
        for j in range(14):
            a=(j+.5*(i%2))*TAU/14
            if i<4 and min(abs(a),abs(TAU-a))<.34:
                continue
            if 6<=i<=7 and min(abs(a),abs(TAU-a))<.27:
                continue
            # Faceted masonry with recessed bed joints and alternating stretchers.
            trim(radial(a,r-.083,.162+i*.473),(r*.43,.455,.175),
                 ("stone_trim","cobble_light","cobble_cool","cobble_warm")[(j*3+i)%4],
                 "stone",(0,a,0))
    for h,r in ((.072,2.099),(2.459,1.874),(5.68,1.698)):
        spindle((0,h,0),[(-.087,r),(.079,r)],"oak_dark","timber",12)
    for i in range(6):
        trim((-.469+i*.188,.894,2.021),(.177,1.781,.134),"cedar_plank")
    for h in (.41,1.34):
        trim((0,h,2.095),(1.048,.097,.06),"iron_forged","metal")
        for i in range(5):
            boss((i*.216-.432,h,2.129),.041)
    for i in range(4):
        a=i*HALF
        trim(radial(a,1.806,3.225),(.573,.872,.117),"ember_warm","ember",(0,a,0))
        for k in (-1,0,1):
            p=Vector(radial(a,1.895,3.225))
            trim(p+Vector((.32*k*math.cos(a),0,-.32*k*math.sin(a))),(.061,.992,.083),"oak_dark","timber",(0,a,0))
            trim(p+Vector((0,.466*k,0)),(.784,.069,.086),"oak_beam","timber",(0,a,0))
    for i in range(6):
        h=5.79+i*.366
        r=2.02-i*.31
        spindle((0,h,0),[(0,r),(.09,r),(.488,r-.364)],"mill_slate" if i%2 else "patina","roof",12)
    spindle((0,8.06,0),[(0,.197),(.215,.12),(.594,.016)],"brass_warm")
    hub=(0,5.403,2.427)
    spindle(hub,[(-1.1,.177),(.146,.172)],"iron_dark",rot=(HALF,0,0))
    first=len(parts)
    for i in range(4):
        a=i*HALF
        m=xform_matrix(hub,(0,0,a))
        def local(x,y,z=0):
            return m @ Vector((x,y,z))
        trim(local(0,2.136),(.143,4.215,.144),"oak_beam","timber",(0,0,a))
        trim(local(.943,2.66),(.061,3.095,.074),"cedar_plank","timber",(0,0,a))
        for k in range(7):
            y=1.216+k*.482
            trim(local(.448,y,.016),(1.186,.062,.067),"pine_warm","timber",(0,0,a))
            for x in (0,.943):
                boss(local(x,y,.078),.038,rot=(0,0,a))
            if k<6:
                panel([local(.069,y),local(.939,y,.053),local(.939,y+.47,.059),local(.069,y+.47)],
                      "cloth_cream" if k!=4 else "cloth_berry")
    spindle(hub,[(-.098,.305),(.171,.378),(.268,.243)],"copper_aged",rot=(HALF,0,0))
    ring((0,hub[1],hub[2]+.17),.369,.044,count=12,front=True)
    joint(first,"sails",hub)
    return bake_current_model("hillWindmill")


def build_signpost():
    reset_scene()
    spindle((0,0,0),[(-.16,.236),(.22,.232),(.37,.159)],"cobble_warm","stone")
    bevel_beam_box((.179,2.363,.192),"oak_beam","timber",matrix=xform_matrix((0,1.179,0)))
    for y in (.34,1.046,2.246):
        trim((0,y,0),(.228,.086,.223),"iron_forged","metal")
        boss((0,y,.113),.034)
    spindle((0,2.284,0),[(0,.164),(.07,.163),(.234,.027)],"copper_aged")
    for s in (-1,1):
        y=1.626+s*.296
        for i in range(3):
            trim((-.139*s,y+.133*(i-1),.14),(1.524,.126,.114),"pine_warm" if s==1 else "sea")
        for j in (-1,1):
            trim((.733*s,y+.109*j,.153),(.55,.118,.14),"oak_beam",rot=(0,0,-j*s*.62))
            trim((-.784*s,y+.217*j,.146),(.264,.039,.142),"copper_aged","metal")
            trim((j*.084,y,.203),(.058,.455,.039),"iron_forged","metal")
            for k in (-1,1):
                boss((j*.084,y+.152*k,.223),.028)
            for k in range(3):
                trim((s*(.263+.128*k),y+j*.05,.212),(.032,.142,.024),"ivory","timber",(0,0,j*s*.61))
        boss((-.503*s,y,.202),.162,.15,"brass_bright")
        boss((-.503*s,y,.301),.066,.067,"patina")
    return bake_current_model("wayfindingSign")


# Match forbidden strings in both streams without including them in source text.
FORBIDDEN = re.compile(r"AKIA|AIza|sk-|gh[p]_|github_pat_|/(?i:Users|home)/|(?i:" +
                       "|".join(bytes.fromhex(s).decode("ascii") for s in
                                ("686f776c", "676869626c69", "63616c6369666572",
                                 "6d6979617a616b69", "6d6172696f", "6e696e74656e646f")) + ")")


def encode_stream(raw):
    # Restart at the colliding byte, keeping both geometry buffers lossless.
    original = raw
    chunks=[]
    while raw:
        text=base64.b64encode(raw).decode("ascii")
        hit=FORBIDDEN.search(text)
        if not hit:
            chunks.append(text)
            break
        offset=hit.start()//4*3
        if offset:
            chunks.append(text[:offset//3*4])
        chunks.append(base64.b64encode(raw[offset:offset+1]).decode("ascii"))
        raw=raw[offset+1:]
    assert chunks and all(not FORBIDDEN.search(s) for s in chunks)
    assert b"".join(base64.b64decode(s, validate=True) for s in chunks) == original
    return chunks[0] if len(chunks)==1 else chunks


def pack_batch(vertices, indices):
    assert 0 < len(vertices) <= 60000 and len(indices)%3 == 0
    assert min(indices)>=0 and max(indices)<len(vertices)
    return encode_stream(b"".join(vertices)), encode_stream(struct.pack(f"<{len(indices)}H", *indices))


def encode_batches(groups):
    encoded={}
    total=tris=largest=0
    for name,faces in groups.items():
        lookup={}
        indices=[]
        chunk=0
        for face in faces:
            if len(lookup)+sum(v not in lookup for v in face)>60000:
                encoded[f"{name}_{chunk}"]=pack_batch(lookup,indices)
                total+=len(lookup)
                largest=max(largest,len(lookup))
                lookup,indices={},[]
                chunk+=1
            for v in face:
                indices.append(lookup.setdefault(v,len(lookup)))
            tris+=1
        if indices:
            encoded[name if chunk==0 else f"{name}_{chunk}"]=pack_batch(lookup,indices)
            total+=len(lookup)
            largest=max(largest,len(lookup))
    return encoded,total,tris,largest


def reduce_batch(faces, ratio):
    # Collapse connected edges offline. Material, joint and baked colour boundaries stay local.
    if len(faces)<12:
        return faces
    points,colors,triangles=[],[],[]
    lookup={}
    for face in faces:
        ids=[]
        for v in face:
            key=v[:6]
            if key not in lookup:
                lookup[key]=len(points)
                points.append(tuple(c/POSITION_SCALE for c in struct.unpack("<3h",key)))
                colors.append([0,0,0,0])
            idx=lookup[key]
            for k in range(3):
                colors[idx][k]+=v[9+k]
            colors[idx][3]+=1
            ids.append(idx)
        if len(set(ids))==3:
            triangles.append(ids)
    geo=bpy.data.meshes.new("Distance")
    geo.from_pydata(points,[],triangles)
    geo.update()
    color=geo.color_attributes.new(name="Light",type="FLOAT_COLOR",domain="POINT")
    for c,(r,g,b,n) in zip(color.data,colors):
        c.color=(r/(255*n),g/(255*n),b/(255*n),1)
    obj=bpy.data.objects.new("Distance",geo)
    COLLECTION.objects.link(obj)
    mod=obj.modifiers.new("Reduce","DECIMATE")
    mod.ratio=ratio
    mod.use_collapse_triangulate=True
    src=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    low=src.to_mesh()
    low.calc_loop_triangles()
    color=low.color_attributes["Light"].data
    out=[]
    for t in low.loop_triangles:
        face=[]
        for vi in t.vertices:
            p=low.vertices[vi].co
            rgb=color[vi].color
            face.append(struct.pack("<3h3b3B",*(round(x*POSITION_SCALE) for x in p),
                                    *(round(x*127) for x in t.normal),
                                    *(max(0,min(255,round(x*255))) for x in rgb[:3])))
        if len({v[:6] for v in face})==3:
            out.append(tuple(face))
    src.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(geo)
    return out or faces


def bake_current_model(model_name):
    keeper = model_name == "plazaKeeperNpc"
    scale = 2048 if keeper else POSITION_SCALE
    t_start = time.perf_counter()
    deps = bpy.context.evaluated_depsgraph_get()

    solid_points = []
    solid_tris = []
    for obj, _paint, batch, _shade, _ef in parts:
        if batch not in SOLID_BATCHES:
            continue
        src = obj.evaluated_get(deps)
        mesh = src.to_mesh()
        mesh.calc_loop_triangles()
        first = len(solid_points)
        mat = src.matrix_world
        solid_points.extend(mat @ v.co for v in mesh.vertices)
        solid_tris.extend(tuple(first + idx for idx in tri.vertices) for tri in mesh.loop_triangles)
        src.to_mesh_clear()

    occluders = BVHTree.FromPolygons(solid_points, solid_tris, all_triangles=True) if solid_tris else None
    ray_limit = 0.92
    sky_limit = 2.45
    ao_cache = {}

    def sample_ao_and_shelter(p, n):
        if occluders is None:
            return (1.0, 0.0)
        key = (
            round(p.x * 52), round(p.y * 52), round(p.z * 52),
            round(n.x * 16), round(n.y * 16), round(n.z * 16),
        )
        cached = ao_cache.get(key)
        if cached is not None:
            return cached

        origin = p + n * 0.016
        t = n.orthogonal().normalized()
        b = n.cross(t)
        occ = 0.0
        sky_blocked = 0.0
        sky_weight = 0.0
        for rx, ry, rz in HEMI_RAYS:
            ray = t * rx + b * ry + n * rz
            _loc, _nrm, _idx, dist = occluders.ray_cast(origin, ray, ray_limit)
            if dist is not None:
                falloff = 1.0 - dist / ray_limit
                occ += falloff * falloff
            if ray.y > 0.35:
                sky_weight += ray.y
                _sl, _sn, _si, sdist = occluders.ray_cast(origin, ray, sky_limit)
                if sdist is not None:
                    sky_blocked += ray.y * (1.0 - sdist / sky_limit)

        ao = max(0.26, 1.0 - (occ / 24.0) * 0.85)
        shelter = (sky_blocked / sky_weight) if sky_weight > 1e-4 else 0.45
        res = (ao, shelter)
        ao_cache[key] = res
        return res

    def bake_color(p, n, paint, batch, shade, ao, shelter, wear):
        r, g, b = LINEAR_PALETTE[paint]
        x, y, z = p.x, p.y, p.z

        if keeper and batch != "ember":
            if batch in ("lens", "glint"):
                return [round(c*255) for c in (r, g, b)]
            if paint == "skin" and z > 0.1:
                d2 = (abs(x)-.119)**2 + (y-1.397)**2 + (z-.165)**2
                t = .42 * math.exp(-d2 / (2*.045**2))
                r, g, b = [v + t*(c-v) for v, c in zip((r, g, b), LINEAR_PALETTE["blush"])]
            factor = shade * max(.58, ao)
            return [max(0, min(255, round(c*factor*255))) for c in (r,g,b)]
        if batch == "ember":
            pulse = 0.92 + 0.10 * math.sin(x * 11.0 + z * 9.0 + y * 7.0)
            return [max(0, min(255, round(ch * shade * pulse * (0.74 + 0.26 * ao) * 255))) for ch in (r, g, b)]

        grain = math.sin(x * 13.1 + z * 8.7) * math.cos(y * 15.3 - x * 6.4)
        streak = 0.55 * math.sin(x * 14.8 + z * 13.7) + 0.30 * math.sin(x * 31.2 - z * 27.5) + 0.15 * math.cos(x * 7.1 + z * 6.3)
        verticality = max(0.0, 1.0 - abs(n.y))
        drip = max(0.0, streak) * verticality * (0.32 + 0.68 * shelter)
        ground_damp = max(0.0, 1.0 - max(0.0, y) * 0.85)
        grime = 1.0 - drip * 0.16 - ground_damp * 0.10

        if batch == "metal":
            polish = wear * (0.16 + 0.08 * (1.0 - shelter))
            r = min(1.0, r * (1.0 + polish * 0.52) + polish * 0.05)
            g = min(1.0, g * (1.0 + polish * 0.48) + polish * 0.04)
            b = min(1.0, b * (1.0 + polish * 0.38) + polish * 0.025)
            if paint == "copper_aged":
                pat = max(0.0, (1.0 - ao) * 0.52 + drip * 0.35 - wear * 0.30) * 0.48
                pr, pg, pb = LINEAR_PALETTE["patina"]
                r = r * (1.0 - pat) + pr * pat
                g = g * (1.0 - pat) + pg * pat
                b = b * (1.0 - pat) + pb * pat
        elif batch == "roof":
            # Subtle mossy crevice tint + crisp sunlit bevel edge highlight on every roof tile
            moss_amt = max(0.0, drip * 0.30 + (1.0 - ao) * 0.32 - wear * 0.28) * 0.26
            mr, mg, mb = LINEAR_PALETTE["moss_olive"]
            r = min(1.0, r * (1.0 - moss_amt) + mr * moss_amt + wear * 0.045)
            g = min(1.0, g * (1.0 - moss_amt) + mg * moss_amt + wear * 0.046)
            b = min(1.0, b * (1.0 - moss_amt) + mb * moss_amt + wear * 0.040)
        elif batch == "stone":
            moss_amt = max(0.0, ground_damp * 0.36 + (1.0 - ao) * 0.24 - wear * 0.20) * 0.32
            mr, mg, mb = LINEAR_PALETTE["moss_olive"]
            r = min(1.0, r * (1.0 - moss_amt) + mr * moss_amt + wear * 0.036)
            g = min(1.0, g * (1.0 - moss_amt) + mg * moss_amt + wear * 0.035)
            b = min(1.0, b * (1.0 - moss_amt) + mb * moss_amt + wear * 0.028)
        else:
            r = min(1.0, r + wear * 0.030)
            g = min(1.0, g + wear * 0.025)
            b = min(1.0, b + wear * 0.018)

        sky_lift = 0.94 + 0.08 * max(0.0, n.y) + grain * 0.04
        factor = ao * grime * sky_lift * shade
        return [
            max(0, min(255, round(r * factor * 255))),
            max(0, min(255, round(g * factor * 255))),
            max(0, min(255, round(b * factor * 255))),
        ]

    batches = {}
    silhouette = {}
    seen=set()
    for obj, paint, batch, shade, edge_flags in parts:
        src = obj.evaluated_get(deps)
        mesh = src.to_mesh()
        mesh.calc_loop_triangles()
        mat = src.matrix_world
        n_mat = mat.to_3x3().inverted_safe().transposed()
        target=batch+("_"+obj["joint"] if "joint" in obj else "")
        tri_list=batches.setdefault(target,[])
        start=len(tri_list)
        assert len(mesh.loop_triangles)>0
        signature=tuple(sorted(tuple(round(v*1024) for v in mat @ pt.co) for pt in mesh.vertices))
        assert signature not in seen,(model_name,obj.name,"duplicate")
        seen.add(signature)
        if model_name=="astrolabeBoiler":
            assert max(p[1] for p in signature)<=1536

        v_norm_sum = [Vector((0.0, 0.0, 0.0)) for _ in range(len(mesh.vertices))]
        v_norm_cnt = [0] * len(mesh.vertices)
        for loop_idx, loop in enumerate(mesh.loops):
            vi = loop.vertex_index
            v_norm_sum[vi] += mesh.corner_normals[loop_idx].vector
            v_norm_cnt[vi] += 1

        smooth_vertices = {}
        for tri in mesh.loop_triangles:
            corners = []
            for loop_idx in tri.loops:
                vi = mesh.loops[loop_idx].vertex_index
                cn = mesh.corner_normals[loop_idx].vector
                if keeper:
                    key = (vi, tuple(cn))
                    if key in smooth_vertices:
                        corners.append(smooth_vertices[key])
                        continue
                p = mat @ mesh.vertices[vi].co
                n = (n_mat @ cn).normalized()
                avg_len = v_norm_sum[vi].length / max(1, v_norm_cnt[vi])
                curv_wear = max(0.0, min(1.0, (1.0 - avg_len) * 3.2))
                ef = edge_flags[vi] if (edge_flags is not None and vi < len(edge_flags)) else 0.35
                wear = max(ef, curv_wear)
                ao, shelter = sample_ao_and_shelter(p, n)
                rgb = bake_color(p, n, paint, batch, shade, ao, shelter, wear)
                packed_v = struct.pack(
                    "<3h3b3B",
                    max(-32767, min(32767, round(p.x * scale))),
                    max(-32767, min(32767, round(p.y * scale))),
                    max(-32767, min(32767, round(p.z * scale))),
                    max(-127, min(127, round(n.x * 127))),
                    max(-127, min(127, round(n.y * 127))),
                    max(-127, min(127, round(n.z * 127))),
                    *rgb,
                )
                if keeper:
                    smooth_vertices[key] = packed_v
                corners.append(packed_v)
            if len({v[:6] for v in corners})==3:
                tri_list.append(tuple(corners))
        assert len(tri_list)>start,(model_name,obj.name,"empty geometry")
        if model_name in ("pineTree","oakTree"):
            # Only the main bough sprays and trunk contribute to the distant silhouette.
            if obj==parts[0][0] or obj.get("spray",False):
                silhouette.setdefault(target,[]).extend(tri_list[start:])
        src.to_mesh_clear()

    encoded,m_verts,m_tris,largest=encode_batches(batches)
    lods=[]
    levels=[]
    stats = {}
    if keeper:
        unique = len({v[:6] for tris in batches.values() for tri in tris for v in tri})
        assert 420 <= len(parts) <= 440 and 11000 <= m_tris <= 12500
        assert m_verts / unique < 1.15
        stats.update(positionScale=scale, uniquePositions=unique)
        print(f"Keeper unique={unique}, split={m_verts/unique:.4f}x")
    elif model_name!="skyChoiceRing":
        for ratio in (.33 if model_name.startswith("cottage") else .36,.088):
            source=silhouette if silhouette and ratio<.1 else batches
            low={k:reduce_batch(f,ratio) for k,f in source.items()}
            data,_,count,peak=encode_batches(low)
            largest=max(largest,peak)
            lods.append(data)
            levels.append(count)
    print(f"{model_name} parts={len(parts)} verts={m_verts} tris={m_tris} lod={levels} "
          f"maxBatch={largest} AO={len(ao_cache)} ({time.perf_counter()-t_start:.2f}s)",flush=True)
    return encoded, lods, dict(parts=len(parts), verts=m_verts, tris=m_tris, levels=levels,
                               maxBatch=largest, pivots=dict(pivots), **stats)


def main():
    builders=[
        ("cottageA",build_cottage_a,600),("cottageB",build_cottage_b,600),("cottageC",build_cottage_c,600),
        ("astrolabeBoiler",build_boiler,320),("clueLanternPedestal",lambda:build_lamp(True),140),
        ("skyChoiceRing",build_sky_ring,280),("plazaKeeperNpc",build_keeper,420),
        ("pineTree",lambda:build_tree(True),1),("oakTree",lambda:build_tree(False),1),
        ("streetLamp",lambda:build_lamp(False),1),("stoneTimberFence",build_fence,1),
        ("lakesidePierBoat",build_pier,1),("hillWindmill",build_windmill,1),("wayfindingSign",build_signpost,1),
        ("archBridge",build_arch_bridge,1),("watermill",build_watermill,1)]
    models,levels,stats={},{},{}
    for key,fn,floor in builders:
        models[key],levels[key],stats[key]=fn()
        assert stats[key]["parts"]>=floor,(key,stats[key])
    count=sum(stats[k]["parts"] for k in stats if k not in ("archBridge","watermill"))
    assert count>=3800,count
    payload=dict(POSITION_SCALE=POSITION_SCALE,island1Mounts={"signHeight":7.55,"orbPos":[-1.75,1.95,1.85]},
                 island1Stats=stats,island1Meshes=models,island1Lods=levels)
    source="// Generated by tools/gen-island1-glb.py. Linear RGB, signed normals, Uint16 indices.\n"
    for key,data in payload.items():
        source+="export const "+key+" = "+json.dumps(data,separators=(",",":"))+";\n"
    assert not FORBIDDEN.search(source)
    out=Path(__file__).resolve().parents[1]/"game/src/assets/island1-glb.js"
    out.write_bytes(source.encode("ascii"))
    print("DONE",count,"new parts,",sum(s["parts"] for s in stats.values()),"with legacy,",
          sum(s["tris"] for s in stats.values()),"full tris,",max(s["maxBatch"] for s in stats.values()),
          "peak vertices,",len(source),"bytes",round(time.perf_counter()-T0,2),"s")


if __name__ == "__main__":
    main()
