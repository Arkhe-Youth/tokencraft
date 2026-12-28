"""Build floating islands 6..8 (island-6, clinic, forge) and 5 mechanical glitch bosses
offline with Blender in background mode, baking 24-ray cosine-weighted BVH AO.

Run from the repository root:
  blender --background --factory-startup --python tools/gen-islands-6to8-glb.py
"""
from contextlib import contextmanager
import json
import math
import random
import struct
import time
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

T_START = time.perf_counter()
TAU = math.tau
GOLDEN_ANGLE = math.pi * (3.0 - math.sqrt(5.0))
POSITION_SCALE = 1024

BATCH_ORDER = ("stone", "timber", "roof", "metal", "foliage", "crystal", "ember", "cloth")
SOLID_BATCHES = {"stone", "timber", "roof", "metal", "foliage", "cloth"}

# Rich hand-crafted sRGB palette tailored for sunlit warm highlights and crisp cool shadows.
PAINT = {
    # Stone & cliff strata
    "marble_white": 0xF5EFE2,
    "marble_warm": 0xE7DBC5,
    "marble_gold": 0xDFCFAF,
    "limestone": 0xCFC2AA,
    "granite_light": 0xABA396,
    "granite_cool": 0x7E828E,
    "slate_stone": 0x565E75,
    "cliff_ochre": 0x8F7963,
    "cliff_deep": 0x454B66,
    "obsidian": 0x3A3F5E,
    "obsidian_violet": 0x4C4473,
    "basalt": 0x4B526E,
    "basalt_dark": 0x31364D,
    "firebrick": 0x6E352C,
    # Timber
    "walnut": 0x5C3826,
    "walnut_dark": 0x422619,
    "oak": 0x7D4F35,
    "cedar_warm": 0x9C6341,
    "parchment": 0xEFE1C1,
    # Roof tiles
    "roof_teal": 0x52AAB0,
    "roof_azure": 0x4F8EC2,
    "roof_patina": 0x72C8B8,
    "roof_terracotta": 0xB85D43,
    "roof_ochre": 0xCB7A4B,
    "roof_slate": 0x4C577A,
    # Metals
    "brass": 0xF0BC64,
    "brass_bright": 0xFFE588,
    "gold_gleam": 0xFFE296,
    "copper": 0xE08452,
    "copper_warm": 0xF29B68,
    "bronze": 0xB07D4C,
    "bronze_aged": 0x8A6C54,
    "patina": 0x5AA397,
    "iron": 0x6A667E,
    "iron_dark": 0x474357,
    "purple_iron": 0x665482,
    "silver_steel": 0xB2BED0,
    # Foliage
    "pine_deep": 0x3A7046,
    "meadow_green": 0x5B9952,
    "leaf_bright": 0x7AB85C,
    "moss_teal": 0x497D6B,
    "storm_moss": 0x3D546B,
    "blossom_gold": 0xF4C466,
    "blossom_pink": 0xEA8C9E,
    # Crystals (8 MoE expert hues + arcane cores)
    "crys_coral": 0xFF8E75,
    "crys_amber": 0xFFC561,
    "crys_lime": 0xCEE675,
    "crys_mint": 0x6EEAD8,
    "crys_sky": 0x6ED2FC,
    "crys_indigo": 0x95A4FC,
    "crys_violet": 0xCC96FF,
    "crys_rose": 0xF28FD2,
    "crys_ice": 0xAEE8F5,
    # Embers & luminous runes
    "ember_core": 0xFFE294,
    "ember_amber": 0xFFAA3B,
    "ember_hot": 0xFF5E24,
    "ember_crimson": 0xFF3548,
    "rune_cyan": 0x7CF5DF,
    "rune_violet": 0xB878FF,
    # Cloth & sails
    "cloth_cream": 0xF4E6CA,
    "cloth_crimson": 0xC44343,
    "cloth_scarlet": 0xDC4B5A,
    "cloth_royal": 0x3F5D94,
    "cloth_gold": 0xE5AE52,
    "cloth_violet": 0x5E457E,
}


def srgb_to_linear(channel):
    t = channel / 255.0
    return t / 12.92 if t <= 0.04045 else ((t + 0.055) / 1.055) ** 2.4


LINEAR_PALETTE = {
    name: tuple(srgb_to_linear((hex_val >> shift) & 255) for shift in (16, 8, 0))
    for name, hex_val in PAINT.items()
}
# Share the Track C component construction and byte packing with the other exporter.
DETAIL = run_path(str(Path(__file__).with_name("gen-islands-2to5-glb.py")))
LINEAR_PALETTE.update({key: DETAIL["LINEAR_PALETTE"][key] for key in DETAIL["DETAIL_PALETTE"]})


HEMI_RAYS = []
for _i in range(24):
    _u = (_i + 0.5) / 24.0
    _sin_t = math.sqrt(_u)
    _cos_t = math.sqrt(max(0.0, 1.0 - _u))
    _phi = _i * GOLDEN_ANGLE
    HEMI_RAYS.append((_sin_t * math.cos(_phi), _sin_t * math.sin(_phi), _cos_t))


class SceneBuilder:
    """Isolated Blender mesh builder and 24-ray BVH AO baker per asset."""

    def __init__(self, label, ray_limit=1.45, sky_limit=4.2, cache_grid=30.0):
        self.label = label
        self.ray_limit = ray_limit
        self.sky_limit = sky_limit
        self.cache_grid = cache_grid
        self.parts = []
        self.anim_parts = {}
        self.part_counter = 0
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.collection = bpy.context.collection

    @contextmanager
    def anim_scope(self, name, pivot):
        previous = self.parts
        self.parts = []
        self.anim_parts[name] = (list(pivot), self.parts)
        try:
            yield
        finally:
            self.parts = previous

    def pack_artisan(self, anchor, station, pad):
        DETAIL["build_artisan"](self, anchor, station, self.anim_scope)
        body_parts = self.parts
        baked = {}
        try:
            for name, (pivot, self.parts) in self.anim_parts.items():
                batches, count, _verts, tris = self.bake_and_pack(origin_offset=pivot, pad_guard=pad)
                baked[name] = (pivot, batches, count, tris)
        finally:
            self.parts = body_parts
        assert sum(x[2] for x in baked.values()) >= 220
        return baked

    def register_mesh(self, verts, faces, paint, batch, smooth=False, shade=1.0, edge_flags=None, matrix=None):
        self.part_counter += 1
        name = f"{self.label}_{batch}_{self.part_counter:04d}"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        if smooth:
            for poly in mesh.polygons:
                poly.use_smooth = True
        obj = bpy.data.objects.new(name, mesh)
        if matrix is not None:
            obj.matrix_world = matrix
        self.collection.objects.link(obj)
        self.parts.append((obj, paint, batch, shade, edge_flags))
        return obj

    @staticmethod
    def xform(location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), order="XYZ"):
        rot = Euler(rotation, order).to_matrix().to_4x4()
        rot.translation = Vector(location)
        return rot

    @staticmethod
    def aim_matrix(pos, forward, up_hint=(0.0, 1.0, 0.0)):
        """Construct 4x4 matrix at pos whose local +Y aligns with forward."""
        y_ax = Vector(forward).normalized()
        ref = Vector(up_hint)
        if abs(y_ax.dot(ref)) > 0.94:
            ref = Vector((1.0, 0.0, 0.0)) if abs(y_ax.x) < 0.9 else Vector((0.0, 0.0, 1.0))
        x_ax = ref.cross(y_ax).normalized()
        z_ax = x_ax.cross(y_ax).normalized()
        # Ensure right-handed determinant +1: x cross y = z
        return Matrix((
            (x_ax.x, y_ax.x, z_ax.x, pos[0]),
            (x_ax.y, y_ax.y, z_ax.y, pos[1]),
            (x_ax.z, y_ax.z, z_ax.z, pos[2]),
            (0.0, 0.0, 0.0, 1.0),
        ))

    @staticmethod
    def orient_convex_faces(verts, faces):
        centroid = sum((Vector(v) for v in verts), Vector((0.0, 0.0, 0.0))) / max(1, len(verts))
        fixed = []
        for f in faces:
            v0, v1, v2 = Vector(verts[f[0]]), Vector(verts[f[1]]), Vector(verts[f[2]])
            fc = sum((Vector(verts[idx]) for idx in f), Vector((0.0, 0.0, 0.0))) / len(f)
            if (v1 - v0).cross(v2 - v0).dot(fc - centroid) < 0.0:
                fixed.append(tuple(reversed(f)))
            else:
                fixed.append(f)
        return fixed

    def chamfer_box(self, center, size, paint, batch, bevel=0.035, rotation=(0.0, 0.0, 0.0), shade=1.0, matrix=None):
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
            edge_flags.extend((0.85, 0.85, 0.85))

        def c(octant, axis):
            return octant * 3 + axis

        faces = self.orient_convex_faces(verts, [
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
        mat = matrix if matrix is not None else self.xform(center, rotation)
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags, matrix=mat)

    def simple_box(self, center, size, paint, batch, rotation=(0.0, 0.0, 0.0), shade=1.0, edge_wear=0.62, matrix=None):
        sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        verts = [
            (-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
            (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz),
        ]
        faces = self.orient_convex_faces(verts, [
            (0, 4, 7, 3), (1, 2, 6, 5),
            (0, 1, 5, 4), (3, 7, 6, 2),
            (0, 3, 2, 1), (4, 5, 6, 7),
        ])
        mat = matrix if matrix is not None else self.xform(center, rotation)
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=[edge_wear] * 8, matrix=mat)

    def roof_shingle(self, matrix, width, length, thick, paint, batch="roof", shade=1.0):
        hw, hl, ht = width * 0.5, length * 0.5, thick * 0.5
        bev = min(0.03, width * 0.15)
        verts = [
            (-hw, -ht, -hl), (hw, -ht, -hl), (hw, ht * 0.65, -hl), (-hw, ht * 0.65, -hl),
            (-hw + bev, -ht * 0.7, hl), (hw - bev, -ht * 0.7, hl),
            (hw - bev, ht, hl), (-hw + bev, ht, hl),
        ]
        faces = self.orient_convex_faces(verts, [
            (0, 4, 7, 3), (1, 2, 6, 5),
            (0, 1, 5, 4), (3, 7, 6, 2),
            (0, 3, 2, 1), (4, 5, 6, 7),
        ])
        edge_flags = [0.25, 0.25, 0.4, 0.4, 0.9, 0.9, 0.95, 0.95]
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags, matrix=matrix)

    def prism_frustum(self, center, r_bot, r_top, height, paint, batch, sides=8, bevel=0.04, rotation=(0.0, 0.0, 0.0), smooth=False, shade=1.0, matrix=None, twist=0.0):
        """Beveled N-sided frustum/cylinder/cone with closed top and bottom caps."""
        hy = height * 0.5
        b = min(bevel, height * 0.24, min(max(0.02, r_bot), max(0.02, r_top)) * 0.32)
        rings = [
            (-hy, max(0.005, r_bot - b * 0.8), 0.75, 0.0),
            (-hy + b, r_bot, 0.92, 0.0),
            (hy - b, r_top, 0.92, twist),
            (hy, max(0.005, r_top - b * 0.8), 0.85, twist),
        ]
        verts = []
        edge_flags = []
        for y, r, ef, tw in rings:
            for i in range(sides):
                a = TAU * i / sides + tw
                verts.append((r * math.cos(a), y, r * math.sin(a)))
                edge_flags.append(ef)
        bot_c = len(verts)
        verts.append((0.0, -hy, 0.0))
        edge_flags.append(0.3)
        top_c = len(verts)
        verts.append((0.0, hy, 0.0))
        edge_flags.append(0.4)

        faces = []
        for ri in range(3):
            b0 = ri * sides
            b1 = (ri + 1) * sides
            for i in range(sides):
                j = (i + 1) % sides
                faces.append((b0 + i, b0 + j, b1 + j, b1 + i))
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((bot_c, j, i))
            faces.append((top_c, 3 * sides + i, 3 * sides + j))
        faces = self.orient_convex_faces(verts, faces)
        mat = matrix if matrix is not None else self.xform(center, rotation)
        return self.register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags, matrix=mat)

    def crystal_shard(self, center, radius, height, paint, batch="crystal", sides=6, rotation=(0.0, 0.0, 0.0), shade=1.0, matrix=None):
        """Faceted double-terminated crystal prism."""
        verts = [(0.0, -height * 0.12, 0.0)]
        edge_flags = [0.6]
        for y_frac, r_scale, ef in ((0.06, 0.92, 0.85), (0.68, 1.0, 0.95)):
            for i in range(sides):
                a = TAU * i / sides
                verts.append((radius * r_scale * math.cos(a), height * y_frac, radius * r_scale * math.sin(a)))
                edge_flags.append(ef)
        verts.append((0.0, height, 0.0))
        edge_flags.append(1.0)
        top_idx = len(verts) - 1
        faces = []
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((0, 1 + j, 1 + i))
            faces.append((1 + i, 1 + j, 1 + sides + j, 1 + sides + i))
            faces.append((1 + sides + i, 1 + sides + j, top_idx))
        faces = self.orient_convex_faces(verts, faces)
        mat = matrix if matrix is not None else self.xform(center, rotation)
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags, matrix=mat)

    def fluted_drum(self, center, r_base, r_top, height, paint, batch="stone", flutes=12, depth=0.055, rotation=(0.0, 0.0, 0.0), shade=1.0, matrix=None):
        """Classical fluted stone column drum with crisp concave vertical channels."""
        steps = flutes * 2
        hy = height * 0.5
        verts = []
        edge_flags = []
        for y, rad in ((-hy, r_base), (hy, r_top)):
            for i in range(steps):
                a = TAU * i / steps
                is_ridge = (i % 2 == 0)
                r = rad if is_ridge else rad * (1.0 - depth)
                verts.append((r * math.cos(a), y, r * math.sin(a)))
                edge_flags.append(0.92 if is_ridge else 0.25)
        bot_c = len(verts)
        verts.append((0.0, -hy, 0.0))
        edge_flags.append(0.3)
        top_c = len(verts)
        verts.append((0.0, hy, 0.0))
        edge_flags.append(0.3)
        faces = []
        for i in range(steps):
            j = (i + 1) % steps
            faces.append((i, j, steps + j, steps + i))
            faces.append((bot_c, j, i))
            faces.append((top_c, steps + i, steps + j))
        faces = self.orient_convex_faces(verts, faces)
        mat = matrix if matrix is not None else self.xform(center, rotation)
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags, matrix=mat)

    def lathe_part(self, profile, paint, batch, matrix=None, steps=20, smooth=True, shade=1.0, cap=True):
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
        n_rings = len(profile)
        for r in range(n_rings - 1):
            r0 = r * steps
            r1 = (r + 1) * steps
            # Revolve CCW from outside (+X -> -Z or check outward normal)
            for i in range(steps):
                j = (i + 1) % steps
                faces.append((r0 + i, r0 + j, r1 + j, r1 + i))
        if cap and n_rings >= 2:
            if profile[0][1] > 1e-4:
                b_idx = len(verts)
                verts.append((0.0, profile[0][0], 0.0))
                edge_flags.append(0.3)
                for i in range(steps):
                    j = (i + 1) % steps
                    faces.append((b_idx, j, i))
            if profile[-1][1] > 1e-4:
                t_idx = len(verts)
                verts.append((0.0, profile[-1][0], 0.0))
                edge_flags.append(0.4)
                top_r = (n_rings - 1) * steps
                for i in range(steps):
                    j = (i + 1) % steps
                    faces.append((t_idx, top_r + i, top_r + j))
        # Verify outward normal on mid ring
        if faces:
            v0, v1, v2 = Vector(verts[faces[0][0]]), Vector(verts[faces[0][1]]), Vector(verts[faces[0][2]])
            radial = Vector((v0.x + v1.x, 0.0, v0.z + v1.z))
            if radial.length > 1e-5 and (v1 - v0).cross(v2 - v0).dot(radial) < 0.0:
                faces = [tuple(reversed(f)) for f in faces]
        return self.register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags, matrix=matrix)

    def pipe_sweep(self, points, radius, paint, batch, sides=8, closed=False, smooth=True, shade=1.0, cap=True):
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
            tangents.append(d.normalized() if d.length > 1e-6 else Vector((0.0, 1.0, 0.0)))

        t0 = tangents[0]
        ref = Vector((0.0, 1.0, 0.0)) if abs(t0.y) < 0.9 else Vector((1.0, 0.0, 0.0))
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
                edge_flags.append(0.42)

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
        return self.register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags)

    def hex_rivet(self, pos, normal, radius, height, paint="brass_bright", batch="metal", sides=5, shade=1.0):
        n = Vector(normal).normalized()
        up = Vector((0.0, 1.0, 0.0)) if abs(n.y) < 0.92 else Vector((1.0, 0.0, 0.0))
        t = up.cross(n).normalized()
        b = n.cross(t).normalized()
        p0 = Vector(pos)
        verts = []
        edge_flags = []
        for i in range(sides):
            a = TAU * i / sides
            verts.append(p0 - n * (height * 0.15) + (t * math.cos(a) + b * math.sin(a)) * radius)
            edge_flags.append(0.45)
        verts.append(p0 + n * height)
        edge_flags.append(1.0)
        apex = len(verts) - 1
        base_c = len(verts)
        verts.append(p0 - n * (height * 0.15))
        edge_flags.append(0.2)
        faces = []
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((i, j, apex))
            faces.append((base_c, j, i))
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags)

    def gear_wheel(self, matrix, teeth, r_inner, r_root, r_tip, thickness, paint="brass", batch="metal", shade=1.0):
        """Machined 3D gear ring with crisp teeth and hollow inner bore."""
        ht = thickness * 0.5
        ring_2d = []
        for i in range(teeth):
            pitch = TAU / teeth
            a0 = i * pitch
            ring_2d.extend([
                (r_root, a0 + pitch * 0.04, 0.55),
                (r_tip, a0 + pitch * 0.19, 0.98),
                (r_tip, a0 + pitch * 0.53, 0.98),
                (r_root, a0 + pitch * 0.68, 0.55),
            ])
        n = len(ring_2d)
        verts = []
        edge_flags = []
        # Outer profile front (+Z) & back (-Z), inner bore front (+Z) & back (-Z)
        for z_sign in (1.0, -1.0):
            for r, a, ef in ring_2d:
                verts.append((r * math.cos(a), r * math.sin(a), z_sign * ht))
                edge_flags.append(ef)
        for z_sign in (1.0, -1.0):
            for _r, a, _ef in ring_2d:
                verts.append((r_inner * math.cos(a), r_inner * math.sin(a), z_sign * ht))
                edge_flags.append(0.75)

        faces = []
        for i in range(n):
            j = (i + 1) % n
            # Front face (+Z): inner -> outer
            faces.append((2 * n + i, i, j, 2 * n + j))
            # Back face (-Z)
            faces.append((3 * n + j, n + j, n + i, 3 * n + i))
            # Outer tooth rim
            faces.append((i, n + i, n + j, j))
            # Inner bore rim
            faces.append((2 * n + j, 3 * n + j, 3 * n + i, 2 * n + i))
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags, matrix=matrix)

    def torus_ring(self, center, major_r, minor_r, paint, batch, seg_major=28, seg_minor=8, rotation=(0.0, 0.0, 0.0), shade=1.0, matrix=None):
        """Closed torus in local XZ plane (axis = local Y)."""
        pts = [
            (major_r * math.cos(TAU * i / seg_major), 0.0, major_r * math.sin(TAU * i / seg_major))
            for i in range(seg_major)
        ]
        mat = matrix if matrix is not None else self.xform(center, rotation)
        w_pts = [mat @ Vector(p) for p in pts]
        return self.pipe_sweep(w_pts, minor_r, paint, batch, sides=seg_minor, closed=True, smooth=True, shade=shade)

    def foliage_cluster(self, center, scale, paint_main="meadow_green", paint_tip="leaf_bright", rng=None):
        """Plump multi-sphere handcrafted storybook tree & shrub canopy cluster."""
        r = rng or random
        cx, cy, cz = center
        self.pipe_sweep([
            (cx, cy - 0.08, cz),
            (cx + 0.06 * scale, cy + 0.48 * scale, cz - 0.04 * scale),
        ], [0.18 * scale, 0.11 * scale], "walnut", "timber", sides=7)
        lobes = [
            ((0.0, 0.62, 0.0), 0.78, 0.62, paint_main),
            ((-0.44, 0.44, 0.24), 0.56, 0.48, paint_main),
            ((0.46, 0.46, -0.20), 0.54, 0.46, paint_tip),
            ((0.08, 0.46, -0.44), 0.52, 0.44, paint_main),
            ((-0.18, 0.88, -0.10), 0.54, 0.46, paint_tip),
            ((0.18, 0.98, 0.12), 0.46, 0.40, paint_tip),
        ]
        for (ox, oy, oz), rad, h, pnt in lobes:
            prof = [
                (-h * 0.5 * scale, rad * 0.28 * scale, rad * 0.28 * scale, 0.3),
                (-h * 0.18 * scale, rad * 0.92 * scale, rad * 0.90 * scale, 0.45),
                (h * 0.18 * scale, rad * 0.96 * scale, rad * 0.94 * scale, 0.65),
                (h * 0.44 * scale, rad * 0.54 * scale, rad * 0.52 * scale, 0.82),
                (h * 0.56 * scale, rad * 0.14 * scale, rad * 0.14 * scale, 0.90),
            ]
            m = self.xform(
                (cx + ox * scale, cy + oy * scale, cz + oz * scale),
                (r.uniform(-0.10, 0.10), r.uniform(0, TAU), r.uniform(-0.10, 0.10)),
            )
            self.lathe_part(prof, pnt, "foliage", matrix=m, steps=11, smooth=True, shade=r.uniform(0.94, 1.08), cap=True)

    def bake_and_pack(self, scale=POSITION_SCALE, origin_offset=(0.0, 0.0, 0.0), pad_guard=None):
        """Bake 24-ray cosine-weighted BVH AO + curvature wear + drip streaks and return packed batches."""
        t0 = time.perf_counter()
        deps = bpy.context.evaluated_depsgraph_get()
        solid_points = []
        solid_tris = []

        for obj, _paint, batch, _shade, _ef in self.parts:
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
        ao_cache = {}
        cg = self.cache_grid
        ray_lim = self.ray_limit
        sky_lim = self.sky_limit
        ox, oy, oz = origin_offset

        def sample_ao(p, n):
            if occluders is None:
                return (1.0, 0.2)
            key = (
                round(p.x * cg), round(p.y * cg), round(p.z * cg),
                round(n.x * 14), round(n.y * 14), round(n.z * 14),
            )
            cached = ao_cache.get(key)
            if cached is not None:
                return cached
            origin = p + n * 0.022
            t = n.orthogonal().normalized()
            b = n.cross(t)
            occ = 0.0
            sky_blocked = 0.0
            sky_weight = 0.0
            for rx, ry, rz in HEMI_RAYS:
                ray = t * rx + b * ry + n * rz
                _loc, _nrm, _idx, dist = occluders.ray_cast(origin, ray, ray_lim)
                if dist is not None:
                    falloff = 1.0 - dist / ray_lim
                    occ += falloff * falloff
                if ray.y > 0.35:
                    sky_weight += ray.y
                    _sl, _sn, _si, sdist = occluders.ray_cast(origin, ray, sky_lim)
                    if sdist is not None:
                        sky_blocked += ray.y * (1.0 - sdist / sky_lim)
            # Keep shadows luminous and readable for watercolor/storybook lighting
            ao = max(0.32, 1.0 - (occ / 24.0) * 0.78)
            shelter = (sky_blocked / sky_weight) if sky_weight > 1e-4 else 0.45
            res = (ao, shelter)
            ao_cache[key] = res
            return res

        def bake_color(p, n, paint, batch, shade, ao, shelter, wear):
            r, g, b = LINEAR_PALETTE[paint]
            x, y, z = p.x, p.y, p.z
            if batch == "ember":
                pulse = 0.92 + 0.12 * math.sin(x * 9.0 + z * 8.0 + y * 7.0)
                return [max(0, min(255, round(ch * shade * pulse * 255))) for ch in (r, g, b)]
            if batch == "crystal":
                facet_lift = 0.86 + 0.18 * max(0.0, n.y) + wear * 0.10
                return [max(0, min(255, round(min(1.0, ch * shade * facet_lift) * 255))) for ch in (r, g, b)]

            grain = math.sin(x * 3.7 + z * 3.1) * math.cos(y * 4.9 - x * 2.3)
            streak = 0.55 * math.sin(x * 5.8 + z * 5.2) + 0.45 * math.cos(x * 11.3 - z * 9.7)
            verticality = max(0.0, 1.0 - abs(n.y))
            drip = max(0.0, streak) * verticality * (0.28 + 0.55 * shelter)
            grime = 1.0 - drip * 0.14

            if batch == "metal":
                polish = wear * (0.15 + 0.08 * (1.0 - shelter))
                r = min(1.0, r * (1.0 + polish * 0.50) + polish * 0.045)
                g = min(1.0, g * (1.0 + polish * 0.46) + polish * 0.038)
                b = min(1.0, b * (1.0 + polish * 0.36) + polish * 0.025)
                if paint in ("copper", "copper_warm", "bronze", "bronze_aged"):
                    patina_amt = max(0.0, (1.0 - ao) * 0.48 + drip * 0.32 - wear * 0.30) * 0.46
                    pr, pg, pb = LINEAR_PALETTE["patina"]
                    r = r * (1.0 - patina_amt) + pr * patina_amt
                    g = g * (1.0 - patina_amt) + pg * patina_amt
                    b = b * (1.0 - patina_amt) + pb * patina_amt
            elif batch in ("stone", "roof"):
                moss_amt = max(0.0, drip * 0.26 + (1.0 - ao) * 0.24 - wear * 0.25) * 0.24
                mr, mg, mb = LINEAR_PALETTE["moss_teal"]
                r = min(1.0, r * (1.0 - moss_amt) + mr * moss_amt + wear * 0.038)
                g = min(1.0, g * (1.0 - moss_amt) + mg * moss_amt + wear * 0.036)
                b = min(1.0, b * (1.0 - moss_amt) + mb * moss_amt + wear * 0.030)
            else:
                r = min(1.0, r + wear * 0.030)
                g = min(1.0, g + wear * 0.026)
                b = min(1.0, b + wear * 0.020)

            # Sunlit warm top bounce + sky hemisphere lift
            sun_dot = max(0.0, n.x * -0.45 + n.y * 0.76 + n.z * 0.46)
            sky_lift = 0.92 + 0.11 * max(0.0, n.y) + 0.07 * sun_dot + grain * 0.035
            factor = ao * grime * sky_lift * shade
            return [
                max(0, min(255, round(min(1.0, r * factor) * 255))),
                max(0, min(255, round(min(1.0, g * factor) * 255))),
                max(0, min(255, round(min(1.0, b * factor) * 255))),
            ]

        batches = {name: [] for name in BATCH_ORDER}
        for obj, paint, batch, shade, edge_flags in self.parts:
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
                    if pad_guard is not None:
                        px_g, py_g, pz_g, pr_g = pad_guard
                        if math.hypot(p.x - px_g, p.z - pz_g) <= pr_g:
                            assert p.y <= py_g + 0.05, (
                                f"[{self.label}] Landing pad obstacle at ({p.x:.2f},{p.y:.2f},{p.z:.2f}) "
                                f"above pad y={py_g} near ({px_g},{pz_g})"
                            )
                    cn = mesh.corner_normals[loop_idx].vector
                    n = (n_mat @ cn).normalized()
                    avg_len = v_norm_sum[vi].length / max(1, v_norm_cnt[vi])
                    curv_wear = max(0.0, min(1.0, (1.0 - avg_len) * 3.0))
                    ef = edge_flags[vi] if (edge_flags is not None and vi < len(edge_flags)) else 0.35
                    wear = max(ef, curv_wear)
                    ao, shelter = sample_ao(p, n) if solid else (1.0, 0.0)
                    rgb = bake_color(p, n, paint, batch, shade, ao, shelter, wear)
                    assert max(abs(p.x - ox), abs(p.y - oy), abs(p.z - oz)) * scale < 32767, (
                        self.label, obj.name, tuple(p), origin_offset
                    )
                    packed_v = struct.pack(
                        "<3h3b3B",
                        max(-32767, min(32767, round((p.x - ox) * scale))),
                        max(-32767, min(32767, round((p.y - oy) * scale))),
                        max(-32767, min(32767, round((p.z - oz) * scale))),
                        max(-127, min(127, round(n.x * 127))),
                        max(-127, min(127, round(n.y * 127))),
                        max(-127, min(127, round(n.z * 127))),
                        *rgb,
                    )
                    corners.append(packed_v)
                if len({vertex[:6] for vertex in corners}) != 3:
                    continue
                tri_list.append(min(tuple(corners[i:] + corners[:i]) for i in range(3)))
            src.to_mesh_clear()

        encoded, tot_v, tot_t = DETAIL["pack_batches"](batches)
        max_b_v = DETAIL["mesh_stats"](self.parts, encoded)["maxBatchVertices"]
        dt = time.perf_counter() - t0
        print(
            f"[{self.label:16s}] {len(self.parts):4d} micro-parts | "
            f"{tot_v:5d} verts (maxBatch {max_b_v:5d}) | {tot_t:5d} tris | {len(ao_cache):5d} AO samples ({dt:.2f}s)"
        )
        return encoded, len(self.parts), tot_v, tot_t


