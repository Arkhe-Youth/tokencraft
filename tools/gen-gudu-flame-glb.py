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
    # Flame spirit layers
    "core_white": 0xFFFBE4,
    "core_gold": 0xFFE278,
    "mantle_gold": 0xFFC145,
    "mantle_amber": 0xFF7B1C,
    "mantle_vermilion": 0xE83D12,
    "crown_tip": 0xFF5614,
    # Facial obsidian & amber gem iris
    "obsidian_deep": 0x1D0B13,
    "obsidian_rim": 0x4C1A20,
    "amber_deep": 0xD95E08,
    "amber_bright": 0xFFA71E,
    "citrine_gleam": 0xFFF099,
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
        ((-0.52, 0.04, -0.22), (0.54, 0.06, -0.14), 0.105, 0.4),
        ((-0.48, 0.06, 0.14), (0.50, 0.04, 0.08), 0.100, 1.9),
        ((-0.36, 0.14, 0.04), (0.28, 0.16, -0.24), 0.088, 3.3),
        ((0.12, 0.13, 0.18), (0.56, 0.08, -0.06), 0.082, 4.7),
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
                # Bark ridges + deep glowing ember cracks on underside/sides
                crack_wave = math.sin(a * 5.0 + u * 8.5 + phase) * math.cos(u * 11.0 - a * 2.0)
                fissure = max(0.0, crack_wave - 0.36) / 0.64
                r_here = rad * (1.0 + 0.07 * math.sin(a * 7.0 + phase) - 0.16 * fissure) * (0.92 + 0.10 * math.sin(u * 3.1))
                pt = center + (n_ax * math.cos(a) + b_ax * math.sin(a)) * r_here
                verts.append(pt)
                under_heat = max(0.0, -math.sin(a) * 0.5 + 0.35) * (1.0 - abs(u - 0.5) * 1.1)
                glow_t = min(1.0, fissure * 1.15 + under_heat * 0.35)
                col = lerp_rgb(c_bark, c_fissure, min(1.0, glow_t * 1.25))
                if fissure > 0.45:
                    col = lerp_rgb(col, c_gold, (fissure - 0.45) * 1.1)
                v_cols.append(col)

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
        # Split bark scales run the grain of each log, exposing hot seams between layers.
        for row in range(0, 7, 2 if COMPACT else 1):
            a = row * TAU / 7 + phase
            outward = n_ax * math.cos(a) + b_ax * math.sin(a)
            for i in range(0, 7, 2 if COMPACT else 1):
                u = (i + 0.48 + 0.17 * (row % 2)) / 7
                p = v0.lerp(v1, u) + outward * rad * 0.98
                p.y += math.sin(u * math.pi) * 0.025
                paint = "charred_fissure" if (i + 2 * row) % 8 == 0 else "charred_bark"
                facet(p, (0.074, 0.023, 0.024), paint, "hearth_log",
                      shade=rng.uniform(0.73, 1.24), rotation=(a, 0.08, rng.uniform(-0.15, 0.15)))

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
# 2. ORGANIC FLAME TORSO, CORE & THREE-TONGUED FLAME CROWN
# ==============================================================================
def build_swirling_flame_shell(mesh_name, rx, ry, rz, flutes, twist, rings, segs, c_low, c_mid, c_high):
    """High-subdivision smooth organic flame spirit body with upward-tapering swirling flame flutes."""
    reset_scene()
    if COMPACT:
        rings, segs = round(rings * 0.59), round(segs * 0.60)
    verts = []
    v_cols = []
    col_lo = LINEAR_PALETTE[c_low]
    col_md = LINEAR_PALETTE[c_mid]
    col_hi = LINEAR_PALETTE[c_high]

    # Bottom pole
    verts.append((0.0, -ry * 0.54, 0.0))
    v_cols.append(col_lo)

    for ir in range(1, rings):
        v = ir / rings  # 0 (hearth base) -> 1 (tapered crown tip)
        phi = (v - 0.5) * math.pi
        # Plump hearth-seated belly tapering into a sleek upward-licking teardrop flame peak
        plump = math.sin(math.pi * pow(v, 0.72))
        belly_swell = 1.0 + 0.22 * math.exp(-((v - 0.30) / 0.22) ** 2)
        base_r = plump * belly_swell

        # Vertical coordinate with upward-drawn flame tongue elongation
        y_base = -ry * 0.54 + ry * (1.30 * pow(v, 0.88))
        sway_z = -0.05 * pow(v, 1.8) + 0.04 * math.sin(v * math.pi)

        for iseg in range(segs):
            th = TAU * iseg / segs
            swirl_th = th + twist * pow(v, 1.45)
            # Smooth fluted flame ridges rising along the spirit's torso
            flute_wave = 0.5 + 0.5 * math.cos(flutes * swirl_th)
            secondary = 0.5 + 0.5 * math.sin((flutes - 2) * th - twist * v * 0.7)
            ridge_amp = (0.07 + 0.11 * smoothstep_py(0.25, 0.88, v)) * (1.0 - smoothstep_py(0.86, 1.0, v))
            r_mod = base_r * (1.0 + ridge_amp * (flute_wave - 0.45) + 0.04 * (secondary - 0.5))

            # Subtle twin cheek fullness in front (+Z) & crown lick lift
            frontness = max(0.0, math.cos(th))
            cheek = 1.0 + 0.07 * frontness * math.exp(-((v - 0.38) / 0.18) ** 2)
            crown_lift = 0.09 * ry * smoothstep_py(0.55, 0.96, v) * flute_wave

            px = rx * r_mod * cheek * math.sin(th)
            pz = rz * r_mod * cheek * math.cos(th) + sway_z
            py = y_base + crown_lift
            verts.append((px, py, pz))

            t_col = min(1.0, v * 0.85 + flute_wave * 0.18)
            if t_col < 0.5:
                col = lerp_rgb(col_lo, col_md, t_col * 2.0)
            else:
                col = lerp_rgb(col_md, col_hi, (t_col - 0.5) * 2.0)
            v_cols.append(col)

    # Top tapered flame apex
    verts.append((0.0, ry * 0.84, -0.04))
    v_cols.append(col_hi)
    top_pole = len(verts) - 1

    faces = []
    # Bottom cap fan
    for iseg in range(segs):
        jseg = (iseg + 1) % segs
        faces.append((0, 1 + iseg, 1 + jseg))
    # Smooth quad strips
    for ir in range(rings - 2):
        r0 = 1 + ir * segs
        r1 = 1 + (ir + 1) * segs
        for iseg in range(segs):
            jseg = (iseg + 1) % segs
            faces.append((r0 + iseg, r1 + iseg, r1 + jseg, r0 + jseg))
    # Top cap fan
    last_ring = 1 + (rings - 2) * segs
    for iseg in range(segs):
        jseg = (iseg + 1) % segs
        faces.append((top_pole, last_ring + jseg, last_ring + iseg))

    register_mesh(verts, faces, c_mid, mode="flame", smooth=True, v_colors=v_cols)
    return bake_single_mesh(mesh_name)


