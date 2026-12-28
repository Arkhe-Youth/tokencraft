"""Build Island 1 storybook Fachwerk cottages, stone-timber arch bridge, and watermill with Blender.

Run from the repository root:
  blender --background --factory-startup --python tools/gen-island1-glb.py
"""
import base64
import json
import math
import random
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
    "cloth",
)
SOLID_BATCHES = {"stone", "timber", "roof", "metal"}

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
    """10-vertex, 16-triangle tapered chamfered roof shingle with beveled lower drip edge."""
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
        (0, 1, 5, 4),
        (0, 3, 2, 1),
        (0, 4, 7, 3),
        (4, 8, 7),
        (1, 2, 6, 5),
        (5, 6, 9),
    ])
    return register_mesh(verts, faces, paint, "roof", smooth=True, shade=shade, edge_flags=edge_flags, matrix=matrix)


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
    """16-vertex, 28-triangle longitudinal chamfered timber beam (crisp 45-deg edge bevels along length)."""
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
    z_ax = y_ax.cross(x_ax).normalized()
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
def build_cobble_plinth(rng, radius=2.48, height=0.82, orb_pedestal=True):
    """Circular river-cobble foundation terrace (~2.48m outer radius) + step flight + orb pedestal."""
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

    # Dedicated carved stone-and-oak pedestal at [-1.75, 0..1.36, 1.85] cradling orbPos [-1.75, 1.95, 1.85]
    if orb_pedestal:
        ox, oz = -1.75, 1.85
        lathe_part([
            (0.0, 0.64, 0.64, 0.45),
            (0.35, 0.56, 0.56, 0.80),
            (0.85, 0.48, 0.48, 0.75),
            (1.18, 0.58, 0.58, 0.95),
            (1.34, 0.54, 0.54, 0.90),
        ], "stone_trim", "stone", matrix=xform_matrix((ox, 0.0, oz)), steps=10, smooth=False)
        lathe_part([
            (1.30, 0.57, 0.57, 0.85),
            (1.38, 0.60, 0.60, 1.0),
            (1.42, 0.46, 0.46, 0.65),
        ], "brass_warm", "metal", matrix=xform_matrix((ox, 0.0, oz)), steps=10, smooth=True)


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

    # 3. Louvered timber shutters swung open on both sides
    if shutters:
        sw = width * 0.44
        for side in (-1, 1):
            sx = side * (width * 0.5 + ft + sw * 0.48)
            s_yaw = -side * 0.28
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

    # 1. Cobble masonry plinth (y = 0..0.84, r ~ 2.48m) + orb pedestal
    build_cobble_plinth(rng, radius=2.46, height=0.84, orb_pedestal=True)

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

    # 7. Stone Masonry Chimney (offset aft-left so y=6.1m roof banner stays 100% clear)
    build_stone_chimney((-0.94, 3.85, -0.78), top_y=5.58, rng=rng)

    return bake_current_model("cottageA")


# ==============================================================================
# PROTOTYPE 2: COTTAGE B - OCTAGONAL TURRET & CONSERVATORY COTTAGE (~5.25m spire)
# ==============================================================================
def build_cottage_b():
    reset_scene()
    rng = random.Random(7102)
    tint_tiles = ("roof_tint_light", "roof_tint_mid", "roof_tint_shade", "roof_tint_warm")

    # 1. Cobble plinth + orb pedestal
    build_cobble_plinth(rng, radius=2.50, height=0.84, orb_pedestal=True)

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

    return bake_current_model("cottageB")


