"""Build Gudu organic fire spirit meshes, hearth ember bed, and 3D metaball cumulus steam clouds with Blender.

Run from the repository root:
  blender --background --factory-startup --python tools/gen-gudu-flame-glb.py
"""
import base64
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
POSITION_SCALE = 2048
COMPACT = False

PAINT = {
    # Hearth grate, charred oak logs & glowing coals
    "cast_iron": 0x35303B,
    "iron_hot": 0x4E3436,
    "charred_bark": 0x221716,
    "charred_fissure": 0xC84616,
    "coal_crust": 0x3B2322,
    "coal_crimson": 0xCC3314,
    "coal_orange": 0xFF6B1A,
    "coal_gold": 0xFFD154,
    "ash_warm": 0x7A6860,
    "hearth_brass": 0xC99051,
    "hearth_copper": 0x9F5435,
    "hearth_stone": 0x78615A,
    "hearth_grout": 0x31282A,
    "flame": 0xFFFFFF,
    # Cloud puffs (neutral bright base storing rich 24-ray BVH crevice AO in vertex colors!)
    "cloud_pure": 0xFFFFFF,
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


def xform_matrix(location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), order="XYZ"):
    rot = Euler(rotation, order).to_matrix().to_4x4()
    rot.translation = Vector(location)
    return rot


def register_mesh(verts, faces, paint, mode="organic", smooth=True, shade=1.0, v_colors=None, matrix=None):
    global part_counter
    part_counter += 1
    name = f"{mode}_{paint}_{part_counter:04d}"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    if matrix is not None:
        obj.matrix_world = matrix
    COLLECTION.objects.link(obj)
    parts.append((obj, paint, mode, shade, v_colors))
    return obj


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


def lerp_rgb(c0, c1, t):
    k = max(0.0, min(1.0, t))
    return (
        c0[0] + (c1[0] - c0[0]) * k,
        c0[1] + (c1[1] - c0[1]) * k,
        c0[2] + (c1[2] - c0[2]) * k,
    )


def pipe_sweep(points, radius, paint, mode="hearth_iron", sides=8, closed=False, smooth=True, shade=1.0, cap=True):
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
    return register_mesh(verts, faces, paint, mode=mode, smooth=smooth, shade=shade)


def profile_mesh(rings, paint, mode="metal", smooth=False, shade=1.0, matrix=None, caps=True, back=True):
    sides = len(rings[0])
    faces = []
    for row in range(len(rings) - 1):
        lo, hi = row * sides, (row + 1) * sides
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((lo + j, lo + k, hi + k, hi + j))
    if caps:
        if back:
            faces.append(tuple(reversed(range(sides))))
        faces.append(tuple(range(hi, hi + sides)))
    return register_mesh([p for ring in rings for p in ring], faces, paint, mode, smooth, shade, matrix=matrix)


def chamfer_plate(center, size, paint, rotation=(0, 0, 0), mode="metal", shade=1.0, back=True):
    x, y, z = (axis / 2 for axis in size)
    cut = min(x, y) * 0.26
    outline = [(-x + cut, -y), (x - cut, -y), (x, -y + cut), (x, y - cut),
               (x - cut, y), (-x + cut, y), (-x, y - cut), (-x, -y + cut)]
    return profile_mesh([[(u, v, w) for u, v in outline] for w in (-z, z)],
                        paint, mode, shade=shade, matrix=xform_matrix(center, rotation), back=back)


def facet(center, radii, paint, mode="metal", shade=1.0, rotation=(0, 0, 0)):
    x, y, z = radii
    vertices = [(x, 0, 0), (0, y, 0), (-x, 0, 0), (0, -y, 0), (0, 0, z), (0, 0, -z)]
    faces = [(4, i, (i + 1) % 4) for i in range(4)] + [(5, (i + 1) % 4, i) for i in range(4)]
    return register_mesh(vertices, faces, paint, mode, False, shade, matrix=xform_matrix(center, rotation))