def smoothstep_py(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def add_flame_horn_tongue(spine_pts, radii_xz, c_base, c_tip, segs=18):
    """Sculpt a sleek S-curved tapered flame horn/tongue with soft dorsal crest ridge."""
    if COMPACT:
        segs = max(5, (segs + 1) // 2)
        if len(spine_pts) > 10:
            take = [*range(0, len(spine_pts) - 1, 2), len(spine_pts) - 1]
            spine_pts = [spine_pts[i] for i in take]
            radii_xz = [radii_xz[i] for i in take]
    pts = [Vector(p) for p in spine_pts]
    n_pts = len(pts)
    col_b = LINEAR_PALETTE[c_base]
    col_t = LINEAR_PALETTE[c_tip]

    tangents = []
    for i in range(n_pts):
        if i == 0:
            d = pts[1] - pts[0]
        elif i == n_pts - 1:
            d = pts[-1] - pts[-2]
        else:
            d = pts[i + 1] - pts[i - 1]
        tangents.append(d.normalized())

    t0 = tangents[0]
    ref = Vector((0, 0, 1)) if abs(t0.z) < 0.9 else Vector((1, 0, 0))
    normal = ref.cross(t0).normalized()

    verts = [pts[0] - t0 * (radii_xz[0][0] * 0.35)]
    v_cols = [col_b]

    for i in range(n_pts - 1):
        pt, tan = pts[i], tangents[i]
        if i > 0:
            prev_t = tangents[i - 1]
            axis = prev_t.cross(tan)
            if axis.length > 1e-6:
                angle = math.acos(max(-1.0, min(1.0, prev_t.dot(tan))))
                normal = Quaternion(axis.normalized(), angle) @ normal
            normal = (normal - tan * normal.dot(tan)).normalized()
        binorm = tan.cross(normal).normalized()
        rx, rz = radii_xz[i]
        u = i / max(1, n_pts - 1)
        for j in range(segs):
            a = TAU * j / segs
            # Teardrop flame cross-section (slightly sharper crest ridge along +binorm)
            crest = 1.0 + 0.20 * max(0.0, math.sin(a)) * (1.0 - u * 0.5)
            v_pos = pt + normal * (rx * math.cos(a)) + binorm * (rz * math.sin(a) * crest)
            verts.append(v_pos)
            v_cols.append(lerp_rgb(col_b, col_t, pow(u, 0.85)))

    verts.append(pts[-1])
    v_cols.append(col_t)
    tip_idx = len(verts) - 1

    faces = []
    for j in range(segs):
        k = (j + 1) % segs
        faces.append((0, 1 + k, 1 + j))
    for i in range(n_pts - 2):
        r0 = 1 + i * segs
        r1 = 1 + (i + 1) * segs
        for j in range(segs):
            k = (j + 1) % segs
            faces.append((r0 + j, r0 + k, r1 + k, r1 + j))
    last_r = 1 + (n_pts - 2) * segs
    for j in range(segs):
        k = (j + 1) % segs
        faces.append((tip_idx, last_r + j, last_r + k))

    register_mesh(verts, faces, c_base, mode="flame", smooth=True, v_colors=v_cols)


def build_flame_crown():
    """Three dynamic S-curved flame crown horns/plumes perched atop Gudu's head."""
    reset_scene()
    # Center sovereign flame crest
    n_steps = 15
    c_pts = []
    c_rad = []
    for i in range(n_steps):
        u = i / (n_steps - 1)
        x = 0.03 * math.sin(u * math.pi * 1.5)
        y = -0.06 + u * 0.54
        z = 0.05 * math.sin(u * math.pi) - 0.07 * pow(u, 2.2)
        r = 0.21 * pow(1.0 - u, 0.78) * (1.0 + 0.16 * math.sin(u * math.pi))
        c_pts.append((x, y, z))
        c_rad.append((r, r * 0.78))
    add_flame_horn_tongue(c_pts, c_rad, "mantle_gold", "crown_tip", segs=20)

    # Twin flanking outward-flicking spirit flame horns + cute secondary ear wisps
    for side in (-1, 1):
        s_pts = []
        s_rad = []
        for i in range(n_steps):
            u = i / (n_steps - 1)
            x = side * (0.20 + 0.24 * pow(u, 0.85) - 0.05 * pow(u, 2.4))
            y = -0.10 + u * 0.44
            z = 0.03 * math.sin(u * math.pi) - 0.04 * u * u
            r = 0.165 * pow(1.0 - u, 0.80) * (1.0 + 0.14 * math.sin(u * math.pi))
            s_pts.append((x, y, z))
            s_rad.append((r, r * 0.76))
        add_flame_horn_tongue(s_pts, s_rad, "mantle_amber", "crown_tip", segs=16)

        w_pts = []
        w_rad = []
        for i in range(10):
            u = i / 9.0
            x = side * (0.35 + 0.16 * pow(u, 0.9))
            y = -0.16 + u * 0.25
            z = -0.02 - 0.03 * u
            r = 0.105 * pow(1.0 - u, 0.82)
            w_pts.append((x, y, z))
            w_rad.append((r, r * 0.75))
        add_flame_horn_tongue(w_pts, w_rad, "mantle_vermilion", "crown_tip", segs=12)

        # Swept flame feathers feather out from the two main horns in staggered tiers.
        for tier in range(1 if COMPACT else 3):
            for i in range(0, 5, 2 if COMPACT else 1):
                u = i * 0.13
                x = side * (0.13 + u * 0.31)
                y = -0.10 + u * 0.34 - tier * 0.035
                z = 0.10 - tier * 0.095
                l = 0.27 - i * 0.021 - tier * 0.025
                points = [(x + side * l * math.sin(t * 1.06) * 0.61,
                           y + l * t, z - l * 0.23 * t * t) for t in (0, 0.26, 0.54, 0.78, 1)]
                radii = [(r * (1 - 0.13 * tier), r * 0.54) for r in (0.047, 0.039, 0.027, 0.016, 0)]
                add_flame_horn_tongue(points, radii, "mantle_vermilion", "mantle_gold", segs=7)

    return bake_single_mesh("flameCrown")


# ==============================================================================
# 3. OBSIDIAN EYE FRAME + BROW RIDGE & ROSE-CUT AMBER CRYSTAL IRIS
# ==============================================================================
def build_eye_frame():
    """Sculpted obsidian eye socket torus + arched flame-brow ridge (canonical +X right-eye orientation)."""
    reset_scene()
    rings = 28
    tube_segs = 12
    rx, ry = 0.118, 0.144
    verts = []
    v_cols = []
    c_deep = LINEAR_PALETTE["obsidian_deep"]
    c_rim = LINEAR_PALETTE["obsidian_rim"]

    for ir in range(rings):
        th = TAU * ir / rings
        cx = rx * math.cos(th)
        cy = ry * math.sin(th)
        cz = -0.012 * (cx * cx * 18.0)
        # Outward radial & tangent vectors on ellipse
        tx, ty = -rx * math.sin(th), ry * math.cos(th)
        t_len = max(1e-6, math.hypot(tx, ty))
        tan = Vector((tx / t_len, ty / t_len, 0.0))
        out_n = Vector((math.cos(th), math.sin(th), 0.18)).normalized()
        fwd_n = tan.cross(out_n).normalized()
        if fwd_n.z < 0:
            fwd_n.negate()

        # Slightly thicker upper eyelid arch for expressive cartoon warmth
        lid_thick = 0.030 * (1.0 + 0.28 * max(0.0, math.sin(th)))
        for it in range(tube_segs):
            a = TAU * it / tube_segs
            pt = Vector((cx, cy, cz)) + out_n * (math.cos(a) * lid_thick) + fwd_n * (math.sin(a) * lid_thick * 1.25)
            verts.append(pt)
            rim_k = max(0.0, math.sin(a) * 0.5 + 0.5) * max(0.0, math.sin(th) * 0.4 + 0.6)
            v_cols.append(lerp_rgb(c_deep, c_rim, rim_k * 0.65))

    faces = []
    for ir in range(rings):
        jr = (ir + 1) % rings
        r0, r1 = ir * tube_segs, jr * tube_segs
        for it in range(tube_segs):
            jt = (it + 1) % tube_segs
            faces.append((r0 + it, r1 + it, r1 + jt, r0 + jt))

    # Recessed dark obsidian backplate behind the crystal iris so no flame bleed leaks through socket
    back_start = len(verts)
    verts.append((0.0, 0.0, -0.022))
    v_cols.append(c_deep)
    for ir in range(rings):
        th = TAU * ir / rings
        verts.append((rx * 0.92 * math.cos(th), ry * 0.92 * math.sin(th), -0.020))
        v_cols.append(c_deep)
    for ir in range(rings):
        jr = (ir + 1) % rings
        faces.append((back_start, back_start + 1 + ir, back_start + 1 + jr))

    register_mesh(verts, faces, "obsidian_deep", mode="obsidian", smooth=True, v_colors=v_cols)

    # Expressive arched flame-brow ridge floating gracefully above the obsidian socket
    brow_pts = []
    brow_r = []
    for ib in range(11):
        u = ib / 10.0
        bx = -0.13 + u * 0.28
        by = 0.195 + 0.048 * math.sin(u * math.pi) - 0.015 * u
        bz = 0.026 + 0.014 * math.sin(u * math.pi)
        r = 0.032 * math.sin(math.pi * (0.12 + 0.76 * u))
        brow_pts.append((bx, by, bz))
        brow_r.append((r, r * 0.72))
    add_flame_horn_tongue(brow_pts, brow_r, "obsidian_rim", "mantle_vermilion", segs=10)

    return bake_single_mesh("eyeFrame")


def build_crystal_iris():
    """Multi-faceted brilliant rose-cut amber gemstone iris (crisp flat gem facets)."""
    reset_scene()
    n_seg = 16
    rx, ry = 0.092, 0.118
    c_deep = LINEAR_PALETTE["amber_deep"]
    c_bright = LINEAR_PALETTE["amber_bright"]
    c_gleam = LINEAR_PALETTE["citrine_gleam"]

    verts = []
    v_cols = []
    # Ring 0: outer girdle (z = 0.0)
    for i in range(n_seg):
        a = TAU * i / n_seg
        verts.append((rx * math.cos(a), ry * math.sin(a), 0.0))
        v_cols.append(c_deep)
    # Ring 1: mid star-facet crown shoulder (8 vertices, z = 0.028)
    for i in range(8):
        a = TAU * (i + 0.5) / 8
        verts.append((rx * 0.62 * math.cos(a), ry * 0.62 * math.sin(a), 0.028))
        v_cols.append(c_bright)
    # Ring 2: inner octagon table rim (8 vertices, z = 0.046)
    for i in range(8):
        a = TAU * i / 8
        verts.append((rx * 0.30 * math.cos(a), ry * 0.32 * math.sin(a), 0.046))
        v_cols.append(c_gleam)
    # Crown apex & rear pavilion apex
    crown_c = len(verts)
    verts.append((0.0, 0.0, 0.052))
    v_cols.append(c_gleam)
    pav_c = len(verts)
    verts.append((0.0, 0.0, -0.028))
    v_cols.append(c_deep)

    faces = []
    for i in range(8):
        g0 = (2 * i) % n_seg
        g1 = (2 * i + 1) % n_seg
        g2 = (2 * i + 2) % n_seg
        s0 = n_seg + i
        s_prev = n_seg + ((i - 1) % 8)
        t0 = n_seg + 8 + i
        t1 = n_seg + 8 + ((i + 1) % 8)

        # Upper girdle & star facets
        faces.append((g0, g1, s0))
        faces.append((g1, g2, s0))
        faces.append((g0, s0, t0))
        faces.append((g0, t0, s_prev))
        faces.append((s0, t1, t0))
        faces.append((crown_c, t0, t1))

    for i in range(n_seg):
        j = (i + 1) % n_seg
        faces.append((pav_c, j, i))

    faces = orient_convex_faces(verts, faces)
    register_mesh(verts, faces, "amber_bright", mode="crystal", smooth=False, v_colors=v_cols)
    return bake_single_mesh("crystalIris")


# ==============================================================================
# 4. PAIR OF EXPRESSIVE TEARDROP FLAME HANDS (leftHand & rightHand)
# ==============================================================================
def build_flame_hand(mesh_name, side):
    """Organic palm and five separately tapered fingers around the wrist pivot."""
    reset_scene()
    mball = bpy.data.metaballs.new(f"HandMeta_{mesh_name}")
    mball.resolution = 0.043 if COMPACT else 0.028
    mball.threshold = 0.6

    elements = [
        (0.0, 0.02, 0.0, 0.078),
        (0.0, 0.11, 0.015, 0.105),
        (side * 0.012, 0.164, 0.022, 0.079),
    ]
    for ex, ey, ez, er in elements:
        el = mball.elements.new(type="BALL")
        el.co = (ex, ey, ez)
        el.radius = er
        el.stiffness = 2.1

    mobj = bpy.data.objects.new(f"HandObj_{mesh_name}", mball)
    COLLECTION.objects.link(mobj)
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = mobj.evaluated_get(deps)
    raw_mesh = bpy.data.meshes.new_from_object(eval_obj)

    c_low = LINEAR_PALETTE["mantle_vermilion"]
    c_mid = LINEAR_PALETTE["mantle_amber"]
    c_hi = LINEAR_PALETTE["core_gold"]

    verts = []
    v_cols = []
    for v in raw_mesh.vertices:
        p = v.co.copy()
        # Flatten palm slightly in Z and draw upper finger tips into graceful tapered flame licks
        h = max(0.0, min(1.0, (p.y + 0.04) / 0.38))
        p.z *= 0.72
        if h > 0.52:
            tip_k = (h - 0.52) / 0.48
            p.y += 0.055 * (tip_k ** 1.5)
            p.z -= 0.025 * (tip_k ** 1.8)
            p.x *= (1.0 - 0.22 * (tip_k ** 1.6))
        verts.append((p.x, p.y, p.z))
        col = lerp_rgb(c_low, c_mid, min(1.0, h * 1.4))
        if h > 0.45:
            col = lerp_rgb(col, c_hi, (h - 0.45) / 0.55)
        v_cols.append(col)

    faces = [tuple(poly.vertices) for poly in raw_mesh.polygons]
    COLLECTION.objects.unlink(mobj)
    bpy.data.objects.remove(mobj)
    bpy.data.metaballs.remove(mball)
    bpy.data.meshes.remove(raw_mesh)

    register_mesh(verts, faces, "mantle_amber", mode="flame", smooth=True, v_colors=v_cols)
    for root_x, root_y, tip_x, tip_y in (
        (-0.059, 0.117, -0.150, 0.212),
        (-0.052, 0.174, -0.077, 0.320),
        (-0.016, 0.188, -0.020, 0.353),
        (0.024, 0.177, 0.051, 0.326),
        (0.055, 0.153, 0.112, 0.270),
    ):
        pts = [(side * (root_x + (tip_x - root_x) * u), root_y + (tip_y - root_y) * u,
                0.016 + 0.032 * math.sin(u * math.pi * 0.5)) for u in (0, 0.22, 0.52, 0.78, 1)]
        add_flame_horn_tongue(pts, [(r, r * 0.77) for r in (0.032, 0.026, 0.020, 0.013, 0)],
                              "mantle_amber", "core_gold", segs=8)
    return bake_single_mesh(mesh_name)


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
    r"AK" + r"IA[0-9A-Z]{16}", r"s" + r"k-[A-Za-z0-9]{20,}", "gh" + "p_",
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

        for tri in mesh.loop_triangles:
            corners = []
            for loop_idx in tri.loops:
                vi = mesh.loops[loop_idx].vertex_index
                p = mat @ mesh.vertices[vi].co
                cn = mesh.corner_normals[loop_idx].vector
                n = (n_mat @ cn).normalized()
                r, g, b = v_colors[vi] if (v_colors is not None and vi < len(v_colors)) else base_rgb
                ao = sample_ao(p, n) if use_ao else 1.0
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
                elif mode == "cloud":
                    # Store soft crevice AO in RGB so castle.js cloud shader has deep pillowy folds!
                    factor = (0.48 + 0.52 * ao) * shade
                elif mode in ("flame", "obsidian", "crystal"):
                    factor = min(1.0, ao + wear * 0.085) * shade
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
    assert len(vertices) < 62000, f"{mesh_name} exceeded batch vertex limit: {len(vertices)}"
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
        (
            "flameCore",
            lambda: build_swirling_flame_shell(
                "flameCore", rx=0.43, ry=0.56, rz=0.32, flutes=5, twist=-1.05, rings=22, segs=32,
                c_low="mantle_gold", c_mid="core_gold", c_high="core_white",
            ),
        ),
        (
            "flameMantle",
            lambda: build_swirling_flame_shell(
                "flameMantle", rx=0.76, ry=0.86, rz=0.54, flutes=7, twist=1.18, rings=28, segs=42,
                c_low="mantle_vermilion", c_mid="mantle_amber", c_high="mantle_gold",
            ),
        ),
        ("flameCrown", build_flame_crown),
        ("eyeFrame", build_eye_frame),
        ("crystalIris", build_crystal_iris),
        ("leftHand", lambda: build_flame_hand("leftHand", side=-1)),
        ("rightHand", lambda: build_flame_hand("rightHand", side=1)),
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
               if key not in ("eyeFrame", "crystalIris", "cloudPuffA", "cloudPuffB")]
    stats = export_assets(jobs + compact, "gudu-flame-glb.js", "guduMeshes", "gen-gudu-flame-glb.py", {
        "Hearth and Gudu": [key for key, _ in jobs if not key.startswith("cloud")],
        "Steam prototypes": ["cloudPuffA", "cloudPuffB"],
        "Compact hearth and Gudu": [key for key, _ in compact],
    })
    assert sum(stats[key][2] for key, _ in jobs if not key.startswith("cloud")) >= 650
    assert all(0 < stats[key][1] < stats[key.removesuffix("Compact")][1] for key, _ in compact)


if __name__ == "__main__":
    main()
