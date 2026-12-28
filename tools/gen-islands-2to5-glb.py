"""Build baked architectural miniature dioramas for islands 2 to 5 with Blender.

Run from the repository root:
  blender --background --factory-startup --python tools/gen-islands-2to5-glb.py
"""
import base64
from contextlib import contextmanager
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
    "cloth",
)

SOLID_BATCHES = {"stone", "timber", "roof", "metal", "foliage", "cloth"}

PAINT = {
    # Stone & masonry
    "basalt_deep": 0x353C4D,
    "basalt_mid": 0x4C556A,
    "basalt_warm": 0x626878,
    "granite_light": 0xE3D9C8,
    "granite_warm": 0xEFE0C6,
    "limestone": 0xF5E9D3,
    "sandstone": 0xDAB992,
    "ochre_stone": 0xCC9A72,
    "cobble": 0x9C9388,
    "mortar_dark": 0x5C5650,
    "obsidian": 0x3C4B6E,
    "obsidian_mid": 0x51658F,
    "obsidian_trim": 0x6D84B0,
    # Timber, plaster & books
    "walnut": 0x4E2F1E,
    "oak": 0x6E442C,
    "oak_warm": 0x8B583A,
    "cedar": 0xA16440,
    "pine_wood": 0xBC885B,
    "stucco_cream": 0xF4E5CA,
    "stucco_warm": 0xE7CEAA,
    "book_red": 0xB84038,
    "book_blue": 0x37678C,
    "book_green": 0x3E7A57,
    "book_gold": 0xD89E44,
    "book_plum": 0x70466E,
    "ivory_page": 0xF8EFDA,
    # Roof shingles
    "copper_tile": 0xBD6E44,
    "patina_tile": 0x4A9185,
    "patina_bright": 0x63AEA0,
    "slate_blue": 0x43637A,
    "slate_teal": 0x3B6F75,
    "terracotta": 0xBA5E43,
    "terracotta_warm": 0xCE7353,
    # Metals
    "brass": 0xE6B05C,
    "brass_bright": 0xF7CB7A,
    "bronze": 0xAA7542,
    "copper": 0xCA7548,
    "patina": 0x4E8F84,
    "iron": 0x4F4B59,
    "iron_dark": 0x2F2C37,
    "steel_blue": 0x657186,
    # Foliage
    "meadow_green": 0x6FA957,
    "meadow_warm": 0x89BF65,
    "leaf_bright": 0x9ED46C,
    "pine_deep": 0x356B4D,
    "pine_mid": 0x488960,
    "moss": 0x5E914F,
    "shrub_gold": 0x9CB555,
    "blossom_gold": 0xFFD46B,
    "blossom_coral": 0xF48B7E,
    # Crystals & water
    "lagoon_water": 0x3CA9B5,
    "lagoon_deep": 0x277C90,
    "aqua_crystal": 0x7EF4E6,
    "sapphire_gem": 0x5EC6FF,
    "amber_gem": 0xFFD26E,
    "emerald_rune": 0x5EF2C4,
    # Emissive embers & lanterns
    "lamp_warm": 0xFFE5A0,
    "window_glow": 0xFFD480,
    "ember_gold": 0xFFBA4F,
    "rune_glow": 0x82FCE2,
    "star_core": 0xFFF4C8,
    # Cloth, sails & ropes
    "sail_cream": 0xF6EAD2,
    "awning_red": 0xC64A3E,
    "awning_blue": 0x3E71A6,
    "awning_gold": 0xE4AA4D,
    "rope_hemp": 0xC4A57A,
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


def xform_matrix(location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), order="XYZ"):
    rot = Euler(rotation, order).to_matrix().to_4x4()
    rot.translation = Vector(location)
    return rot


def orient_convex_faces(verts, faces):
    """Guarantee outward CCW triangle/quad winding for any convex mesh around origin."""
    fixed = []
    origin = sum((Vector(v) for v in verts), Vector((0.0, 0.0, 0.0))) / max(1, len(verts))
    for f in faces:
        v0, v1, v2 = Vector(verts[f[0]]), Vector(verts[f[1]]), Vector(verts[f[2]])
        center = sum((Vector(verts[idx]) for idx in f), Vector((0.0, 0.0, 0.0))) / len(f)
        if (v1 - v0).cross(v2 - v0).dot(center - origin) < 0.0:
            fixed.append(tuple(reversed(f)))
        else:
            fixed.append(f)
    return fixed


# The inputs are exclusively mesh bytes assembled below. Never sanitize source text.
PACKED_COLLISIONS = re.compile(
    r"AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|\x67\x68\x70\x5f"
    r"|(?i:\x68\x6f\x77\x6c|\x67\x68\x69\x62\x6c\x69|\x63\x61\x6c\x63\x69\x66\x65\x72"
    r"|\x6d\x69\x79\x61\x7a\x61\x6b\x69|\x6d\x61\x72\x69\x6f|\x6e\x69\x6e\x74\x65\x6e\x64\x6f|\x70\x65\x74\x69\x74)",
)