# ==============================================================================
# PROTOTYPE 3: COTTAGE C - SWOOPING-EAVE ARTISAN WORKSHOP COTTAGE (~5.12m ridge)
# ==============================================================================
def build_cottage_c():
    reset_scene()
    rng = random.Random(7103)
    tint_tiles = ("roof_tint_light", "roof_tint_mid", "roof_tint_shade", "roof_tint_warm")

    # 1. Cobble plinth + orb pedestal
    build_cobble_plinth(rng, radius=2.48, height=0.84, orb_pedestal=True)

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

    # Twin concentric segmented timber wheel rims (inner r=1.16, outer r=1.54) at z=-0.28 and z=+0.28
    n_paddles = 12
    for side_w in (-0.28, 0.28):
        rim_outer = [(wx, wy + 1.52 * math.sin(TAU * i / 24), wz + side_w + 0.0 * i) for i in range(24)]
        # Wait: waterwheel rotates in Y-Z plane around X-axis! Let's place wheel in Y-Z plane at x = wx!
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
    for sp_i in range(6):
        ang = TAU * sp_i / 6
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
def bake_current_model(model_name):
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

        if batch == "ember":
            pulse = 0.92 + 0.10 * math.sin(x * 11.0 + z * 9.0 + y * 7.0)
            return [max(0, min(255, round(ch * shade * pulse * 255))) for ch in (r, g, b)]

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

    batches = {name: [] for name in STANDARD_BATCHES}
    for obj, paint, batch, shade, edge_flags in parts:
        src = obj.evaluated_get(deps)
        mesh = src.to_mesh()
        mesh.calc_loop_triangles()
        mat = src.matrix_world
        n_mat = mat.to_3x3().inverted_safe().transposed()
        tri_list = batches[batch]
        solid = batch in SOLID_BATCHES

        v_norm_sum = [Vector((0.0, 0.0, 0.0)) for _ in range(len(mesh.vertices))]
        v_norm_cnt = [0] * len(mesh.vertices)
        for loop_idx, loop in enumerate(mesh.loops):
            vi = loop.vertex_index
            v_norm_sum[vi] += mesh.corner_normals[loop_idx].vector
            v_norm_cnt[vi] += 1

        for tri in mesh.loop_triangles:
            corners = []
            for loop_idx in tri.loops:
                vi = mesh.loops[loop_idx].vertex_index
                p = mat @ mesh.vertices[vi].co
                cn = mesh.corner_normals[loop_idx].vector
                n = (n_mat @ cn).normalized()
                avg_len = v_norm_sum[vi].length / max(1, v_norm_cnt[vi])
                curv_wear = max(0.0, min(1.0, (1.0 - avg_len) * 3.2))
                ef = edge_flags[vi] if (edge_flags is not None and vi < len(edge_flags)) else 0.35
                wear = max(ef, curv_wear)
                ao, shelter = sample_ao_and_shelter(p, n) if solid else (0.94, 0.15)
                rgb = bake_color(p, n, paint, batch, shade, ao, shelter, wear)
                packed_v = struct.pack(
                    "<3h3b3B",
                    max(-32767, min(32767, round(p.x * POSITION_SCALE))),
                    max(-32767, min(32767, round(p.y * POSITION_SCALE))),
                    max(-32767, min(32767, round(p.z * POSITION_SCALE))),
                    max(-127, min(127, round(n.x * 127))),
                    max(-127, min(127, round(n.y * 127))),
                    max(-127, min(127, round(n.z * 127))),
                    *rgb,
                )
                corners.append(packed_v)
            tri_list.append(min(tuple(corners[i:] + corners[:i]) for i in range(3)))
        src.to_mesh_clear()

    encoded = {}
    m_verts = 0
    m_tris = 0
    for b_name in STANDARD_BATCHES:
        triangles = batches[b_name]
        if not triangles:
            continue
        vertices = sorted({vertex for face in triangles for vertex in face})
        assert len(vertices) < 65535, f"{model_name}.{b_name} exceeded Uint16 vertex limit: {len(vertices)}"
        lookup = {vertex: idx for idx, vertex in enumerate(vertices)}
        indices = [lookup[vertex] for face in sorted(triangles) for vertex in face]
        v_b64 = base64.b64encode(b"".join(vertices)).decode("ascii")
        i_b64 = base64.b64encode(struct.pack(f"<{len(indices)}H", *indices)).decode("ascii")
        encoded[b_name] = (v_b64, i_b64)
        m_verts += len(vertices)
        m_tris += len(triangles)

    print(
        f"[gen-island1-glb] {model_name:10s}: {len(parts):3d} parts | "
        f"{m_verts:5d} unique verts | {m_tris:5d} tris | AO samples={len(ao_cache):5d} ({time.perf_counter() - t_start:.2f}s)"
    )
    return encoded, len(parts), m_verts, m_tris


def main():
    builders = [
        ("cottageA", build_cottage_a),
        ("cottageB", build_cottage_b),
        ("cottageC", build_cottage_c),
        ("archBridge", build_arch_bridge),
        ("watermill", build_watermill),
    ]
    results = {}
    grand_parts = 0
    grand_verts = 0
    grand_tris = 0
    for key, fn in builders:
        encoded, p_cnt, v_cnt, t_cnt = fn()
        results[key] = encoded
        grand_parts += p_cnt
        grand_verts += v_cnt
        grand_tris += t_cnt

    mounts_payload = {
        "signHeight": 6.1,
        "orbPos": [-1.75, 1.95, 1.85],
    }

    out_path = Path(__file__).resolve().parents[1] / "game" / "src" / "assets" / "island1-glb.js"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="ascii", newline="\n") as stream:
        stream.write("// Generated by tools/gen-island1-glb.py with Blender. Packed positions, normals, colors and triangles.\n")
        stream.write(f"export const POSITION_SCALE = {POSITION_SCALE};\n")
        stream.write("export const island1Mounts = " + json.dumps(mounts_payload, separators=(",", ":")) + ";\n")
        stream.write("export const island1Meshes = {\n")
        for key, _ in builders:
            stream.write(f"  {key}: {{\n")
            for b_name in STANDARD_BATCHES:
                if b_name not in results[key]:
                    continue
                v_b64, i_b64 = results[key][b_name]
                stream.write(f'    {b_name}: ["{v_b64}","{i_b64}"],\n')
            stream.write("  },\n")
        stream.write("};\n")

    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"[gen-island1-glb] DONE: {grand_parts} total parts, {grand_verts} verts, {grand_tris} tris -> "
        f"{out_path.name} ({size_kb:.1f} KB) in {time.perf_counter() - T0:.2f}s"
    )


if __name__ == "__main__":
    main()