# ==============================================================================
# SHARED ARCHITECTURAL HELPERS FOR FLOATING ISLANDS
# ==============================================================================
def build_floating_rock_base(sb, cx, cz, radius, deck_y, depth, top_paint, cliff_paint, deep_paint, seed, pier=None):
    """Sculpted multi-tiered floating island landmass + stalactite keel + flat ship landing pad."""
    rng = random.Random(seed)
    # 1. Upper stone platform slab
    sb.prism_frustum(
        (cx, deck_y - 0.55, cz), radius * 0.96, radius, 1.10,
        top_paint, "stone", sides=16, bevel=0.14, smooth=False,
    )
    # 2. Mid cliff rock strata + 12 faceted perimeter cliff buttresses
    sb.prism_frustum(
        (cx, deck_y - 2.35, cz), radius * 0.72, radius * 0.93, 2.65,
        cliff_paint, "stone", sides=14, bevel=0.18, rotation=(0, 0.12, 0),
    )
    sb.prism_frustum(
        (cx, deck_y - 5.2, cz), radius * 0.36, radius * 0.70, 3.4,
        deep_paint, "stone", sides=12, bevel=0.22, rotation=(0, 0.27, 0),
    )
    sb.prism_frustum(
        (cx, deck_y - 8.4, cz), 0.35, radius * 0.35, 3.4,
        deep_paint, "stone", sides=9, bevel=0.12,
    )
    for i in range(14):
        a = TAU * i / 14 + rng.uniform(-0.08, 0.08)
        rr = radius * rng.uniform(0.76, 0.95)
        h = rng.uniform(2.8, 5.4)
        bx = cx + math.cos(a) * rr
        bz = cz + math.sin(a) * rr
        sb.prism_frustum(
            (bx, deck_y - 0.9 - h * 0.5, bz),
            rng.uniform(0.35, 0.75), rng.uniform(1.4, 2.3), h,
            cliff_paint if i % 2 == 0 else deep_paint, "stone",
            sides=7, bevel=0.10, rotation=(rng.uniform(-0.08, 0.08), a, rng.uniform(-0.08, 0.08)),
            shade=rng.uniform(0.88, 1.06),
        )
    # 3. Detached floating reef islets orbiting below rim
    for i in range(8):
        a = TAU * (i + 0.35) / 8 + rng.uniform(-0.14, 0.14)
        dist = radius + rng.uniform(2.0, 4.2)
        rx = cx + math.cos(a) * dist
        rz = cz + math.sin(a) * dist
        ry = deck_y - rng.uniform(0.9, 3.4)
        rw = rng.uniform(1.0, 1.75)
        sb.prism_frustum(
            (rx, ry, rz), rw * 0.3, rw, rng.uniform(1.6, 2.8),
            cliff_paint, "stone", sides=6, bevel=0.08,
            rotation=(rng.uniform(-0.15, 0.15), a, rng.uniform(-0.15, 0.15)),
        )

    # 4. Dedicated obstacle-free flat ship landing apron aligned strictly to shipPose
    if pier is not None:
        px, py, pz, pr = pier
        sb.prism_frustum((px, py - 0.45, pz), pr + 0.45, pr, 0.90, top_paint, "stone", sides=12, bevel=0.08)
        # Flush inlaid brass landing compass ring (top <= py + 0.015 so zero hull intersection!)
        for k in range(16):
            ka = TAU * k / 16
            kx = px + math.cos(ka) * (pr - 0.45)
            kz = pz + math.sin(ka) * (pr - 0.45)
            sb.simple_box(
                (kx, py - 0.01, kz), (0.38, 0.05, 1.15),
                "brass" if k % 2 == 0 else "marble_warm",
                "metal" if k % 2 == 0 else "stone",
                rotation=(0.0, -ka + math.pi * 0.5, 0.0),
            )
        # Two outer mooring bollards placed safely at outer south edge of landing pad
        for side in (-1, 1):
            mx = px + side * (pr - 0.55)
            mz = pz + 2.15
            sb.prism_frustum((mx, py + 0.36, mz), 0.24, 0.20, 0.72, "iron_dark", "metal", sides=8, bevel=0.03)
            sb.prism_frustum((mx, py + 0.74, mz), 0.28, 0.26, 0.14, "brass_bright", "metal", sides=8, bevel=0.03)