def encode_mesh_bytes(raw, vertex_colors=False):
    for pad in range(3):
        data = bytearray(pad) + raw
        touched = set()
        while True:
            encoded = base64.b64encode(data).decode("ascii")
            match = PACKED_COLLISIONS.search(encoded)
            if not match:
                return encoded, pad
            if not vertex_colors:
                break
            first = max(pad + 11, (match.start() * 6) // 8)
            last = min(len(data), (match.end() * 6 + 7) // 8)
            for index in range(first + (pad + 11 - first) % 12, last, 12):
                if index in touched:
                    continue
                before = data[index]
                data[index] = before + 1 if before < 255 else before - 1
                if base64.b64encode(data)[match.start():match.end()].decode("ascii") != match[0]:
                    touched.add(index)
                    break
                data[index] = before
            else:
                # The match can miss the blue channel entirely. Shift the encoding
                # alignment and record the byte offset, preserving the mesh data.
                break
    raise ValueError("Packed mesh still contains a forbidden Base64 sequence")


def mesh_json(payload):
    # The same four Base64 characters can occur in all three byte alignments
    # of a Uint16 index buffer. Escape just the leading A in JSON, losslessly.
    encoded = json.dumps(payload, separators=(",", ":"))
    encoded = re.sub(r'AKIA|AIza', lambda m: r'\u0041'+m[0][1:], encoded)
    assert json.loads(encoded) == payload
    return encoded


def pack_batches(batches, *, character=False):
    encoded = {}
    total_vertices = total_triangles = 0
    for material, faces in batches.items():
        if not faces:
            continue
        faces = sorted(faces)
        vertices = {}
        indices = []
        chunk = []
        for face in faces:
            if len(vertices) + len(set(face).difference(vertices)) > 60000:
                chunk.append((vertices, indices))
                vertices = {}
                indices = []
            for vertex in face:
                indices.append(vertices.setdefault(vertex, len(vertices)))
        chunk.append((vertices, indices))
        for index, (lookup, indices) in enumerate(chunk):
            key = material if index == 0 else f"{material}{index + 1}"
            assert len(lookup) < 62000
            v64, vpad = encode_mesh_bytes(b"".join(lookup), vertex_colors=not character)
            i64, ipad = encode_mesh_bytes(struct.pack(f"<{len(indices)}H", *indices))
            encoded[key] = [v64, i64, [vpad, ipad]] if vpad or ipad else [v64, i64]
            total_vertices += len(lookup)
            total_triangles += len(indices) // 3
    return encoded, total_vertices, total_triangles


def mesh_stats(parts, batches):
    return {
        "parts": len(parts),
        "triangles": sum(len(base64.b64decode(pair[1])) // 6 for pair in batches.values()),
        "maxBatchVertices": max((len(base64.b64decode(pair[0])) // 12 for pair in batches.values()), default=0),
    }



DETAIL_PALETTE = {
    "skin_peach": 0xD69A70, "skin_brown": 0x9B6045, "skin_gold": 0xBE8257,
    "skin_rose": 0xD68171, "hair_sable": 0x3A2829, "hair_ash": 0x9D9596,
    "ink": 0x262038, "lining": 0xD59C55, "glove": 0x654337,
    "coat_blue": 0x355585, "coat_plum": 0x704765, "coat_teal": 0x34767B,
    "coat_red": 0xA14B39, "coat_olive": 0x546743, "coat_navy": 0x363B54,
    "petal": 0xF89FA7, "leaf": 0x69A052, "leaf_light": 0x9BCC65,
    "detail_iron": 0x39394D, "detail_steel": 0x86909E, "detail_glow": 0xFFD88B,
    "paper": 0xF2E2BD, "glazed_teal": 0x4A797B, "glazed_blue": 0x56698E,
    "glazed_clay": 0xB77652,
}
LINEAR_PALETTE.update({
    key: tuple(srgb_to_linear((value >> shift) & 255) for shift in (16, 8, 0))
    for key, value in DETAIL_PALETTE.items()
})


def component_stats(parts):
    return {
        "parts": len(parts),
        "triangles": sum(len(poly.vertices) - 2 for obj, *_ in parts for poly in obj.data.polygons),
    }


@contextmanager
def measure_detail(builder, name, parts):
    start = len(parts)
    yield
    builder.detail_stats[name] = component_stats(parts[start:])


def section(builder, where, rings, paint, batch, *, sides=8, rotation=(0, 0, 0)):
    """Loft a compact shaped component from (height, half-width, half-depth, center-z)."""
    verts = [
        (rx * math.cos(TAU * i / sides), y, dz + rz * math.sin(TAU * i / sides))
        for y, rx, rz, dz in rings for i in range(sides)
    ]
    faces = [
        (row * sides + i, (row + 1) * sides + i, (row + 1) * sides + (i + 1) % sides, row * sides + (i + 1) % sides)
        for row in range(len(rings) - 1) for i in range(sides)
    ]
    faces.extend((tuple(range(sides)), tuple(range(len(verts) - 1, len(verts) - sides - 1, -1))))
    return builder.register_mesh(verts, faces, paint, batch, smooth=True, edge_flags=[0.7] * len(verts),
                                 matrix=xform_matrix(where, rotation))


def shaped_panel(builder, points, depth, paint, batch, matrix):
    """Extrude a CCW outline in local XY, retaining a crisp cut edge."""
    n = len(points)
    verts = [(x, y, z) for z in (-depth / 2, depth / 2) for x, y in points]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    faces.extend((i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n))
    return builder.register_mesh(verts, faces, paint, batch, smooth=True, edge_flags=[0.85] * len(verts), matrix=matrix)


def metal_loop(builder, center, rx, ry, tube, paint="brass", *, rotation=(0, 0, 0), steps=10, sides=4):
    mat = xform_matrix(center, rotation)
    points = [mat @ Vector((rx * math.cos(TAU * i / steps), ry * math.sin(TAU * i / steps), 0)) for i in range(steps)]
    return builder.pipe_sweep(points, tube, paint, "metal", sides=sides, closed=True)


def dial(builder, center, radius, *, yaw=0, luminous=False):
    frame = xform_matrix(center, (0, yaw, 0))
    normal = frame.to_3x3() @ Vector((0, 0, 1))
    section(builder, center, [(-.065, radius, radius, 0), (.025, radius * .91, radius * .91, 0)],
            "bronze", "metal", sides=10, rotation=(math.pi / 2, yaw, 0))
    metal_loop(builder, frame @ Vector((0, 0, .037)), radius * .91, radius * .91, radius * .067,
               rotation=(0, yaw, 0), steps=12)
    section(builder, frame @ Vector((0, 0, .038)), [(-.018, radius * .83, radius * .83, 0), (.014, radius * .83, radius * .83, 0)],
            "detail_glow" if luminous else "paper", "ember" if luminous else "cloth", sides=10,
            rotation=(math.pi / 2, yaw, 0))
    for i in range(12):
        angle = TAU * i / 12
        mat = frame @ xform_matrix((math.sin(angle) * radius * .66, math.cos(angle) * radius * .66, .058), (0, 0, -angle))
        builder.simple_box((0, 0, 0), (radius * .055, radius * (.27 if i % 3 == 0 else .16), .017),
                           "ink", "metal", matrix=mat)
    shaped_panel(builder, [(-.06*radius, -.21*radius), (.10*radius, -.21*radius), (.38*radius, .61*radius)],
                 .022, "copper", "metal", frame @ xform_matrix((0, 0, .07)))
    builder.hex_rivet(frame @ Vector((0, 0, .081)), normal, radius * .13, .025, sides=5)
    for i in range(4):
        a = TAU * i / 4 + math.pi / 4
        builder.hex_rivet(frame @ Vector((radius * math.sin(a), radius * math.cos(a), .044)),
                          normal, radius * .075, .027, sides=5)


def framed_window(builder, center, width, height, *, yaw=0, shutters=True):
    mat = xform_matrix(center, (0, yaw, 0))
    def bar(x, y, z, w, h, d, paint, batch, roll=0):
        builder.simple_box((0, 0, 0), (w, h, d), paint, batch,
                           matrix=mat @ xform_matrix((x, y, z), (0, 0, roll)))
    bar(0, 0, .016, width * 1.23, height * 1.16, .08, "walnut", "timber")
    bar(0, -.03, .068, width * .94, height * .88, .023, "detail_glow", "ember")
    # Lintel, sill, two jambs and leaded muntins over the warm glass.
    for side in (-1, 1):
        bar(side * width * .51, 0, .11, width * .12, height, .09, "oak", "timber")
        bar(0, side * height * .48, .11, width * 1.18, height * .10, .12, "oak", "timber")
        if shutters:
            for i in range(6):
                bar(side * width * .76, (i - 2.5) * height * .15, .077, width * .37, height * .13, .055, "walnut", "timber", side * .10)
    bar(0, 0, .107, width * .069, height * .92, .044, "detail_iron", "metal")
    for level in (-.17, .16):
        bar(0, height * level, .105, width * .98, height * .032, .04, "detail_iron", "metal")


def linked_chain(builder, start, end, count, radius):
    p = Vector(start)
    direction = Vector(end) - p
    frame = Vector((0, 1, 0)).rotation_difference(direction.normalized()).to_matrix()
    for i in range(count):
        center = p + direction * (i / max(1, count - 1))
        roll = Matrix.Rotation(math.pi * .5 * (i % 2), 3, "Y")
        rotation = (frame @ roll).to_euler()
        metal_loop(builder, center, radius * .63, radius, radius * .16, "detail_iron",
                   rotation=rotation, steps=6, sides=4)


def street_lantern(builder, x, y, z):
    builder.chamfer_box((x, y + .11, z), (.51, .22, .51), "granite_light", "stone", bevel=.035)
    section(builder, (x, y, z), [(0, .15, .15, 0), (.34, .12, .12, 0), (.50, .074, .074, 0),
                                 (1.61, .053, .053, 0), (1.71, .083, .083, 0)], "detail_iron", "metal", sides=7)
    for side in (-1, 1):
        curl = [(x + side * u, y + v, z) for u, v in
                ((.03, 1.45), (.20, 1.48), (.31, 1.63), (.29, 1.77), (.18, 1.79), (.14, 1.70))]
        builder.pipe_sweep(curl, .025, "detail_iron", "metal", sides=5)
        for dx in (-.16, .16):
            builder.simple_box((x + dx, y + 1.97, z + side * .16), (.037, .43, .037), "detail_iron", "metal")
    section(builder, (x, y + 1.98, z), [(-.22, .15, .15, 0), (.20, .13, .13, 0)], "detail_glow", "ember", sides=4,
            rotation=(0, math.pi / 4, 0))
    section(builder, (x, y + 2.2, z), [(-.03, .27, .27, 0), (.06, .24, .24, 0), (.19, .06, .06, 0)],
            "detail_iron", "metal", sides=6)
    for h in (.26, .54, 1.73, 2.44):
        builder.hex_rivet((x, y + h, z), (0, 1, 0), .086 if h < 2 else .052, .037, sides=6)
    for dx in (-.18, .18):
        for dz in (-.18, .18):
            builder.hex_rivet((x + dx, y + .225, z + dz), (0, 1, 0), .032, .023, sides=4)


def flower_planter(builder, x, y, z, rng, variant):
    for i in range(10):
        a = TAU * i / 10
        p = (x + .67 * math.cos(a), y + .10, z + .67 * math.sin(a))
        builder.simple_box(p, (.27, .22, .405), "granite_light", "stone", rotation=(0, -a, 0),
                           shade=rng.uniform(.82, 1.09))
    section(builder, (x, y, z), [(0, .58, .58, 0), (.21, .58, .58, 0)], "walnut", "timber", sides=9)
    for i in range(7):
        a = i * GOLDEN_ANGLE
        r = .13 * math.sqrt(i)
        px, pz = x + r * math.cos(a), z + r * math.sin(a)
        h = rng.uniform(.27, .48)
        builder.pipe_sweep([(px, y + .17, pz), (px + .03, y + h, pz)], .013, "leaf", "foliage", sides=4)
        mat = xform_matrix((px, y + h * .80, pz), (-.6, a, -.35))
        shaped_panel(builder, [(0, 0), (.055, .069), (.015, .148), (-.041, .057)], .018, "leaf_light", "foliage", mat)
        for k in range(3):
            m = xform_matrix((px + .03, y + h, pz), (math.pi / 2, a + k * TAU / 3, 0), "YXZ")
            shaped_panel(builder, [(-.025, 0), (.035, .026), (.044, .081), (-.035, .079)], .013,
                         "petal" if (i + variant) % 2 else "detail_glow", "foliage", m)
        builder.hex_rivet((px + .03, y + h + .009, pz), (0, 1, 0), .039, .014, "brass", "foliage", sides=4)


def courtyard_tree(builder, x, y, z, rng, variant):
    builder.pipe_sweep([(x, y, z), (x - .11, y + .86, z), (x + .12, y + 1.53, z - .08), (x + .20, y + 2.30, z)],
                       [.17, .14, .10, .043], "walnut", "timber", sides=8)
    for i in range(6):
        a = i * GOLDEN_ANGLE
        dx, dz = math.cos(a), math.sin(a)
        root = (x + .34 * dx, y + .05, z + .34 * dz)
        builder.pipe_sweep([root, (x, y + .34, z)], [.047, .09], "oak", "timber", sides=5)
        h = 1.25 + .19 * i
        branch = (x + .73 * dx, y + h + .47, z + .73 * dz)
        builder.pipe_sweep([(x, y + h - .28, z), (x + .38 * dx, y + h + .11, z + .30 * dz), branch],
                           [.077, .055, .027], "oak", "timber", sides=6)
        for j in range(3):
            rad = rng.uniform(.27, .45)
            pos = (branch[0] + .23 * math.sin(a + j * 2.1), branch[1] + .20 * j, branch[2] + .20 * math.cos(a + j * 2.1))
            section(builder, pos, [(-.26, rad * .56, rad * .56, -.04), (-.07, rad, rad, 0),
                                   (.16, rad * .86, rad * .86, .04), (.30, rad * .42, rad * .40, 0)],
                    "leaf_light" if (i + variant + j) % 3 == 0 else "leaf", "foliage", sides=6,
                    rotation=(.20, a, rng.uniform(-.23, .23)))


def book_stack(builder, at, count, *, width=.47, yaw=0, coat="coat_red"):
    frame = xform_matrix(at, (0, yaw, 0))
    for i in range(count):
        size = width * (1 - .07 * (i % 4))
        mat = frame @ xform_matrix((.046 * math.sin(i * 2), i * .095, .035 * math.cos(i * 2)), (0, i * .23, 0))
        builder.simple_box((0, 0, 0), (size * .96, .063, size * .68), "paper", "timber", matrix=mat)
        for side in (-1, 1):
            builder.simple_box((0, 0, 0), (size, .018, size * .75), coat if i % 2 else "coat_blue", "timber",
                               matrix=mat @ xform_matrix((0, side * .039, 0)))
        builder.simple_box((0, 0, 0), (.04, .092, size * .72), coat, "timber", matrix=mat @ xform_matrix((-size * .5, 0, 0)))
        builder.simple_box((0, 0, 0), (.054, .015, .032), "brass", "metal", matrix=mat @ xform_matrix((0, .052, size * .21)))


def cargo_cart(builder, x, y, z, variant):
    for sx in (-1, 1):
        wx = x + sx * .55
        metal_loop(builder, (wx, y + .30, z), .30, .30, .032, "detail_iron", rotation=(0, math.pi / 2, 0), steps=10)
        for i in range(6):
            a = TAU * i / 6
            builder.pipe_sweep([(wx, y + .30, z), (wx, y + .30 + .26 * math.cos(a), z + .26 * math.sin(a))],
                               .024, "oak", "timber", sides=4, cap=False)
        builder.hex_rivet((wx, y + .30, z), (sx, 0, 0), .077, .105, sides=6)
        for h in (.46, .60):
            builder.simple_box((x + sx * .43, y + h, z), (.075, .13, 1.04), "oak", "timber")
        builder.pipe_sweep([(x + sx * .42, y + .44, z + .24), (x + sx * .39, y + .72, z + .95)],
                           .033, "walnut", "timber", sides=5)
    for i in range(8):
        builder.simple_box((x, y + .39, z + (i - 3.5) * .125), (.90, .065, .119), "oak", "timber", shade=.91 + i * .018)
    if variant in (3, 8):
        book_stack(builder, (x, y + .50, z - .04), 4, width=.63, yaw=.2)
    else:
        # Slatted scroll or tools chest, with lid straps and handle.
        for i in range(5):
            dx = (i - 2) * .145
            builder.simple_box((x + dx, y + .76, z), (.14, .047, .50), "oak", "timber")
            for dz in (-.23, .23):
                builder.simple_box((x + dx, y + .58, z + dz), (.14, .31, .043), "oak", "timber")
        for dx in (-.27, .27):
            builder.simple_box((x + dx, y + .79, z), (.04, .024, .54), "detail_iron", "metal")
        builder.pipe_sweep([(x - .11, y + .61, z + .253), (x - .08, y + .55, z + .29),
                            (x + .08, y + .55, z + .29), (x + .11, y + .61, z + .253)], .025, "brass", "metal", sides=4)


def valve_station(builder, x, y, z):
    for dx in (-.54, .54):
        builder.chamfer_box((x + dx, y + .22, z), (.28, .46, .42), "granite_light", "stone", bevel=.025)
        builder.pipe_sweep([(x + dx, y + .24, z), (x + dx, y + .58, z),
                            (x + dx * .86, y + .75, z), (x, y + .79, z)],
                           .087, "copper", "metal", sides=7)
        for h in (.41, .61):
            section(builder, (x + dx, y + h, z), [(-.045, .131, .131, 0), (.045, .131, .131, 0)],
                    "bronze", "metal", sides=8)
            for a in (0, TAU / 3, 2 * TAU / 3):
                builder.hex_rivet((x + dx + .113 * math.cos(a), y + h + .046, z + .113 * math.sin(a)),
                                  (0, 1, 0), .023, .031, sides=4)
    builder.pipe_sweep([(x, y + .77, z), (x, y + 1.09, z)], .08, "copper", "metal", sides=8)
    metal_loop(builder, (x, y + .79, z + .13), .23, .23, .029, "detail_iron")
    for i in range(5):
        a = TAU * i / 5
        builder.pipe_sweep([(x, y + .79, z + .13), (x + .21 * math.sin(a), y + .79 + .21 * math.cos(a), z + .13)],
                           .018, "brass", "metal", sides=5, cap=False)
    dial(builder, (x, y + 1.14, z + .06), .17)


def apron_details(builder, parts, station, pad, edge, sites):
    """Street furniture and bonded perimeter courses share the island's baked static batches."""
    rng = random.Random(station * 771)
    builder.detail_stats = {}
    for name, (x, y, z) in sites.items():
        with measure_detail(builder, name, parts):
            if name.startswith("lantern"):
                street_lantern(builder, x, y, z)
            elif name.startswith("planter"):
                flower_planter(builder, x, y, z, rng, station)
            elif name.startswith("tree"):
                courtyard_tree(builder, x, y, z, rng, station)
            elif name == "cart":
                cargo_cart(builder, x, y, z, station)
            elif name == "pipes":
                valve_station(builder, x, y, z)
            elif name == "mooring":
                for dx in (-.66, .66):
                    at = (x + dx, y, z)
                    builder.chamfer_box((at[0], y + .09, z), (.45, .18, .43), "granite_light", "stone", bevel=.035)
                    section(builder, at, [(0, .16, .16, 0), (.30, .11, .11, 0), (.52, .19, .19, 0), (.59, .13, .13, 0)],
                            "detail_iron", "metal", sides=8)
                    for a in range(4):
                        builder.hex_rivet((at[0] + .15 * math.sin(a * math.pi / 2), y + .19, z + .15 * math.cos(a * math.pi / 2)),
                                          (0, 1, 0), .025, .027, sides=4)
                linked_chain(builder, (x - .60, y + .48, z + .11), (x, y + .18, z + .29), 7, .062)
                linked_chain(builder, (x, y + .18, z + .29), (x + .62, y + .48, z + .11), 7, .062)
            elif name == "brazier":
                section(builder, (x, y, z), [(0, .27, .27, 0), (.18, .22, .22, 0), (.50, .13, .13, 0),
                                             (.77, .29, .29, 0)], "detail_iron", "metal", sides=8)
                metal_loop(builder, (x, y + 1.05, z), .52, .52, .039, rotation=(math.pi / 2, 0, 0), steps=14)
                for i in range(10):
                    a = i * TAU / 10
                    dx, dz = math.cos(a), math.sin(a)
                    builder.pipe_sweep([(x + dx * .20, y + .65, z + dz * .20),
                                        (x + dx * .44, y + .86, z + dz * .44),
                                        (x + dx * .52, y + 1.08, z + dz * .52)], .031, "detail_iron", "metal", sides=5)
                    builder.hex_rivet((x + .46 * dx, y + .86, z + .46 * dz), (dx, 0, dz), .05, .039, sides=5)
                    section(builder, (x + .24 * dx, y + .85, z + .24 * dz),
                            [(0, .15, .13, 0), (.26 + .09 * (i % 3), .024, .014, 0)],
                            "detail_glow", "ember", sides=5, rotation=(.19 * dz, a, .22 * dx))

    cx, cz, top, radius, sides, light, dark = edge
    with measure_detail(builder, "retainingCourses", parts):
        wall_rows = {4: 5, 5: 5, 8: 2}.get(station, 4)
        per_edge, extra = divmod(max(wall_rows * sides * 3, 1414 - len(parts)), wall_rows * sides)
        for row in range(wall_rows):
            # Courses are cut along the existing polygon edges, so each stone has backing.
            rad = radius - max(0, row - 2) * .14
            for side in range(sides):
                segments = per_edge + (row * sides + side < extra)
                a0, a1 = side * TAU / sides, (side + 1) * TAU / sides
                p = Vector((cx + rad * math.cos(a0), 0, cz + rad * math.sin(a0)))
                q = Vector((cx + rad * math.cos(a1), 0, cz + rad * math.sin(a1)))
                delta = q - p
                a = (a0 + a1) / 2
                cuts = [0, *((i + .45 * (row % 2)) / segments for i in range(1, segments)), 1]
                for col, (lo, hi) in enumerate(zip(cuts, cuts[1:])):
                    at = p.lerp(q, (lo + hi) / 2)
                    at.y = top + .13 - row * .37
                    if at.y > pad[1] - .22 and math.hypot(at.x - pad[0], at.z - pad[2]) < 5.25:
                        continue
                    size = (delta.length * (hi - lo) * .977, .348, .48 + .09 * (col % 3 == 0))
                    ang = (0, math.pi / 2 - a, 0)
                    if (row == 0 and col % 2 == 0) or (col == 0 and row % 2 == 0):
                        builder.chamfer_box(at, size, light, "stone", bevel=.028, rotation=ang, shade=rng.uniform(.85, 1.06))
                    else:
                        builder.simple_box(at, size, light if (side + col + row) % 5 == 0 else dark, "stone",
                                           rotation=ang, shade=rng.uniform(.83, 1.08))


ARTISAN_SCALE = 2048
GOLD, LIGHT_GOLD, COPPER = 0xEBA856, 0xFFDA88, 0xB9673B
INK, LEATHER, IVORY, MINT = 0x302035, 0x713934, 0xFFF0CD, 0x7FF4DA


def pigment(hex_rgb):
    return Vector(srgb_to_linear((hex_rgb >> shift) & 255) for shift in (16, 8, 0))


class Artisan:
    """Sculpt in metres, Y up, facing +Z. Keep one rest-pose BVH across the joints."""
    def __init__(self, station):
        self.station = station
        self.groups = {}
        self.sockets = []
        self.body = self.joint("artisan", (0, 0, 0))
        self.width, self.coat, self.trim, self.skin, self.hair, self.streak = {
            2: (.91, 0x324479, 0x618DD0, 0xECB18A, 0x91ABCD, 0xE0EEF8),
            3: (.97, 0x733152, 0xB9555A, 0xF5B492, 0x663841, 0xAD6053),
            4: (1.02, 0x376569, 0x78AB9D, 0xC87B54, 0x54363A, 0xB37C62),
            5: (1.07, 0x213858, 0x527397, 0xAE684B, 0xC3B6AD, 0xFFECDA),
            6: (.91, 0x184954, 0x259E96, 0xD4906B, 0x322749, 0x855094),
            8: (1.23, 0x8A3836, 0xD1693F, 0xBA6948, 0x49333A, 0xAD7353),
        }[station]

    def joint(self, name, pivot):
        self.group = name
        self.groups[name] = (Vector(pivot), [])
        return name

    def mesh(self, points, faces, color, *, sub=0, creases=(), warp=None, batch="cloth", tint=None, rigid=False):
        mesh = bpy.data.meshes.new(self.group)
        mesh.from_pydata(points, [], faces)
        mesh.update()
        if sub:
            if creases:
                crease = mesh.attributes.new("crease_edge", "FLOAT", "EDGE")
                weights = {tuple(sorted((i, j))): w for i, j, w in creases}
                for edge in mesh.edges:
                    crease.data[edge.index].value = weights.get(tuple(sorted(edge.vertices)), 0)
            obj = bpy.data.objects.new("tailor", mesh)
            bpy.context.collection.objects.link(obj)
            mod = obj.modifiers.new("Tailoring", "SUBSURF")
            mod.subdivision_type = "CATMULL_CLARK"
            mod.levels = mod.render_levels = sub
            deps = bpy.context.evaluated_depsgraph_get()
            baked = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
            bpy.data.objects.remove(obj, do_unlink=True)
            bpy.data.meshes.remove(mesh)
            mesh = baked
        if warp:
            for vertex in mesh.vertices:
                vertex.co = warp(vertex.co.copy())
            mesh.update()
        for poly in mesh.polygons:
            poly.use_smooth = True
        mesh.set_sharp_from_angle(angle=math.radians(52.0))
        mesh.update()
        mesh.calc_loop_triangles()
        self.groups[self.group][1].append((mesh, pigment(color), batch, tint, rigid))
        return mesh

    def shell(self, center, profile, color, sides=12, *, sub=0, edge=.55, rot=(0, 0, 0), warp=None, caps=True, **kw):
        """Profile rows are (height, half-width, depth[, forward offset])."""
        frame = xform_matrix(center, rot)
        points, faces, folds = [], [], []
        for row, (y, rx, rz, *dz) in enumerate(profile):
            for i in range(sides):
                a = TAU * i / sides
                p = Vector((rx * math.sin(a), y, rz * math.cos(a) + (dz[0] if dz else 0)))
                points.append(frame @ (warp(p) if warp else p))
                j, k = row * sides + i, row * sides + (i + 1) % sides
                if row:
                    faces.append((j-sides, k-sides, k, j))
                if row in (0, len(profile)-1):
                    folds.append((j, k, edge))
        if caps:
            faces.extend([tuple(reversed(range(sides))), tuple(range(len(points)-sides, len(points)))])
        return self.mesh(points, faces, color, sub=sub, creases=folds, rigid=not sub, **kw)

    def cushion(self, center, size, color, *, sub=1, rot=(0, 0, 0), edge=0, warp=None, **kw):
        # Box cage. All six control faces stay quads, including the ends.
        frame = xform_matrix(center, rot)
        v = [Vector((x, y, z)) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
        faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (1, 3, 7, 5), (0, 4, 6, 2)]
        creases = [(f[i-1], j, edge) for f in faces for i, j in enumerate(f)] if edge else ()
        def shape(p):
            if not edge:
                p.normalize()
            p = Vector([s*x for x, s in zip(p, size)])
            return frame @ (warp(p) if warp else p)
        return self.mesh(v, faces, color, sub=sub, creases=creases, warp=shape, rigid=edge>=.6, **kw)

    def tube(self, path, radii, color, sides=7, *, aspect=1, normal=None, closed=False, caps=True, **kw):
        path = list(map(Vector, path))
        if isinstance(radii, (float, int)):
            radii = [radii] * len(path)
        verts, faces = [], []
        axis = None
        for j, (p, r) in enumerate(zip(path, radii)):
            if r == 0 and j == len(path)-1:
                # One shared tip for a tapered lock, no cut face at the end.
                tip = len(verts)
                verts.append(p)
                faces.extend((tip-sides+i,tip-sides+(i+1)%sides,tip) for i in range(sides))
                break
            a = path[j-1] if j or closed else p
            b = path[(j+1) % len(path)] if j+1 < len(path) or closed else p
            d = (b-a).normalized()
            if normal:
                axis = d.cross(Vector(normal)).normalized()
            elif axis is None:
                axis = d.orthogonal().normalized()
            else:
                axis = (axis - axis.dot(d)*d).normalized()
            cross = d.cross(axis)
            for i in range(sides):
                ang = TAU*i/sides
                verts.append(p + r*(math.cos(ang)*axis + aspect*math.sin(ang)*cross))
                if j or closed:
                    m, n = j*sides+i, j*sides+(i+1)%sides
                    faces.append(((m-sides) % (sides*len(path)), (n-sides) % (sides*len(path)), n, m))
        if not closed and caps:
            faces.append(tuple(reversed(range(sides))))
            if radii[-1]:
                faces.append(tuple(range(len(verts)-sides, len(verts))))
        return self.mesh(verts, faces, color, **kw)

    def loop(self, center, rx, ry, r, color=GOLD, *, rot=(0, 0, 0), steps=12, sides=6):
        frame = xform_matrix(center, rot)
        pts = [frame @ Vector((rx*math.cos(i*TAU/steps), ry*math.sin(i*TAU/steps), 0)) for i in range(steps)]
        return self.tube(pts, r, color, sides, closed=True)

    def cabochon(self, center, rx, ry, color, height=.006, n=7, rot=(0, 0, 0), **kw):
        """Domed inlays, rivets and enamel, seated on their mounting surface."""
        frame = xform_matrix(center, rot)
        ring = [frame @ Vector((rx*math.cos(i*TAU/n), ry*math.sin(i*TAU/n), 0)) for i in range(n)]
        return self.mesh(ring+[frame @ Vector((0, 0, height))],
                         [(i, (i+1)%n, n) for i in range(n)], color, **kw)

    def braid(self, path, width, color=GOLD, **kw):
        # Raised, tapered ribbon, also used for calligraphy and couched gold thread.
        path = list(map(Vector, path))
        if isinstance(width, (int, float)):
            width = [width]*len(path)
        verts, faces = [], []
        for i, p in enumerate(path):
            v = path[min(len(path)-1, i+1)]-path[max(0, i-1)]
            u = Vector((v.y, -v.x, 0)).normalized()*width[i]
            verts.extend((p-u, p+u))
            if i:
                faces.append((2*i-2, 2*i-1, 2*i+1, 2*i))
        return self.mesh(verts, faces, color, **kw)

    def strand(self, path, radius, color, normal, count=5):
        # Evaluate the clamped NURBS centreline in Blender, then resample the
        # flattened cross sections in its moving frame, not in world space.
        curve = bpy.data.curves.new("locks", "CURVE")
        curve.dimensions = "3D"
        curve.resolution_u = 6
        spline = curve.splines.new("NURBS")
        spline.points.add(len(path)-1)
        for p, co in zip(spline.points, path):
            p.co = (*co, 1)
        spline.order_u = min(4, len(path))
        spline.use_endpoint_u = True
        obj = bpy.data.objects.new("locks", curve)
        bpy.context.collection.objects.link(obj)
        deps = bpy.context.evaluated_depsgraph_get()
        sampled = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
        line = [sampled.vertices[round(i*(len(sampled.vertices)-1)/(count-1))].co.copy() for i in range(count)]
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(curve)
        bpy.data.meshes.remove(sampled)
        widths = [radius*(.065+.94*math.sin(.45+2.69*(i/(count-1))**1.4)) for i in range(count)]
        widths[-1] = 0
        self.tube(line, widths, color, 5, normal=normal, aspect=.53)

    def face(self):
        s = self.station
        self.joint("artisanHead", (0, 1.855, 0))
        # Weld the six patches of a 4 x 3 x 2 cuboid (52 quads, 1664 tris
        # after two subdivisions). Project onto the cranium before sculpting.
        points, quads = {}, []
        dims = (4, 3, 2)
        for k in range(3):
            u, v = (k+1)%3, (k+2)%3
            for side in (-1, 1):
                for i in range(dims[u]):
                    for j in range(dims[v]):
                        face = []
                        for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                            xyz = [side]*3
                            xyz[u], xyz[v] = 2*(i+a)/dims[u]-1, 2*(j+b)/dims[v]-1
                            face.append(points.setdefault(tuple(xyz), len(points)))
                        quads.append(face[::side])
        width = .276 if s == 8 else .263 if s in (4, 5) else .251
        eye = .097 if s in (2, 6) else .103
        blush = pigment(0xFF7066)
        def gauss(x, y, rx, ry):
            return math.exp(-.5*((x/rx)**2+(y/ry)**2))
        def sculpt(p):
            p.normalize()
            x = width*p.x*(1-.20*max(0, -p.y)**2)
            y = .285*p.y
            z = .243*p.z
            if z > 0:
                z += min(1, z/.125)*(
                    .023*gauss(abs(x)-.13, y+.076, .063, .05)
                    - .018*gauss(abs(x)-eye, y, .046, .035)
                    + .016*gauss(x, y-.005, .027, .079)
                    + (.059 if s in (4, 8) else .041)*gauss(x, y+.048, .031, .032))
            return Vector((x, 2.165+y, z))
        def complexion(p, rgb):
            # Pigment follows the head, even after the smith settles into stance.
            depth = p.z - self.groups["artisanHead"][0].z
            if depth < -.045 and p.y > 2.085:
                return pigment(self.hair)
            return rgb.lerp(blush, .53*gauss(abs(p.x)-.135, p.y-2.087, .05, .041)) if depth > .09 else rgb
        face = self.mesh(list(points), quads, self.skin, sub=2, warp=sculpt, tint=complexion)
        surface = BVHTree.FromPolygons([v.co for v in face.vertices], [tuple(f.vertices) for f in face.polygons])
        def front(x, y, offset):
            hit = surface.ray_cast((x, y, .45), (0, 0, -1))[0]
            return (x, y, hit.z+offset)
        iris = {2:0x469EBB, 3:0x9E604D, 4:0xD9893C, 5:0x428A87, 6:0x4BBFA0, 8:0xF4A34B}[s]
        for side in (-1, 1):
            ex = side*eye
            self.cushion((side*(width-.004), 2.115, -.017), (.046, .07, .041), self.skin)
            self.cabochon((side*(width+.012), 2.116, .022), .021, .037, 0xB85C50)
            self.cabochon((side*(width+.009), 2.064, .03), .019, .022, LIGHT_GOLD)
            # Conform each lens to the actual subdivided socket, including
            # its slope near the temples. The limbus is darker than the iris.
            def lens(cx, cy, rx, ry, depth, color, rise, n=12, **kw):
                verts = [front(cx, cy, depth+rise)]
                for i in range(n):
                    a = i*TAU/n
                    verts.append(front(cx+rx*math.cos(a), cy+ry*math.sin(a), depth))
                self.mesh(verts, [(0, 1+i, 1+(i+1)%n) for i in range(n)], color, **kw)
            ey = 2.161
            ry = .037 if s in (5, 8) else .043
            cx = ex-side*.005
            lens(ex, ey, .053, ry, .0045, 0xFFFBF0, .009, 20)
            lens(cx, ey, .033, ry*.89, .016, INK, .001, 16)
            def gradient(p, rgb):
                return rgb.lerp(pigment(INK), max(0, min(1, .45+(p.y-ey)*16)))
            lens(cx, ey, .029, ry*.80, .019, iris, -.001, 16, tint=gradient)
            lens(cx, ey+.004, .021, ry*.62, .022, 0x20192D, .003, 16)
            for dx, dy, r in ((-.010, .016, .011), (.013, -.009, .005)):
                lens(cx+dx, ey+dy, r, r, .028, 0xFFFFFF, .002, 10, batch="glint")
            for sign, paint, w in ((1, 0x261822, .006), (-1, 0xAA5551, .0028)):
                arc = [front(ex+side*.055*math.cos(t*math.pi/10), ey+sign*ry*math.sin(t*math.pi/10), .011) for t in range(11)]
                self.braid(arc, [w*(1.6-.112*i) for i in range(11)], paint)
            arch = [front(ex+side*.054*i/3, 2.245+.014*(1-(i/3)**2)+(.005*i if s in (4, 8) else -.002*i), .009) for i in range(-3, 4)]
            self.tube(arch, [.007,.011,.013,.012,.009,.006,.002], self.hair if s != 2 else 0x596187, normal=(0,0,1), aspect=.6)
            for x, y in ((.129, 2.098), (.152, 2.105), (.145, 2.084)):
                self.cabochon(front(side*x, y, .002), .0035, .003, 0xBF6957, .0015, 5)
        self.braid([front(i*.016, 2.023+.0011*i*i+.0009*i, .005) for i in range(-4, 5)],
                   [.002,.004,.005,.005,.005,.005,.005,.004,.002], 0x792F3A)
        self.braid([front(i*.012, 2.005+.001*i*i, .004) for i in range(-2, 3)], .003, 0xEC896E)

    def hair_and_hat(self):
        s, hair, high = self.station, self.hair, self.streak
        count = {2:18,3:20,4:19,5:21,6:22,8:20}[s]
        # Stagger the parting, sweeping the fringe to one side. Longer back
        # locks tuck into the collar; the two temple locks frame the cheeks.
        for i in range(count):
            a = (i+.22)*TAU/count
            x, z = math.sin(a), math.cos(a)
            sweep = .046*math.sin(i*5.7)
            tip = 2.006+.030*math.cos(3*i)
            if z > .51:
                # The fringe sweeps across the forehead, with a short return
                # curl at each temple. Keep the roots below the tilted brim.
                side = -1 if s in (2,5,8) else 1
                theta = a+side*.20
                height = 2.279+.026*math.cos(a*4+side)+.011*math.sin(9*a)
                def bang(t, y, r):
                    return (r*math.sin(t), y, r*math.cos(t))
                pts = [bang(a-side*.27,2.381,.173),bang(a-side*.18,2.345,.236),
                       bang(a,2.321,.275),bang(theta,height+.022,.268),
                       bang(theta+side*.146,height,.231)]
                self.strand(pts,.053 if s==5 else .065,high if i%4==1 else hair,(x,0,z),7)
                continue
            elif s == 6:
                tip -= .24 if z > -.25 else .15
            curl = .055 if s == 3 else .025
            pts = [(.12*x, 2.434, .121*z), (.258*x-.048*z, 2.364, .269*z+.04*x),
                   (.299*x+.022*z, max(2.193, tip+.038), .302*z-.018*x),
                   (.271*x+(sweep+curl)*z, tip+.044, .266*z-(sweep+curl)*x),
                   (.248*x+(sweep-curl)*z, tip, .243*z-(sweep-curl)*x)]
            self.strand(pts, .073, high if i%4 == 1 else hair, (x,0,z),6 if s==3 else 5)
        if s in (4, 8):
            for d in (-1, 1):
                if s == 8:
                    for j in range(5):
                        x = (.023+j*.042)*d
                        y = 1.698+j*.047
                        self.strand([(x*1.19,2.112,.228-.019*j),(x*1.22,1.989,.289-.017*j),
                                     (x+.045*d,1.92,.259), (x-.034*d,y+.052,.316),(x,y,.26)],
                                    .061, high if j in (1,4) else hair, (0,0,1))
                        if j in (0, 2, 4):
                            self.shell((x-.007*d,y+.064,.275), [(-.015,.042,.046),(.015,.047,.05)], GOLD, 9)
                            self.cabochon((x-.007*d,y+.064,.326),.012,.014,LIGHT_GOLD,.003,4)
                for k in range(3):
                    self.strand([(.006*d,2.077,.257),(.06*d,2.087-k*.017,.30),
                                 (.124*d,2.006-k*.012,.256),(.20*d,2.055-k*.014,.209),
                                 (.178*d,2.124-k*.022,.193)], .033, high if k==1 else hair, (0,0,1), 8)
        if s == 4:
            self.cushion((0,2.336,0),(.259,.149,.249),hair,sub=2)
            self.shell((0,2.346,0), [(-.035,.301,.298),(.035,.28,.285)], LEATHER, 18)
            self.tube([(-.24,2.326,.19),(-.101,2.341,.308),(.14,2.341,.302),(.235,2.323,.18)], .014, GOLD)
            self.joint("artisanLoupe", (-.097,2.341,.309))
            for i in range(3):
                x, y, z = -.097+i*.063, 2.316+i*.028, .395-i*.029
                self.tube([(-.097,2.341,.309),(x,y+.05,z)], .01, COPPER)
                self.loop((x,y,z), .072-i*.009, .072-i*.009, .009, LIGHT_GOLD)
                self.cabochon((x,y,z), .062-i*.009, .062-i*.009, 0x90F9F6, .012, 14, batch="glass")
            return
        tilt = {2:.167,3:-.08,5:-.045,6:-.10,8:.08}[s]
        frame = xform_matrix((0,2.346,0), (0,0,tilt))
        def hat(rows, c):
            self.shell((0,2.346,0), rows, c, 12, sub=1, rot=(0,0,tilt))
        def on(x,y,z):
            return frame @ Vector((x,y,z))
        if s == 2:
            hat([(-.012,.285,.29),(.083,.405,.352),(.177,.346,.28,-.032),(.216,.102,.106,-.087)],self.coat)
            self.cushion(on(-.03,.212,-.086),(.049,.045,.048), GOLD)
        elif s == 3:
            hat([(0,.28,.28),(.087,.303,.296),(.145,.327,.316)], self.coat)
            self.cushion(on(0,.151,0),(.347,.032,.349), 0x492441, edge=.78, rot=(0,.49,tilt))
            self.tube([on(0,.183,0),on(.33,.182,.111),on(.338,.018,.116)],.009,GOLD)
            for i in range(5):
                self.tube([on(.338,.025,.116),on(.338+i*.012-.024,-.069,.12)], [.008,.01],LIGHT_GOLD)
        elif s == 5:
            hat([(-.028,.284,.282),(.082,.365,.345,.018),(.17,.32,.31,.031),(.183,.175,.16)], IVORY)
            hat([(-.036,.277,.389,.052),(-.009,.296,.405,.052)], INK)
        elif s == 6:
            hat([(0,.31,.312),(.08,.27,.283),(.17,.157,.197,-.05),(.341,.051,.078,-.146),(.413,.013,.024,-.256)], self.coat)
            for d in (-1,1):
                self.tube([on(.26*d,0,.15),on(.156*d,.13,.162),on(0,.308,-.018),on(0,.405,-.239)], [.016,.024,.017,.004],MINT)
        else:
            hat([(-.017,.306,.307),(.093,.34,.318,-.025),(.181,.257,.208,-.048),(.209,.098,.087,-.086)],LEATHER)
        self.shell((0,2.346,0),[(-.013,.32,.326),(.052,.317,.324)], self.trim if s!=8 else INK, 22, rot=(0,0,tilt))
        if s == 8:
            for d in (-1,1):
                pt = on(.117*d,.063,.317)
                self.loop(pt,.098,.078,.019,COPPER,steps=16,sides=7)
                self.cabochon(pt,.095,.075,0x284658,.02,16)
                self.cabochon(pt+Vector((-.023,.021,.02)),.032,.013,0xA7E3F1)
            self.tube([on(-.035,.063,.317),on(0,.075,.348),on(.035,.063,.317)],.018,GOLD)
        else:
            self.cabochon(on(0,.057,.343),.065,.068,GOLD,.014,12)
            self.cabochon(on(0,.057,.359),.052,.055,INK,.006,12)
            if s == 5:
                self.loop(on(0,.083,.375),.013,.013,.004,LIGHT_GOLD,steps=9)
                self.braid([on(0,.066,.375),on(0,.008,.375)],.006,LIGHT_GOLD)
                self.braid([on(-.039,.037,.375),on(-.026,.015,.375),on(0,.007,.375),on(.026,.015,.375),on(.039,.037,.375)],.005,LIGHT_GOLD)
            else:
                self.cabochon(on(0,.057,.37),.026,.046,MINT if s==6 else LIGHT_GOLD,.014,4)
        for i in range(25):
            a = (i-12)*.115
            if s == 8 and abs(a)<.74:
                continue
            self.cabochon(on(.316*math.sin(a),.022,.326*math.cos(a)),.011,.007,LIGHT_GOLD,.004,5,(0,a,tilt))

    def tailor(self):
        self.group = self.body
        s, w, coat, trim = self.station, self.width, self.coat, self.trim
        work = s in (4, 8)
        hem = {2:.365,3:.255,4:.87,5:.535,6:.464,8:.87}[s]
        skirt = (.353 if work else .484)*w
        # Cut seven continuous folds in the flared coat, including its hem.
        def pleat(p):
            f = max(0, (1.12-p.y)/(1.12-hem))
            a = math.atan2(p.x/w, p.z)
            return Vector((p.x*(1+.058*f*math.cos(7*a)),p.y+.023*f*math.sin(7*a),p.z*(1+.062*f*math.cos(7*a))))
        rows = [(hem,skirt,.32 if not work else .235),(1.04,.319*w,.242),
                (1.496,.401*w,.265),(1.71,.432*w,.228),(1.79,.224*w,.162)]
        self.shell((0,0,0),rows,coat,10,sub=2,warp=pleat,caps=False)
        self.shell((0,1.827,0),[(-.116,.149,.13),(.072,.103,.1),(.149,.124,.113)], self.skin)
        self.shell((0,1.757,0),[(-.064,.257,.216),(.027,.245,.21),(.101,.204,.182)], trim,14,sub=1 if s in (2,3,4,5) else 0)
        if not work:
            for j in range(7):
                a = (j-3)*TAU/7
                path = [(.47*w*math.sin(a),hem+.012,.309*math.cos(a)),
                        (.435*w*math.sin(a+.05),hem+.19,.294*math.cos(a+.05)),
                        (.335*w*math.sin(a),1.11,.238*math.cos(a))]
                self.tube(path, [.027,.043,.009], trim, 7, normal=(math.sin(a),0,math.cos(a)),aspect=.48)
        for d in (-1,1):
            x = d*.168*w
            self.shell((x,0,0),[(.17,.117,.135),(.56,.145,.145),(.97,.153,.175)], INK,10,sub=1 if s in (4,5) else 0)
            self.shell((x,0,.067),[(.028,.145,.239),(.114,.158,.259),(.17,.139,.232),
                                   (.243,.117,.138,-.057)], LEATHER,10,sub=1,edge=.42)
            self.shell((x,0,.068),[(0,.144,.231),(.026,.155,.251),(.065,.153,.248)],INK,14)
            h = .491 if s==5 else .329
            self.shell((x,0,0),[(.144,.128,.148),(.208,.123,.152),(h,.14,.156)],LEATHER,12)
            self.shell((x,h,0),[(-.067,.153,.171),(.016,.163,.174)],COPPER if s==5 else INK)
            for j in range(7):
                a = (j-3)*.346
                self.cabochon((x+.157*math.sin(a),h-.034,.174*math.cos(a)),.012,.009,GOLD,.004,6,(0,a,0))
            for j in range(3):
                self.braid([(x-.068,.143+j*.026,.259-j*.032),(x,.157+j*.026,.284-j*.031),
                            (x+.068,.143+j*.026,.259-j*.032)],.007,COPPER)
        if work:
            self.apron()
        else:
            for d in (-1,1):
                # Sewn lapel with a raised ridge and turned-back edge.
                rows = [(.294*d*w,.139*d,1.751,.188),(.246*d,.068*d,1.627,.272),
                        (.164*d,.052*d,1.46,.278),(.076*d,-.09 if s==6 and d==1 else .022*d,1.321,.271)]
                verts, faces = [], []
                for k,(x0,x1,y,z) in enumerate(rows):
                    verts.extend(((x0,y,z),(x0*.58+x1*.42,y-.003,z+.033),(x1,y-.014,z+.007)))
                    if k:
                        faces.extend(((k*3-3,k*3,k*3+1,k*3-2),(k*3-2,k*3+1,k*3+2,k*3-1)))
                self.mesh(verts,faces,IVORY if s==5 else trim,sub=1)
                self.braid([Vector(p)+Vector((-.015*d,0,.012)) for p in verts[::3]], .008,GOLD)
            if s in (3,6):
                # Open velvet mantles wrap around the back and shoulders.
                for j in range(2):
                    verts, faces = [], []
                    for row in range(4):
                        t = row/3
                        for k in range(21):
                            a = .84+(TAU-1.68)*k/20
                            r = (.466-j*.028)*w*(1-.56*t)
                            y = 1.555+j*.079+.205*t+.023*math.cos(7*a)*(1-t)
                            verts.append((r*math.sin(a),y,(.286-.12*t)*math.cos(a)))
                            n = len(verts)-1
                            if k and row: faces.append((n-22,n-21,n,n-1))
                    self.mesh(verts,faces,trim if j else coat)
                    band = verts[:21]+[v+Vector((0,.021,.002)) for v in map(Vector,verts[:21])]
                    self.mesh(band,[(i,i+1,i+22,i+21) for i in range(20)],GOLD if j else trim)
            if s == 5:
                for d in (-1,1):
                    for j in range(5):
                        y = 1.57-.106*j
                        self.cabochon((d*.133,y,.242-.003*j),.031,.031,COPPER,.015,12)
                        self.cabochon((d*.133,y,.255-.003*j),.021,.02,LIGHT_GOLD,.009,9)
            else:
                for i in range(5):
                    self.cabochon((0,1.58-.092*i,.265-.005*i),.023,.023,LIGHT_GOLD,.012,9)
            if s == 3:
                for i in range(3):
                    x = -.249+i*.053
                    y = .971-i*.025
                    self.loop((x,y,.235),.034,.036,.007,GOLD)
                    self.tube([(x,y-.029,.236),(x,y-.143,.249)],.01,LIGHT_GOLD)
                    for j in range(2):
                        self.braid([(x,y-.134+j*.026,.249),(x+.035,y-.134+j*.026,.249)],.008,GOLD)
            if s == 6:
                for i in range(6):
                    a = (i-2.5)*.315
                    x,y,z = .365*math.sin(a), .99+.05*math.sin(a), .269*math.cos(a)+.034
                    self.braid([(x,1.116,z-.035),(x,y,z)],.024,LEATHER)
                    self.cushion((x,y-.061,z),(.052,.06,.053),0x8CE3FF,batch="glass")
                    self.shell((x,y,z),[(-.026,.023,.024),(.022,.022,.022)],GOLD,7)
                    self.shell((x,y+.024,z),[(0,.016,.016),(.019,.02,.019)],LEATHER,7)
                    for d in (-1,1):
                        self.cabochon((x+d*.013,y-.059,z+.013),.017,.04,MINT if i%2 else 0xFFA9DD,.019,4,(0,0,-d*.28),batch="ember")
        self.shell((0,1.109,0),[(-.064,.353*w,.265),(.056,.35*w,.267)], LEATHER,18,
                   rot=(0,0,.12 if s==6 else -.038))
        self.cushion((0,1.11,.272),(.094,.066,.021),GOLD,edge=.72,rot=(0,0,.79 if s==6 else 0))
        self.cabochon((0,1.11,.296),.057,.044,INK,.008,6)
        self.cabochon((0,1.11,.305),.028,.033,MINT if s==6 else LIGHT_GOLD,.011,4)
        for j in range(-10,11):
            if abs(j)<3: continue
            a = j*.138
            x = .356*w*math.sin(a)
            self.cabochon((x,1.112+x*(.12 if s==6 else -.038),.268*math.cos(a)),.013,.012,GOLD,.006,7,(0,a,0))
        self.cape(hem)

    def apron(self):
        smith = self.station==8
        w = self.width
        leather = 0x603035 if smith else 0x9F4B31
        # A shaped bib continues into the split leather skirt.
        rows = [(.569,.319,.235),(.795,.323,.285),(1.116,.30,.293),(1.392,.261,.283),(1.601,.194,.276)]
        verts, faces = [], []
        for j,(y,r,z) in enumerate(rows):
            for i in range(-3,4):
                verts.append((w*r*i/3,y+.018*math.sin(1.3*i),z-.011*i*i))
                k = len(verts)-1
                if j and i>-3: faces.append((k-8,k-7,k,k-1))
        self.mesh(verts,faces,leather,sub=1)
        for d in (-1,1):
            self.braid([(.211*d*w,1.758,.149),(.221*d*w,1.622,.219),(.149*d*w,1.45,.277)],.039,LEATHER)
            self.braid([(d*r*w,y,z-.091) for y,r,z in rows],.011,COPPER)
            for i in range(13):
                t=i/12
                self.cabochon((d*w*(.292-.104*t*t),.611+.955*t,.191+.022*math.sin(t*3)),
                              .016 if smith else .011,.015,GOLD,.009,7)
            x = .145*d*w
            self.cushion((x,.892,.287),(.129,.116,.028),LEATHER,edge=.75)
            self.braid([(x-.126,.956,.322),(x,.926,.326),(x+.126,.956,.322)], .013,COPPER)
            self.cabochon((x,.912,.325),.018,.019,GOLD)
            for i in range(3):
                self.tube([(x+.05*(i-1),.952,.308),(x+.066*(i-1),1.039+.019*(i%2),.32)],.014,GOLD if i%2 else INK)
        if smith:
            self.loop((.391,.994,.215),.071,.091,.013)
            for d in (-1,1):
                self.tube([(.39+d*.026,1.04,.223),(.39,.854,.244),(.39-d*.051,.602,.251)],.014,INK)

    def cape(self, hem):
        s, w = self.station, self.width
        silk = {2:0xC64B50,3:0xF4C279,4:0xD56A39,5:0xCD4842,6:0x8B51A0,8:0xDA773A}[s]
        self.joint("artisanCape",(0,1.816,0))
        if s in (2,3,6):
            verts, faces = [], []
            for row in range(5):
                t = row/4
                for i in range(25):
                    a = (i-12)*.188
                    r = .295+.303*t+.046*math.cos(7*a)*t
                    verts.append((w*r*math.sin(a),1.803-(1.813-hem)*t+.045*t*math.cos(a*7),
                                  -(.179+.228*t+.038*t*math.cos(7*a))*math.cos(a)-.064*t))
                    k = len(verts)-1
                    if row and i: faces.append((k-26,k-25,k,k-1))
            self.mesh(verts,faces,self.coat)
            for end in (0,24):
                self.tube(verts[end::25],.012,LIGHT_GOLD)
            self.tube(verts[-25:],.012,GOLD,5)
        self.shell((0,1.819,0),[(-.109,.242,.214),(-.037,.267,.257),
                                (.03,.224,.222),(.084,.171,.16)],silk,14,rot=(0,0,-.105))
        self.shell((0,1.831,0),[(-.053,.23,.239),(-.011,.243,.236),
                                (.055,.186,.193)],silk,16,rot=(0,0,.135))
        self.cushion((-.173,1.785,.165),(.096,.079,.085),silk)
        self.cabochon((-.174,1.787,.251),.046,.045,GOLD,.014,12)
        self.cabochon((-.174,1.787,.268),.028,.033,INK if s in (3,4) else MINT,.009,6)
        if s in (3,4,8):
            # The keeper's pleated parchment jabot and the workmen's short
            # knotted neckerchiefs fall over the bib, clear of their tools.
            for d in (-1,1):
                end = .22 if s==3 else .128
                self.braid([(-.162,1.778,.217),(-.113+d*.05,1.682,.275),
                            (-.094+d*.067,1.604,.301),(-.077+d*.085,1.537-end,.312)],
                           [.023,.059,.054,.021],silk)
                for j in range(9):
                    y = 1.62-j*(.064+end)/9
                    x = -.094+d*.067+(.017+d*.018)*j/9
                    self.braid([(x-.024,y,.317),(x,y-.007,.319),(x+.022,y,.32)],.003,
                               IVORY if s==3 else GOLD)
            return
        for i in range(2):
            reach = (1.07-i*.195) if s in (2,5) else (.65 if not i else .54)
            def tail(t):
                return Vector((-.155-reach*t,1.806-(.128+i*.176)*t+.092*math.sin(7*t+i)*t,.128-.34*t))
            pts = [tail(j/10) for j in range(11)]
            self.braid(pts,[.053+.024*math.sin(j*.83) for j in range(11)],silk)
            for j in range(10):
                a,b = j*.092+.06,j*.092+.114
                self.braid([tail(a)+Vector((0,0,.007)),tail(b)+Vector((0,0,.007))],.006,LIGHT_GOLD)

    def arms(self):
        s, w = self.station, self.width
        # +X is the character's left. Elbow and shoulder joints are inside
        # concentric caps, so neither rotation ever exposes a cut sleeve end.
        grips = {
            2: ((-.602,1.878,.244),(.504,1.438,.483)),
            3: ((-.368,1.522,.472),(.27,1.351,.474)),
            4: ((-.338,1.355,.501),(.315,1.467,.483)),
            5: ((-.469,1.425,.426),(.377,1.413,.501)),
            6: ((-.604,1.812,.238),(.536,1.399,.454)),
            8: ((-.425,1.531,.565),(.442,1.4,.488)),
        }
        for d, xyz in zip((-1, 1), grips[s]):
            palm = Vector(xyz)
            free = d<0 and s in (2,6)
            shoulder = Vector((d*(.378*w-.025),1.638,.001))
            elbow = Vector((d*.497*w,1.42 if free else 1.286,.126))
            axis = (elbow-shoulder).normalized()
            arm = (palm-elbow).normalized()
            wrist = palm-arm*.091
            radius = .148*w
            sleeve = IVORY if s in (4,8) else self.coat
            self.group = self.body
            self.sockets.append(self.cushion(shoulder-axis*.025,(radius*.97,)*3,sleeve))
            self.joint("artisanArm" if d>0 else "artisanArmR", shoulder)
            self.cushion(shoulder,(radius,)*3,sleeve,sub=2)
            self.tube([shoulder,shoulder.lerp(elbow,.31),elbow-axis*.055,elbow+axis*.018],
                      [radius*.92,radius*1.035,.128*w,.107*w],sleeve,12,caps=False)
            self.cushion(elbow-axis*.018,(.105*w,)*3,sleeve)
            if s==5:
                self.cushion(shoulder+Vector((d*.008,radius*.91,0)),(.163,.037,.14),GOLD,edge=.58)
            for i in range(9):
                a = (i-4)*.284
                self.cabochon(shoulder+Vector((radius*math.sin(a),.017,radius*math.cos(a))),
                              .009,.014,LIGHT_GOLD,.005,6,(0,a,0))
            self.joint("artisanForeL" if d>0 else "artisanForeR",elbow)
            rolled = s in (4,8)
            if rolled:
                self.cushion(elbow,(.124*w,)*3,sleeve)
                self.tube([elbow,elbow.lerp(wrist,.35),wrist,palm-arm*.043],
                          [.108*w,.124*w,.078*w,.067*w],self.skin,12)
            else:
                # Continue the forearm into a hemisphere sharing its equator
                # and normals with the sleeve. The pole rounds off the elbow.
                r = .124*w
                self.tube([palm-arm*.043,wrist,elbow.lerp(wrist,.35),elbow,
                           elbow-arm*(r*.5),elbow-arm*(r*.866),elbow-arm*r],
                          [.067*w,.078*w,r,r,r*.866,r*.5,0],sleeve,13)
            if rolled:
                self.tube([elbow-arm*.014,elbow+arm*.051,elbow+arm*.085],[.119*w,.149*w,.131*w],IVORY,12)
            cuff = LEATHER if rolled else self.trim
            self.tube([wrist-arm*.099,wrist+arm*.011],[.106*w,.094*w],cuff,12)
            radial = arm.cross(Vector((1,0,0))).normalized()
            tangent = radial.cross(arm)
            for j in range(12):
                a = TAU*j/12
                offset = (math.cos(a)*radial+math.sin(a)*tangent)*.102*w
                self.cabochon(wrist-arm*.037+offset,.013,.012,LIGHT_GOLD,.007,6,
                              offset.to_track_quat('Z','Y').to_euler())
            self.hand(palm,d,free)
            self.instrument(palm,d)

    def hand(self, c, d, free):
        skin = self.skin
        self.cushion(c,(.081,.092,.054),skin)
        self.cushion(c+Vector((-.047*d,.007,.029)),(.039,.057,.035),skin)
        for i in range(5):
            if i==4:
                pts = [(-.051*d,.003,.011),(-.084*d,.036,.052),(-.069*d,.077,.081),(-.029*d,.087,.079)]
                if free:
                    pts = [(-.046*d,0,.009),(-.091*d,.018,.044),(-.118*d,.043,.072),(-.128*d,.072,.079)]
            elif free:
                x = (i-1.5)*.036*d
                h = (.136,.153,.144,.108)[i]
                pts = [(x,.045,.007),(x*1.15,.047+h*.48,.024),(x*1.29,.049+h*.82,.05),(x*1.35,.05+h,.074)]
            else:
                y = .057-i*.035
                length = (1,1.08,1,.88)[i]
                pts = [(.053*d,y,.009),(.069*d,y,.061),(.023*d,y-.004,.108*length),(-.021*d,y-.011,.096*length)]
            path = [c+Vector(p) for p in pts]
            self.tube(path,[.025,.024,.022,.014],skin,4,sub=1)
            if free:
                self.cabochon(path[-1]+Vector((0,0,.011)),.009,.012,0xFFCFBA,.004,6)

    def instrument(self, palm, side):
        s = self.station
        left = side>0
        def pt(x=0,y=0,z=0):
            return palm+Vector((x,y,z+.061))
        if s==2 and left:
            self.tube([pt(0,-.134),pt(0,.155)],.031,COPPER,10)
            self.shell(pt(0,.115),[(-.022,.081,.063),(.024,.067,.061)],GOLD)
            self.joint("artisanOrrery",pt(0,.36))
            center = pt(0,.36)
            for i, angle in enumerate((0,1.12,2.06)):
                r = .204-.027*i
                self.loop(center,r,r,.012,LIGHT_GOLD if i!=1 else COPPER,rot=(i*.41,angle,.34),steps=20,sides=5)
            self.cushion(center,(.059,)*3,0xFFD474,batch="ember")
            self.tube([pt(-.064,.142),pt(.064,.575)],.01,GOLD)
            for j in range(24):
                a = TAU*j/24
                self.cabochon(pt(.204*math.cos(a),.36+.204*math.sin(a),.011),.009,.014 if j%3 else .023,GOLD,.006,5,(0,0,a-1.571))
        elif s==3:
            if left:
                self.book(pt(-.066,.118,.047))
            else:
                self.tube([pt(.051,-.13),pt(),pt(-.092,.29),pt(-.19,.522)],[.002,.013,.011,.003],GOLD)
                self.braid([pt(-.048,.162),pt(-.081,.252),pt(-.154,.418),pt(-.195,.54)],[.006,.048,.057,.001],IVORY)
                for j in range(13):
                    t = j/13
                    self.braid([pt(-.071-.107*t,.221+.263*t,.012),pt(-.135-.075*t,.261+.261*t,.013)],.004,GOLD)
        elif s==4:
            if left:
                center = pt(0,.144,.051)
                self.cabochon(center,.154,.154,INK,.012,24)
                self.loop(center,.154,.154,.016,LIGHT_GOLD,steps=20)
                for x,y,r in ((-.035,.179,.075),(.054,.087,.045)):
                    self.loop(pt(x,y,.074),r,r,.009,COPPER,steps=14)
                    for j in range(14):
                        a = j*TAU/14
                        self.braid([pt(x+r*.85*math.sin(a),y+r*.85*math.cos(a),.075),
                                    pt(x+r*1.27*math.sin(a),y+r*1.27*math.cos(a),.075)],.008,LIGHT_GOLD)
                    for j in range(5):
                        a = j*TAU/5
                        self.braid([pt(x,y,.08),pt(x+r*math.sin(a),y+r*math.cos(a),.08)],.006,GOLD)
                    self.cabochon(pt(x,y,.089),.021,.021,MINT)
            else:
                self.cushion(pt(0,.131),(.027,.27,.019),LIGHT_GOLD,edge=.76)
                for y,d in ((.378,-1),(.217,1)):
                    self.braid([pt(-.06,y,.024),pt(.104,y,.024),pt(.161,y+.025*d,.024)],[.011,.021,.003],GOLD)
                    self.cabochon(pt(0,y,.031),.029,.028,COPPER)
                for j in range(17):
                    self.braid([pt(-.023,.104+j*.016,.023),pt(.004 if j%4 else .02,.104+j*.016,.023)],.002,INK)
        elif s==5:
            if left:
                c = pt(0,.317)
                arc = [pt(.247*math.sin(i*.077),.317-.247*math.cos(i*.077)) for i in range(-9,10)]
                self.tube(arc,.021,GOLD)
                for i in (0,7,18):
                    self.tube([arc[i],c],.014,LIGHT_GOLD)
                for j,p in enumerate(arc):
                    self.braid([p+Vector((0,0,.023)),p.lerp(c,.15 if j%3==0 else .065)+Vector((0,0,.023))],.004,INK)
                self.cabochon(pt(0,.317,.014),.04,.04,GOLD)
                self.tube([pt(-.17,.251),pt(.16,.268)],[.025,.048],COPPER,10)
                self.cabochon(pt(.099,.194,.018),.04,.051,MINT)
            else:
                self.cushion(pt(-.022,.129,.058),(.143,.197,.023),LEATHER,edge=.72)
                self.cushion(pt(-.022,.129,.082),(.124,.171,.013),IVORY,edge=.81)
                for j in range(9):
                    self.braid([pt(-.116,.252-j*.018,.097),pt(.051-.028*(j%3),.252-j*.018,.097)],.004,INK)
                self.cabochon(pt(.044,.037,.106),.045,.047,0xB8393A,.016,13)
                self.cabochon(pt(.044,.037,.123),.019,.025,GOLD,.006,4)
        elif s==6 and left:
            self.tube([pt(0,-1.21),pt(0,.563)],.024,COPPER,10)
            self.tube([pt(0,.408),pt(0,.616)],[.034,.063],GOLD,10)
            for j in range(3):
                self.loop(pt(0,.766),.128,.191,.013,LIGHT_GOLD,rot=(.26,j*1.047,.17),steps=16,sides=5)
            for i in (-1,0,1):
                self.cabochon(pt(i*.045,.762,.02),.043,.162-abs(i)*.056,MINT if not i else 0xEDA8FC,.058,4,(0,0,-i*.38),batch="ember")
            for j in range(6):
                self.tube([pt(0,.117+j*.039),pt(0,.13+j*.039)],.031,LIGHT_GOLD)
        elif s==8:
            if left:
                for d in (-1,1):
                    self.tube([pt(.057*d,-.032,-.148),pt(0,.016,.177),pt(.071*d,.04,.35),pt(.038*d,.051,.413)],.016,INK)
                self.cabochon(pt(0,.015,.195),.033,.035,GOLD)
                self.cushion(pt(0,.071,.434),(.061,.064,.166),0xFF733B,edge=.44,batch="ember")
                for j in range(5):
                    self.braid([pt(-.045,.02+j*.02,.606),pt(.045,.02+j*.02,.606)],.004,LIGHT_GOLD,batch="ember")
            else:
                self.tube([pt(0,-.133,-.229),pt(0,.248,.516)],.039,LEATHER,10)
                center = pt(0,.231,.489)
                self.cushion(center,(.239,.116,.134),0x344461,edge=.47)
                for d in (-1,1):
                    self.cushion(center+Vector((d*.203,0,0)),(.048,.129,.144),0x8392A6,edge=.49)
                    self.braid([pt(.105*d,.156,.631),pt(.053*d,.225,.631),pt(.102*d,.311,.631)],.011,LIGHT_GOLD,batch="ember")
                self.cabochon(pt(0,.232,.627),.047,.076,0xFFAD4D,.012,4,batch="ember")

    def book(self, c):
        for d in (-1,1):
            for i in range(4):
                path = [c+Vector((d*x,.006,z+i*.008)) for x,z in ((0,0),(.065,.023),(.173,.033),(.238,.009))]
                self.braid(path,.163-i*.004, LEATHER if not i else (0xE6B978 if i%2==0 else IVORY))
            for j in range(11):
                self.braid([c+Vector((d*.041,.119-j*.021,.053)), c+Vector((d*.125,.122-j*.021,.061)),
                            c+Vector((d*(.201-.026*(j%3)),.119-j*.021,.061))],.003,0x884334)
        self.braid([c+Vector((0,.165,.029)),c+Vector((0,.062,.028)),c+Vector((0,-.164,.029)),
                    c+Vector((-.026,-.236,.046))],[.007,.006,.009,.017],0xBC4543)
        for d in (-1,1):
            for top in (-1,1):
                self.braid([c+Vector((.216*d,.154*top,.049)),c+Vector((.228*d,.151*top,.041)),
                            c+Vector((.228*d,.126*top,.042))],.007,GOLD)
        self.joint("artisanPage",c+Vector((0,0,.039)))
        self.braid([c+Vector((x,0,z)) for x,z in ((0,.039),(.08,.083),(.166,.091),(.231,.069))],.147,IVORY)
        for j in range(8):
            self.braid([c+Vector((.036,.109-j*.024,.065)),c+Vector((.08,.109-j*.024,.088)),
                        c+Vector((.166,.109-j*.024,.096)),c+Vector((.207-.016*(j%3),.107-j*.024,.088))],.003,0x9F6444)

    def embroidery(self):
        """Lay the braid onto the finished garment rather than a nominal cone."""
        self.group = self.body
        s, w = self.station, self.width
        fabric = self.bvh([self.body])
        def seat(x,y):
            p = fabric.ray_cast((x,y,.7),(0,0,-1))[0]
            return p+Vector((0,0,.004))
        for d in (-1,1):
            for j in range(12):
                y = 1.193+j*.035
                x = d*(.191+.061*j/12)*w
                self.braid([seat(x,y),seat(x+.009*d,y+.022)],.004, LIGHT_GOLD if j%3==0 else COPPER)
            # Brass eyelets and lacing in the double welt of each boot.
            for j in range(14):
                a = (j-6.5)*.18
                def welt(t):
                    return (d*.168*w+.155*math.sin(t),.045,.068+.25*math.cos(t))
                self.braid([welt(a),welt(a+.113)],.005,GOLD)
        if s in (4,8):
            for d in (-1,1):
                for i in range(12):
                    x = d*w*(.045+.018*i)
                    self.braid([seat(x,.82),seat(x+.011*d,.829)],.004,GOLD)
            for j in range(10):
                x = -.21+.046*j
                self.cabochon(seat(x,.628+.029*math.cos(j*.69)),.011,.012,COPPER,.006,6)
        else:
            y = {2:.49,3:.431,5:.67,6:.588}[s]
            for i in range(-12,13):
                x = i*.026*w
                h = y+.026*math.cos(13*x)
                self.cabochon(seat(x,h),.008 if i%3 else .014,.009 if i%3 else .023,LIGHT_GOLD,.005,4)
                if s in (2,5):
                    self.braid([seat(x,h-.039),seat(x+.016,h-.038)],.005,GOLD)
            if s==2:
                for j in range(3):
                    arc = [seat(i*.032,.8+.108*math.cos(i*.27+j*1.9)) for i in range(-9,10)]
                    self.braid(arc,.005,GOLD)
                    for p in arc[1::3]:
                        self.cabochon(p+Vector((0,0,.005)),.012,.018,LIGHT_GOLD,.007,4)
            if s == 3:
                for i in range(10):
                    a = i*.48
                    self.braid([seat(-.083,.926-i*.034),seat(-.053,.916-i*.034+.006*math.sin(a))],.005,IVORY)

    def bvh(self, names):
        points, triangles = [], []
        for name in names:
            for mesh, _, batch, *_ in self.groups[name][1]:
                if batch != "cloth":
                    continue
                start = len(points)
                points.extend(v.co.copy() for v in mesh.vertices)
                triangles.extend(tuple(start+i for i in tri.vertices) for tri in mesh.loop_triangles)
        return BVHTree.FromPolygons(points, triangles, all_triangles=True)

    def smith_stance(self):
        # Keep the planted feet on their stone plinth, hips back from the
        # pointed anvil horn and shoulders leaning forward into the stroke.
        def offset(y):
            def ease(a,b):
                t = min(1,max(0,(y-a)/(b-a)))
                return t*t*(3-2*t)
            return -.36*ease(.28,1.10) + .10*ease(1.40,1.76)
        shoulder_shift = offset(self.groups["artisanArm"][0].y)
        for name,(pivot,parts) in self.groups.items():
            dz = -.26 if name in ("artisanHead","artisanCape") else shoulder_shift
            if name != self.body:
                pivot.z += dz
            for mesh,*_ in parts:
                if name != self.body or mesh in self.sockets:
                    mesh.transform(Matrix.Translation((0,0,dz)))
                else:
                    for vertex in mesh.vertices:
                        vertex.co.z += offset(vertex.co.y)
                mesh.update()
                mesh.set_sharp_from_angle(angle=math.radians(52.0))
                mesh.calc_loop_triangles()

    def pack(self, anchor, pad):
        bvh = self.bvh(self.groups)
        root = Vector(anchor)
        baked = {}
        vert_count = positions = 0
        for name, (pivot, parts) in self.groups.items():
            batches = {}
            for mesh, paint, batch, tint, rigid in parts:
                # Smooth organic surfaces share Blender's angle-weighted vertex
                # normal. Retain disjoint 52-degree fans on rigid fittings only.
                cache = {}
                def vertex(loop_index):
                    i = mesh.loops[loop_index].vertex_index
                    n = mesh.corner_normals[loop_index].vector if rigid else mesh.vertices[i].normal
                    nq = tuple(round(c*127) for c in n)
                    key = (i, nq)
                    if key not in cache:
                        p = mesh.vertices[i].co
                        x,y,z = p+root
                        assert math.hypot(x-pad[0],z-pad[2])>pad[3] or y<=pad[1]+.06, (name,x,y,z)
                        ao = 1
                        if batch == "cloth":
                            # Sample each connected vertex once at garment scale.
                            origin = p+.002*n
                            u = n.orthogonal().normalized()
                            v = n.cross(u)
                            blocked = 0
                            for a,b,c in HEMI_RAYS:
                                dist = bvh.ray_cast(origin,a*u+b*v+c*n,.22)[3]
                                if dist is not None:
                                    blocked += (1-dist/.22)**2
                            ao = max(.58, 1-.54*blocked/len(HEMI_RAYS))
                        color = tint(p,paint) if tint else paint
                        rgb = [min(255,max(0,round(k*ao*255))) for k in color]
                        xyz = [round(q*ARTISAN_SCALE) for q in p-pivot]
                        cache[key] = struct.pack("<3h3b3B", *xyz, *nq, *rgb)
                    return cache[key]
                faces = batches.setdefault(batch, [])
                start = len(faces)
                for tri in mesh.loop_triangles:
                    corners = tuple(vertex(i) for i in tri.loops)
                    if len({c[:6] for c in corners})==3:
                        faces.append(corners)
                assert len(faces)>start, (name, mesh.name)
                bpy.data.meshes.remove(mesh)
            batches64, verts, tris = pack_batches(batches, character=True)
            positions += len({v[:6] for faces in batches.values() for tri in faces for v in tri})
            vert_count += verts
            island_pivot = list(root+pivot)
            if self.station < 6:
                island_pivot = [round(c,4) for c in island_pivot]
            baked[name] = (island_pivot, batches64, len(parts), tris)
        count = sum(a[2] for a in baked.values())
        triangles = sum(a[3] for a in baked.values())
        split = vert_count/positions
        print(f"Artisan {self.station}: {count} parts, {vert_count} verts, {split:.4f}x, {triangles} triangles",flush=True)
        assert 380 <= count <= 480 and 10200 <= triangles <= 13500 and split < 1.15
        return baked


def build_artisan(anchor, station, pad):
    npc = Artisan(station)
    npc.face()
    npc.hair_and_hat()
    npc.tailor()
    npc.embroidery()
    npc.arms()
    if station == 8:
        npc.smith_stance()
    return npc.pack(anchor, pad)


class IslandBuilder:
    def __init__(self, key, ship_pose, seed=101):
        self.key = key
        self.ship_x, self.ship_y, self.ship_z, self.ship_yaw = ship_pose
        self.rng = random.Random(seed)
        self.collection = bpy.data.collections.new(key)
        bpy.context.scene.collection.children.link(self.collection)
        self.static_parts = []
        self.anim_parts = {}
        self.mounts = {
            "shipPose": [round(v, 4) for v in ship_pose],
        }
        self._active_list = self.static_parts
        self._part_counter = 0
        self._all_objs = []
        self._all_meshes = []

    @property
    def total_parts(self):
        anim_cnt = sum(len(info["parts"]) for info in self.anim_parts.values())
        return len(self.static_parts) + anim_cnt

    @contextmanager
    def anim_scope(self, name, pivot):
        if name not in self.anim_parts:
            self.anim_parts[name] = {
                "pivot": [round(float(pivot[0]), 4), round(float(pivot[1]), 4), round(float(pivot[2]), 4)],
                "parts": [],
            }
        prev = self._active_list
        self._active_list = self.anim_parts[name]["parts"]
        try:
            yield
        finally:
            self._active_list = prev

    def in_pad_zone(self, x, z, margin=4.95):
        return math.hypot(x - self.ship_x, z - self.ship_z) <= margin

    def register_mesh(self, verts, faces, paint, batch, smooth=True, shade=1.0, edge_flags=None, matrix=None):
        assert paint in LINEAR_PALETTE, f"Unknown paint: {paint}"
        assert batch in STANDARD_BATCHES, f"Unknown batch: {batch}"
        self._part_counter += 1
        name = f"{self.key}_{batch}_{self._part_counter:04d}"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        for poly in mesh.polygons:
            poly.use_smooth = smooth
        obj = bpy.data.objects.new(name, mesh)
        if matrix is not None:
            obj.matrix_world = matrix
        self.collection.objects.link(obj)
        self._active_list.append((obj, paint, batch, shade, edge_flags))
        self._all_objs.append(obj)
        self._all_meshes.append(mesh)
        return obj

    def chamfer_box(self, center, size, paint, batch, bevel=0.028, rotation=(0.0, 0.0, 0.0), order="XYZ", shade=1.0, smooth=True, matrix=None):
        """24-vertex, 44-triangle 3D chamfered solid box."""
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

        faces = [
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
        ]
        faces = orient_convex_faces(verts, faces)
        mat = matrix if matrix is not None else xform_matrix(center, rotation, order)
        return self.register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags, matrix=mat)

    def simple_box(self, center, size, paint, batch, rotation=(0.0, 0.0, 0.0), order="XYZ", shade=1.0, smooth=None, matrix=None):
        """8-vertex, 12-triangle crisp micro-part box."""
        if smooth is None:
            smooth = max(size) < 0.78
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
        return self.register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=[0.48] * 8, matrix=mat)

    def bevel_prism(self, center, r_bot, r_top, height, sides, paint, batch, bevel=0.05, rotation=(0.0, 0.0, 0.0), shade=1.0, smooth=True, scale_xz=(1.0, 1.0), matrix=None):
        """Closed chamfered N-sided prism or frustum (8*sides - 4 triangles)."""
        hh = height * 0.5
        b = min(bevel, hh * 0.4, min(r_bot, max(0.04, r_top)) * 0.35)
        sx, sz = scale_xz
        rings = [
            (-hh, max(0.01, r_bot - b), 0.78),
            (-hh + b, r_bot, 0.90),
            (hh - b, r_top, 0.92),
            (hh, max(0.01, r_top - b), 0.85),
        ]
        verts = []
        edge_flags = []
        for y, r, ef in rings:
            for i in range(sides):
                a = TAU * i / sides
                verts.append((r * sx * math.cos(a), y, r * sz * math.sin(a)))
                edge_flags.append(ef)
        faces = []
        for r_idx in range(3):
            b0 = r_idx * sides
            b1 = (r_idx + 1) * sides
            for i in range(sides):
                j = (i + 1) % sides
                faces.append((b0 + i, b0 + j, b1 + j, b1 + i))
        faces.append(tuple(range(sides - 1, -1, -1)))
        top_base = 3 * sides
        faces.append(tuple(top_base + i for i in range(sides)))
        faces = orient_convex_faces(verts, faces)
        mat = matrix if matrix is not None else xform_matrix(center, rotation)
        return self.register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags, matrix=mat)

    def crystal_gem(self, center, radius, height, paint, batch="crystal", sides=6, rotation=(0.0, 0.0, 0.0), shade=1.04):
        """Faceted double-pyramid gem or prism crystal."""
        hh = height * 0.5
        verts = [(0.0, -hh, 0.0), (0.0, hh, 0.0)]
        edge_flags = [1.0, 1.0]
        for y_off, r_mul in ((-hh * 0.28, 0.92), (hh * 0.28, 1.0)):
            for i in range(sides):
                a = TAU * i / sides
                verts.append((radius * r_mul * math.cos(a), y_off, radius * r_mul * math.sin(a)))
                edge_flags.append(0.95)
        faces = []
        r0 = 2
        r1 = 2 + sides
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((0, r0 + j, r0 + i))
            faces.append((r0 + i, r0 + j, r1 + j, r1 + i))
            faces.append((1, r1 + i, r1 + j))
        faces = orient_convex_faces(verts, faces)
        return self.register_mesh(verts, faces, paint, batch, smooth=False, shade=shade, edge_flags=edge_flags, matrix=xform_matrix(center, rotation))

    def roof_shingle(self, matrix, width, length, thick, paint, shade=1.0):
        """12-vertex, 20-triangle tapered chamfered roof shingle."""
        hw, hl, ht = width * 0.5, length * 0.5, thick * 0.5
        bev = min(0.026, width * 0.14)
        verts = [
            (-hw, -ht, -hl), (hw, -ht, -hl), (hw, ht * 0.65, -hl), (-hw, ht * 0.65, -hl),
            (-hw, -ht, hl - bev), (hw, -ht, hl - bev), (hw - bev * 0.5, ht, hl - bev), (-hw + bev * 0.5, ht, hl - bev),
            (-hw + bev * 0.7, -ht * 0.65, hl), (hw - bev * 0.7, -ht * 0.65, hl),
            (hw - bev * 0.9, ht * 0.35, hl), (-hw + bev * 0.9, ht * 0.35, hl),
        ]
        edge_flags = [0.2, 0.2, 0.35, 0.35, 0.4, 0.4, 0.85, 0.85, 0.9, 0.9, 1.0, 1.0]
        faces = orient_convex_faces(verts, [
            (3, 7, 6, 2), (7, 11, 10, 6), (11, 8, 9, 10),
            (0, 1, 5, 4), (4, 5, 9, 8), (0, 3, 2, 1),
            (0, 4, 7, 3), (4, 8, 11, 7), (1, 2, 6, 5), (5, 6, 10, 9),
        ])
        return self.register_mesh(verts, faces, paint, "roof", smooth=True, shade=shade, edge_flags=edge_flags, matrix=matrix)

    def hex_rivet(self, pos, normal, radius, height, paint="brass", batch="metal", sides=6, shade=1.0):
        """Compact 13-vertex, 18-triangle chamfered hex bolt aligned to normal."""
        n = Vector(normal).normalized()
        up = Vector((0, 1, 0)) if abs(n.y) < 0.92 else Vector((1, 0, 0))
        t = up.cross(n).normalized()
        b = n.cross(t).normalized()
        p0 = Vector(pos)
        verts = []
        edge_flags = []
        for h, r, ef in ((-height * 0.12, radius, 0.3), (height * 0.72, radius * 0.92, 0.96)):
            for i in range(sides):
                a = TAU * i / sides
                verts.append(p0 + n * h + (t * math.cos(a) + b * math.sin(a)) * r)
                edge_flags.append(ef)
        verts.append(p0 + n * height)
        edge_flags.append(0.95)
        apex = len(verts) - 1
        faces = []
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((i, j, sides + j, sides + i))
            faces.append((sides + i, sides + j, apex))
        return self.register_mesh(verts, faces, paint, batch, smooth=True, shade=shade, edge_flags=edge_flags)

    def pipe_sweep(self, points, radius, paint, batch, sides=8, closed=False, smooth=True, shade=1.0, cap=True):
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
                edge_flags.append(0.38)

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

    def lathe_part(self, profile, paint, batch, matrix=None, steps=16, smooth=True, shade=1.0, cap_ends=False):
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
        if cap_ends:
            faces.append(tuple(range(steps)))
            top = (len(profile) - 1) * steps
            faces.append(tuple(top + i for i in range(steps - 1, -1, -1)))
        return self.register_mesh(verts, faces, paint, batch, smooth=smooth, shade=shade, edge_flags=edge_flags, matrix=matrix)

    # --------------------------------------------------------------------------
    # Reusable architectural assemblies
    # --------------------------------------------------------------------------
    def build_landing_pad(self, deck_y=0.28, pad_r=4.85, stone_a="granite_light", stone_b="granite_warm"):
        """Carved masonry ship landing pad strictly clear (y <= 0.30m) within r <= 4.95m."""
        px, pz = self.ship_x, self.ship_z
        # Stepped lower stone foundation pedestal
        self.bevel_prism((px, deck_y - 0.95, pz), pad_r + 0.85, pad_r + 0.42, 1.35, 12, "basalt_mid", "stone", bevel=0.09)
        self.bevel_prism((px, deck_y - 0.24, pz), pad_r + 0.16, pad_r, 0.48, 12, stone_a, "stone", bevel=0.05)

        # 12 radial carved border flagstones flush at y = deck_y (0.28m)
        for i in range(12):
            a = TAU * i / 12
            rm = pad_r - 0.52
            cx = px + rm * math.sin(a)
            cz = pz + rm * math.cos(a)
            paint = stone_a if i % 2 == 0 else stone_b
            self.chamfer_box((cx, deck_y - 0.11, cz), (2.15, 0.22, 0.92), paint, "stone", bevel=0.03, rotation=(0, a, 0), shade=self.rng.uniform(0.94, 1.05))

        # Flush inlaid brass compass ring & 12 cardinal ticks (top strictly at deck_y + 0.016 = 0.296m!)
        ring_pts = [
            (px + (pad_r - 1.05) * math.cos(TAU * i / 18), deck_y + 0.004, pz + (pad_r - 1.05) * math.sin(TAU * i / 18))
            for i in range(18)
        ]
        self.pipe_sweep(ring_pts, 0.014, "brass", "metal", sides=5, closed=True)
        inner_pts = [
            (px + 1.85 * math.cos(TAU * i / 14), deck_y + 0.004, pz + 1.85 * math.sin(TAU * i / 14))
            for i in range(14)
        ]
        self.pipe_sweep(inner_pts, 0.012, "brass_bright", "metal", sides=5, closed=True)
        for i in range(12):
            a = TAU * i / 12
            rt = pad_r - 1.48
            t_len = 0.68 if i % 3 == 0 else 0.38
            self.simple_box(
                (px + rt * math.sin(a), deck_y - 0.004, pz + rt * math.cos(a)),
                (0.11, 0.032, t_len),
                "brass_bright" if i % 3 == 0 else "brass",
                "metal",
                rotation=(0, a, 0),
            )

        # Mooring bollards placed safely outside r = 5.38m clearance perimeter
        for side_ang in (-0.62, 0.68):
            ba = self.ship_yaw + math.pi + side_ang
            bx = px + 5.42 * math.sin(ba)
            bz = pz + 5.42 * math.cos(ba)
            self.chamfer_box((bx, deck_y - 0.22, bz), (0.85, 0.44, 0.85), stone_b, "stone", bevel=0.04)
            b_mat = xform_matrix((bx, deck_y, bz))
            self.lathe_part([
                (0.0, 0.24, 0.24, 0.6),
                (0.12, 0.19, 0.19, 0.8),
                (0.54, 0.18, 0.18, 0.85),
                (0.68, 0.27, 0.27, 1.0),
                (0.76, 0.16, 0.16, 0.9),
            ], "brass", "metal", matrix=b_mat, steps=10, cap_ends=True)

    def build_stone_arch(self, center, radius, arch_thick, depth, n_stones, paint_a, paint_b, yaw=0.0, pointed=0.0):
        """True masonry arch built from individual trapezoidal voussoir blocks + proud chamfered keystone."""
        base_m = xform_matrix(center, (0.0, yaw, 0.0))
        mid_idx = n_stones // 2
        for i in range(n_stones):
            u0 = i / n_stones
            u1 = (i + 1) / n_stones
            um = (u0 + u1) * 0.5
            ang = math.pi * (1.0 - um)
            px = math.cos(ang) * radius
            py = math.sin(ang) * radius + pointed * (1.0 - abs(um - 0.5) * 2.0) * radius * 0.36
            tang_ang = (um - 0.5) * math.pi * (1.0 + pointed * 0.22)
            is_key = (i == mid_idx)
            arc_w = (math.pi * radius / n_stones) * (1.08 if is_key else 0.91)
            th = arch_thick * (1.24 if is_key else 1.0)
            dp = depth * (1.16 if is_key else 1.0)
            paint = paint_b if is_key else (paint_a if i % 2 == 0 else paint_b)
            m = base_m @ xform_matrix((px, py, 0.0), (0.0, 0.0, -tang_ang))
            if is_key:
                self.chamfer_box((0, 0, 0), (arc_w, th, dp), paint, "stone", bevel=0.025, shade=self.rng.uniform(0.94, 1.08), matrix=m)
            else:
                self.simple_box((0, 0, 0), (arc_w, th, dp), paint, "stone", smooth=False, shade=self.rng.uniform(0.91, 1.06), matrix=m)

    def build_conical_shingle_roof(self, base_center, radius, height, sides, n_rows, tiles_base, paints, yaw=0.0, ridge_paint="brass"):
        """Multi-course shingled spire or cupola roof with timber backing cone and metal hip ribs."""
        cx, cy, cz = base_center
        # Inner dark backing cone prevents light leaks between individual shingles
        self.bevel_prism((cx, cy + height * 0.46, cz), radius * 0.92, 0.14, height * 0.92, sides, "walnut", "timber", bevel=0.03, rotation=(0, yaw, 0))

        slope_len = math.hypot(radius, height)
        pitch = math.atan2(height, radius)
        row_len = (slope_len / n_rows) * 1.24

        for row in range(n_rows):
            t = (row + 0.42) / n_rows
            ry = cy + t * height
            rr = radius * (1.03 - t * 0.90)
            n_tiles = max(sides, round(tiles_base * (1.05 - t * 0.72)))
            tile_w = (TAU * rr / n_tiles) * 1.08
            stagger = (row % 2) * (TAU / (n_tiles * 2.0))
            for it in range(n_tiles):
                a = yaw + stagger + TAU * it / n_tiles
                tx = cx + rr * math.sin(a)
                tz = cz + rr * math.cos(a)
                # Local Z points down-slope (+outward & down), local Y is outward roof normal
                m = xform_matrix((tx, ry, tz), (0.0, a, 0.0)) @ xform_matrix((0, 0, 0), (pitch + self.rng.uniform(-0.03, 0.03), 0.0, 0.0))
                p_choice = paints[(row + it) % len(paints)]
                self.roof_shingle(m, tile_w, row_len * (1.0 - 0.18 * t), 0.075, p_choice, shade=self.rng.uniform(0.88, 1.08))

        # Metal hip ribs along polygon corners
        for s in range(sides):
            a = yaw + TAU * s / sides
            p_eave = (cx + radius * 1.04 * math.sin(a), cy - 0.04, cz + radius * 1.04 * math.cos(a))
            p_apex = (cx + 0.10 * math.sin(a), cy + height + 0.05, cz + 0.10 * math.cos(a))
            self.pipe_sweep([p_eave, p_apex], 0.036, ridge_paint, "metal", sides=6)

    def build_storm_lantern(self, base_pos, height=2.15, arm_dir=(0.0, 0.35), scale=1.0):
        """Wrought-iron hook post with brass cap and warm ember lantern core."""
        bx, by, bz = base_pos
        if self.in_pad_zone(bx, bz, 5.05):
            return
        dx, dz = arm_dir
        top_y = by + height * scale
        tip = (bx + dx * scale, top_y - 0.12 * scale, bz + dz * scale)
        self.bevel_prism((bx, by + 0.14 * scale, bz), 0.18 * scale, 0.13 * scale, 0.28 * scale, 6, "iron_dark", "metal", bevel=0.02)
        self.pipe_sweep([
            (bx, by + 0.22 * scale, bz),
            (bx, top_y, bz),
            (bx + dx * 0.55 * scale, top_y + 0.16 * scale, bz + dz * 0.55 * scale),
            tip,
        ], 0.036 * scale, "iron_dark", "metal", sides=6)
        lx, ly, lz = tip[0], tip[1] - 0.20 * scale, tip[2]
        self.chamfer_box((lx, ly, lz), (0.22 * scale, 0.28 * scale, 0.22 * scale), "lamp_warm", "ember", bevel=0.03 * scale)
        self.bevel_prism((lx, ly + 0.19 * scale, lz), 0.22 * scale, 0.05 * scale, 0.14 * scale, 6, "brass", "metal", bevel=0.015)
        self.simple_box((lx, ly - 0.16 * scale, lz), (0.18 * scale, 0.04 * scale, 0.18 * scale), "iron", "metal")

    def build_pine_tree(self, base_pos, height=4.4, layers=4, scale=1.0):
        """Handcrafted storybook tree with root-flared trunk and plump multi-sphere canopy puffs."""
        bx, by, bz = base_pos
        if self.in_pad_zone(bx, bz, 5.25):
            return
        lean_x = self.rng.uniform(-0.26, 0.26) * scale
        lean_z = self.rng.uniform(-0.26, 0.26) * scale
        self.pipe_sweep([
            (bx, by - 0.12, bz),
            (bx + lean_x * 0.35, by + height * 0.26, bz + lean_z * 0.35),
            (bx + lean_x * 0.85, by + height * 0.56, bz + lean_z * 0.85),
        ], [0.26 * scale, 0.17 * scale, 0.09 * scale], "walnut", "timber", sides=8)
        for ri in range(3):
            ra = TAU * ri / 3 + self.rng.uniform(0, 0.6)
            self.pipe_sweep([
                (bx + math.cos(ra) * 0.34 * scale, by - 0.04, bz + math.sin(ra) * 0.34 * scale),
                (bx + math.cos(ra) * 0.12 * scale, by + 0.36 * scale, bz + math.sin(ra) * 0.12 * scale),
            ], [0.08 * scale, 0.11 * scale], "oak", "timber", sides=6)

        cx = bx + lean_x * 0.82
        cz = bz + lean_z * 0.82
        cy = by + height * 0.56
        puff_specs = [
            (0.0, 0.06, 0.0, 1.18, 0.96, "meadow_green"),
            (-0.62, -0.14, 0.36, 0.86, 0.76, "pine_mid"),
            (0.64, -0.10, 0.28, 0.84, 0.74, "meadow_warm"),
            (0.12, -0.12, -0.64, 0.88, 0.76, "pine_deep"),
            (-0.34, 0.46, -0.20, 0.82, 0.74, "meadow_warm"),
            (0.28, 0.54, 0.18, 0.76, 0.70, "leaf_bright"),
            (0.0, 0.86, 0.0, 0.64, 0.58, "leaf_bright"),
        ]
        for ox, oy, oz, rx, ry, p_col in puff_specs[: max(5, layers + 3)]:
            px = cx + ox * scale
            py = cy + oy * scale
            pz = cz + oz * scale
            if self.in_pad_zone(px, pz, 4.85):
                continue
            prof = [
                (-ry * scale, rx * 0.28 * scale, rx * 0.28 * scale, 0.25),
                (-ry * 0.62 * scale, rx * 0.84 * scale, rx * 0.82 * scale, 0.35),
                (-ry * 0.12 * scale, rx * 1.02 * scale, rx * 0.98 * scale, 0.45),
                (ry * 0.42 * scale, rx * 0.88 * scale, rx * 0.86 * scale, 0.65),
                (ry * 0.82 * scale, rx * 0.48 * scale, rx * 0.46 * scale, 0.82),
                (ry * scale, rx * 0.12 * scale, rx * 0.12 * scale, 0.90),
            ]
            m = xform_matrix(
                (px, py, pz),
                (self.rng.uniform(-0.08, 0.08), self.rng.uniform(0, TAU), self.rng.uniform(-0.08, 0.08)),
            )
            self.lathe_part(prof, p_col, "foliage", matrix=m, steps=11, smooth=True, shade=self.rng.uniform(0.92, 1.08), cap_ends=True)

    def build_gear_ring_3d(self, radius, rim_w, thick, n_teeth, tooth_len, paint_rim, paint_tooth, tilt=(0.0, 0.0, 0.0), rivets=12):
        """Detailed toothed brass astrolabe gear ring centered at local origin (0, 0, 0) in XY or XZ plane."""
        rot_m = xform_matrix((0.0, 0.0, 0.0), tilt)
        # Closed chamfered rim swept in XZ horizontal ring
        n_seg = max(24, n_teeth)
        mid_r = radius - rim_w * 0.5
        for sub_r, sub_y, p_name in (
            (mid_r, 0.0, paint_rim),
            (radius - 0.04, thick * 0.36, "brass_bright"),
            (radius - rim_w + 0.04, -thick * 0.36, "bronze"),
        ):
            pts = [
                rot_m @ Vector((sub_r * math.cos(TAU * i / n_seg), sub_y, sub_r * math.sin(TAU * i / n_seg)))
                for i in range(n_seg)
            ]
            rad = thick * 0.46 if sub_y == 0.0 else thick * 0.16
            self.pipe_sweep(pts, rad, p_name, "metal", sides=6, closed=True)

        # Precision chamfered outer gear teeth
        tooth_w = (TAU * radius / n_teeth) * 0.46
        for i in range(n_teeth):
            a = TAU * i / n_teeth
            tm = rot_m @ xform_matrix(((radius + tooth_len * 0.42) * math.sin(a), 0.0, (radius + tooth_len * 0.42) * math.cos(a)), (0.0, a, 0.0))
            self.simple_box((0, 0, 0), (tooth_w, thick * 0.76, tooth_len), paint_tooth, "metal", shade=0.96 + (i % 2) * 0.06, matrix=tm)

        # Perimeter degree ticks & raised hex rivets
        up_n = (rot_m.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
        for ir in range(rivets):
            a = TAU * (ir + 0.5) / rivets
            rp = rot_m @ Vector((mid_r * math.sin(a), thick * 0.44, mid_r * math.cos(a)))
            self.hex_rivet(rp, up_n, 0.048, 0.045, "brass_bright", "metal", sides=6)

    # --------------------------------------------------------------------------
    # Baking & Export
    # --------------------------------------------------------------------------
    def _build_bvh(self, parts_list, deps):
        solid_points = []
        solid_tris = []
        for obj, _paint, batch, _shade, _ef in parts_list:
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
        if not solid_tris:
            return None
        return BVHTree.FromPolygons(solid_points, solid_tris, all_triangles=True)

    @staticmethod
    def _sample_ao(occluders, ao_cache, p, n):
        if occluders is None:
            return 1.0, 0.0
        key = (
            round(p.x * 28), round(p.y * 28), round(p.z * 28),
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
        ray_limit = 1.45
        sky_limit = 3.80
        for rx, ry, rz in HEMI_RAYS:
            ray = t * rx + b * ry + n * rz
            _loc, _nrm, _idx, dist = occluders.ray_cast(origin, ray, ray_limit)
            if dist is not None:
                falloff = 1.0 - dist / ray_limit
                occ += falloff * falloff
            if ray.y > 0.35:
                sky_weight += ray.y
                _sloc, _snrm, _sidx, sdist = occluders.ray_cast(origin, ray, sky_limit)
                if sdist is not None:
                    sky_blocked += ray.y * (1.0 - sdist / sky_limit)

        ao = max(0.26, 1.0 - (occ / 24.0) * 0.86)
        shelter = (sky_blocked / sky_weight) if sky_weight > 1e-4 else 0.45
        res = (ao, shelter)
        ao_cache[key] = res
        return res

    @staticmethod
    def _bake_color(p, n, paint, batch, shade, ao, shelter, edge_wear):
        r, g, b = LINEAR_PALETTE[paint]
        x, y, z = p.x, p.y, p.z

        if batch == "ember":
            pulse = 0.92 + 0.12 * math.sin(x * 9.0 + z * 8.0 + y * 7.0)
            return [max(0, min(255, round(ch * shade * pulse * 255))) for ch in (r, g, b)]
        if batch == "crystal":
            wave = 0.90 + 0.14 * max(0.0, n.y) + 0.06 * math.sin(x * 3.1 + z * 2.7)
            return [max(0, min(255, round(ch * shade * wave * 255))) for ch in (r, g, b)]

        grain = math.sin(x * 5.7 + z * 4.9) * math.cos(y * 7.3 - x * 3.8)
        streak = 0.55 * math.sin(x * 8.3 + z * 7.9) + 0.30 * math.sin(x * 19.7 - z * 17.3)
        verticality = max(0.0, 1.0 - abs(n.y))
        drip = max(0.0, streak) * verticality * (0.32 + 0.68 * shelter)
        under_cliff = max(0.0, min(1.0, (y + 3.5) * 0.16))
        grime = 1.0 - drip * 0.16 - (1.0 - under_cliff) * 0.18

        if batch == "metal":
            polish = edge_wear * (0.15 + 0.08 * (1.0 - shelter))
            r = min(1.0, r * (1.0 + polish * 0.52) + polish * 0.045)
            g = min(1.0, g * (1.0 + polish * 0.48) + polish * 0.038)
            b = min(1.0, b * (1.0 + polish * 0.38) + polish * 0.024)
            if paint in ("copper", "bronze"):
                pat_amt = max(0.0, (1.0 - ao) * 0.52 + drip * 0.36 - edge_wear * 0.32) * 0.48
                pr, pg, pb = LINEAR_PALETTE["patina"]
                r = r * (1.0 - pat_amt) + pr * pat_amt
                g = g * (1.0 - pat_amt) + pg * pat_amt
                b = b * (1.0 - pat_amt) + pb * pat_amt
        elif batch == "roof":
            if paint == "copper_tile":
                pat_amt = max(0.0, (1.0 - ao) * 0.48 + drip * 0.40 - edge_wear * 0.25) * 0.52
                mr, mg, mb = LINEAR_PALETTE["patina_tile"]
            else:
                pat_amt = max(0.0, drip * 0.32 + (1.0 - ao) * 0.28 - edge_wear * 0.24) * 0.30
                mr, mg, mb = LINEAR_PALETTE["moss"]
            r = min(1.0, r * (1.0 - pat_amt) + mr * pat_amt + edge_wear * 0.032)
            g = min(1.0, g * (1.0 - pat_amt) + mg * pat_amt + edge_wear * 0.034)
            b = min(1.0, b * (1.0 - pat_amt) + mb * pat_amt + edge_wear * 0.028)
        elif batch == "stone":
            moss_zone = max(0.0, n.y) * max(0.0, 1.0 - ao - 0.14) * (0.45 if y > -0.5 else 0.12)
            mr, mg, mb = LINEAR_PALETTE["moss"]
            r = min(1.0, r * (1.0 - moss_zone) + mr * moss_zone + edge_wear * 0.038)
            g = min(1.0, g * (1.0 - moss_zone) + mg * moss_zone + edge_wear * 0.035)
            b = min(1.0, b * (1.0 - moss_zone) + mb * moss_zone + edge_wear * 0.028)
        elif batch == "foliage":
            sun_crown = max(0.0, n.y) * 0.12
            r = min(1.0, r + sun_crown * 0.45)
            g = min(1.0, g + sun_crown * 0.65)
            b = min(1.0, b + sun_crown * 0.18)
        else:
            r = min(1.0, r + edge_wear * 0.026)
            g = min(1.0, g + edge_wear * 0.022)
            b = min(1.0, b + edge_wear * 0.016)

        sky_lift = 0.94 + 0.09 * max(0.0, n.y) + grain * 0.04
        factor = ao * grime * sky_lift * shade
        return [
            max(0, min(255, round(r * factor * 255))),
            max(0, min(255, round(g * factor * 255))),
            max(0, min(255, round(b * factor * 255))),
        ]

    def _pack_parts_group(self, parts_list, occluders, deps, pivot_offset=(0.0, 0.0, 0.0), check_pad=True):
        ao_cache = {}
        piv = Vector(pivot_offset)
        batches = {name: [] for name in STANDARD_BATCHES}

        for obj, paint, batch, shade, edge_flags in parts_list:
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
                    if check_pad and math.hypot(p.x - self.ship_x, p.z - self.ship_z) <= 4.55:
                        assert p.y <= 0.34, (
                            f"[{self.key}] Pad obstacle violation at ({p.x:.2f}, {p.y:.2f}, {p.z:.2f}) "
                            f"inside 4.55m of shipPose ({self.ship_x}, {self.ship_z}) from {obj.name}"
                        )
                    cn = mesh.corner_normals[loop_idx].vector
                    n = (n_mat @ cn).normalized()
                    avg_len = v_norm_sum[vi].length / max(1, v_norm_cnt[vi])
                    curv_wear = max(0.0, min(1.0, (1.0 - avg_len) * 3.0))
                    ef = edge_flags[vi] if (edge_flags is not None and vi < len(edge_flags)) else 0.35
                    wear = max(ef, curv_wear)
                    if solid:
                        ao, shelter = self._sample_ao(occluders, ao_cache, p, n)
                    else:
                        ao, shelter = 1.0, 0.0
                    rgb = self._bake_color(p, n, paint, batch, shade, ao, shelter, wear)
                    lp = p - piv
                    for coord in (lp.x, lp.y, lp.z):
                        assert abs(coord) < 31.8, f"[{self.key}] Coordinate {coord:.2f} exceeds int16 scale 1024 range"
                    packed_v = struct.pack(
                        "<3h3b3B",
                        max(-32767, min(32767, round(lp.x * POSITION_SCALE))),
                        max(-32767, min(32767, round(lp.y * POSITION_SCALE))),
                        max(-32767, min(32767, round(lp.z * POSITION_SCALE))),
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

        encoded, vert_count, tri_count = pack_batches(batches)
        return encoded, vert_count, tri_count, len(ao_cache)

    def bake_and_cleanup(self, anchor, station):
        t_b = time.perf_counter()
        deps = bpy.context.evaluated_depsgraph_get()
        static_bvh = self._build_bvh(self.static_parts, deps)
        static_batches, s_verts, s_tris, s_ao = self._pack_parts_group(self.static_parts, static_bvh, deps)

        anim_payload = {}
        a_verts_total = 0
        a_tris_total = 0
        for part_name, info in self.anim_parts.items():
            part_bvh = self._build_bvh(info["parts"], deps)
            p_batches, pv, pt, _pao = self._pack_parts_group(
                info["parts"], part_bvh, deps, pivot_offset=info["pivot"]
            )
            anim_payload[part_name] = {
                "pivot": info["pivot"],
                "batches": p_batches,
            }
            a_verts_total += pv
            a_tris_total += pt

        tot_parts = self.total_parts
        tot_tris = s_tris + a_tris_total
        tot_verts = s_verts + a_verts_total

        stats = {
            "static": mesh_stats(self.static_parts, static_batches),
            "animated": {
                key: mesh_stats(info["parts"], anim_payload[key]["batches"])
                for key, info in self.anim_parts.items()
            },
        }
        stats["props"] = self.detail_stats
        # Keep the original environment budget separate from the new articulated figure.
        assert 1400 <= stats["static"]["parts"] <= tot_parts <= 2000, (self.key, stats)
        assert 24000 <= tot_tris <= 48000, (self.key, tot_tris)

        pad = (self.ship_x, .28, self.ship_z, 4.55)
        for name, (pivot, batches, parts, tris) in build_artisan(anchor, station, pad).items():
            anim_payload[name] = {"pivot": pivot, "scale": ARTISAN_SCALE, "batches": batches}
            stats["animated"][name] = mesh_stats(range(parts), batches)
            tot_parts += parts
            tot_verts += sum(len(base64.b64decode(b[0]))//12 for b in batches.values())
            tot_tris += tris
            a_tris_total += tris

        for obj in self._all_objs:
            bpy.data.objects.remove(obj, do_unlink=True)
        for mesh in self._all_meshes:
            bpy.data.meshes.remove(mesh)
        bpy.data.collections.remove(self.collection)

        print(
            f"[{self.key}] {tot_parts} micro-parts | {tot_verts} unique verts | "
            f"{tot_tris} tris (static {s_tris} + anim {a_tris_total}) | "
            f"animParts={list(anim_payload.keys())} | {s_ao} AO samples in {time.perf_counter() - t_b:.2f}s"
        )
        return {
            "batches": static_batches,
            "animParts": anim_payload,
            "mounts": self.mounts,
            "stats": stats,
        }, tot_parts, tot_verts, tot_tris


# ==============================================================================
# ISLAND 2: TWIN COMPASS CLIFFS (SFT & DPO CONTRAST LIGHTHOUSES)
# ==============================================================================
def build_island_2():
    b = IslandBuilder("island-2", ship_pose=(-6.2, 0.28, 9.6, 0.06), seed=202602)
    b.mounts.update({
        "compassPivot": [-1.4, 0.92, 0.6],
        "sftDemo": [-8.4, 8.0, -5.8],
        "dpoTruth": [5.6, 8.0, -5.8],
        "leftBeacon": [-8.4, 11.4, -5.8],
        "rightBeacon": [5.6, 12.4, -5.8],
    })

    # 1. Multi-tiered chamfered basalt cliff & columnar basalt root cluster
    b.bevel_prism((-1.2, -0.58, -1.2), 18.8, 19.4, 1.72, 16, "basalt_mid", "stone", bevel=0.14)
    b.bevel_prism((-1.2, -2.55, -1.3), 14.6, 17.8, 2.55, 14, "basalt_deep", "stone", bevel=0.18, rotation=(0, 0.2, 0))
    b.bevel_prism((-1.2, -6.20, -1.4), 3.2, 13.8, 5.20, 12, "basalt_deep", "stone", bevel=0.22, rotation=(0, 0.35, 0))
    b.bevel_prism((-1.2, -10.2, -1.4), 0.35, 3.3, 3.40, 8, "basalt_deep", "stone", bevel=0.12)

    # 28 hexagonal columnar basalt pillars hugging cliff perimeter
    for i in range(28):
        a = TAU * i / 28 + 0.08
        rad = 17.4 + (i % 3) * 0.95
        cx = -1.2 + rad * math.cos(a)
        cz = -1.2 + rad * math.sin(a)
        if b.in_pad_zone(cx, cz, 5.6):
            continue
        col_h = 3.6 + (i % 4) * 1.15
        top_y = 0.22 - (i % 3) * 0.45
        b.bevel_prism(
            (cx, top_y - col_h * 0.5, cz),
            1.18, 1.12, col_h, 6,
            "basalt_deep" if i % 2 == 0 else "basalt_mid",
            "stone",
            bevel=0.07,
            rotation=(0, a, 0),
            shade=b.rng.uniform(0.86, 1.06),
        )

    # 5 detached floating basalt satellite islets
    for sa, sr, sy, ss in ((0.45, 22.0, -2.1, 1.5), (2.25, 21.8, -1.8, 1.7), (3.65, 22.5, -2.8, 1.4), (4.85, 21.4, -2.2, 1.6), (5.75, 22.2, -1.9, 1.3)):
        ix, iz = -1.2 + sr * math.cos(sa), -1.2 + sr * math.sin(sa)
        if b.in_pad_zone(ix, iz, 6.2):
            continue
        b.bevel_prism((ix, sy, iz), 0.35 * ss, 1.45 * ss, 2.5 * ss, 7, "basalt_deep", "stone", bevel=0.08)
        b.bevel_prism((ix, sy + 1.35 * ss, iz), 1.48 * ss, 1.35 * ss, 0.42 * ss, 7, "meadow_green", "foliage", bevel=0.07)

    # Terraced alpine meadow slabs & masonry coping blocks (flush below landing pad y=0.28m)
    b.bevel_prism((-1.4, 0.08, -1.4), 17.6, 17.2, 0.28, 16, "meadow_green", "foliage", bevel=0.08)
    b.bevel_prism((-1.4, 1.18, -8.84), 13.2, 12.6, 1.76, 12, "granite_warm", "stone", bevel=0.10, scale_xz=(1.08, 0.411))
    b.bevel_prism((-1.4, 2.08, -8.84), 12.6, 12.3, 0.18, 12, "meadow_warm", "foliage", bevel=0.05, scale_xz=(1.06, 0.415))

    # Flat carved landing pad at [-6.2, 0.28, 9.6] + curved causeway flagstones & concentric plaza paving
    b.build_landing_pad(deck_y=0.28, pad_r=4.85, stone_a="granite_light", stone_b="granite_warm")
    for ic in range(7):
        u = (ic + 1) / 8.0
        kx = -6.2 + (-1.4 - -6.2) * u
        kz = 9.6 + (4.2 - 9.6) * u
        ky = 0.27 if b.in_pad_zone(kx, kz, 5.4) else 0.30
        b.chamfer_box((kx, ky - 0.10, kz), (2.15, 0.20, 0.92), "granite_light" if ic % 2 == 0 else "granite_warm", "stone", bevel=0.03, rotation=(0, 0.62, 0))

    # Concentric carved stone rings & mossy Rim curb posts (replacing loose rectangular tofu blocks!)
    for ring_r, n_slabs in ((8.6, 26), (12.2, 32), (15.4, 36)):
        for i in range(n_slabs):
            a = TAU * (i + 0.5) / n_slabs
            sx = -1.4 + ring_r * math.cos(a)
            sz = 0.6 + ring_r * math.sin(a)
            if math.hypot(sx + 1.2, sz + 1.2) > 16.4 or b.in_pad_zone(sx, sz, 5.35):
                continue
            if sz < -2.6:
                continue
            b.chamfer_box(
                (sx, 0.21, sz),
                (1.18, 0.09, 1.48),
                "granite_warm" if (i + int(ring_r)) % 2 == 0 else "sandstone",
                "stone",
                bevel=0.02,
                rotation=(0, -a + math.pi * 0.5, 0),
                shade=b.rng.uniform(0.92, 1.06),
            )

    for i in range(32):
        a = TAU * i / 32
        kx = -1.2 + 17.3 * math.cos(a)
        kz = -1.2 + 17.3 * math.sin(a)
        if b.in_pad_zone(kx, kz, 6.2):
            continue
        b.chamfer_box((kx, 0.32, kz), (0.68, 0.24, 3.15), "granite_warm" if i % 2 == 0 else "sandstone", "stone", bevel=0.04, rotation=(0, -a, 0))
        if i % 2 == 0:
            b.bevel_prism((kx, 0.50, kz), 0.34, 0.28, 0.36, 6, "moss" if i % 4 == 0 else "granite_light", "foliage" if i % 4 == 0 else "stone", bevel=0.03)

    # Courser masonry wall stones along upper terrace retaining wall & plaza paving blocks
    for row in range(3):
        wy = 0.58 + row * 0.52
        for col in range(18):
            wx = -11.2 + col * 1.15 + (row % 2) * 0.48
            wz = -3.81 - abs(wx + 1.4) * .09
            b.simple_box((wx, wy, wz), (0.98, 0.42, 0.34), "granite_light" if (row + col) % 2 == 0 else "granite_warm", "stone", shade=b.rng.uniform(0.91, 1.07))

    # 2. Central sunken engraved brass astrolabe compass plaza at (-1.4, 0.42, 0.6)
    pcx, pcz = -1.4, 0.6
    b.bevel_prism((pcx, 0.34, pcz), 5.35, 5.20, 0.24, 16, "obsidian_mid", "stone", bevel=0.04)
    for i in range(20):
        a = TAU * i / 20
        sx = pcx + 5.15 * math.sin(a)
        sz = pcz + 5.15 * math.cos(a)
        if b.in_pad_zone(sx, sz, 5.15):
            continue
        b.simple_box((sx, 0.54, sz), (1.52, 0.32, 0.66), "granite_light" if i % 2 == 0 else "sandstone", "stone", rotation=(0, a, 0))
        if i % 2 == 0:
            b.hex_rivet((pcx + 4.35 * math.sin(a), 0.50, pcz + 4.35 * math.cos(a)), (0, 1, 0), 0.055, 0.04, "brass_bright", "metal")

    # Brass astrolabe inlay rings, degree ticks, 8-point star rays & 4 cardinal crystal pedestals
    for rr, rw, rp in ((4.35, 0.055, "brass"), (3.15, 0.048, "brass_bright"), (1.45, 0.052, "bronze")):
        pts = [(pcx + rr * math.cos(TAU * i / 18), 0.48, pcz + rr * math.sin(TAU * i / 18)) for i in range(18)]
        b.pipe_sweep(pts, rw, rp, "metal", sides=5, closed=True)

    for i in range(16):
        a = TAU * i / 16
        is_card = (i % 4 == 0)
        tr = 3.75
        b.simple_box(
            (pcx + tr * math.sin(a), 0.47, pcz + tr * math.cos(a)),
            (0.16 if is_card else 0.09, 0.05, 0.92 if is_card else 0.52),
            "brass_bright" if is_card else "brass",
            "metal",
            rotation=(0, a, 0),
        )
    for i in range(8):
        a = TAU * i / 8
        b.simple_box((pcx + 2.25 * math.sin(a), 0.475, pcz + 2.25 * math.cos(a)), (0.14, 0.045, 1.48), "brass", "metal", rotation=(0, a, 0))

    for i in range(4):
        a = TAU * i / 4 + math.pi * 0.25
        gx = pcx + 4.55 * math.sin(a)
        gz = pcz + 4.55 * math.cos(a)
        if b.in_pad_zone(gx, gz, 5.15):
            continue
        b.bevel_prism((gx, 0.72, gz), 0.36, 0.28, 0.56, 6, "granite_warm", "stone", bevel=0.03)
        b.crystal_gem((gx, 1.18, gz), 0.19, 0.44, "aqua_crystal" if i % 2 == 0 else "amber_gem", "crystal", sides=6)

    # Central compass pedestal hub
    b.lathe_part([
        (0.44, 0.78, 0.78, 0.5),
        (0.60, 0.66, 0.66, 0.9),
        (0.78, 0.46, 0.46, 0.95),
        (0.90, 0.38, 0.38, 1.0),
    ], "brass", "metal", matrix=xform_matrix((pcx, 0.0, pcz)), steps=14, cap_ends=True)

    # Dynamic Part: animParts.compassNeedle (hollow brass double-pointer compass needle)
    with b.anim_scope("compassNeedle", pivot=(-1.4, 0.92, 0.6)):
        np_x, np_y, np_z = -1.4, 0.92, 0.6
        b.lathe_part([
            (-0.012, 0.42, 0.42, 0.8),
            (0.06, 0.48, 0.48, 1.0),
            (0.16, 0.30, 0.30, 0.95),
        ], "brass_bright", "metal", matrix=xform_matrix((np_x, np_y, np_z)), steps=14, cap_ends=True)
        b.crystal_gem((np_x, np_y + 0.28, np_z), 0.18, 0.32, "sapphire_gem", "crystal", sides=8)

        # Openwork twin-truss North pointer (-Z direction) with glowing star-ember arrowhead
        for side in (-1, 1):
            b.pipe_sweep([
                (np_x + side * 0.26, np_y + 0.04, np_z - 0.30),
                (np_x + side * 0.32, np_y + 0.05, np_z - 1.55),
                (np_x + side * 0.06, np_y + 0.06, np_z - 3.15),
            ], 0.048, "brass_bright", "metal", sides=6)
            b.pipe_sweep([
                (np_x + side * 0.24, np_y + 0.03, np_z + 0.30),
                (np_x + side * 0.28, np_y + 0.03, np_z + 1.45),
                (np_x + side * 0.08, np_y + 0.03, np_z + 2.65),
            ], 0.044, "bronze", "metal", sides=6)

        for cross_z in (-0.95, -1.65, -2.35, 0.95, 1.65):
            w_bar = 0.52 if abs(cross_z) < 1.8 else 0.30
            b.simple_box((np_x, np_y + 0.04, np_z + cross_z), (w_bar, 0.05, 0.08), "brass", "metal")

        # North arrowhead & glowing ember core
        b.chamfer_box((np_x, np_y + 0.06, np_z - 3.35), (0.38, 0.08, 0.56), "brass_bright", "metal", bevel=0.02, rotation=(0, math.pi * 0.25, 0))
        b.chamfer_box((np_x, np_y + 0.11, np_z - 3.32), (0.20, 0.09, 0.30), "ember_gold", "ember", bevel=0.02, rotation=(0, math.pi * 0.25, 0))

        # South crescent counterweight ring & East-West vernier cross pointers
        cres_pts = [
            (np_x + 0.55 * math.sin(a), np_y + 0.04, np_z + 2.85 + 0.42 * math.cos(a))
            for a in (-1.9, -1.2, -0.5, 0.0, 0.5, 1.2, 1.9)
        ]
        b.pipe_sweep(cres_pts, 0.052, "brass", "metal", sides=6)
        for ew in (-1, 1):
            b.chamfer_box((np_x + ew * 0.85, np_y + 0.04, np_z), (1.05, 0.06, 0.14), "copper", "metal", bevel=0.015)

        for rv_z in (-0.6, -1.3, -2.0, 0.6, 1.3, 2.0):
            b.hex_rivet((np_x, np_y + 0.075, np_z + rv_z), (0, 1, 0), 0.042, 0.038, "brass_bright", "metal")

        for side, length in ((-1, 3.12), (1, 2.63)):
            for i in range(9):
                along = .57 + i * (length - .61) / 8
                center = (np_x, np_y + .066, np_z + side * along)
                b.simple_box(center, (.46 - .042 * i, .052, .105), "bronze" if i % 2 else "brass",
                             "metal", rotation=(0, side * .18, 0))
                for dx in (-1, 1):
                    b.hex_rivet((np_x + dx * (.18 - .017 * i), center[1] + .028, center[2]),
                                (0, 1, 0), .025, .021, sides=4)
        for i in range(12):
            a = i * TAU / 12
            b.hex_rivet((np_x + .34 * math.cos(a), np_y + .138, np_z + .34 * math.sin(a)),
                        (0, 1, 0), .036, .027, sides=5)

    # 3. Double-tier natural stone arch viaduct & timber-railed stairs linking plaza to twin towers
    # Curved 5-arch stone viaduct along arc centered at (-1.4, 0, 2.2) radius 6.6m (around z = -4.2)
    via_cx, via_cz, via_r = -1.4, 2.2, 6.3
    n_spans = 5
    ang_start, ang_end = -0.68, 0.68
    for ip in range(n_spans + 1):
        a = ang_start + (ang_end - ang_start) * (ip / n_spans)
        px = via_cx + via_r * math.sin(a)
        pz = via_cz - via_r * math.cos(a)
        # Pier base, shaft & capital
        b.simple_box((px, 0.62, pz), (0.86, 0.42, 1.15), "granite_warm", "stone", smooth=False, rotation=(0, -a, 0))
        b.chamfer_box((px, 1.72, pz), (0.68, 1.85, 0.96), "granite_light", "stone", bevel=0.04, rotation=(0, -a, 0))
        b.simple_box((px, 2.72, pz), (0.84, 0.24, 1.12), "sandstone", "stone", smooth=False, rotation=(0, -a, 0))
        if ip < n_spans:
            a_next = ang_start + (ang_end - ang_start) * ((ip + 1) / n_spans)
            am = (a + a_next) * 0.5
            ax = via_cx + via_r * math.sin(am)
            az = via_cz - via_r * math.cos(am)
            span_r = 0.72
            b.build_stone_arch((ax, 1.98, az), span_r, 0.26, 0.88, 7, "granite_warm", "sandstone", yaw=-am)

    # Upper viaduct timber deck planks & double timber guardrails
    n_planks = 20
    for ip in range(n_planks):
        a = ang_start + (ang_end - ang_start) * ((ip + 0.5) / n_planks)
        px = via_cx + via_r * math.sin(a)
        pz = via_cz - via_r * math.cos(a)
        b.simple_box((px, 2.90, pz), (0.42, 0.11, 1.48), "walnut" if ip % 2 == 0 else "oak", "timber", rotation=(0, -a, 0))
        if ip % 2 == 0:
            for side in (-0.64, 0.64):
                rr = via_r + side
                bx = via_cx + rr * math.sin(a)
                bz = via_cz - rr * math.cos(a)
                b.simple_box((bx, 3.35, bz), (0.11, 0.85, 0.11), "oak", "timber", rotation=(0, -a, 0))

    for side in (-0.64, 0.64):
        rr = via_r + side
        for ry in (3.32, 3.72):
            r_pts = [
                (via_cx + rr * math.sin(ang_start + (ang_end - ang_start) * (k / 10)), ry, via_cz - rr * math.cos(ang_start + (ang_end - ang_start) * (k / 10)))
                for k in range(11)
            ]
            b.pipe_sweep(r_pts, 0.042, "oak_warm", "timber", sides=6)

    # Twin stone stairs descending from terrace to compass plaza with timber handrails
    for side_s in (-1, 1):
        sx0 = -1.4 + side_s * 4.4
        for st in range(9):
            u = st / 8.0
            sy = 0.52 + u * 2.25
            sz = -1.6 - u * 2.35
            b.simple_box((sx0, sy, sz), (1.35, 0.24, 0.42), "granite_light" if st % 2 == 0 else "granite_warm", "stone", smooth=False)
            if st % 2 == 0:
                for rs in (-0.62, 0.62):
                    b.simple_box((sx0 + rs, sy + 0.48, sz), (0.10, 0.78, 0.10), "oak", "timber")
        for rs in (-0.62, 0.62):
            b.pipe_sweep([(sx0 + rs, 1.05, -1.6), (sx0 + rs, 3.30, -3.95)], 0.04, "oak_warm", "timber", sides=5)

    # Radial plaza paving flagstones around sunken compass rim (+24 micro-parts)
    for ipav in range(24):
        pa = TAU * ipav / 24 + 0.13
        px_p, pz_p = pcx + 6.05 * math.sin(pa), pcz + 6.05 * math.cos(pa)
        if not b.in_pad_zone(px_p, pz_p, 5.4):
            b.simple_box((px_p, 0.24, pz_p), (1.15, 0.10, 0.78), "granite_warm" if ipav % 2 == 0 else "cobble", "stone", rotation=(0, pa, 0), smooth=False)

    # 4. Twin Trade-Wind Lighthouses: Left SFT (-8.4, 2.1, -5.8) & Right DPO (5.6, 2.1, -5.8)
    tower_specs = [
        # Left SFT Lighthouse: warm ochre masonry, terracotta-copper roof tiles, Demo Etiquette Pan at y=8.0
        (-8.4, -5.8, 2.1, 8.2, ("copper_tile", "terracotta_warm", "patina_tile"), "ochre_stone", "granite_warm", 1, "amber_gem"),
        # Right DPO Lighthouse: taller crisp limestone masonry, verdigris copper spire, Truth Calibration Astrolabe at y=8.0
        (5.6, -5.8, 2.1, 9.2, ("patina_tile", "patina_bright", "copper_tile"), "granite_light", "limestone", -1, "aqua_crystal"),
    ]

    for tx, tz, base_y, shaft_h, roof_paints, stone_main, stone_quoin, facing_in, gem_col in tower_specs:
        # Octagonal stepped plinth
        b.bevel_prism((tx, base_y + 0.65, tz), 2.95, 2.65, 1.50, 8, "basalt_mid", "stone", bevel=0.07, rotation=(0, math.pi / 8, 0))
        # 3 tapered octagonal masonry shaft tiers
        tier_h = shaft_h / 3.0
        for it in range(3):
            y_mid = base_y + 1.40 + (it + 0.5) * tier_h
            r0 = 2.48 - it * 0.24
            r1 = 2.48 - (it + 1) * 0.24
            b.bevel_prism((tx, y_mid, tz), r0, r1, tier_h + 0.04, 8, stone_main, "stone", bevel=0.05, rotation=(0, math.pi / 8, 0))
            # Stone stringcourse cornice ring
            b.bevel_prism((tx, base_y + 1.40 + (it + 1) * tier_h, tz), r1 + 0.14, r1 + 0.12, 0.20, 8, stone_quoin, "stone", bevel=0.03, rotation=(0, math.pi / 8, 0))

        # Alternating corner quoin blocks & glowing narrow lancet windows
        for iq in range(7):
            qy = base_y + 1.85 + iq * (shaft_h - 0.8) / 6.5
            qr = 2.44 - (iq / 7.0) * 0.68
            for ic in range(4):
                ca = ic * (TAU / 4) + (iq % 2) * (math.pi / 4) + math.pi / 8
                qx = tx + qr * math.sin(ca)
                qz = tz + qr * math.cos(ca)
                b.simple_box((qx, qy, qz), (0.34, 0.36, 0.26), stone_quoin, "stone", rotation=(0, ca, 0), shade=b.rng.uniform(0.92, 1.08))

        # Ground arched oak doorway facing forward (+Z)
        b.chamfer_box((tx, base_y + 1.15, tz + 2.38), (1.15, 1.75, 0.24), "walnut", "timber", bevel=0.03)
        b.build_stone_arch((tx, base_y + 1.98, tz + 2.44), 0.66, 0.22, 0.32, 5, stone_quoin, "sandstone")

        # 3 vertical warm-lit windows
        for iw in range(3):
            wy = base_y + 3.4 + iw * 2.45
            wr = 2.32 - iw * 0.18
            wa = facing_in * 0.35
            wx = tx + wr * math.sin(wa)
            wz = tz + wr * math.cos(wa)
            framed_window(b, (wx, wy, wz), .48, .92, yaw=wa)
            b.simple_box((wx, wy - 0.50, wz + 0.05 * math.cos(wa)), (0.64, 0.12, 0.26), stone_quoin, "stone", rotation=(0, wa, 0))

        # Cantilevered wrought-iron spiral observation gallery at y = 7.85m (aligning with dropTargets y=8.0!)
        gal_y = 7.82
        gal_r = 3.05
        for ig in range(12):
            ga = TAU * ig / 12
            # Wrought-iron corbel bracket
            b.simple_box((tx + (gal_r - 0.52) * math.sin(ga), gal_y - 0.22, tz + (gal_r - 0.52) * math.cos(ga)), (0.10, 0.26, 0.98), "iron_dark", "metal", rotation=(-0.28, ga, 0))
            # Timber gallery deck sector plank
            b.simple_box((tx + (gal_r - 0.36) * math.sin(ga), gal_y - 0.04, tz + (gal_r - 0.36) * math.cos(ga)), (1.35, 0.10, 0.86), "walnut" if ig % 2 == 0 else "oak", "timber", rotation=(0, ga, 0))
            # Railing post
            b.pipe_sweep([
                (tx + gal_r * math.sin(ga), gal_y, tz + gal_r * math.cos(ga)),
                (tx + gal_r * math.sin(ga), gal_y + 0.78, tz + gal_r * math.cos(ga)),
            ], 0.032, "iron", "metal", sides=5)

        for rail_h, r_col in ((0.40, "iron"), (0.78, "brass")):
            g_pts = [(tx + gal_r * math.cos(TAU * k / 16), gal_y + rail_h, tz + gal_r * math.sin(TAU * k / 16)) for k in range(16)]
            b.pipe_sweep(g_pts, 0.036, r_col, "metal", sides=5, closed=True)
        for irv in range(12):
            ra = TAU * irv / 12
            b.simple_box((tx + (gal_r + 0.03) * math.sin(ra), gal_y - 0.04, tz + (gal_r + 0.03) * math.cos(ra)), (0.14, 0.14, 0.08), "brass", "metal", rotation=(0, ra, 0))

        # Calibration target shrine on front of gallery at y = 8.0m
        shrine_z = tz + gal_r - 0.15
        b.bevel_prism((tx, 8.15, shrine_z), 0.52, 0.42, 0.55, 6, "brass", "metal", bevel=0.03)
        b.crystal_gem((tx, 8.72, shrine_z), 0.26, 0.52, gem_col, "crystal", sides=8)

        # Exterior spiral cantilevered stone steps wrapping lower-to-mid tower
        for ist in range(10):
            sa = -1.6 + ist * 0.28
            sy = base_y + 1.8 + ist * 0.46
            sr = 2.68 - ist * 0.035
            b.simple_box((tx + sr * math.sin(sa), sy, tz + sr * math.cos(sa)), (0.36, 0.13, 0.72), stone_quoin, "stone", rotation=(0, sa, 0))

        # Warm-glass lantern room at top of shaft
        lan_y = base_y + 1.40 + shaft_h
        b.bevel_prism((tx, lan_y + 0.18, tz), 2.12, 2.18, 0.32, 8, "brass", "metal", bevel=0.04, rotation=(0, math.pi / 8, 0))
        for im in range(8):
            ma = TAU * im / 8 + math.pi / 8
            mx = tx + 1.78 * math.sin(ma)
            mz = tz + 1.78 * math.cos(ma)
            b.pipe_sweep([(mx, lan_y + 0.32, mz), (mx, lan_y + 2.05, mz)], 0.055, "brass_bright", "metal", sides=6)

        # Glowing beacon Fresnel lens & fire core inside lantern room
        b.bevel_prism((tx, lan_y + 1.18, tz), 1.32, 1.32, 1.42, 8, "lamp_warm", "ember", bevel=0.08)
        b.crystal_gem((tx, lan_y + 1.18, tz), 1.48, 1.15, "amber_gem", "crystal", sides=8)

        # Individual copper-tile conical cupola dome & lightning finial
        roof_y = lan_y + 2.05
        b.build_conical_shingle_roof((tx, roof_y, tz), radius=2.38, height=2.65, sides=8, n_rows=3, tiles_base=13, paints=roof_paints, yaw=math.pi / 8, ridge_paint="brass")
        # Weathervane crossbars & directional pennant on spire finial
        b.simple_box((tx + 0.24, roof_y + 3.55, tz), (0.48, 0.18, 0.04), "awning_gold" if facing_in > 0 else "awning_red", "cloth")
        b.simple_box((tx, roof_y + 3.35, tz), (0.66, 0.05, 0.05), "brass_bright", "metal")
        b.lathe_part([
            (0.0, 0.28, 0.28, 0.8),
            (0.22, 0.34, 0.34, 1.0),
            (0.45, 0.11, 0.11, 0.9),
            (1.35, 0.025, 0.025, 1.0),
        ], "brass_bright", "metal", matrix=xform_matrix((tx, roof_y + 2.58, tz)), steps=10, cap_ends=True)

    # High wrought-iron skybridge arch & striped signal awning uniting the twin lighthouses at y=8.0m
    sky_pts_l = []
    sky_pts_r = []
    for k in range(11):
        u = k / 10.0
        sx = -5.45 + u * (2.65 - -5.45)
        sy = 7.78 + math.sin(math.pi * u) * 0.72
        sky_pts_l.append((sx, sy, -5.35))
        sky_pts_r.append((sx, sy, -6.25))
        if k < 10:
            um = (k + 0.5) / 10.0
            mx = -5.45 + um * 8.10
            my = 7.82 + math.sin(math.pi * um) * 0.72
            b.simple_box((mx, my, -5.80), (0.72, 0.09, 1.02), "oak", "timber")
    b.pipe_sweep(sky_pts_l, 0.055, "iron_dark", "metal", sides=6)
    b.pipe_sweep(sky_pts_r, 0.055, "iron_dark", "metal", sides=6)
    b.pipe_sweep([(p[0], p[1] + 0.72, p[2]) for p in sky_pts_l], 0.036, "brass", "metal", sides=6)
    b.pipe_sweep([(p[0], p[1] + 0.72, p[2]) for p in sky_pts_r], 0.036, "brass", "metal", sides=6)

    # Striped cloth canopy & signal pennants over central skybridge pavilion
    for ic in range(5):
        cx = -2.8 + ic * 0.70
        b.simple_box((cx, 9.55, -5.80), (0.68, 0.07, 1.45), "awning_red" if ic % 2 == 0 else "sail_cream", "cloth")
    for px_p in (-2.9, 0.1):
        for pz_p in (-5.2, -6.4):
            b.pipe_sweep([(px_p, 8.5, pz_p), (px_p, 9.55, pz_p)], 0.03, "brass", "metal", sides=5)

    # 5. Layered pine trees & warm storm lanterns
    for tx, ty, tz, th, ts in (
        (-13.8, 0.35, -3.2, 4.8, 1.05),
        (-12.6, 0.35, 3.6, 4.2, 0.95),
        (-11.8, 2.10, -9.8, 5.2, 1.12),
        (-3.6, 2.10, -10.8, 4.6, 1.0),
        (1.8, 2.10, -10.6, 5.0, 1.08),
        (10.2, 2.10, -8.6, 4.9, 1.06),
        (12.2, 0.35, -1.8, 4.4, 0.98),
        (11.4, 0.35, 3.4, 3.9, 0.90),
    ):
        b.build_pine_tree((tx, ty, tz), height=th, layers=4, scale=ts)

    for lx, ly, lz, ax, az in (
        (-6.8, 0.38, 2.4, 0.25, 0.25),
        (3.8, 0.38, 1.8, -0.25, 0.25),
        (-5.2, 2.85, -3.1, 0.0, 0.32),
        (2.4, 2.85, -3.1, 0.0, 0.32),
        (-10.8, 2.15, -3.6, 0.25, 0.2),
        (8.2, 2.15, -3.6, -0.25, 0.2),
    ):
        b.build_storm_lantern((lx, ly, lz), height=2.05, arm_dir=(ax, az), scale=0.95)

    apron_details(b, b.static_parts, 2, b.mounts["shipPose"], (-1.2, -1.2, .17, 19.25, 16, "granite_warm", "basalt_mid"), {
        "lanternPath": (7.55, 0.22, 4.4),
        "planterPlaza": (4.75, 0.22, 6.9),
        "treePromenade": (9.2, 0.22, 6.4),
        "cart": (6.8, 0.22, 6.7),
        "pipes": (7.9, 0.22, 1),
        "mooring": (-0.25, 0.22, 11.1),
    })
    return b.bake_and_cleanup((5.6, .28, 4.9), 2)


# ==============================================================================
# ISLAND 3: TIDAL LIBRARY COVE (VENETIAN ARCADE & RAG SEARCH AIRSHIP)
# ==============================================================================
def build_island_3():
    b = IslandBuilder("island-3", ship_pose=(-5.8, 0.28, 9.4, 0.05), seed=202603)
    b.mounts.update({
        "airshipPivot": [4.6, 11.4, -5.6],
        "mooringMastTop": [8.8, 13.6, -6.4],
        "versionTag": [-8.6, 4.95, -0.8],
        "queryFocus": [5.6, 4.95, -1.2],
        "observatoryDeck": [-1.5, 8.4, -11.4],
    })

    # 1. Floating reef cove base, lagoon basin & flat ship dock at [3.5, 0.28, 10.6]
    b.bevel_prism((-1.2, -0.78, -1.4), 19.4, 20.0, 1.56, 18, "sandstone", "stone", bevel=0.14)
    b.bevel_prism((-1.2, -2.85, -1.5), 14.8, 18.2, 2.80, 16, "basalt_warm", "stone", bevel=0.18, rotation=(0, 0.18, 0))
    b.bevel_prism((-1.2, -6.60, -1.6), 2.8, 14.2, 5.10, 12, "basalt_deep", "stone", bevel=0.22, rotation=(0, 0.42, 0))

    # Glowing turquoise tidal lagoon water sheet in central cove basin
    b.bevel_prism((-1.5, 0.04, -1.6), 11.2, 11.4, 0.26, 18, "lagoon_water", "crystal", bevel=0.04)
    b.bevel_prism((-1.5, -0.06, -1.6), 8.2, 8.4, 0.24, 16, "lagoon_deep", "crystal", bevel=0.04)

    # Crescent stone quay promenade around north/west/east bay shore
    arc_cx, arc_cz = -1.5, -0.8
    b.build_landing_pad(deck_y=0.28, pad_r=4.85, stone_a="limestone", stone_b="granite_warm")

    for i in range(22):
        a = -0.62 * math.pi + (i / 21.0) * (1.24 * math.pi)
        qx = arc_cx + 10.2 * math.sin(a)
        qz = arc_cz - 10.2 * math.cos(a)
        if b.in_pad_zone(qx, qz, 6.8):
            continue
        b.chamfer_box((qx, 0.34, qz), (1.75, 0.56, 2.65), "limestone" if i % 2 == 0 else "granite_warm", "stone", bevel=0.04, rotation=(0, -a, 0))

    # 2. Two-story Venetian curved stone-arch arcade over-water library (10 bays)
    lib_r = 10.8
    n_bays = 10
    a_min, a_max = -0.54 * math.pi, 0.54 * math.pi

    for ib in range(n_bays + 1):
        a = a_min + (a_max - a_min) * (ib / n_bays)
        # Front arcade column line (r = 9.45) & rear library wall line (r = 12.15)
        fx = arc_cx + 9.45 * math.sin(a)
        fz = arc_cz - 9.45 * math.cos(a)

        # Tier 1 Venetian stone column (plinth + turned shaft + capital, y = 0.62..3.65)
        b.simple_box((fx, 0.82, fz), (0.66, 0.42, 0.66), "granite_warm", "stone", rotation=(0, -a, 0))
        b.lathe_part([
            (0.0, 0.25, 0.25, 0.7),
            (0.22, 0.22, 0.22, 0.5),
            (2.10, 0.20, 0.20, 0.5),
            (2.32, 0.27, 0.27, 0.95),
        ], "limestone", "stone", matrix=xform_matrix((fx, 1.02, fz)), steps=8, cap_ends=True)
        b.simple_box((fx, 3.48, fz), (0.68, 0.26, 0.68), "sandstone", "stone", rotation=(0, -a, 0))

        # Tier 2 Venetian stone column (y = 4.45..7.15)
        b.simple_box((fx, 4.62, fz), (0.58, 0.28, 0.58), "granite_warm", "stone", rotation=(0, -a, 0))
        b.lathe_part([
            (0.0, 0.21, 0.21, 0.7),
            (1.95, 0.18, 0.18, 0.5),
            (2.15, 0.24, 0.24, 0.95),
        ], "limestone", "stone", matrix=xform_matrix((fx, 4.76, fz)), steps=8, cap_ends=True)
        b.simple_box((fx, 7.04, fz), (0.62, 0.24, 0.62), "sandstone", "stone", rotation=(0, -a, 0))

        # Rear masonry pier buttress
        rx = arc_cx + 12.45 * math.sin(a)
        rz = arc_cz - 12.45 * math.cos(a)
        b.simple_box((rx, 4.2, rz), (0.72, 7.6, 0.72), "granite_warm", "stone", rotation=(0, -a, 0))

        if ib < n_bays:
            a_next = a_min + (a_max - a_min) * ((ib + 1) / n_bays)
            am = (a + a_next) * 0.5
            # Front arches on Tier 1 and Tier 2 with real voussoirs & keystones
            ax_f = arc_cx + 9.45 * math.sin(am)
            az_f = arc_cz - 9.45 * math.cos(am)
            b.build_stone_arch((ax_f, 3.42, az_f), 0.76, 0.24, 0.54, 5, "limestone", "ochre_stone", yaw=-am)
            b.build_stone_arch((ax_f, 6.95, az_f), 0.74, 0.22, 0.48, 5, "limestone", "ochre_stone", yaw=-am)

            # Spandrel frieze, floor slabs & upper balustrade
            b.simple_box((ax_f, 4.34, az_f), (1.72, 0.32, 0.68), "granite_warm", "stone", rotation=(0, -am, 0))
            b.simple_box((ax_f, 7.88, az_f), (1.72, 0.34, 0.72), "granite_warm", "stone", rotation=(0, -am, 0))

            # Gallery floor & ceiling timber decking
            gx = arc_cx + 10.85 * math.sin(am)
            gz = arc_cz - 10.85 * math.cos(am)
            b.simple_box((gx, 4.26, gz), (1.85, 0.22, 2.85), "walnut", "timber", rotation=(0, -am, 0))
            b.simple_box((gx, 7.78, gz), (1.88, 0.22, 2.90), "oak", "timber", rotation=(0, -am, 0))

            # Tier 2 stone balustrade balusters overlooking the lagoon
            for bal in (-0.48, 0.0, 0.48):
                ba = am + bal * 0.055
                bx = arc_cx + 9.42 * math.sin(ba)
                bz = arc_cz - 9.42 * math.cos(ba)
                b.simple_box((bx, 4.78, bz), (0.12, 0.58, 0.12), "limestone", "stone", rotation=(0, -ba, 0))
            b.simple_box((ax_f, 5.10, az_f), (1.58, 0.09, 0.22), "sandstone", "stone", rotation=(0, -am, 0))

            # Rear stucco wall panel with warm stained-glass study window
            wx = arc_cx + 12.22 * math.sin(am)
            wz = arc_cz - 12.22 * math.cos(am)
            b.simple_box((wx, 4.15, wz), (2.05, 7.35, 0.28), "stucco_cream" if ib % 2 == 0 else "stucco_warm", "timber", rotation=(0, -am, 0))
            framed_window(b, (wx - .16 * math.sin(am), 6.05, wz + .16 * math.cos(am)), .72, 1.15,
                          yaw=-am, shutters=False)

            # Deep walnut bookshelves packed with hundreds of colorful hardcover book spines!
            for tier_y in (1.95, 5.65):
                sx = arc_cx + 11.78 * math.sin(am)
                sz = arc_cz - 11.78 * math.cos(am)
                s_mat = xform_matrix((sx, tier_y, sz), (0.0, -am, 0.0))
                # Walnut bookcase frame & 3 shelves
                b.simple_box((0, 0, 0), (1.62, 2.15, 0.36), "walnut", "timber", matrix=s_mat)
                book_colors = ("book_red", "book_blue", "book_green", "book_gold", "book_plum", "ivory_page")
                for sh_idx, sh_y in enumerate((-0.68, -0.04, 0.60)):
                    # 4 clustered book-block trios per shelf (10 bays * 2 floors * 3 shelves * 3 clusters = 180 multi-book clusters!)
                    for bk in range(3):
                        bx_loc = -0.50 + bk * 0.50 + b.rng.uniform(-0.04, 0.04)
                        bh = b.rng.uniform(0.38, 0.52)
                        bw = b.rng.uniform(0.34, 0.44)
                        bc = book_colors[(ib + sh_idx * 2 + bk) % len(book_colors)]
                        b.simple_box((bx_loc, sh_y + bh * 0.5 - 0.24, -0.08), (bw, bh, 0.28), bc, "timber", shade=b.rng.uniform(0.88, 1.10), matrix=s_mat)

            # Warm brass wall reading sconce inside each bay
            lx = arc_cx + 10.35 * math.sin(am)
            lz = arc_cz - 10.35 * math.cos(am)
            b.chamfer_box((lx, 3.35, lz), (0.20, 0.26, 0.20), "lamp_warm", "ember", bevel=0.03)

    # Twin Venetian projecting reading loggia balconies at dropTargets: [-8.6, 4.95, -0.8] & [5.6, 4.95, -1.2]
    for vx, vz, vyaw, gem_c in ((-8.6, -0.8, 0.48, "amber_gem"), (5.6, -1.2, -0.48, "aqua_crystal")):
        b.bevel_prism((vx, 4.42, vz), 1.55, 1.72, 0.36, 8, "limestone", "stone", bevel=0.04)
        b.bevel_prism((vx, 2.35, vz), 0.55, 0.48, 3.85, 8, "granite_warm", "stone", bevel=0.04)
        b.bevel_prism((vx, 4.95, vz), 0.46, 0.38, 0.72, 6, "brass", "metal", bevel=0.03, rotation=(0, vyaw, 0))
        b.crystal_gem((vx, 5.58, vz), 0.25, 0.48, gem_c, "crystal", sides=8)

    # Curved slate-shingled pitched library roof (leaving central bays 4-5 open for brass stargazing terrace!)
    for ib in range(n_bays):
        if ib in (4, 5):
            continue
        a0 = a_min + (a_max - a_min) * (ib / n_bays)
        a1 = a_min + (a_max - a_min) * ((ib + 1) / n_bays)
        am = (a0 + a1) * 0.5
        # Inner timber rafters backing
        rx = arc_cx + 10.85 * math.sin(am)
        rz = arc_cz - 10.85 * math.cos(am)
        b.bevel_prism((rx, 8.42, rz), 1.65, 0.35, 1.15, 4, "walnut", "timber", bevel=0.03, rotation=(0, -am + math.pi * 0.25, 0))
        # Individual slate shingles on front (lagoon-facing) and rear slopes
        for slope_side in (-1, 1):
            for row in range(3):
                u = (row + 0.5) / 3.0
                rr = 10.85 + slope_side * (1.52 - u * 1.18)
                ry = 8.08 + u * 1.05
                for sub in (-0.26, 0.26):
                    sa = am + sub * (a1 - a0)
                    tx = arc_cx + rr * math.sin(sa)
                    tz = arc_cz - rr * math.cos(sa)
                    pitch = 0.58 * (-slope_side)
                    m = xform_matrix((tx, ry, tz), (0.0, -sa, 0.0)) @ xform_matrix((0, 0, 0), (pitch, 0.0, 0.0))
                    sp = "slate_blue" if (ib + row) % 2 == 0 else "slate_teal"
                    b.roof_shingle(m, 0.96, 0.82, 0.075, sp, shade=b.rng.uniform(0.90, 1.08))
        # Terracotta ridge cap tile
        b.chamfer_box((rx, 9.18, rz), (1.85, 0.16, 0.28), "terracotta_warm", "roof", bevel=0.03, rotation=(0, -am, 0))

    # Central rooftop Brass Stargazing Terrace at (-1.5, 8.1..10.6, -11.5)
    tcx, tcz = -1.5, -11.5
    b.bevel_prism((tcx, 8.18, tcz), 2.55, 2.58, 0.32, 8, "granite_light", "stone", bevel=0.04)
    for ir in range(8):
        ra = TAU * ir / 8 + math.pi / 8
        px, pz = tcx + 2.32 * math.sin(ra), tcz + 2.32 * math.cos(ra)
        b.pipe_sweep([(px, 8.32, pz), (px, 9.12, pz)], 0.04, "brass", "metal", sides=6)
    t_rail = [(tcx + 2.32 * math.cos(TAU * k / 16), 9.12, tcz + 2.32 * math.sin(TAU * k / 16)) for k in range(16)]
    b.pipe_sweep(t_rail, 0.045, "brass_bright", "metal", sides=6, closed=True)
    # Brass astronomical telescope & blue-cream Venetian awning
    b.pipe_sweep([(tcx - 0.5, 8.34, tcz + 0.4), (tcx - 0.5, 9.35, tcz + 0.4)], 0.065, "iron_dark", "metal", sides=6)
    b.pipe_sweep([(tcx - 0.5, 9.25, tcz + 0.8), (tcx - 0.5, 9.85, tcz - 0.3)], [0.16, 0.09], "brass_bright", "metal", sides=10)
    for ia in range(4):
        b.simple_box((tcx + 0.75 + (ia - 1.5) * 0.42, 10.05, tcz - 0.35), (0.40, 0.06, 1.65), "awning_blue" if ia % 2 == 0 else "sail_cream", "cloth", rotation=(0.12, 0, 0))
    for px_a in (tcx + 0.05, tcx + 1.45):
        b.pipe_sweep([(px_a, 8.34, tcz - 1.0), (px_a, 10.02, tcz - 1.0)], 0.032, "brass", "metal", sides=5)

    # 3. Oak-pile timber jetties extending into lagoon + mooring bollards + lantern frames + wrought-iron mooring mast
    for jx0, jz0, jdx, jdz, n_pl in ((-5.8, -3.6, 0.42, 0.40, 8), (2.4, -4.4, -0.35, 0.42, 8)):
        jyaw = math.atan2(jdx, jdz)
        for ip in range(n_pl):
            px = jx0 + jdx * ip * 0.65
            pz = jz0 + jdz * ip * 0.65
            if b.in_pad_zone(px, pz, 5.1):
                continue
            b.simple_box((px, 0.52, pz), (1.42, 0.09, 0.36), "oak" if ip % 2 == 0 else "oak_warm", "timber", rotation=(0, jyaw, 0))
            if ip % 2 == 0:
                for side in (-0.56, 0.56):
                    ox = px + math.cos(jyaw) * side
                    oz = pz - math.sin(jyaw) * side
                    b.pipe_sweep([(ox, -0.45, oz), (ox, 0.68, oz)], 0.085, "walnut", "timber", sides=6)
        # Timber lantern gantry at jetty tip
        tx = jx0 + jdx * (n_pl - 1) * 0.65
        tz = jz0 + jdz * (n_pl - 1) * 0.65
        if not b.in_pad_zone(tx, tz, 5.2):
            for side in (-0.58, 0.58):
                ox = tx + math.cos(jyaw) * side
                oz = tz - math.sin(jyaw) * side
                b.simple_box((ox, 1.45, oz), (0.11, 1.85, 0.11), "walnut", "timber")
            b.simple_box((tx, 2.36, tz), (1.36, 0.12, 0.14), "oak", "timber", rotation=(0, jyaw, 0))
            b.chamfer_box((tx, 2.02, tz), (0.20, 0.26, 0.20), "lamp_warm", "ember", bevel=0.03)
            b.hex_rivet((tx + math.cos(jyaw) * 0.45, 0.58, tz - math.sin(jyaw) * 0.45), (0, 1, 0), 0.13, 0.28, "brass", "metal")

    # Tall Wrought-Iron Lattice Airship Mooring Mast at (8.8, 0.5..14.2, -6.4)
    mx, mz = 8.8, -6.4
    b.bevel_prism((mx, 0.85, mz), 2.1, 1.85, 1.15, 8, "granite_warm", "stone", bevel=0.06)
    leg_tiers = 5
    mast_h = 11.4
    for il in range(4):
        la = TAU * il / 4 + math.pi * 0.25
        p_bot = (mx + 1.42 * math.cos(la), 1.35, mz + 1.42 * math.sin(la))
        p_top = (mx + 0.52 * math.cos(la), 1.35 + mast_h, mz + 0.52 * math.sin(la))
        b.pipe_sweep([p_bot, p_top], 0.085, "iron_dark", "metal", sides=6)

    for it in range(leg_tiers):
        u0 = it / leg_tiers
        u1 = (it + 1) / leg_tiers
        y0 = 1.35 + u0 * mast_h
        y1 = 1.35 + u1 * mast_h
        r0 = 1.42 - u0 * 0.90
        r1 = 1.42 - u1 * 0.90
        for il in range(4):
            a0 = TAU * il / 4 + math.pi * 0.25
            a1 = TAU * ((il + 1) % 4) / 4 + math.pi * 0.25
            c00 = (mx + r0 * math.cos(a0), y0, mz + r0 * math.sin(a0))
            c10 = (mx + r0 * math.cos(a1), y0, mz + r0 * math.sin(a1))
            c01 = (mx + r1 * math.cos(a0), y1, mz + r1 * math.sin(a0))
            c11 = (mx + r1 * math.cos(a1), y1, mz + r1 * math.sin(a1))
            b.pipe_sweep([c01, c11], 0.048, "iron", "metal", sides=5)
            b.pipe_sweep([c00, c11], 0.034, "iron_dark", "metal", sides=5)

    # Top circular wooden boarding platform, brass mooring cone & windsock
    plat_y = 1.35 + mast_h
    b.bevel_prism((mx, plat_y + 0.12, mz), 1.45, 1.48, 0.22, 12, "oak", "timber", bevel=0.03)
    m_rail = [(mx + 1.38 * math.cos(TAU * k / 14), plat_y + 0.78, mz + 1.38 * math.sin(TAU * k / 14)) for k in range(14)]
    b.pipe_sweep(m_rail, 0.035, "brass", "metal", sides=6, closed=True)
    for ir in range(6):
        ra = TAU * ir / 6
        b.pipe_sweep([(mx + 1.38 * math.cos(ra), plat_y + 0.2, mz + 1.38 * math.sin(ra)), (mx + 1.38 * math.cos(ra), plat_y + 0.78, mz + 1.38 * math.sin(ra))], 0.028, "iron", "metal", sides=5)
    b.lathe_part([
        (0.0, 0.24, 0.24, 0.7),
        (0.85, 0.12, 0.12, 0.9),
        (1.35, 0.32, 0.32, 1.0),
        (1.55, 0.05, 0.05, 1.0),
    ], "brass_bright", "metal", matrix=xform_matrix((mx, plat_y + 0.22, mz)), steps=10, cap_ends=True)
    b.pipe_sweep([(mx + 0.2, plat_y + 1.35, mz), (mx + 1.15, plat_y + 1.22, mz + 0.25)], [0.16, 0.06], "awning_red", "cloth", sides=8)

    # 4. Dynamic Part: animParts.airship (centered at [4.6, 11.4, -5.6])
    with b.anim_scope("airship", pivot=(4.6, 11.4, -5.6)):
        ax, ay, az = 4.6, 11.4, -5.6
        hull_y = ay + 0.72
        # Streamlined dirigible gasbag rotated along X/Z heading toward bow (-X, +Z)
        ship_yaw = -0.35
        hull_m = xform_matrix((ax, hull_y, az), (0.0, ship_yaw, 0.0)) @ xform_matrix((0, 0, 0), (math.pi * 0.5, 0.0, 0.0))
        b.lathe_part([
            (-2.65, 0.06, 0.06, 0.9),
            (-2.15, 0.62, 0.58, 0.5),
            (-1.25, 1.16, 1.08, 0.4),
            (0.0, 1.38, 1.28, 0.35),
            (1.35, 1.18, 1.10, 0.4),
            (2.25, 0.66, 0.62, 0.5),
            (2.75, 0.08, 0.08, 0.95),
        ], "sail_cream", "cloth", matrix=hull_m, steps=16, cap_ends=True)

        # 8 longitudinal brass/crimson hull ribs + bow & stern brass nose cones
        ship_frame = xform_matrix((ax, hull_y, az), (0.0, ship_yaw, 0.0))
        for ir in range(8):
            ra = TAU * ir / 8
            rib_pts = []
            for iz_s, r_mul in ((-2.45, 0.25), (-1.45, 0.86), (0.0, 1.02), (1.45, 0.88), (2.52, 0.26)):
                rx_l = 1.39 * r_mul * math.cos(ra)
                ry_l = 1.29 * r_mul * math.sin(ra)
                rib_pts.append(ship_frame @ Vector((rx_l, ry_l, iz_s)))
            r_col = "awning_red" if ir % 2 == 0 else "brass"
            r_bat = "cloth" if ir % 2 == 0 else "metal"
            b.pipe_sweep(rib_pts, 0.042, r_col, r_bat, sides=6)

        for z_cone, c_len in ((2.72, 0.36), (-2.62, -0.34)):
            cm = ship_frame @ xform_matrix((0, 0, z_cone), (math.pi * 0.5 if c_len > 0 else -math.pi * 0.5, 0, 0))
            b.bevel_prism((0, 0, 0), 0.26, 0.04, abs(c_len), 8, "brass_bright", "metal", bevel=0.02, matrix=cm)

        # Lateral wing sails & aft rudder fins (`cloth` + `timber`)
        for side in (-1, 1):
            wm = ship_frame @ xform_matrix((side * 1.75, -0.05, -0.15), (0.0, 0.0, side * 0.14))
            b.simple_box((0, 0, 0), (1.28, 0.05, 1.45), "sail_cream", "cloth", matrix=wm)
            b.simple_box((0, 0.03, 0.68), (1.32, 0.07, 0.09), "oak", "timber", matrix=wm)
            b.simple_box((0, 0.03, -0.68), (1.32, 0.07, 0.09), "oak", "timber", matrix=wm)

        rm = ship_frame @ xform_matrix((0.0, 0.95, -2.15))
        b.simple_box((0, 0, 0), (0.06, 0.95, 1.05), "awning_red", "cloth", matrix=rm)

        # Suspended walnut gondola boat cabin with glowing reading portholes & 4-blade brass propeller
        gond_frame = xform_matrix((ax, ay - 1.25, az), (0.0, ship_yaw, 0.0))
        b.chamfer_box((0, -0.18, 0), (0.98, 0.28, 2.35), "walnut", "timber", bevel=0.04, matrix=gond_frame)
        b.chamfer_box((0, 0.18, 0.05), (1.08, 0.48, 1.85), "oak", "timber", bevel=0.04, matrix=gond_frame)
        b.chamfer_box((0, 0.18, 0.05), (1.14, 0.26, 1.25), "window_glow", "ember", bevel=0.02, matrix=gond_frame)
        b.chamfer_box((0, 0.46, 0.05), (1.16, 0.10, 1.95), "brass", "metal", bevel=0.02, matrix=gond_frame)

        # 6 suspension cables from hull band to gondola
        for side in (-1, 1):
            for gz_off in (-0.78, 0.0, 0.82):
                p_top = ship_frame @ Vector((side * 1.15, -0.62, gz_off * 1.25))
                p_bot = gond_frame @ Vector((side * 0.52, 0.42, gz_off))
                b.pipe_sweep([p_top, p_bot], 0.022, "iron_dark", "metal", sides=5)

        # Aft brass propeller hub & 4 pitched blades
        prop_p = gond_frame @ Vector((0.0, 0.12, -1.28))
        b.bevel_prism((0, 0, 0), 0.18, 0.12, 0.34, 8, "brass_bright", "metal", bevel=0.02, matrix=gond_frame @ xform_matrix((0, 0.12, -1.18), (math.pi * 0.5, 0, 0)))
        for ibl in range(4):
            ba = ibl * math.pi * 0.5 + 0.35
            bm = gond_frame @ xform_matrix((0.46 * math.cos(ba), 0.12 + 0.46 * math.sin(ba), -1.34), (0.32, 0.0, ba))
            b.simple_box((0, 0, 0), (0.76, 0.15, 0.04), "brass_bright", "metal", matrix=bm)

        # Nose searchlight crystal
        b.crystal_gem(tuple(gond_frame @ Vector((0.0, 0.16, 1.25))), 0.14, 0.24, "aqua_crystal", "crystal", sides=6)
        for side in (-1, 1):
            for i in range(5):
                z_w = -.64 + i * .31
                p_w = gond_frame @ Vector((side * .56, .19, z_w))
                framed_window(b, p_w, .20, .23, yaw=ship_yaw + side * math.pi / 2, shutters=False)
            for i in range(9):
                z_r = -1.02 + i * .25
                rv = gond_frame @ Vector((side * .48, -.13, z_r))
                b.hex_rivet(rv, (side, 0, 0), .027, .027, sides=5)
        for z_r, radius in ((-1.12, 1.10), (.02, 1.39), (1.32, 1.15)):
            pt = ship_frame @ Vector((0, 0, z_r))
            metal_loop(b, pt, radius, radius * .94, .028, "bronze", rotation=(0, ship_yaw, 0), steps=16)
        section(b, prop_p, [(-.10, .14, .14, 0), (.09, .092, .092, 0)], "brass", "metal",
                rotation=(math.pi / 2, ship_yaw, 0))

    # Cove foliage, radial Venetian quay flagstones & shore lanterns
    for ring_r, n_slabs in ((12.2, 28), (15.4, 34), (17.8, 38)):
        for i in range(n_slabs):
            a = TAU * (i + 0.5) / n_slabs
            sx = -1.2 + ring_r * math.cos(a)
            sz = -1.4 + ring_r * math.sin(a)
            if sz < 1.2 or math.hypot(sx + 1.2, sz + 1.4) > 18.6 or b.in_pad_zone(sx, sz, 5.25):
                continue
            b.chamfer_box(
                (sx, 0.02, sz),
                (1.38, 0.10, 1.62),
                "limestone" if (i + int(ring_r)) % 2 == 0 else "granite_warm",
                "stone",
                bevel=0.025,
                rotation=(0, -a + math.pi * 0.5, 0),
                shade=b.rng.uniform(0.93, 1.06),
            )

    for tx, ty, tz, th, ts in (
        (-13.8, 0.45, 2.8, 4.4, 1.0),
        (-12.4, 0.45, -7.8, 4.8, 1.06),
        (11.6, 0.45, -2.2, 4.3, 0.96),
        (10.8, 0.45, -9.8, 4.9, 1.08),
        (8.6, 0.15, 7.6, 3.8, 0.90),
        (12.2, 0.15, 3.8, 4.1, 0.95),
    ):
        b.build_pine_tree((tx, ty, tz), height=th, layers=4, scale=ts)

    for lx, ly, lz in ((-11.2, 0.45, 4.6), (1.8, 0.15, 7.4), (7.2, 0.15, 5.2), (9.2, 0.55, 2.6)):
        b.build_storm_lantern((lx, ly, lz), height=1.95, arm_dir=(0.0, 0.28), scale=0.92)

    apron_details(b, b.static_parts, 3, b.mounts["shipPose"], (-1.2, -1.4, -.08, 19.88, 18, "sandstone", "basalt_warm"), {
        "lanternPath": (9.5, 0, 8.5),
        "planterQuay": (4.05, 0, 10.5),
        "treeQuay": (10.4, 0, 10.6),
        "cart": (6.0, 0, 9.6),
        "pipes": (9.45, 0, 6.8),
        "mooring": (-0.1, 0, 11.3),
    })
    curator_x, curator_z = 4.8, 8.45
    b.chamfer_box((curator_x, .065, curator_z), (1.34, .11, 1.04), "granite_warm", "stone", bevel=.018)
    return b.bake_and_cleanup((curator_x, .12, curator_z), 3)


# ==============================================================================
# ISLAND 4: ASTROLABE VERIFIER PEAK (3-RING ARMILLARY & GOTHIC CLOCK BELL TOWER)
# ==============================================================================
def build_island_4():
    b = IslandBuilder("island-4", ship_pose=(-6.0, 0.28, 9.6, 0.06), seed=202604)
    b.mounts.update({
        "armillaryPivot": [5.2, 7.5, -2.4],
        "bellPivot": [-6.6, 16.8, -6.6],
        "cotGears": [-8.6, 8.2, -6.2],
        "rlvrBell": [-6.6, 16.4, -6.6],
    })

    # 1. Multi-tier alpine obsidian & granite peak base, winding stairs & landing pad at [3.5, 0.28, 10.5]
    b.bevel_prism((-0.8, -0.75, -1.2), 19.0, 19.6, 1.68, 16, "obsidian_mid", "stone", bevel=0.14)
    b.bevel_prism((-0.8, -2.95, -1.3), 14.2, 18.0, 3.00, 14, "obsidian", "stone", bevel=0.18, rotation=(0, 0.25, 0))
    b.bevel_prism((-0.8, -7.10, -1.4), 2.4, 13.8, 5.60, 12, "obsidian", "stone", bevel=0.22, rotation=(0, 0.4, 0))

    # Left-rear high summit terrace (y = 2.6m) for Gothic clock tower & right-front terrace (y = 1.6m) for observatory
    b.bevel_prism((-6.4, 1.32, -6.4), 8.2, 7.6, 2.56, 10, "obsidian_mid", "stone", bevel=0.12)
    b.bevel_prism((5.2, 0.82, -2.4), 6.2, 5.8, 1.56, 10, "granite_warm", "stone", bevel=0.10)
    b.bevel_prism((-0.8, 0.08, -0.8), 17.2, 16.8, 0.26, 16, "meadow_green", "foliage", bevel=0.07)

    # Under-cliff alpine ice-blue crystal veins & 22 obsidian columnar cliff ribs
    for i in range(22):
        ca = TAU * i / 22 + 0.12
        cx, cz = -0.8 + 17.8 * math.cos(ca), -1.2 + 17.8 * math.sin(ca)
        if b.in_pad_zone(cx, cz, 5.8):
            continue
        ch = 3.2 + (i % 4) * 1.1
        b.bevel_prism((cx, -0.35 - ch * 0.5, cz), 1.05, 0.96, ch, 6, "obsidian" if i % 2 == 0 else "obsidian_mid", "stone", bevel=0.06, rotation=(0, ca, 0))

    for ca, cr, cy in ((0.7, 15.8, -2.6), (2.3, 16.2, -3.1), (3.8, 15.5, -2.8), (5.1, 16.0, -3.0)):
        cx, cz = -0.8 + cr * math.cos(ca), -1.2 + cr * math.sin(ca)
        if not b.in_pad_zone(cx, cz, 5.6):
            b.crystal_gem((cx, cy, cz), 0.55, 2.2, "aqua_crystal", "crystal", sides=6, rotation=(0.35, ca, 0.25))

    b.build_landing_pad(deck_y=0.28, pad_r=4.85, stone_a="granite_light", stone_b="granite_warm")

    # Winding mountain stone steps, stone kerb blocks & wrought-iron handrail posts
    stair_path = [
        (-0.2, 0.34, 4.4), (-0.5, 0.48, 3.6), (-0.7, 0.62, 2.8), (-0.85, 0.76, 2.0), (-0.8, 0.90, 1.2), (-0.5, 1.04, 0.4),
        (0.2, 1.18, -0.4), (1.1, 1.34, -1.1), (2.1, 1.50, -1.7),
        (-1.4, 1.16, -0.4), (-2.2, 1.36, -1.2), (-3.0, 1.56, -2.0), (-3.8, 1.78, -2.8), (-4.6, 2.02, -3.6), (-5.3, 2.28, -4.4), (-5.9, 2.52, -5.2),
    ]
    for idx, (sx, sy, sz) in enumerate(stair_path):
        if b.in_pad_zone(sx, sz, 5.2):
            continue
        yaw = 0.35 if idx < 9 else -0.62
        b.simple_box((sx, sy - 0.12, sz), (1.75, 0.26, 0.76), "granite_light" if idx % 2 == 0 else "granite_warm", "stone", rotation=(0, yaw, 0))
        for side_r in (-0.82, 0.82):
            ox = sx + math.cos(yaw) * side_r
            oz = sz - math.sin(yaw) * side_r
            b.simple_box((ox, sy + 0.24, oz), (0.14, 0.56, 0.14), "obsidian_trim", "stone", rotation=(0, yaw, 0))
            if idx % 2 == 0:
                b.simple_box((ox, sy + 0.56, oz), (0.18, 0.10, 0.18), "brass", "metal", rotation=(0, yaw, 0))

    # Radial astronomical degree slabs & brass star inlays on observatory terrace
    for i in range(24):
        ra = TAU * i / 24
        b.simple_box((5.2 + 2.55 * math.sin(ra), 3.88, -2.4 + 2.55 * math.cos(ra)), (0.36, 0.08, 0.92), "obsidian_mid" if i % 2 == 0 else "granite_warm", "stone", rotation=(0, ra, 0))
        b.simple_box((5.2 + 1.75 * math.sin(ra), 3.91, -2.4 + 1.75 * math.cos(ra)), (0.08, 0.05, 0.46), "brass_bright" if i % 3 == 0 else "brass", "metal", rotation=(0, ra, 0))

    # 2. Right-front Astronomical Observatory Stone Plinth (5.2, 1.6..4.0, -2.4) + 3 Toothed Armillary Rings
    ox, oz = 5.2, -2.4
    b.bevel_prism((ox, 2.25, oz), 4.45, 4.15, 1.35, 8, "granite_warm", "stone", bevel=0.07, rotation=(0, math.pi / 8, 0))
    b.bevel_prism((ox, 3.32, oz), 3.45, 3.25, 0.86, 8, "granite_light", "stone", bevel=0.06, rotation=(0, math.pi / 8, 0))
    b.bevel_prism((ox, 3.82, oz), 3.35, 3.35, 0.16, 8, "brass", "metal", bevel=0.03, rotation=(0, math.pi / 8, 0))

    # 8 perimeter stone bollards & brass astrolabe guardrail around observatory platform
    for i in range(8):
        a = TAU * i / 8 + math.pi / 8
        px, pz = ox + 3.82 * math.sin(a), oz + 3.82 * math.cos(a)
        b.chamfer_box((px, 3.32, pz), (0.34, 0.82, 0.34), "granite_light", "stone", bevel=0.03, rotation=(0, a, 0))
        b.crystal_gem((px, 3.88, pz), 0.12, 0.24, "amber_gem" if i % 2 == 0 else "sapphire_gem", "crystal", sides=6)
    obs_rail = [(ox + 3.82 * math.cos(TAU * k / 16), 3.62, oz + 3.82 * math.sin(TAU * k / 16)) for k in range(16)]
    b.pipe_sweep(obs_rail, 0.04, "brass", "metal", sides=6, closed=True)

    # Heavy brass & iron meridian cradle yoke holding armillary sphere center at [5.2, 7.5, -2.4]
    arm_y = 7.5
    b.bevel_prism((ox, 4.25, oz), 1.15, 0.78, 0.76, 8, "iron_dark", "metal", bevel=0.04)
    cradle_pts = [
        (ox + 3.72 * math.sin(a), arm_y - 3.72 * math.cos(a), oz)
        for a in (-1.38, -1.05, -0.7, -0.35, 0.0, 0.35, 0.7, 1.05, 1.38)
    ]
    b.pipe_sweep(cradle_pts, 0.13, "iron_dark", "metal", sides=8)
    b.pipe_sweep([(p[0], p[1] + 0.14, p[2]) for p in cradle_pts], 0.055, "brass", "metal", sides=6)

    def ring_joinery(frame, radius, count):
        direction = frame.to_3x3() @ Vector((0, 1, 0))
        for i in range(count):
            a = i * TAU / count
            mat = frame @ xform_matrix((radius * math.sin(a), -.10, radius * math.cos(a)), (0, a, 0))
            shaped_panel(b, [(-.15, -.047), (.15, -.047), (.11, .055), (-.11, .055)], .19,
                         "bronze", "metal", mat)
            for dx in (-.09, .09):
                b.hex_rivet(mat @ Vector((dx, -.048, .048)), -direction, .035, .028, sides=5)

    # 3 Independent Dynamic Toothed Brass Armillary Rings (shared pivot [5.2, 7.5, -2.4])
    arm_piv = (5.2, 7.5, -2.4)
    with b.anim_scope("ringOuter", pivot=arm_piv):
        rot_o = xform_matrix(arm_piv, (0.38, 0.15, 0.22))
        n_teeth_o, rad_o = 28, 2.92
        pts_o = [rot_o @ Vector((rad_o * math.cos(TAU * i / 22), 0.0, rad_o * math.sin(TAU * i / 22))) for i in range(22)]
        b.pipe_sweep(pts_o, 0.14, "brass", "metal", sides=6, closed=True)
        pts_o2 = [rot_o @ Vector(((rad_o - 0.18) * math.cos(TAU * i / 22), 0.0, (rad_o - 0.18) * math.sin(TAU * i / 22))) for i in range(22)]
        b.pipe_sweep(pts_o2, 0.065, "bronze", "metal", sides=5, closed=True)
        ring_joinery(rot_o, rad_o, 12)
        for i in range(n_teeth_o):
            a = TAU * i / n_teeth_o
            tm = rot_o @ xform_matrix(((rad_o + 0.19) * math.sin(a), 0.0, (rad_o + 0.19) * math.cos(a)), (0, a, 0))
            b.simple_box((0, 0, 0), (0.16, 0.20, 0.24), "brass_bright", "metal", matrix=tm)
            # Fine vernier graduation tick on inner bezel
            vm = rot_o @ xform_matrix(((rad_o - 0.08) * math.sin(a), 0.13, (rad_o - 0.08) * math.cos(a)), (0, a, 0))
            b.simple_box((0, 0, 0), (0.04, 0.04, 0.16), "bronze", "metal", matrix=vm)
            if i % 2 == 0:
                rp = rot_o @ Vector((rad_o * math.sin(a), 0.15, rad_o * math.cos(a)))
                rn = (rot_o.to_3x3() @ Vector((0, 1, 0))).normalized()
                b.hex_rivet(rp, rn, 0.052, 0.048, "brass_bright", "metal")
        for ic in range(4):
            ca = ic * math.pi * 0.5
            gp = rot_o @ Vector(((rad_o - 0.05) * math.sin(ca), 0.18, (rad_o - 0.05) * math.cos(ca)))
            b.crystal_gem(tuple(gp), 0.12, 0.24, "amber_gem", "crystal", sides=6)

    with b.anim_scope("ringMid", pivot=arm_piv):
        rot_m = xform_matrix(arm_piv, (1.08, -0.32, 0.45))
        n_teeth_m, rad_m = 22, 2.24
        pts_m = [rot_m @ Vector((rad_m * math.cos(TAU * i / 18), 0.0, rad_m * math.sin(TAU * i / 18))) for i in range(18)]
        b.pipe_sweep(pts_m, 0.125, "copper", "metal", sides=6, closed=True)
        pts_m2 = [rot_m @ Vector(((rad_m - 0.16) * math.cos(TAU * i / 18), 0.0, (rad_m - 0.16) * math.sin(TAU * i / 18))) for i in range(18)]
        b.pipe_sweep(pts_m2, 0.055, "brass_bright", "metal", sides=5, closed=True)
        ring_joinery(rot_m, rad_m, 10)
        for i in range(n_teeth_m):
            a = TAU * i / n_teeth_m
            tm = rot_m @ xform_matrix(((rad_m + 0.17) * math.sin(a), 0.0, (rad_m + 0.17) * math.cos(a)), (0, a, 0))
            b.simple_box((0, 0, 0), (0.14, 0.18, 0.21), "brass", "metal", matrix=tm)
            vm = rot_m @ xform_matrix(((rad_m - 0.07) * math.sin(a), 0.11, (rad_m - 0.07) * math.cos(a)), (0, a, 0))
            b.simple_box((0, 0, 0), (0.04, 0.04, 0.14), "brass_bright", "metal", matrix=vm)
            if i % 2 == 0:
                rp = rot_m @ Vector((rad_m * math.sin(a), 0.13, rad_m * math.cos(a)))
                rn = (rot_m.to_3x3() @ Vector((0, 1, 0))).normalized()
                b.hex_rivet(rp, rn, 0.046, 0.042, "brass_bright", "metal")
        # Trunnion axle pins
        b.pipe_sweep([rot_m @ Vector((-rad_m, 0, 0)), rot_m @ Vector((-rad_m - 0.27, 0, 0))], 0.06, "brass", "metal", sides=6)
        b.pipe_sweep([rot_m @ Vector((rad_m, 0, 0)), rot_m @ Vector((rad_m + 0.27, 0, 0))], 0.06, "brass", "metal", sides=6)

    with b.anim_scope("ringInner", pivot=arm_piv):
        rot_i = xform_matrix(arm_piv, (-0.52, 0.42, 1.12))
        n_teeth_i, rad_i = 18, 1.58
        pts_i = [rot_i @ Vector((rad_i * math.cos(TAU * i / 16), 0.0, rad_i * math.sin(TAU * i / 16))) for i in range(16)]
        b.pipe_sweep(pts_i, 0.11, "brass_bright", "metal", sides=6, closed=True)
        ring_joinery(rot_i, rad_i, 8)
        for i in range(n_teeth_i):
            a = TAU * i / n_teeth_i
            tm = rot_i @ xform_matrix(((rad_i + 0.15) * math.sin(a), 0.0, (rad_i + 0.15) * math.cos(a)), (0, a, 0))
            b.simple_box((0, 0, 0), (0.13, 0.16, 0.18), "brass_bright", "metal", matrix=tm)
            vm = rot_i @ xform_matrix(((rad_i - 0.06) * math.sin(a), 0.10, (rad_i - 0.06) * math.cos(a)), (0, a, 0))
            b.simple_box((0, 0, 0), (0.035, 0.035, 0.12), "copper", "metal", matrix=vm)
            if i % 2 == 0:
                rp = rot_i @ Vector((rad_i * math.sin(a), 0.12, rad_i * math.cos(a)))
                rn = (rot_i.to_3x3() @ Vector((0, 1, 0))).normalized()
                b.hex_rivet(rp, rn, 0.042, 0.038, "copper", "metal")
        # Cross astrolabe spokes & radiant star core
        for sa in (0.0, math.pi * 0.5):
            b.pipe_sweep([
                rot_i @ Vector((-rad_i * 0.94 * math.cos(sa), 0, -rad_i * 0.94 * math.sin(sa))),
                rot_i @ Vector((rad_i * 0.94 * math.cos(sa), 0, rad_i * 0.94 * math.sin(sa))),
            ], 0.045, "brass", "metal", sides=6)
        b.crystal_gem(arm_piv, 0.42, 0.78, "aqua_crystal", "crystal", sides=8)
        b.chamfer_box(arm_piv, (0.36, 0.36, 0.36), "star_core", "ember", bevel=0.06)

    # 3. Left-rear Gothic Octagonal Tapered Obsidian & Brass Spire Clock Tower at (-6.6, 2.6..22.5, -6.6)
    gx, gz = -6.6, -6.6
    # Tier 1: Heavy octagonal obsidian plinth (y = 2.6..6.8)
    b.bevel_prism((gx, 4.70, gz), 4.15, 3.55, 4.25, 8, "obsidian", "stone", bevel=0.08, rotation=(0, math.pi / 8, 0))
    b.bevel_prism((gx, 6.90, gz), 3.72, 3.66, 0.28, 8, "brass", "metal", bevel=0.04, rotation=(0, math.pi / 8, 0))

    # Tier 2: Octagonal clock-body shaft (y = 7.0..13.5)
    b.bevel_prism((gx, 10.25, gz), 3.42, 2.88, 6.50, 8, "obsidian_mid", "stone", bevel=0.07, rotation=(0, math.pi / 8, 0))
    b.bevel_prism((gx, 13.62, gz), 3.22, 3.32, 0.36, 8, "granite_light", "stone", bevel=0.04, rotation=(0, math.pi / 8, 0))
    b.bevel_prism((gx, 13.88, gz), 3.38, 3.38, 0.18, 8, "brass", "metal", bevel=0.03, rotation=(0, math.pi / 8, 0))

    # Projecting corner quoin chains & carved ashlar relief courses along all 8 octagonal faces
    for iq in range(11):
        qy = 3.1 + iq * 0.96
        qr = 3.96 - iq * 0.105
        for ic in range(8):
            ca = TAU * ic / 8 + math.pi / 8
            if (ic + iq) % 2 == 0:
                b.simple_box((gx + qr * math.sin(ca), qy, gz + qr * math.cos(ca)), (0.36, 0.38, 0.30), "obsidian_trim", "stone", rotation=(0, ca, 0))
            else:
                fa = TAU * ic / 8
                fr = (qr - 0.16) * 0.93
                b.simple_box((gx + fr * math.sin(fa), qy, gz + fr * math.cos(fa)), (0.86, 0.34, 0.18), "obsidian" if iq % 2 == 0 else "obsidian_mid", "stone", rotation=(0, fa, 0), shade=b.rng.uniform(0.90, 1.08))

    # Gothic crockets & mullion tracery spikes along flying buttresses
    for ibut in range(4):
        ba = ibut * (TAU / 4)
        for icrk in range(4):
            u = (icrk + 1) / 5.0
            cr_r = 5.0 - u * 1.85
            cr_y = 10.35 + u * 2.35
            b.simple_box((gx + cr_r * math.sin(ba), cr_y, gz + cr_r * math.cos(ba)), (0.14, 0.34, 0.18), "brass", "metal", rotation=(-0.35, ba, 0))
            b.simple_box((gx + cr_r * math.sin(ba), cr_y - 3.0, gz + cr_r * math.cos(ba)), (0.14, 0.30, 0.16), "obsidian_trim", "stone", rotation=(-0.35, ba, 0))

    # Gothic pointed-arch portal & glowing stained-glass lancet windows
    b.chamfer_box((gx, 4.15, gz + 3.68), (1.45, 2.45, 0.26), "walnut", "timber", bevel=0.03)
    b.build_stone_arch((gx, 5.15, gz + 3.76), 0.86, 0.26, 0.38, 7, "granite_light", "brass", pointed=0.55)

    for iw in range(4):
        wa = iw * (TAU / 4) + math.pi * 0.25
        wx, wz = gx + 3.08 * math.sin(wa), gz + 3.08 * math.cos(wa)
        framed_window(b, (wx, 9.8, wz), .72, 2.55, yaw=wa, shutters=False)
        b.build_stone_arch((wx, 11.05, wz), 0.46, 0.18, 0.28, 5, "obsidian_trim", "granite_light", yaw=wa, pointed=0.6)

    # Grand Illuminated Brass Astrolabe Clock Dial mounted on front tower face (warm inner glow!)
    dial_z = gz + 3.22
    b.bevel_prism((gx, 9.6, dial_z - 0.04), 1.82, 1.82, 0.14, 16, "limestone", "stone", bevel=0.03, rotation=(math.pi * 0.5, 0, 0))
    b.bevel_prism((gx, 9.6, dial_z + 0.01), 1.56, 1.56, 0.10, 16, "window_glow", "ember", bevel=0.02, rotation=(math.pi * 0.5, 0, 0))
    dial_pts = [(gx + 1.88 * math.cos(TAU * k / 24), 9.6 + 1.88 * math.sin(TAU * k / 24), dial_z + 0.04) for k in range(24)]
    b.pipe_sweep(dial_pts, 0.11, "brass_bright", "metal", sides=6, closed=True)
    for ih in range(12):
        ha = TAU * ih / 12
        b.simple_box((gx + 1.52 * math.sin(ha), 9.6 + 1.52 * math.cos(ha), dial_z + 0.08), (0.12, 0.36, 0.08), "iron_dark" if ih % 3 else "brass_bright", "metal", rotation=(0, 0, -ha))
    # Hour & minute brass clock hands
    b.simple_box((gx + 0.38, 9.6 + 0.52, dial_z + 0.10), (0.13, 1.28, 0.08), "iron_dark", "metal", rotation=(0, 0, -0.62))
    b.simple_box((gx - 0.42, 9.6 + 0.24, dial_z + 0.11), (0.15, 0.96, 0.08), "brass_bright", "metal", rotation=(0, 0, 0.98))
    b.crystal_gem((gx, 9.6, dial_z + 0.14), 0.24, 0.38, "amber_gem", "crystal", sides=8, rotation=(math.pi * 0.5, 0, 0))

    # 4 Gothic Pinnacle Pier Turrets + Double-tier Flying Buttresses!
    for ibut in range(4):
        ba = ibut * (TAU / 4)
        bx, bz = gx + 5.35 * math.sin(ba), gz + 5.35 * math.cos(ba)
        b.bevel_prism((bx, 5.4, bz), 1.05, 0.86, 5.6, 8, "obsidian", "stone", bevel=0.05)
        b.bevel_prism((bx, 9.6, bz), 0.82, 0.68, 2.8, 8, "obsidian_mid", "stone", bevel=0.04)
        b.bevel_prism((bx, 11.95, bz), 0.78, 0.06, 1.95, 8, "patina_tile", "roof", bevel=0.03)
        b.crystal_gem((bx, 13.05, bz), 0.14, 0.32, "amber_gem", "crystal", sides=6)

        # Lower & upper flying buttress flyers arcing inward to main octagonal shaft
        for y_out, y_in, r_in in ((7.2, 9.2, 3.25), (10.2, 12.6, 2.95)):
            p0 = Vector((bx - 0.55 * math.sin(ba), y_out, bz - 0.55 * math.cos(ba)))
            p2 = Vector((gx + r_in * math.sin(ba), y_in, gz + r_in * math.cos(ba)))
            pm = (p0 + p2) * 0.5 + Vector((0, 0.55, 0))
            b.pipe_sweep([p0, pm, p2], 0.16, "obsidian_trim", "stone", sides=6)
            b.pipe_sweep([p0 + Vector((0, 0.18, 0)), pm + Vector((0, 0.18, 0)), p2 + Vector((0, 0.18, 0))], 0.065, "brass", "metal", sides=6)

    # Tier 3: Openwork 8-column Brass Pointed-Arch Belfry (y = 13.95..17.4)
    belfry_r = 2.68
    for ic in range(8):
        ca = TAU * ic / 8 + math.pi / 8
        cx, cz = gx + belfry_r * math.sin(ca), gz + belfry_r * math.cos(ca)
        # Stone corbel under gallery + turned brass clustered column
        b.simple_box((gx + (belfry_r + 0.25) * math.sin(ca), 13.35, gz + (belfry_r + 0.25) * math.cos(ca)), (0.28, 0.42, 0.65), "granite_warm", "stone", rotation=(0, ca, 0))
        b.lathe_part([
            (0.0, 0.26, 0.26, 0.8),
            (0.25, 0.18, 0.18, 0.6),
            (2.95, 0.16, 0.16, 0.6),
            (3.25, 0.28, 0.28, 1.0),
        ], "brass_bright", "metal", matrix=xform_matrix((cx, 13.95, cz)), steps=10, cap_ends=True)

        # Gothic pointed arch between adjacent belfry columns
        ca_next = TAU * ((ic + 1) % 8) / 8 + math.pi / 8
        nx, nz = gx + belfry_r * math.sin(ca_next), gz + belfry_r * math.cos(ca_next)
        mx_a, mz_a = (cx + nx) * 0.5, (cz + nz) * 0.5
        chord_yaw = math.atan2(gx - mx_a, gz - mz_a) + math.pi
        b.build_stone_arch((mx_a, 16.72, mz_a), 0.92, 0.18, 0.26, 5, "obsidian_trim", "granite_light", yaw=chord_yaw, pointed=0.65)
        # Belfry balustrade bar
        b.pipe_sweep([(cx, 14.55, cz), (nx, 14.55, nz)], 0.042, "brass", "metal", sides=6)

    # Tier 4: Tall Verdigris Copper-Shingled Octagonal Spire Roof (y = 17.35..22.6)
    b.bevel_prism((gx, 17.32, gz), 3.05, 3.12, 0.24, 8, "brass", "metal", bevel=0.04, rotation=(0, math.pi / 8, 0))
    b.build_conical_shingle_roof(
        (gx, 17.42, gz),
        radius=3.18,
        height=4.55,
        sides=8,
        n_rows=5,
        tiles_base=14,
        paints=("patina_tile", "patina_bright", "copper_tile"),
        yaw=math.pi / 8,
        ridge_paint="brass_bright",
    )
    # Gothic spire finial & cross star vane
    b.lathe_part([
        (0.0, 0.32, 0.32, 0.8),
        (0.28, 0.38, 0.38, 1.0),
        (0.58, 0.12, 0.12, 0.9),
        (1.55, 0.03, 0.03, 1.0),
    ], "brass_bright", "metal", matrix=xform_matrix((gx, 21.92, gz)), steps=10, cap_ends=True)
    b.simple_box((gx, 22.95, gz), (0.86, 0.08, 0.08), "brass_bright", "metal")

    # Dynamic Part: animParts.bell (Carved Verifier Bronze Bell suspended at [-6.6, 16.8, -6.6])
    with b.anim_scope("bell", pivot=(-6.6, 16.8, -6.6)):
        bx, by, bz = -6.6, 16.8, -6.6
        # Heavy oak & iron bell yoke at pivot
        b.chamfer_box((bx, by - 0.08, bz), (1.42, 0.32, 0.38), "walnut", "timber", bevel=0.03)
        for sx_off in (-0.48, 0.0, 0.48):
            b.simple_box((bx + sx_off, by - 0.08, bz), (0.12, 0.38, 0.44), "iron_dark", "metal")
            b.hex_rivet((bx + sx_off, by + 0.12, bz), (0, 1, 0), 0.05, 0.05, "brass_bright", "metal")

        # Turned heavy bronze bell profile with flared sound-bow lip
        b.lathe_part([
            (-0.24, 0.18, 0.18, 0.8),
            (-0.36, 0.48, 0.48, 0.95),
            (-0.62, 0.64, 0.64, 0.5),
            (-1.08, 0.78, 0.78, 0.45),
            (-1.52, 1.16, 1.16, 1.0),
            (-1.62, 1.22, 1.22, 1.0),
            (-1.62, 1.04, 1.04, 0.8),
            (-0.55, 0.52, 0.52, 0.2),
        ], "brass", "metal", matrix=xform_matrix((bx, by, bz)), steps=18, cap_ends=True)

        # Glowing engraved verifier rune bands & 8 relief plaques around bell waist
        for ry_off, rr in ((-0.82, 0.72), (-1.32, 0.98)):
            r_pts = [(bx + rr * math.cos(TAU * k / 20), by + ry_off, bz + rr * math.sin(TAU * k / 20)) for k in range(20)]
            b.pipe_sweep(r_pts, 0.036, "ember_gold", "ember", sides=6, closed=True)
        for ip in range(8):
            pa = TAU * ip / 8
            b.simple_box((bx + 0.84 * math.sin(pa), by - 1.06, bz + 0.84 * math.cos(pa)), (0.22, 0.28, 0.08), "brass_bright", "metal", rotation=(-0.22, pa, 0))

        for i in range(24):
            a = i * TAU / 24
            for dy, r, paint in ((-1.53, 1.18, "bronze"), (-.49, .56, "brass_bright")):
                normal = (math.sin(a), .14, math.cos(a))
                b.hex_rivet((bx + r * normal[0], by + dy, bz + r * normal[2]), normal, .043, .036, paint, sides=5)
            if i % 3 == 0:
                m = xform_matrix((bx + .89 * math.sin(a), by - 1.20, bz + .89 * math.cos(a)), (-.48, a, 0))
                shaped_panel(b, [(-.15, 0), (0, -.11), (.15, 0), (0, .11)], .034, "copper", "metal", m)

        # Internal clapper rod & bronze striker sphere
        b.pipe_sweep([(bx, by - 0.35, bz), (bx, by - 1.68, bz)], 0.055, "iron_dark", "metal", sides=6)
        b.lathe_part([
            (-1.86, 0.04, 0.04, 0.8),
            (-1.74, 0.22, 0.22, 0.95),
            (-1.58, 0.22, 0.22, 0.95),
            (-1.48, 0.06, 0.06, 0.8),
        ], "brass_bright", "metal", matrix=xform_matrix((bx, by, bz)), steps=12, cap_ends=True)

    # Alpine pines, banners & lanterns
    for px_b, pz_b in ((-2.6, -5.2), (1.8, -5.2)):
        b.pipe_sweep([(px_b, 1.5, pz_b), (px_b, 5.2, pz_b)], 0.055, "iron_dark", "metal", sides=6)
        b.simple_box((px_b + 0.55, 4.45, pz_b), (1.05, 1.25, 0.06), "awning_gold" if px_b > 0 else "awning_blue", "cloth")

    for tx, ty, tz, th, ts in (
        (-13.4, 0.35, 1.8, 4.8, 1.05),
        (-12.2, 2.55, -10.5, 5.2, 1.10),
        (-1.4, 2.55, -12.2, 4.9, 1.05),
        (10.8, 0.35, -6.2, 4.5, 1.0),
        (11.6, 0.35, 1.6, 4.1, 0.92),
        (8.6, 0.25, 7.8, 3.9, 0.90),
    ):
        b.build_pine_tree((tx, ty, tz), height=th, layers=4, scale=ts)

    for ring_r, n_slabs in ((9.2, 24), (12.8, 30), (15.6, 34)):
        for i in range(n_slabs):
            a = TAU * (i + 0.5) / n_slabs
            sx = -0.8 + ring_r * math.cos(a)
            sz = -0.8 + ring_r * math.sin(a)
            if sz < 2.2 or math.hypot(sx + 0.8, sz + 0.8) > 16.4 or b.in_pad_zone(sx, sz, 5.35):
                continue
            b.chamfer_box(
                (sx, 0.21, sz),
                (1.22, 0.09, 1.50),
                "granite_warm" if (i + int(ring_r)) % 2 == 0 else "obsidian_trim",
                "stone",
                bevel=0.025,
                rotation=(0, -a + math.pi * 0.5, 0),
            )

    for lx, ly, lz in ((-0.4, 0.35, 7.6), (4.6, 0.35, 6.2), (1.6, 1.55, 0.8), (-3.8, 2.65, -2.6)):
        b.build_storm_lantern((lx, ly, lz), height=2.0, arm_dir=(0.0, 0.3), scale=0.95)

    apron_details(b, b.static_parts, 4, b.mounts["shipPose"], (-.8, -1.2, .00, 19.48, 16, "obsidian_trim", "obsidian_mid"), {
        "lanternPath": (8.95, 0.22, 4.65),
        "planterObservatory": (6.25, 0.22, 4.02),
        "treeObservatory": (10.6, 0.22, 6.2),
        "cart": (4.4, 0.22, 6.1),
        "pipes": (7.9, 0.22, 4.6),
        "mooring": (-0.12, 0.22, 11.1),
    })
    return b.bake_and_cleanup((8.15, 1.6, 1.46), 4)


# ==============================================================================
# ISLAND 5: ARTISAN PERMISSION HARBOR (GANTRY CRANE, HEX RUNES GATE & SKIFF)
# ==============================================================================
def build_island_5():
    b = IslandBuilder("island-5", ship_pose=(-6.0, 0.28, 9.8, 0.06), seed=202605)
    b.mounts.update({
        "craneHookPivot": [6.4, 12.96, -.99],
        "skiffPivot": [-1.8, 0.34, -5.6],
        "mcpGate": [-8.6, 5.4, -3.4],
        "dispatchCrane": [6.4, 13.5, -4.4],
    })

    # 1. Heavy ashlar stone floating dry-dock harbor, seawall battlements & landing pier at [3.6, 0.28, 10.6]
    b.bevel_prism((-1.0, -0.82, -1.2), 19.6, 20.2, 1.64, 16, "granite_warm", "stone", bevel=0.14)
    b.bevel_prism((-1.0, -2.95, -1.3), 14.8, 18.4, 2.85, 14, "basalt_mid", "stone", bevel=0.18, rotation=(0, 0.16, 0))
    b.bevel_prism((-1.0, -6.75, -1.4), 2.8, 14.2, 5.20, 12, "basalt_deep", "stone", bevel=0.22, rotation=(0, 0.36, 0))

    # Central sunken dry-dock canal water channel (x in [-4.5..1.0], z in [-12.5..1.5])
    b.chamfer_box((-1.8, 0.12, -5.6), (6.4, 0.34, 13.6), "lagoon_water", "crystal", bevel=0.04)

    # Heavy ashlar stone quay walls flanking the dry-dock basin (left quay x < -4.8, right crane quay x > 1.2)
    b.chamfer_box((-9.8, 0.48, -3.4), (9.8, 0.96, 15.0), "granite_light", "stone", bevel=0.08)
    b.chamfer_box((6.8, 0.48, -4.2), (11.2, 0.96, 14.4), "granite_light", "stone", bevel=0.08)
    b.chamfer_box((-1.8, 0.48, -13.8), (7.6, 0.96, 3.6), "granite_warm", "stone", bevel=0.08)
    # Backing stays below the canal. Pave the exposed land along the quay in strips.
    b.bevel_prism((-1.0, -0.17, -1.2), 18.6, 18.2, 0.28, 16, "cobble", "stone", bevel=0.06)
    for x0, x1, z0, z1 in ((-15, -5.1, -9, 7), (1.4, 13, -9, 8), (-9, 10, 1.4, 10)):
        b.simple_box(((x0+x1)*.5, .10, (z0+z1)*.5), (x1-x0, .28, z1-z0), "cobble", "stone")

    b.build_landing_pad(deck_y=0.28, pad_r=4.85, stone_a="granite_light", stone_b="granite_warm")

    # Individual ashlar coping blocks & harbor merlons along dry-dock walls & outer seawall
    for iz in range(8):
        qz = -11.4 + iz * 1.55
        for qx in (-4.85, 1.25):
            if not b.in_pad_zone(qx, qz, 6.2):
                b.chamfer_box((qx, 0.98, qz), (0.68, 0.34, 1.38), "granite_warm" if iz % 2 == 0 else "sandstone", "stone", bevel=0.035)

    # Continuous chamfered harbor balustrade & radial wharf flagstones (replacing loose tofu merlons!)
    for im in range(30):
        a = TAU * im / 30
        mx = -1.0 + 18.0 * math.cos(a)
        mz = -1.2 + 18.0 * math.sin(a)
        if b.in_pad_zone(mx, mz, 6.2):
            continue
        b.chamfer_box((mx, 0.36, mz), (0.72, 0.28, 3.25), "granite_warm" if im % 2 == 0 else "sandstone", "stone", bevel=0.04, rotation=(0, -a, 0))
        if im % 2 == 0:
            b.bevel_prism((mx, 0.58, mz), 0.36, 0.30, 0.38, 6, "granite_light", "stone", bevel=0.03)

    for ring_r, n_slabs in ((10.6, 26), (14.2, 32), (16.6, 36)):
        for i in range(n_slabs):
            a = TAU * (i + 0.5) / n_slabs
            sx = -1.0 + ring_r * math.cos(a)
            sz = -1.2 + ring_r * math.sin(a)
            if sz < 2.8 or math.hypot(sx + 1.0, sz + 1.2) > 17.4 or b.in_pad_zone(sx, sz, 5.35):
                continue
            b.chamfer_box(
                (sx, 0.24, sz),
                (1.32, 0.09, 1.56),
                "granite_light" if (i + int(ring_r)) % 2 == 0 else "granite_warm",
                "stone",
                bevel=0.025,
                rotation=(0, -a + math.pi * 0.5, 0),
                shade=b.rng.uniform(0.93, 1.06),
            )

    # Courser ashlar quay paving flagstones & narrow-gauge iron cargo railway track linking gantry crane to quay
    for row_z in range(9):
        pz_q = -10.4 + row_z * 1.45
        for col_x in range(6):
            px_q = 2.0 + col_x * 1.65 + (row_z % 2) * 0.55
            if not b.in_pad_zone(px_q, pz_q, 5.8):
                b.simple_box((px_q, 0.96, pz_q), (1.42, 0.08, 1.24), "granite_light" if (row_z + col_x) % 2 == 0 else "cobble", "stone", shade=b.rng.uniform(0.92, 1.06))
        for col_l in range(4):
            px_l = -13.2 + col_l * 1.85 + (row_z % 2) * 0.45
            if not b.in_pad_zone(px_l, pz_q, 5.8):
                b.simple_box((px_l, 0.96, pz_q), (1.58, 0.08, 1.24), "granite_warm" if (row_z + col_l) % 2 == 0 else "cobble", "stone", shade=b.rng.uniform(0.92, 1.06))

    # Narrow-gauge timber sleepers & twin steel rails running under the gantry crane (x=6.4, z=-10.6..1.8)
    for isl in range(18):
        sz_r = -10.4 + isl * 0.68
        b.simple_box((6.4, 0.99, sz_r), (1.75, 0.09, 0.24), "walnut", "timber")
        if isl % 3 == 0:
            b.hex_rivet((5.82, 1.05, sz_r), (0, 1, 0), 0.04, 0.035, "iron_dark", "metal")
            b.hex_rivet((6.98, 1.05, sz_r), (0, 1, 0), 0.04, 0.035, "iron_dark", "metal")
    for rx_rail in (5.88, 6.92):
        b.simple_box((rx_rail, 1.07, -4.4), (0.09, 0.10, 12.2), "steel_blue", "metal")

    # Carved masonry courses on gatehouse curtain wall & crane gusset rivets
    for grow in range(5):
        for gcol in range(6):
            bx_w = -10.6 + gcol * 0.80 + (grow % 2) * 0.32
            by_w = 5.95 + grow * 0.42
            b.simple_box((bx_w, by_w, -2.18), (0.68, 0.34, 0.12), "granite_warm" if (grow + gcol) % 2 == 0 else "sandstone", "stone")
            b.simple_box((bx_w, by_w, -4.62), (0.68, 0.34, 0.12), "granite_light" if (grow + gcol) % 2 == 0 else "cobble", "stone")

    # Dry-dock timber keel blocks along canal banks & coiled mooring rope bollards
    for ikb in range(10):
        kz_b = -11.2 + ikb * 1.15
        for kx_b in (-4.35, 0.75):
            b.simple_box((kx_b, 0.42, kz_b), (0.52, 0.26, 0.32), "oak", "timber")
            b.simple_box((kx_b, 0.62, kz_b), (0.34, 0.16, 0.24), "iron_dark", "metal")

    # Stone arch bridge crossing front of dry-dock canal (safely outside landing pad r > 5.2m)
    b.build_stone_arch((-1.8, 0.85, 1.35), 2.85, 0.42, 2.15, 11, "granite_light", "sandstone")
    for side_b in (-0.95, 0.95):
        b.pipe_sweep([(-4.8, 3.85, 1.35 + side_b), (-1.8, 4.25, 1.35 + side_b), (1.2, 3.85, 1.35 + side_b)], 0.055, "iron_dark", "metal", sides=6)

    # 2. Left Hex-Rune Brass & Wrought-Iron Permission Gatehouse at (-8.6, 0.96..13.8, -3.4)
    gx, gz = -8.6, -3.4
    # Twin octagonal stone guard towers flanking gatehouse at x = -12.1 and x = -5.1
    for side in (-1, 1):
        tx = gx + side * 3.55
        b.bevel_prism((tx, 2.85, gz), 2.15, 1.95, 3.85, 8, "basalt_mid", "stone", bevel=0.06, rotation=(0, math.pi / 8, 0))
        b.bevel_prism((tx, 6.45, gz), 1.90, 1.74, 3.45, 8, "granite_light", "stone", bevel=0.05, rotation=(0, math.pi / 8, 0))
        b.bevel_prism((tx, 8.35, gz), 1.98, 2.04, 0.42, 8, "granite_warm", "stone", bevel=0.04, rotation=(0, math.pi / 8, 0))

        # Quoin blocks & warm arrow-slit windows
        for iq in range(5):
            qy = 1.8 + iq * 1.35
            for ic in range(4):
                ca = ic * (TAU / 4) + (iq % 2) * (math.pi / 4) + math.pi / 8
                b.simple_box((tx + 1.96 * math.sin(ca), qy, gz + 1.96 * math.cos(ca)), (0.30, 0.34, 0.24), "sandstone", "stone", rotation=(0, ca, 0))
        b.chamfer_box((tx, 5.8, gz + 1.82), (0.36, 1.05, 0.16), "window_glow", "ember", bevel=0.02)

        # Crenellated stone merlons around tower battlement
        for im in range(8):
            ma = TAU * im / 8 + math.pi / 8
            b.simple_box((tx + 1.88 * math.sin(ma), 8.82, gz + 1.88 * math.cos(ma)), (0.62, 0.52, 0.28), "granite_warm", "stone", rotation=(0, ma, 0))

        # Pointed copper-shingle conical spire roof + crimson banner
        b.build_conical_shingle_roof(
            (tx, 9.02, gz),
            radius=2.08,
            height=3.35,
            sides=8,
            n_rows=4,
            tiles_base=12,
            paints=("copper_tile", "patina_tile", "terracotta"),
            yaw=math.pi / 8,
            ridge_paint="brass",
        )
        b.pipe_sweep([(tx, 12.3, gz), (tx, 13.7, gz)], 0.042, "brass_bright", "metal", sides=6)
        b.simple_box((tx + 0.45, 13.3, gz), (0.85, 0.42, 0.04), "awning_red", "cloth")

    # Central gatehouse curtain arch, upper machicolation gallery & pitched copper-tile roof
    b.chamfer_box((gx, 6.95, gz), (4.25, 2.25, 2.35), "granite_light", "stone", bevel=0.06)
    b.build_stone_arch((gx, 3.85, gz + 0.92), 1.85, 0.38, 0.65, 9, "granite_warm", "brass", pointed=0.35)
    b.build_stone_arch((gx, 3.85, gz - 0.92), 1.85, 0.38, 0.65, 9, "granite_warm", "sandstone", pointed=0.35)

    # Pitched copper-tile roof over central gatehouse bridge
    for slope_z in (-1, 1):
        for row in range(3):
            u = (row + 0.5) / 3.0
            rz = gz + slope_z * (1.28 - u * 0.98)
            ry = 8.15 + u * 1.15
            for ix in range(5):
                rx = gx - 1.6 + ix * 0.80
                m = xform_matrix((rx, ry, rz), (0, 0 if slope_z > 0 else math.pi, 0)) @ xform_matrix((0, 0, 0), (0.64, 0, 0))
                b.roof_shingle(m, 0.84, 0.82, 0.075, "copper_tile" if (row + ix) % 2 == 0 else "patina_tile")
    b.chamfer_box((gx, 9.38, gz), (4.2, 0.18, 0.28), "brass", "metal", bevel=0.03)

    # Wrought-iron Portcullis drop-grate & chains inside gate archway
    for ibar in range(7):
        bx_p = gx - 1.35 + ibar * 0.45
        b.pipe_sweep([(bx_p, 2.15, gz), (bx_p, 5.45, gz)], 0.048, "iron_dark", "metal", sides=6)
        b.bevel_prism((bx_p, 1.98, gz), 0.02, 0.075, 0.34, 6, "iron", "metal", bevel=0.01)
    for ybar in (2.65, 3.45, 4.25, 5.05):
        b.simple_box((gx, ybar, gz), (3.10, 0.11, 0.14), "iron", "metal")
        for ibar in range(0, 7, 2):
            b.hex_rivet((gx - 1.35 + ibar * 0.45, ybar, gz + 0.08), (0, 0, 1), 0.045, 0.04, "brass_bright", "metal")

    # Glowing Hexagonal Rune Crest Emblem & twin guard lanterns on gate facade (-8.6, 6.75, -2.12)
    crest_pos = (gx, 6.85, gz + 1.24)
    b.bevel_prism(crest_pos, 1.08, 1.02, 0.24, 6, "brass_bright", "metal", bevel=0.03, rotation=(math.pi * 0.5, 0, 0))
    b.bevel_prism((gx, 6.85, gz + 1.32), 0.82, 0.76, 0.22, 6, "iron_dark", "metal", bevel=0.02, rotation=(math.pi * 0.5, 0, 0))
    b.bevel_prism((gx, 6.85, gz + 1.40), 0.64, 0.56, 0.20, 6, "rune_glow", "ember", bevel=0.03, rotation=(math.pi * 0.5, 0, 0))
    b.crystal_gem((gx, 6.85, gz + 1.50), 0.38, 0.32, "emerald_rune", "crystal", sides=6, rotation=(math.pi * 0.5, 0, 0))

    for side_l in (-1.95, 1.95):
        lx_g = gx + side_l
        b.pipe_sweep([(lx_g, 4.45, gz + 1.15), (lx_g, 4.65, gz + 1.72)], 0.045, "iron_dark", "metal", sides=6)
        b.chamfer_box((lx_g, 4.32, gz + 1.72), (0.28, 0.38, 0.28), "lamp_warm", "ember", bevel=0.03)
        b.bevel_prism((lx_g, 4.58, gz + 1.72), 0.28, 0.06, 0.18, 6, "brass", "metal", bevel=0.015)

    # 3. Right Giant Riveted Oak & Wrought-Iron Truss Gantry Crane at (6.4, 0.96..15.6, -4.4)
    cx_c, cz_c = 6.4, -4.4
    # 4 heavy stone pedestals & A-frame riveted oak legs spanning x=[3.6, 9.2], z=[-6.8, -2.0]
    leg_tops = []
    leg_bots = []
    for sx in (-1, 1):
        for sz in (-1, 1):
            bx = cx_c + sx * 2.75
            bz = cz_c + sz * 2.35
            tx = cx_c + sx * 1.85
            tz = cz_c + sz * 1.45
            leg_bots.append(Vector((bx, 1.25, bz)))
            leg_tops.append(Vector((tx, 11.85, tz)))
            b.chamfer_box((bx, 1.22, bz), (1.15, 0.68, 1.15), "basalt_mid", "stone", bevel=0.05)

            # Heavy oak timber leg beam + wrought-iron gusset collars & brass rivets
            leg_vec = Vector((tx - bx, 10.60, tz - bz))
            mid_p = Vector(((bx + tx) * 0.5, 6.55, (bz + tz) * 0.5))
            pitch_x = math.atan2(tz - bz, 10.60)
            roll_z = -math.atan2(tx - bx, 10.60)
            b.chamfer_box(mid_p, (0.48, leg_vec.length, 0.48), "oak", "timber", bevel=0.04, rotation=(pitch_x, 0, roll_z))
            for col_u in (0.18, 0.50, 0.82):
                cp = Vector((bx, 1.25, bz)).lerp(Vector((tx, 11.85, tz)), col_u)
                b.simple_box(cp, (0.58, 0.28, 0.58), "iron_dark", "metal", rotation=(pitch_x, 0, roll_z))
                b.hex_rivet(cp + Vector((sx * 0.30, 0, 0)), (sx, 0, 0), 0.055, 0.05, "brass_bright", "metal")

    # 3 levels of horizontal cross-girders & diagonal oak/iron X-braces
    for u0, u1 in ((0.08, 0.38), (0.38, 0.68), (0.68, 0.98)):
        p00 = leg_bots[0].lerp(leg_tops[0], u1)
        p01 = leg_bots[1].lerp(leg_tops[1], u1)
        p10 = leg_bots[2].lerp(leg_tops[2], u1)
        p11 = leg_bots[3].lerp(leg_tops[3], u1)
        for pa, pb in ((p00, p01), (p10, p11), (p00, p10), (p01, p11)):
            b.pipe_sweep([pa, pb], 0.14, "walnut", "timber", sides=4, smooth=False)
        # Diagonal iron truss braces
        b00 = leg_bots[0].lerp(leg_tops[0], u0)
        b10 = leg_bots[2].lerp(leg_tops[2], u0)
        b.pipe_sweep([b00, p01], 0.055, "iron_dark", "metal", sides=6)
        b.pipe_sweep([b10, p11], 0.055, "iron_dark", "metal", sides=6)
        b.pipe_sweep([b00, p10], 0.055, "iron_dark", "metal", sides=6)

    # Iron service ladder climbing starboard crane leg
    for ir in range(12):
        u = (ir + 0.5) / 12.0
        lp = leg_bots[3].lerp(leg_tops[3], u) + Vector((0.36, 0, 0))
        b.simple_box(lp, (0.06, 0.05, 0.48), "iron", "metal")

    # Top Winch Gear House (y = 11.85..15.4) & Cantilevered Jib Boom
    b.chamfer_box((cx_c, 11.98, cz_c), (4.65, 0.34, 3.85), "walnut", "timber", bevel=0.04)
    # Half-timbered winch cabin with glowing operator windows
    b.chamfer_box((cx_c, 13.35, cz_c - 0.35), (3.15, 2.45, 2.55), "stucco_warm", "timber", bevel=0.04)
    for fx_off in (-1.56, 0.0, 1.56):
        b.simple_box((cx_c + fx_off, 13.35, cz_c + 0.94), (0.14, 2.48, 0.12), "walnut", "timber")
    framed_window(b, (cx_c - 0.78, 13.45, cz_c + 0.94), .85, .92, shutters=False)
    framed_window(b, (cx_c + 0.78, 13.45, cz_c + 0.94), .85, .92, shutters=False)

    # Shingled gable roof on winch cabin
    for side_x in (-1, 1):
        for row in range(3):
            u = (row + 0.5) / 3.0
            rx = cx_c + side_x * (1.85 - u * 1.42)
            ry = 14.55 + u * 0.95
            for iz in range(4):
                rz = cz_c - 1.55 + iz * .74 + (row % 2) * .19
                m = xform_matrix((rx, ry, rz), (0, side_x * math.pi * 0.5, 0)) @ xform_matrix((0, 0, 0), (0.58, 0, 0))
                b.roof_shingle(m, 0.78, 0.76, 0.07, "terracotta" if (row + iz) % 2 == 0 else "slate_blue")
    b.chamfer_box((cx_c, 15.58, cz_c - 0.35), (0.24, 0.18, 2.95), "copper_tile", "roof", bevel=0.03)

    # Exposed meshing brass winch gear wheel on side of winch house
    gear_c = (cx_c - 1.72, 13.25, cz_c - 0.25)
    g_pts = [(gear_c[0], gear_c[1] + 0.95 * math.cos(TAU * k / 18), gear_c[2] + 0.95 * math.sin(TAU * k / 18)) for k in range(18)]
    b.pipe_sweep(g_pts, 0.085, "brass", "metal", sides=6, closed=True)
    for it in range(14):
        ta = TAU * it / 14
        b.simple_box((gear_c[0], gear_c[1] + 1.10 * math.cos(ta), gear_c[2] + 1.10 * math.sin(ta)), (0.14, 0.18, 0.14), "brass_bright", "metal", rotation=(ta, 0, 0))

    # Forward triangular steel-and-oak jib boom cantilevered to (6.4, 13.1, -1.9)
    jib_tip = Vector((6.4, 13.18, -.99))
    for sx in (-0.85, 0.85):
        b.pipe_sweep([Vector((cx_c + sx, 12.25, cz_c + 0.85)), jib_tip + Vector((sx * 0.18, -0.12, 0))], 0.10, "iron_dark", "metal", sides=6)
    b.pipe_sweep([Vector((cx_c, 14.35, cz_c + 0.85)), jib_tip + Vector((0, 0.22, 0))], 0.075, "iron", "metal", sides=6)
    b.lathe_part([
        (-.11, .24, .24, 1),
        (0, .18, .18, .5),
        (.11, .24, .24, 1),
    ], "brass_bright", "metal", matrix=xform_matrix(jib_tip, (0, 0, math.pi * 0.5)), steps=14, cap_ends=True)

    # Twin hoist lines extend from the fixed jib while the basket lowers below them.
    hx, hy, hz = 6.4, 12.96, -.99
    with b.anim_scope("craneHook", pivot=(hx, hy, hz)):
        for sx in (-.10, .10):
            b.pipe_sweep([(hx + sx, hy, hz), (hx + sx, hy - 2.35, hz)], .024, "iron_dark", "metal", sides=5)

    with b.anim_scope("craneCargo", pivot=(hx, hy, hz)):
        b.chamfer_box((hx, hy - 2.48, hz), (0.38, 0.44, 0.24), "brass", "metal", bevel=0.03)
        # Curved wrought-iron crane hook
        b.pipe_sweep([
            (hx, hy - 2.70, hz),
            (hx, hy - 2.95, hz + 0.08),
            (hx, hy - 3.16, hz - 0.12),
            (hx, hy - 2.98, hz - 0.26),
        ], [0.065, 0.06, 0.05, 0.025], "iron_dark", "metal", sides=6)

        # 4 sling chains & iron-banded oak cargo basket
        bsk_y = hy - 4.15
        for sx in (-0.58, 0.58):
            for sz in (-0.48, 0.48):
                linked_chain(b, (hx, hy - 3.10, hz), (hx + sx, bsk_y + .38, hz + sz), 11, .070)

        b.chamfer_box((hx, bsk_y - 0.28, hz), (1.36, 0.14, 1.16), "walnut", "timber", bevel=0.025)
        for sz in (-0.54, 0.54):
            b.chamfer_box((hx, bsk_y + 0.08, hz + sz), (1.38, 0.62, 0.10), "oak", "timber", bevel=0.02)
            b.simple_box((hx, bsk_y + 0.24, hz + sz * 1.08), (1.44, 0.09, 0.06), "iron_dark", "metal")
        for sx in (-0.64, 0.64):
            b.chamfer_box((hx + sx, bsk_y + 0.08, hz), (0.10, 0.62, 1.02), "oak_warm", "timber", bevel=0.02)
            b.simple_box((hx + sx * 1.08, bsk_y + 0.24, hz), (0.06, 0.09, 1.24), "iron_dark", "metal")

        for i in range(8):
            for side in (-1, 1):
                dz = side * .594
                x_b = hx + (i - 3.5) * .164
                b.simple_box((x_b, bsk_y + .04, hz + dz), (.138, .55, .028), "oak", "timber", shade=.83 + i * .028)
                for y_b in (bsk_y - .155, bsk_y + .267):
                    b.hex_rivet((x_b, y_b, hz + dz + side * .014), (0, 0, side), .024, .021, sides=4)
        for dx in (-.67, .67):
            for dz in (-.56, .56):
                b.chamfer_box((hx + dx, bsk_y + .05, hz + dz), (.086, .66, .087), "iron_dark", "metal", bevel=.018)

        # Glowing star-crystal ore & canvas sack inside suspended basket
        b.crystal_gem((hx - 0.28, bsk_y + 0.28, hz - 0.12), 0.26, 0.58, "sapphire_gem", "crystal", sides=6, rotation=(0.2, 0.4, -0.15))
        b.crystal_gem((hx - 0.05, bsk_y + 0.22, hz + 0.18), 0.19, 0.44, "aqua_crystal", "crystal", sides=6, rotation=(-0.2, 0.1, 0.25))
        b.chamfer_box((hx + 0.30, bsk_y + 0.18, hz), (0.48, 0.44, 0.52), "rope_hemp", "cloth", bevel=0.08)

    # 4. Wharf crates, iron-hooped oak barrels, striped cargo awning & Dynamic Wooden Messenger Skiff
    # Slat-framed wooden crates (safely away from landing pad)
    for cr_x, cr_y, cr_z, cr_s, cr_yaw in (
        (2.8, 1.38, -8.8, 1.05, 0.22),
        (4.1, 1.34, -9.2, 0.92, -0.35),
        (3.4, 2.24, -9.0, 0.84, 0.48),
        (10.2, 1.36, 0.8, 1.0, -0.18),
        (-11.2, 1.34, 3.2, 0.95, 0.30),
    ):
        b.chamfer_box((cr_x, cr_y, cr_z), (0.86 * cr_s, 0.82 * cr_s, 0.86 * cr_s), "pine_wood", "timber", bevel=0.025, rotation=(0, cr_yaw, 0))
        b.simple_box((cr_x, cr_y, cr_z), (0.92 * cr_s, 0.12 * cr_s, 0.92 * cr_s), "walnut", "timber", rotation=(0, cr_yaw, 0))
        b.simple_box((cr_x, cr_y + 0.36 * cr_s, cr_z), (0.92 * cr_s, 0.10 * cr_s, 0.92 * cr_s), "iron_dark", "metal", rotation=(0, cr_yaw, 0))

    # Iron-hooped oak barrels
    for br_x, br_y, br_z in ((9.8, 0.96, -1.2), (10.6, 0.96, -1.8), (10.1, 0.96, -2.5), (-6.2, 0.96, 2.8), (-6.9, 0.96, 3.3)):
        bm = xform_matrix((br_x, br_y, br_z))
        b.lathe_part([
            (0.0, 0.28, 0.28, 0.7),
            (0.24, 0.35, 0.35, 0.5),
            (0.56, 0.35, 0.35, 0.5),
            (0.80, 0.28, 0.28, 0.8),
        ], "oak_warm", "timber", matrix=bm, steps=10, cap_ends=True)
        for hy_b in (0.16, 0.64):
            h_pts = [(br_x + 0.34 * math.cos(TAU * k / 12), br_y + hy_b, br_z + 0.34 * math.sin(TAU * k / 12)) for k in range(12)]
            b.pipe_sweep(h_pts, 0.022, "iron_dark", "metal", sides=5, closed=True)

    # Striped dockside cargo canopy shed behind dry-dock
    for ic in range(5):
        b.simple_box((-3.4 + ic * 0.80, 3.15, -13.6), (0.78, 0.07, 2.15), "awning_red" if ic % 2 == 0 else "sail_cream", "cloth", rotation=(0.15, 0, 0))
    for px_s in (-3.8, -0.2):
        for pz_s in (-14.5, -12.7):
            b.pipe_sweep([(px_s, 0.96, pz_s), (px_s, 3.10, pz_s)], 0.05, "oak", "timber", sides=6)

    # Dynamic Part: animParts.skiff (Clinker-built wooden messenger skiff floating in canal at [-1.8, 0.34, -5.6])
    with b.anim_scope("skiff", pivot=(-1.8, 0.34, -5.6)):
        sx_k, sy_k, sz_k = -1.8, 0.34, -5.6
        # Curved oak keel spine from stern (-Z) to proud raised bow (+Z)
        b.pipe_sweep([
            (sx_k, sy_k + 0.42, sz_k - 1.95),
            (sx_k, sy_k - 0.08, sz_k - 1.25),
            (sx_k, sy_k - 0.14, sz_k),
            (sx_k, sy_k - 0.06, sz_k + 1.25),
            (sx_k, sy_k + 0.56, sz_k + 2.08),
        ], 0.075, "walnut", "timber", sides=6)

        # Clinker hull strakes on port & starboard sides
        for side in (-1, 1):
            for band_i, (h_off, w_mid, p_str) in enumerate((
                (0.04, 0.54, "oak"),
                (0.20, 0.78, "oak_warm"),
                (0.38, 0.94, "cedar"),
            )):
                b.pipe_sweep([
                    (sx_k + side * 0.08, sy_k + 0.24 + band_i * 0.10, sz_k - 1.88),
                    (sx_k + side * w_mid * 0.82, sy_k + h_off, sz_k - 0.95),
                    (sx_k + side * w_mid, sy_k + h_off - 0.03, sz_k),
                    (sx_k + side * w_mid * 0.74, sy_k + h_off + 0.04, sz_k + 1.05),
                    (sx_k + side * 0.06, sy_k + 0.34 + band_i * 0.11, sz_k + 2.02),
                ], 0.062, p_str, "timber", sides=6)

        # 5 curved interior U-ribs & 3 thwart benches
        for rz_off, rw in ((-1.15, 0.72), (-0.55, 0.88), (0.05, 0.92), (0.65, 0.82), (1.20, 0.58)):
            b.pipe_sweep([
                (sx_k - rw, sy_k + 0.36, sz_k + rz_off),
                (sx_k - rw * 0.55, sy_k - 0.04, sz_k + rz_off),
                (sx_k + rw * 0.55, sy_k - 0.04, sz_k + rz_off),
                (sx_k + rw, sy_k + 0.36, sz_k + rz_off),
            ], 0.036, "walnut", "timber", sides=5)

        for bz_off, bw in ((-0.85, 1.48), (0.05, 1.72), (0.88, 1.32)):
            b.simple_box((sx_k, sy_k + 0.26, sz_k + bz_off), (bw, 0.07, 0.28), "pine_wood", "timber")

        # Brass bow cutwater fitting, bow lantern & mail crate
        b.pipe_sweep([(sx_k, sy_k + 0.52, sz_k + 2.02), (sx_k, sy_k + 0.95, sz_k + 2.24)], 0.035, "brass_bright", "metal", sides=6)
        b.chamfer_box((sx_k, sy_k + 0.78, sz_k + 2.26), (0.18, 0.22, 0.18), "lamp_warm", "ember", bevel=0.025)
        b.chamfer_box((sx_k, sy_k + 0.32, sz_k - 0.38), (0.56, 0.42, 0.48), "cedar", "timber", bevel=0.02)

        # Pair of stowed wooden oars along gunwales
        for side in (-1, 1):
            b.pipe_sweep([(sx_k + side * 0.88, sy_k + 0.44, sz_k + 0.85), (sx_k + side * 0.96, sy_k + 0.38, sz_k - 1.35)], 0.032, "pine_wood", "timber", sides=5)
            b.simple_box((sx_k + side * 0.98, sy_k + 0.37, sz_k - 1.55), (0.16, 0.03, 0.52), "oak_warm", "timber")

        for i in range(14):
            z_p = (i - 6.5) * .23
            w_p = .74 * math.sqrt(max(.12, 1 - (z_p / 1.86) ** 2))
            b.simple_box((sx_k, sy_k + .047, sz_k + z_p), (w_p * 1.76, .068, .215), "oak", "timber",
                         shade=.91 + .09 * math.cos(i * 2))
            for side in (-1, 1):
                b.hex_rivet((sx_k + side * w_p, sy_k + .089, sz_k + z_p), (0, 1, 0), .026, .017, sides=4)
                w_h = .89 * math.sqrt(max(.05, 1 - (z_p / 1.86) ** 2))
                b.hex_rivet((sx_k + side * w_h, sy_k + .373, sz_k + z_p), (side, .23, 0), .036, .028, sides=4)

        # Raked wooden mast, yardarm & billowing cream messenger lateen sail
        b.pipe_sweep([(sx_k, sy_k - 0.05, sz_k + 0.42), (sx_k, sy_k + 2.65, sz_k + 0.28)], [0.065, 0.04], "oak", "timber", sides=6)
        b.pipe_sweep([(sx_k - 0.05, sy_k + 1.15, sz_k + 1.35), (sx_k + 0.05, sy_k + 2.55, sz_k - 0.85)], 0.035, "oak_warm", "timber", sides=6)
        # Billowing 3-panel curved lateen sail
        for sp_i, (sy_s, sz_s, sw, sh) in enumerate((
            (1.95, 0.05, 0.10, 1.35),
            (1.55, 0.25, 0.12, 1.55),
            (1.18, 0.48, 0.10, 1.25),
        )):
            b.simple_box((sx_k + 0.16 + sp_i * 0.03, sy_k + sy_s, sz_k + sz_s), (sw, 0.44, sh), "sail_cream", "cloth", rotation=(0.38, 0.08, -0.14))

    # Dockside pines & harbor storm lanterns
    for tx, ty, tz, th, ts in (
        (-13.8, 0.96, -9.2, 4.6, 1.02),
        (-13.2, 0.96, 3.8, 4.2, 0.94),
        (11.8, 0.96, -9.6, 4.8, 1.06),
        (12.2, 0.96, 2.4, 4.1, 0.92),
    ):
        b.build_pine_tree((tx, ty, tz), height=th, layers=4, scale=ts)

    for lx, ly, lz in ((-5.1, 0.96, -8.5), (1.5, 0.96, -10.5), (-5.2, 0.96, 3.8), (10.5, 0.96, -4.8)):
        b.build_storm_lantern((lx, ly, lz), height=2.05, arm_dir=(0.25, 0.0), scale=0.95)

    apron_details(b, b.static_parts, 5, b.mounts["shipPose"], (-1.0, -1.2, -.06, 20.1, 16, "sandstone", "granite_warm"), {
        "lanternPath": (7.7, 0.96, 2.31),
        "planterGate": (11.65, 0.96, 1.8),
        "treeQuay": (10.2, 0.24, 5.8),
        "cart": (9.75, 0.96, 2.35),
        "pipes": (11.65, 0.96, -0.25),
        "mooring": (1.9, 0.96, -2.3),
    })
    return b.bake_and_cleanup((8.75, 1.0, 1.52), 5)


# ==============================================================================
# ASSEMBLE ALL 4 ISLANDS & WRITE ES MODULE ASSET
# ==============================================================================
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    builders = [
        ("island-2", build_island_2),
        ("island-3", build_island_3),
        ("island-4", build_island_4),
        ("island-5", build_island_5),
    ]

    payload = {}
    grand_parts = 0
    grand_verts = 0
    grand_tris = 0

    for key, fn in builders:
        data, n_parts, n_verts, n_tris = fn()
        payload[key] = data
        grand_parts += n_parts
        grand_verts += n_verts
        grand_tris += n_tris

    out_path = Path(__file__).resolve().parents[1] / "game" / "src" / "assets" / "islands-2to5-glb.js"
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with out_path.open("w", encoding="ascii", newline="\n") as stream:
        stream.write("// Generated by tools/gen-islands-2to5-glb.py with Blender. Packed positions, normals, colors and triangles.\n")
        stream.write(f"export const POSITION_SCALE = {POSITION_SCALE};\n")
        stream.write("export const islands2To5 = ")
        stream.write(mesh_json(payload))
        stream.write(";\n")
        stream.write("for (const k of Object.keys(islands2To5)) { islands2To5[k].staticBatches = islands2To5[k].batches; }\n")

    size_bytes = out_path.stat().st_size
    size_mb = size_bytes / (1024 * 1024)
    print(
        f"[gen-islands-2to5-glb] Done in {time.perf_counter() - T0:.2f}s: "
        f"{grand_parts} total parts, {grand_verts} unique verts, {grand_tris} triangles -> "
        f"{out_path.name} ({size_bytes} bytes / {size_mb:.2f} MiB)"
    )


if __name__ == "__main__":
    main()
