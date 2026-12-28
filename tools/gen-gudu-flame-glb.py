"""Build Gudu organic fire spirit meshes, hearth ember bed, and 3D metaball cumulus steam clouds with Blender.

Run from the repository root:
  blender --background --factory-startup --python tools/gen-gudu-flame-glb.py
"""
import base64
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
POSITION_SCALE = 2048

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
        rings, segs = 12, 16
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

    return bake_single_mesh("hearthBed", use_ao=True)


# ==============================================================================
# 2. ORGANIC FLAME TORSO, CORE & THREE-TONGUED FLAME CROWN
# ==============================================================================
def build_swirling_flame_shell(mesh_name, rx, ry, rz, flutes, twist, rings, segs, c_low, c_mid, c_high):
    """High-subdivision smooth organic flame spirit body with upward-tapering swirling flame flutes."""
    reset_scene()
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
    return bake_single_mesh(mesh_name, use_ao=False)


def smoothstep_py(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def add_flame_horn_tongue(spine_pts, radii_xz, c_base, c_tip, segs=18):
    """Sculpt a sleek S-curved tapered flame horn/tongue with soft dorsal crest ridge."""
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

    return bake_single_mesh("flameCrown", use_ao=False)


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

    return bake_single_mesh("eyeFrame", use_ao=False)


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
    return bake_single_mesh("crystalIris", use_ao=False)


# ==============================================================================
# 4. PAIR OF EXPRESSIVE TEARDROP FLAME HANDS (leftHand & rightHand)
# ==============================================================================
def build_flame_hand(mesh_name, side):
    """Organic teardrop flame spirit mitten-hand with thumb bud & 3 flickering finger-tip licks.
    side = -1 for leftHand, +1 for rightHand. Pivot (0,0,0) is at the wrist!
    """
    reset_scene()
    # Build smooth manifold flame mitten via Blender Metaballs, then sculpt upward finger-tip taper!
    mball = bpy.data.metaballs.new(f"HandMeta_{mesh_name}")
    mball.resolution = 0.022
    mball.threshold = 0.6

    # Wrist -> plump palm -> 3 finger flame lobes + inner thumb bud (thumb points toward -side * X / +Y)
    thumb_x = -side * 0.095
    elements = [
        (0.0, 0.02, 0.0, 0.078),
        (0.0, 0.11, 0.015, 0.105),
        (side * 0.015, 0.19, 0.022, 0.096),
        # Three flame finger buds fanning slightly
        (-0.048, 0.27, 0.024, 0.056),
        (0.0, 0.30, 0.028, 0.060),
        (0.048, 0.265, 0.022, 0.054),
        # Cute thumb flame sprout on the inner side
        (thumb_x, 0.155, 0.038, 0.058),
        (thumb_x * 1.32, 0.215, 0.046, 0.044),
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
    return bake_single_mesh(mesh_name, use_ao=False)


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
def bake_single_mesh(mesh_name, use_ao=True):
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
    ray_limit = 0.55

    def sample_ao(p, n):
        if occluders is None:
            return 1.0
        key = (
            round(p.x * 72), round(p.y * 72), round(p.z * 72),
            round(n.x * 20), round(n.y * 20), round(n.z * 20),
        )
        hit = ao_cache.get(key)
        if hit is not None:
            return hit
        origin = p + n * 0.010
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

        for tri in mesh.loop_triangles:
            corners = []
            for loop_idx in tri.loops:
                vi = mesh.loops[loop_idx].vertex_index
                p = mat @ mesh.vertices[vi].co
                cn = mesh.corner_normals[loop_idx].vector
                n = (n_mat @ cn).normalized()
                r, g, b = v_colors[vi] if (v_colors is not None and vi < len(v_colors)) else base_rgb
                ao = sample_ao(p, n) if use_ao else 1.0

                if mode == "hearth_coal":
                    # Preserve incandescent coal glow in crevices while keeping subtle facet contrast
                    factor = (0.72 + 0.34 * (1.0 - ao)) * shade
                elif mode == "cloud":
                    # Store soft crevice AO in RGB so castle.js cloud shader has deep pillowy folds!
                    factor = (0.48 + 0.52 * ao) * shade
                elif mode == "hearth_iron":
                    # Subtle warm under-glow reflection from coals onto iron grate
                    ember_bounce = max(0.0, 1.0 - abs(p.x) * 1.1) * max(0.0, 0.5 - n.y * 0.5) * 0.22
                    r = min(1.0, r * ao + ember_bounce * 0.55)
                    g = min(1.0, g * ao + ember_bounce * 0.18)
                    b = min(1.0, b * ao + ember_bounce * 0.05)
                    factor = shade
                else:
                    factor = ao * shade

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
    assert len(vertices) < 65535, f"{mesh_name} exceeded Uint16 vertex limit: {len(vertices)}"
    lookup = {vertex: idx for idx, vertex in enumerate(vertices)}
    indices = [lookup[vertex] for face in sorted(triangles) for vertex in face]
    v_b64 = base64.b64encode(b"".join(vertices)).decode("ascii")
    i_b64 = base64.b64encode(struct.pack(f"<{len(indices)}H", *indices)).decode("ascii")
    print(f"[gen-gudu-flame-glb] {mesh_name:12s}: {len(vertices):5d} unique verts | {len(triangles):5d} tris ({time.perf_counter() - t_s:.2f}s)")
    return (v_b64, i_b64), len(vertices), len(triangles)


def main():
    jobs = [
        ("hearthBed", build_hearth_bed),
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

    encoded_map = {}
    tot_v = 0
    tot_t = 0
    for key, fn in jobs:
        pair, vc, tc = fn()
        encoded_map[key] = pair
        tot_v += vc
        tot_t += tc

    out_path = Path(__file__).resolve().parents[1] / "game" / "src" / "assets" / "gudu-flame-glb.js"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="ascii", newline="\n") as stream:
        stream.write("// Generated by tools/gen-gudu-flame-glb.py with Blender. Packed positions, normals, colors and triangles.\n")
        stream.write(f"export const POSITION_SCALE = {POSITION_SCALE};\n")
        stream.write("export const guduMeshes = {\n")
        for key, _ in jobs:
            v_b64, i_b64 = encoded_map[key]
            stream.write(f'  {key}: ["{v_b64}","{i_b64}"],\n')
        stream.write("};\n")

    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"[gen-gudu-flame-glb] DONE: {tot_v} unique verts, {tot_t} tris across {len(jobs)} meshes -> "
        f"{out_path.name} ({size_kb:.1f} KB) in {time.perf_counter() - T0:.2f}s"
    )


if __name__ == "__main__":
    main()