def build_stone_arch_span(sb, p0, p1, apex_h, width, thick, stone_paint_a, stone_paint_b, n_voussoirs=7):
    """Build an arched stone bridge/arcade span from p0 to p1 out of individual wedge voussoirs."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    chord = v1 - v0
    span = chord.length
    if span < 0.2:
        return
    yaw = math.atan2(chord.x, chord.z)
    seg_len = (span / n_voussoirs) * 1.08
    for i in range(n_voussoirs):
        u0 = i / n_voussoirs
        u1 = (i + 1) / n_voussoirs
        um = (u0 + u1) * 0.5
        pos = v0.lerp(v1, um)
        pos.y += math.sin(math.pi * um) * apex_h
        slope = (math.pi * apex_h / span) * math.cos(math.pi * um)
        pitch = -math.atan(slope)
        is_key = (i == n_voussoirs // 2)
        pnt = "brass" if (is_key and stone_paint_b == "brass") else (stone_paint_a if i % 2 == 0 else stone_paint_b)
        bch = "metal" if pnt == "brass" else "stone"
        mat = sb.xform(pos, (0.0, yaw, 0.0)) @ sb.xform((0.0, 0.0, 0.0), (pitch, 0.0, 0.0))
        sb.chamfer_box(
            (0, 0, 0),
            (width * (1.14 if is_key else 1.0), thick * (1.22 if is_key else 1.0), seg_len),
            pnt, bch, shade=1.04 if is_key else 0.98, matrix=mat,
        )


# ==============================================================================
# 1. ISLAND-6: PRISM ROUTER SANCTUARY (MoE 8-Shrine Plaza & Distillation Dock)
# ==============================================================================
def island_payload(builder, static_batches, static_count, static_triangles, anim_assets, mounts):
    def stats(batches, count, triangles):
        measured = DETAIL["mesh_stats"](range(count), batches)
        assert measured["triangles"] == triangles
        return measured

    total_parts = static_count + sum(asset[2] for asset in anim_assets.values())
    total_triangles = static_triangles + sum(asset[3] for asset in anim_assets.values())
    assert 1400 <= static_count <= total_parts <= 2000, (builder.label, static_count, total_parts)
    assert 24000 <= total_triangles <= 48000, (builder.label, total_triangles)
    print(f"[{builder.label}] Total: {total_parts} parts, {total_triangles} triangles")
    return {
        "staticBatches": static_batches,
        "animParts": {
            name: {"pivot": pivot, "batches": batches}
            for name, (pivot, batches, _parts, _triangles) in anim_assets.items()
        },
        "mounts": mounts,
        "stats": {
            "static": stats(static_batches, static_count, static_triangles),
            "animated": {
                name: stats(batches, parts, triangles)
                for name, (_pivot, batches, parts, triangles) in anim_assets.items()
            },
            "props": builder.detail_stats,
        },
    }


def build_island_6():
    rng = random.Random(60606)
    sb = SceneBuilder("island-6", ray_limit=1.6, sky_limit=4.8, cache_grid=26.0)
    cx, cz, deck_y = -1.2, -1.6, 0.28
    # Ship landing apron strictly flat on foreground-left at [-5.8, 0.28, 9.6]
    build_floating_rock_base(
        sb, cx, cz, radius=21.2, deck_y=deck_y, depth=11.8,
        top_paint="marble_warm", cliff_paint="granite_cool", deep_paint="cliff_deep",
        seed=606, pier=(-5.8, 0.28, 9.6, 5.1),
    )

    # 1. Stepped octagonal sanctuary plaza & sunken mirror basin rim (56 coping stones + 24 posts)
    for tier, (rad, ty, pnt) in enumerate((
        (17.8, 0.34, "limestone"),
        (15.6, 0.56, "marble_warm"),
    )):
        for i in range(16):
            a0 = TAU * i / 16
            a1 = TAU * (i + 1) / 16
            am = (a0 + a1) * 0.5
            mx = cx + math.cos(am) * rad
            mz = cz + math.sin(am) * rad
            # Keep ship landing sector [-5.8, 9.6] completely flush at y=0.28!
            if math.hypot(mx - (-5.8), mz - 9.6) < 7.8:
                continue
            chord_w = 2.0 * rad * math.sin(math.pi / 16) * 0.98
            sb.chamfer_box(
                (mx, ty, mz), (1.35, 0.26, chord_w),
                pnt, "stone", bevel=0.04, rotation=(0.0, -am + math.pi * 0.5, 0.0),
                shade=rng.uniform(0.94, 1.05),
            )
            if tier == 0 and i % 1 == 0:
                px = cx + math.cos(a0) * (rad + 0.55)
                pz = cz + math.sin(a0) * (rad + 0.55)
                if math.hypot(px - (-5.8), pz - 9.6) >= 7.8:
                    sb.prism_frustum((px, 0.85, pz), 0.24, 0.20, 0.88, "marble_white", "stone", sides=6, bevel=0.03)
                    sb.crystal_shard((px, 1.32, pz), 0.14, 0.34, "crys_ice", "crystal", sides=6)

    # Central octagonal mirror-ice basin curbing (leaves y=0.34 interior open for animated water)
    for i in range(16):
        am = TAU * (i + 0.5) / 16
        mx = cx + math.cos(am) * 10.8
        mz = cz + math.sin(am) * 10.8
        if math.hypot(mx - (-5.8), mz - 9.6) < 7.2:
            continue
        sb.chamfer_box(
            (mx, 0.44, mz), (0.85, 0.32, 4.25),
            "marble_white", "stone", bevel=0.04, rotation=(0.0, -am + math.pi * 0.5, 0.0),
        )

    # 2. Eight Carved Flying-Eave Crystal Shrine Pavilions around the octagonal plaza
    expert_crystals = [
        "crys_coral", "crys_amber", "crys_lime", "crys_mint",
        "crys_sky", "crys_indigo", "crys_violet", "crys_rose",
    ]
    shrine_mounts = []
    for idx in range(8):
        a = math.pi * 0.82 + (idx / 7.0) * math.pi * 1.36
        r = 13.6
        sx = cx + math.cos(a) * r
        sz = cz + math.sin(a) * r
        yaw = -a - math.pi * 0.5
        shrine_mounts.append([round(sx, 3), 0.68, round(sz, 3), round(a, 4)])
        s_mat = sb.xform((sx, 0.66, sz), (0.0, yaw, 0.0))

        # Two-tier octagonal stone plinth + front steps
        sb.prism_frustum((0, 0.24, 0), 2.15, 2.02, 0.48, "marble_warm", "stone", sides=8, bevel=0.05, matrix=s_mat @ sb.xform((0, 0.24, 0)))
        sb.prism_frustum((0, 0.62, 0), 1.82, 1.74, 0.32, "marble_white", "stone", sides=8, bevel=0.04, matrix=s_mat @ sb.xform((0, 0.62, 0)))
        for st in range(3):
            sb.simple_box(
                (0, 0, 0), (1.18, 0.16, 0.34), "marble_white", "stone",
                matrix=s_mat @ sb.xform((0.0, 0.14 + st * 0.20, 1.82 + (2 - st) * 0.26)),
            )

        # 4 carved corner pavilion columns + timber bracket capitals + lintel beams
        col_offs = [(-1.06, -1.06), (1.06, -1.06), (1.06, 1.06), (-1.06, 1.06)]
        for ox, oz in col_offs:
            sb.simple_box((0, 0, 0), (0.38, 0.24, 0.38), "granite_light", "stone", matrix=s_mat @ sb.xform((ox, 0.90, oz)))
            sb.prism_frustum((0, 0, 0), 0.16, 0.14, 2.76, "marble_white", "stone", sides=6, bevel=0.02, matrix=s_mat @ sb.xform((ox, 2.38, oz)))
            sb.simple_box((0, 0, 0), (0.44, 0.24, 0.44), "walnut", "timber", matrix=s_mat @ sb.xform((ox, 3.84, oz)))
            sb.simple_box((0, 0, 0), (0.56, 0.14, 0.22), "oak", "timber", matrix=s_mat @ sb.xform((ox, 3.98, oz)))

        # 4 walnut tie beams + 4 decorative eave lanterns/banners
        for beam_rot in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
            b_mat = s_mat @ sb.xform((0.0, 3.78, 0.0), (0.0, beam_rot, 0.0))
            sb.simple_box((0, 0, 0), (2.36, 0.22, 0.18), "walnut", "timber", matrix=b_mat @ sb.xform((0.0, 0.0, 1.06)))
            sb.simple_box((0, 0, 0), (1.88, 0.14, 0.12), "brass", "metal", matrix=b_mat @ sb.xform((0.0, -0.18, 1.06)))
        # Hanging silk valance banner facing plaza center
        sb.simple_box((0, 0, 0), (1.36, 0.52, 0.06), "cloth_royal" if idx % 2 == 0 else "cloth_crimson", "cloth", matrix=s_mat @ sb.xform((0.0, 3.36, 1.08)))

        # Flying-eave pavilion roof: timber collar + 16 overlapping glazed roof shingles + 4 upturned ridge horns + finial
        sb.prism_frustum((0, 0, 0), 2.18, 1.45, 0.58, "walnut_dark", "timber", sides=8, bevel=0.03, matrix=s_mat @ sb.xform((0.0, 4.22, 0.0)))
        tile_paint = "roof_teal" if idx % 2 == 0 else "roof_azure"
        for ring_i, (r_sh, y_sh, n_sh, pitch_sh, w_sh, l_sh) in enumerate((
            (1.92, 4.28, 10, 0.52, 1.12, 1.05),
            (1.16, 4.78, 6, 0.68, 1.08, 1.02),
        )):
            for ti in range(n_sh):
                ta = TAU * (ti + 0.5 * ring_i) / n_sh
                t_mat = (
                    s_mat
                    @ sb.xform((math.cos(ta) * r_sh, y_sh, math.sin(ta) * r_sh), (0.0, -ta + math.pi * 0.5, 0.0))
                    @ sb.xform((0.0, 0.0, 0.0), (pitch_sh, 0.0, 0.0))
                )
                sb.roof_shingle(t_mat, w_sh, l_sh, 0.09, tile_paint if ti % 3 else "roof_patina", shade=rng.uniform(0.92, 1.08))
        # Upturned corner flying-eave brass finials & central spire
        for ox, oz in col_offs:
            c_ang = math.atan2(oz, ox)
            sb.prism_frustum(
                (0, 0, 0), 0.11, 0.03, 0.62, "brass_bright", "metal", sides=6,
                matrix=s_mat @ sb.xform((ox * 1.45, 4.35, oz * 1.45), (0.0, -c_ang + math.pi * 0.5, -0.55)),
            )
        sb.prism_frustum((0, 0, 0), 0.36, 0.05, 1.15, "brass_bright", "metal", sides=8, matrix=s_mat @ sb.xform((0.0, 5.52, 0.0)))

        # Built-in multi-faceted glowing prism crystal cluster inside each shrine!
        c_paint = expert_crystals[idx]
        sb.prism_frustum((0, 0, 0), 0.78, 0.66, 0.34, "brass", "metal", sides=8, bevel=0.04, matrix=s_mat @ sb.xform((0.0, 0.94, 0.0)))
        sb.prism_frustum((0, 0, 0), 0.52, 0.52, 0.10, "ember_core", "ember", sides=8, matrix=s_mat @ sb.xform((0.0, 1.12, 0.0)))
        cluster_specs = [
            ((0.0, 1.12, 0.0), 0.38, 2.05, (0.0, 0.2, 0.0)),
            ((-0.34, 1.08, 0.18), 0.23, 1.32, (0.18, 0.7, 0.24)),
            ((0.35, 1.08, -0.14), 0.22, 1.26, (-0.16, 1.9, -0.22)),
            ((0.12, 1.08, 0.34), 0.20, 1.10, (0.25, 3.4, -0.10)),
            ((-0.18, 1.08, -0.32), 0.19, 1.05, (-0.24, 4.8, 0.16)),
        ]
        for c_off, c_rad, c_h, c_rot in cluster_specs:
            sb.crystal_shard((0, 0, 0), c_rad, c_h, c_paint, "crystal", sides=6, matrix=s_mat @ sb.xform(c_off, c_rot))

    # 3. Seven Arched Stone Cloister Bridges linking adjacent shrines around the plaza
    for idx in range(7):
        s0 = shrine_mounts[idx]
        s1 = shrine_mounts[idx + 1]
        p0 = Vector((s0[0], 2.55, s0[2]))
        p1 = Vector((s1[0], 2.55, s1[2]))
        dir_v = (p1 - p0).normalized()
        build_stone_arch_span(sb, p0 + dir_v * 1.65, p1 - dir_v * 1.65, 0.85, 0.74, 0.34, "marble_warm", "limestone", n_voussoirs=7)
        mid = (p0 + p1) * 0.5 + Vector((0.0, 1.18, 0.0))
        sb.prism_frustum(mid, 0.20, 0.16, 0.52, "brass", "metal", sides=6, bevel=0.02)
        sb.prism_frustum(mid + Vector((0.0, 0.34, 0.0)), 0.15, 0.12, 0.24, "ember_amber", "ember", sides=6)

    # 4. Brass Distillation Alembic Observatory Dome (center-north [-1.2, 0.38, -4.4])
    ax, ay, az = -1.2, 0.38, -4.4
    sb.prism_frustum((ax, ay + 0.42, az), 3.65, 3.35, 0.84, "marble_white", "stone", sides=8, bevel=0.06)
    sb.prism_frustum((ax, ay + 1.12, az), 2.85, 2.68, 0.56, "marble_warm", "stone", sides=8, bevel=0.05)
    # 8 arched brass observatory ribs converging to crown ring
    for i in range(8):
        ra = TAU * i / 8 + math.pi / 8
        rib_pts = [
            (ax + math.cos(ra) * (2.55 - 1.75 * (k / 5) ** 1.6), ay + 1.38 + 3.45 * math.sin((k / 5) * math.pi * 0.48), az + math.sin(ra) * (2.55 - 1.75 * (k / 5) ** 1.6))
            for k in range(6)
        ]
        sb.pipe_sweep(rib_pts, 0.095, "brass", "metal", sides=7)
        # Riveted foot shoe
        sb.chamfer_box((ax + math.cos(ra) * 2.55, ay + 1.48, az + math.sin(ra) * 2.55), (0.34, 0.28, 0.34), "iron", "metal", bevel=0.03, rotation=(0, -ra, 0))
    sb.torus_ring((ax, ay + 4.82, az), 0.86, 0.11, "brass_bright", "metal", seg_major=20, seg_minor=8)
    sb.torus_ring((ax, ay + 3.05, az), 2.15, 0.075, "copper_warm", "metal", seg_major=24, seg_minor=7)

    # Giant turned-brass Alembic Retort Vessel inside the dome + glowing sight glasses + swan-neck condenser coil
    retort_mat = sb.xform((ax, ay + 1.40, az))
    sb.lathe_part([
        (0.0, 1.05, 1.05, 0.7),
        (0.35, 1.58, 1.58, 0.85),
        (1.05, 1.72, 1.72, 0.95),
        (1.75, 1.38, 1.38, 0.85),
        (2.35, 0.72, 0.72, 0.95),
        (3.05, 0.44, 0.44, 0.9),
        (3.45, 0.56, 0.56, 1.0),
    ], "copper_warm", "metal", matrix=retort_mat, steps=22, smooth=True)
    # Brass belly band + 12 hex rivets + 4 crystal portholes + warm furnace grate
    sb.torus_ring((ax, ay + 2.45, az), 1.74, 0.08, "brass_bright", "metal", seg_major=24, seg_minor=7)
    for rv in range(12):
        ra = TAU * rv / 12
        nrm = (math.cos(ra), 0.0, math.sin(ra))
        sb.hex_rivet((ax + math.cos(ra) * 1.79, ay + 2.45, az + math.sin(ra) * 1.79), nrm, 0.055, 0.05, "brass_bright", "metal")
    for w_i in range(4):
        wa = TAU * w_i / 4 + 0.4
        wx = ax + math.cos(wa) * 1.62
        wz = az + math.sin(wa) * 1.62
        sb.prism_frustum((wx, ay + 2.15, wz), 0.32, 0.32, 0.14, "crys_mint" if w_i % 2 else "ember_core", "crystal" if w_i % 2 else "ember", sides=8, rotation=(math.pi * 0.5, -wa + math.pi * 0.5, 0.0))

    # Swan-neck distillation copper pipeline sweeping from dome crown over to the east apprentice boat cradle!
    swan_pts = [
        (ax, ay + 4.82, az),
        (ax + 0.85, ay + 5.75, az + 0.65),
        (ax + 2.45, ay + 5.25, az + 1.95),
        (3.6, 3.95, -0.4),
        (5.2, 2.75, 0.9),
        (6.15, 2.02, 1.45),
    ]
    sb.pipe_sweep(swan_pts, 0.16, "copper", "metal", sides=10)
    for j in range(1, len(swan_pts) - 1):
        sb.torus_ring(swan_pts[j], 0.23, 0.055, "brass_bright", "metal", seg_major=14, seg_minor=6, rotation=(0.4, 0.0, -0.6))

    # 5. East Timber Drydock Cradle at [6.6, 0.28, 1.8] (unobstructed right-foreground lagoon showcase!)
    dx, dy, dz = 6.6, 0.28, 1.8
    dock_yaw = -0.36
    d_mat = sb.xform((dx, dy, dz), (0.0, dock_yaw, 0.0))
    # 6 heavy oak pilings + 12 plank deck slats + 2 V-shaped keel cradle ribs + striped awning + bollards
    for px_o in (-1.75, 0.0, 1.75):
        for pz_o in (-2.05, 2.05):
            sb.prism_frustum((0, 0, 0), 0.20, 0.18, 1.55, "walnut_dark", "timber", sides=8, matrix=d_mat @ sb.xform((px_o, 0.52, pz_o)))
    for pl in range(11):
        z_off = -2.2 + pl * 0.44
        sb.simple_box((0, 0, 0), (3.85, 0.12, 0.38), "oak" if pl % 2 == 0 else "cedar_warm", "timber", matrix=d_mat @ sb.xform((0.0, 0.64, z_off)))
    for cz_o in (-1.15, 1.15):
        sb.chamfer_box((0, 0, 0), (2.75, 0.26, 0.28), "walnut", "timber", bevel=0.03, matrix=d_mat @ sb.xform((0.0, 0.84, cz_o)))
        for side in (-1, 1):
            sb.chamfer_box(
                (0, 0, 0), (0.24, 1.05, 0.24), "walnut", "timber", bevel=0.02,
                matrix=d_mat @ sb.xform((side * 1.02, 1.24, cz_o), (0.0, 0.0, -side * 0.46)),
            )
    # Dockside canopy & warm beacon lantern
    for pz_o in (-1.6, 0.2):
        sb.prism_frustum((0, 0, 0), 0.08, 0.07, 2.45, "walnut_dark", "timber", sides=6, matrix=d_mat @ sb.xform((1.82, 1.85, pz_o)))
    for st in range(4):
        sb.simple_box(
            (0, 0, 0), (1.45, 0.07, 0.54),
            "cloth_crimson" if st % 2 == 0 else "cloth_cream", "cloth",
            matrix=d_mat @ sb.xform((1.32, 3.05, -1.52 + st * 0.55), (0.0, 0.0, 0.22)),
        )
    sb.prism_frustum((0, 0, 0), 0.20, 0.16, 0.42, "ember_core", "ember", sides=6, matrix=d_mat @ sb.xform((-1.75, 1.52, 2.05)))

    # 6. Pine & alpine flower clusters + radial brass routing inlays across plaza floor
    for ri in range(8):
        s_pt = shrine_mounts[ri]
        v_a = Vector((ax, 0.31, az))
        v_b = Vector((s_pt[0], 0.31, s_pt[2]))
        for seg_k in range(5):
            pt = v_a.lerp(v_b, 0.28 + seg_k * 0.13)
            if math.hypot(pt.x - (-5.8), pt.z - 9.6) < 5.2:
                continue
            yaw_r = math.atan2(v_b.x - v_a.x, v_b.z - v_a.z)
            sb.simple_box(pt, (0.20, 0.05, 0.88), "brass" if seg_k % 2 == 0 else "marble_white", "metal" if seg_k % 2 == 0 else "stone", rotation=(0, yaw_r, 0))
    for k in range(36):
        ka = TAU * k / 36
        kx = cx + math.cos(ka) * 9.55
        kz = cz + math.sin(ka) * 9.55
        if math.hypot(kx - (-5.8), kz - 9.6) >= 5.95:
            sb.simple_box((kx, 0.34, kz), (0.34, 0.18, 0.82), "marble_warm" if k % 2 else "granite_cool", "stone", rotation=(0, -ka + math.pi * 0.5, 0))
    for ring_r, n_slabs in ((12.6, 28), (14.4, 32)):
        for i in range(n_slabs):
            ka = TAU * (i + 0.5) / n_slabs
            sx = cx + math.cos(ka) * ring_r
            sz = cz + math.sin(ka) * ring_r
            if sz < 2.5 or math.hypot(sx - (-5.8), sz - 9.6) < 6.4:
                continue
            sb.simple_box((sx, 0.27, sz), (1.15, 0.06, 1.48), "marble_white" if i % 2 == 0 else "marble_warm", "stone", rotation=(0, -ka + math.pi * 0.5, 0))
    for fx, fy, fz, fs in [
        (-14.6, 0.65, 5.4, 1.25),
        (-15.2, 0.65, -2.8, 1.15),
        (11.6, 0.65, 4.8, 1.20),
        (13.8, 0.65, -3.6, 1.30),
        (-6.8, 0.65, -15.4, 1.25),
        (6.4, 0.65, -15.2, 1.15),
    ]:
        sb.foliage_cluster((fx, fy, fz), fs, "pine_deep", "meadow_green", rng)

    pad = (-5.8, .28, 9.6, 4.45)
    DETAIL["apron_details"](sb, sb.parts, 6, pad, (cx, cz, .20, 21.08, 16, "marble_warm", "granite_cool"), {
        "lanternPath": (5.9, .28, 9.5),
        "planterSanctuary": (8.1, .28, 10.5),
        "treeCourt": (8.6, .28, 12.2),
        "cart": (3.55, .28, 10.1),
        "pipes": (8.85, .28, 8.2),
        "mooring": (-.20, .28, 12.2),
    })
    static_batches, s_parts, _s_vertices, s_tris = sb.bake_and_pack(pad_guard=pad)
    animated = sb.pack_artisan((6.88, .28, 8.5), 6, pad)

    # 7. Independent Animated Part: Apprentice Mini Steamboat (`animParts.apprenticeBoat`)
    boat_pivot = [6.6, 4.39, 1.8]
    bsb = SceneBuilder("apprenticeBoat", ray_limit=0.9, sky_limit=2.5, cache_grid=48.0)
    # Build in local space centered at (0, 0, 0), bow pointing +Z
    # Clinker walnut hull + keel + 8 ribs + brass ram bow
    bsb.chamfer_box((0.0, -0.34, 0.0), (0.22, 0.20, 3.25), "walnut_dark", "timber", bevel=0.03)
    hull_prof = [
        (-1.55, 0.14, 0.12, 0.9),
        (-1.10, 0.68, 0.46, 0.7),
        (-0.35, 0.96, 0.56, 0.6),
        (0.45, 0.92, 0.54, 0.6),
        (1.15, 0.58, 0.42, 0.75),
        (1.68, 0.12, 0.16, 0.95),
    ]
    # Rotate lathe profile so local Y sweeps along +Z bow axis
    hull_mat = bsb.xform((0.0, 0.08, 0.0), (math.pi * 0.5, 0.0, 0.0))
    bsb.lathe_part(hull_prof, "cedar_warm", "timber", matrix=hull_mat, steps=14, smooth=False)
    # Deck planks & gunwale rails
    for side in (-1, 1):
        bsb.pipe_sweep([
            (side * 0.16, 0.34, -1.48),
            (side * 0.86, 0.30, -0.45),
            (side * 0.84, 0.32, 0.52),
            (side * 0.14, 0.44, 1.62),
        ], 0.065, "walnut", "timber", sides=6)
    for dk in range(7):
        bsb.simple_box((0.0, 0.24, -1.05 + dk * 0.35), (1.35 * (1.0 - abs(dk - 3) * 0.14), 0.08, 0.28), "oak", "timber")
    # Mini brass distillation boiler + copper funnel chimney + glowing furnace door + crystal bow lamp
    bsb.lathe_part([
        (-0.48, 0.42, 0.42, 0.8),
        (-0.35, 0.48, 0.48, 0.95),
        (0.35, 0.48, 0.48, 0.95),
        (0.52, 0.36, 0.36, 0.85),
    ], "brass", "metal", matrix=bsb.xform((0.0, 0.56, -0.15), (math.pi * 0.5, 0.0, 0.0)), steps=16)
    bsb.torus_ring((0.0, 0.56, -0.15), 0.50, 0.04, "brass_bright", "metal", seg_major=16, seg_minor=6, rotation=(math.pi * 0.5, 0.0, 0.0))
    bsb.prism_frustum((0.0, 1.28, -0.05), 0.15, 0.22, 0.86, "copper_warm", "metal", sides=10, bevel=0.02)
    bsb.prism_frustum((0.0, 0.56, 0.38), 0.22, 0.22, 0.08, "ember_core", "ember", sides=8, rotation=(math.pi * 0.5, 0.0, 0.0))
    bsb.crystal_shard((0.0, 0.48, 1.65), 0.18, 0.44, "crys_mint", "crystal", sides=6, rotation=(math.pi * 0.42, 0.0, 0.0))
    # Rear brass rudder, 4-blade propeller & jaunty mast + striped apprentice triangular sail
    bsb.simple_box((0.0, 0.02, -1.68), (0.06, 0.48, 0.34), "brass", "metal")
    for bl in range(4):
        bsb.simple_box((0.0, -0.08, -1.86), (0.58, 0.11, 0.04), "brass_bright", "metal", rotation=(0.0, 0.0, bl * math.pi * 0.25))
    for rv in range(10):
        ra = TAU * rv / 10
        bsb.hex_rivet((math.cos(ra) * 0.49, 0.56 + math.sin(ra) * 0.49, 0.15), (math.cos(ra), math.sin(ra), 0), 0.032, 0.03, "gold_gleam", "metal")
    bsb.prism_frustum((0.0, 1.32, 0.62), 0.06, 0.045, 1.95, "walnut", "timber", sides=6)
    for sl in range(4):
        bsb.simple_box(
            (0.06, 1.15 + sl * 0.28, 0.35 + sl * 0.06),
            (0.04, 0.25, 0.92 - sl * 0.16),
            "cloth_cream" if sl % 2 == 0 else "cloth_gold", "cloth",
            rotation=(0.0, 0.18, 0.0),
        )

    for side in (-1, 1):
        for i in range(12):
            z = -1.17 + i * .214
            x = side * (.64 - .32 * (z / 1.5) ** 2)
            for y in (.08, .23):
                bsb.hex_rivet((x, y, z), (side, .1, 0), .033, .028, "brass_bright", "metal", sides=5)
            bsb.simple_box((0, .31, z), (abs(x) * 1.79, .038, .198), "oak", "timber", shade=.95 + .04 * math.sin(i))
        port = bsb.xform((side * .41, .74, -.33), (0, side * math.pi / 2, 0))
        for z in (-.22, 0, .22):
            at = port @ Vector((z, 0, 0))
            DETAIL["metal_loop"](bsb, at, .075, .075, .012, rotation=(0, side * math.pi / 2, 0))
            bsb.crystal_shard(at, .05, .135, "crys_amber", "crystal", sides=6)
        bsb.pipe_sweep([(side * .34, .36, -.72), (side * .51, .56, -.67), (side * .49, .72, -.42),
                        (side * .35, .71, -.31)], .041, "copper", "metal", sides=7)
    boat_batches, b_parts, _b_verts, b_tris = bsb.bake_and_pack()
    animated["apprenticeBoat"] = (boat_pivot, boat_batches, b_parts, b_tris)
    return island_payload(sb, static_batches, s_parts, s_tris, animated, {
        "shipPose": [-5.8, .28, 9.6, .06],
        "shrines": shrine_mounts,
        "observatory": [ax, ay + 4.82, az],
        "apprenticeDock": [6.6, 2.65, 1.8],
    })


# ==============================================================================
# 2. CLINIC: ECLIPSE STORM AMPHITHEATER (5-Titan Arena & Ruined Fluted Columns)
# ==============================================================================
def build_clinic():
    rng = random.Random(70707)
    sb = SceneBuilder("clinic", ray_limit=1.6, sky_limit=5.0, cache_grid=26.0)
    cx, cz, deck_y = -0.6, -1.2, 0.14
    # Flat landing pad strictly aligned to foreground-left shipPose [-5.4, 0.28, 9.4]
    build_floating_rock_base(
        sb, cx, cz, radius=21.0, deck_y=deck_y, depth=12.4,
        top_paint="obsidian", cliff_paint="obsidian_violet", deep_paint="basalt_dark",
        seed=707, pier=(-5.4, 0.28, 9.4, 5.1),
    )

    # 1. Central Sunken Rune Altar Disc (radius 9.6m, brass star-track inlays & glowing rune slots)
    sb.prism_frustum((cx, 0.14, cz), 9.6, 9.4, 0.24, "basalt", "stone", sides=20, bevel=0.05)
    # Concentric wedge paving slabs across inner & foreground-right court
    for r_in, r_out, n_seg, p_even, p_odd in (
        (2.2, 4.4, 28, "granite_cool", "obsidian"),
        (4.5, 6.7, 40, "obsidian_violet", "slate_stone"),
        (6.8, 9.0, 52, "granite_cool", "obsidian_violet"),
        (10.0, 12.6, 44, "slate_stone", "granite_cool"),
        (12.8, 15.6, 48, "obsidian_violet", "slate_stone"),
    ):
        rm = (r_in + r_out) * 0.5
        dr = (r_out - r_in) * 0.93
        for i in range(n_seg):
            am = TAU * (i + 0.5) / n_seg
            if rm > 9.6 and not (0.04 * math.pi <= am <= 0.68 * math.pi):
                continue
            px = cx + math.cos(am) * rm
            pz = cz + math.sin(am) * rm
            if math.hypot(px - (-5.4), pz - 9.4) < 5.95:
                continue
            cw = 2.0 * rm * math.sin(math.pi / n_seg) * 0.92
            tilt = rng.uniform(-0.02, 0.02)
            sb.simple_box(
                (px, (0.20 if rm > 9.6 else 0.26) + rng.uniform(-0.015, 0.015), pz),
                (dr, 0.11, cw),
                p_even if i % 2 == 0 else p_odd, "stone",
                rotation=(tilt, -am + math.pi * 0.5, -tilt),
                shade=rng.uniform(0.90, 1.08), edge_wear=0.78,
            )

    # Concentric inlaid brass astrolabe rings + 36 brass star studs + 12 radial rune conduits on central altar
    for br_r in (2.15, 4.45, 6.75, 9.05):
        for k in range(28):
            ka = TAU * k / 28
            kx = cx + math.cos(ka) * br_r
            kz = cz + math.sin(ka) * br_r
            if math.hypot(kx - (-5.4), kz - 9.4) < 5.95:
                continue
            sb.simple_box(
                (kx, 0.28, kz), (0.16, 0.07, 2.0 * br_r * math.sin(math.pi / 28) * 0.96),
                "bronze" if k % 3 else "brass", "metal",
                rotation=(0.0, -ka + math.pi * 0.5, 0.0),
            )
            if br_r in (4.45, 9.05) and k % 2 == 0:
                sb.hex_rivet((kx, 0.32, kz), (0, 1, 0), 0.075, 0.06, "brass_bright", "metal")
    for k in range(12):
        ka = TAU * k / 12
        kx = cx + math.cos(ka) * 3.75
        kz = cz + math.sin(ka) * 3.75
        sb.simple_box(
            (kx, 0.285, kz), (2.55, 0.065, 0.16),
            "rune_violet" if k % 2 == 0 else "rune_cyan", "ember",
            rotation=(0.0, -ka + math.pi * 0.5, 0.0),
        )
    # Central inlaid brass seal medallion
    sb.prism_frustum((cx, 0.27, cz), 2.1, 1.95, 0.10, "bronze_aged", "metal", sides=12, bevel=0.02)
    sb.prism_frustum((cx, 0.31, cz), 0.95, 0.88, 0.08, "rune_cyan", "crystal", sides=8, bevel=0.02)

    # Diagnostic Lectern Pedestal at [5.6, 0.30, -3.4] (aligned with clinic_altar dropTarget)
    lx, lz = 5.6, -3.4
    sb.prism_frustum((lx, 0.55, lz), 1.65, 1.42, 0.65, "granite_cool", "stone", sides=8, bevel=0.05)
    sb.fluted_drum((lx, 1.45, lz), 0.68, 0.58, 1.25, "marble_warm", "stone", flutes=10)
    sb.prism_frustum((lx, 2.22, lz), 0.95, 1.12, 0.32, "brass", "metal", sides=8, bevel=0.04)
    sb.crystal_shard((lx, 2.42, lz), 0.36, 0.92, "crys_mint", "crystal", sides=6, rotation=(0.12, 0.5, -0.08))

    # 2. Four-Tier Curved Stone Amphitheater Bleachers (wrapping a in [0.70*pi, 2.02*pi], leaving front-right Boss sector wide open!)
    for tier in range(4):
        r_tier = 10.3 + tier * 1.32
        y_tier = 0.48 + tier * 0.52
        n_blocks = 34 + tier * 6
        for bi in range(n_blocks):
            u = bi / max(1, n_blocks - 1)
            a = math.pi * 0.70 + u * math.pi * 1.32
            bx = cx + math.cos(a) * r_tier
            bz = cz + math.sin(a) * r_tier
            if math.hypot(bx - (-5.4), bz - 9.4) < 6.25:
                continue
            if (bi + tier * 5) % 15 == 7:
                continue
            arc_w = (math.pi * 1.32 * r_tier / n_blocks) * 0.92
            pnt = "marble_warm" if (bi + tier) % 3 == 0 else ("granite_cool" if bi % 2 == 0 else "slate_stone")
            sb.simple_box(
                (bx, y_tier + rng.uniform(-0.04, 0.04), bz),
                (1.18, 0.50, arc_w),
                pnt, "stone",
                rotation=(rng.uniform(-0.04, 0.04), -a + math.pi * 0.5, rng.uniform(-0.04, 0.04)),
                shade=rng.uniform(0.86, 1.06), edge_wear=0.84,
            )
    # Radial stepped stone aisles & wrought-iron perimeter fence posts
    for ai in range(6):
        aa = math.pi * (0.76 + ai * 0.24)
        for st in range(4):
            sr = 10.2 + st * 1.25
            ax_s = cx + math.cos(aa) * sr
            az_s = cz + math.sin(aa) * sr
            if math.hypot(ax_s - (-5.4), az_s - 9.4) < 6.0:
                continue
            sb.simple_box(
                (ax_s, 0.36 + st * 0.44, az_s),
                (1.15, 0.22, 1.25), "marble_white", "stone", rotation=(0.0, -aa + math.pi * 0.5, 0.0),
            )

    # 3. Five Outer r=16.5m Ruined Fluted Classical Columns + Hanging Chain Iron Braziers
    # Angles strictly in [0.83*pi .. 1.80*pi] to keep both foreground-left landing pad & front-right Boss hover sector 100% clear!
    pillar_specs = [
        (math.pi * 0.83, 16.5, 9.6, 0.07),
        (math.pi * 1.06, 16.6, 12.4, -0.06),
        (math.pi * 1.31, 16.6, 10.8, 0.08),
        (math.pi * 1.55, 16.5, 8.6, -0.07),
        (math.pi * 1.80, 16.8, 9.2, 0.06),
    ]
    pillar_mounts = []
    for p_idx, (pa, pr, ph, ptilt) in enumerate(pillar_specs):
        px = cx + math.cos(pa) * pr
        pz = cz + math.sin(pa) * pr
        p_mat = sb.xform((px, 0.24, pz), (ptilt * math.sin(pa), -pa + math.pi, ptilt * math.cos(pa)))

        # Square plinth + octagonal molded torus base
        sb.chamfer_box((0, 0, 0), (2.75, 0.72, 2.75), "granite_cool", "stone", bevel=0.06, matrix=p_mat @ sb.xform((0, 0.36, 0)))
        sb.prism_frustum((0, 0, 0), 1.36, 1.22, 0.48, "marble_warm", "stone", sides=12, bevel=0.06, matrix=p_mat @ sb.xform((0, 0.96, 0)))

        # Stacked fluted stone drums with slight seismic slip
        n_drums = max(5, int(round((ph - 1.4) / 1.45)))
        drum_h = (ph - 1.4) / n_drums
        for di in range(n_drums):
            t = di / n_drums
            r_b = 1.08 - t * 0.16
            r_t = 1.08 - (t + 1.0 / n_drums) * 0.16
            slip_x = math.sin(di * 2.1 + p_idx) * 0.06 if di > 1 else 0.0
            slip_z = math.cos(di * 1.7 + p_idx) * 0.06 if di > 1 else 0.0
            d_pnt = "marble_warm" if (di + p_idx) % 2 == 0 else "granite_light"
            sb.fluted_drum(
                (0, 0, 0), r_b, r_t, drum_h * 0.98, d_pnt, "stone", flutes=12, depth=0.065,
                shade=rng.uniform(0.88, 1.05),
                matrix=p_mat @ sb.xform((slip_x, 1.20 + (di + 0.5) * drum_h, slip_z), (0, di * 0.08, 0)),
            )
            if di in (2, n_drums - 2):
                sb.torus_ring((0, 0, 0), r_t + 0.04, 0.055, "bronze", "metal", seg_major=18, seg_minor=6, matrix=p_mat @ sb.xform((slip_x, 1.20 + (di + 1) * drum_h, slip_z)))

        # Jagged fractured summit shards
        top_y = 1.20 + n_drums * drum_h
        for sh in range(4):
            sa = TAU * sh / 4 + p_idx
            sb.prism_frustum(
                (0, 0, 0), 0.44, 0.12, rng.uniform(0.55, 1.15), "marble_warm", "stone", sides=5,
                matrix=p_mat @ sb.xform((math.cos(sa) * 0.46, top_y + 0.25, math.sin(sa) * 0.46), (0.18, sa, -0.15)),
            )
        top_world = p_mat @ Vector((0.0, top_y + 0.85, 0.0))
        pillar_mounts.append([round(top_world.x, 3), round(top_world.y, 3), round(top_world.z, 3)])

        # Wrought-iron bracket projecting inward toward arena + hanging chain + blazing iron fire brazier!
        b_arm = p_mat @ sb.xform((0.0, min(6.2, ph * 0.62), 0.0))
        sb.chamfer_box((0, 0, 0), (0.18, 0.18, 1.95), "iron_dark", "metal", bevel=0.02, matrix=b_arm @ sb.xform((0.0, 0.0, 1.55)))
        sb.pipe_sweep([b_arm @ Vector((0.0, -0.85, 0.85)), b_arm @ Vector((0.0, -0.05, 2.15))], 0.055, "iron", "metal", sides=6)
        hook_pt = b_arm @ Vector((0.0, -0.08, 2.38))
        # 5 chain links descending vertically in world space
        for cl in range(5):
            sb.torus_ring(
                (hook_pt.x, hook_pt.y - 0.16 - cl * 0.22, hook_pt.z),
                0.11, 0.032, "iron_dark", "metal", seg_major=10, seg_minor=5,
                rotation=(math.pi * 0.5, (cl % 2) * math.pi * 0.5, 0.0),
            )
        bz_c = Vector((hook_pt.x, hook_pt.y - 1.38, hook_pt.z))
        # Forged iron brazier basket + 6 claw ribs + glowing storm embers
        sb.lathe_part([
            (-0.28, 0.18, 0.18, 0.8),
            (-0.08, 0.56, 0.56, 0.9),
            (0.24, 0.76, 0.76, 1.0),
            (0.28, 0.64, 0.64, 0.8),
        ], "iron_dark", "metal", matrix=sb.xform(bz_c), steps=14)
        for cw in range(6):
            ca = TAU * cw / 6
            sb.simple_box(
                (bz_c.x + math.cos(ca) * 0.72, bz_c.y + 0.22, bz_c.z + math.sin(ca) * 0.72),
                (0.09, 0.42, 0.12), "brass", "metal", rotation=(0.0, -ca, -0.25),
            )
            sb.hex_rivet((bz_c.x + math.cos(ca) * 0.76, bz_c.y + 0.12, bz_c.z + math.sin(ca) * 0.76), (math.cos(ca), 0, math.sin(ca)), 0.045, 0.04, "brass_bright", "metal")
        sb.prism_frustum((bz_c.x, bz_c.y + 0.26, bz_c.z), 0.56, 0.22, 0.52, "ember_amber", "ember", sides=7, bevel=0.04)
        sb.crystal_shard((bz_c.x, bz_c.y + 0.34, bz_c.z), 0.26, 0.68, "ember_core", "ember", sides=5)

    # 4. Two Broken Classical Arch Lintels between back pillars (pillars 1-2 and 2-3) + weathered roof tile fragments
    for idx_a, idx_b in ((1, 2), (2, 3)):
        pa, pr, ph, _ = pillar_specs[idx_a]
        pb, pr_b, ph_b, _ = pillar_specs[idx_b]
        v_a = Vector((cx + math.cos(pa) * pr, min(ph, ph_b) - 0.8, cz + math.sin(pa) * pr))
        v_b = Vector((cx + math.cos(pb) * pr_b, min(ph, ph_b) - 0.8, cz + math.sin(pb) * pr_b))
        # Partial ruined half-arches jutting from each column
        mid_a = v_a.lerp(v_b, 0.34) + Vector((0, 1.35, 0))
        mid_b = v_b.lerp(v_a, 0.32) + Vector((0, 1.25, 0))
        build_stone_arch_span(sb, v_a, mid_a, 0.45, 1.05, 0.58, "granite_cool", "marble_warm", n_voussoirs=5)
        build_stone_arch_span(sb, v_b, mid_b, 0.42, 1.05, 0.58, "granite_cool", "marble_warm", n_voussoirs=5)
        # Weathered ancient slate roof tiles clinging to arch shoulders
        yaw_ab = math.atan2(v_b.x - v_a.x, v_b.z - v_a.z)
        for ti in range(6):
            pt = v_a.lerp(mid_a, (ti + 0.5) / 6.5) + Vector((0, 0.48, 0))
            sb.roof_shingle(sb.xform(pt, (0.0, yaw_ab, 0.35)), 0.78, 0.82, 0.09, "roof_slate", shade=rng.uniform(0.88, 1.05))

    # 5. Perimeter Iron Ward Stanchions, Swag Chains, Tattered Battle Banners, Timber Salvage Racks & Storm Moss
    stanchion_pts = []
    for wi in range(18):
        wa = math.pi * 0.66 + (wi / 17.0) * math.pi * 1.44
        wx = cx + math.cos(wa) * 18.6
        wz = cz + math.sin(wa) * 18.6
        if math.hypot(wx - (-5.4), wz - 9.4) < 6.2:
            continue
        stanchion_pts.append(Vector((wx, 1.65, wz)))
        sb.simple_box((wx, 0.36, wz), (0.68, 0.38, 0.68), "granite_cool", "stone", rotation=(0, -wa, 0))
        sb.prism_frustum((wx, 1.12, wz), 0.20, 0.14, 1.65, "iron_dark", "metal", sides=6, bevel=0.02)
        sb.crystal_shard((wx, 1.98, wz), 0.13, 0.38, "crys_violet" if wi % 2 else "crys_mint", "crystal", sides=5)
        if wi % 3 == 0:
            t_mat = sb.xform((wx * 0.94, 0.55, wz * 0.94), (0.0, -wa + math.pi * 0.5, 0.0))
            sb.simple_box((0, 0, 0), (0.22, 0.22, 1.85), "walnut_dark", "timber", matrix=t_mat @ sb.xform((0, 0.35, 0)))
            sb.simple_box((0, 0, 0), (0.16, 0.95, 0.16), "oak", "timber", matrix=t_mat @ sb.xform((0, 0.2, -0.65), (0.35, 0, 0)))
            sb.simple_box((0, 0, 0), (0.16, 0.95, 0.16), "oak", "timber", matrix=t_mat @ sb.xform((0, 0.2, 0.65), (-0.35, 0, 0)))
            sb.simple_box((wx, 1.45, wz), (0.06, 0.92, 0.52), "cloth_violet" if wi % 2 else "cloth_crimson", "cloth", rotation=(0.0, -wa, 0.12))
    for si in range(len(stanchion_pts) - 1):
        p_a, p_b = stanchion_pts[si], stanchion_pts[si + 1]
        if (p_b - p_a).length < 4.5:
            for lk in range(3):
                u = (lk + 1) / 4.0
                lp = p_a.lerp(p_b, u) - Vector((0, math.sin(math.pi * u) * 0.28, 0))
                sb.simple_box(lp, (0.09, 0.09, 0.42), "iron", "metal", rotation=(0, math.atan2(p_b.x - p_a.x, p_b.z - p_a.z), 0))

    for k in range(36):
        ka = TAU * k / 36
        kx = cx + math.cos(ka) * 9.55
        kz = cz + math.sin(ka) * 9.55
        if math.hypot(kx - (-5.4), kz - 9.4) >= 6.05:
            sb.simple_box((kx, 0.34, kz), (0.34, 0.18, 0.82), "marble_warm" if k % 2 else "granite_cool", "stone", rotation=(0, -ka + math.pi * 0.5, 0))
    for fx, fy, fz, fs in [
        (-16.2, 0.45, 2.8, 1.15),
        (-17.8, 0.45, -3.4, 1.25),
        (-9.4, 0.45, -17.6, 1.20),
        (7.8, 0.45, -17.2, 1.15),
    ]:
        sb.foliage_cluster((fx, fy, fz), fs, "storm_moss", "moss_teal", rng)

    pad = (-5.4, .28, 9.4, 4.45)
    DETAIL["apron_details"](sb, sb.parts, 7, pad, (cx, cz, .08, 20.85, 16, "granite_cool", "obsidian"), {
        "lanternPath": (11.1, .14, 6.8),
        "planterAisle": (7.9, .14, 7.6),
        "treeAisle": (12.0, .14, 9.3),
        "cart": (10.2, .14, 9.4),
        "pipes": (9.8, .14, 6.8),
        "mooring": (.45, .14, 12.4),
        "brazier": (11.9, .14, 4.8),
    })
    static_batches, s_parts, _sv, s_tris = sb.bake_and_pack(pad_guard=pad)
    return island_payload(sb, static_batches, s_parts, s_tris, {}, {
        "shipPose": [-5.4, .28, 9.4, .08],
        "altar": [5.6, 2.8, -3.4],
        "pillars": pillar_mounts,
    })


# ==============================================================================
# 3. FORGE: DAWN CELESTIAL FORGE SANCTUARY (12-Column Arcade, Master Furnace & Rings)
# ==============================================================================
def build_forge():
    rng = random.Random(80808)
    sb = SceneBuilder("forge", ray_limit=1.7, sky_limit=5.2, cache_grid=25.0)
    cx, cz = 0.0, -0.8
    # Multi-tier white marble & meadow island base; landing terrace strictly flat on foreground-left [-5.4, 0.76, 8.6]!
    build_floating_rock_base(
        sb, cx, cz, radius=22.0, deck_y=0.36, depth=12.0,
        top_paint="meadow_green", cliff_paint="cliff_ochre", deep_paint="cliff_deep",
        seed=808, pier=(-5.4, 0.76, 8.6, 5.2),
    )

    # 1. Grand White Marble Circular Sanctuary Terrace (top strictly at y = 0.76 across central & south court!)
    sb.prism_frustum((cx, 0.44, cz), 17.6, 17.0, 0.28, "marble_warm", "stone", sides=28, bevel=0.06)
    sb.prism_frustum((cx, 0.62, cz), 15.6, 15.2, 0.28, "marble_white", "stone", sides=28, bevel=0.05)

    # Radiating beveled white & golden marble court slabs (flush at y=0.76 so zero clipping with ship at [-5.4, 0.76, 8.6])
    for r_in, r_out, n_slabs in ((3.6, 8.2, 28), (8.35, 14.6, 38)):
        rm = (r_in + r_out) * 0.5
        dr = (r_out - r_in) * 0.94
        for i in range(n_slabs):
            am = TAU * (i + 0.5) / n_slabs
            sx = cx + math.cos(am) * rm
            sz = cz + math.sin(am) * rm
            cw = 2.0 * rm * math.sin(math.pi / n_slabs) * 0.94
            pnt = "marble_white" if (i + int(r_in)) % 2 == 0 else "marble_warm"
            sb.simple_box(
                (sx, 0.73, sz), (dr, 0.06, cw), pnt, "stone",
                rotation=(0.0, -am + math.pi * 0.5, 0.0), shade=rng.uniform(0.96, 1.04),
            )

    # 2. Ground-Inlaid Gilded Brass Astrolabe Star-Track Chart (flush at y = 0.762)
    for ring_r in (3.5, 6.8, 10.6, 14.75):
        n_seg = 24 if ring_r < 8 else 32
        for i in range(n_seg):
            ka = TAU * i / n_seg
            sb.simple_box(
                (cx + math.cos(ka) * ring_r, 0.752, cz + math.sin(ka) * ring_r),
                (0.16, 0.032, 2.0 * ring_r * math.sin(math.pi / n_seg) * 0.98),
                "gold_gleam" if i % 2 == 0 else "brass", "metal",
                rotation=(0.0, -ka + math.pi * 0.5, 0.0),
            )
    for sp in range(12):
        sa = TAU * sp / 12
        sb.simple_box(
            (cx + math.cos(sa) * 8.6, 0.754, cz + math.sin(sa) * 8.6),
            (9.8, 0.030, 0.13), "brass_bright", "metal", rotation=(0.0, -sa + math.pi * 0.5, 0.0),
        )

    # 3. Twelve Classical Fluted White Marble Columns & Open Horseshoe Colonnade Arcade (wrapping a in [0.80*pi .. 2.20*pi])
    col_coords = []
    col_tops = []
    r_arcade = 15.2
    for ci in range(12):
        u = ci / 11.0
        ca = math.pi * 0.80 + u * math.pi * 1.40
        px = cx + math.cos(ca) * r_arcade
        pz = cz + math.sin(ca) * r_arcade
        col_coords.append((px, pz, ca))
        c_mat = sb.xform((px, 0.58, pz), (0.0, -ca + math.pi * 0.5, 0.0))

        # Molded Attic marble pedestal + 3 fluted column drums + gilded Corinthian capital
        sb.simple_box((0, 0, 0), (1.85, 0.52, 1.85), "marble_warm", "stone", edge_wear=0.82, matrix=c_mat @ sb.xform((0, 0.26, 0)))
        sb.prism_frustum((0, 0, 0), 0.94, 0.84, 0.34, "marble_white", "stone", sides=10, bevel=0.04, matrix=c_mat @ sb.xform((0, 0.68, 0)))
        for di in range(3):
            rb = 0.76 - di * 0.035
            rt = 0.76 - (di + 1) * 0.035
            sb.fluted_drum((0, 0, 0), rb, rt, 2.05, "marble_white", "stone", flutes=10, depth=0.06, matrix=c_mat @ sb.xform((0, 1.86 + di * 2.05, 0)))
        sb.prism_frustum((0, 0, 0), 0.68, 0.98, 0.56, "brass_bright", "metal", sides=8, bevel=0.05, matrix=c_mat @ sb.xform((0, 7.26, 0)))
        sb.simple_box((0, 0, 0), (1.56, 0.34, 1.56), "marble_white", "stone", edge_wear=0.82, matrix=c_mat @ sb.xform((0, 7.68, 0)))
        # Rooftop gilded star finial & crystal beacon
        sb.prism_frustum((0, 0, 0), 0.42, 0.14, 0.76, "brass", "metal", sides=8, bevel=0.03, matrix=c_mat @ sb.xform((0, 9.55, 0)))
        sb.crystal_shard((0, 0, 0), 0.22, 0.58, "crys_amber" if ci % 2 == 0 else "crys_mint", "crystal", sides=6, matrix=c_mat @ sb.xform((0, 9.92, 0)))
        col_tops.append([round(px, 3), 10.65, round(pz, 3)])

    # 11 Arched Colonnade Spans + Dentil Cornice Entablature + Double-Row Glazed Dawn Roof Shingles + Silk Banners
    for ci in range(11):
        x0, z0, a0 = col_coords[ci]
        x1, z1, a1 = col_coords[ci + 1]
        p0 = Vector((x0, 7.82, z0))
        p1 = Vector((x1, 7.82, z1))
        build_stone_arch_span(sb, p0, p1, 1.15, 1.18, 0.44, "marble_white", "brass" if ci == 5 else "marble_warm", n_voussoirs=7)
        mid = (p0 + p1) * 0.5
        span_v = p1 - p0
        span_len = span_v.length
        yaw = math.atan2(span_v.x, span_v.z)
        e_mat = sb.xform((mid.x, 9.18, mid.z), (0.0, yaw, 0.0))
        sb.simple_box((0, 0, 0), (1.42, 0.34, span_len * 1.02), "marble_white", "stone", edge_wear=0.82, matrix=e_mat)
        sb.simple_box((0, 0, 0), (1.54, 0.12, span_len * 1.02), "brass", "metal", matrix=e_mat @ sb.xform((0, 0.22, 0)))
        # Classical carved dentil blocks along the frieze
        for dt_i in range(8):
            dz = -span_len * 0.44 + dt_i * (span_len * 0.88 / 7.0)
            sb.simple_box((0, 0, 0), (1.52, 0.12, 0.18), "marble_gold" if dt_i % 2 else "brass_bright", "stone" if dt_i % 2 else "metal", matrix=e_mat @ sb.xform((0, -0.22, dz)))
        # Double-course pitched azure & gold roof tiles crowning the colonnade architrave
        for side in (-1, 1):
            for row_t, (x_off, y_off) in enumerate(((0.58, 0.38), (0.28, 0.58))):
                for ti in range(6):
                    tz = -span_len * .44 + ti * (span_len * .86 / 5) + (row_t - .5) * span_len * .065
                    t_mat = e_mat @ sb.xform((side * x_off, y_off, tz), (0.0, side * math.pi * 0.5, 0.0)) @ sb.xform((0, 0, 0), (0.48, 0, 0))
                    sb.roof_shingle(t_mat, span_len * 0.19, 0.56, 0.075, "roof_azure" if (ti + ci + row_t) % 2 == 0 else "roof_teal")
        # Ceremonial dawn silk banner hanging beneath alternate arches
        if ci % 2 == 0:
            sb.simple_box((0, 0, 0), (0.07, 1.85, 0.78), "cloth_gold" if ci % 4 == 0 else "cloth_cream", "cloth", matrix=e_mat @ sb.xform((0.0, -1.65, 0.0)))

    # 4. Central Domed Master Forge Furnace at (0.0, 0.76, -5.8) (well behind shipPose [0, 0.76, 7.4]!)
    fx, fy, fz = 0.0, 0.76, -5.8
    # Two-step octagonal marble & firebrick furnace plinth
    sb.prism_frustum((fx, fy + 0.36, fz), 3.95, 3.65, 0.72, "marble_warm", "stone", sides=8, bevel=0.06)
    sb.prism_frustum((fx, fy + 0.98, fz), 3.25, 3.05, 0.54, "firebrick", "stone", sides=8, bevel=0.05)

    # Domed white-marble & riveted brass furnace body + glowing front arched hearth mouth
    furn_mat = sb.xform((fx, fy + 1.24, fz))
    sb.lathe_part([
        (0.0, 2.75, 2.55, 0.6),
        (1.15, 2.82, 2.62, 0.8),
        (2.25, 2.48, 2.30, 0.9),
        (3.25, 1.65, 1.54, 0.95),
        (3.85, 0.92, 0.88, 1.0),
    ], "marble_white", "stone", matrix=furn_mat, steps=20, smooth=True)
    # Gilded brass meridian ribs, belly hoops & rivets wrapping the dome
    for hr_y, hr_r in ((1.95, 2.78), (3.05, 2.25), (4.05, 1.28)):
        sb.torus_ring((fx, fy + hr_y, fz), hr_r, 0.09, "brass_bright", "metal", seg_major=22, seg_minor=7)
    for ri in range(8):
        ra = TAU * ri / 8 + math.pi / 8
        rib_pts = [
            (fx + math.cos(ra) * (2.82 - 1.85 * (k / 4) ** 1.7), fy + 1.35 + k * 0.92, fz + math.sin(ra) * (2.62 - 1.72 * (k / 4) ** 1.7))
            for k in range(5)
        ]
        sb.pipe_sweep(rib_pts, 0.09, "brass", "metal", sides=6)
        for rv in range(2):
            rp = rib_pts[1 + rv]
            sb.hex_rivet(rp, (math.cos(ra), 0.25, math.sin(ra)), 0.06, 0.055, "gold_gleam", "metal")

    # Front (+Z) vaulted brass furnace mouth with blazing golden-amber hearth fire!
    build_stone_arch_span(sb, (fx - 1.25, fy + 1.45, fz + 2.45), (fx + 1.25, fy + 1.45, fz + 2.45), 1.15, 0.62, 0.36, "brass", "marble_gold", n_voussoirs=7)
    for side in (-1.25, 1.25):
        sb.chamfer_box((fx + side, fy + 1.95, fz + 2.45), (0.48, 1.25, 0.56), "marble_gold", "stone", bevel=0.04)
    sb.prism_frustum((fx, fy + 1.95, fz + 2.28), 1.12, 0.95, 1.45, "ember_core", "ember", sides=10, rotation=(math.pi * 0.5, 0.0, 0.0))
    for log_i in range(5):
        sb.prism_frustum(
            (fx - 0.65 + log_i * 0.32, fy + 1.42, fz + 2.52),
            0.16, 0.14, 0.72, "ember_hot" if log_i % 2 else "ember_amber", "ember", sides=6,
            rotation=(0.3, 0.2 * log_i, 1.25),
        )

    # Keep the chimney and condenser returns below the swept volume of the star rings.
    sb.lathe_part([
        (3.73, .92, .92, .8),
        (4.00, .62, .62, .8),
        (4.46, .54, .54, .9),
        (4.70, .70, .70, 1),
        (4.87, .63, .63, .9),
    ], "copper_warm", "metal", matrix=furn_mat, steps=12, smooth=True)
    sb.torus_ring((fx, 6.6, fz), .62, .065, "brass_bright", "metal", seg_major=14, seg_minor=6)
    for side in (-1, 1):
        duct_pts = [
            (fx + side * .59, 6.46, fz),
            (fx + side * 1.71, 6.27, fz - .25),
            (fx + side * 2.72, fy + 4.25, fz - .15),
            (fx + side * 2.65, fy + 2.65, fz + .15),
        ]
        sb.pipe_sweep(duct_pts, .18, "copper", "metal", sides=8)
        sb.torus_ring(duct_pts[1], .25, .055, "brass", "metal", seg_major=12, seg_minor=6, rotation=(0, 0, .6))

    def new_detail(prop, start):
        forge_props[prop] = DETAIL["component_stats"](sb.parts[start:])

    forge_props = {}
    for side in (-1, 1):
        start = len(sb.parts)
        bx, bz = fx + side * 4.35, fz + .35
        frame = sb.xform((bx, fy + 1.45, bz), (0, 0, -side * math.pi / 2))
        profile = []
        for i in range(17):
            y = -.93 + i * .116
            radius = .91 if i % 2 == 0 else .71
            profile.append((y, radius, radius * .81, .87 if i % 2 == 0 else .37))
        sb.lathe_part(profile, "glove", "cloth", matrix=frame, steps=10, smooth=False)
        for h in (-.97, .97):
            sb.prism_frustum((0, 0, 0), 1.01, 1.01, .14, "walnut", "timber", sides=10, bevel=.025,
                             matrix=frame @ sb.xform((0, h, 0)))
            normal = frame.to_3x3() @ Vector((0, math.copysign(1, h), 0))
            for i in range(12):
                a = i * TAU / 12
                p = frame @ Vector((.88 * math.cos(a), h + math.copysign(.07, h), .77 * math.sin(a)))
                sb.hex_rivet(p, normal, .046, .04, sides=5)
        for i in range(1, 16, 2):
            for az in (0, math.pi * .65, math.pi * 1.35):
                pt = frame @ Vector((math.cos(az) * .90, -.93 + i * .116, math.sin(az) * .74))
                sb.hex_rivet(pt, frame.to_3x3() @ Vector((math.cos(az), 0, math.sin(az))), .031, .025, "lining", "cloth", sides=4)
        sb.pipe_sweep([(bx - side * .95, fy + 1.45, bz), (fx + side * 2.45, fy + 1.55, bz)], .15, "brass", "metal", sides=8)
        for dz in (-.66, .66):
            for sx in (-.42, .42):
                sb.chamfer_box((bx + sx, fy + .40, bz + dz), (.29, .77, .25), "walnut_dark", "timber",
                               bevel=.03, rotation=(0, 0, .19 * math.copysign(1, sx)))
            sb.simple_box((bx, fy + .66, bz + dz), (1.35, .28, .27), "oak", "timber")
            sb.hex_rivet((bx, fy + .69, bz + dz * 1.19), (0, 0, math.copysign(1, dz)), .075, .055, sides=6)
        new_detail("bellowsLeft" if side < 0 else "bellowsRight", start)

    anv_x, anv_z = 1.8, 1.8
    start = len(sb.parts)
    sb.prism_frustum((anv_x, .96, anv_z), 2.55, 2.32, .42, "marble_warm", "stone", sides=12, bevel=.05)
    sb.prism_frustum((anv_x, 1.34, anv_z), 1.92, 1.72, .38, "marble_white", "stone", sides=8, bevel=.05)
    for i in range(16):
        a = i * TAU / 16
        sb.chamfer_box((anv_x + math.sin(a)*2.26, 1.13, anv_z + math.cos(a)*2.26), (.52, .10, .32),
                       "marble_gold", "stone", bevel=.026, rotation=(0, a, 0))
    for i in range(10):
        a = TAU * i / 10
        sb.chamfer_box((anv_x + .61 * math.sin(a), 1.88, anv_z + .46 * math.cos(a)), (.32, .70, .25),
                       "oak" if i % 2 else "walnut", "timber", bevel=.028, rotation=(0, a, 0))
        for h in (1.65, 2.09):
            sb.hex_rivet((anv_x + .73 * math.sin(a), h, anv_z + .58 * math.cos(a)),
                         (math.sin(a), 0, math.cos(a)), .038, .034, sides=5)
    for h in (1.65, 2.09):
        DETAIL["metal_loop"](sb, (anv_x, h, anv_z), .72, .59, .039, "detail_iron", rotation=(math.pi / 2, 0, 0), steps=16)
    frame = sb.xform((anv_x, 2.56, anv_z))
    DETAIL["shaped_panel"](sb, [(-1.53, .24), (-.79, .10), (-.40, -.20), (-.48, -.33), (.42, -.33),
                              (.47, -.18), (.78, .07), (1.43, .22), (1.52, .37), (-1.18, .37)], .67,
                           "iron_dark", "metal", frame)
    sb.chamfer_box((anv_x, 2.92, anv_z), (1.55, .112, .71), "silver_steel", "metal", bevel=.041)
    for i in range(10):
        x = anv_x + (i - 4.5) * .145
        sb.hex_rivet((x, 2.69, anv_z + .331), (0, 0, 1), .036, .024, "bronze", "metal", sides=5)
        if i % 2 == 0:
            sb.simple_box((x, 2.54, anv_z + .341), (.069, .14, .026), "copper", "metal", rotation=(0, 0, .31))
    sb.chamfer_box((anv_x - .10, 3.045, anv_z), (.58, .165, .28), "ember_core", "ember", bevel=.031, rotation=(0, .22, 0))
    new_detail("anvil", start)

    start = len(sb.parts)
    tx, ty, tz = 4.65, .76, 1.45
    for i in range(14):
        a = TAU * i / 14
        sb.chamfer_box((tx + .46 * math.sin(a), ty + .43, tz + .46 * math.cos(a)), (.233, .82, .105),
                       "copper_warm" if i % 3 == 0 else "copper", "metal", bevel=.017, rotation=(0, a, -.05))
        for y in (.19, .69):
            sb.hex_rivet((tx + .51 * math.sin(a), ty + y, tz + .51 * math.cos(a)),
                         (math.sin(a), 0, math.cos(a)), .033, .035, sides=5)
    for y in (.12, .72, .84):
        DETAIL["metal_loop"](sb, (tx, ty + y, tz), .513, .513, .043, "bronze", rotation=(math.pi / 2, 0, 0), steps=14)
    sb.prism_frustum((tx, ty + .59, tz), .42, .42, .045, "crys_sky", "crystal", sides=12)
    for side in (-1, 1):
        DETAIL["metal_loop"](sb, (tx + .50 * side, ty + .58, tz), .13, .18, .028, "detail_iron", rotation=(0, math.pi / 2, 0))
    new_detail("quenchBucket", start)

    start = len(sb.parts)
    dx, dz = 7.2, -1.2
    sb.prism_frustum((dx, 1.02, dz), 1.25, 1.03, .50, "marble_white", "stone", sides=8, bevel=.045)
    for side in (-1, 1):
        xx = dx + side * .83
        for zz in (-.37, .37):
            sb.chamfer_box((xx, 1.67, dz + zz), (.16, .84, .18), "walnut_dark", "timber", bevel=.026, rotation=(0, 0, side * .12))
            sb.hex_rivet((xx, 1.74, dz + zz + .10), (0, 0, 1), .045, .03, sides=5)
        sb.pipe_sweep([(xx, 1.38, dz + .44), (dx + side * .1, 2.02, dz + .44)], .055, "oak", "timber", sides=6)
    book_frame = sb.xform((dx, 2.12, dz), (-.31, -.24, 0))
    sb.chamfer_box((0, 0, 0), (2.21, .14, 1.27), "walnut", "timber", bevel=.028, matrix=book_frame)
    for side in (-1, 1):
        t = book_frame @ sb.xform((side * .39, .123, .025), (0, 0, side * .14))
        sb.chamfer_box((0, 0, 0), (.78, .074, .78), "coat_red", "timber", bevel=.028, matrix=t)
        for i in range(8):
            sb.simple_box((0, 0, 0), (.736 - .004*i, .010, .73), "paper", "timber",
                          matrix=t @ sb.xform((0, .032 + i*.011, 0)))
            sb.simple_box((0, 0, 0), (.48 + .11 * math.sin(i), .012, .019), "ink", "cloth",
                          matrix=t @ sb.xform((side * .014, .123, .28 - i*.074)))
    DETAIL["book_stack"](sb, (dx + .91, 2.12, dz - .25), 3, width=.31)
    new_detail("codexLectern", start)

    # 6. Lush Plump Dawn Cypress Trees & Carved Garden Flagstones around outer meadow rim (zero flat hexagons!)
    for ga in (.48, 2.72, 4.12):
        gx = cx + math.cos(ga) * 18.6
        gz = cz + math.sin(ga) * 18.6
        if math.hypot(gx - (-5.4), gz - 8.6) < 6.4:
            continue
        sb.foliage_cluster((gx, 0.42, gz), 1.36, "meadow_green", "leaf_bright", rng)
    for st_i in range(36):
        sa = TAU * (st_i + 0.5) / 36
        sx_g = cx + math.cos(sa) * 18.4
        sz_g = cz + math.sin(sa) * 18.4
        if sz_g < 1.5 or math.hypot(sx_g - (-5.4), sz_g - 8.6) < 6.8:
            continue
        sb.chamfer_box((sx_g, 0.38, sz_g), (1.05, 0.10, 1.45), "marble_warm" if st_i % 2 == 0 else "limestone", "stone", bevel=0.025, rotation=(0, -sa + math.pi * 0.5, 0))

    pad = (-5.4, .76, 8.6, 4.45)
    DETAIL["apron_details"](sb, sb.parts, 8, pad, (cx, cz, .30, 21.85, 16, "marble_gold", "limestone"), {
        "lanternPath": (7.6, .76, 5.3),
        "planterCourt": (5.6, .76, 6.9),
        "treeCourt": (9.2, .76, 8.2),
        "cart": (6.6, .76, 4.4),
        "pipes": (8.85, .76, 2.3),
        "mooring": (.2, .76, 11.4),
    })
    sb.detail_stats.update(forge_props)
    static_batches, s_parts, _sv, s_tris = sb.bake_and_pack(pad_guard=pad)
    animated = sb.pack_artisan((1.03, 1.53, .62), 8, pad)

    # 7. Dual Rotating Celestial Armillary Star Rings (`animParts.forgeRingA` & `forgeRingB`)
    ring_pivot = [0.0, 12.65, -5.8]

    rsb_a = SceneBuilder("forgeRingA", ray_limit=1.0, sky_limit=3.0, cache_grid=36.0)
    # Outer celestial ring (radius 5.1m in local XY plane for majestic vertical silhouette & 3D tilt!)
    rsb_a.torus_ring((0, 0, 0), 5.10, 0.14, "brass_bright", "metal", seg_major=36, seg_minor=8, rotation=(math.pi * 0.5, 0, 0))
    rsb_a.torus_ring((0, 0, 0), 4.68, 0.085, "gold_gleam", "metal", seg_major=32, seg_minor=7, rotation=(math.pi * 0.5, 0, 0))
    for i in range(24):
        a = TAU * i / 24
        ca, sa = math.cos(a), math.sin(a)
        rsb_a.simple_box(
            (ca * 4.89, sa * 4.89, 0.0),
            (0.46, 0.12 if i % 3 else 0.20, 0.22),
            "brass" if i % 2 else "gold_gleam", "metal",
            rotation=(0.0, 0.0, a),
        )
        if i % 6 == 0:
            rsb_a.crystal_shard(
                (ca * 5.32, sa * 5.32, 0.0), 0.24, 0.62,
                "crys_mint" if i % 12 == 0 else "crys_amber", "crystal", sides=6,
                rotation=(0.0, 0.0, a - math.pi * 0.5),
            )
    def ring_fittings(builder, radius, count):
        for i in range(count):
            a = i * TAU / count
            frame = builder.xform((radius * math.cos(a), radius * math.sin(a), .055), (0, 0, a))
            builder.chamfer_box((0, 0, 0), (.23, .145, .21), "bronze_aged", "metal", bevel=.023, matrix=frame)
            for dz in (-.14, .13):
                for dx in (-.062, .062):
                    builder.hex_rivet(frame @ Vector((dx, 0, dz)), (0, 0, math.copysign(1, dz)), .030, .035, sides=5)
            if i % 4 == 0:
                DETAIL["shaped_panel"](builder, [(-.06,-.20), (.06,-.20), (.097,.14), (0,.23), (-.097,.14)],
                                       .043, "gold_gleam", "metal", frame @ builder.xform((0,0,.17)))

    ring_fittings(rsb_a, 4.91, 16)
    ring_a_batches, ra_parts, _rav, ra_tris = rsb_a.bake_and_pack()

    rsb_b = SceneBuilder("forgeRingB", ray_limit=0.9, sky_limit=2.8, cache_grid=38.0)
    # Inner crossed meridian ring (radius 3.75m) + central radiant star core
    rsb_b.torus_ring((0, 0, 0), 3.75, 0.12, "gold_gleam", "metal", seg_major=32, seg_minor=8, rotation=(math.pi * 0.5, 0, 0))
    rsb_b.torus_ring((0, 0, 0), 3.72, 0.08, "copper_warm", "metal", seg_major=28, seg_minor=6, rotation=(0.0, 0.0, 0.0))
    for i in range(16):
        a = TAU * i / 16
        rsb_b.simple_box(
            (math.cos(a) * 3.75, math.sin(a) * 3.75, 0.0),
            (0.32, 0.14, 0.26), "brass_bright", "metal", rotation=(0.0, 0.0, a),
        )
        if i % 4 == 0:
            rsb_b.prism_frustum(
                (math.cos(a) * 3.75, 0.0, math.sin(a) * 3.75),
                0.22, 0.18, 0.28, "ember_core", "ember", sides=8,
            )
    rsb_b.crystal_shard((0, -0.68, 0), 0.56, 1.36, "ember_core", "ember", sides=8)
    for st_i in range(16):
        sa = TAU * st_i / 16 + 0.1
        rsb_b.hex_rivet((math.cos(sa) * 3.72, 0.09, math.sin(sa) * 3.72), (0, 1, 0), 0.06, 0.05, "gold_gleam", "metal")
    ring_fittings(rsb_b, 3.72, 12)
    ring_b_batches, rb_parts, _rbv, rb_tris = rsb_b.bake_and_pack()

    animated.update({
        "forgeRingA": (ring_pivot, ring_a_batches, ra_parts, ra_tris),
        "forgeRingB": (ring_pivot, ring_b_batches, rb_parts, rb_tris),
    })
    return island_payload(sb, static_batches, s_parts, s_tris, animated, {
        "shipPose": [-5.4, .76, 8.6, .08],
        "furnace": [fx, fy + 2.2, fz],
        "anvil": [anv_x, 3.05, anv_z],
        "ringPivot": ring_pivot,
        "colonnadeTops": col_tops,
    })


# ==============================================================================
# 5 MECHANICAL GLITCH BOSSES (520..700 beveled micro-parts each, +Z front)
# ==============================================================================
def service_module(sb, center, rotation, radius, shell, kind):
    """Bolted access hatch with flange, paired gearing or a chamber and recessed dial."""
    frame = sb.xform(center, rotation)
    def local(x, y, z):
        return frame @ Vector((x * radius, y * radius, z * radius))
    def at(x, y, z, angles=(0, 0, 0)):
        return frame @ sb.xform((x * radius, y * radius, z * radius), angles)

    normal = frame.to_3x3() @ Vector((0, 0, 1))
    planar = (math.pi / 2, 0, 0)
    for z, r, h, paint in ((-.11, 1.12, .35, "iron_dark"), (.075, 1.08, .20, shell), (.18, 1.00, .085, "bronze_aged")):
        sb.prism_frustum((0, 0, 0), r * radius, r * radius * .95, h * radius,
                         paint, "metal", sides=10, matrix=at(0, 0, z, planar))
    # Split retaining ring with flush hex nuts, leaving the central mechanism clear.
    for i in range(8):
        a = i * TAU / 8
        x, y = math.cos(a), math.sin(a)
        sb.chamfer_box((0, 0, 0), (.24 * radius, .22 * radius, .09 * radius), shell, "metal",
                       bevel=.018, matrix=at(x * .90, y * .90, .23, (0, 0, a)))
        if i % 2 == 0:
            sb.hex_rivet(local(x * .90, y * .90, .285), normal, .056 * radius, .095 * radius, "brass_bright", "metal", sides=5)
    sb.torus_ring((0, 0, 0), .79 * radius, .043 * radius, "detail_iron", "metal", seg_major=14, seg_minor=6,
                  matrix=at(0, 0, .21, planar))

    if kind == "gear":
        for gx, gy, rr, tooth_count in ((-.21, .07, .49, 13), (.50, -.13, .25, 8)):
            gear = at(gx, gy, .39, (0, 0, gy * 2.3))
            sb.gear_wheel(gear, tooth_count, rr * .51 * radius, rr * .84 * radius, rr * radius, .17 * radius,
                          paint="gold_gleam" if gy > 0 else "copper")
            sb.prism_frustum((0, 0, 0), rr * .36 * radius, rr * .31 * radius, .24 * radius,
                             "silver_steel", "metal", sides=8, matrix=at(gx, gy, .39, planar))
            for i in range(5):
                a = i * TAU / 5
                sb.simple_box((0, 0, 0), (rr * .82 * radius, rr * .19 * radius, .07 * radius),
                              "brass" if gy > 0 else "bronze", "metal",
                              matrix=at(gx + rr * .34 * math.cos(a), gy + rr * .34 * math.sin(a), .44, (0, 0, a)))
            sb.hex_rivet(local(gx, gy, .54), normal, rr * .22 * radius, .09 * radius, sides=6)
    else:
        for dx in (-.36, .36):
            for h in (-.40, .40):
                sb.prism_frustum((0, 0, 0), .20 * radius, .18 * radius, .19 * radius, "brass", "metal",
                                 sides=8, matrix=at(dx, h, .36))
                sb.hex_rivet(local(dx, h, .52), normal, .064 * radius, .07 * radius, sides=5)
            sb.lathe_part([(-.39 * radius, .113 * radius, .113 * radius, .65),
                           (-.27 * radius, .165 * radius, .165 * radius, .80),
                           (.27 * radius, .165 * radius, .165 * radius, .83),
                           (.39 * radius, .113 * radius, .113 * radius, .68)],
                          "crys_mint" if kind == "sight" else "copper_warm",
                          "crystal" if kind == "sight" else "metal", matrix=at(dx, 0, .35), steps=8)
            sb.pipe_sweep([local(dx, -.39, .48), local(dx, -.15, .535), local(dx + .03, -.03, .54), local(dx, .36, .48)],
                          .026 * radius, "rune_cyan" if kind == "sight" else "silver_steel",
                          "ember" if kind == "sight" else "metal", sides=7)
        sb.prism_frustum((0, 0, 0), .26 * radius, .24 * radius, .09 * radius, "paper", "cloth",
                         sides=12, matrix=at(0, .06, .27, planar))
        sb.torus_ring((0, 0, 0), .255 * radius, .035 * radius, "brass", "metal", seg_major=14, seg_minor=6,
                      matrix=at(0, .06, .31, planar))
        for i in range(7):
            a = (i - 3) * .49
            sb.simple_box((0, 0, 0), (.033 * radius, .09 * radius, .023 * radius), "ink", "metal",
                          matrix=at(.19 * math.sin(a), .06 + .19 * math.cos(a), .327, (0, 0, -a)))
        DETAIL["shaped_panel"](sb, [(-.025*radius, -.058*radius), (.035*radius, -.036*radius), (.14*radius, .16*radius)],
                               .024 * radius, "copper", "metal", at(0, .06, .341))
    # External feeds couple the hatch to its housing through two elbows and collars.
    for side in (-1, 1):
        sb.pipe_sweep([local(side * 1.04, -.38, -.14), local(side * .89, -.63, .11), local(side * .77, -.61, .29),
                       local(side * .65, -.48, .34), local(side * .48, -.52, .365)],
                      .064 * radius, "copper", "metal", sides=8)
        sb.prism_frustum((0, 0, 0), .108 * radius, .105 * radius, .16 * radius, "brass", "metal", sides=8,
                         matrix=at(side * .62, -.5, .343, (0, 0, math.pi / 2)))
    # Identification inlays on the exposed base of the housing.
    for i in range(3):
        sb.chamfer_box((0, 0, 0), (.13 * radius, .064 * radius, .055 * radius), "copper_warm", "metal",
                       bevel=.012, matrix=at((i - 1) * .16, -.69, .265, (0, 0, -.30 + .3 * i)))


def finish_boss(sb):
    batches, count, _vertices, triangles = sb.bake_and_pack()
    assert 520 <= count <= 700, (sb.label, count)
    assert 24000 <= triangles <= 48000, (sb.label, triangles)
    return {"staticBatches": batches, "stats": DETAIL["mesh_stats"](sb.parts, batches)}


def build_boss_0():
    """boss0: Rush Bronze Bell Golem (Cracked bronze bell tower, pendulum maw, iron pauldrons, gear halo, runaway stamp arm)."""
    rng = random.Random(9000)
    sb = SceneBuilder("boss0", ray_limit=0.95, sky_limit=2.6, cache_grid=48.0)

    # 1. Heavy Cracked Bronze Bell Body (centered around [0, 0, 0], height y in [-1.85 .. +1.95])
    sb.lathe_part([
        (-1.55, 1.56, 1.48, 1.0),
        (-1.35, 1.38, 1.32, 0.8),
        (-0.75, 1.16, 1.12, 0.6),
        (0.15, 1.04, 1.00, 0.6),
        (0.85, 0.88, 0.85, 0.85),
        (1.22, 0.52, 0.50, 0.95),
    ], "bronze", "metal", matrix=sb.xform((0, 0, 0)), steps=22, smooth=True)
    # Recessed dark furnace core + glowing jagged fracture seams down the bronze bell!
    sb.prism_frustum((0, -0.35, 0.05), 1.05, 0.84, 1.85, "iron_dark", "metal", sides=12)
    for cr in range(9):
        t = cr / 8.0
        cy = -1.15 + t * 1.95
        cx_c = -0.32 + math.sin(cr * 1.7) * 0.24
        sb.simple_box((cx_c, cy, 1.04 - t * 0.18), (0.14, 0.28, 0.24), "ember_hot" if cr % 2 else "ember_core", "ember", rotation=(0, 0, 0.35 if cr % 2 else -0.35))

    # Molded brass bell hoops + 48 perimeter rivets + 16 riveted repair plates + shattered stone belfry crown cap
    for hy, hr in ((-1.38, 1.44), (0.22, 1.05), (0.86, 0.90)):
        sb.torus_ring((0, hy, 0), hr, 0.075, "brass", "metal", seg_major=22, seg_minor=6)
    for rv in range(24):
        ra = TAU * rv / 24
        sb.hex_rivet((math.cos(ra) * 1.46, -1.38, math.sin(ra) * 1.46), (math.cos(ra), 0, math.sin(ra)), 0.055, 0.05, "brass_bright", "metal")
        sb.hex_rivet((math.cos(ra) * 1.07, 0.22, math.sin(ra) * 1.07), (math.cos(ra), 0, math.sin(ra)), 0.048, 0.045, "gold_gleam", "metal")
    for rp_i in range(14):
        ra = math.pi * 0.35 + (rp_i / 13.0) * math.pi * 1.30
        ry = -0.95 + (rp_i % 3) * 0.52
        rr = 1.24 - (ry + 1.0) * 0.14
        pm = sb.xform((math.sin(ra) * rr, ry, math.cos(ra) * rr), (0, ra, 0))
        sb.simple_box((0, 0, 0), (0.38, 0.32, 0.07), "copper" if rp_i % 2 else "iron", "metal", matrix=pm)
        for sx_r in (-0.13, 0.13):
            for sy_r in (-0.10, 0.10):
                sb.hex_rivet(pm @ Vector((sx_r, sy_r, 0.04)), (math.sin(ra), 0, math.cos(ra)), 0.032, 0.032, "brass_bright", "metal")
    # Mini ruined stone & tile clock-belfry crown atop the bell head
    sb.prism_frustum((0, 1.38, 0), 0.72, 0.64, 0.38, "granite_cool", "stone", sides=8, bevel=0.04)
    for ci in range(4):
        ca = TAU * ci / 4 + math.pi * 0.25
        sb.chamfer_box((math.cos(ca) * 0.44, 1.78, math.sin(ca) * 0.44), (0.18, 0.52, 0.18), "marble_warm", "stone", bevel=0.02)
    for ti in range(8):
        ta = TAU * ti / 8
        t_mat = sb.xform((math.cos(ta) * 0.62, 2.08, math.sin(ta) * 0.62), (0, -ta + math.pi * 0.5, 0)) @ sb.xform((0, 0, 0), (0.58, 0, 0))
        sb.roof_shingle(t_mat, 0.52, 0.64, 0.07, "roof_patina")
    sb.torus_ring((0, 2.42, 0), 0.22, 0.06, "brass_bright", "metal", seg_major=14, seg_minor=6, rotation=(math.pi * 0.5, 0, 0))

    # 2. Gaping Front (+Z) Pendulum Maw & Glowing Alarm Cyclops Visor
    sb.torus_ring((0, 0.54, 1.02), 0.42, 0.08, "brass_bright", "metal", seg_major=16, seg_minor=6, rotation=(math.pi * 0.5, 0, 0))
    sb.prism_frustum((0, 0.54, 1.05), 0.34, 0.28, 0.16, "ember_crimson", "crystal", sides=10, rotation=(math.pi * 0.5, 0, 0))
    # Upper & lower brass jaw teeth framing the lower bell mouth (+Z)
    for side_y, y_jaw in ((1, -0.78), (-1, -1.52)):
        sb.chamfer_box((0, y_jaw, 1.24), (1.36, 0.22, 0.42), "iron_dark", "metal", bevel=0.03)
        for th in range(6):
            tx = -0.52 + th * 0.208
            sb.prism_frustum((tx, y_jaw - side_y * 0.18, 1.36), 0.085, 0.025, 0.24, "brass_bright", "metal", sides=4, rotation=((0 if side_y < 0 else math.pi), 0.2, 0))
    # Swinging red-hot clapper pendulum tongue protruding from the maw!
    for cl in range(4):
        sb.torus_ring((0, -0.45 - cl * 0.24, 0.55 + cl * 0.18), 0.10, 0.032, "iron", "metal", seg_major=10, seg_minor=5, rotation=(math.pi * 0.5, cl * 1.4, 0))
    sb.lathe_part([
        (-0.34, 0.12, 0.12, 0.8),
        (-0.12, 0.38, 0.38, 1.0),
        (0.15, 0.38, 0.38, 1.0),
        (0.34, 0.14, 0.14, 0.8),
    ], "ember_amber", "ember", matrix=sb.xform((0.0, -1.48, 1.32), (0.35, 0, 0)), steps=14)

    # 3. Layered Riveted Iron Shoulder Pauldrons & Rear 16-Tooth Brass Gear Halo + 32 Halo Bolts & Runaway Slips
    sb.gear_wheel(sb.xform((0.0, 0.65, -1.08)), teeth=16, r_inner=1.36, r_root=1.68, r_tip=1.96, thickness=0.18, paint="brass", batch="metal")
    for hb in range(16):
        ha = TAU * hb / 16
        sb.hex_rivet((math.cos(ha) * 1.52, 0.65 + math.sin(ha) * 1.52, -0.98), (0, 0, 1), 0.05, 0.048, "gold_gleam", "metal")
        if hb % 2 == 0:
            sb.simple_box((math.cos(ha) * 2.18, 0.65 + math.sin(ha) * 2.18, -0.65 + (hb % 3) * 0.25), (0.34, 0.44, 0.03), "cloth_cream", "cloth", rotation=(0.3 * hb, 0.4, ha))
    for sp in range(6):
        sa = TAU * sp / 6
        sb.simple_box((math.cos(sa) * 0.92, 0.65 + math.sin(sa) * 0.92, -1.08), (0.98, 0.12, 0.12), "iron", "metal", rotation=(0, 0, sa))

    for side in (-1, 1):
        # 3 overlapping riveted shoulder armor plates per side
        for pl in range(3):
            p_mat = sb.xform((side * (1.28 + pl * 0.16), 0.62 - pl * 0.24, 0.08), (0.0, -side * 0.18, -side * (0.35 + pl * 0.18)))
            sb.chamfer_box((0, 0, 0), (0.86, 0.24, 1.18 - pl * 0.10), "iron" if pl % 2 == 0 else "copper", "metal", bevel=0.035, matrix=p_mat)
            for rv in (-0.36, 0.0, 0.36):
                rp = p_mat @ Vector((side * 0.32, 0.13, rv))
                sb.hex_rivet(rp, (side * 0.6, 0.8, 0.0), 0.045, 0.045, "brass_bright", "metal")

        # Articulated mechanical arms: right (+X or -X) wields Giant Runaway Official Brass Stamp, other holds ticket clipboard!
        sh_pt = Vector((side * 1.56, 0.32, 0.18))
        el_pt = Vector((side * 2.02, -0.35, 0.92))
        wr_pt = Vector((side * 1.48, -0.58 if side < 0 else 0.18, 1.88))
        sb.prism_frustum(sh_pt, 0.28, 0.28, 0.36, "brass", "metal", sides=10, rotation=(0, 0, math.pi * 0.5))
        sb.pipe_sweep([sh_pt, el_pt], 0.17, "iron_dark", "metal", sides=8)
        sb.pipe_sweep([sh_pt + Vector((0, 0.18, 0)), el_pt + Vector((0, 0.15, 0))], 0.065, "copper_warm", "metal", sides=6)
        sb.prism_frustum(el_pt, 0.24, 0.24, 0.32, "brass_bright", "metal", sides=10, rotation=(0, 0, math.pi * 0.5))
        sb.pipe_sweep([el_pt, wr_pt], 0.15, "iron", "metal", sides=8)

        if side > 0:
            # Giant Runaway Official Brass & Crimson Wax Stamp Hammer poised forward!
            st_mat = sb.xform(wr_pt, (0.48, -0.25, -0.22))
            sb.lathe_part([
                (-0.45, 0.16, 0.16, 0.7),
                (0.15, 0.22, 0.22, 0.9),
                (0.35, 0.38, 0.38, 1.0),
                (0.52, 0.18, 0.18, 0.8),
            ], "walnut", "timber", matrix=st_mat, steps=12)
            sb.chamfer_box((0, 0, 0), (0.88, 0.34, 0.88), "brass_bright", "metal", bevel=0.04, matrix=st_mat @ sb.xform((0, -0.62, 0)))
            sb.simple_box((0, 0, 0), (0.78, 0.10, 0.78), "ember_crimson", "ember", matrix=st_mat @ sb.xform((0, -0.82, 0)))
            # Hanging red dispatch ribbon
            sb.simple_box((0, 0, 0), (0.18, 0.72, 0.05), "cloth_crimson", "cloth", matrix=st_mat @ sb.xform((0.25, 0.1, -0.2)))
        else:
            # Cluttered timber dispatch clipboard & flying unchecked order slips
            cb_mat = sb.xform(wr_pt, (-0.35, 0.32, 0.25))
            sb.chamfer_box((0, 0, 0), (0.86, 1.12, 0.10), "walnut", "timber", bevel=0.02, matrix=cb_mat)
            sb.simple_box((0, 0, 0), (0.42, 0.14, 0.16), "brass", "metal", matrix=cb_mat @ sb.xform((0, 0.50, 0.05)))
            for pg in range(4):
                sb.simple_box((0, 0, 0), (0.68, 0.84, 0.03), "cloth_cream", "cloth", matrix=cb_mat @ sb.xform((pg * 0.03, -0.04, 0.07 + pg * 0.025), (0, 0, pg * 0.06)))

    for side in (-1, 1):
        for y, radius, r, kind in ((-1.34, .23, 1.44, "gear"), (-.89, .24, 1.22, "piston"),
                                   (-.40, .21, 1.12, "gear"), (.03, .19, 1.07, "sight"),
                                   (.43, .19, .97, "gear")):
            yaw = side * (1.06 if y < -.5 else 1.25)
            service_module(sb, (r * math.sin(yaw), y, r * math.cos(yaw)), (-.25, yaw, -.1 * side),
                           radius, "bronze", kind)
    return finish_boss(sb)


def build_boss_1():
    """boss1: Flattering Phonograph Siren (Victorian brass horn serpent, copper scale armor, crimson fins, tuning-fork crown)."""
    sb = SceneBuilder("boss1", ray_limit=0.95, sky_limit=2.6, cache_grid=48.0)

    # 1. S-Coiled Clockwork Sea-Serpent Body with 16 Overlapping Copper Scale Segments & Walnut Resonance Chest
    spine = []
    n_seg = 18
    for i in range(n_seg):
        t = i / (n_seg - 1)
        ang = t * TAU * 1.15 - 0.6
        rad = 1.45 * (1.0 - t * 0.58)
        sx = math.sin(ang) * rad
        sy = -1.65 + t * 2.55
        sz = -0.35 - math.cos(ang) * rad * 0.72 + (0.65 if t > 0.78 else 0.0) * ((t - 0.78) / 0.22)
        spine.append(Vector((sx, sy, sz)))

    sb.pipe_sweep(spine, [0.22 + 0.34 * math.sin(math.pi * (i / (n_seg - 1)) ** 0.7) for i in range(n_seg)], "iron_dark", "metal", sides=10)

    for i in range(1, n_seg - 1):
        t = i / (n_seg - 1)
        tan = (spine[i + 1] - spine[i - 1]).normalized()
        s_mat = sb.aim_matrix(spine[i], tan)
        r_sc = 0.30 + 0.40 * math.sin(math.pi * (t ** 0.72))
        pnt = "copper_warm" if i % 2 == 0 else ("brass" if i % 3 == 0 else "patina")
        sb.prism_frustum((0, 0, 0), r_sc * 1.08, r_sc * 0.88, 0.34, pnt, "metal", sides=10, bevel=0.03, matrix=s_mat)
        # Dorsal spine fin scale & belly plate rivets
        sb.prism_frustum((0, 0, 0), 0.11, 0.02, 0.44 + r_sc * 0.35, "brass_bright", "metal", sides=4, matrix=s_mat @ sb.xform((0, 0, -r_sc), (-1.15, 0, 0)))
        for side in (-1, 1):
            rp = s_mat @ Vector((side * r_sc * 0.96, 0.0, 0.12))
            rn = (s_mat.to_3x3() @ Vector((side, 0, 0.2))).normalized()
            sb.hex_rivet(rp, rn, 0.042, 0.04, "gold_gleam", "metal")

    # Victorian Carved Walnut Phonograph Soundbox Chest & Hand-Crank at mid-torso
    chest_mat = sb.xform((0.0, -0.45, 0.42), (-0.15, 0.0, 0.0))
    sb.chamfer_box((0, 0, 0), (1.32, 0.96, 0.92), "walnut", "timber", bevel=0.05, matrix=chest_mat)
    sb.chamfer_box((0, 0, 0), (1.06, 0.70, 0.98), "walnut_dark", "timber", bevel=0.03, matrix=chest_mat)
    for gr in range(5):
        sb.simple_box((0, 0, 0), (0.07, 0.56, 1.02), "brass", "metal", matrix=chest_mat @ sb.xform((-0.36 + gr * 0.18, 0, 0)))
    # Spinning vinyl/shellac golden record platter & hand crank
    sb.prism_frustum((0, 0, 0), 0.58, 0.58, 0.07, "iron_dark", "metal", sides=16, matrix=chest_mat @ sb.xform((0, 0.52, 0.05)))
    sb.prism_frustum((0, 0, 0), 0.22, 0.22, 0.09, "ember_crimson", "ember", sides=12, matrix=chest_mat @ sb.xform((0, 0.53, 0.05)))
    sb.pipe_sweep([
        chest_mat @ Vector((0.66, 0.0, 0.0)),
        chest_mat @ Vector((1.05, 0.0, 0.0)),
        chest_mat @ Vector((1.05, 0.36, 0.22)),
        chest_mat @ Vector((1.28, 0.36, 0.22)),
    ], 0.05, "brass_bright", "metal", sides=7)

    # 2. Giant Flared 10-Rib Victorian Brass Gramophone Horn Head facing +Z!
    horn_origin = Vector((0.0, 0.78, 0.52))
    horn_mat = sb.xform(horn_origin, (math.pi * 0.46, 0.0, 0.0))
    sb.lathe_part([
        (-0.55, 0.26, 0.26, 0.8),
        (-0.15, 0.38, 0.38, 0.7),
        (0.28, 0.62, 0.62, 0.7),
        (0.68, 1.04, 1.04, 0.85),
        (0.98, 1.48, 1.48, 1.0),
        (1.04, 1.54, 1.54, 1.0),
        (0.92, 1.38, 1.38, 0.7),
        (0.28, 0.56, 0.56, 0.4),
    ], "brass", "metal", matrix=horn_mat, steps=20, smooth=True, cap=False)

    # 10 Raised Brass Petal Ribs around the horn bell + Hypnotic Glowing Siren Throat Core + Emerald Eyes
    for ri in range(10):
        ra = TAU * ri / 10
        rib_pts = [
            horn_mat @ Vector((math.cos(ra) * r_v, y_v, math.sin(ra) * r_v))
            for y_v, r_v in ((-0.45, 0.30), (0.28, 0.66), (0.68, 1.08), (1.02, 1.56))
        ]
        sb.pipe_sweep(rib_pts, 0.048, "gold_gleam", "metal", sides=6)
        sb.hex_rivet(rib_pts[-1], (horn_mat.to_3x3() @ Vector((0, 1, 0))).normalized(), 0.06, 0.05, "brass_bright", "metal")

    sb.prism_frustum((0, 0, 0), 0.42, 0.26, 0.36, "crys_violet", "crystal", sides=10, matrix=horn_mat @ sb.xform((0, 0.16, 0)))
    sb.torus_ring((0, 0, 0), 0.54, 0.055, "ember_core", "ember", seg_major=18, seg_minor=6, matrix=horn_mat @ sb.xform((0, 0.42, 0)))
    sb.torus_ring((0, 0, 0), 0.92, 0.045, "rune_violet", "ember", seg_major=20, seg_minor=6, matrix=horn_mat @ sb.xform((0, 0.72, 0)))

    # Twin Siren Eyes above horn collar
    for side in (-1, 1):
        sb.prism_frustum((side * 0.66, 1.38, 0.88), 0.22, 0.18, 0.14, "brass_bright", "metal", sides=8, rotation=(math.pi * 0.45, side * 0.25, 0))
        sb.crystal_shard((side * 0.68, 1.38, 0.94), 0.14, 0.36, "crys_mint", "crystal", sides=6, rotation=(math.pi * 0.45, side * 0.25, 0))

    # 3. Triple Tuning-Fork Crown atop the Siren's Brow
    for fk_idx, (fx_o, tilt_z, scale_f) in enumerate(((-0.56, 0.34, 0.86), (0.0, 0.0, 1.08), (0.56, -0.34, 0.86))):
        f_mat = sb.xform((fx_o, 1.72, 0.52), (-0.18, 0.0, tilt_z))
        sb.prism_frustum((0, 0.18 * scale_f, 0), 0.065, 0.065, 0.36 * scale_f, "brass_bright", "metal", sides=8, matrix=f_mat @ sb.xform((0, 0.18 * scale_f, 0)))
        sb.chamfer_box((0, 0, 0), (0.44 * scale_f, 0.11, 0.11), "gold_gleam", "metal", bevel=0.02, matrix=f_mat @ sb.xform((0, 0.38 * scale_f, 0)))
        for prong in (-1, 1):
            sb.prism_frustum((0, 0, 0), 0.05, 0.042, 0.78 * scale_f, "gold_gleam", "metal", sides=8, matrix=f_mat @ sb.xform((prong * 0.18 * scale_f, 0.78 * scale_f, 0)))
            sb.crystal_shard((0, 0, 0), 0.08, 0.22, "crys_rose", "crystal", sides=6, matrix=f_mat @ sb.xform((prong * 0.18 * scale_f, 1.16 * scale_f, 0)))

    # 4. Pair of Scarlet Resonance Fin Wings + 96 Overlapping Siren Scale Plates & Floating Brass Tuning Reeds
    for i in range(1, n_seg - 1):
        t = i / (n_seg - 1)
        tan = (spine[i + 1] - spine[i - 1]).normalized()
        s_mat = sb.aim_matrix(spine[i], tan)
        r_sc = 0.30 + 0.40 * math.sin(math.pi * (t ** 0.72))
        for sc_k in range(6):
            sa = TAU * sc_k / 6 + i * 0.35
            sb.simple_box(
                (0, 0, 0), (0.22, 0.28, 0.055),
                "gold_gleam" if (sc_k + i) % 3 == 0 else ("copper" if sc_k % 2 == 0 else "patina"), "metal",
                matrix=s_mat @ sb.xform((math.cos(sa) * r_sc * 1.04, 0.0, math.sin(sa) * r_sc * 1.04), (0.22, -sa + math.pi * 0.5, 0)),
            )
    for note_i in range(16):
        na = TAU * note_i / 16
        nr = 1.95 + (note_i % 3) * 0.22
        ny = -0.85 + (note_i / 15.0) * 2.35
        sb.simple_box((math.cos(na) * nr, ny, math.sin(na) * nr * 0.75), (0.18, 0.32, 0.04), "gold_gleam" if note_i % 2 else "crys_rose", "metal" if note_i % 2 else "crystal", rotation=(0.25, -na, 0.35))
    for side in (-1, 1):
        w_base = Vector((side * 0.92, 0.36, 0.12))
        for ray_i in range(6):
            u = ray_i / 5.0
            ang_y = -side * (0.25 + u * 0.42)
            ang_z = -side * (0.25 - u * 0.75)
            ray_len = 1.62 - abs(u - 0.35) * 0.55
            r_mat = sb.xform(w_base, (0.0, ang_y, ang_z))
            sb.prism_frustum((0, 0, 0), 0.05, 0.022, ray_len, "brass", "metal", sides=6, matrix=r_mat @ sb.xform((side * ray_len * 0.5, 0, 0), (0, 0, -side * math.pi * 0.5)))
            sb.hex_rivet(r_mat @ Vector((side * ray_len * 0.35, 0.0, 0.05)), (0, 0, 1), 0.038, 0.038, "gold_gleam", "metal")
            if ray_i < 5:
                sb.simple_box(
                    (0, 0, 0), (ray_len * 0.88, 0.30, 0.045),
                    "cloth_scarlet" if ray_i % 2 == 0 else "cloth_crimson", "cloth",
                    matrix=r_mat @ sb.xform((side * ray_len * 0.48, -0.10, -0.02)),
                )

    for j in (2, 3, 5, 6, 8, 9, 11, 12, 14, 15):
        p = spine[j]
        tan = (spine[j + 1] - spine[j - 1]).normalized()
        radial = Vector((tan.z, 0, -tan.x)).normalized() * (-1 if j % 3 == 0 else 1)
        t = j / (n_seg - 1)
        offset = .29 + .36 * math.sin(math.pi * t ** .72)
        center = p + radial * offset
        yaw = math.atan2(radial.x, radial.z)
        service_module(sb, center, (-.14, yaw, .22 * math.cos(j)), .15 + .032 * math.sin(t * math.pi),
                       "copper_warm" if j % 2 else "patina", "gear" if j % 3 else "sight")
    return finish_boss(sb)


def build_boss_2():
    """boss2: Fog Lantern Kraken (Deep-sea riveted brass diving helmet octopus, 6 articulated mechanical tentacles, storm lantern)."""
    sb = SceneBuilder("boss2", ray_limit=0.95, sky_limit=2.6, cache_grid=48.0)

    # 1. Heavy Riveted Deep-Sea Brass & Bronze Diving Helmet Mantle (centered at [0, 0.68, -0.08])
    helm_c = Vector((0.0, 0.68, -0.08))
    sb.lathe_part([
        (-0.82, 1.34, 1.34, 0.95),
        (-0.68, 1.12, 1.12, 0.7),
        (-0.25, 1.24, 1.30, 0.5),
        (0.35, 1.28, 1.36, 0.5),
        (0.88, 1.02, 1.08, 0.75),
        (1.26, 0.56, 0.58, 0.9),
        (1.42, 0.14, 0.14, 0.95),
    ], "bronze", "metal", matrix=sb.xform(helm_c), steps=22, smooth=True)

    # Breastplate flange collar + 56 pressure-seam dome rivets + top air-intake valve wheel
    sb.torus_ring((0.0, -0.12, -0.08), 1.34, 0.11, "brass", "metal", seg_major=22, seg_minor=7)
    for b_i in range(20):
        ba = TAU * b_i / 20
        sb.hex_rivet((math.cos(ba) * 1.34, -0.02, -0.08 + math.sin(ba) * 1.34), (0, 1, 0), 0.055, 0.055, "brass_bright", "metal")
    for seam_k in range(36):
        sa = TAU * seam_k / 18
        band_y = 0.52 if seam_k < 18 else 1.24
        band_r = 1.26 if seam_k < 18 else 1.02
        if abs(math.cos(sa)) > 0.72 and math.cos(sa) > 0 and seam_k < 18:
            continue
        sb.hex_rivet((math.sin(sa) * band_r, band_y, -0.08 + math.cos(sa) * (band_r * 1.04)), (math.sin(sa), 0.25, math.cos(sa)), 0.045, 0.045, "gold_gleam", "metal")
    for barn_i in range(24):
        ba = TAU * barn_i / 12 + 0.15
        by = -0.05 if barn_i < 12 else 1.56
        br = 1.22 if barn_i < 12 else 0.72
        sb.simple_box((math.sin(ba) * br, by, -0.08 + math.cos(ba) * br), (0.16, 0.12, 0.16), "patina" if barn_i % 2 else "copper", "metal", rotation=(0.2, ba, 0.15))
    # Floating fog-shrouded torn manual pages orbiting the Kraken
    for pg_i in range(18):
        pa = TAU * pg_i / 18 + 0.3
        pr = 1.95 + (pg_i % 3) * 0.25
        py = -0.95 + (pg_i / 17.0) * 2.25
        sb.simple_box((math.sin(pa) * pr, py, -0.08 + math.cos(pa) * pr), (0.34, 0.44, 0.03), "cloth_cream" if pg_i % 3 else "crys_ice", "cloth" if pg_i % 3 else "crystal", rotation=(0.35 * pg_i, pa, 0.22))
    sb.prism_frustum((0.0, 2.22, -0.12), 0.24, 0.18, 0.28, "copper_warm", "metal", sides=10)
    sb.torus_ring((0.0, 2.42, -0.12), 0.34, 0.045, "cloth_crimson", "cloth", seg_major=14, seg_minor=6)

    # Front (+Z) Cross-Grille Main Viewport & 2 Side Viewports glowing with eerie cyan abyssal fog!
    vp_mat = sb.xform((0.0, 0.76, 1.22), (math.pi * 0.5, 0.0, 0.0))
    sb.prism_frustum((0, 0, 0), 0.74, 0.68, 0.28, "brass_bright", "metal", sides=16, bevel=0.04, matrix=vp_mat)
    sb.prism_frustum((0, 0.11, 0), 0.58, 0.56, 0.12, "crys_mint", "crystal", sides=14, matrix=vp_mat @ sb.xform((0, 0.11, 0)))
    sb.prism_frustum((0, 0.15, 0), 0.30, 0.26, 0.10, "rune_cyan", "ember", sides=10, matrix=vp_mat @ sb.xform((0, 0.15, 0)))
    # Cross protective brass grille bars + 8 bezel rivets
    for rot_g in (0.0, math.pi * 0.5, math.pi * 0.25, -math.pi * 0.25):
        w_bar = 0.075 if rot_g in (0.0, math.pi * 0.5) else 0.048
        sb.simple_box((0, 0, 0), (1.32, 0.08, w_bar), "brass", "metal", matrix=vp_mat @ sb.xform((0, 0.18, 0), (0, rot_g, 0)))
    for rv in range(8):
        ra = TAU * rv / 8 + 0.2
        rp = vp_mat @ Vector((math.cos(ra) * 0.66, 0.16, math.sin(ra) * 0.66))
        sb.hex_rivet(rp, (0, 0, 1), 0.045, 0.045, "gold_gleam", "metal")

    for side in (-1, 1):
        svp = sb.xform((side * 1.18, 0.76, -0.05), (0.0, 0.0, -side * math.pi * 0.5))
        sb.prism_frustum((0, 0, 0), 0.44, 0.40, 0.22, "brass", "metal", sides=12, matrix=svp)
        sb.prism_frustum((0, 0, 0), 0.32, 0.30, 0.12, "crys_sky", "crystal", sides=10, matrix=svp @ sb.xform((0, 0.10, 0)))
        sb.simple_box((0, 0, 0), (0.78, 0.07, 0.07), "brass_bright", "metal", matrix=svp @ sb.xform((0, 0.15, 0)))

    # 2. Six Articulated Mechanical Tentacles (7 ball-jointed copper/iron segments + brass suction cups each!)
    tent_angles = [0.38, 1.08, 2.05, -2.05, -1.08, -0.38]
    lantern_grip = None
    scroll_grip = None
    for ti, base_a in enumerate(tent_angles):
        pts = []
        n_j = 8
        for j in range(n_j):
            u = j / (n_j - 1)
            if ti == 0:
                # Front-right main tentacle raises high forward (+Z/+X) to clutch the broken storm lantern!
                r = 0.92 + u * 1.58
                a = base_a - u * 0.15
                y = -0.18 - math.sin(u * 1.8) * 0.45 + (u ** 1.8) * 1.68
            elif ti == 5:
                # Front-left tentacle curls forward around drowned archive scrolls
                r = 0.92 + u * 1.52
                a = base_a + u * 0.22
                y = -0.18 - math.sin(u * 2.2) * 0.85 + u * 0.35
            else:
                r = 0.95 + u * 1.68
                a = base_a + math.sin(u * 3.4 + ti) * 0.26
                y = -0.18 - u * 1.48 + math.sin(u * 4.2) * 0.34
            pts.append(Vector((math.sin(a) * r, y, -0.08 + math.cos(a) * r)))

        if ti == 0:
            lantern_grip = pts[-1]
        elif ti == 5:
            scroll_grip = pts[-2]

        for j in range(n_j - 1):
            u = j / (n_j - 1)
            seg_vec = pts[j + 1] - pts[j]
            seg_len = seg_vec.length
            r0 = 0.26 * (1.0 - u * 0.58)
            r1 = 0.26 * (1.0 - (u + 1 / n_j) * 0.58)
            mid = (pts[j] + pts[j + 1]) * 0.5
            s_mat = sb.aim_matrix(mid, seg_vec)
            sb.prism_frustum((0, 0, 0), r0, r1, seg_len * 0.94, "copper" if j % 2 == 0 else "iron", "metal", sides=6, bevel=0.015, matrix=s_mat)
            # Spherical brass hydraulic joint & underside suction cup ring
            sb.prism_frustum(pts[j], r0 * 1.12, r0 * 1.05, r0 * 1.1, "brass", "metal", sides=6, bevel=0.015)
            if j in (2, 4, 5):
                inward = Vector((-pts[j].x, -0.35, -pts[j].z)).normalized()
                cup_mat = sb.aim_matrix(pts[j] + inward * (r0 * 0.95), inward)
                sb.prism_frustum((0, 0, 0), r0 * 0.42, r0 * 0.65, 0.10, "brass_bright", "metal", sides=6, matrix=cup_mat)

    # 3. Shattered Hexagonal Storm Lantern suspended from Front-Right Tentacle (`lantern_grip`)
    lg = lantern_grip or Vector((1.15, 1.05, 2.12))
    for cl in range(3):
        sb.torus_ring((lg.x, lg.y - 0.12 - cl * 0.18, lg.z), 0.08, 0.026, "iron_dark", "metal", seg_major=10, seg_minor=5, rotation=(math.pi * 0.5, cl * 1.2, 0))
    l_mat = sb.xform((lg.x, lg.y - 1.05, lg.z), (0.16, 0.25, -0.18))
    sb.prism_frustum((0, 0, 0), 0.48, 0.54, 0.16, "iron_dark", "metal", sides=6, bevel=0.02, matrix=l_mat @ sb.xform((0, -0.44, 0)))
    sb.prism_frustum((0, 0, 0), 0.56, 0.18, 0.36, "copper_warm", "metal", sides=6, bevel=0.02, matrix=l_mat @ sb.xform((0, 0.48, 0)))
    for corner in range(6):
        ca = TAU * corner / 6
        sb.prism_frustum((0, 0, 0), 0.035, 0.035, 0.82, "iron", "metal", sides=5, matrix=l_mat @ sb.xform((math.cos(ca) * 0.44, 0.0, math.sin(ca) * 0.44)))
    # Flickering amber/cyan fog flame + cracked crystal panes inside storm lantern
    sb.crystal_shard((0, 0, 0), 0.24, 0.58, "ember_amber", "ember", sides=6, matrix=l_mat @ sb.xform((0, -0.28, 0)))
    for pn in (0, 2, 4):
        pa = TAU * pn / 6 + math.pi / 6
        sb.simple_box((0, 0, 0), (0.36, 0.62, 0.04), "crys_ice", "crystal", matrix=l_mat @ sb.xform((math.cos(pa) * 0.38, -0.04, math.sin(pa) * 0.38), (0, -pa + math.pi * 0.5, 0.08)))

    # 4. Drowned Wood-Roller Manual Scrolls clutched in Front-Left Tentacle (`scroll_grip`)
    sg = scroll_grip or Vector((-1.15, -0.75, 1.85))
    for sc_i, rot_s in enumerate(((0.4, 0.3, 0.7), (-0.3, -0.4, 1.1))):
        sc_m = sb.xform(sg + Vector((sc_i * 0.24, -sc_i * 0.22, 0.12)), rot_s)
        sb.prism_frustum((0, 0, 0), 0.07, 0.07, 1.18, "walnut", "timber", sides=8, matrix=sc_m)
        sb.prism_frustum((0, 0, 0), 0.20, 0.20, 0.86, "cloth_cream", "cloth", sides=10, matrix=sc_m)
        sb.torus_ring((0, 0, 0), 0.21, 0.03, "cloth_crimson", "cloth", seg_major=12, seg_minor=5, matrix=sc_m)

    for i in range(6):
        a = (i + .5) * TAU / 6
        y, r = (.83, 1.26) if i % 2 else (.29, 1.29)
        service_module(sb, (r * math.sin(a), y, -.08 + r * math.cos(a)), (-.10, a, 0),
                       .20, "bronze", "gear" if i % 2 else "sight")
    for i in range(4):
        a = (i + .5) * TAU / 4
        service_module(sb, (.89 * math.sin(a), 1.65, -.08 + .94 * math.cos(a)), (-.62, a, .12),
                       .18, "copper_warm", "gear")
    return finish_boss(sb)


def build_boss_3():
    """boss3: Shortcut Abacus Golem (Basalt & brass abacus titan, golden abacus bead ribcage, broken sundial shield, chiseled stone fist)."""
    rng = random.Random(9003)
    sb = SceneBuilder("boss3", ray_limit=0.95, sky_limit=2.6, cache_grid=48.0)

    # 1. Chiseled Basalt & Obsidian Golem Torso + Floating Pedestal Pelvis
    sb.prism_frustum((0.0, -1.55, -0.05), 0.42, 1.08, 1.05, "basalt_dark", "stone", sides=7, bevel=0.06)
    sb.torus_ring((0.0, -0.96, -0.05), 1.12, 0.09, "brass", "metal", seg_major=16, seg_minor=6)
    # Massive basalt backplate, shoulder crags & side ribs framing the central abacus chest
    sb.chamfer_box((0.0, 0.18, -0.46), (2.25, 2.05, 0.78), "basalt", "stone", bevel=0.08)
    for cr_i, (cx_o, cy_o, cz_o, sx, sy, sz) in enumerate([
        (-1.18, 0.92, -0.15, 0.88, 0.95, 1.12),
        (1.18, 0.92, -0.15, 0.88, 0.95, 1.12),
        (-0.85, 1.48, -0.35, 0.65, 0.72, 0.75),
        (0.85, 1.48, -0.35, 0.65, 0.72, 0.75),
        (0.0, 0.35, -0.95, 1.35, 1.55, 0.52),
    ]):
        sb.chamfer_box((cx_o, cy_o, cz_o), (sx, sy, sz), "obsidian" if cr_i % 2 else "granite_cool", "stone", bevel=0.06)
        sb.crystal_shard((cx_o * 0.9, cy_o + 0.42, cz_o - 0.15), 0.15, 0.46, "crys_amber", "crystal", sides=5, rotation=(-0.2, cr_i, 0))

    # 2. Chest Inlaid Walnut & Brass 5-Rod Abacus Ribcage with 30 Scrambled Golden Beads (+Z front)!
    ab_z = 0.24
    # Heavy walnut & brass outer abacus frame + upper heaven-deck divider bar
    sb.chamfer_box((-0.94, 0.16, ab_z), (0.20, 1.86, 0.32), "walnut", "timber", bevel=0.03)
    sb.chamfer_box((0.94, 0.16, ab_z), (0.20, 1.86, 0.32), "walnut", "timber", bevel=0.03)
    sb.chamfer_box((0.0, 1.02, ab_z), (2.06, 0.20, 0.34), "walnut_dark", "timber", bevel=0.03)
    sb.chamfer_box((0.0, -0.70, ab_z), (2.06, 0.20, 0.34), "walnut_dark", "timber", bevel=0.03)
    sb.chamfer_box((0.0, 0.48, ab_z + 0.02), (1.82, 0.13, 0.30), "brass", "metal", bevel=0.02)
    # 4 corner brass L-brackets + 32 frame studs + 48 chiseled basalt masonry armor blocks & glowing tally runes!
    for sx in (-0.94, 0.94):
        for sy in (-0.70, 1.02):
            sb.chamfer_box((sx, sy, ab_z + 0.05), (0.30, 0.30, 0.30), "brass_bright", "metal", bevel=0.02)
            sb.hex_rivet((sx, sy, ab_z + 0.22), (0, 0, 1), 0.045, 0.045, "gold_gleam", "metal")
        for st_y in range(8):
            sb.hex_rivet((sx, -0.52 + st_y * 0.20, ab_z + 0.17), (0, 0, 1), 0.035, 0.035, "brass_bright", "metal")
    for st_x in range(9):
        for sy_b in (-0.70, 0.48, 1.02):
            sb.simple_box((-0.72 + st_x * 0.18, sy_b, ab_z + 0.18), (0.08, 0.08, 0.06), "gold_gleam", "metal")
    # Chiseled basalt back & flank masonry bricks + glowing shortcut-math rune inlays
    for row_b in range(6):
        by = -0.75 + row_b * 0.38
        for col_b in range(9):
            ba = math.pi * 0.46 + (col_b / 8.0) * math.pi * 1.08
            bx = math.sin(ba) * 1.28
            bz = -0.25 + math.cos(ba) * 0.88
            sb.simple_box((bx, by, bz), (0.42, 0.30, 0.24), "obsidian" if (row_b + col_b) % 2 else "basalt", "stone", rotation=(0, ba, 0), edge_wear=0.85)
            if (row_b + col_b) % 4 == 0:
                sb.simple_box((bx * 1.06, by, bz * 1.06), (0.24, 0.06, 0.08), "ember_amber" if row_b % 2 else "rune_violet", "ember", rotation=(0, ba, 0.3))
    for waist_i in range(18):
        wa = TAU * waist_i / 18
        sb.simple_box((math.cos(wa) * 1.18, -0.96, -0.05 + math.sin(wa) * 1.18), (0.24, 0.22, 0.14), "granite_cool" if waist_i % 2 else "brass", "stone" if waist_i % 2 else "metal", rotation=(0, -wa + math.pi * 0.5, 0))

    # 5 vertical brass abacus rods + 30 bicone turned golden abacus beads (some glowing shortcut-glitched!)
    bead_prof = [
        (-0.085, 0.07, 0.07, 0.6),
        (0.0, 0.165, 0.165, 1.0),
        (0.085, 0.07, 0.07, 0.6),
    ]
    for rod in range(5):
        rx = -0.64 + rod * 0.32
        sb.prism_frustum((rx, 0.16, ab_z), 0.036, 0.036, 1.56, "brass", "metal", sides=8)
        # 2 upper deck beads + 4 lower deck beads scattered wildly to show skipped math steps
        y_slots = [
            0.66 + (rod % 2) * 0.16,
            0.85 + ((rod + 1) % 2) * 0.06,
            -0.52 + (rod % 3) * 0.05,
            -0.31 + ((rod + 1) % 2) * 0.07,
            -0.06 + (rod % 2) * 0.09,
            0.22 + ((rod + 2) % 3) * 0.06,
        ]
        for b_idx, by in enumerate(y_slots):
            glitched = (rod + b_idx) % 7 == 0
            b_mat = sb.xform((rx, by, ab_z + (0.04 if glitched else 0.0)), (0, 0, rng.uniform(-0.18, 0.18) if glitched else 0))
            sb.lathe_part(
                bead_prof,
                "ember_core" if glitched else ("gold_gleam" if b_idx % 2 == 0 else "brass_bright"),
                "ember" if glitched else "metal",
                matrix=b_mat, steps=12, smooth=False,
            )

    # 3. Monolithic Chiseled Stone Head with Broken Brass Set-Square Horns & Glowing Slit Visor
    sb.chamfer_box((0.0, 1.68, -0.04), (0.96, 0.88, 0.88), "basalt", "stone", bevel=0.07)
    sb.chamfer_box((0.0, 1.68, 0.40), (0.76, 0.18, 0.14), "ember_amber", "ember", bevel=0.02)
    sb.simple_box((0.0, 2.04, 0.40), (0.92, 0.12, 0.18), "brass", "metal")
    for side in (-1, 1):
        sb.simple_box((side * 0.56, 2.18, -0.02), (0.14, 0.72, 0.24), "brass_bright", "metal", rotation=(0, 0, -side * 0.36))

    # 4. Left Arm (-X): Cracked Ancient Marble & Brass Sundial Buckler Shield
    l_sh = Vector((-1.58, 0.72, 0.05))
    l_wr = Vector((-1.62, 0.02, 1.18))
    sb.chamfer_box(l_sh.lerp(l_wr, 0.45), (0.56, 0.88, 0.56), "granite_cool", "stone", bevel=0.05, rotation=(0.65, 0, 0.22))
    sh_mat = sb.xform(l_wr, (0.15, -0.46, 0.12)) @ sb.xform((0, 0, 0), (math.pi * 0.5, 0, 0))
    # Sundial stone disc + outer brass ring + 11 numeral studs (missing broken wedge!) + bent brass gnomon blade
    for seg in range(10):
        sa = TAU * seg / 12 + 0.35
        sb.simple_box((0, 0, 0), (0.52, 0.22, 0.82), "marble_warm" if seg % 2 == 0 else "limestone", "stone", matrix=sh_mat @ sb.xform((math.cos(sa) * 0.62, 0, math.sin(sa) * 0.62), (0, -sa, 0)))
        sb.prism_frustum((0, 0, 0), 0.08, 0.07, 0.26, "brass_bright", "metal", sides=6, matrix=sh_mat @ sb.xform((math.cos(sa) * 0.96, 0.04, math.sin(sa) * 0.96)))
    sb.prism_frustum((0, 0, 0), 0.38, 0.34, 0.28, "brass", "metal", sides=10, matrix=sh_mat)
    # Protruding bent sundial gnomon fin
    sb.prism_frustum((0, 0, 0), 0.34, 0.03, 0.82, "gold_gleam", "metal", sides=4, matrix=sh_mat @ sb.xform((0.08, 0.42, -0.12), (0.22, 0.4, 0.18)))

    # 5. Right Arm (+X): Massive Chiseled Basalt & Brass-Banded Siege Fist clutching Broken Ledger Quill!
    r_sh = Vector((1.58, 0.72, 0.05))
    r_el = Vector((2.05, 0.08, 0.72))
    r_fs = Vector((1.55, -0.45, 1.65))
    sb.chamfer_box(r_sh.lerp(r_el, 0.5), (0.62, 0.96, 0.62), "basalt", "stone", bevel=0.06, rotation=(0.55, 0, -0.35))
    sb.torus_ring(r_el, 0.38, 0.07, "brass", "metal", seg_major=14, seg_minor=6, rotation=(0.5, 0, 0.3))
    sb.chamfer_box(r_fs, (0.98, 0.86, 1.06), "obsidian", "stone", bevel=0.08, rotation=(0.25, -0.25, -0.15))
    sb.torus_ring(r_fs, 0.58, 0.065, "brass_bright", "metal", seg_major=16, seg_minor=6, rotation=(1.1, -0.2, 0))
    # 4 segmented stone knuckle fingers + thumb + snapped brass fountain-pen nib spear
    for fg in range(4):
        sb.chamfer_box((r_fs.x - 0.34 + fg * 0.23, r_fs.y - 0.36, r_fs.z + 0.48), (0.20, 0.44, 0.32), "granite_cool", "stone", bevel=0.03, rotation=(0.4, 0, 0))
    sb.chamfer_box((r_fs.x - 0.56, r_fs.y - 0.08, r_fs.z + 0.34), (0.24, 0.42, 0.28), "granite_cool", "stone", bevel=0.03, rotation=(0.2, 0.4, 0.4))
    sb.prism_frustum((r_fs.x + 0.05, r_fs.y + 0.42, r_fs.z + 0.25), 0.09, 0.07, 1.75, "walnut", "timber", sides=8, rotation=(0.45, -0.15, 0.2))
    sb.prism_frustum((r_fs.x - 0.10, r_fs.y + 1.18, r_fs.z + 0.62), 0.13, 0.02, 0.55, "gold_gleam", "metal", sides=4, rotation=(0.45, -0.15, 0.2))

    for side in (-1, 1):
        for x, y, z, yaw, r, kind in (
            (1.21, .93, .42, .24, .27, "gear"), (.79, 1.48, -.03, .58, .21, "piston"),
            (1.15, -.25, -.33, 1.25, .25, "gear"), (.82, -.70, -.72, 2.27, .25, "gear"),
            (.44, .29, -1.23, 3.00, .25, "sight"),
        ):
            service_module(sb, (side * x, y, z), (0, side * yaw, side * -.14), r, "brass" if z > 0 else "iron", kind)
    return finish_boss(sb)


def build_boss_4():
    """boss4: Rusted Gear-Claw Boiler Crab (Layered riveted purple-iron carapace, 6 piston legs, twin 12-tooth giant brass gear claws, furnace eyes)."""
    sb = SceneBuilder("boss4", ray_limit=0.95, sky_limit=2.6, cache_grid=48.0)

    # 1. Heavy Layered Riveted Purple-Iron & Copper Steam-Boiler Carapace
    sb.lathe_part([
        (-0.72, 1.48, 1.15, 0.85),
        (-0.22, 1.98, 1.52, 0.9),
        (0.32, 1.92, 1.46, 0.9),
        (0.78, 1.32, 1.02, 0.95),
        (0.98, 0.56, 0.44, 0.9),
    ], "purple_iron", "metal", matrix=sb.xform((0.0, 0.18, -0.18)), steps=22, smooth=True)

    # 15 Overlapping Dorsal Armor Ridge Plates + 36 Perimeter Brass Rivets
    for row_i, (ry, rx_s, rz_s, n_pl) in enumerate((
        (0.88, 1.25, 0.95, 5),
        (0.52, 1.76, 1.34, 7),
        (0.12, 1.98, 1.48, 7),
    )):
        for pi in range(n_pl):
            u = (pi / max(1, n_pl - 1)) - 0.5
            ang = u * 2.45 + math.pi  # Wrap across dorsal & flank shell
            px = math.sin(ang) * rx_s
            pz = -0.18 + math.cos(ang) * rz_s
            pnt = "copper" if (pi + row_i) % 3 == 0 else ("purple_iron" if pi % 2 == 0 else "iron")
            p_mat = sb.xform((px, ry, pz), (-0.28 * math.cos(ang), ang, 0.28 * math.sin(ang)))
            sb.chamfer_box((0, 0, 0), (0.86, 0.18, 0.68), pnt, "metal", bevel=0.035, matrix=p_mat)
            for rv in (-0.26, 0.26):
                rp = p_mat @ Vector((rv, 0.10, 0.0))
                sb.hex_rivet(rp, (0, 1, 0), 0.045, 0.042, "brass_bright", "metal")

    # Twin Skewed Boiler Smokestacks, Brass Steam Whistle & Pressure Gauge on Dorsal Shell
    for side in (-1, 1):
        st_mat = sb.xform((side * 0.68, 1.38, -0.58), (-0.22, 0.0, -side * 0.20))
        sb.prism_frustum((0, 0, 0), 0.26, 0.22, 1.15, "copper_warm", "metal", sides=12, bevel=0.02, matrix=st_mat)
        sb.torus_ring((0, 0, 0), 0.27, 0.055, "brass_bright", "metal", seg_major=14, seg_minor=6, matrix=st_mat @ sb.xform((0, 0.54, 0)))
        sb.prism_frustum((0, 0, 0), 0.16, 0.18, 0.12, "ember_hot", "ember", sides=10, matrix=st_mat @ sb.xform((0, 0.56, 0)))
    sb.prism_frustum((0.0, 1.28, 0.22), 0.30, 0.28, 0.14, "brass_bright", "metal", sides=14, rotation=(0.65, 0, 0))
    sb.prism_frustum((0.0, 1.31, 0.26), 0.22, 0.22, 0.10, "cloth_cream", "cloth", sides=12, rotation=(0.65, 0, 0))

    # 2. Blazing Furnace Eyestalks & Forged-Iron Boiler Grate Maw facing +Z!
    for side in (-1, 1):
        eb = Vector((side * 0.62, 0.66, 0.92))
        et = Vector((side * 0.82, 1.18, 1.42))
        sb.pipe_sweep([eb, et], 0.13, "copper", "metal", sides=8)
        e_mat = sb.xform(et, (math.pi * 0.42, -side * 0.18, 0.0))
        sb.prism_frustum((0, 0, 0), 0.34, 0.30, 0.26, "brass_bright", "metal", sides=12, bevel=0.03, matrix=e_mat)
        sb.prism_frustum((0, 0, 0), 0.25, 0.22, 0.16, "ember_core", "ember", sides=10, matrix=e_mat @ sb.xform((0, 0.14, 0)))
        sb.crystal_shard((0, 0, 0), 0.16, 0.28, "crys_amber", "crystal", sides=8, matrix=e_mat @ sb.xform((0, 0.16, 0)))

    # Iron furnace-grate crab mouth glowing with boiler coals
    sb.chamfer_box((0.0, -0.06, 1.22), (1.42, 0.56, 0.32), "iron_dark", "metal", bevel=0.04)
    sb.simple_box((0.0, -0.06, 1.26), (1.18, 0.36, 0.28), "ember_hot", "ember")
    for gr in range(6):
        sb.simple_box((-0.50 + gr * 0.20, -0.06, 1.36), (0.065, 0.42, 0.14), "brass", "metal")

    # 3. Six Articulated Hydraulic Piston Crab Legs (3 per side)
    for side in (-1, 1):
        for li, z_off in enumerate((0.42, -0.18, -0.78)):
            hip = Vector((side * 1.56, -0.18, z_off))
            knee = Vector((side * 2.38, 0.22 - li * 0.08, z_off + (0.28 - li * 0.28)))
            ankle = Vector((side * 2.66, -0.86, z_off + (0.36 - li * 0.34)))
            tip = Vector((side * 2.36, -1.72, z_off + (0.40 - li * 0.36)))

            sb.prism_frustum(hip, 0.22, 0.22, 0.28, "brass", "metal", sides=8, rotation=(0, 0, math.pi * 0.5))
            sb.pipe_sweep([hip, knee], 0.13, "purple_iron", "metal", sides=7)
            # Parallel brass hydraulic piston cylinder
            sb.pipe_sweep([hip + Vector((0, -0.16, 0)), knee + Vector((0, -0.14, 0))], 0.065, "brass_bright", "metal", sides=6)
            sb.prism_frustum(knee, 0.19, 0.19, 0.26, "copper_warm", "metal", sides=8, rotation=(0, 0, math.pi * 0.5))
            sb.pipe_sweep([knee, ankle], 0.11, "iron", "metal", sides=7)
            # Tapered spiked iron crab tarsus claw
            d_vec = tip - ankle
            sb.prism_frustum((ankle + tip) * 0.5, 0.13, 0.02, d_vec.length, "brass", "metal", sides=6, matrix=sb.aim_matrix((ankle + tip) * 0.5, d_vec))

    # 4. Pair of 12-Tooth Giant Brass Gear Pincer Claws thrust forward (+Z)!
    for side in (-1, 1):
        sh = Vector((side * 1.24, 0.02, 0.88))
        el = Vector((side * 1.92, -0.12, 1.56))
        cl_c = Vector((side * 1.32, -0.18, 2.22))
        sb.pipe_sweep([sh, el], 0.18, "copper", "metal", sides=8)
        sb.prism_frustum(el, 0.24, 0.24, 0.30, "brass", "metal", sides=10)
        sb.pipe_sweep([el, cl_c - Vector((0, 0, 0.35))], 0.17, "purple_iron", "metal", sides=8)

        # Horizontal/tilted 12-tooth giant machined brass gear wheel forming the main crushing claw!
        g_mat = sb.xform(cl_c, (math.pi * 0.38, -side * 0.28, side * 0.22))
        sb.gear_wheel(g_mat, teeth=12, r_inner=0.28, r_root=0.58, r_tip=0.78, thickness=0.24, paint="brass_bright", batch="metal")
        for gb_i in range(12):
            ga = TAU * gb_i / 12
            sb.hex_rivet(g_mat @ Vector((math.cos(ga) * 0.44, math.sin(ga) * 0.44, 0.13)), (0, 0, 1), 0.04, 0.04, "gold_gleam", "metal")
            if gb_i % 2 == 0:
                sb.simple_box((0, 0, 0), (0.30, 0.08, 0.20), "copper", "metal", matrix=g_mat @ sb.xform((math.cos(ga) * 0.42, math.sin(ga) * 0.42, 0.0), (0, 0, ga)))
        sb.prism_frustum((0, 0, 0), 0.32, 0.28, 0.34, "copper_warm", "metal", sides=10, matrix=g_mat @ sb.xform((0, 0, 0), (math.pi * 0.5, 0, 0)))
        sb.prism_frustum((0, 0, 0), 0.16, 0.14, 0.38, "ember_core", "ember", sides=8, matrix=g_mat @ sb.xform((0, 0, 0), (math.pi * 0.5, 0, 0)))
        # Opposing riveted iron pincer jaw clamping against the 12-tooth gear wheel!
        for jaw_s in (-1, 1):
            sb.chamfer_box(
                (0, 0, 0), (0.22, 0.72, 0.26), "iron_dark", "metal", bevel=0.03,
                matrix=g_mat @ sb.xform((-side * 0.42, 0.48 * jaw_s, 0.12), (0, 0, side * jaw_s * 0.45)),
            )

    # Ventral boiler belly plates, cooling pipes & 48 perimeter rivets under carapace
    for vb_i in range(24):
        va = TAU * vb_i / 24
        vx = math.sin(va) * 1.68
        vz = -0.18 + math.cos(va) * 1.28
        sb.simple_box((vx, -0.36, vz), (0.38, 0.20, 0.24), "iron_dark" if vb_i % 2 else "copper", "metal", rotation=(0, va, 0))
        sb.hex_rivet((vx * 1.04, -0.36, vz * 1.04), (math.sin(va), -0.2, math.cos(va)), 0.042, 0.04, "brass_bright", "metal")
    for fl_i in range(18):
        fa = TAU * fl_i / 18
        sb.hex_rivet((math.sin(fa) * 1.15, 0.96, -0.18 + math.cos(fa) * 0.88), (0, 1, 0), 0.045, 0.045, "gold_gleam", "metal")

    for side in (-1, 1):
        for i, zz in enumerate((.42, -.18, -.78)):
            service_module(sb, (side * 2.42, .22 - i * .08, zz + .44 - i * .28),
                           (.05, side * .42, side * -.23), .17, "copper", "gear")
        for x, y, z, tilt, yaw, rr, kind in (
            (.70, .86, -1.04, -.47, 2.64, .21, "sight"), (1.43, .33, -1.14, -.24, 2.07, .245, "gear"),
        ):
            service_module(sb, (side * x, y, z), (tilt, side * yaw, 0), rr, "purple_iron", kind)
    return finish_boss(sb)


# ==============================================================================
# MAIN BUILD & ES MODULE SERIALIZATION
# ==============================================================================
def main():
    islands_payload = {
        "island-6": build_island_6(),
        "clinic": build_clinic(),
        "forge": build_forge(),
    }
    bosses_payload = {
        "boss0": build_boss_0(),
        "boss1": build_boss_1(),
        "boss2": build_boss_2(),
        "boss3": build_boss_3(),
        "boss4": build_boss_4(),
    }

    out_path = Path(__file__).resolve().parents[1] / "game" / "src" / "assets" / "islands-6to8-glb.js"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="ascii", newline="\n") as stream:
        stream.write("// Generated by tools/gen-islands-6to8-glb.py with Blender 4.5.9.\n")
        stream.write("// Packed <3h3b3B vertices (position * 1024, normal * 127, 24-ray BVH AO vertex RGB) and Uint16 indices.\n")
        stream.write(f"export const POSITION_SCALE = {POSITION_SCALE};\n")
        stream.write("export const islands6To8 = " + json.dumps(islands_payload, separators=(",", ":")) + ";\n")
        stream.write("for (const k of Object.keys(islands6To8)) { islands6To8[k].batches = islands6To8[k].staticBatches; }\n")
        stream.write("export const bossGlbMeshes = " + json.dumps(bosses_payload, separators=(",", ":")) + ";\n")

    elapsed = time.perf_counter() - T_START
    size_kb = out_path.stat().st_size / 1024.0
    print(f"[gen-islands-6to8-glb] Wrote {out_path.name} ({size_kb:.1f} KiB) in {elapsed:.2f}s")


if __name__ == "__main__":
    main()