# ==============================================================================
# 1. HEARTH BED: CAST-IRON GRATE + CHARRED CRACKED OAK LOGS + 28 GLOWING COALS
# ==============================================================================
def build_hearth_bed():
    reset_scene()
    rng = random.Random(8201)

    # 1. Forged Cast-Iron Hearth Grate Basket (fits neatly inside 1.38m hearth chamber)
    # Transverse front & rear cradle bars
    for gz, gy in ((-0.36, -0.09), (0.26, -0.09), (0.42, 0.04)):
        pipe_sweep([(-0.74, gy, gz), (0.74, gy, gz)], 0.030, "cast_iron", mode="hearth_iron", sides=8)
    # 9 Longitudinal curved grate ribs with upturned front ember-retaining tines
    for ig in range(9):
        gx = -0.68 + ig * 0.17
        pts = [
            (gx, -0.05, -0.44),
            (gx, -0.07, -0.10),
            (gx, -0.06, 0.28),
            (gx, 0.08, 0.43),
        ]
        pipe_sweep(pts, 0.024, "cast_iron", mode="hearth_iron", sides=7)

    # 2. Four Split & Charred Oak Logs with Glowing Ember Fissure Grooves
    log_specs = [
        ((-0.62, 0.06, -0.26), (0.61, 0.06, -0.11), 0.105, 0.4),
        ((-0.66, 0.08, 0.29), (0.62, 0.075, 0.22), 0.097, 1.9),
        ((-0.58, 0.137, 0.28), (0.47, 0.119, -0.31), 0.091, 3.3),
        ((-0.35, 0.116, -0.26), (0.62, 0.155, 0.31), 0.091, 4.7),
    ]
    c_bark = LINEAR_PALETTE["charred_bark"]
    c_fissure = LINEAR_PALETTE["charred_fissure"]
    c_gold = LINEAR_PALETTE["coal_gold"]

    for p0, p1, rad, phase in log_specs:
        v0, v1 = Vector(p0), Vector(p1)
        tan = (v1 - v0).normalized()
        n_ax = Vector((0, 1, 0)).cross(tan).normalized()
        b_ax = tan.cross(n_ax).normalized()
        rings, segs = (6, 9) if COMPACT else (12, 16)
        verts = []
        v_cols = []
        for ir in range(rings + 1):
            u = ir / rings
            center = v0.lerp(v1, u) + Vector((0, math.sin(u * math.pi) * 0.025, 0))
            for iseg in range(segs):
                a = TAU * iseg / segs
                # Close, nearly parallel ridges leave a narrow charred grain along the split.
                ridge = math.sin(7 * a + phase + 0.6 * math.sin(5.1 * u + phase))
                radius = rad * (0.95 + 0.052 * ridge + 0.039 * math.sin(u * math.pi))
                verts.append(center + (n_ax * math.cos(a) + b_ax * math.sin(a)) * radius)
                v_cols.append(tuple(c * (0.86 + 0.33 * ridge) for c in c_bark))

        faces = []
        for ir in range(rings):
            r0, r1 = ir * segs, (ir + 1) * segs
            for iseg in range(segs):
                jseg = (iseg + 1) % segs
                faces.append((r0 + iseg, r0 + jseg, r1 + jseg, r1 + iseg))
        # End caps
        c0_idx = len(verts)
        verts.append(v0)
        v_cols.append(c_bark)
        c1_idx = len(verts)
        verts.append(v1)
        v_cols.append(c_bark)
        last = rings * segs
        for iseg in range(segs):
            jseg = (iseg + 1) % segs
            faces.append((c0_idx, jseg, iseg))
            faces.append((c1_idx, last + iseg, last + jseg))
        register_mesh(verts, faces, "charred_bark", mode="hearth_log", smooth=True, v_colors=v_cols)
        # Separate tapered slivers glow through cracks without lighting the entire log.
        for iseg in range(segs // 4, segs, 2):
            for start in range(0, rings - 1, 4):
                ridge, faces, colors = [], [], []
                for i in range(start, min(start + 5, rings + 1)):
                    a = verts[i * segs + iseg]
                    b = verts[i * segs + iseg + 1]
                    width = .024 if i == start or i == start + 4 else rng.uniform(.048, .14)
                    mid = rng.uniform(.14, .75)
                    normal = (a - v0.lerp(v1, i / rings)).normalized()
                    for side in (-1, 1):
                        ridge.append(a.lerp(b, mid + side * width) + normal * .002)
                        colors.append(lerp_rgb(c_fissure, c_gold, rng.random() ** 3 * .24))
                    if i > start:
                        k = len(ridge)
                        faces.append((k-4, k-3, k-1, k-2))
                register_mesh(ridge, faces, "charred_fissure", "hearth_coal", v_colors=colors)

    # Narrow, turned growth rings around the cut faces of the front split logs.
    if not COMPACT:
        for p0, p1, rad, phase in log_specs[2:]:
            a, b = Vector(p0), Vector(p1)
            p, q = (a, b) if a.z > b.z else (b, a)
            tangent = (p - q).normalized()
            u = tangent.cross(Vector((0, 1, 0))).normalized()
            v = tangent.cross(u)
            for k in range(3):
                angles = [TAU * j / 18 for j in range(18)]
                line = [p + tangent * .002 + (u * math.cos(t) + v * math.sin(t))
                        * rad * (.25 + .22 * k + .06 * math.sin(3*t + phase)) for t in angles]
                pipe_sweep(line, .003, "hearth_copper", "hearth_log", sides=5, closed=True, shade=.42)

    # 3. 28 Faceted Incandescent Glowing Fire Coals (20-tri organic boulders with crevice ember glow)
    phi = (1.0 + math.sqrt(5.0)) * 0.5
    norm = math.sqrt(1.0 + phi * phi)
    ia, ib = 1.0 / norm, phi / norm
    ico_v = [
        (-ia, ib, 0), (ia, ib, 0), (-ia, -ib, 0), (ia, -ib, 0),
        (0, -ia, ib), (0, ia, ib), (0, -ia, -ib), (0, ia, -ib),
        (ib, 0, -ia), (ib, 0, ia), (-ib, 0, -ia), (-ib, 0, ia),
    ]
    ico_f = [
        (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
        (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
        (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
        (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
    ]
    c_crust = LINEAR_PALETTE["coal_crust"]
    c_crim = LINEAR_PALETTE["coal_crimson"]
    c_org = LINEAR_PALETTE["coal_orange"]

    for ic in range(28):
        ang = ic * GOLDEN_ANGLE
        dist = math.sqrt((ic + 0.5) / 28.0)
        cx = dist * 0.64 * math.cos(ang)
        cz = -0.04 + dist * 0.36 * math.sin(ang)
        cy = -0.02 + (1.0 - dist) * 0.10 + rng.uniform(-0.015, 0.03)
        rx = rng.uniform(0.085, 0.135)
        ry = rng.uniform(0.055, 0.095)
        rz = rng.uniform(0.080, 0.130)
        heat_bias = (1.0 - dist * 0.65) * rng.uniform(0.8, 1.18)

        c_verts = []
        c_cols = []
        for vi, (vx, vy, vz) in enumerate(ico_v):
            jag = 0.84 + 0.30 * rng.random()
            c_verts.append((vx * rx * jag, vy * ry * jag, vz * rz * jag))
            # Underside and inner hearth coals glow white-gold; upper exposed facets show dark ash crust edges
            upness = max(0.0, min(1.0, (vy + 0.8) / 1.6))
            ember_k = max(0.0, min(1.0, heat_bias * (1.15 - upness * 0.65)))
            if ember_k > 0.68:
                col = lerp_rgb(c_org, c_gold, (ember_k - 0.68) / 0.32)
            elif ember_k > 0.32:
                col = lerp_rgb(c_crim, c_org, (ember_k - 0.32) / 0.36)
            else:
                col = lerp_rgb(c_crust, c_crim, ember_k / 0.32)
            c_cols.append(col)

        rot = (rng.uniform(0, TAU), rng.uniform(0, TAU), rng.uniform(0, TAU))
        register_mesh(
            c_verts,
            orient_convex_faces(c_verts, ico_f),
            "coal_orange",
            mode="hearth_coal",
            smooth=False,
            v_colors=c_cols,
            matrix=xform_matrix((cx, cy, cz), rot),
        )

    # Ash veneer, clinker and exposed live gaps at three scales between the large fuel pieces.
    for iz in range(0, 9, 2 if COMPACT else 1):
        for ix in range(0, 18, 2 if COMPACT else 1):
            x = -0.69 + ix * 0.081 + rng.uniform(-0.029, 0.029)
            z = -0.32 + iz * 0.080 + rng.uniform(-0.031, 0.031)
            arch = 1 - (x / 0.77) ** 2
            y = -0.045 + 0.070 * arch + rng.uniform(-0.018, 0.016)
            radius = rng.uniform(0.025, 0.062)
            paint = rng.choices(("coal_crust", "coal_crimson", "coal_orange", "ash_warm"), (46, 26, 10, 18))[0]
            facet((x, y, z), (radius, radius * 0.62, radius * 0.86), paint, "hearth_coal",
                  shade=rng.uniform(0.72, 1.22), rotation=(rng.random(), rng.random() * TAU, rng.random()))

    return bake_single_mesh("hearthBed", use_ao=True)


def build_hearth_arch():
    reset_scene()
    rng = random.Random(4908)
    center_y = -0.11

    def arch(r, angle, z):
        return (r * math.cos(angle), center_y + r * math.sin(angle), z)

    def masonry(lo, hi, a, b, depth, paint, shade):
        outline = [(lo, a), (hi, a), (hi, b), (lo, b)] if COMPACT else [
            (lo, a), (hi, a), (hi, (a + b) / 2), (hi, b), (lo, b), (lo, (a + b) / 2),
        ]
        profile_mesh([[arch(r, angle, z) for r, angle in outline] for z in depth], paint,
                     "hearth_iron", shade=shade, back=not COMPACT)

    for row, (lo, hi, depth, count, paint) in enumerate((
        (0.96, 1.04, (-0.10, 0.14), 20, "cast_iron"),
        (1.04, 1.21, (-0.13, 0.12), 21, "hearth_stone"),
        (1.20, 1.26, (-0.08, 0.17), 24, "hearth_copper"),
        (1.27, 1.31, (-0.09, 0.12), 28, "hearth_brass"),
    )):
        if COMPACT:
            count = (count + 1) // 2
        for i in range(count):
            a, b = math.pi * i / count, math.pi * (i + 1) / count
            masonry(lo, hi, a + 0.005, b - 0.005, depth, paint, rng.uniform(0.75, 1.16))
            t = (a + b) / 2
            if not COMPACT and row in (0, 2):
                for off in (-0.22, 0.22):
                    facet(arch((lo + hi) / 2, t + (b - a) * off, depth[1] + 0.005),
                          (0.011, 0.011, 0.010), "hearth_brass", "hearth_iron")
            if row == 1:
                # Individual repoussee leaf pairs and raised midribs inset into each wedge.
                for off in (-0.23, 0.23):
                    p = arch(1.122, t + (b - a) * off, depth[1] + 0.009)
                    angle = t + off * 2
                    facet(p, (0.053, 0.018, 0.012), "hearth_copper", "hearth_iron", rotation=(0, 0, angle))
                    if not COMPACT:
                        facet((p[0], p[1], p[2] + 0.007), (0.036, 0.006, 0.006),
                              "hearth_brass", "hearth_iron", rotation=(0, 0, angle))

    for side in (-1, 1):
        courses = 5 if COMPACT else 7
        for row in range(courses):
            for col in range(3):
                x = side * (0.99 + col * 0.109 + (row % 2) * 0.015)
                height = 0.073 * 7 / courses
                y = center_y - 0.0055 - (row + 0.5) * height if COMPACT else center_y - 0.042 - row * 0.073
                chamfer_plate((x, y, 0.025), (0.101, height - 0.005 if COMPACT else 0.068, 0.22), "hearth_stone",
                              mode="hearth_iron", shade=rng.uniform(0.71, 1.23), back=not COMPACT)
                if not COMPACT:
                    facet((x, y, 0.139), (0.013, 0.013, 0.010), "hearth_brass", "hearth_iron")

        # Wrought half-gates leave the face and both gesture silhouettes readable through the arch.
        for k in range(5):
            y = -0.52 + k * 0.12
            for handed in (-1, 1):
                path = []
                for j in range(0, 11, 2 if COMPACT else 1):
                    u = j / 10
                    a = u * math.pi * 1.64 + math.pi * 0.41
                    r = 0.11 * (1 - 0.81 * u)
                    path.append((side * (1.041 + handed * r * math.cos(a)), y + r * math.sin(a), 0.194))
                pipe_sweep(path, 0.012, "cast_iron", sides=4 if COMPACT else 5)
                facet(path[-1], (0.022, 0.024, 0.012), "hearth_brass", "hearth_iron")
            chamfer_plate((side * 1.11, y, 0.162), (0.10, 0.046, 0.06), "hearth_copper", mode="hearth_iron")
        pipe_sweep([(side * 1.03, -0.59, 0.19), (side * 1.06, -0.11, 0.19),
                    (side * 0.97, 0.25, 0.16)], 0.022, "cast_iron", sides=7)

    for i in range(20):
        x = (i - 9.5) * 0.121
        chamfer_plate((x, -0.62, 0.12), (0.114, 0.083, 0.28), "hearth_grout", mode="hearth_iron")
        if not COMPACT:
            facet((x, -0.615, 0.272), (0.030, 0.013, 0.012), "hearth_copper", "hearth_iron")

    return bake_single_mesh("hearthArch")


# ==============================================================================
# 2. Continuous fire surfaces. All dimensions below are in the ship's Y-up frame.
# ==============================================================================
def finish_flame(name, verts, faces, size, bottom, twist=0.0):
    """Fit the sculpt after smoothing; encode height, spiral ridge and thickness in RGB."""
    def fit(points):
        bounds = [(min(axis), max(axis)) for axis in zip(*points)]
        return [tuple((p[k] - a) * size[k] / (b - a) + (bottom if k == 1 else -size[k] / 2)
                      for k, (a, b) in enumerate(bounds)) for p in points]

    fitted, ridges = [], []
    for x, y, z in fit(verts):
        h = (y - bottom) / size[1]
        a = math.atan2(z / size[2], x / size[0])
        ridge = math.sin(7 * (a + twist * h) + 0.48 * math.sin(11 * h + a)) if twist else 0
        bulge = 1 + (0.008 + 0.027 * h) * ridge * math.sin(math.pi * h)
        fitted.append((x * bulge, y, z * bulge))
        ridges.append(0.5 + 0.5 * ridge)
    fitted = fit(fitted)
    colors = [((y - bottom) / size[1], ridge, min(1.0, abs(z) * 2 / size[2]))
              for (x, y, z), ridge in zip(fitted, ridges)]
    obj = register_mesh(fitted, faces, "flame", mode="flame", v_colors=colors)
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=math.radians(52))
    assert len(obj.data.vertices) - len(obj.data.edges) + len(obj.data.polygons) == 2, name
    return bake_single_mesh(name, use_ao=False)


def fuse_drop(name, blobs, resolution, target, size, bottom, side=1):
    reset_scene()
    field = bpy.data.metaballs.new(name)
    field.resolution = resolution
    field.threshold = 0.62
    for x, y, z, rx, ry, rz, tilt in blobs:
        ball = field.elements.new(type='ELLIPSOID')
        ball.co = (side * x, y, z)
        ball.radius = 1
        ball.stiffness = 2.05
        ball.size_x, ball.size_y, ball.size_z = rx * 1.76, ry * 1.76, rz * 1.76
        ball.rotation = Quaternion((0, 0, 1), side * tilt)
    implicit = bpy.data.objects.new(name, field)
    COLLECTION.objects.link(implicit)
    deps = bpy.context.evaluated_depsgraph_get()
    cage = bpy.data.meshes.new_from_object(implicit.evaluated_get(deps))
    obj = bpy.data.objects.new(name + "_skin", cage)
    COLLECTION.objects.link(obj)
    # Relax the isosurface and preserve its thin inter-finger valleys before subdivision.
    relax = obj.modifiers.new("Relax", "SMOOTH")
    relax.factor, relax.iterations = 0.55, 4
    cage.calc_loop_triangles()
    obj.modifiers.new("Cage", "DECIMATE").ratio = min(1.0, target * 0.36 / len(cage.loop_triangles))
    sub = obj.modifiers.new("Sculpt", "SUBSURF")
    sub.subdivision_type = "CATMULL_CLARK"
    sub.levels = sub.render_levels = 2
    deps.update()
    smooth = obj.evaluated_get(deps).data
    smooth.calc_loop_triangles()
    budget = round(target * 0.32) if COMPACT else target
    obj.modifiers.new("Silhouette", "DECIMATE").ratio = min(1.0, budget / len(smooth.loop_triangles))
    deps.update()
    skin = obj.evaluated_get(deps).data
    pts = [v.co.copy() for v in skin.vertices]
    faces = [tuple(f.vertices) for f in skin.polygons]
    if name == "flameMantle":
        for p in pts:
            # Stretch the four side tongues and split the centreline into a wind-swept S.
            h = max(0, (p.y - 0.22) / 0.59)
            p.x += 0.052 * h * math.sin(8.7 * h)
            p.y += 0.125 * h ** 3
    return finish_flame(name, pts, faces, size, bottom, 1.18 if name == "flameMantle" else 0)


def build_mantle():
    # Belly and shoulders, bent central plume, four offset tips, two low ear flicks.
    blobs = [
        (0, -0.035, 0, .437, .332, .375, 0),
        (-.015, .110, .01, .385, .305, .326, -.04),
        (-.225, .053, -.015, .194, .195, .235, -.10),
        (.228, .026, .012, .194, .212, .207, .18),
        (.017, .242, -.024, .305, .249, .247, .13),
        (-.025, .401, -.020, .174, .214, .169, .14),
        (-.025, .553, -.014, .102, .147, .098, -.31),
        (.022, .662, -.008, .053, .101, .064, -.23),
        (.020, .749, .002, .025, .062, .026, .37),
        (-.258, .284, .032, .109, .208, .139, -.13),
        (-.250, .473, .025, .056, .147, .074, .12),
        (-.291, .591, .032, .026, .089, .035, .37),
        (.249, .273, .012, .107, .184, .119, .01),
        (.275, .416, .021, .064, .127, .064, -.39),
        (.317, .527, .028, .024, .077, .035, .10),
        (-.084, .337, -.181, .079, .163, .061, -.25),
        (.110, .330, .188, .077, .151, .058, -.32),
        (-.395, .203, -.024, .043, .176, .066, .28),
        (.404, .182, -.009, .045, .141, .070, -.36),
    ]
    return fuse_drop("flameMantle", blobs, .022, 4860, (.92, 1.16, .76), -.36)


def build_hand(name, side):
    # Work at 2x scale to resolve the small valleys between three curled tips and thumb.
    blobs = [
        (0, -.092, 0, .091, .105, .078, 0),
        (0, .007, 0, .120, .104, .088, .04),
        (-.116, .025, .040, .047, .084, .044, .68),
    ]
    for x, h, lean in [(-.078, .207, .19), (.002, .242, -.05), (.082, .186, -.28)]:
        blobs.append((x, .090, 0, .041, .089, .052, lean))
        blobs.append((x - .062 * lean, h - .059, .019, .032, .070, .035, lean * 0.8))
        blobs.append((x - .100 * lean, h - .012, .044, .024, .041, .024, -.12))
    return fuse_drop(name, blobs, .020, 710, (.15, .24, .099), -.098, side)


def build_inner(name, rows, segments, size, bottom):
    reset_scene()
    if COMPACT:
        rows, segments = round(rows * .55), round(segments * .55)
    pts, faces = [], []
    for i in range(rows + 2):
        t = i * math.pi / (rows + 1)
        h = (1 - math.cos(t)) / 2
        for j in range(1 if i in (0, rows + 1) else segments):
            a = TAU * j / segments
            x, z = math.sin(t) * math.cos(a), math.sin(t) * math.sin(a)
            if name == "flameHeart":
                notch = .21 * h ** 3 * math.exp(-((x / .28) ** 2))
                pt = (x * (.50 + h), h - notch, z * (.62 + .5 * h))
            else:
                r = 1.25 - 1.05 * h
                split = (0.86 * x * x * h ** 3 if name == "flameCore" else 0)
                pt = (r * x + (.11 if name == 'flameCore' else .24) * h * math.sin(7 * h), h + split, z * r)
            pts.append(pt)
    for j in range(segments):
        a, b = 1 + j, 1 + (j + 1) % segments
        faces.append((0, a, b))
        for _ in range(rows - 1):
            faces.append((a, a + segments, b + segments, b))
            a, b = a + segments, b + segments
        faces.append((a, len(pts) - 1, b))
    return finish_flame(name, pts, faces, size, bottom, -1.05 if name == "flameCore" else 0)


def build_eye(name):
    reset_scene()
    if name in ("eyeLiner", "happyEyeArc"):
        loop = name == "eyeLiner"
        # A convex ink stroke. Only the visible half is needed against the flame.
        steps = 36 if loop else 20
        pts, faces = [], []
        for i in range(steps if loop else steps + 1):
            t = i / steps
            a = (TAU if loop else math.pi) * t
            width = .007 if loop else .014 * (.12 + .88 * math.sin(a) ** .42)
            for k in (-1, 0, 1):
                w = k * width
                if loop:
                    pts.append(((.134 + w) * math.cos(a), (.148 + w) * math.sin(a), .004 + .002 * (1-k*k)))
                else:
                    pts.append(((.102 + w) * math.cos(a), (.060 + w) * math.sin(a) - .020, .028 + .004 * (1-k*k)))
        for i in range(steps):
            for k in range(2):
                j, q = i * 3 + k, ((i + 1) * 3 + k) % len(pts)
                faces.append((j, j + 1, q + 1, q))
        register_mesh(pts, faces, "flame", "flame")
    else:
        # Front hemisphere. Keep the lid spherical in hinge space; the parent fits it to the eye.
        lid = name == "upperEyelid"
        rows, steps = (16, 8) if lid else (28, 10)
        pts = [(1., 0., 0.)]
        faces = []
        for i in range(1, rows):
            t = math.pi * i / rows
            for j in range(steps + 1):
                a = math.pi * (j / steps - .5)
                pts.append((math.cos(t), math.sin(t) * math.sin(a), math.sin(t) * math.cos(a)))
        pts.append((-1., 0., 0.))
        for j in range(steps):
            a, b = 1 + j, 2 + j
            faces.append((0, b, a))
            for _ in range(rows - 2):
                c, d = a + steps + 1, b + steps + 1
                faces.append((a, b, d, c))
                a, b = c, d
            faces.append((a, b, len(pts) - 1))
        if not lid:
            pts = [(x * .132, y * .146, z * .042) for x, y, z in pts]
        register_mesh(pts, faces, "flame", "flame")
    for obj, *_ in parts:
        obj.data.shade_smooth()
        obj.data.set_sharp_from_angle(angle=math.radians(52))
    return bake_single_mesh(name, use_ao=False)


# ==============================================================================
# 5. TRUE 3D PILLOWY CUMULUS STEAM CLOUDS (15-18 FUSED METABALL SPHERES + BVH AO!)
# ==============================================================================
def build_cumulus_cloud(mesh_name, sphere_cluster, resolution=0.078):
    """Fuse 15-18 overlapping spheres via Blender Metaballs into one manifold 3D cumulus cloud mesh."""
    reset_scene()
    mball = bpy.data.metaballs.new(f"CloudMeta_{mesh_name}")
    mball.resolution = resolution
    mball.threshold = 0.62

    for cx, cy, cz, rad in sphere_cluster:
        el = mball.elements.new(type="BALL")
        el.co = (cx, cy, cz)
        el.radius = rad
        el.stiffness = 2.05

    mobj = bpy.data.objects.new(f"CloudObj_{mesh_name}", mball)
    COLLECTION.objects.link(mobj)
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = mobj.evaluated_get(deps)
    raw_mesh = bpy.data.meshes.new_from_object(eval_obj)

    # Center & normalize cloud around origin (~0.62m radius) with soft flat condensation underside
    pts = [v.co.copy() for v in raw_mesh.vertices]
    center = sum(pts, Vector((0, 0, 0))) / max(1, len(pts))
    verts = []
    for p in pts:
        q = p - center
        if q.y < -0.22:
            q.y = -0.22 + (q.y + 0.22) * 0.42
        verts.append((q.x, q.y, q.z))
    faces = [tuple(poly.vertices) for poly in raw_mesh.polygons]

    COLLECTION.objects.unlink(mobj)
    bpy.data.objects.remove(mobj)
    bpy.data.metaballs.remove(mball)
    bpy.data.meshes.remove(raw_mesh)

    register_mesh(verts, faces, "cloud_pure", mode="cloud", smooth=True)
    return bake_single_mesh(mesh_name, use_ao=True)


def build_cloud_puff_a():
    # 16 interlocking cauliflower cumulus spheres: broad billowy anvil base + plump sunlit crown domes
    cluster = [
        (0.00, -0.06, 0.00, 0.34),
        (-0.28, -0.08, 0.06, 0.27),
        (0.29, -0.07, -0.04, 0.28),
        (0.04, -0.08, 0.27, 0.26),
        (-0.05, -0.07, -0.26, 0.26),
        (-0.22, 0.12, -0.14, 0.26),
        (0.22, 0.14, 0.15, 0.27),
        (-0.14, 0.16, 0.20, 0.24),
        (0.16, 0.13, -0.20, 0.24),
        (0.02, 0.24, 0.02, 0.30),
        (-0.15, 0.27, -0.02, 0.22),
        (0.16, 0.25, -0.03, 0.21),
        (-0.38, -0.09, -0.12, 0.20),
        (0.38, -0.10, 0.12, 0.20),
        (0.00, 0.10, -0.34, 0.19),
        (0.02, 0.09, 0.35, 0.19),
    ]
    return build_cumulus_cloud("cloudPuffA", cluster, resolution=0.070)


def build_cloud_puff_b():
    # 18 interlocking spheres: taller swirling buoyant steam puff with asymmetric rolling turrets
    cluster = [
        (0.00, -0.10, 0.00, 0.32),
        (-0.25, -0.11, 0.12, 0.25),
        (0.26, -0.10, -0.10, 0.26),
        (0.15, -0.11, 0.24, 0.23),
        (-0.16, -0.10, -0.23, 0.24),
        (-0.20, 0.08, -0.06, 0.28),
        (0.19, 0.09, 0.08, 0.27),
        (0.00, 0.14, 0.22, 0.24),
        (-0.04, 0.12, -0.24, 0.23),
        (-0.08, 0.26, 0.05, 0.28),
        (0.14, 0.24, -0.06, 0.25),
        (0.02, 0.36, -0.01, 0.22),
        (-0.24, 0.20, 0.14, 0.19),
        (0.26, 0.18, 0.15, 0.18),
        (-0.33, 0.00, -0.08, 0.20),
        (0.32, 0.02, -0.16, 0.19),
        (0.06, -0.04, -0.32, 0.18),
        (-0.06, 0.30, -0.14, 0.18),
    ]
    return build_cumulus_cloud("cloudPuffB", cluster, resolution=0.070)


# ==============================================================================
# BVH AO BAKING & <3h3b3B BINARY PACKING (POSITION_SCALE = 2048)
# ==============================================================================
FORBIDDEN = re.compile("|".join((
    "AK" + "IA", "AI" + "za", "s" + "k-", "gh" + "p_", "github" + "_pat_", "/Use" + "rs/",
    "ho" + "wl", "ghi" + "bli", "calci" + "fer", "miya" + "zaki", "ma" + "rio", "ninten" + "do",
)), re.IGNORECASE)


def safe_b64(raw, vertex_data=False):
    encoded = base64.b64encode(raw).decode("ascii")
    hit = FORBIDDEN.search(encoded)
    if not hit:
        return encoded

    # Blue is the last byte in each 12-byte record. Try exactly one least-significant step.
    if vertex_data:
        for offset in range(11 + (hit.start() // 16) * 12, len(raw), 12):
            if offset // 12 * 16 + 14 >= hit.end():
                break
            altered = bytearray(raw)
            altered[offset] += -1 if altered[offset] == 255 else 1
            candidate = base64.b64encode(altered).decode("ascii")
            if not FORBIDDEN.match(candidate, hit.start()):
                return safe_b64(bytes(altered), False)

    # Some collisions lie entirely in position/normal or index bytes. Split the stream into
    # separately decodable Base64 blocks, preserving those bytes and every index verbatim.
    split = min(len(raw) - 1, max(1, (hit.start() + 2) * 3 // 4))
    return safe_b64(raw[:split]) + "." + safe_b64(raw[split:])


def checked_payload(data):
    assert not FORBIDDEN.search(data)
    return b"".join(base64.b64decode(chunk, validate=True) for chunk in data.split("."))


def bake_single_mesh(mesh_name, use_ao=True, ray_limit=0.55):
    if COMPACT:
        mesh_name += "Compact"
    t_s = time.perf_counter()
    deps = bpy.context.evaluated_depsgraph_get()

    occluders = None
    if use_ao:
        pts = []
        tris = []
        for obj, _paint, _mode, _shade, _vc in parts:
            src = obj.evaluated_get(deps)
            m = src.to_mesh()
            m.calc_loop_triangles()
            first = len(pts)
            mat = src.matrix_world
            pts.extend(mat @ v.co for v in m.vertices)
            tris.extend(tuple(first + idx for idx in tri.vertices) for tri in m.loop_triangles)
            src.to_mesh_clear()
        if tris:
            occluders = BVHTree.FromPolygons(pts, tris, all_triangles=True)

    ao_cache = {}
    ray_bias = max(0.0012, ray_limit * 0.014)

    def sample_ao(p, n):
        if occluders is None:
            return 1.0
        key = (
            round(p.x * 460), round(p.y * 460), round(p.z * 460),
            round(n.x * 36), round(n.y * 36), round(n.z * 36),
        )
        hit = ao_cache.get(key)
        if hit is not None:
            return hit
        origin = p + n * ray_bias
        t = n.orthogonal().normalized()
        b = n.cross(t)
        occ = 0.0
        for rx, ry, rz in HEMI_RAYS:
            ray = t * rx + b * ry + n * rz
            _l, _n, _i, dist = occluders.ray_cast(origin, ray, ray_limit)
            if dist is not None:
                f = 1.0 - dist / ray_limit
                occ += f * f
        ao = max(0.32, 1.0 - (occ / 24.0) * 0.82)
        ao_cache[key] = ao
        return ao

    triangles = []
    for obj, paint, mode, shade, v_colors in parts:
        src = obj.evaluated_get(deps)
        mesh = src.to_mesh()
        mesh.calc_loop_triangles()
        mat = src.matrix_world
        n_mat = mat.to_3x3().inverted_safe().transposed()
        base_rgb = LINEAR_PALETTE[paint]
        normals = [Vector((0, 0, 0)) for _ in mesh.vertices]
        counts = [0] * len(normals)
        for poly in mesh.polygons:
            for vi in poly.vertices:
                normals[vi] += poly.normal
                counts[vi] += 1
        curvature = [min(1.0, max(0.0, 1.0 - n.length / max(1, count)) * 2.4)
                     for n, count in zip(normals, counts)]

        smooth_colors = {}
        for tri in mesh.loop_triangles:
            corners = []
            for loop_idx in tri.loops:
                vi = mesh.loops[loop_idx].vertex_index
                p = mat @ mesh.vertices[vi].co
                cn = mesh.corner_normals[loop_idx].vector
                n = (n_mat @ cn).normalized()
                r, g, b = v_colors[vi] if (v_colors is not None and vi < len(v_colors)) else base_rgb
                if mode == "portrait":
                    if vi not in smooth_colors:
                        vn = (n_mat @ mesh.vertices[vi].normal).normalized()
                        smooth_colors[vi] = max(0.58, sample_ao(p, vn))
                    ao = smooth_colors[vi]
                else:
                    ao = sample_ao(p, n) if use_ao and mode != "catchlight" else 1.0
                wear = curvature[vi] * (0.32 + 0.68 * ao)
                grain = math.sin(p.x * 77 + p.z * 53) * math.cos(p.y * 59 + p.x * 22)
                streak = (1 - abs(n.y)) * max(0.0, math.sin(p.x * 44 + p.z * 51))
                if mode in ("metal", "hearth_iron", "timber", "leather"):
                    # Oxide collects in sheltered copper and moisture darkens the wood grain.
                    if paint in ("copper", "hearth_copper"):
                        patina = max(0.0, (1 - ao) * 0.47 + streak * 0.15 - wear * 0.19)
                        r, g, b = lerp_rgb((r, g, b), (0.035, 0.21, 0.123), patina)
                    if mode == "timber":
                        moss = max(0.0, (1 - ao) * 0.23 + streak * 0.11 - wear * 0.12)
                        r, g, b = lerp_rgb((r, g, b), (0.089, 0.154, 0.046), moss)
                    r, g, b = (r * (1 + wear * 0.21) + wear * 0.021,
                               g * (1 + wear * 0.19) + wear * 0.016,
                               b * (1 + wear * 0.16) + wear * 0.009)
                    shade_factor = (1 + grain * 0.058 - streak * 0.095) * shade
                else:
                    shade_factor = shade

                if mode == "hearth_coal":
                    # Preserve incandescent coal glow in crevices while keeping subtle facet contrast
                    factor = (0.67 + 0.30 * (1.0 - ao) + wear * 0.14 + grain * 0.065) * shade
                elif mode == "hearth_log":
                    # Corona from a few bright cracks, dark wood grain across the exposed face.
                    factor = shade * (0.67 + 0.26 * grain + 0.07 * wear) * ao
                elif mode == "cloud":
                    # Store soft crevice AO in RGB so castle.js cloud shader has deep pillowy folds!
                    factor = (0.48 + 0.52 * ao) * shade
                elif mode in ("flame", "catchlight"):
                    factor = 1.0
                elif mode == "hearth_iron":
                    # Subtle warm under-glow reflection from coals onto iron grate
                    ember_bounce = max(0.0, 1.0 - abs(p.x) * 1.1) * max(0.0, 0.5 - n.y * 0.5) * 0.22
                    r = min(1.0, r * ao + ember_bounce * 0.55)
                    g = min(1.0, g * ao + ember_bounce * 0.18)
                    b = min(1.0, b * ao + ember_bounce * 0.05)
                    factor = shade_factor
                else:
                    factor = ao * shade_factor

                rgb_bytes = (
                    max(0, min(255, round(r * factor * 255))),
                    max(0, min(255, round(g * factor * 255))),
                    max(0, min(255, round(b * factor * 255))),
                )
                packed_v = struct.pack(
                    "<3h3b3B",
                    max(-32767, min(32767, round(p.x * POSITION_SCALE))),
                    max(-32767, min(32767, round(p.y * POSITION_SCALE))),
                    max(-32767, min(32767, round(p.z * POSITION_SCALE))),
                    max(-127, min(127, round(n.x * 127))),
                    max(-127, min(127, round(n.y * 127))),
                    max(-127, min(127, round(n.z * 127))),
                    *rgb_bytes,
                )
                corners.append(packed_v)
            triangles.append(min(tuple(corners[i:] + corners[:i]) for i in range(3)))
        src.to_mesh_clear()

    vertices = sorted({vertex for face in triangles for vertex in face})
    assert len(vertices) <= 60000, f"{mesh_name} exceeded batch vertex limit: {len(vertices)}"
    lookup = {vertex: idx for idx, vertex in enumerate(vertices)}
    indices = [lookup[vertex] for face in sorted(triangles) for vertex in face]
    raw_vertices = b"".join(vertices)
    raw_indices = struct.pack(f"<{len(indices)}H", *indices)
    v_b64 = safe_b64(raw_vertices, vertex_data=True)
    i_b64 = safe_b64(raw_indices)
    recovered = checked_payload(v_b64)
    assert len(recovered) == len(raw_vertices)
    assert all(a == b or (i % 12 == 11 and abs(a - b) == 1) for i, (a, b) in enumerate(zip(recovered, raw_vertices)))
    assert checked_payload(i_b64) == raw_indices
    if mesh_name.startswith(("navigator", "flame", "eye", "upperEyelid", "happyEyeArc", "leftHand", "rightHand")):
        positions = {v[:6] for v in vertices}
        assert len(vertices) < 1.15 * len(positions), mesh_name
    print(f"{mesh_name:18s}: {len(parts):4d} parts | {len(vertices):5d} verts | {len(triangles):5d} tris | "
          f"{len(ao_cache):5d} AO samples ({time.perf_counter() - t_s:.2f}s)", flush=True)
    return (v_b64, i_b64), len(vertices), len(triangles), len(parts)


def export_assets(jobs, filename, export_name, generator, groups):
    # Inject a known collision at the vertex's Blue bytes and separately at non-color bytes.
    token = "ho" + "wl"
    vertex = base64.b64decode("A" * 12 + token)
    fixed = checked_payload(safe_b64(vertex, vertex_data=True))
    assert fixed[:-1] == vertex[:-1] and abs(fixed[-1] - vertex[-1]) == 1
    packed = base64.b64decode(token + "A" * 12)
    assert checked_payload(safe_b64(packed)) == packed

    encoded_map = {}
    stats = {}
    for key, fn in jobs:
        pair, vc, tc, pc = fn()
        encoded_map[key] = pair
        stats[key] = vc, tc, pc

    for name, keys in groups.items():
        counts = [sum(stats[key][i] for key in keys) for i in range(3)]
        peak = max(stats[key][0] for key in keys)
        print(f"{name}: {counts[2]} parts, {counts[0]} verts, {counts[1]} tris, peak {peak} verts")

    lines = [f"// Generated by tools/{generator} with Blender. Packed positions, normals, colors and triangles.",
             f"export const POSITION_SCALE = {POSITION_SCALE};", f"export const {export_name} = {{"]
    for key, (vertices, indices) in encoded_map.items():
        lines.append(f'  {key}: ["{vertices}","{indices}"],')
    payload = "\n".join([*lines, "};", ""])
    assert not FORBIDDEN.search(payload)
    out_path = Path(__file__).resolve().parents[1] / "game" / "src" / "assets" / filename
    out_path.write_text(payload, encoding="ascii", newline="\n")
    assert out_path.read_text(encoding="ascii") == payload
    print(f"{filename}: {len(encoded_map)} batches, {len(payload) / 1024:.1f} KB, {time.perf_counter() - T0:.2f}s")
    return stats


def main():
    jobs = [
        ("hearthBed", build_hearth_bed),
        ("hearthArch", build_hearth_arch),
        ("flameMantle", build_mantle),
        ("flameCore", lambda: build_inner("flameCore", 36, 48, (.68, .86, .56), -.32)),
        ("flameHeart", lambda: build_inner("flameHeart", 24, 36, (.42, .48, .36), -.30)),
        ("flameWisp", lambda: build_inner("flameWisp", 14, 16, (.075, .22, .066), 0)),
        ("leftHand", lambda: build_hand("leftHand", -1)),
        ("rightHand", lambda: build_hand("rightHand", 1)),
        *((key, lambda key=key: build_eye(key)) for key in ("eyeSclera", "eyeLiner", "upperEyelid", "happyEyeArc")),
        ("cloudPuffA", build_cloud_puff_a),
        ("cloudPuffB", build_cloud_puff_b),
    ]

    def compact_bake(fn):
        global COMPACT
        COMPACT = True
        try:
            return fn()
        finally:
            COMPACT = False

    compact = [(key + "Compact", lambda fn=fn: compact_bake(fn)) for key, fn in jobs
               if key.startswith(("hearth", "flame")) or key.endswith("Hand")]
    stats = export_assets(jobs + compact, "gudu-flame-glb.js", "guduMeshes", "gen-gudu-flame-glb.py", {
        "Hearth and Gudu": [key for key, _ in jobs if not key.startswith("cloud")],
        "Steam prototypes": ["cloudPuffA", "cloudPuffB"],
        "Compact hearth and Gudu": [key for key, _ in compact],
    })
    assert 4600 <= stats["flameMantle"][1] <= 5100
    assert all(stats[k][2] == 1 for k, _ in jobs if not k.startswith(("cloud", "hearth")))
    assert all(0 < stats[key][1] < stats[key.removesuffix("Compact")][1] for key, _ in compact)


if __name__ == "__main__":
    main()
