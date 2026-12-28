"""Bake the ship's articulated machinery and navigator in their local joint spaces."""
import math
import sys
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import bpy
from mathutils import Vector

spec = spec_from_file_location("ship_baker", Path(__file__).with_name("gen-gudu-flame-glb.py"))
baker = module_from_spec(spec)
sys.dont_write_bytecode = True
spec.loader.exec_module(baker)

COLORS = {
    "metal": {"brass": 0xD39B4D, "iron": 0x565660, "black": 0x282E39, "copper": 0xBC6848,
              "silver": 0xC6D9DB, "verdigris": 0x427B78, "gold": 0xF5C45B},
    "timber": {"oak": 0x80563E, "walnut": 0x51392F, "maple": 0xBA854F},
    "leather": {"oxblood": 0x894435, "leather": 0x744C38, "coat": 0x20385F, "cloth": 0x407688,
                "scarf": 0xE02D34, "crimson": 0xC9223C, "linen": 0xE2B978, "canvas": 0xE1C28E, "wine": 0xA04B3B},
    "organic": {"skin": 0xFFD4A8, "shade": 0xC77957, "rose": 0xFF635B, "lip": 0x883F34,
                "chestnut": 0x894026, "auburn": 0x713421, "honey": 0xFFC457, "trousers": 0x324466,
                "iris": 0x13273F, "aqua": 0x40CECC, "hair": 0x523329, "white": 0xFFFBF0,
                "ink": 0x282638, "blue": 0x4C8A95},
    "signal": {"light": 0xFFFFFF, "smokeGlass": 0xA8E9DB, "warmGlass": 0xFFD58D},
}
MODE = {}
for mode, palette in COLORS.items():
    for paint, value in palette.items():
        MODE[paint] = mode
        baker.LINEAR_PALETTE[paint] = tuple(baker.srgb_to_linear((value >> shift) & 255) for shift in (16, 8, 0))

TAU = math.tau
sin, cos = math.sin, math.cos
HALF_PI = math.pi / 2
UPWARD = (-HALF_PI, 0, 0)
SIDEWAYS = (0, HALF_PI, 0)
COMPACT = False


def point(r, a, z=0):
    return r * cos(a), r * sin(a), z


def offset(p, q):
    return tuple(a + b for a, b in zip(p, q))


def angles(count):
    return (TAU * i / count for i in range(count))


def plate(p, size, paint, turn=(0, 0, 0), shade=1):
    return baker.chamfer_plate(p, size, paint, turn, MODE[paint], shade)


def chip(p, radii, paint, turn=(0, 0, 0), shade=1):
    # At follow distance these separate studs and stitches project to roughly one pixel.
    if COMPACT and max(radii) < 0.036:
        return
    return baker.facet(p, radii, paint, MODE[paint], shade, turn)


def tube(pts, r, paint, sides=7, loop=False):
    if COMPACT:
        sides = min(sides, 5 if (max(r) if isinstance(r, (tuple, list)) else r) > 0.042 else 4)
        if not loop and len(pts) > 8:
            take = [*range(0, len(pts) - 1, 2), len(pts) - 1]
            pts = [pts[i] for i in take]
            if isinstance(r, (tuple, list)):
                r = [r[i] for i in take]
    return baker.pipe_sweep(pts, r, paint, MODE[paint], sides, closed=loop)


def lathe(p, profile, paint, sides=12, turn=(0, 0, 0), caps=True, smooth=False):
    if COMPACT:
        sides = min(sides, 12 if max(r for _, r in profile) > 0.39 else 6)
    return baker.profile_mesh([[point(r, a, z) for a in angles(sides)] for z, r in profile], paint,
                              MODE[paint], matrix=baker.xform_matrix(p, turn), caps=caps, smooth=smooth)


def drum(p, r, depth, paint, sides=12, turn=(0, 0, 0), bevel=0.006):
    bevel = min(bevel, r * 0.26, depth * 0.24)
    if COMPACT:
        return lathe(p, [(-depth / 2, r - bevel * 0.45),
                         (depth / 2, r - bevel * 0.45)], paint, sides, turn)
    return lathe(p, [(-depth / 2, r - bevel), (-depth / 2 + bevel, r),
                     (depth / 2 - bevel, r), (depth / 2, r - bevel)], paint, sides, turn)


def hoop(p, r, thickness, paint, sides=16, turn=(0, 0, 0), tube_sides=5, phase=0):
    if COMPACT:
        sides = min(sides, 12 if r > 0.37 else 6)
        tube_sides = 3
    matrix = baker.xform_matrix(p, turn)
    return tube([matrix @ Vector(point(r, a + phase)) for a in angles(sides)], thickness, paint, tube_sides, True)


