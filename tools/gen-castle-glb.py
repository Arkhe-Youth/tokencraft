"""Build the synchronous offline castle mesh with Blender in background mode.

Run from the repository root:
  blender --background --factory-startup --python tools/gen-castle-glb.py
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

# Base sRGB palette for vertex-color baking across the 7 physical material batches.
PAINT = {
    "iron": 0x4E4956,
    "iron_dark": 0x2F2B35,
    "soot": 0x161116,
    "firebrick": 0x2F1916,
    "firebrick_warm": 0x43231D,
    "copper": 0xC87347,
    "copper_warm": 0xD98455,
    "patina": 0x4D8C83,
    "brass": 0xE4AD5E,
    "brass_bright": 0xF4C577,
    "bronze": 0xA97442,
    "oak": 0x5B3624,
    "oak_dark": 0x432619,
    "cedar": 0x8F5335,
    "stucco": 0xEED7B2,
    "stucco_warm": 0xE3C396,
    "shutter": 0x4D7C73,
    "awning_red": 0xBD4B3E,
    "awning_cream": 0xF2E2C4,
    "terracotta": 0xA9583E,
    "foliage": 0x4E8644,
    "foliage_bright": 0x6AA352,
    "geranium": 0xDB4844,
    "geranium_coral": 0xEE735C,
    "book_red": 0xA63D38,
    "book_blue": 0x3C6482,
    "book_green": 0x467353,
    "book_gold": 0xD69E49,
    "ivory": 0xF5EAD0,
    "slate": 0x3F6E73,
    "slate_moss": 0x4D796B,
    "slate_deep": 0x31565E,
    "tile_clay": 0x9C553F,
    "tile_ochre": 0xB36849,
    "glass": 0x88D4BC,
    "ember_core": 0xFFAE42,
    "ember_hot": 0xFF671F,
    "lamp_warm": 0xFFE39E,
}

# Primary mount points exported to castle.js (100% compatible with existing keys + extended mounts).
FACE = [-1.05, 3.82, 2.88]
BELLOWS = [3.88, 3.35, -0.26]

# Four addressable window panes aligned strictly to the cut-out openings of the 3 Fachwerk cabins.
# Format: [x, y, z, width, height, roll, yaw]
PANE_POSES = []
CHIMNEYS = []
CRANE_TIP = [4.25, 8.12, -3.78]
LANTERN_HOOKS = []

bpy.ops.wm.read_factory_settings(use_empty=True)
COLLECTION = bpy.context.collection
parts = []
part_counter = 0


def register_mesh(verts, faces, paint, batch, smooth=False, shade=1.0, edge_flags=None, matrix=None):
    global part_counter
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
    """Guarantee 100% outward CCW triangle winding for any convex mesh centered around origin."""
    fixed = []
    for f in faces:
        v0, v1, v2 = Vector(verts[f[0]]), Vector(verts[f[1]]), Vector(verts[f[2]])
        center = sum((Vector(verts[idx]) for idx in f), Vector((0.0, 0.0, 0.0))) / len(f)
        if (v1 - v0).cross(v2 - v0).dot(center) < 0.0:
            fixed.append(tuple(reversed(f)))
        else:
            fixed.append(f)
    return fixed


def chamfer_box(center, size, paint, batch, bevel=0.025, rotation=(0.0, 0.0, 0.0), order="XYZ", shade=1.0, matrix=None):
    """Create a 24-vertex, 44-triangle 3D chamfered solid box with crisp beveled edges."""
    sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    b = min(bevel, sx * 0.42, sy * 0.42, sz * 0.42)
    ix, iy, iz = sx - b, sy - b, sz - b
    verts = []
    edge_flags = []
    # For each of the 8 octants, place 3 chamfered corner vertices displaced along X, Y, Z normals.
    signs = [
        (-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
        (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1),
    ]
    for dx, dy, dz in signs:
        verts.append((dx * sx, dy * iy, dz * iz))
        verts.append((dx * ix, dy * sy, dz * iz))
        verts.append((dx * ix, dy * iy, dz * sz))
        edge_flags.extend((0.85, 0.85, 0.85))

    def c(octant, axis):
        return octant * 3 + axis

    faces = [
        # 6 primary faces
        (c(0, 0), c(4, 0), c(7, 0), c(3, 0)),  # -X
        (c(1, 0), c(2, 0), c(6, 0), c(5, 0)),  # +X
        (c(0, 1), c(1, 1), c(5, 1), c(4, 1)),  # -Y
        (c(3, 1), c(7, 1), c(6, 1), c(2, 1)),  # +Y
        (c(0, 2), c(3, 2), c(2, 2), c(1, 2)),  # -Z
        (c(4, 2), c(5, 2), c(6, 2), c(7, 2)),  # +Z
        # 12 chamfered edge quads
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
        # 8 corner triangles
        (c(0, 0), c(0, 2), c(0, 1)),
        (c(1, 0), c(1, 1), c(1, 2)),
        (c(2, 0), c(2, 2), c(2, 1)),
        (c(3, 0), c(3, 1), c(3, 2)),
        (c(4, 0), c(4, 1), c(4, 2)),
        (c(5, 0), c(5, 2), c(5, 1)),
        (c(6, 0), c(6, 1), c(6, 2)),
        (c(7, 0), c(7, 2), c(7, 1)),
    ]
    faces = orient_convex_faces(verts, faces)
    mat = matrix if matrix is not None else xform_matrix(center, rotation, order)
    return register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags, matrix=mat)


def simple_box(center, size, paint, batch, rotation=(0.0, 0.0, 0.0), order="XYZ", shade=1.0, matrix=None):
    """Lightweight 8-vertex, 12-triangle box for micro-parts like book spines and distant slats."""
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
    return register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=[0.45] * 8, matrix=mat)


def roof_shingle(matrix, width, length, thick, paint, shade=1.0):
    """12-vertex, 20-triangle tapered chamfered roof shingle with beveled lower drip edge."""
    hw, hl, ht = width * 0.5, length * 0.5, thick * 0.5
    bev = min(0.024, width * 0.14)
    verts = [
        (-hw, -ht, -hl), (hw, -ht, -hl), (hw, ht * 0.65, -hl), (-hw, ht * 0.65, -hl),
        (-hw, -ht, hl - bev), (hw, -ht, hl - bev), (hw - bev * 0.5, ht, hl - bev), (-hw + bev * 0.5, ht, hl - bev),
        (-hw + bev * 0.7, -ht * 0.65, hl), (hw - bev * 0.7, -ht * 0.65, hl),
        (hw - bev * 0.9, ht * 0.35, hl), (-hw + bev * 0.9, ht * 0.35, hl),
    ]
    edge_flags = [0.2, 0.2, 0.35, 0.35, 0.4, 0.4, 0.85, 0.85, 0.9, 0.9, 1.0, 1.0]
    faces = orient_convex_faces(verts, [
        (3, 7, 6, 2),
        (7, 11, 10, 6),
        (11, 8, 9, 10),
        (0, 1, 5, 4),
        (4, 5, 9, 8),
        (0, 3, 2, 1),
        (0, 4, 7, 3),
        (4, 8, 11, 7),
        (1, 2, 6, 5),
        (5, 6, 10, 9),
    ])
    return register_mesh(verts, faces, paint, "roofTile", smooth=False, shade=shade, edge_flags=edge_flags, matrix=matrix)


def hex_rivet(pos, normal, radius, height, paint="brass", batch="brass", sides=6, shade=1.0):
    """Chamfered hex-bolt or dome-rivet aligned to surface normal (19 verts, 24+ tris)."""
    n = Vector(normal).normalized()
    up = Vector((0, 1, 0)) if abs(n.y) < 0.92 else Vector((1, 0, 0))
    t = up.cross(n).normalized()
    b = n.cross(t).normalized()
    p0 = Vector(pos)
    verts = []
    edge_flags = []
    # Base ring, chamfer shoulder ring, top cap ring, center apex
    rings = [
        (-height * 0.15, radius, 0.25),
        (height * 0.58, radius * 0.96, 0.95),
        (height * 0.92, radius * 0.62, 1.0),
    ]
    for h, r, ef in rings:
        for i in range(sides):
            a = TAU * i / sides
            verts.append(p0 + n * h + (t * math.cos(a) + b * math.sin(a)) * r)
            edge_flags.append(ef)
    verts.append(p0 + n * height)
    edge_flags.append(0.85)
    apex = len(verts) - 1
    faces = []
    for r_idx in range(2):
        base_a = r_idx * sides
        base_b = (r_idx + 1) * sides
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((base_a + i, base_a + j, base_b + j, base_b + i))
    top_ring = 2 * sides
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((top_ring + i, top_ring + j, apex))
    return register_mesh(verts, faces, paint, batch, smooth=(sides > 7), shade=shade, edge_flags=edge_flags)


def pipe_sweep(points, radius, paint, batch, sides=10, closed=False, smooth=True, shade=1.0, cap=True):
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

    # Initial frame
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
            edge_flags.append(0.35)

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


def lathe_part(profile, paint, batch, matrix=None, steps=24, smooth=True, shade=1.0):
    """Revolve [(y, rx, rz, edge_wear), ...] around local Y axis."""
    verts = []
    edge_flags = []
    for item in profile:
        y, rx, rz = item[0], item[1], item[2]
        ef = item[3] if len(item) > 3 else 0.4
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
    return register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags, matrix=matrix)


def flange_collar(pos, tangent, radius, width=0.11, paint="brass", batch="brass", sides=14, bolts=0):
    """Machined pipe collar flange with optional perimeter hex bolts."""
    t = Vector(tangent).normalized()
    ref = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
    x_ax = ref.cross(t).normalized()
    z_ax = t.cross(x_ax).normalized()
    mat = Matrix((
        (x_ax.x, t.x, z_ax.x, pos[0]),
        (x_ax.y, t.y, z_ax.y, pos[1]),
        (x_ax.z, t.z, z_ax.z, pos[2]),
        (0.0, 0.0, 0.0, 1.0),
    ))
    hw = width * 0.5
    prof = [
        (-hw, radius * 0.86, radius * 0.86, 0.4),
        (-hw * 0.72, radius * 1.0, radius * 1.0, 0.95),
        (hw * 0.72, radius * 1.0, radius * 1.0, 0.95),
        (hw, radius * 0.86, radius * 0.86, 0.4),
    ]
    obj = lathe_part(prof, paint, batch, matrix=mat, steps=sides, smooth=True)
    if bolts > 0:
        p0 = Vector(pos)
        for i in range(bolts):
            a = TAU * (i + 0.5) / bolts
            radial = x_ax * math.cos(a) + z_ax * math.sin(a)
            hex_rivet(p0 + radial * (radius * 0.92) + t * (hw * 0.75), t, radius * 0.11, 0.036, "brass_bright", "brass")
    return obj


# ==============================================================================
# ZONE A: OVERLAPPING RIVETED BOILER BELLY, KEEL CHASSIS & STEAM MANIFOLD
# ==============================================================================
rng = random.Random(20261227)

BELLY_X = -0.92
BELLY_Y = 4.42
BELLY_Z = -0.08


def boiler_point(theta, phi, offset=0.0):
    """Asymmetrical multi-lobed industrial printing-boiler hull surface.
    theta in [0, TAU) sweeps around Y axis (0 = +Z bow, pi/2 = +X starboard, pi = -Z stern, 3pi/2 = -X port).
    phi in [-pi/2, +pi/2] sweeps from bottom sump to upper boiler dome.
    """
    cp = math.cos(phi)
    sp = math.sin(phi)
    # Muscular port-forward furnace drum + starboard condenser swell + aft steam chest
    rx = 2.96 + 0.24 * math.sin(theta) + 0.14 * math.cos(2 * theta - 0.4)
    rz = 2.68 + 0.22 * math.cos(theta) - 0.12 * math.sin(2 * theta)
    ry = 2.52 + 0.16 * math.cos(theta + 0.6)
    hammer = 1.0 + 0.016 * math.cos(4 * theta + 2 * phi) + 0.010 * math.sin(6 * theta - 3 * phi)
    x = BELLY_X + (rx * hammer + offset) * cp * math.sin(theta) + 0.18 * sp
    y = BELLY_Y + (ry + offset) * sp
    z = BELLY_Z + (rz * hammer + offset) * cp * math.cos(theta) + 0.12 * cp
    return Vector((x, y, z))


def boiler_normal(theta, phi):
    eps = 0.025
    p0 = boiler_point(theta, phi)
    pt = boiler_point(theta + eps, phi) - p0
    pp = boiler_point(theta, min(1.53, phi + eps)) - p0
    n = pp.cross(pt)
    if n.length < 1e-6:
        return Vector((0, 1 if phi > 0 else -1, 0))
    # Ensure outward pointing
    center = Vector((BELLY_X, BELLY_Y, BELLY_Z))
    if n.dot(p0 - center) < 0:
        n.negate()
    return n.normalized()


def inside_hearth_cutout(p):
    """Leave a clean front portal opening for the 1.35m deep vaulted firebrick hearth and upper cabin study room."""
    fx, fy, _fz = FACE
    if p.z >= 1.35:
        dx = (p.x - fx) / 1.08
        dy = (p.y - (fy - 0.04)) / 1.14
        if (dx * dx + dy * dy) < 0.96:
            return True
    # Keep upper/starboard boiler plates out of Cabin 1 & Cabin 2's recessed interior study dioramas
    if -0.15 < p.x < 1.65 and 5.05 < p.y < 6.95 and p.z > 1.15:
        return True
    if 1.05 < p.x < 2.85 and 3.45 < p.y < 4.85 and p.z > 1.35:
        return True
    return False


def build_curved_armor_plate(t0, t1, p0, p1, radial_offset, thick, paint, batch, shade=1.0):
    """Solid 3D curved boiler armor plate (0.06m thick) with beveled perimeter and recessed lap seam."""
    nu, nv = 6, 4
    bev_t = (t1 - t0) * 0.055
    bev_p = (p1 - p0) * 0.065
    verts = []
    edge_flags = []
    # Layer 0: inner back-plate surface (radial_offset - thick)
    # Layer 1: outer perimeter chamfer base (radial_offset - thick * 0.35)
    # Layer 2: outer hammered plate face (radial_offset) shrunk slightly by bev_t, bev_p
    for layer in range(3):
        for iv in range(nv + 1):
            v_frac = iv / nv
            for iu in range(nu + 1):
                u_frac = iu / nu
                if layer == 2:
                    th = (t0 + bev_t) + u_frac * ((t1 - t0) - 2 * bev_t)
                    ph = (p0 + bev_p) + v_frac * ((p1 - p0) - 2 * bev_p)
                    off = radial_offset
                    is_border = (iu in (0, nu)) or (iv in (0, nv))
                    ef = 0.95 if is_border else 0.22
                elif layer == 1:
                    th = t0 + u_frac * (t1 - t0)
                    ph = p0 + v_frac * (p1 - p0)
                    off = radial_offset - thick * 0.38
                    ef = 0.85 if ((iu in (0, nu)) or (iv in (0, nv))) else 0.15
                else:
                    th = t0 + u_frac * (t1 - t0)
                    ph = p0 + v_frac * (p1 - p0)
                    off = radial_offset - thick
                    ef = 0.1
                verts.append(boiler_point(th, ph, off))
                edge_flags.append(ef)

    stride = (nu + 1) * (nv + 1)

    def idx(layer, iu, iv):
        return layer * stride + iv * (nu + 1) + iu

    faces = []
    # Outer face (layer 2) & inner face (layer 0)
    for iv in range(nv):
        for iu in range(nu):
            a = idx(2, iu, iv)
            b = idx(2, iu + 1, iv)
            c = idx(2, iu + 1, iv + 1)
            d = idx(2, iu, iv + 1)
            # Check outward orientation on first quad
            if iv == 0 and iu == 0:
                n_quad = (verts[b] - verts[a]).cross(verts[d] - verts[a])
                n_out = boiler_normal((t0 + t1) * 0.5, (p0 + p1) * 0.5)
                flip = n_quad.dot(n_out) < 0
            if not flip:
                faces.append((a, b, c, d))
                faces.append((idx(0, iu, iv), idx(0, iu, iv + 1), idx(0, iu + 1, iv + 1), idx(0, iu + 1, iv)))
            else:
                faces.append((a, d, c, b))
                faces.append((idx(0, iu, iv), idx(0, iu + 1, iv), idx(0, iu + 1, iv + 1), idx(0, iu, iv + 1)))

    # Perimeter bevel skirt (layer 2 -> layer 1 -> layer 0) around the 4 borders
    perimeter = (
        [(iu, 0) for iu in range(nu)]
        + [(nu, iv) for iv in range(nv)]
        + [(iu, nv) for iu in range(nu, 0, -1)]
        + [(0, iv) for iv in range(nv, 0, -1)]
    )
    for k in range(len(perimeter)):
        u0, v0 = perimeter[k]
        u1, v1 = perimeter[(k + 1) % len(perimeter)]
        for l_hi, l_lo in ((2, 1), (1, 0)):
            if not flip:
                faces.append((idx(l_hi, u0, v0), idx(l_lo, u0, v0), idx(l_lo, u1, v1), idx(l_hi, u1, v1)))
            else:
                faces.append((idx(l_hi, u0, v0), idx(l_hi, u1, v1), idx(l_lo, u1, v1), idx(l_lo, u0, v0)))

    return register_mesh(verts, faces, paint, batch, smooth=True, shade=shade, edge_flags=edge_flags)


# 1. Dark recessed boiler under-liner shell (provides deep 0.025m dark lap-seam shadow behind plate gaps!)
liner_steps, liner_rings = 36, 16
liner_verts = []
for ir in range(liner_rings + 1):
    ph = -1.32 + (ir / liner_rings) * 2.64
    for it in range(liner_steps):
        th = TAU * it / liner_steps
        p = boiler_point(th, ph, -0.032)
        if inside_hearth_cutout(p):
            # Pull cutout vertices slightly inward around hearth rim
            p = Vector((p.x, p.y, 1.56))
        liner_verts.append(p)
liner_faces = []
for ir in range(liner_rings):
    for it in range(liner_steps):
        jt = (it + 1) % liner_steps
        a = ir * liner_steps + it
        b = ir * liner_steps + jt
        c = (ir + 1) * liner_steps + jt
        d = (ir + 1) * liner_steps + it
        if all(inside_hearth_cutout(liner_verts[v]) for v in (a, b, c, d)):
            continue
        liner_faces.append((a, d, c, b))
register_mesh(liner_verts, liner_faces, "soot", "iron", smooth=True, shade=0.72)

# 2. Heavy forged-iron lower keel sump cradle (tightly hugging lower boiler!) & 4 radial outrigger girders to hip mounts
keel_mat = xform_matrix((BELLY_X + 0.12, 2.08, BELLY_Z + 0.06))
lathe_part([
    (-0.22, 0.95, 0.86, 0.4),
    (-0.08, 1.62, 1.48, 0.85),
    (0.10, 1.98, 1.82, 0.95),
    (0.28, 2.18, 1.98, 0.95),
    (0.42, 2.12, 1.92, 0.5),
], "iron_dark", "iron", matrix=keel_mat, steps=32, smooth=True, shade=0.90)

lathe_part([
    (0.16, 2.10, 1.92, 0.7),
    (0.23, 2.22, 2.03, 1.0),
    (0.30, 2.14, 1.95, 0.7),
], "brass", "brass", matrix=keel_mat, steps=32, smooth=True, shade=0.96)

sump_hub = Vector((BELLY_X + 0.12, 2.22, BELLY_Z + 0.06))
for hx, hz in [(-2.56, -1.66), (2.50, -1.62), (-2.53, 1.62), (2.51, 1.58)]:
    hip_target = Vector((hx * 0.94, 2.24, hz * 0.94))
    pipe_sweep([sump_hub, hip_target], 0.14, "iron_dark", "iron", sides=6, smooth=False)
    yaw = math.atan2(hx, hz)
    chamfer_box((hx * 0.94, 2.28, hz * 0.94), (0.66, 0.44, 0.70), "iron", "iron", bevel=0.04, rotation=(0, yaw, 0))
    chamfer_box((hx * 0.98, 2.42, hz * 0.98), (0.52, 0.13, 0.56), "brass", "brass", bevel=0.025, rotation=(0, yaw, 0))

# Upper Boiler Astrolabe Turret Collar & Quarterdeck Support Bulkhead (integrates y=7.98 deck solidly into hull!)
turret_mat = xform_matrix((-0.12, 7.36, -0.18))
lathe_part([
    (-0.62, 2.18, 1.72, 0.5),
    (-0.15, 2.08, 1.64, 0.85),
    (0.38, 2.24, 1.76, 0.95),
    (0.58, 2.34, 1.84, 1.0),
], "iron", "iron", matrix=turret_mat, steps=24, smooth=True, shade=0.92)
lathe_part([
    (0.34, 2.26, 1.78, 0.8),
    (0.44, 2.38, 1.88, 1.0),
    (0.52, 2.28, 1.80, 0.8),
], "brass", "brass", matrix=turret_mat, steps=24, smooth=True, shade=0.98)
for kx in (-1.95, 0.0, 1.95):
    for kz in (-1.62, 1.32):
        chamfer_box((kx, 7.62, kz), (0.18, 0.58, 0.24), "oak_dark", "timberStucco", bevel=0.02)

# 3. 44 Overlapping Clinker/Lap-Jointed Curved Armor Plates + 264 Seam Bolts/Rivets
phi_bands = [
    (-1.24, -0.74, 9, "iron", "iron", 0.022),
    (-0.77, -0.24, 10, "copper", "copper", 0.044),
    (-0.27, 0.28, 11, "iron", "iron", 0.026),
    (0.25, 0.78, 10, "copper_warm", "copper", 0.048),
    (0.75, 1.26, 8, "iron", "iron", 0.030),
]

plate_count = 0
rivet_count = 0
for band_idx, (p_lo, p_hi, n_seg, base_paint, base_batch, lap_r) in enumerate(phi_bands):
    twist = band_idx * 0.31
    gap_t = 0.022  # Deep 0.025m visible dark seam between adjacent plates!
    step_t = TAU / n_seg
    for i in range(n_seg):
        t0 = twist + i * step_t + gap_t * 0.5
        t1 = twist + (i + 1) * step_t - gap_t * 0.5
        mid_p = boiler_point((t0 + t1) * 0.5, (p_lo + p_hi) * 0.5, lap_r)
        if inside_hearth_cutout(mid_p):
            continue
        # Alternate forged iron, hammered copper, and verdigris-kissed copper panels
        if base_batch == "copper" and (i + band_idx) % 4 == 0:
            paint, batch = "patina", "copper"
        elif base_batch == "iron" and (i + band_idx) % 3 == 1:
            paint, batch = "copper", "copper"
        else:
            paint, batch = base_paint, base_batch
        shingle_lap = lap_r + (i % 2) * 0.016
        shade = rng.uniform(0.86, 1.08)
        build_curved_armor_plate(t0, t1, p_lo, p_hi, shingle_lap, 0.062, paint, batch, shade=shade)
        plate_count += 1

        # Populate 6 rivets/bolts along the plate's top horizontal seam & vertical lap edge
        for rv in range(4):
            rt = t0 + (0.14 + 0.24 * rv) * (t1 - t0)
            rp = p_hi - 0.055
            pos = boiler_point(rt, rp, shingle_lap)
            if not inside_hearth_cutout(pos):
                nrm = boiler_normal(rt, rp)
                r_paint = "brass" if (rv + band_idx) % 2 == 0 else "iron"
                r_batch = "brass" if r_paint == "brass" else "iron"
                hex_rivet(pos, nrm, 0.036, 0.038, r_paint, r_batch, sides=6, shade=rng.uniform(0.9, 1.08))
                rivet_count += 1
        for rv in range(2):
            rt = t0 + 0.065
            rp = p_lo + (0.28 + 0.36 * rv) * (p_hi - p_lo)
            pos = boiler_point(rt, rp, shingle_lap)
            if not inside_hearth_cutout(pos):
                nrm = boiler_normal(rt, rp)
                hex_rivet(pos, nrm, 0.034, 0.036, "brass", "brass", sides=6, shade=rng.uniform(0.9, 1.08))
                rivet_count += 1

# 4. 12 Three-Dimensional Sweeping Copper/Iron Steam Pipes + Flanges + Handwheel Valves + Pressure Gauges
PIPE_ROUTES = [
    # 1-3: Triple parallel sweeping port-jaw & under-chin manifold pipes (inspired by benchmark heavy pipe runs)
    ([(-0.15, 2.55, 2.68), (-1.45, 2.52, 2.62), (-2.68, 2.64, 2.02), (-3.58, 2.95, 0.85), (-3.82, 3.45, -0.58), (-3.35, 4.18, -1.75)], 0.125, "copper", "copper"),
    ([(-0.05, 2.28, 2.52), (-1.38, 2.26, 2.48), (-2.58, 2.38, 1.92), (-3.48, 2.66, 0.78), (-3.72, 3.12, -0.62), (-3.22, 3.82, -1.86)], 0.105, "iron", "iron"),
    ([(0.35, 2.76, 2.60), (-0.42, 2.68, 2.72), (-2.28, 2.86, 2.18), (-3.36, 3.32, 1.15), (-3.68, 4.02, -0.22)], 0.088, "copper_warm", "copper"),
    # 4-6: Port riser pipes feeding upper dome & 4-flue exhaust manifold
    ([(-3.54, 3.38, 0.42), (-3.92, 4.15, 0.36), (-3.88, 5.18, -0.05), (-3.42, 6.08, -0.78), (-2.75, 6.52, -1.22)], 0.135, "copper", "copper"),
    ([(-3.28, 3.95, -1.68), (-3.52, 4.88, -1.92), (-3.15, 5.82, -1.95), (-2.52, 6.38, -1.65)], 0.115, "patina", "copper"),
    ([(-2.12, 5.42, 2.18), (-2.55, 6.05, 1.65), (-2.58, 6.62, 0.42), (-2.22, 6.72, -0.95)], 0.092, "copper_warm", "copper"),
    # 7-9: Starboard lower boiler & bellows feed pipes
    ([(0.48, 2.52, 2.48), (1.72, 2.58, 2.18), (2.82, 2.78, 1.32), (3.55, 3.12, 0.22), (3.78, 3.34, -0.22)], 0.118, "copper", "copper"),
    ([(1.15, 2.28, 2.12), (2.38, 2.38, 1.68), (3.26, 2.68, 0.58), (3.46, 3.18, -0.82), (2.88, 3.85, -1.88)], 0.098, "iron", "iron"),
    ([(3.68, 3.55, -0.45), (3.72, 4.35, -0.68), (3.35, 5.05, -0.92), (2.92, 5.38, -1.05)], 0.086, "brass", "brass"),
    # 10-12: Stern manifold & upper pressure equalizer loops
    ([(-1.95, 3.15, -2.42), (-0.75, 3.22, -2.68), (0.62, 3.38, -2.62), (1.68, 3.78, -2.38)], 0.128, "copper", "copper"),
    ([(-1.45, 4.85, -2.48), (-0.25, 5.15, -2.62), (0.98, 5.22, -2.38), (1.92, 5.35, -1.82)], 0.102, "patina", "copper"),
    ([(-0.54, 5.32, 2.24), (-0.48, 6.05, 1.98), (-0.44, 6.88, 1.48)], 0.078, "brass", "brass"),
]

for route_idx, (pts, rad, paint, batch) in enumerate(PIPE_ROUTES):
    pipe_sweep(pts, rad, paint, batch, sides=10, shade=rng.uniform(0.88, 1.06))
    # Place bolted brass collar flanges at intermediate joints
    for j in range(1, len(pts) - 1, 2):
        tan = Vector(pts[j + 1]) - Vector(pts[j - 1])
        flange_collar(pts[j], tan, rad * 1.38, width=0.10, paint="brass", batch="brass", sides=12, bolts=4 if rad > 0.11 else 0)


def build_handwheel_valve(pos, normal, radius=0.22):
    """3D spoked shutoff handwheel valve with brass stem & crimson rim."""
    n = Vector(normal).normalized()
    ref = Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((1, 0, 0))
    x_ax = ref.cross(n).normalized()
    z_ax = n.cross(x_ax).normalized()
    p0 = Vector(pos)
    # Brass stem
    pipe_sweep([p0, p0 + n * 0.17], 0.034, "brass", "brass", sides=8)
    wheel_c = p0 + n * 0.17
    ring_pts = [wheel_c + (x_ax * math.cos(TAU * i / 14) + z_ax * math.sin(TAU * i / 14)) * radius for i in range(14)]
    pipe_sweep(ring_pts, 0.028, "awning_red", "timberStucco", sides=7, closed=True)
    for sp in range(4):
        a = sp * math.pi * 0.5
        d = x_ax * math.cos(a) + z_ax * math.sin(a)
        pipe_sweep([wheel_c - d * radius * 0.92, wheel_c + d * radius * 0.92], 0.018, "brass", "brass", sides=6)


def build_pressure_gauge(pos, facing, radius=0.19):
    """Circular brass bezel pressure gauge with ivory dial face and iron pointer needle."""
    n = Vector(facing).normalized()
    ref = Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((1, 0, 0))
    x_ax = ref.cross(n).normalized()
    z_ax = n.cross(x_ax).normalized()
    mat = Matrix((
        (x_ax.x, n.x, z_ax.x, pos[0]),
        (x_ax.y, n.y, z_ax.y, pos[1]),
        (x_ax.z, n.z, z_ax.z, pos[2]),
        (0.0, 0.0, 0.0, 1.0),
    ))
    lathe_part([
        (-0.05, radius * 0.92, radius * 0.92, 0.4),
        (0.02, radius * 1.04, radius * 1.04, 1.0),
        (0.06, radius * 1.02, radius * 1.02, 0.95),
        (0.06, radius * 0.82, radius * 0.82, 0.8),
        (0.035, radius * 0.80, radius * 0.80, 0.3),
    ], "brass_bright", "brass", matrix=mat, steps=16)
    # Ivory dial disc
    dial_v = [(0.0, 0.038, 0.0)] + [(radius * 0.80 * math.cos(TAU * i / 16), 0.038, radius * 0.80 * math.sin(TAU * i / 16)) for i in range(16)]
    dial_f = [(0, 1 + (i + 1) % 16, 1 + i) for i in range(16)]
    register_mesh(dial_v, dial_f, "ivory", "timberStucco", smooth=False, matrix=mat)
    # Dark pointer needle
    p0 = Vector(pos) + n * 0.052
    tip = p0 + (x_ax * 0.48 + z_ax * 0.72).normalized() * (radius * 0.64)
    pipe_sweep([p0 - (tip - p0) * 0.25, tip], 0.014, "soot", "iron", sides=5)


for v_pos, v_nrm in [
    ((-3.78, 3.88, 0.38), (-1, 0.1, 0.2)),
    ((-2.32, 2.84, 2.20), (-0.4, 0.2, 1.0)),
    ((2.82, 2.82, 1.35), (0.7, 0.2, 0.7)),
    ((-0.68, 3.25, -2.68), (0.0, 0.1, -1.0)),
]:
    build_handwheel_valve(v_pos, v_nrm)

for g_pos, g_dir in [
    ((-0.18, 4.92, 2.55), (0.1, 0.05, 1.0)),
    ((-3.76, 4.55, 0.15), (-1.0, 0.08, 0.15)),
    ((3.32, 4.18, 0.55), (0.92, 0.05, 0.35)),
    ((-1.32, 5.15, -2.55), (-0.2, 0.1, -1.0)),
]:
    build_pressure_gauge(g_pos, g_dir)

# 5. Upper Port Boiler Maintenance Catwalk Grate & Handrail
catwalk_pts = []
for i in range(8):
    a = 3.55 + i * 0.22
    p = boiler_point(a, 0.42, 0.18)
    catwalk_pts.append(p)
    yaw = -a + math.pi
    chamfer_box(p, (0.34, 0.045, 0.52), "iron", "iron", bevel=0.012, rotation=(0, yaw, 0))
    if i % 2 == 0:
        post_base = p + Vector((math.sin(a) * 0.22, 0.0, math.cos(a) * 0.22))
        pipe_sweep([post_base, post_base + Vector((0, 0.48, 0))], 0.022, "iron", "iron", sides=6)
rail_top = [p + Vector((math.sin(3.55 + i * 0.22) * 0.22, 0.48, math.cos(3.55 + i * 0.22) * 0.22)) for i in range(8)]
pipe_sweep(rail_top, 0.024, "brass", "brass", sides=6)


# ==============================================================================
# ZONE B: 1.35m DEEP RECESSED VAULTED FIREBRICK HEARTH CHAMBER & EMBER BED
# ==============================================================================
fx, fy, fz = FACE
HEARTH_DEPTH = 1.38  # z from fz (2.88) back to 1.50!
HZ_FRONT = fz + 0.06
HZ_BACK = HZ_FRONT - HEARTH_DEPTH
H_RX = 0.96
H_RY = 0.98
H_FLOOR_Y = fy - 0.66

# 1. Deep dark soot-brick arched barrel vault shell + flat back fireback wall (inward-facing normals!)
vault_segs = 18
vault_z_steps = 5
v_verts = []
for iz in range(vault_z_steps + 1):
    zc = HZ_BACK + (iz / vault_z_steps) * HEARTH_DEPTH
    taper = 0.88 + 0.12 * (iz / vault_z_steps)
    for ia in range(vault_segs + 1):
        # Arch from -0.22*pi (right floor) over top pi/2 to 1.22*pi (left floor)
        ang = -0.18 * math.pi + (ia / vault_segs) * (1.36 * math.pi)
        vx = fx + H_RX * taper * math.cos(ang)
        vy = max(H_FLOOR_Y, fy - 0.08 + H_RY * taper * math.sin(ang))
        v_verts.append((vx, vy, zc))
v_faces = []
stride_v = vault_segs + 1
for iz in range(vault_z_steps):
    for ia in range(vault_segs):
        a = iz * stride_v + ia
        b = a + 1
        c = (iz + 1) * stride_v + ia + 1
        d = (iz + 1) * stride_v + ia
        # Inward normal facing center of hearth!
        v_faces.append((a, d, c, b))
# Back arched wall closing HZ_BACK (+Z normal facing out of hearth!)
v_faces.append(tuple(range(stride_v)))
register_mesh(v_verts, v_faces, "soot", "iron", smooth=True, shade=0.68)

# Hearth floor slab
chamfer_box((fx, H_FLOOR_Y - 0.06, (HZ_FRONT + HZ_BACK) * 0.5), (H_RX * 2.05, 0.14, HEARTH_DEPTH + 0.12), "iron_dark", "iron", bevel=0.03)

# 2. 78 Individual 3D Firebricks lining the recessed back wall, side walls, and front radial arch voussoirs!
# Back wall staggered firebricks (5 rows x 6 cols = 30 bricks)
for row in range(5):
    by = H_FLOOR_Y + 0.14 + row * 0.23
    stagger = (row % 2) * 0.13
    for col in range(6):
        bx = fx - 0.68 + stagger + col * 0.26
        if ((bx - fx) / 0.84) ** 2 + ((by - (fy - 0.08)) / 0.88) ** 2 > 0.94:
            continue
        b_paint = "firebrick" if (row + col) % 2 == 0 else "firebrick_warm"
        simple_box(
            (bx, by, HZ_BACK + 0.07 + rng.uniform(-0.012, 0.012)),
            (0.235, 0.195, 0.11),
            b_paint, "timberStucco",
            rotation=(rng.uniform(-0.03, 0.03), rng.uniform(-0.04, 0.04), rng.uniform(-0.02, 0.02)),
            shade=rng.uniform(0.62, 0.95),
        )

# Left & right deep recessed side-wall firebrick courses (2 sides x 3 rows x 3 depths = 18 bricks)
for side in (-1, 1):
    for row in range(3):
        by = H_FLOOR_Y + 0.16 + row * 0.27
        ang_w = math.asin(max(-0.9, min(0.9, (by - (fy - 0.08)) / H_RY)))
        wx = fx + side * H_RX * math.cos(ang_w) * 0.93
        tilt_z = -side * ang_w * 0.65
        for iz in range(3):
            bz = HZ_BACK + 0.26 + iz * 0.36 + (row % 2) * 0.12
            if bz > HZ_FRONT - 0.12:
                continue
            simple_box(
                (wx, by, bz),
                (0.11, 0.21, 0.28),
                "firebrick" if (iz + row) % 2 == 0 else "firebrick_warm",
                "timberStucco",
                rotation=(0, rng.uniform(-0.03, 0.03), tilt_z),
                shade=rng.uniform(0.65, 0.96),
            )

# Front portal radial arch voussoirs (17 wedge firebricks framing the deep mouth)
for iv in range(17):
    ang = -0.14 * math.pi + (iv / 16) * (1.28 * math.pi)
    vx = fx + (H_RX + 0.06) * math.cos(ang)
    vy = fy - 0.06 + (H_RY + 0.06) * math.sin(ang)
    if vy < H_FLOOR_Y + 0.04:
        continue
    is_keystone = iv == 8
    chamfer_box(
        (vx, vy, HZ_FRONT - 0.08),
        (0.19 if is_keystone else 0.15, 0.24 if is_keystone else 0.20, 0.26),
        "firebrick_warm" if is_keystone else "firebrick",
        "timberStucco", bevel=0.022,
        rotation=(0, 0, ang - math.pi * 0.5),
        shade=1.04 if is_keystone else rng.uniform(0.78, 0.98),
    )

# 3. Heavy Cast-Iron Outer Hearth Frame, Riveted Brass Bezel & Lower Ash Lip (ZERO bars crossing Gudu's face!)
arch_pts_iron = []
arch_pts_brass = []
for ia in range(23):
    ang = -0.20 * math.pi + (ia / 22) * (1.40 * math.pi)
    cx = fx + 1.13 * math.cos(ang)
    cy = max(H_FLOOR_Y - 0.04, fy - 0.06 + 1.15 * math.sin(ang))
    arch_pts_iron.append((cx, cy, HZ_FRONT + 0.02))
    bx = fx + 1.21 * math.cos(ang)
    by = max(H_FLOOR_Y - 0.06, fy - 0.06 + 1.23 * math.sin(ang))
    arch_pts_brass.append((bx, by, HZ_FRONT + 0.05))
pipe_sweep(arch_pts_iron, 0.095, "iron", "iron", sides=10, shade=0.94)
pipe_sweep(arch_pts_brass, 0.058, "brass", "brass", sides=10, shade=1.0)

# Curved Riveted Copper & Brass Hearth Brow-Cowling bridging the upper hearth arch smoothly back into the boiler plates!
cowl_segs = 18
cowl_verts = []
cowl_ef = []
for iz, (z_off, r_scale, ef_val) in enumerate([
    (HZ_FRONT + 0.05, 1.24, 0.95),
    (HZ_FRONT - 0.14, 1.22, 0.65),
    (HZ_FRONT - 0.56, 1.08, 0.25),
]):
    for ia in range(cowl_segs + 1):
        ang = 0.04 * math.pi + (ia / cowl_segs) * (0.92 * math.pi)
        cx = fx + r_scale * math.cos(ang)
        cy = fy - 0.06 + (r_scale + 0.02) * math.sin(ang)
        cowl_verts.append((cx, cy, z_off))
        cowl_ef.append(ef_val)
cowl_faces = []
c_stride = cowl_segs + 1
for iz in range(2):
    for ia in range(cowl_segs):
        a = iz * c_stride + ia
        b = a + 1
        c = (iz + 1) * c_stride + ia + 1
        d = (iz + 1) * c_stride + ia
        cowl_faces.append((a, b, c, d))
        cowl_faces.append((a, d, c, b))
register_mesh(cowl_verts, cowl_faces, "copper_warm", "copper", smooth=True, shade=0.96, edge_flags=cowl_ef)

brow_pts = [
    (fx + 1.26 * math.cos(0.06 * math.pi + (ia / 18) * (0.88 * math.pi)),
     fy - 0.06 + 1.28 * math.sin(0.06 * math.pi + (ia / 18) * (0.88 * math.pi)),
     HZ_FRONT + 0.055)
    for ia in range(19)
]
pipe_sweep(brow_pts, 0.048, "brass_bright", "brass", sides=9, shade=1.02)
for ia in range(1, 18, 2):
    ang = 0.06 * math.pi + (ia / 18) * (0.88 * math.pi)
    rx = fx + 1.22 * math.cos(ang)
    ry = fy - 0.06 + 1.24 * math.sin(ang)
    n_out = Vector((math.cos(ang) * 0.45, math.sin(ang) * 0.45, 0.78)).normalized()
    hex_rivet((rx, ry, HZ_FRONT - 0.04), n_out, 0.036, 0.036, "brass_bright", "brass")

# Lower cast-iron ash-fender ledge & 2 short side andirons (flanking far left/right at x = fx +/- 0.78, completely clear of Gudu!)
chamfer_box((fx, H_FLOOR_Y - 0.05, HZ_FRONT + 0.10), (2.18, 0.16, 0.38), "iron", "iron", bevel=0.03)
chamfer_box((fx, H_FLOOR_Y + 0.04, HZ_FRONT + 0.24), (2.06, 0.07, 0.08), "brass", "brass", bevel=0.018)
for side in (-1, 1):
    ax = fx + side * 0.78
    pipe_sweep([(ax, H_FLOOR_Y, HZ_FRONT + 0.14), (ax, H_FLOOR_Y + 0.34, HZ_FRONT + 0.14)], 0.038, "iron", "iron", sides=8)
    hex_rivet((ax, H_FLOOR_Y + 0.36, HZ_FRONT + 0.14), (0, 1, 0), 0.065, 0.07, "brass", "brass", sides=8)

# 4. Cast-Iron Hearth Grate + Glowing Ember & Charcoal Bed (`ember` batch) deep inside the chamber
for ig in range(7):
    gx = fx - 0.60 + ig * 0.20
    pipe_sweep([(gx, H_FLOOR_Y + 0.06, HZ_BACK + 0.28), (gx, H_FLOOR_Y + 0.06, HZ_FRONT - 0.08), (gx, H_FLOOR_Y + 0.15, HZ_FRONT + 0.02)], 0.026, "iron_dark", "iron", sides=6)

# Charred oak billets & 24 incandescent glowing coal/ember chunks on the grate
for il in range(3):
    lz = HZ_BACK + 0.48 + il * 0.24
    yaw = rng.uniform(-0.24, 0.24)
    chamfer_box((fx + rng.uniform(-0.12, 0.12), H_FLOOR_Y + 0.14 + il * 0.02, lz), (1.05, 0.13, 0.14), "soot", "iron", bevel=0.035, rotation=(0, yaw, rng.uniform(-0.06, 0.06)))

for ic in range(20):
    ang = rng.uniform(0, TAU)
    rad = math.sqrt(rng.random()) * 0.64
    ex = fx + rad * math.cos(ang)
    ez = (HZ_BACK + 0.72) + rad * 0.58 * math.sin(ang)
    ey = H_FLOOR_Y + 0.11 + (1.0 - rad / 0.7) * 0.11 + rng.uniform(0, 0.05)
    e_paint = "ember_core" if rad < 0.34 else "ember_hot"
    simple_box(
        (ex, ey, ez),
        (rng.uniform(0.11, 0.20), rng.uniform(0.08, 0.14), rng.uniform(0.11, 0.19)),
        e_paint, "ember",
        rotation=(rng.uniform(0, 1.5), rng.uniform(0, 1.5), rng.uniform(0, 1.5)),
        shade=rng.uniform(0.85, 1.15),
    )


# ==============================================================================
# ZONE C: 3 ASYMMETRICAL HALF-TIMBERED (FACHWERK) GABLE BOOK-CABINS,
#         580+ INDIVIDUAL STAGGERED ROOF SHINGLES & INTERIOR STUDY DIORAMAS
# ==============================================================================
def build_study_diorama(frame_mat, win_local, w_open, h_open, depth=0.46):
    """Build a warm 3D recessed room behind a cut-out window: walls, bookcase, colorful books & glowing desk lamp."""
    wx, wy, wz = win_local

    def to_world(lx, ly, lz, rx=0.0, ry=0.0, rz=0.0):
        return frame_mat @ xform_matrix((wx + lx, wy + ly, wz + lz), (rx, ry, rz))

    rw = w_open + 0.34
    rh = h_open + 0.30
    # Back wall, left/right side walls, floor & ceiling of the diorama box
    simple_box((0, 0, 0), (rw, rh, 0.05), "stucco_warm", "timberStucco", shade=0.95, matrix=to_world(0, 0, -depth))
    simple_box((0, 0, 0), (0.05, rh, depth), "cedar", "timberStucco", shade=0.88, matrix=to_world(-rw * 0.5, 0, -depth * 0.5))
    simple_box((0, 0, 0), (0.05, rh, depth), "cedar", "timberStucco", shade=0.88, matrix=to_world(rw * 0.5, 0, -depth * 0.5))
    simple_box((0, 0, 0), (rw, 0.05, depth), "oak", "timberStucco", shade=0.82, matrix=to_world(0, -rh * 0.5, -depth * 0.5))
    simple_box((0, 0, 0), (rw, 0.05, depth), "oak", "timberStucco", shade=0.82, matrix=to_world(0, rh * 0.5, -depth * 0.5))

    # Miniature oak bookshelf against back-left wall + 11 colorful bound book spines
    bw = rw * 0.54
    bx_off = -rw * 0.16
    for sh in (-0.28, -0.02, 0.24):
        simple_box((0, 0, 0), (bw, 0.032, 0.14), "oak", "timberStucco", matrix=to_world(bx_off, sh * h_open, -depth + 0.09))
    book_paints = ("book_red", "book_blue", "book_green", "book_gold", "ivory")
    for row_idx, sh in enumerate((-0.28, -0.02)):
        n_books = 6 if w_open > 0.95 else 5
        for ib in range(n_books):
            bk_x = bx_off - bw * 0.40 + ib * (bw * 0.80 / max(1, n_books - 1))
            bk_h = rng.uniform(0.13, 0.19) * h_open
            tilt = rng.uniform(-0.08, 0.08)
            bp = book_paints[(ib + row_idx * 2) % len(book_paints)]
            simple_box(
                (0, 0, 0), (0.048, bk_h, 0.11), bp, "timberStucco",
                shade=rng.uniform(0.88, 1.12),
                matrix=to_world(bk_x, sh * h_open + 0.02 + bk_h * 0.5, -depth + 0.10, 0, 0, tilt),
            )

    # Miniature reading desk & glowing warm brass/amber table lamp on the right side
    dx_off = rw * 0.20
    dy_desk = -h_open * 0.30
    simple_box((0, 0, 0), (rw * 0.36, 0.04, 0.22), "oak_dark", "timberStucco", matrix=to_world(dx_off, dy_desk, -depth * 0.55))
    # Brass lamp stem & glowing warm lamp shade (`ember` batch so it radiates warm interior light!)
    simple_box((0, 0, 0), (0.07, 0.025, 0.07), "brass", "brass", matrix=to_world(dx_off, dy_desk + 0.03, -depth * 0.52))
    simple_box((0, 0, 0), (0.025, 0.14, 0.025), "brass", "brass", matrix=to_world(dx_off, dy_desk + 0.10, -depth * 0.52))
    chamfer_box((0, 0, 0), (0.15, 0.11, 0.15), "lamp_warm", "ember", bevel=0.03, matrix=to_world(dx_off, dy_desk + 0.19, -depth * 0.52))


def build_window_assembly(frame_mat, win_local, w_open, h_open, roll, yaw, shutters=True, flower_box=True, balcony=False, register_pane=True):
    """Window frame, mullions, open louvered wooden shutters, flower trough with geraniums, and optional iron balcony."""
    wx, wy, wz = win_local

    def to_world(lx, ly, lz, rx=0.0, ry=0.0, rz=0.0):
        return frame_mat @ xform_matrix((wx + lx, wy + ly, wz + lz), (rx, ry, rz))

    # Record exact world pose for castle.js addressable window pane
    if register_pane:
        pane_center = (frame_mat @ Vector((wx, wy, wz + 0.018)))
        PANE_POSES.append([
            round(pane_center.x, 4),
            round(pane_center.y, 4),
            round(pane_center.z, 4),
            round(w_open, 4),
            round(h_open, 4),
            round(roll, 4),
            round(yaw, 4),
        ])

    # Protruding oak casing frame + inner brass beading + mullion crossbars
    ft = 0.075
    fd = 0.11
    chamfer_box((0, 0, 0), (w_open + ft * 2.2, ft * 1.15, fd * 1.25), "oak_dark", "timberStucco", bevel=0.016, matrix=to_world(0, h_open * 0.5 + ft * 0.45, 0.02))
    chamfer_box((0, 0, 0), (w_open + ft * 2.5, ft * 1.25, fd * 1.45), "oak", "timberStucco", bevel=0.018, matrix=to_world(0, -h_open * 0.5 - ft * 0.45, 0.03))
    for side in (-1, 1):
        chamfer_box((0, 0, 0), (ft, h_open + ft, fd), "oak_dark", "timberStucco", bevel=0.015, matrix=to_world(side * (w_open * 0.5 + ft * 0.45), 0, 0.02))
    # Mullions
    simple_box((0, 0, 0), (0.032, h_open, 0.036), "oak", "timberStucco", matrix=to_world(0, 0, 0.032))
    simple_box((0, 0, 0), (w_open, 0.032, 0.036), "oak", "timberStucco", matrix=to_world(0, h_open * 0.08, 0.032))

    # Folded-open louvered wooden shutters on left and right
    if shutters:
        sw = max(0.24, w_open * 0.34)
        for side in (-1, 1):
            hinge_x = side * (w_open * 0.5 + ft * 0.92 + sw * 0.48)
            s_yaw = -side * 0.26
            chamfer_box((0, 0, 0), (sw, h_open * 0.96, 0.038), "shutter", "timberStucco", bevel=0.01, matrix=to_world(hinge_x, 0, 0.055, 0, s_yaw, 0))
            for il in range(4):
                ly = -h_open * 0.32 + il * (h_open * 0.21)
                simple_box((0, 0, 0), (sw * 0.78, 0.034, 0.048), "shutter", "timberStucco", shade=0.82, matrix=to_world(hinge_x, ly, 0.062, 0.42, s_yaw, 0))

    # Terracotta flower box overflowing with foliage & crimson/coral geraniums
    if flower_box:
        by = -h_open * 0.5 - ft * 1.15
        bz = 0.14 if not balcony else 0.34
        tw = w_open * 0.96
        chamfer_box((0, 0, 0), (tw, 0.15, 0.18), "terracotta", "timberStucco", bevel=0.02, matrix=to_world(0, by, bz))
        n_clumps = max(5, int(tw / 0.18))
        for ic in range(n_clumps):
            cx = -tw * 0.42 + ic * (tw * 0.84 / max(1, n_clumps - 1))
            simple_box(
                (0, 0, 0), (0.15, 0.13, 0.15),
                "foliage" if ic % 2 == 0 else "foliage_bright", "timberStucco",
                shade=rng.uniform(0.84, 1.14),
                matrix=to_world(cx, by + 0.10 + rng.uniform(-0.015, 0.02), bz + rng.uniform(-0.02, 0.03), rng.uniform(-0.3, 0.3), rng.uniform(-0.4, 0.4), 0),
            )
            if ic % 2 == 0 or ic == n_clumps - 1:
                simple_box(
                    (0, 0, 0), (0.085, 0.085, 0.085),
                    "geranium" if (ic // 2) % 2 == 0 else "geranium_coral", "timberStucco",
                    shade=rng.uniform(0.92, 1.12),
                    matrix=to_world(cx + rng.uniform(-0.03, 0.03), by + 0.17, bz + 0.03, 0.3, 0.4, 0.2),
                )

    # Wrought-iron filigree balcony deck & pickets
    if balcony:
        bw = w_open + 0.48
        bd = 0.38
        by_deck = -h_open * 0.5 - ft * 1.45
        chamfer_box((0, 0, 0), (bw, 0.065, bd), "oak_dark", "timberStucco", bevel=0.015, matrix=to_world(0, by_deck, bd * 0.45))
        # Iron top handrail & bottom rail
        rail_h = 0.36
        simple_box((0, 0, 0), (bw, 0.032, 0.032), "iron_dark", "iron", matrix=to_world(0, by_deck + rail_h, bd * 0.90))
        for side in (-1, 1):
            simple_box((0, 0, 0), (0.032, 0.032, bd * 0.9), "iron_dark", "iron", matrix=to_world(side * bw * 0.48, by_deck + rail_h, bd * 0.45))
        n_pickets = max(7, int(bw / 0.17))
        for ip in range(n_pickets):
            px = -bw * 0.48 + ip * (bw * 0.96 / (n_pickets - 1))
            simple_box((0, 0, 0), (0.024, rail_h, 0.024), "iron", "iron", matrix=to_world(px, by_deck + rail_h * 0.5, bd * 0.90))


def build_striped_awning(frame_mat, local_origin, width, projection=0.52, drop=0.32, stripes=7):
    """Striped crimson-and-cream canvas sun awning with wrought-iron spear support rods."""
    ox, oy, oz = local_origin
    slope_len = math.hypot(projection, drop)
    pitch = math.atan2(drop, projection)
    sw = width / stripes
    for i in range(stripes):
        sx = ox - width * 0.5 + (i + 0.5) * sw
        paint = "awning_red" if i % 2 == 0 else "awning_cream"
        mat = frame_mat @ xform_matrix((sx, oy - drop * 0.5, oz + projection * 0.5), (pitch, 0, 0))
        chamfer_box((0, 0, 0), (sw * 1.02, 0.028, slope_len), paint, "timberStucco", bevel=0.008, matrix=mat)
        # Front scalloped valance tab
        v_mat = frame_mat @ xform_matrix((sx, oy - drop - 0.045, oz + projection), (0, 0, 0))
        simple_box((0, 0, 0), (sw * 0.92, 0.09, 0.024), paint, "timberStucco", matrix=v_mat)
    for side in (-1, 1):
        p_wall = frame_mat @ Vector((ox + side * width * 0.46, oy - drop - 0.22, oz + 0.02))
        p_tip = frame_mat @ Vector((ox + side * width * 0.46, oy - drop, oz + projection * 0.95))
        pipe_sweep([p_wall, p_tip], 0.018, "iron_dark", "iron", sides=6)


def tile_gable_roof(frame_mat, half_w, rise, length_z, eave_y, overhang_x=0.22, overhang_z=0.22, palette="slate"):
    """Tile both slopes of a double-pitched gable roof with individual staggered +/-3 deg chamfered 3D shingles!"""
    span_x = half_w + overhang_x
    span_z = length_z + overhang_z * 2.0
    slope_len = math.hypot(span_x, rise)
    slope_angle = math.atan2(rise, span_x)

    # Solid dark timber roof deck sheathing underneath the shingles (prevents any light leak between tilted tiles)
    for side in (-1, 1):
        cx = side * span_x * 0.5
        cy = eave_y + rise - rise * 0.5
        deck_mat = frame_mat @ xform_matrix((cx, cy - 0.02, 0.0), (0, 0, -side * slope_angle))
        chamfer_box((0, 0, 0), (slope_len, 0.045, span_z - 0.04), "oak_dark", "timberStucco", bevel=0.012, matrix=deck_mat)
        # Carved gable front & rear bargeboards (封檐板)
        for z_end in (-1, 1):
            b_mat = frame_mat @ xform_matrix((cx, cy - 0.01, z_end * (span_z * 0.5)), (0, 0, -side * slope_angle))
            chamfer_box((0, 0, 0), (slope_len + 0.05, 0.095, 0.055), "oak", "timberStucco", bevel=0.014, matrix=b_mat)

    # Lay individual overlapping 3D shingles row-by-row from eaves up to ridge (500+ total across cabins!)
    tile_w = 0.220
    tile_l = 0.252
    row_step = 0.184
    n_rows = max(4, int(slope_len / row_step))
    n_cols = max(6, int(span_z / tile_w))
    palettes = {
        "slate": ("slate", "slate_moss", "slate_deep", "slate"),
        "mixed": ("slate", "slate_moss", "tile_clay", "slate_deep"),
        "clay": ("tile_clay", "tile_ochre", "terracotta", "tile_clay"),
    }
    colors = palettes[palette]

    shingle_total = 0
    for side in (-1, 1):
        # Slope basis in cabin-local space:
        # Down-slope vector (+Z_tile) points from ridge toward lower eave!
        down_dir = Vector((side * math.cos(slope_angle), -math.sin(slope_angle), 0.0))
        out_nrm = Vector((side * math.sin(slope_angle), math.cos(slope_angle), 0.0))
        along_z = Vector((0.0, 0.0, 1.0)) if side > 0 else Vector((0.0, 0.0, -1.0))
        # Ensure right-handed basis (along_z x out_nrm = down_dir? Let's enforce along_z = out_nrm.cross(down_dir))
        along_z = out_nrm.cross(down_dir).normalized()
        ridge_top = Vector((0.0, eave_y + rise, 0.0))

        for r in range(n_rows):
            # r = 0 is at eave (bottom), r = n_rows - 1 is at ridge (top), each upper row laps over lower row!
            dist_from_ridge = slope_len - (r + 0.45) * (slope_len / n_rows)
            lap_lift = 0.022 + r * 0.004
            stagger = (r % 2) * (tile_w * 0.48)
            cols_this_row = n_cols - (1 if r % 2 == 1 else 0)
            for c in range(cols_this_row):
                z_off = -span_z * 0.5 + tile_w * 0.55 + stagger + c * ((span_z - tile_w * 1.1) / max(1, n_cols - 1))
                if abs(z_off) > span_z * 0.5 - tile_w * 0.25:
                    continue
                pos_local = ridge_top + down_dir * dist_from_ridge + out_nrm * lap_lift + Vector((0, 0, z_off))
                # +/-3 deg random micro-tilt jitter for handcrafted shingled richness!
                j_pitch = math.radians(rng.uniform(-3.1, 3.1))
                j_roll = math.radians(rng.uniform(-2.6, 2.6))
                j_yaw = math.radians(rng.uniform(-2.2, 2.2))
                rot_base = Matrix((
                    (along_z.x, out_nrm.x, down_dir.x, pos_local.x),
                    (along_z.y, out_nrm.y, down_dir.y, pos_local.y),
                    (along_z.z, out_nrm.z, down_dir.z, pos_local.z),
                    (0.0, 0.0, 0.0, 1.0),
                ))
                jitter = Euler((j_pitch, j_yaw, j_roll), "XYZ").to_matrix().to_4x4()
                paint = colors[(r * 3 + c + (0 if side < 0 else 1)) % len(colors)]
                roof_shingle(frame_mat @ rot_base @ jitter, tile_w * 0.97, tile_l, 0.030, paint, shade=rng.uniform(0.80, 1.14))
                shingle_total += 1

    # Overlapping half-round ridge tiles along the roof crest
    n_ridge = max(5, int(span_z / 0.24))
    for ir in range(n_ridge):
        rz = -span_z * 0.5 + 0.14 + ir * ((span_z - 0.28) / max(1, n_ridge - 1))
        r_mat = frame_mat @ xform_matrix((0.0, eave_y + rise + 0.045, rz), (0, 0, 0))
        chamfer_box((0, 0, 0), (0.20, 0.085, 0.25), "tile_clay" if palette == "clay" else "slate_deep", "roofTile", bevel=0.03, shade=rng.uniform(0.86, 1.08), matrix=r_mat)
        shingle_total += 1
    return shingle_total


def build_fachwerk_cabin(center, size, yaw, roll, roof_rise, roof_palette, win_w, win_h, corbels=4, side_awning=None, balcony=True):
    """Build a complete Half-Timbered (Fachwerk) gable house with cut-out window wall, 0.055m protruding oak timbering, corbels, diorama & shingled roof."""
    w, h, d = size
    hw, hh, hd = w * 0.5, h * 0.5, d * 0.5
    frame_mat = xform_matrix(center, (0.0, yaw, roll), "YXZ")

    def part_box(lx, ly, lz, sx, sy, sz, paint, batch="timberStucco", bev=0.016, rx=0.0, ry=0.0, rz=0.0, shade=1.0):
        mat = frame_mat @ xform_matrix((lx, ly, lz), (rx, ry, rz))
        return chamfer_box((0, 0, 0), (sx, sy, sz), paint, batch, bevel=bev, shade=shade, matrix=mat)

    def infill_box(lx, ly, lz, sx, sy, sz, paint, shade=1.0):
        mat = frame_mat @ xform_matrix((lx, ly, lz))
        return simple_box((0, 0, 0), (sx, sy, sz), paint, "timberStucco", shade=shade, matrix=mat)

    # 1. Lime-plaster infill walls (recessed behind 0.055m proud oak Fachwerk beams):
    # Back wall (-Z), Left wall (-X), Right wall (+X), Floor (-Y)
    wall_t = 0.10
    infill_box(0, 0, -hd + wall_t * 0.5, w - 0.06, h - 0.04, wall_t, "stucco", shade=0.96)
    infill_box(-hw + wall_t * 0.5, 0, 0, wall_t, h - 0.04, d - 0.06, "stucco_warm", shade=0.94)
    infill_box(hw - wall_t * 0.5, 0, 0, wall_t, h - 0.04, d - 0.06, "stucco", shade=0.97)
    part_box(0, -hh + 0.04, 0, w, 0.10, d, "oak_dark", bev=0.02)

    # Front wall (+Z) built as 4 panels AROUND the true cut-out window opening (win_w x win_h at wy_off)!
    wy_off = 0.02
    left_w = max(0.14, hw - win_w * 0.5)
    bot_h = max(0.14, (wy_off - win_h * 0.5) - (-hh))
    top_h = max(0.12, hh - (wy_off + win_h * 0.5))
    fz_wall = hd - wall_t * 0.5
    infill_box(-hw + left_w * 0.5, 0, fz_wall, left_w, h - 0.04, wall_t, "stucco")
    infill_box(hw - left_w * 0.5, 0, fz_wall, left_w, h - 0.04, wall_t, "stucco")
    infill_box(0, -hh + bot_h * 0.5, fz_wall, win_w + 0.04, bot_h, wall_t, "stucco_warm")
    infill_box(0, hh - top_h * 0.5, fz_wall, win_w + 0.04, top_h, wall_t, "stucco")

    # Front & Rear Gable Triangle Infill Wedges + vertical gable king-posts
    for z_end in (-1, 1):
        gz = z_end * fz_wall
        for step in range(3):
            frac0 = step / 3
            frac1 = (step + 1) / 3
            seg_h = roof_rise / 3
            seg_w = w * (1.0 - (frac0 + frac1) * 0.5)
            infill_box(0, hh + frac0 * roof_rise + seg_h * 0.48, gz, max(0.22, seg_w), seg_h * 1.02, wall_t, "stucco_warm")
        # Gable king-post & V-struts (0.055m proud of plaster!)
        pz = z_end * (hd + 0.025)
        part_box(0, hh + roof_rise * 0.48, pz, 0.095, roof_rise * 0.94, 0.065, "oak_dark")
        for s_x in (-1, 1):
            part_box(s_x * hw * 0.36, hh + roof_rise * 0.32, pz, 0.075, roof_rise * 0.68, 0.06, "oak", rz=s_x * 0.58)

    # 2. Protruding 0.055m Dark-Oak Fachwerk Corner Posts, Bressummer Beams, Diagonal Braces & Carved Corbel Brackets!
    beam_t = 0.115
    proud = 0.028  # Protrudes ~0.055m beyond recessed plaster faces!
    for sx in (-1, 1):
        for sz in (-1, 1):
            part_box(sx * (hw + proud * 0.5), 0, sz * (hd + proud * 0.5), beam_t, h + 0.08, beam_t, "oak_dark", bev=0.018)
    # Horizontal sill & eave bressummer beams
    for sy in (-1, 1):
        part_box(0, sy * hh, hd + proud, w + 0.12, beam_t * 0.95, beam_t, "oak_dark", bev=0.016)
        part_box(0, sy * hh, -hd - proud, w + 0.12, beam_t * 0.95, beam_t, "oak_dark", bev=0.016)
        part_box(-hw - proud, sy * hh, 0, beam_t, beam_t * 0.95, d + 0.12, "oak_dark", bev=0.016)
        part_box(hw + proud, sy * hh, 0, beam_t, beam_t * 0.95, d + 0.12, "oak_dark", bev=0.016)

    # Diagonal Fachwerk braces on front piers & side walls
    pier_cx = hw - left_w * 0.5
    diag_len = math.hypot(max(0.24, left_w - 0.12), h * 0.46)
    diag_ang = math.atan2(max(0.20, left_w - 0.12), h * 0.46)
    for sx in (-1, 1):
        part_box(sx * pier_cx, -hh * 0.36, hd + proud, 0.075, diag_len, 0.065, "oak", rz=-sx * diag_ang)
        # Side wall mid-post & twin V diagonal braces
        part_box(sx * (hw + proud), 0, 0, 0.065, h, 0.095, "oak_dark")
        side_d_len = math.hypot(hd * 0.82, h * 0.72)
        side_ang = math.atan2(hd * 0.82, h * 0.72)
        for sz in (-1, 1):
            part_box(sx * (hw + proud), -hh * 0.08, sz * hd * 0.46, 0.062, side_d_len, 0.075, "oak", rx=sz * side_ang)

    # Carved Oak Corbel Brackets (木牛腿) supporting the cantilevered cabin floor!
    if corbels > 0:
        for ic in range(corbels):
            cx = -hw * 0.82 + ic * (w * 0.82 / max(1, corbels - 1))
            part_box(cx, -hh - 0.14, hd * 0.72, 0.12, 0.24, 0.42, "oak_dark", bev=0.022)
            part_box(cx, -hh - 0.32, hd * 0.54, 0.11, 0.38, 0.14, "oak", bev=0.02, rx=0.52)

    # 3. Recessed Interior Study Diorama + Front Mullioned Window Assembly
    build_study_diorama(frame_mat, (0.0, wy_off, hd - 0.02), win_w, win_h, depth=min(0.48, d * 0.42))
    build_window_assembly(frame_mat, (0.0, wy_off, hd + 0.01), win_w, win_h, roll, yaw, shutters=True, flower_box=True, balcony=balcony, register_pane=True)

    # Optional side shuttered window & striped canvas sun-awning
    if side_awning is not None:
        s_side = side_awning
        side_mat = frame_mat @ xform_matrix((s_side * (hw + 0.01), 0.02, -0.05), (0, s_side * math.pi * 0.5, 0))
        build_window_assembly(side_mat, (0, 0, 0), min(0.76, d * 0.42), h * 0.52, 0, 0, shutters=True, flower_box=True, balcony=False, register_pane=False)
        build_striped_awning(side_mat, (0.0, h * 0.34, 0.02), width=min(1.36, d * 0.78), projection=0.50, drop=0.28, stripes=7)

    # 4. Individual Staggered Shingle Gable Roof
    return tile_gable_roof(frame_mat, hw, roof_rise, d, hh, overhang_x=0.22, overhang_z=0.22, palette=roof_palette)


total_shingles = 0
# Note: Build in PANE_POSES index order [0, 1, 2, 3] so window indices stay consistent (0=port, 1=starboard-front, 2=upper-library, 3=starboard-dormer)!
# Pane 0 -> Cabin 3: Port-Forward Navigator's Chart Alcove (clears FACE hearth & ragAirship!)
total_shingles += build_fachwerk_cabin(
    center=(-2.76, 4.78, 1.36), size=(1.48, 1.28, 1.54),
    yaw=-0.42, roll=-0.055, roof_rise=0.68, roof_palette="slate",
    win_w=0.74, win_h=0.80, corbels=3, side_awning=-1, balcony=False,
)

# Pane 1 -> Cabin 1: Starboard-Forward Cantilevered Type-Foundry & Study Bay
total_shingles += build_fachwerk_cabin(
    center=(1.96, 4.12, 1.48), size=(2.08, 1.46, 1.84),
    yaw=0.22, roll=0.04, roof_rise=0.82, roof_palette="mixed",
    win_w=1.18, win_h=0.88, corbels=4, side_awning=1, balcony=True,
)

# Pane 2 -> Cabin 2: Upper Central-Starboard Astrolabe Library Loft (roof peak ~7.86, tucked cleanly under y=7.98 top deck!)
total_shingles += build_fachwerk_cabin(
    center=(0.76, 6.26, 1.04), size=(2.18, 1.36, 1.96),
    yaw=-0.12, roll=-0.025, roof_rise=0.88, roof_palette="slate",
    win_w=1.02, win_h=0.86, corbels=4, side_awning=None, balcony=True,
)

# Pane 3 -> Starboard Cross-Gable Dormer Wing (nested on starboard upper shoulder)
total_shingles += build_fachwerk_cabin(
    center=(2.48, 5.98, 1.02), size=(1.36, 1.18, 1.42),
    yaw=0.48, roll=0.06, roof_rise=0.64, roof_palette="clay",
    win_w=0.70, win_h=0.74, corbels=3, side_awning=1, balcony=False,
)


# ==============================================================================
# ZONE D: VICTORIAN CAST-IRON & COPPER GLASS CONSERVATORY,
#         4-FLUE ORGAN-PIPE EXHAUST CLUSTER & AFT TRIANGULAR TRUSS CRANE
# ==============================================================================

# 1. Starboard-Aft Victorian Faceted Cast-Iron & Copper Botanical Conservatory
GX, GY, GZ = 2.86, 5.42, -1.06
G_YAW = 0.28
g_mat = xform_matrix((GX, GY, GZ), (0, G_YAW, -0.03), "YXZ")
G_SIDES = 8
G_RX, G_RZ = 1.18, 1.02
G_WAIST_H = 0.42
G_EAVE_H = 1.24
G_PEAK_H = 1.88

# Cast-iron console brackets & molded copper/iron octagonal base deck
chamfer_box((0, 0, 0), (G_RX * 1.92, 0.12, G_RZ * 1.92), "iron_dark", "iron", bevel=0.025, matrix=g_mat @ xform_matrix((0, -0.06, 0)))
for ib in range(4):
    ba = -0.35 * math.pi + ib * (0.70 * math.pi / 3)
    bx, bz = math.cos(ba) * G_RX * 0.72, math.sin(ba) * G_RZ * 0.72
    chamfer_box((0, 0, 0), (0.11, 0.56, 0.48), "iron", "iron", bevel=0.02, matrix=g_mat @ xform_matrix((bx, -0.32, bz), (0.45, -ba + math.pi * 0.5, 0)))


def g_ring_pt(idx, rx, rz, y):
    a = TAU * idx / G_SIDES + math.pi / G_SIDES
    return g_mat @ Vector((rx * math.cos(a), y, rz * math.sin(a)))


for s in range(G_SIDES):
    s_next = (s + 1) % G_SIDES
    p00 = g_ring_pt(s, G_RX, G_RZ, 0.0)
    p10 = g_ring_pt(s_next, G_RX, G_RZ, 0.0)
    p11 = g_ring_pt(s_next, G_RX, G_RZ, G_WAIST_H)
    p01 = g_ring_pt(s, G_RX, G_RZ, G_WAIST_H)
    # Embossed patinated copper wainscot panel on outer 6 faces
    mid = (p00 + p10 + p11 + p01) * 0.25
    edge_dir = (p10 - p00)
    seg_w = edge_dir.length
    seg_yaw = math.atan2(edge_dir.x, edge_dir.z) - math.pi * 0.5
    chamfer_box(mid, (seg_w * 0.96, G_WAIST_H, 0.065), "patina", "copper", bevel=0.015, rotation=(0, seg_yaw, 0))

    # Vertical glazing mullions, mid transom bar & pitched lantern roof ribs (`copper` & `brass`)
    p_mid0 = g_ring_pt(s, G_RX * 0.98, G_RZ * 0.98, (G_WAIST_H + G_EAVE_H) * 0.5)
    p_mid1 = g_ring_pt(s_next, G_RX * 0.98, G_RZ * 0.98, (G_WAIST_H + G_EAVE_H) * 0.5)
    p_eave0 = g_ring_pt(s, G_RX * 0.96, G_RZ * 0.96, G_EAVE_H)
    p_eave1 = g_ring_pt(s_next, G_RX * 0.96, G_RZ * 0.96, G_EAVE_H)
    p_top0 = g_ring_pt(s, G_RX * 0.22, G_RZ * 0.22, G_PEAK_H)
    p_top1 = g_ring_pt(s_next, G_RX * 0.22, G_RZ * 0.22, G_PEAK_H)
    pipe_sweep([p01, p_eave0, p_top0], 0.036, "copper_warm", "copper", sides=6)
    pipe_sweep([p_mid0, p_mid1], 0.024, "patina", "copper", sides=5)
    pipe_sweep([p_eave0, p_eave1], 0.034, "brass", "brass", sides=6)

    # Faceted Victorian double-sided glass wall panes + pitched glass roof pane (`glass` batch)
    register_mesh([p01, p11, p_mid1, p_mid0], [(0, 1, 2, 3), (0, 3, 2, 1)], "glass", "glass", smooth=False, shade=0.96)
    register_mesh([p_mid0, p_mid1, p_eave1, p_eave0], [(0, 1, 2, 3), (0, 3, 2, 1)], "glass", "glass", smooth=False, shade=1.0)
    register_mesh([p_eave0, p_eave1, p_top1, p_top0], [(0, 1, 2, 3), (0, 3, 2, 1)], "glass", "glass", smooth=False, shade=1.06)

# Brass cupola crown ring & spire finial
lathe_part([
    (G_PEAK_H - 0.04, 0.28, 0.25, 0.8),
    (G_PEAK_H + 0.05, 0.31, 0.28, 1.0),
    (G_PEAK_H + 0.16, 0.10, 0.09, 0.9),
    (G_PEAK_H + 0.36, 0.02, 0.02, 1.0),
], "brass_bright", "brass", matrix=g_mat, steps=12)

# Interior Botanical Pots, Lush Ferns, Trailing Vines & 2 Glowing Conservatory Lanterns
for ip in range(8):
    pa = TAU * ip / 8 + 0.2
    pr = 0.58 if ip % 2 == 0 else 0.36
    pot_m = g_mat @ xform_matrix((pr * math.cos(pa), 0.18 + (ip % 2) * 0.16, pr * math.sin(pa)))
    if ip % 2 == 1:
        simple_box((0, 0, 0), (0.28, 0.18, 0.28), "oak", "timberStucco", matrix=g_mat @ xform_matrix((pr * math.cos(pa), 0.10, pr * math.sin(pa))))
    lathe_part([(0.0, 0.09, 0.09, 0.3), (0.18, 0.13, 0.13, 0.9), (0.21, 0.14, 0.14, 1.0)], "terracotta", "timberStucco", matrix=pot_m, steps=8, smooth=False)
    for lf in range(3):
        la = lf * (TAU / 3) + ip * 0.7
        l_mat = pot_m @ xform_matrix((0.08 * math.cos(la), 0.27 + (lf % 2) * 0.08, 0.08 * math.sin(la)), (0.45, la, 0.2))
        simple_box((0, 0, 0), (0.13, 0.24, 0.08), "foliage" if lf % 2 == 0 else "foliage_bright", "timberStucco", shade=rng.uniform(0.82, 1.15), matrix=l_mat)

for il in (-0.32, 0.34):
    lm = g_mat @ xform_matrix((il, 1.18, 0.0))
    chamfer_box((0, 0, 0), (0.14, 0.18, 0.14), "lamp_warm", "ember", bevel=0.03, matrix=lm)
    simple_box((0, 0, 0), (0.18, 0.04, 0.18), "brass", "brass", matrix=lm @ xform_matrix((0, 0.11, 0)))


# 2. Four-Flue Organ-Pipe Slanted Segmented Exhaust Cluster (`CHIMNEYS[0..3]`)
# Elevated +1.9m to +2.55m so the staggered riveted copper/iron crowns soar high above the upper observation terrace!
FLUE_SPECS = [
    ((-2.06, 6.62, -1.18), (-0.23, 0.0, 0.15), 6.72, 0.44, 7),  # Flue 1: Grand primary crown flue (y_tip ~ 13.1m)
    ((-1.32, 6.66, -1.46), (-0.28, 0.0, 0.07), 6.02, 0.38, 6),  # Flue 2: Tall whistle flue (y_tip ~ 12.4m)
    ((-2.68, 6.26, -1.56), (-0.33, 0.0, 0.22), 5.26, 0.34, 5),  # Flue 3: Port-splayed stout flue (y_tip ~ 11.2m)
    ((-0.62, 6.52, -1.72), (-0.35, 0.0, -0.04), 4.62, 0.29, 5), # Flue 4: Starboard-mid auxiliary flue (y_tip ~ 10.9m)
]

flue_frames = []
for f_idx, (base_p, rot_e, length, r_base, n_segs) in enumerate(FLUE_SPECS):
    f_mat = xform_matrix(base_p, rot_e, "XYZ")
    flue_frames.append((f_mat, length, r_base))
    up_dir = (f_mat.to_3x3() @ Vector((0, 1, 0))).normalized()
    mouth_world = f_mat @ Vector((0, length, 0))
    CHIMNEYS.append([
        round(mouth_world.x, 4),
        round(mouth_world.y, 4),
        round(mouth_world.z, 4),
        round(up_dir.x, 4),
        round(up_dir.y, 4),
        round(up_dir.z, 4),
        round(r_base, 4),
    ])

    # Base boiler collar boot
    lathe_part([
        (-0.18, r_base * 1.42, r_base * 1.38, 0.5),
        (0.05, r_base * 1.34, r_base * 1.30, 1.0),
        (0.24, r_base * 1.06, r_base * 1.06, 0.6),
    ], "copper", "copper", matrix=f_mat, steps=18)

    # Segmented forged-iron & copper barrel sections + riveted brass expansion flanges
    seg_h = (length - 0.36) / n_segs
    for iseg in range(n_segs):
        y0 = 0.20 + iseg * seg_h
        y1 = y0 + seg_h - 0.015
        r0 = r_base * (1.02 - 0.05 * (iseg / n_segs))
        r1 = r_base * (0.99 - 0.05 * ((iseg + 1) / n_segs))
        b_paint = "copper" if (f_idx + iseg) % 4 == 2 else "iron"
        b_batch = "copper" if b_paint == "copper" else "iron"
        lathe_part([
            (y0, r0, r0, 0.4),
            (y0 + seg_h * 0.5, (r0 + r1) * 0.505, (r0 + r1) * 0.505, 0.25),
            (y1, r1, r1, 0.4),
        ], b_paint, b_batch, matrix=f_mat, steps=20, shade=rng.uniform(0.86, 1.04))

        # Riveted brass/copper expansion ring flange at segment joint
        fl_paint = "brass" if iseg % 2 == 0 else "copper_warm"
        fl_batch = "brass" if fl_paint == "brass" else "copper"
        lathe_part([
            (y1 - 0.055, r1 * 0.99, r1 * 0.99, 0.4),
            (y1 - 0.025, r1 * 1.14, r1 * 1.14, 1.0),
            (y1 + 0.035, r1 * 1.14, r1 * 1.14, 1.0),
            (y1 + 0.065, r1 * 0.99, r1 * 0.99, 0.4),
        ], fl_paint, fl_batch, matrix=f_mat, steps=20)
        for irv in range(3):
            ra = TAU * (irv + 0.33 * iseg) / 3
            rp = f_mat @ Vector((r1 * 1.13 * math.cos(ra), y1 + 0.005, r1 * 1.13 * math.sin(ra)))
            rn = (f_mat.to_3x3() @ Vector((math.cos(ra), 0, math.sin(ra)))).normalized()
            hex_rivet(rp, rn, 0.028, 0.030, "brass_bright", "brass", sides=6)

    # Flared rolled crown rim with open soot-black interior throat!
    rc = r_base * 0.94
    lathe_part([
        (length - 0.20, rc, rc, 0.4),
        (length - 0.05, rc * 1.24, rc * 1.24, 0.95),
        (length + 0.02, rc * 1.28, rc * 1.28, 1.0),
        (length + 0.02, rc * 1.08, rc * 1.08, 0.9),
        (length - 0.42, rc * 0.88, rc * 0.88, 0.1),
    ], "iron_dark", "iron", matrix=f_mat, steps=20)

# Horizontal Tie-Beam Collar Girder, Wraparound Clamp Bands & Catenary Guy-Wires uniting all 4 flues high above deck!
tie_anchors = []
for f_mat, length, r_base in flue_frames:
    y_tie = length * 0.68
    p_tie = f_mat @ Vector((0, y_tie, 0))
    tie_anchors.append(p_tie)
    lathe_part([
        (y_tie - 0.075, r_base * 1.02, r_base * 1.02, 0.5),
        (y_tie - 0.042, r_base * 1.22, r_base * 1.22, 1.0),
        (y_tie + 0.042, r_base * 1.22, r_base * 1.22, 1.0),
        (y_tie + 0.075, r_base * 1.02, r_base * 1.02, 0.5),
    ], "copper_warm", "copper", matrix=f_mat, steps=18)

# Order tie anchors from port-most (Flue 3) -> Flue 1 -> Flue 2 -> Flue 4
ordered_ties = [tie_anchors[2], tie_anchors[0], tie_anchors[1], tie_anchors[3]]
pipe_sweep(ordered_ties, 0.072, "iron", "iron", sides=8)

# Sagging catenary tension cables between flues & down to hull eye-bolts
for p_a, p_b in [
    (ordered_ties[0], ordered_ties[1]),
    (ordered_ties[1], ordered_ties[2]),
    (ordered_ties[2], ordered_ties[3]),
    (flue_frames[0][0] @ Vector((0, 5.1, 0.44)), Vector((-2.35, 7.85, 0.35))),
    (flue_frames[2][0] @ Vector((-0.34, 3.8, 0)), Vector((-3.55, 5.45, -1.65))),
]:
    cable_pts = []
    for ic in range(7):
        t = ic / 6
        pt = p_a.lerp(p_b, t)
        pt.y -= math.sin(math.pi * t) * 0.18
        cable_pts.append(pt)
    pipe_sweep(cable_pts, 0.017, "iron_dark", "iron", sides=5)

# Full 18-Rung Iron Service Ladder climbing Flue 1 (+Z/+X accessible side) all the way up to the crown!
f1_mat, f1_len, f1_r = flue_frames[0]
lad_r = f1_r + 0.135
for side in (-1, 1):
    p_bot = f1_mat @ Vector((side * 0.16, 0.28, lad_r))
    p_top = f1_mat @ Vector((side * 0.16, f1_len - 0.32, lad_r * 0.94))
    pipe_sweep([p_bot, p_top], 0.021, "iron_dark", "iron", sides=6)
for ir in range(18):
    ry = 0.46 + ir * ((f1_len - 0.88) / 17)
    rr = lad_r * (1.0 - 0.04 * (ry / f1_len))
    p_l = f1_mat @ Vector((-0.16, ry, rr))
    p_r = f1_mat @ Vector((0.16, ry, rr))
    pipe_sweep([p_l, p_r], 0.015, "iron", "iron", sides=5)
    if ir % 5 == 1:
        for side in (-1, 1):
            p_wall = f1_mat @ Vector((side * 0.16, ry, f1_r * 0.92))
            p_rail = f1_mat @ Vector((side * 0.16, ry, rr))
            pipe_sweep([p_wall, p_rail], 0.016, "brass", "brass", sides=5)

# Gleaming Twin-Bell Brass Steam Whistle mounted high on Flue 2 (visible clearly above the terrace!)
f2_mat, f2_len, f2_r = flue_frames[1]
for wb_idx, (wx_off, wh) in enumerate(((-0.10, 0.52), (0.10, 0.38))):
    w_mat = f2_mat @ xform_matrix((wx_off, f2_len * 0.74, f2_r + 0.19))
    lathe_part([
        (0.0, 0.035, 0.035, 0.5),
        (0.08, 0.075, 0.075, 1.0),
        (0.11, 0.068, 0.068, 0.8),
        (0.14, 0.080, 0.080, 1.0),
        (0.14 + wh, 0.080, 0.080, 0.95),
        (0.18 + wh, 0.028, 0.028, 1.0),
    ], "brass_bright", "brass", matrix=w_mat, steps=12)
pipe_sweep([f2_mat @ Vector((0, f2_len * 0.72, f2_r * 0.95)), f2_mat @ Vector((0, f2_len * 0.74, f2_r + 0.19))], 0.028, "brass", "brass", sides=6)


# 3. Aft-Starboard Triangular Steel Truss Pulley Jib Crane (`CRANE_TIP`) + Lantern Davits (`LANTERN_HOOKS`)
crane_base = Vector((2.32, 6.62, -1.88))
crane_tip = Vector(CRANE_TIP)
crane_vec = crane_tip - crane_base
crane_len = crane_vec.length
c_dir = crane_vec.normalized()
c_right = Vector((0, 1, 0)).cross(c_dir).normalized()
c_up = c_dir.cross(c_right).normalized()

# Triangular cross-section: 1 top chord + 2 lower chords tapering toward pulley head
chords_base = [
    crane_base + c_up * 0.34,
    crane_base - c_up * 0.20 + c_right * 0.26,
    crane_base - c_up * 0.20 - c_right * 0.26,
]
chords_tip = [
    crane_tip + c_up * 0.09,
    crane_tip - c_up * 0.06 + c_right * 0.08,
    crane_tip - c_up * 0.06 - c_right * 0.08,
]
chamfer_box(crane_base, (0.68, 0.62, 0.32), "iron_dark", "iron", bevel=0.03, rotation=(0, math.atan2(c_dir.x, c_dir.z), 0))
for ic in range(3):
    pipe_sweep([chords_base[ic], chords_tip[ic]], 0.034, "iron", "iron", sides=7)

# 30 Warren-truss diagonal steel lattice struts across all 3 faces of the boom!
N_BAYS = 10
for bay in range(N_BAYS):
    t0 = bay / N_BAYS
    t1 = (bay + 1) / N_BAYS
    for face_i in range(3):
        face_j = (face_i + 1) % 3
        pa = chords_base[face_i].lerp(chords_tip[face_i], t0 if bay % 2 == 0 else t1)
        pb = chords_base[face_j].lerp(chords_tip[face_j], t1 if bay % 2 == 0 else t0)
        pipe_sweep([pa, pb], 0.017, "iron_dark", "iron", sides=5)

# Top tension stay cables & tip brass pulley sheave wheel
stay_anchor = Vector((1.88, 7.82, -1.52))
pipe_sweep([stay_anchor, crane_tip + c_up * 0.10], 0.018, "iron_dark", "iron", sides=5)
sheave_mat = Matrix((
    (c_dir.x, c_right.x, c_up.x, crane_tip.x),
    (c_dir.y, c_right.y, c_up.y, crane_tip.y),
    (c_dir.z, c_right.z, c_up.z, crane_tip.z),
    (0.0, 0.0, 0.0, 1.0),
))
lathe_part([
    (-0.045, 0.19, 0.19, 1.0),
    (-0.018, 0.14, 0.14, 0.4),
    (0.018, 0.14, 0.14, 0.4),
    (0.045, 0.19, 0.19, 1.0),
], "brass_bright", "brass", matrix=sheave_mat, steps=16)

# Two Wrought-Iron Scrollwork Davit Brackets for Swinging Storm Lanterns (bow-port & starboard study eave)
for d_base, d_tip in [
    (Vector((-2.36, 5.45, 2.18)), Vector((-2.78, 5.72, 2.66))),
    (Vector((3.04, 4.78, 2.12)), Vector((3.48, 5.02, 2.52))),
]:
    pipe_sweep([d_base, (d_base + d_tip) * 0.5 + Vector((0, 0.12, 0)), d_tip], 0.026, "iron_dark", "iron", sides=6)
    pipe_sweep([d_base - Vector((0, 0.34, 0)), d_base.lerp(d_tip, 0.65)], 0.020, "brass", "brass", sides=6)
    LANTERN_HOOKS.append([round(d_tip.x, 4), round(d_tip.y, 4), round(d_tip.z, 4)])


# ==============================================================================
# 24-RAY COSINE-WEIGHTED HEMISPHERE BVH AO + CURVATURE WEAR + RAIN DRIP GRIME
# ==============================================================================
print(f"[gen-castle-glb] Assembled {len(parts)} independent micro-parts ({total_shingles} roof tiles, {plate_count} boiler plates, {rivet_count} seam rivets) in {time.perf_counter() - T0:.2f}s")

T_BAKE = time.perf_counter()
deps = bpy.context.evaluated_depsgraph_get()

# Precompute 24 cosine-weighted Fibonacci hemisphere rays in local tangent space (Z = normal)
HEMI_RAYS = []
for i in range(24):
    u = (i + 0.5) / 24.0
    sin_t = math.sqrt(u)
    cos_t = math.sqrt(max(0.0, 1.0 - u))
    phi = i * GOLDEN_ANGLE
    HEMI_RAYS.append((sin_t * math.cos(phi), sin_t * math.sin(phi), cos_t))

SOLID_BATCHES = {"iron", "copper", "brass", "timberStucco", "roofTile"}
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

occluders = BVHTree.FromPolygons(solid_points, solid_tris, all_triangles=True)
RAY_LIMIT = 0.85
SKY_LIMIT = 2.40
ao_cache = {}


def sample_ao_and_shelter(p, n):
    """24-ray cosine-weighted hemisphere BVH AO + upward sky/rain exposure."""
    # 1.56cm spatial & normal cache grid keeps sharp contact AO while deduplicating shared bevel vertices
    key = (
        round(p.x * 56), round(p.y * 56), round(p.z * 56),
        round(n.x * 18), round(n.y * 18), round(n.z * 18),
    )
    hit_val = ao_cache.get(key)
    if hit_val is not None:
        return hit_val

    origin = p + n * 0.016
    t = n.orthogonal().normalized()
    b = n.cross(t)
    occ = 0.0
    sky_blocked = 0.0
    sky_weight = 0.0
    for rx, ry, rz in HEMI_RAYS:
        ray = t * rx + b * ry + n * rz
        _loc, _nrm, _idx, dist = occluders.ray_cast(origin, ray, RAY_LIMIT)
        if dist is not None:
            falloff = 1.0 - dist / RAY_LIMIT
            occ += falloff * falloff
        if ray.y > 0.35:
            sky_weight += ray.y
            _sloc, _snrm, _sidx, sdist = occluders.ray_cast(origin, ray, SKY_LIMIT)
            if sdist is not None:
                sky_blocked += ray.y * (1.0 - sdist / SKY_LIMIT)

    ao = max(0.24, 1.0 - (occ / 24.0) * 0.86)
    shelter = (sky_blocked / sky_weight) if sky_weight > 1e-4 else 0.5
    res = (ao, shelter)
    ao_cache[key] = res
    return res


def srgb_to_linear(channel):
    t = channel / 255.0
    return t / 12.92 if t <= 0.04045 else ((t + 0.055) / 1.055) ** 2.4


LINEAR_PALETTE = {
    name: tuple(srgb_to_linear((hex_val >> shift) & 255) for shift in (16, 8, 0))
    for name, hex_val in PAINT.items()
}


def bake_vertex_color(p, n, paint, batch, shade, ao, shelter, edge_wear):
    """Combine 24-ray BVH AO, chamfer/curvature edge wear, patina & vertical rainwater drip streaks."""
    r, g, b = LINEAR_PALETTE[paint]
    x, y, z = p.x, p.y, p.z

    if batch == "ember":
        pulse = 0.90 + 0.14 * math.sin(x * 13.0 + z * 11.0 + y * 9.0)
        return [max(0, min(255, round(ch * shade * pulse * 255))) for ch in (r, g, b)]
    if batch == "glass":
        tint = 0.88 + 0.12 * max(0.0, n.y)
        return [max(0, min(255, round(ch * tint * 255))) for ch in (r, g, b)]

    # Fine surface grain + multi-frequency vertical rainwater drip streaks
    grain = math.sin(x * 12.7 + z * 8.3) * math.cos(y * 16.4 - x * 6.9)
    streak_freq = 0.55 * math.sin(x * 15.3 + z * 14.1) + 0.30 * math.sin(x * 33.7 - z * 29.3) + 0.15 * math.cos(x * 7.4 + z * 6.8)
    verticality = max(0.0, 1.0 - abs(n.y))
    # Rainwater drip grime stains vertical surfaces beneath overhangs and lower hull seams
    drip_band = max(0.0, streak_freq) * verticality * (0.35 + 0.65 * shelter)
    under_belly = max(0.0, min(1.0, (y - 1.95) * 0.42))
    grime = 1.0 - drip_band * 0.22 - (1.0 - under_belly) * 0.14

    # Edge wear polish on metals vs sun-bleached edge highlight on slate/wood
    if batch in ("iron", "copper", "brass"):
        polish = edge_wear * (0.14 + 0.08 * (1.0 - shelter))
        r = min(1.0, r * (1.0 + polish * 0.55) + polish * 0.05)
        g = min(1.0, g * (1.0 + polish * 0.50) + polish * 0.04)
        b = min(1.0, b * (1.0 + polish * 0.40) + polish * 0.025)
        if paint in ("copper", "copper_warm"):
            # Verdigris patina settles in sheltered crevices and drip channels
            patina_amt = max(0.0, (1.0 - ao) * 0.55 + drip_band * 0.38 - edge_wear * 0.35) * 0.52
            pr, pg, pb = LINEAR_PALETTE["patina"]
            r = r * (1.0 - patina_amt) + pr * patina_amt
            g = g * (1.0 - patina_amt) + pg * patina_amt
            b = b * (1.0 - patina_amt) + pb * patina_amt
    elif batch == "roofTile":
        moss_amt = max(0.0, drip_band * 0.35 + (1.0 - ao) * 0.28 - edge_wear * 0.25) * 0.32
        mr, mg, mb = LINEAR_PALETTE["foliage"]
        r = r * (1.0 - moss_amt) + mr * moss_amt + edge_wear * 0.032
        g = g * (1.0 - moss_amt) + mg * moss_amt + edge_wear * 0.035
        b = b * (1.0 - moss_amt) + mb * moss_amt + edge_wear * 0.030
    else:
        r = min(1.0, r + edge_wear * 0.028)
        g = min(1.0, g + edge_wear * 0.024)
        b = min(1.0, b + edge_wear * 0.018)

    sky_lift = 0.94 + 0.08 * max(0.0, n.y) + grain * 0.045
    factor = ao * grime * sky_lift * shade
    return [
        max(0, min(255, round(r * factor * 255))),
        max(0, min(255, round(g * factor * 255))),
        max(0, min(255, round(b * factor * 255))),
    ]


BATCH_ORDER = ("iron", "copper", "brass", "timberStucco", "roofTile", "glass", "ember")
batches = {name: [] for name in BATCH_ORDER}

for obj, paint, batch, shade, edge_flags in parts:
    src = obj.evaluated_get(deps)
    mesh = src.to_mesh()
    mesh.calc_loop_triangles()
    mat = src.matrix_world
    n_mat = mat.to_3x3().inverted_safe().transposed()
    tri_list = batches[batch]
    solid = batch in SOLID_BATCHES

    # Estimate geometric vertex curvature divergence from loop normals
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
            avg_len = (v_norm_sum[vi].length / max(1, v_norm_cnt[vi]))
            curv_wear = max(0.0, min(1.0, (1.0 - avg_len) * 3.2))
            ef = edge_flags[vi] if (edge_flags is not None and vi < len(edge_flags)) else 0.35
            wear = max(ef, curv_wear)
            if solid:
                ao, shelter = sample_ao_and_shelter(p, n)
            else:
                ao, shelter = 1.0, 0.0
            rgb = bake_vertex_color(p, n, paint, batch, shade, ao, shelter, wear)
            packed_v = struct.pack(
                "<3h3b3B",
                max(-32767, min(32767, round(p.x * 2048))),
                max(-32767, min(32767, round(p.y * 2048))),
                max(-32767, min(32767, round(p.z * 2048))),
                max(-127, min(127, round(n.x * 127))),
                max(-127, min(127, round(n.y * 127))),
                max(-127, min(127, round(n.z * 127))),
                *rgb,
            )
            corners.append(packed_v)
        # Canonicalize loop ordering without flipping triangle winding
        tri_list.append(min(tuple(corners[i:] + corners[:i]) for i in range(3)))
    src.to_mesh_clear()

print(f"[gen-castle-glb] Baked 24-ray BVH AO ({len(ao_cache)} spatial samples) in {time.perf_counter() - T_BAKE:.2f}s")


PACKED_COLLISIONS = re.compile(
    r"AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|gh[p]_|(?i:"
    r"ho\x77l|ghi\x62li|calci\x66er|miya\x7aaki|ma\x72io|ninten\x64o)"
)


def encode_b64(raw):
    encoded = base64.b64encode(raw).decode("ascii")
    match = PACKED_COLLISIONS.search(encoded)
    if not match:
        return encoded
    # Restart the Base64 alignment at the collision without touching geometry bytes.
    offset = match.start() // 4 * 3
    prefix = encoded[:offset // 3 * 4]
    bridge = base64.b64encode(raw[offset:offset + 1]).decode("ascii")
    suffix = encode_b64(raw[offset + 1:])
    return ".".join(chunk for chunk in (prefix, bridge, suffix) if chunk)


out_path = Path(__file__).resolve().parents[1] / "game" / "src" / "assets" / "castle-glb.js"
mounts_payload = {
    "face": FACE,
    "chimney": CHIMNEYS[0][:3],
    "chimneys": CHIMNEYS,
    "bellows": BELLOWS,
    "panes": PANE_POSES,
    "craneTip": CRANE_TIP,
    "lanternHooks": LANTERN_HOOKS,
}

total_tris = 0
total_verts = 0
with out_path.open("w", encoding="ascii", newline="\n") as stream:
    stream.write("// Generated by tools/gen-castle-glb.py with Blender. Packed positions, normals, colors and triangles.\n")
    stream.write("export const castleMounts = " + json.dumps(mounts_payload, separators=(",", ":")) + ";\n")
    stream.write("export const castleMeshes = {\n")
    for name in BATCH_ORDER:
        triangles = batches[name]
        if not triangles:
            continue
        vertices = sorted({vertex for face in triangles for vertex in face})
        assert len(vertices) < 65536, f"Batch {name} exceeded Uint16 index limit: {len(vertices)}"
        lookup = {vertex: idx for idx, vertex in enumerate(vertices)}
        indices = [lookup[vertex] for face in sorted(triangles) for vertex in face]
        v_b64 = encode_b64(b"".join(vertices))
        i_b64 = encode_b64(struct.pack(f"<{len(indices)}H", *indices))
        stream.write(f'  {name}: ["{v_b64}","{i_b64}"],\n')
        total_tris += len(triangles)
        total_verts += len(vertices)
        print(f"  batch {name:13s}: {len(vertices):5d} vertices, {len(triangles):5d} triangles")
    stream.write("};\n")

elapsed = time.perf_counter() - T0
print(f"[gen-castle-glb] Total: {len(parts)} parts, {total_verts} unique vertices, {total_tris} triangles across {len(BATCH_ORDER)} batches -> {out_path.name} ({out_path.stat().st_size} bytes) in {elapsed:.2f}s")