def ellipsoid(p, size, paint, sides=14, rows=7, turn=(0, 0, 0)):
    if COMPACT:
        sides, rows = min(sides, 10), max(3, (rows + 1) // 2)
    rx, ry, rz = size
    rings = []
    for i in range(rows + 1):
        a = math.pi * (0.025 + 0.95 * i / rows)
        rings.append([(rx * sin(a) * cos(b), ry * sin(a) * sin(b), -rz * cos(a)) for b in angles(sides)])
    return baker.profile_mesh(rings, paint, MODE[paint], smooth=True, matrix=baker.xform_matrix(p, turn))


def stud_row(count, radius, depth, paint, size, origin=(0, 0, 0), vertical=False, skip=1):
    for i, a in enumerate(angles(count)):
        x, y, z = point(radius, a, depth)
        p = offset(origin, (x, z, y) if vertical else (x, y, z))
        chip(p, (size, size * (1.36 if i % 4 == 0 else 0.92), size * 0.58), paint,
             (HALF_PI if vertical else 0, 0, a), 1 if i % skip == 0 else 0.79)


def gear(p, r, count, thickness, turn=(0, 0, 0), sweep=TAU):
    if COMPACT:
        # Alternate teeth keep the sprocket outline. The separate inner pins are close detail.
        count = max(6, (count + 1) // 2)
    matrix = baker.xform_matrix(p, turn)
    drum(p, r * 0.79, thickness, "iron", 10, turn)
    hoop(p, r * 0.58, thickness * 0.27, "brass", 10, turn)
    for i in range(count):
        a = i * sweep / count
        # Low facet teeth and hub pins share the moving gear pivot.
        chip(matrix @ Vector(point(r * 0.90, a)), (r * 0.18, r * 0.127, thickness * 0.71),
             "brass", (matrix.to_3x3() @ baker.Euler((0, 0, a)).to_matrix()).to_euler())
        if i % 2 == 0:
            chip(matrix @ Vector(point(r * 0.40, a, thickness * 0.61)), (0.014, 0.014, 0.012), "copper")


def compass_base():
    for y, r, h, color in ((-0.33, 0.39, 0.13, "black"), (-0.25, 0.33, 0.11, "brass"),
                            (-0.10, 0.22, 0.24, "iron"), (0.01, 0.27, 0.07, "copper")):
        drum((0, y, -0.12), r, h, color, 12, UPWARD)
        stud_row(12, r * 0.84, h * 0.51, "brass", 0.015, (0, y, -0.12), vertical=True)
    for a in angles(10):
        tube([(0.33 * cos(a), -0.28, -0.12 + 0.33 * sin(a)), (0.24 * cos(a), -0.17, -0.12 + 0.24 * sin(a)),
              (0.24 * cos(a), 0.04, -0.12 + 0.24 * sin(a))], 0.024, "brass", 6)


def compass_dial():
    drum((0, 0, 0), 0.79, 0.24, "copper", 24, bevel=0.021)
    drum((0, 0, 0.12), 0.685, 0.045, "black", 32)
    for r, z, w, paint in ((0.75, 0.127, 0.025, "brass"), (0.698, 0.152, 0.012, "silver"),
                           (0.49, 0.15, 0.007, "brass"), (0.265, 0.15, 0.010, "verdigris"),
                           (0.076, 0.239, 0.016, "brass")):
        hoop((0, 0, z), r, w, paint, 24)
    for i, a in enumerate(angles(48)):
        chip(point(0.747, a, 0.147), (0.019, 0.012, 0.010), "gold", (0, 0, a))
        chip(point(0.687, a, 0.154), (0.016, 0.008, 0.005), "verdigris", (0, 0, a))
        chip(point(0.533, a, 0.151), (0.012, 0.008, 0.005), "brass", (0, 0, a))
        if i % 6 == 0:
            for j in (-1, 1):
                chip(point(0.32, a + j * 0.065, 0.153), (0.17, 0.025, 0.007),
                     "verdigris" if j < 0 else "brass", (0, 0, a - j * 0.15))
    drum((0, 0, 0.253), 0.064, 0.048, "brass", 10)


def compass_ticks():
    hoop((0, 0, 0.165), 0.665, 0.009, "light", 32)
    for i, a in enumerate(angles(32)):
        chip(point(0.61 if i % 4 == 0 else 0.632, a, 0.169), (0.057 if i % 4 == 0 else 0.023, 0.010, 0.005),
             "light", (0, 0, a))


def compass_needle(paint, length):
    chip((0, length * 0.39, 0), (0.067, length * 0.71, 0.027), paint)
    chip((0, -0.112, 0), (0.052, 0.139, 0.023), "verdigris")
    tube([(0, -0.14, 0.022), (0, 0.16, 0.030), (0, length, 0.009)], 0.008, "light", 5)
    drum((0, 0, 0), 0.072, 0.047, paint, 8)


def tank():
    for y in (-1.10, 0.65):
        for dy, r, h, paint in ((-0.063, 0.57, 0.077, "black"), (0, 0.638, 0.095, "brass"),
                                 (0.057, 0.605, 0.051, "copper")):
            drum((0, y + dy, 0), r, h, paint, 16, UPWARD)
        for a in angles(24):
            for dy in (-0.035, 0.036):
                chip((0.638 * cos(a), y + dy, 0.638 * sin(a)), (0.015, 0.018, 0.014), "gold")
    for i, a in enumerate(angles(8)):
        x, z = 0.567 * cos(a), 0.567 * sin(a)
        plate((x, -0.225, z), (0.069, 1.65, 0.041), "copper", (0, -a - HALF_PI, 0))
        for j in range(10):
            y = -0.96 + j * 0.16
            chip((x * 1.04, y, z * 1.04), (0.014, 0.015, 0.014), "brass", shade=0.85 + (i % 3) * 0.10)
    for y in (-0.88, 0.44):
        plate((0.29, y, 0.555), (0.28, 0.106, 0.105), "brass")
        gear((0.40, y, 0.625), 0.12, 10, 0.035)
    tube([(0.29, -0.92, 0.618), (0.29, 0.47, 0.618)], 0.035, "verdigris", 8)
    for i in range(12):
        chip((0.29, -0.93 + i * 0.124, 0.656), (0.074 if i % 3 == 0 else 0.044, 0.011, 0.009), "silver")


def balloon():
    # Gored sail panels follow the ellipsoidal gas bag; external seams sit on the cloth.
    count = 12
    offsets = (0, 1) if COMPACT else (0, 0.48, 1)
    span = len(offsets)
    for i, a in enumerate(angles(count)):
        step = TAU / count
        rows = []
        for b in (-1.535, -1.2, -0.87, -0.52, -0.18, 0.18, 0.52, 0.87, 1.2, 1.535):
            rows.append([(1.29 * sin(b), 1.15 + 0.70 * cos(b) * sin(a + step * t),
                          0.70 * cos(b) * cos(a + step * t)) for t in offsets])
        vertices = [p for row in rows for p in row]
        faces = [(j * span + k, (j + 1) * span + k, (j + 1) * span + k + 1, j * span + k + 1)
                 for j in range(len(rows) - 1) for k in range(span - 1)]
        paint = "wine" if i % 4 in (0, 1) else "canvas"
        baker.register_mesh(vertices, faces, paint, MODE[paint], True)
        tube([offset(row[0], (0, 0.008 * sin(a), 0.008 * cos(a))) for row in rows], 0.013, "linen", 5)
        for j in range(7):
            b = (j - 3) * 0.31
            chip((1.30 * sin(b), 1.15 + 0.712 * cos(b) * sin(a), 0.712 * cos(b) * cos(a)),
                 (0.027, 0.013, 0.013), "canvas" if i % 4 in (0, 1) else "wine")
    for sign in (-1, 1):
        drum((sign * 1.27, 1.15, 0), 0.093, 0.102, "brass", 10, SIDEWAYS)
        for i in range(5):
            x = sign * (0.18 + i * 0.092)
            tube([(x, 0.29, -0.21), (x * 1.19, 0.68, -0.48)], 0.012, "brass", 5)
            tube([(x, 0.29, 0.21), (x * 1.19, 0.68, 0.48)], 0.012, "brass", 5)
    boat((0, 0.09, 0), (0.42, 0.20, 0.31), 6)


def boat(center, size, rows):
    rx, ry, rz = size
    # Bow and stern ribs narrow in plan; planks close edge to edge along the keel.
    for side in (-1, 1):
        for deck in range(4):
            y = ry * (deck - 2) * 0.32
            width = rx * (0.64 + 0.10 * deck)
            paint = "oak" if deck % 2 else "maple"
            if COMPACT:
                bottom, top = y - ry * 0.19, y + ry * 0.19
                span = (-1, -0.75, -0.40, 0, 0.40, 0.75, 1)
                verts = [offset(center, (side * width * (1 - abs(u) ** 2.4), h, u * rz))
                         for h in (bottom, top) for u in span]
                n = len(span)
                faces = [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)]
                if side < 0:
                    faces = [tuple(reversed(f)) for f in faces]
                baker.register_mesh(verts, faces, paint, MODE[paint], False)
            else:
                for i in range(rows):
                    z = ((i + 0.5) * 2 / rows - 1) * rz
                    taper = max(0.24, 1 - (abs(z) / rz) ** 2.4)
                    turn = side * z / rz * 0.52
                    p = offset(center, (side * width * taper, y, z))
                    plate(p, (0.055, ry * 0.37, rz * 2.26 / rows), paint, (0, turn, -side * 0.16))
                    chip(offset(p, (side * 0.032, 0.008, 0)), (0.013, 0.014, 0.016), "brass")
        tube([offset(center, (side * rx * max(0.17, 1 - abs(z / rz) ** 2.4), ry * 0.64, z))
              for z in [(i / 6 - 1) * rz for i in range(13)]], 0.026, "brass", 6)
    if COMPACT:
        for sign in (-1, 1):
            plate(offset(center, (0, ry * 0.31, sign * rz * 0.43)), (rx * 1.17, 0.039, rz * 0.94), "walnut")
        return
    for i in range(rows):
        z = ((i + 0.5) * 2 / rows - 1) * rz
        taper = max(0.24, 1 - (abs(z) / rz) ** 2.4)
        plate(offset(center, (0, ry * 0.31, z)), (rx * 1.62 * taper, 0.039, rz * 1.96 / rows), "walnut")


def curved_link(start, control, end, size):
    a, b, c = map(Vector, (start, control, end))
    path = [(1 - u) ** 2 * a + 2 * u * (1 - u) * b + u * u * c for u in (i / 24 for i in range(25))]
    tube(path, size, "light", 6)


def coil():
    for j in range(7):
        z = -0.951 + j * 0.135
        drum((0, 0, z), 0.62 - (j % 2) * 0.014, 0.139, "iron" if j % 2 else "black", 12)
        for a in angles(12):
            chip(point(0.619, a, z), (0.029, 0.019, 0.025), "copper", (0, 0, a))
    drum((0, 0, -0.94), 0.73, 0.118, "brass", 24)
    hoop((0, 0, -1.009), 0.654, 0.023, "copper", 24)
    stud_row(32, 0.682, -1.018, "gold", 0.018)
    path = [point(0.71 + u * 0.004, u * math.pi / 8, -0.02 - u * 0.023) for u in (i * 0.5 for i in range(97))]
    tube(path, 0.075, "copper", 8)
    for i in range(0, len(path), 12 if COMPACT else 4):
        c = Vector(path[i])
        tangent = (Vector(path[min(len(path) - 1, i + 1)]) - Vector(path[max(0, i - 1)])).normalized()
        rot = Vector((0, 0, 1)).rotation_difference(tangent).to_euler()
        lathe(c, [(-0.016, 0.078), (-0.009, 0.087), (0.015, 0.081)],
              "brass" if i % 3 == 0 else "verdigris", 7, rot, caps=False)
    gear((0.07, -0.28, -1.061), 0.219, 14, 0.066)
    hoop((0, 0.13, -1.135), 0.247, 0.028, "brass", 12)


def coil_pendulum():
    chain(0.74, 10)
    drum((0, -0.82, 0), 0.17, 0.104, "iron", 10)
    for z in (-0.058, 0.058):
        hoop((0, -0.82, z), 0.135, 0.024, "brass", 10)
        stud_row(9, 0.114, z * 1.24, "copper", 0.018, (0, -0.82, 0))


def manipulator(elbow):
    drum((0, 0, 0), 0.233, 0.39, "iron", 12, SIDEWAYS)
    for side in (-1, 1):
        gear((side * 0.209, 0, 0), 0.199, 10, 0.046, SIDEWAYS)
        plate((side * 0.101, -0.53, 0), (0.10, 0.82, 0.21), "copper")
        for j in range(8):
            y = -0.28 - 0.079 * j
            for z in (-0.086, 0.086):
                chip((side * 0.16, y, z), (0.014, 0.016, 0.019), "brass")
            chip((side * 0.156, y, 0), (0.015, 0.031, 0.044), "verdigris", (0, 0, side * 0.2))
    tube([(0, -0.14, 0.03), (0, -0.29, 0.165), (0, -0.69, 0.165), (0, -0.84, 0.03)], 0.039, "iron")
    for y in (-0.36, -0.59, -0.76):
        drum((0, y, 0.165), 0.061, 0.034, "brass", 8, UPWARD)
    if elbow:
        plate((0, -0.91, 0), (0.43, 0.10, 0.23), "iron")
        for side in (-1, 1):
            tube([(0.16 * side, -0.93, 0), (0.21 * side, -1.06, 0.07), (0.16 * side, -1.22, 0.10)],
                 (0.055, 0.040, 0.019), "brass", 7)
            for i in range(4):
                chip((side * 0.187, -1.02 - i * 0.042, 0.077), (0.024, 0.020, 0.026), "iron")


def shield():
    corners = [Vector((1.70 * cos(a), 1.42 * sin(a), 0)) for a in angles(6)]
    for i, a in enumerate(corners):
        b = corners[(i + 1) % len(corners)]
        tube([a, b], 0.073, "iron", 8)
        tube([a * 0.948, b * 0.948], 0.031, "brass", 6)
        rivets = 5 if COMPACT else 11
        for j in range(rivets):
            u = (j + 0.5) / rivets
            p = a.lerp(b, u)
            angle = math.atan2(b.y - a.y, b.x - a.x)
            chip(offset(p, (0, 0, 0.065)), (0.043, 0.021, 0.016), "gold", (0, 0, angle))
            if j % 2 == 0:
                q = p * 0.87
                chip(offset(q, (0, 0, 0.024)), (0.062, 0.019, 0.017), "brass", (0, 0, angle + 0.56))
                chip(offset(q, (0, 0, 0.031)), (0.048, 0.014, 0.017), "verdigris", (0, 0, angle - 0.56))
        drum(a, 0.112, 0.112, "copper", 7)


def shield_pane():
    baker.register_mesh([(1.59 * cos(a), 1.33 * sin(a), -0.03) for a in angles(6)],
                        [(0, 1, 2, 3, 4, 5)], "light", "signal", False)


def shield_runes():
    for i, a in enumerate(angles(6)):
        x, y = 0.58 * cos(a), 0.49 * sin(a)
        hoop((x, y, 0.01), 0.153, 0.012, "light", 6)
        chip((x, y, 0.019), (0.067, 0.11, 0.019), "light", (0, 0, a))
        chip((x, y, 0.024), (0.104, 0.022, 0.013), "light", (0, 0, a))
    hoop((0, 0, 0.01), 0.377, 0.013, "light", 6)
    tube([(-0.15, -0.015, 0.018), (-0.034, -0.124, 0.018), (0.175, 0.138, 0.018)], 0.018, "light", 6)


def tower():
    for y, r, h, paint in ((0.03, 0.43, 0.20, "brass"), (0.59, 0.27, 1.14, "walnut"),
                            (1.24, 0.64, 0.27, "iron"), (1.43, 0.93, 0.11, "brass"),
                            (1.69, 0.93, 0.08, "copper")):
        drum((0, y, 0), r, h, paint, 16, UPWARD)
    for i, a in enumerate(angles(8 if COMPACT else 16)):
        x, z = cos(a), sin(a)
        plate((x * 0.26, 0.65, z * 0.26), (0.092, 1.17, 0.045), "maple", (0, -a + HALF_PI, 0))
        for j in range(5):
            chip((x * 0.288, 0.14 + j * 0.218, z * 0.288), (0.012, 0.021, 0.012), "brass")
        if COMPACT or i % 2 == 0:
            tube([(x * 0.24, 0.82, z * 0.24), (x * 0.45, 1.14, z * 0.45),
                  (x * 0.711, 1.38, z * 0.711)], 0.048, "copper", 7)
    for a in angles(8):
        x, z = cos(a), sin(a)
        for y in (1.49, 1.77):
            drum((x * 0.994, y, z * 0.994), 0.206, 0.106, "iron", 8, UPWARD)
            if not COMPACT or y == 1.77:
                hoop((x * 0.994, y + 0.055, z * 0.994), 0.174, 0.021, "brass", 8, UPWARD)
        chip((x * 1.065, 1.57, z * 1.065), (0.067, 0.114, 0.067), "verdigris")
        tube([(x * 0.91, 1.68, z * 0.91), (x * 0.63, 1.991, z * 0.63), (0, 2.20, 0)], 0.024, "brass", 6)
    for y, r in ((0.46, 0.307), (0.99, 0.303), (1.59, 0.93), (1.77, 1.024)):
        hoop((0, y, 0), r, 0.024, "brass", 24, UPWARD)
        stud_row(18, r, y + 0.025, "gold", 0.015, vertical=True)


def petal():
    # Six chamfered facets form a cut quartz petal with a raised center spine.
    lathe((0, 0, 0), [(-1.06, 0.067), (-0.59, 0.72), (0.18, 0.96), (0.62, 0.71), (0.96, 0.12)],
          "light", 6, UPWARD)
    for a in angles(3 if COMPACT else 6):
        x, z = cos(a), sin(a)
        tube([(x * 0.55, -0.61, z * 0.55), (x * 0.96, 0.18, z * 0.96), (x * 0.45, 0.65, z * 0.45)],
             0.041, "silver", 5)


def student_boat():
    boat((0, -0.02, 0), (0.41, 0.31, 0.93), 6)
    plate((0, 0.225, -0.15), (0.50, 0.27, 0.51), "walnut")
    for side in (-1, 1):
        for i in range(4):
            z = -0.31 + i * 0.123
            plate((side * 0.253, 0.251, z), (0.043, 0.18, 0.097), "brass")
            chip((side * 0.28, 0.26, z), (0.012, 0.067, 0.038), "blue")
        for j in range(7):
            plate((side * (0.05 + j * 0.037), 0.429 - j * 0.009, -0.14), (0.041, 0.060, 0.57),
                  "copper", (0, 0, -side * 0.27))
    tube([(0, 0.33, -0.27), (0, 0.81, -0.27)], 0.024, "brass", 8)
    for i in range(6):
        plate((0.036 + i * 0.041, 0.67 - i * 0.018, -0.27), (0.047, 0.21 - i * 0.025, 0.023),
              "canvas" if i % 3 else "wine")


def propeller():
    drum((0, 0, 0), 0.06, 0.09, "brass", 8)
    for a in angles(3):
        p = Vector(point(0.08, a))
        q = Vector(point(0.32, a + 0.24))
        tube([p, p.lerp(q, 0.54), q], (0.026, 0.055, 0.014), "copper", 7)
        chip(point(0.22, a + 0.14, 0.028), (0.065, 0.023, 0.016), "brass", (0, 0, a))


def bellows():
    for i in range(8):
        y = (i - 3.5) * 0.18
        fold = [(-0.09, 0.505), (-0.057, 0.552), (-0.010, 0.675),
                (0.015, 0.663), (0.065, 0.556), (0.09, 0.505)]
        lathe((0, y, 0), [fold[0], fold[2], fold[-1]] if COMPACT else fold,
              "oxblood" if i % 2 else "leather", 10, UPWARD, caps=False)
        for a in angles(3 if COMPACT else 10):
            x, z = cos(a), sin(a)
            plate((x * 0.666, y, z * 0.666), (0.207, 0.055, 0.035), "walnut", (0, HALF_PI - a, 0))
            chip((x * 0.689, y, z * 0.689), (0.016, 0.017, 0.016), "copper")
        if not COMPACT:
            hoop((0, y + 0.057, 0), 0.549, 0.012, "copper", 10, UPWARD, tube_sides=4)
    for side in (-1, 1):
        y = side * 0.745
        drum((0, y, 0), 0.722, 0.102, "walnut", 18, UPWARD)
        hoop((0, y, 0), 0.715, 0.039, "brass", 20, UPWARD)
        hoop((0, y + side * 0.047, 0), 0.593, 0.020, "copper", 16, UPWARD)
        stud_row(20, 0.67, y + side * 0.052, "gold", 0.016, vertical=True)
        for i in range(0, 11, 2 if COMPACT else 1):
            x = (i - 5) * 0.115
            width = 1.15 * math.sqrt(1 - (x / 0.67) ** 2)
            plate((x, y + side * 0.059, 0), (0.111, 0.038, width), "maple" if i % 3 else "oak")
        drum((0, y + side * 0.067, 0), 0.172, 0.114, "brass", 10, UPWARD)


def chain(length, links):
    for i in range(links):
        center = (0, -(i + 0.5) * length / links, 0)
        rot = (0, HALF_PI if i % 2 else 0, 0)
        matrix = baker.xform_matrix(center, rot)
        tube([matrix @ Vector((0.022 * cos(a), length * 0.62 / links * sin(a), 0))
              for a in angles(6 if COMPACT else 8)], 0.008, "iron" if i % 3 else "copper", 3 if COMPACT else 4, True)


def crane_hook():
    chain(1.05, 14)
    for side in (-1, 1):
        plate((0, -1.12, side * 0.077), (0.23, 0.28, 0.049), "iron")
        gear((0, -1.12, side * 0.102), 0.12, 12, 0.047)
        for i in range(6):
            for d in (-1, 1):
                chip((d * 0.099, -1.23 + i * 0.045, side * 0.104), (0.013, 0.016, 0.012), "brass")
    tube([(0, -1.23, 0), (0.026, -1.37, 0), (0.108, -1.48, 0), (0.035, -1.59, 0),
          (-0.083, -1.584, 0), (-0.132, -1.51, 0), (-0.095, -1.445, 0)],
         (0.039, 0.046, 0.052, 0.045, 0.033, 0.025, 0.013), "iron", 8)
    tube([(0, -1.38, 0.019), (-0.09, -1.455, 0.015)], 0.013, "brass", 6)


def lantern():
    chain(0.25, 4)
    for y, r, h, color in ((-0.296, 0.19, 0.084, "iron"), (-0.36, 0.16, 0.055, "brass"),
                           (-0.566, 0.142, 0.041, "copper"), (-0.614, 0.114, 0.076, "iron")):
        drum((0, y, 0), r, h, color, 8, UPWARD)
        stud_row(12, r, y + h * 0.43, "gold", 0.014, vertical=True)
    lathe((0, -0.293, 0), [(0, 0.183), (0.040, 0.162), (0.091, 0.093), (0.109, 0.055)], "copper", 8, UPWARD)
    for a in angles(8):
        x, z = cos(a), sin(a)
        tube([(x * 0.152, -0.343, z * 0.152), (x * 0.159, -0.43, z * 0.159),
              (x * 0.132, -0.57, z * 0.132)], 0.012, "iron", 6)
        chip((x * 0.164, -0.466, z * 0.164), (0.020, 0.034, 0.020), "brass")
        plate((x * 0.13, -0.32, z * 0.13), (0.09, 0.036, 0.056), "brass", (0, HALF_PI - a, 0))


def leg_upper():
    drum((0, 0.021, 0), 0.394, 0.595, "iron", 12, SIDEWAYS, 0.024)
    for side in (-1, 1):
        for i in range(3):
            y = -0.34 - i * 0.30
            plate((side * (0.24 - 0.034 * i), y, 0), (0.09, 0.33, 0.38 - i * 0.057), "copper", (0, 0, side * 0.09))
            for z in (-0.125, 0.125):
                chip((side * 0.272, y + 0.09, z), (0.020, 0.020, 0.022), "brass")
        drum((side * 0.323, 0, 0), 0.195, 0.104, "brass", 9, SIDEWAYS)
    for z in (-0.13, 0.13):
        tube([(0, -0.12, z * 1.30), (0, -0.62, z), (0, -1.26, z * 0.76)], 0.072, "iron", 7)
    for y, r in ((-0.31, 0.251), (-0.79, 0.198), (-1.18, 0.149)):
        hoop((0, y, 0), r, 0.022, "brass", 8, UPWARD)


def leg_shin():
    drum((0, 0, 0), 0.286, 0.47, "black", 12, SIDEWAYS)
    for side in (-1, 1):
        gear((side * 0.239, 0, 0), 0.240, 10, 0.061, SIDEWAYS)
        tube([(side * 0.185, -0.11, 0.08), (side * 0.301, -0.095, 0.08),
              (side * 0.351, -0.135, 0.08)], 0.038, "brass", 6)
    for z in (-0.104, 0.104):
        plate((0, -0.63, z), (0.174, 1.04, 0.091), "iron")
        tube([(0.11, -0.21, z), (0.18, -0.47, z), (0.12, -1.17, z)], 0.026, "copper", 6)
        for y in (-0.29, -0.52, -0.84, -1.09):
            chip((0, y, z * 1.5), (0.034, 0.031, 0.017), "brass")
    for y in (-0.45, -1.04, -1.32):
        drum((0, y, 0), 0.174, 0.091, "brass", 8, UPWARD)


def shoe():
    plate((0, -0.041, 0), (0.49, 0.252, 0.47), "iron")
    drum((0, 0.117, 0), 0.214, 0.116, "copper", 8, UPWARD)
    hoop((0, 0.173, 0), 0.169, 0.022, "brass", 8, UPWARD)
    stud_row(10, 0.212, 0.078, "gold", 0.023, vertical=True)
    if COMPACT:
        plate((0, -0.164, 0), (0.405, 0.029, 0.411), "black")
    else:
        for x in (-0.16, 0, 0.16):
            for z in (-0.16, 0, 0.16):
                plate((x, -0.164, z), (0.107, 0.029, 0.11), "black")


def toe():
    tube([(0, 0.014, 0.04), (0, -0.035, 0.23), (0, -0.095, 0.43), (0, -0.164, 0.589)],
         (0.077, 0.103, 0.075, 0.009), "iron", 7)
    if COMPACT:
        plate((0, -0.015, 0.233), (0.153, 0.047, 0.29), "copper", (0.26, 0, 0))
    else:
        for i in range(3):
            plate((0, 0.017 - i * 0.032, 0.14 + i * 0.105), (0.165 - i * 0.03, 0.043, 0.126), "copper", (0.25, 0, 0))
            for x in (-0.059, 0.059):
                chip((x, 0.04 - i * 0.031, 0.137 + i * 0.105), (0.014, 0.012, 0.012), "gold")
    drum((0, -0.05, 0.36), 0.072, 0.204, "brass", 7, SIDEWAYS)
    tube([(0, -0.080, 0.42), (0, -0.11, 0.52), (0, -0.167, 0.59)], (0.053, 0.037, 0.008), "brass", 6)


def hydraulic(kind):
    r, color = {"barrel": (0.99, "iron"), "gland": (1.0, "brass"), "rod": (0.97, "silver")}[kind]
    if COMPACT:
        # The rods telescope inside the sleeves; this enclosing wall needs neither hidden end cap.
        lathe((0, 0, 0), [(-0.5, r), (0.5, r)], color, 6, UPWARD, caps=kind == "gland")
        if kind == "barrel":
            for y in (-0.41, 0.39):
                lathe((0, y, 0), [(-0.036, 1.07), (0.036, 1.07)], "copper", 6, UPWARD, caps=False)
        return
    drum((0, 0, 0), r, 1.0, color, 8, UPWARD, 0.055)
    if kind == "barrel":
        for y in (-0.41, 0.39):
            hoop((0, y, 0), 1.02, 0.072, "copper", 8, UPWARD)
        for a in angles(6):
            chip((r * cos(a), -0.30, r * sin(a)), (0.108, 0.060, 0.108), "brass")
    elif kind == "gland":
        stud_row(8, 0.91, 0.39, "iron", 0.11, vertical=True)
    else:
        hoop((0, -0.38, 0), 0.995, 0.050, "brass", 8, UPWARD)


# Navigator parts share the ship's Y-up, +Z-forward packing, in eight joint spaces.
def detail(vertices, faces, paint, colors=None):
    mode = "catchlight" if paint == "light" else "portrait"
    return baker.register_mesh(vertices, faces, paint, mode, v_colors=colors)


def smooth_cage(obj, levels=1, target=None):
    mesh = obj.data
    mod = obj.modifiers.new("Rounded seams", "SUBSURF")
    mod.subdivision_type = "CATMULL_CLARK"
    mod.levels = mod.render_levels = levels
    if target:
        collapse = obj.modifiers.new("Retain curved features", "DECIMATE")
        collapse.ratio = target / (sum(len(f.vertices) for f in mesh.polygons) * 2 * 4 ** (levels - 1))
    deps = bpy.context.evaluated_depsgraph_get()
    obj.data = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
    obj.modifiers.clear()
    bpy.data.meshes.remove(mesh)
    return obj


def strip(rows, paint, colors=None):
    w = len(rows[0])
    faces = [(j, j + 1, j + w + 1, j + w)
             for i in range(len(rows) - 1) for j in range(i * w, i * w + w - 1)]
    return detail([p for row in rows for p in row], faces, paint, colors)


def oval_section(p, profile, paint, n=14, turn=(0, 0, 0), caps=True, subdiv=False):
    """Y-axis lathe with elliptical rings and an optional forward offset per ring."""
    mesh = baker.profile_mesh([[(rx * sin(a), y, rz * cos(a) + z) for a in angles(n)]
                               for y, rx, rz, z in profile], paint, "portrait", smooth=True,
                              matrix=baker.xform_matrix(p, turn), caps=caps)
    return smooth_cage(mesh) if subdiv else mesh


def relief(p, rx, ry, rise, paint, n=10, turn=(0, 0, 0)):
    # Low domes for snaps, convex glints and enameled pins.
    matrix = baker.xform_matrix(p, turn)
    rise = min(rise, 0.39 * min(rx, ry))
    return detail([matrix @ Vector((rx * cos(a), ry * sin(a), 0)) for a in angles(n)] +
                  [matrix @ Vector((0, 0, rise))], [(i, (i + 1) % n, n) for i in range(n)], paint)


def piping(path, width, paint, turn=0):
    """Raised woven bands, laid on the surface in the local XY plane."""
    tangent = Vector((cos(turn), sin(turn), 0)) * width
    if tangent.cross(Vector(path[-1]) - Vector(path[0])).z < 0:
        tangent = -tangent
    return strip([[Vector(p) - tangent, Vector(p) + tangent] for p in path], paint)


def embroidery(p, r, turn=(0, 0, 0)):
    # Compass rose, each point a separate folded leaf of gold thread.
    matrix = baker.xform_matrix(p, turn)
    for i, a in enumerate(angles(8)):
        shape = [(0.12, -0.07, 0), (0.65 if i % 2 else 1, 0, 0.02), (0.12, 0.07, 0), (0.36, 0, 0.045)]
        pts = [matrix @ Vector(((x * cos(a) - y * sin(a)) * r, (x * sin(a) + y * cos(a)) * r, z * r))
               for x, y, z in shape]
        detail(pts, [(0, 1, 3), (3, 1, 2), (0, 3, 2)], "gold" if i % 2 == 0 else "linen")


def face_z(x, y):
    # Local frontal relief. The bridge, cheek, chin and sockets are part of the skull.
    d = y - 0.204
    sq = 1 - (x / 0.192) ** 2 - (d / 0.192) ** 2
    nose = 0.022 * math.exp(-(x / 0.028) ** 2 - ((d + 0.026) / 0.062) ** 2)
    tip = 0.014 * math.exp(-(x / 0.022) ** 2 - ((d + 0.048) / 0.018) ** 2)
    orbit = 0.019 * math.exp(-((abs(x) - 0.072) / 0.045) ** 2 - ((d + 0.012) / 0.039) ** 2)
    cheeks = 0.016 * math.exp(-((abs(x) - 0.092) / 0.062) ** 2 - ((d + 0.063) / 0.049) ** 2)
    return 0.014 + 0.166 * math.sqrt(max(0, sq)) + nose + tip + cheeks - orbit


def skull():
    rings = []
    for i in range(12):
        b = -HALF_PI + math.pi * (i + 0.5) / 12
        y = 0.204 + 0.192 * sin(b)
        row = []
        for a in angles(16):
            x = 0.192 * cos(b) * sin(a)
            z = face_z(x, y) if cos(a) > 0 else 0.014 + 0.177 * cos(b) * cos(a)
            row.append((x, y, z))
        rings.append(row)
    obj = smooth_cage(baker.profile_mesh(rings, "skin", "portrait", smooth=True),
                      2, 680 if COMPACT else 1710)
    colors = []
    for vert in obj.data.vertices:
        x, y, z = vert.co
        d = y - 0.204
        # Restore the fine nose and orbit contours after retopology.
        if z > 0.055:
            vert.co.z = z + (face_z(x, y) - z) * min(1.0, (z - 0.055) / 0.03)
        vert.co.x *= 1 - 0.14 * max(0, -d / 0.192) ** 3
        blush = 0.42 * math.exp(-((abs(x) - 0.104) ** 2 + (y - 0.137) ** 2) / (2 * 0.045 ** 2))
        colors.append(baker.lerp_rgb(baker.LINEAR_PALETTE["skin"], baker.LINEAR_PALETTE["rose"],
                                     blush if z > 0.04 else 0))
    baker.parts[-1] = (*baker.parts[-1][:4], colors)


def star_eye(side):
    # Conformal domes keep iris, lashes and lower lid embedded as the cheek curves away.
    def lens(dx, dy, h=0):
        x, y = 0.071 * side + dx, 0.187 + dy
        z = face_z(x, y) + 0.006 + 0.019 * max(0, 1 - (dx / 0.047) ** 2 - (dy / 0.042) ** 2)
        return x, y, z + h

    n = 10 if COMPACT else 16
    for paint, rx, ry, h in (("white", 0.047, 0.041, 0), ("iris", 0.029, 0.033, 0.0035),
                              ("ink", 0.020, 0.024, 0.006)):
        verts, colors, faces = [], [], []
        for scale in (1, 0.52):
            for a in angles(n):
                y = scale * sin(a)
                verts.append(lens(rx * scale * cos(a) + (0 if paint == "white" else 0.004),
                                  ry * y, h))
                colors.append(baker.lerp_rgb(baker.LINEAR_PALETTE[paint], baker.LINEAR_PALETTE["aqua"],
                                             (1 - y) * 0.43 if paint == "iris" else 0))
        for i in range(n):
            k = (i + 1) % n
            faces += [(i, k, n + k, n + i), (n + i, n + k, 2 * n)]
        verts.append(lens(0, 0, h))
        colors.append(baker.LINEAR_PALETTE[paint])
        detail(verts, faces, paint, colors)

    for upper in (False, True):
        rows = []
        for i in range(10):
            a = math.pi * (1 - i / 9) * (1 if upper else -1)
            w = (0.008 if upper else 0.0040) * (0.65 + 0.6 * abs(sin(a)))
            rows.append([lens((0.047 + t) * cos(a), (0.041 + t) * sin(a), 0.003)
                         for t in ((-w * 0.5, w * 0.5) if upper else (w * 0.5, -w * 0.5))])
        strip(rows[::-1], "ink" if upper else "shade")
    for x, y, r in ((-0.007, 0.013, 0.011), (0.017, -0.011, 0.005)):
        relief(lens(x, y, 0.011), r, r, 0.003, "light", 10)
    path = [lens((i / 6 - 0.5) * 0.079, 0.054 + 0.010 * sin(i * math.pi / 6) - side * (i - 3) * 0.001)
            for i in range(7)]
    strip([[(x, y + sign * w, z) for sign in (1, -1)]
           for (x, y, z), w in zip(path, (0.002, 0.005, 0.006, 0.006, 0.005, 0.004, 0.0015))], "hair")


def hair_lock(points, width, tint):
    # Sample the actual NURBS centreline. The arched willow profile sits on the scalp.
    curve = bpy.data.curves.new("Wind swept lock", "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 1 if COMPACT else 2
    sp = curve.splines.new("NURBS")
    sp.points.add(len(points) - 1)
    for cp, p in zip(sp.points, points):
        cp.co = (*p, 1)
    sp.order_u = 4
    sp.use_endpoint_u = True
    strand = bpy.data.objects.new("Lock", curve)
    baker.COLLECTION.objects.link(strand)
    src = strand.evaluated_get(bpy.context.evaluated_depsgraph_get())
    line = [v.co.copy() for v in src.to_mesh().vertices]
    src.to_mesh_clear()
    bpy.data.objects.remove(strand, do_unlink=True)
    bpy.data.curves.remove(curve)
    rows, colors = [], []
    for i, center in enumerate(line):
        t = i / (len(line) - 1)
        tangent = (line[min(len(line) - 1, i + 1)] - line[max(0, i - 1)]).normalized()
        width_dir = tangent.cross(center - Vector((0, 0.202, 0))).normalized()
        normal = width_dir.cross(tangent)
        radius = width * (0.045 + 0.96 * sin((0.18 + 0.82 * t) * math.pi) ** 0.74)
        row = []
        cuts = 3 if COMPACT else 6
        for j in range(cuts + 1):
            a = (j / cuts - 0.5) * 2.85
            row.append(center + radius * (sin(a) * width_dir + 0.48 * cos(a) * normal))
            colors.append(baker.lerp_rgb(baker.LINEAR_PALETTE[tint], baker.LINEAR_PALETTE["honey"],
                                         (0.17 + 0.12 * cos(a)) * t))
        rows.append(row)
    strip(rows, tint, colors)


def flight_hair():
    rows = []
    steps = 4 if COMPACT else 6
    for i in range(steps + 1):
        row = []
        for a in angles(12 if COMPACT else 20):
            b = (-0.91 + 1.49 * max(0, cos(a)) ** 1.1) * (1 - i / steps) + 1.55 * i / steps
            row.append((0.193 * sin(a) * cos(b), 0.213 + 0.188 * sin(b), 0.179 * cos(a) * cos(b)))
        rows.append(row)
    baker.profile_mesh(rows, "hair", "portrait", smooth=True, caps=False)
    for i, a in enumerate(angles(22)):
        reach = max(0, cos(a)) ** 1.18
        end = -0.89 + 1.28 * reach + 0.09 * sin(i * 3.8)
        points = []
        for u in (0, 0.40, 0.74, 1):
            b = 1.53 + (end - 1.53) * u
            az = a - 0.46 * (1 - u) + 0.13 * sin(u * math.pi)
            r = 1 + (0.31 - 0.24 * reach) * sin(u * math.pi) + 0.095 * u ** 7
            points.append((0.209 * sin(az) * cos(b) * r + 0.022 * u ** 6,
                           0.203 + 0.206 * sin(b), 0.197 * cos(az) * cos(b) * r))
        hair_lock(points, 0.056 + 0.007 * cos(i * 1.7), ("chestnut", "hair", "auburn")[i % 3])


def goggles():
    # A leather strap follows the upper cranium behind the double convex lenses.
    oval_section((0, 0.327, 0), [(-0.018, 0.192, 0.194, 0), (0.017, 0.162, 0.183, 0)], "oxblood", 24, caps=False)
    for side in (-1, 1):
        p = (side * 0.079, 0.333, 0.180)
        rot = (-0.37, side * 0.32, 0)
        matrix = baker.xform_matrix(p, rot)
        n = 12 if COMPACT else 22
        for profile, paint in ((((-0.042, 0.067), (-0.012, 0.071), (0.004, 0.070),
                                  (0.011, 0.062), (0.01, 0.054)), "brass"),
                               (((-0.017, 0.022), (0, 0.058), (0.014, 0.044), (0.021, 0.015)), "blue")):
            baker.profile_mesh([[point(r, a, z) for a in angles(n)] for z, r in profile], paint, "portrait",
                               matrix=matrix, caps=paint == "blue", smooth=True)
            if paint == "blue":
                colors = [baker.lerp_rgb(baker.LINEAR_PALETTE["iris"], baker.LINEAR_PALETTE["aqua"],
                                         0.43 - 0.28 * sin(a) + z * 4)
                          for z, _ in profile for a in angles(n)]
                baker.parts[-1] = (*baker.parts[-1][:4], colors)
        for dx, dy, r in ((-0.020, 0.023, 0.011), (0.032, 0.011, 0.005)):
            relief(matrix @ Vector((dx, dy, 0.021)), r, r * 0.60, 0.002, "smokeGlass", 8, rot)
        if not COMPACT:
            for a in angles(12):
                relief(matrix @ Vector(point(0.062, a, 0.011)), 0.0038, 0.0038, 0.0025, "gold", 6, rot)
    tube([(-0.027, 0.331, 0.185), (0, 0.342, 0.197), (0.027, 0.331, 0.185)], 0.011, "gold", 8)


def navigator_head():
    skull()
    for side in (-1, 1):
        p = (0.182 * side, 0.164, 0.026)
        ellipsoid(p, (0.035, 0.047, 0.028), "skin", 10, 4)
        relief(offset(p, (0.011 * side, 0, 0.024)), 0.016, 0.027, -0.004, "shade", 9)
        star_eye(side)
    smile = []
    for i in range(9):
        x = (i - 4) * 0.009
        y = 0.107 + 0.010 * (x / 0.036) ** 2 + x * 0.066
        smile.append((x, y, face_z(x, y) + 0.004))
    piping(smile, 0.0032, "lip", HALF_PI)
    flight_hair()
    goggles()


def boots(side):
    x = side * 0.111
    p, rot = (x, 0, 0), (0, side * 0.10, 0)
    n = 8 if COMPACT else 12
    oval_section(p, [(0, 0.084, 0.134, 0.051), (0.024, 0.089, 0.136, 0.051),
                     (0.032, 0.087, 0.133, 0.051)], "ink", n, rot)
    upper = [(0.019, 0.090, 0.141, 0.052), (0.071, 0.091, 0.142, 0.053),
             (0.114, 0.081, 0.104, 0.029), (0.134, 0.074, 0.083, 0),
             (0.294, 0.083, 0.078, -0.009), (0.320, 0.090, 0.085, -0.009)]
    oval_section(p, upper, "leather", 8, rot, caps=False, subdiv=not COMPACT)
    oval_section(p, [(0.286, 0.087, 0.088, -0.009), (0.304, 0.094, 0.094, -0.009),
                     (0.322, 0.091, 0.089, -0.009), (0.324, 0.076, 0.074, -0.009)], "oxblood", n, rot, caps=False)
    oval_section(p, [(0.274, 0.070, 0.066, -0.009), (0.322, 0.076, 0.074, -0.009),
                     (0.376, 0.085, 0.085, 0), (0.585, 0.066, 0.074, 0)], "trousers", n, caps=False)
    if COMPACT:
        return
    for i in range(4):
        y = 0.133 + 0.033 * i
        for direction in (-1, 1):
            relief((x + direction * 0.030, y, 0.076), 0.008, 0.008, 0.004, "brass", 7)
            piping([(x + direction * 0.030, y, 0.081), (x, y + 0.014, 0.085),
                    (x - direction * 0.030, y + 0.025, 0.081)], 0.004, "linen", HALF_PI)
    # Leather strap, brass frame and tongue.
    oval_section(p, [(0.242, 0.084, 0.085, 0), (0.276, 0.086, 0.086, 0)], "oxblood", 12, caps=False)
    buckle((x, 0.259, 0.089), 0.028, 0.019)
    for i in range(7):
        a = (i - 3) * 0.24
        relief((x + 0.085 * sin(a) + side * 0.014, 0.034, 0.051 + 0.138 * cos(a)),
               0.006, 0.003, 0.002, "linen", 6, (0, a, 0))


def buckle(p, w, h):
    for sign in (-1, 1):
        for x, y, dx, dy in ((sign * w, 0, 0.004, h + 0.003), (0, sign * h, w, 0.004)):
            relief(offset(p, (x, y, 0)), dx, dy, 0.004, "gold", 6)
    relief(offset(p, (0, -h * 0.18, 0.004)), 0.003, h, 0.004, "brass", 6)


def coat():
    rows = []
    # Bias-cut hem. Seven radial folds soften towards the belted waist.
    n = 18 if COMPACT else 42
    for y, rx, rz, fold in ((0.390, 0.273, 0.185, 1), (0.415, 0.270, 0.182, 0.91),
                             (0.510, 0.232, 0.160, 0.61), (0.727, 0.158, 0.113, 0.11),
                             (0.780, 0.158, 0.112, 0), (0.946, 0.207, 0.132, 0),
                             (1.024, 0.209, 0.123, 0), (1.073, 0.165, 0.098, 0),
                             (1.094, 0.083, 0.076, 0)):
        row = []
        for a in angles(n):
            dr = fold * (0.020 * cos(7 * a + 1.1 * y) + 0.007 * sin(14 * a))
            row.append(((rx + dr) * sin(a), y + fold * (0.037 * cos(a) + dr * 0.6),
                        (rz + dr) * cos(a) - 0.016))
        rows.append(row)
    baker.profile_mesh(rows, "coat", "portrait", smooth=True)
    for k, paint in enumerate(("gold", "cloth")):
        row = [(x * 1.025, y, z * 1.03) for x, y, z in rows[k]]
        baker.profile_mesh([row, [offset(p, (0, 0.008, 0)) for p in row]], paint, "portrait",
                           smooth=True, caps=False)
    oval_section((0, 0, -0.016), [(0.736, 0.169, 0.122, 0), (0.795, 0.171, 0.126, 0)],
                 "leather", 18, caps=False)
    if not COMPACT:
        buckle((0.002, 0.765, 0.115), 0.037, 0.023)
        for i in range(7):
            a = (i * TAU - 0.50) / 7
            embroidery((0.263 * sin(a), 0.492 + 0.037 * cos(a), 0.183 * cos(a) - 0.016),
                       0.027, (-0.26, a, 0))
    for side in (-1, 1):
        # Turned lapel with a rolled edge, silk facing and sewn rank braid.
        outer = [(0.012, 0.826, 0.116), (0.102, 0.934, 0.111), (0.161, 1.006, 0.073),
                 (0.118, 1.020, 0.093), (0.153, 1.054, 0.092), (0.085, 1.077, 0.124)]
        rows = []
        for x, y, z in outer:
            u = (y - 0.826) / 0.274
            rows.append([(side * (0.010 + 0.033 * u), y, 0.143),
                         (side * (x * 0.7 + 0.009), y, z + 0.032),
                         (side * x, y, z)])
        strip([row[::side] for row in rows], "cloth")
        piping([r[-1] for r in rows], 0.005, "gold")
        for x, y, z in ((0.077, 0.562, 0.136), (0.068, 0.637, 0.117),
                        (0.060, 0.706, 0.103), (0.060, 0.832, 0.112),
                        (0.080, 0.891, 0.121), (0.105, 0.951, 0.120)):
            p = (x * side, y, z)
            relief(p, 0.016, 0.016, 0.011, "gold", 7 if COMPACT else 12)
            if not COMPACT:
                relief(offset(p, (0, 0, 0.010)), 0.005, 0.006, 0.002, "brass", 7)
                relief(offset(p, (-0.004, 0.005, 0.009)), 0.003, 0.003, 0.002, "linen", 6)
        if not COMPACT:
            for i in range(7):
                u = i / 6
                x, y, z = 0.088 + 0.068 * u, 0.620 + 0.055 * u, 0.123 - 0.056 * u
                relief((side * x, y, z), 0.010, 0.004, 0.005, "cloth", 6, (0, side * 0.55, side * 0.55))


def satchel():
    strap = [(0.151, 1.065, 0.079), (0.108, 0.999, 0.134), (0.047, 0.927, 0.164),
             (-0.027, 0.842, 0.159), (-0.089, 0.768, 0.137), (-0.145, 0.693, 0.147),
             (-0.212, 0.628, 0.177)]
    piping(strap, 0.026, "leather", -0.74)
    back = [strap[0], (0.136, 1.090, 0), (0.102, 1.048, -0.125), (0.041, 0.952, -0.153),
            (-0.054, 0.836, -0.152), (-0.137, 0.740, -0.116), (-0.196, 0.686, -0.052),
            (-0.216, 0.639, 0.079)]
    strip([[offset(p, (sign * 0.020, -sign * 0.018, 0)) for sign in (-1, 1)] for p in back], "leather")
    if not COMPACT:
        for i in range(len(strap) - 1):
            for side in (-1, 1):
                for t in (0.22, 0.52, 0.82):
                    p = Vector(strap[i]).lerp(Vector(strap[i + 1]), t)
                    relief(offset(p, (0.014 * side, -0.013 * side, 0.002)), 0.010, 0.002, 0.001,
                           "linen", 6, (0, 0, 0.89))
    p = (-0.227, 0.565, 0.119)
    # Three bellowed gussets and a curved fold-over flap.
    for i in range(3):
        q = offset(p, (0, 0, (i - 1) * 0.038))
        plate(q, (0.211, 0.188, 0.045), "leather" if i != 1 else "oxblood")
    flap = []
    for y, z in ((-0.017, 0.067), (0.066, 0.073), (0.109, 0.053), (0.116, 0.015), (0.098, -0.04)):
        flap.append([offset(p, (u * 0.112, y + 0.016 * abs(u), z - 0.009 * u * u))
                     for u in (-1, -0.84, -0.5, 0, 0.5, 0.84, 1)])
    strip(flap, "oxblood")
    piping(flap[0], 0.005, "linen", HALF_PI)
    for side in (-1, 1):
        center = offset(p, (side * 0.064, -0.029, 0.075))
        relief(center, 0.016, 0.082, 0.005, "leather", 8)
        if not COMPACT:
            buckle(offset(center, (0, 0, 0.006)), 0.019, 0.021)
            for i in range(3):
                relief(offset(center, (0, 0.037 + i * 0.009, 0.006)), 0.003, 0.003, 0.002, "brass", 6)
    if not COMPACT:
        relief(offset(p, (0, 0.036, 0.073)), 0.035, 0.035, 0.004, "brass", 12)
        embroidery(offset(p, (0, 0.036, 0.078)), 0.031)
    baker.pipe_sweep([(-0.273, 0.621, 0.128), (-0.309, 0.789, 0.128)], 0.033, "canvas", "portrait", 10)
    for j in range(3):
        oval_section((-0.290 - j * 0.007, 0.702 + j * 0.036, 0.128),
                     [(-0.006, 0.036, 0.036, 0), (0.006, 0.036, 0.036, 0)], "wine", 9, caps=False)


def navigator_body():
    for side in (-1, 1):
        boots(side)
    coat()
    satchel()
    oval_section((0, 1.115, 0), [(-0.068, 0.068, 0.062, 0), (0.091, 0.072, 0.069, 0)], "skin")
    rows = []
    for i, (y, r) in enumerate(((1.056, 0.110), (1.074, 0.157), (1.100, 0.163), (1.113, 0.149),
                                (1.122, 0.158), (1.149, 0.150), (1.164, 0.105))):
        rows.append([(r * sin(a), y + 0.015 * sin(a + i * 0.32) - 0.009 * cos(2 * a), r * 0.83 * cos(a))
                     for a in angles(12 if COMPACT else 18)])
    baker.profile_mesh(rows, "scarf", "portrait", smooth=True)
    ellipsoid((0.105, 1.101, -0.070), (0.056, 0.055, 0.059), "crimson", 10, 4)


def navigator_sleeve(side):
    elbow = (-0.096, -0.202, 0.042) if side < 0 else (0.092, -0.207, 0.033)
    path = [(-0.022 * side, 0.047, -0.008), (0, 0.034, 0), (0.034 * side, -0.022, 0.005),
            (0.071 * side, -0.115, 0.018), elbow, offset(elbow, (0, -0.038, 0.003))]
    obj = baker.pipe_sweep(path, (0.045, 0.088, 0.099, 0.074, 0.068, 0.039),
                           "coat", "portrait", 8)
    if not COMPACT:
        smooth_cage(obj)
    ellipsoid((0.032 * side, 0.026, 0.003), (0.091, 0.049, 0.098), "cloth", 10, 4)
    if not COMPACT:
        for i in range(7):
            a = (i - 3) * 0.32
            x, z = (0.032 + 0.082 * cos(a)) * side, 0.085 * sin(a)
            strip([[(x - 0.006 * sin(a) * k, 0.023, z + 0.006 * cos(a) * k) for k in (-1, 1)],
                   [(x + side * 0.012 - 0.006 * sin(a) * k, -0.013, z + 0.006 * cos(a) * k)
                    for k in (-1, 1)]][::side], "gold")
    relief((0.061 * side, -0.067, 0.092), 0.043, 0.036, 0.011, "wine", 12)
    if not COMPACT:
        embroidery((0.061 * side, -0.067, 0.103), 0.034)


def navigator_forearm(wave):
    # The upper and lower sleeve caps overlap around the elbow pivot.
    cuff = (-0.063, -0.156, 0.046) if wave else (-0.002, -0.087, 0.168)
    axis = Vector(cuff).normalized()
    orient = Vector((0, 0, 1)).rotation_difference(axis).to_euler()
    sleeve = baker.pipe_sweep([axis * d for d in (-0.055, -0.019, 0.043, 0.123, 0.173)],
                              (0.035, 0.075, 0.072, 0.064, 0.052), "coat", "portrait", 8)
    if not COMPACT:
        smooth_cage(sleeve)
    for d, length, r, paint in ((-0.017, 0.041, 0.062, "cloth"), (-0.043, 0.009, 0.063, "gold"),
                                 (0.008, 0.009, 0.059, "gold")):
        lathe(Vector(cuff) + axis * d, [(-length / 2, r), (length / 2, r)], paint, 12, orient,
              caps=paint == "cloth", smooth=True)
    if not COMPACT:
        for i in range(5):
            p = axis * (0.045 + i * 0.017)
            relief(offset(p, (-0.014 if wave else 0.036, 0.052 if not wave else 0, 0.070 if wave else 0.022)),
                   0.006, 0.006, 0.004, "gold", 8, (0 if wave else -1, 0, 0))

    def finger(path, r):
        obj = baker.pipe_sweep(path, [r * f for f in (1, 1.07, 0.95, 0.58)], "skin", "portrait", 4)
        if not COMPACT:
            smooth_cage(obj)

    if wave:
        p = (-0.083, -0.203, 0.060)
        palm = [(-0.059, 0.052, 0.024, 0), (-0.027, 0.064, 0.030, 0),
                (0.022, 0.051, 0.032, 0), (0.052, 0.039, 0.031, -0.008)]
        oval_section(p, palm, "skin", 6, (0, 0, -0.27), subdiv=not COMPACT)
        for i, length in enumerate((0.053, 0.067, 0.075, 0.068)):
            x = (i - 1.5) * 0.025
            finger([offset(p, (x * (0.86 + t * 0.49) - t * 0.018 - 0.006,
                               -0.019 - (0.010 + length) * t, 0.021 * t ** 2))
                    for t in (0, 0.43, 0.79, 1)], 0.017)
        finger([offset(p, q) for q in ((0.017, 0.010, 0.003), (0.055, 0, 0.010),
                                       (0.070, -0.026, 0.019), (0.069, -0.042, 0.030))], 0.022)
    else:
        # Grip wraps the 78 mm leather draw tube around +Z.
        p = (-0.014, -0.108, 0.228)
        oval_section(offset(p, (0.047, 0, 0)),
                     [(-0.056, 0.024, 0.042, 0), (-0.022, 0.034, 0.059, 0),
                      (0.039, 0.033, 0.060, 0), (0.054, 0.021, 0.046, 0)], "skin", 6, subdiv=not COMPACT)
        for i in range(4):
            z = (i - 1.5) * 0.024
            finger([offset(p, (0.054 * cos(a), -0.057 * sin(a), z - 0.002 * a))
                    for a in (0.4, 1.20, 2.15, 2.70 - abs(i - 1.5) * 0.12)], 0.019)
        finger([offset(p, q) for q in ((0.036, 0.022, -0.030), (0.015, 0.060, -0.022),
                                       (-0.023, 0.055, -0.008), (-0.042, 0.024, 0.012))], 0.023)


def telescope():
    p = (-0.014, -0.108, 0.228)
    n = 10 if COMPACT else 12
    for z, h, r, paint in ((-0.094, 0.048, 0.031, "brass"), (-0.061, 0.123, 0.039, "leather"),
                           (0.060, 0.081, 0.046, "brass"), (0.140, 0.062, 0.056, "copper"),
                           (0.201, 0.041, 0.069, "brass")):
        profile = [(z, r * 0.96), (z + h, r)] if COMPACT else [(z, r * 0.91), (z + 0.006, r),
                                                              (z + h - 0.005, r), (z + h, r * 0.93)]
        baker.profile_mesh([[point(radius, a, height) for a in angles(n)] for height, radius in profile],
                           paint, "portrait", matrix=baker.xform_matrix(p), caps=False, smooth=True)
        if not COMPACT:
            lathe(p, [(z + 0.011, r + 0.001), (z + 0.017, r + 0.001)], "gold", n,
                  caps=False, smooth=True)
    lathe(p, [(0.238, 0.066), (0.251, 0.041), (0.257, 0.012)], "blue", n, smooth=True)
    relief(offset(p, (0, 0, -0.094)), 0.031, 0.031, 0.004, "blue", n, (0, math.pi, 0))
    relief(offset(p, (-0.021, 0.017, 0.255)), 0.011, 0.006, 0.002, "smokeGlass", 8)
    if not COMPACT:
        for i, a in enumerate(angles(24)):
            h = 0.021 if i % 4 == 0 else 0.010
            relief(offset(p, point(0.057, a, 0.176)), h / 2, 0.002, 0.001, "gold", 6,
                   (0, HALF_PI, a))


def scarf():
    # Keep Z linear in arc length so all trim shares the cloth vertex wind field.
    for side in (-1, 1):
        rows = []
        steps = 7 if COMPACT else 15
        cuts = 3 if COMPACT else 6
        for i in range(steps + 1):
            u = i / steps
            x = (0.59 if side > 0 else 0.45) * u
            y = (0.17 if side > 0 else -0.09) * u + 0.064 * sin(u * TAU + side * 0.2)
            z = -(0.61 if side > 0 else 0.49) * u
            width = (0.056 if side > 0 else 0.043) * (1 - 0.18 * u)
            rows.append([(x + width * v * 0.24 + 0.013 * (1 - v * v), y + width * v,
                          z + 0.018 * v * sin(4 * u))
                         for v in (2 * j / cuts - 1 for j in range(cuts + 1))])
        strip(rows, "scarf" if side > 0 else "crimson")
        if not COMPACT:
            for j in (0, cuts):
                strip([[offset(row[j], (0.001, 0, 0)), offset(row[j], (0, 0.006 if j else -0.006, 0))]
                       for row in rows], "gold")
            for i, p in enumerate(rows[-1]):
                piping([p, offset(p, (0.031, -0.008 + i * 0.003, -0.032))], 0.0045, "linen", HALF_PI)


def build(model, key, distance, compact=False):
    global COMPACT
    COMPACT = compact
    baker.reset_scene()
    model()
    if key.startswith("navigator"):
        for obj, paint, *_ in baker.parts:
            obj.data.shade_smooth()
            obj.data.set_sharp_from_angle(angle=math.radians(52))
            if COMPACT and paint in ("skin", "scarf", "coat", "oxblood", "leather", "cloth", "ink"):
                # Preserve the rounded normal field as profiles lose loops at distance.
                obj.data.normals_split_custom_set_from_vertices([v.normal for v in obj.data.vertices])
            obj.data.update()
    result = baker.bake_single_mesh(key, ray_limit=distance)
    if key.startswith("navigator"):
        raw = baker.checked_payload(result[0][0])
        unique = len({raw[i:i+6] for i in range(0, len(raw), 12)})
        assert result[1] < unique * 1.15, key
        print(f"{key}: {unique} positions, {result[1] / unique:.4f}x split", flush=True)
    return result


def main():
    models = {
        "compassBase": compass_base, "compassDial": compass_dial, "compassTicks": compass_ticks,
        "compassReference": lambda: compass_needle("silver", 0.44), "compassPolicy": lambda: compass_needle("gold", 0.53),
        "tank": tank, "tankGlass": lambda: lathe((0, -0.22, 0), [(-0.86, 0.57), (0.86, 0.57)],
                                                "smokeGlass", 24, UPWARD, caps=False),
        "tankLiquid": lambda: drum((0, 0, 0), 0.50, 1.0, "light", 24, UPWARD, bevel=0.01),
        "archiveAirship": balloon, "archiveTether": lambda: curved_link((-0.15, 0.66, 0.05), (-1.69, 0.81, 0.68),
                                                                        (-2.07, 2.05, -0.09), 0.036),
        "signalGem": lambda: ellipsoid((0, 0, 0), (1, 1, 0.92), "light", 10, 5),
        "coil": coil, "coilPendulum": coil_pendulum,
        "armUpper": lambda: manipulator(False), "armLower": lambda: manipulator(True),
        "shield": shield, "shieldPane": shield_pane, "shieldRunes": shield_runes,
        "tower": tower, "expertPetal": petal, "studentBoat": student_boat, "studentPropeller": propeller,
        "distillArc": lambda: curved_link((0.45, 1.84, 0.13), (2.62, 2.26, 0.91), (3.63, -1.19, 0.98), 0.086),
        "bellows": bellows, "craneHook": crane_hook, "lantern": lantern,
        "lanternCore": lambda: lathe((0, -0.45, 0), [(-0.129, 0.097), (-0.088, 0.126), (0.13, 0.136)],
                                     "warmGlass", 8, UPWARD),
        "legUpper": leg_upper, "legShin": leg_shin, "legShoe": shoe, "legToe": toe,
        "legSector": lambda: gear((0, 0, 0), 0.429, 9, 0.091, SIDEWAYS, math.pi),
        "legBarrel": lambda: hydraulic("barrel"), "legGland": lambda: hydraulic("gland"),
        "legRod": lambda: hydraulic("rod"), "navigatorBody": navigator_body,
        "navigatorHead": navigator_head, "navigatorWave": lambda: navigator_sleeve(-1),
        "navigatorWaveFore": lambda: navigator_forearm(True), "navigatorArm": lambda: navigator_sleeve(1),
        "navigatorGrip": lambda: navigator_forearm(False), "navigatorScope": telescope,
        "navigatorScarf": scarf,
    }
    groups = {
        "Compass": [key for key in models if key.startswith("compass")],
        "KV tank and airship": ["tank", "tankGlass", "tankLiquid", "archiveAirship", "archiveTether", "signalGem"],
        "Coil and counterweight": ["coil", "coilPendulum"],
        "Manipulators and shield": ["armUpper", "armLower", "shield", "shieldPane", "shieldRunes"],
        "Expert lighthouse and apprentice boat": ["tower", "expertPetal", "studentBoat", "studentPropeller", "distillArc"],
        "Bellows and suspended hardware": ["bellows", "craneHook", "lantern", "lanternCore"],
        "Leg and hydraulics prototypes": [key for key in models if key.startswith("leg")],
        "Navigator": [key for key in models if key.startswith("navigator")],
    }
    jobs = [(key, lambda key=key, model=model: build(model, key, 0.16 if key.startswith(("leg", "navigator")) else 0.43))
            for key, model in models.items()]
    fixed = {"shieldPane", "shieldRunes", "compassReference", "compassPolicy"}
    compact = [(key + "Compact", key, model) for key, model in models.items() if key not in fixed]
    jobs += [(name, lambda name=name, key=key, model=model: build(
        model, name, 0.16 if key.startswith(("leg", "navigator")) else 0.43, compact=True,
    )) for name, key, model in compact]
    groups["Compact machinery and navigator"] = [name for name, _, _ in compact]
    stats = baker.export_assets(jobs, "characters-organs-glb.js", "characterMeshes", Path(__file__).name, groups)
    mechanical = [key for key in models if not key.startswith("navigator")]
    assert sum(stats[key][2] for key in mechanical) >= 1800
    assert sum(stats[key][1] for key in mechanical) <= 48000
    keys = groups["Navigator"]
    assert 450 <= sum(stats[key][2] for key in keys) <= 480
    assert 12000 <= sum(stats[key][1] for key in keys) <= 13500
    assert 4600 <= sum(stats[key + "Compact"][1] for key in keys) <= 5000
    assert all(0 < stats[name][1] < stats[key][1] for name, key, _ in compact)


if __name__ == "__main__":
    main()
