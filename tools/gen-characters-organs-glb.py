"""Bake the ship's articulated machinery and navigator in their local joint spaces."""
import math
import random
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

from mathutils import Vector

spec = spec_from_file_location("ship_baker", Path(__file__).with_name("gen-gudu-flame-glb.py"))
baker = module_from_spec(spec)
spec.loader.exec_module(baker)

COLORS = {
    "metal": {"brass": 0xD39B4D, "iron": 0x565660, "black": 0x282E39, "copper": 0xBC6848,
              "silver": 0xC6D9DB, "verdigris": 0x427B78, "gold": 0xF5C45B},
    "timber": {"oak": 0x80563E, "walnut": 0x51392F, "maple": 0xBA854F},
    "leather": {"oxblood": 0x894435, "leather": 0x744C38, "coat": 0x285C6E, "cloth": 0x407688,
                "scarf": 0xC54836, "linen": 0xE2B978, "canvas": 0xE1C28E, "wine": 0xA04B3B},
    "organic": {"skin": 0xE4A878, "shade": 0xBD7359, "hair": 0x523329, "white": 0xFFF9E5,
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


def navigator_body():
    rng = random.Random(919)
    # Foot soles at y=0, clear jacket silhouette, and forward at +Z.
    for side in (-1, 1):
        x = side * 0.117
        ellipsoid((x, 0.082, 0.062), (0.088, 0.077, 0.148), "leather", 12, 6, turn=(0, side * 0.07, 0))
        plate((x, 0.024, 0.057), (0.163, 0.045, 0.263), "black")
        ellipsoid((x, 0.26, -0.011), (0.080, 0.185, 0.079), "leather", 10, 6)
        ellipsoid((x, 0.43, -0.021), (0.090, 0.21, 0.087), "coat", 10, 6)
        for y in (0.12, 0.198, 0.276):
            for i in range(7):
                a = (i / 6 - 0.5) * 2.22
                chip((x + sin(a) * 0.08, y, 0.071 * cos(a) + 0.016), (0.009, 0.008, 0.009), "brass")
            tube([(x - 0.035, y - 0.028, 0.079), (x + 0.032, y + 0.024, 0.079)], 0.008, "oxblood", 5)
        for j in range(5):
            chip((x + (j - 2) * 0.028, 0.041, 0.183 - abs(j - 2) * 0.012), (0.012, 0.009, 0.008), "brass")

    # Waist, shaped shoulders, skirt panels and double-breasted closure.
    ellipsoid((0, 0.865, -0.015), (0.216, 0.262, 0.122), "coat", 16, 10)
    for i, a in enumerate(angles(12)):
        outer = [(0.23 * cos(a + j * 0.48), 0.37 + 0.027 * cos(a), 0.153 * sin(a + j * 0.48) - 0.019) for j in (0, 1)]
        inner = [(0.156 * cos(a + j * 0.48), 0.817, 0.104 * sin(a + j * 0.48) - 0.019) for j in (0, 1)]
        if i not in (2, 3):
            verts = [*outer, *inner, *(offset(p, (0, 0.017, 0)) for p in (*outer, *inner))]
            faces = baker.orient_convex_faces(verts, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6),
                                                       (0, 2, 6, 4), (1, 5, 7, 3)])
            baker.register_mesh(verts, faces, "cloth" if i % 3 == 0 else "coat", "leather", False)
            tube([outer[0], outer[1]], 0.009, "linen", 5)
            for j in range(6):
                p = Vector(outer[0]).lerp(Vector(outer[1]), (j + 0.5) / 6)
                chip(offset(p, (0, 0.014, 0)), (0.009, 0.008, 0.008), "linen", shade=rng.uniform(0.74, 1.17))
    for side in (-1, 1):
        plate((side * 0.10, 0.949, 0.098), (0.095, 0.234, 0.052), "cloth", (0, side * 0.19, -side * 0.42))
        plate((side * 0.128, 0.70, 0.087), (0.104, 0.086, 0.037), "cloth", (0.1, side * 0.10, -side * 0.20))
        for i in range(8):
            y = 0.55 + i * 0.060
            x = side * (0.062 + i * 0.005)
            z = 0.093 + math.sin(i / 8 * math.pi) * 0.025
            drum((x, y, z), 0.019, 0.012, "brass", 7, bevel=0.003)
            chip((x, y, z + 0.010), (0.008, 0.005, 0.003), "black", (0, 0, side * 0.31))
        for i in range(8):
            chip((side * (0.16 - i * 0.012), 1.03 - i * 0.021, 0.125 + i * 0.002), (0.009, 0.008, 0.008), "linen")
    for i in range(14):
        u = i / 13
        x, y = 0.172 - u * 0.346, 1.024 - u * 0.41
        z = 0.111 + sin(u * math.pi) * 0.054
        plate((x, y, z), (0.046, 0.046, 0.021), "leather", (0, 0, -0.70))
        for side in (-1, 1):
            chip((x + side * 0.016, y - side * 0.015, z + 0.014), (0.006, 0.008, 0.004), "linen")

    # Gusseted chart satchel, rolled chart and edge stitching.
    plate((-0.206, 0.57, 0.035), (0.208, 0.212, 0.122), "leather", (0, 0, -0.14))
    plate((-0.211, 0.641, 0.103), (0.192, 0.106, 0.051), "oxblood", (0.11, 0, -0.14))
    plate((-0.207, 0.581, 0.128), (0.047, 0.073, 0.013), "brass", (0, 0, -0.14))
    plate((-0.207, 0.581, 0.137), (0.028, 0.043, 0.016), "leather", (0, 0, -0.14))
    for side in (-1, 1):
        for i in range(8):
            y = 0.494 + i * 0.021
            chip((-0.207 + side * 0.079 + (y - 0.57) * 0.14, y, 0.104), (0.007, 0.007, 0.004), "linen")
    for i in range(9):
        chip((-0.286 + i * 0.019, 0.511 - i * 0.002, 0.103), (0.007, 0.007, 0.004), "linen")
    tube([(-0.301, 0.65, 0.041), (-0.299, 0.841, 0.044)], 0.034, "canvas", 10)
    for y in (0.684, 0.729, 0.824):
        hoop((-0.299, y, 0.044), 0.034, 0.009, "oxblood", 9, UPWARD)

    # Head, features, stitched cap and overlapping hair locks behind the visor.
    ellipsoid((0, 1.095, -0.018), (0.071, 0.102, 0.063), "skin", 10, 6)
    ellipsoid((0, 1.311, 0.015), (0.159, 0.177, 0.132), "skin", 20, 12)
    ellipsoid((0, 1.4, -0.010), (0.169, 0.114, 0.135), "leather", 20, 10)
    ellipsoid((0, 1.391, 0.041), (0.169, 0.038, 0.156), "oxblood", 20, 5)
    ellipsoid((0, 1.274, 0.139), (0.028, 0.043, 0.031), "skin", 10, 5)
    tube([(-0.044, 1.226, 0.126), (0.005, 1.221, 0.134), (0.043, 1.236, 0.125)], 0.007, "shade", 6)
    for side in (-1, 1):
        x = side * 0.063
        ellipsoid((side * 0.153, 1.29, 0.015), (0.031, 0.050, 0.030), "skin", 10, 6)
        chip((side * 0.167, 1.286, 0.041), (0.015, 0.029, 0.009), "shade")
        plate((side * 0.141, 1.352, -0.002), (0.048, 0.107, 0.092), "leather", (0, 0, side * 0.12))
        ellipsoid((x, 1.308, 0.13), (0.036, 0.021, 0.012), "white", 10, 6)
        ellipsoid((x + 0.006, 1.308, 0.142), (0.013, 0.015, 0.006), "ink", 10, 6)
        chip((x + 0.009, 1.314, 0.148), (0.005, 0.005, 0.003), "white")
        tube([(x - 0.036, 1.336, 0.131), (x, 1.347, 0.139), (x + 0.034, 1.339, 0.128)], 0.009, "hair", 6)
        for i in range(8):
            a = (i + 0.5) / 8 * math.pi
            chip((side * 0.138 * sin(a), 1.424 + cos(a) * 0.034, 0.125 - i * 0.020),
                 (0.031, 0.020, 0.032), "hair", (0, side * 0.51, -side * 0.49))
        turn = (0.26, side * 0.21, 0)
        hoop((side * 0.077, 1.455, 0.127), 0.068, 0.015, "brass", 12, turn, 6)
        hoop((side * 0.077, 1.454, 0.136), 0.051, 0.006, "silver", 12, turn)
        ellipsoid((side * 0.077, 1.456, 0.132), (0.051, 0.051, 0.020), "blue", 12, 6, turn)
        tube([(side * 0.039, 1.469, 0.146), (side * 0.074, 1.489, 0.151)], 0.006, "silver", 5)
        for a in angles(9):
            chip(offset((side * 0.077, 1.455, 0.151), point(0.067, a)), (0.009, 0.009, 0.006), "gold")
    tube([(-0.029, 1.451, 0.143), (0, 1.461, 0.15), (0.029, 1.451, 0.143)], 0.014, "brass", 7)
    for i in range(24):
        a = i * TAU / 24
        chip((0.161 * cos(a), 1.436, 0.141 * sin(a) - 0.014), (0.009, 0.009, 0.009), "linen")
    for y, r in ((1.086, 0.095), (1.115, 0.103), (1.139, 0.092)):
        hoop((0, y, 0.004), r, 0.032, "scarf", 14, UPWARD, 7)
    ellipsoid((0.063, 1.113, 0.096), (0.066, 0.048, 0.042), "scarf", 10, 6)
    navigator_sleeve(1, (0.178, 1.026, 0.003))


def navigator_sleeve(side, origin):
    def p(x, y, z):
        return offset(origin, (side * x, y, z))

    tube([p(0, 0, 0), p(0.064, -0.12, 0.016), p(0.081, -0.22, 0.034), p(0.091, -0.312, 0.071)],
         (0.086, 0.078, 0.066, 0.051), "coat", 12)
    plate(p(0.039, -0.052, 0.067), (0.13, 0.073, 0.038), "cloth", (0.15, 0, side * 0.36))
    for y in (-0.212, -0.247, -0.281, -0.302):
        chip(p(0.131, y, 0.072), (0.013, 0.015, 0.012), "brass")
    hoop(p(0.091, -0.309, 0.072), 0.054, 0.016, "leather", 10, UPWARD, 6)
    ellipsoid(p(0.094, -0.361, 0.073), (0.052, 0.068, 0.043), "skin", 12, 7)
    for i in range(4):
        x = 0.057 + i * 0.022
        tube([p(x, -0.364, 0.099), p(x, -0.413 + abs(i - 1.5) * 0.011, 0.107),
              p(x, -0.421 + abs(i - 1.5) * 0.015, 0.086)], 0.013, "skin", 6)
    tube([p(0.054, -0.344, 0.092), p(0.040, -0.373, 0.115)], 0.016, "skin", 7)


def telescope():
    x, y, z = 0.274, 0.669, 0.121
    for i, (r, h, color) in enumerate(((0.047, 0.123, "black"), (0.053, 0.142, "brass"),
                                      (0.068, 0.095, "copper"), (0.075, 0.045, "brass"))):
        drum((x, y + i * 0.006, z + i * 0.081), r, h, color, 12)
        hoop((x, y + i * 0.006, z + i * 0.081), r * 1.011, 0.008, "gold", 12)
        stud_row(10, r, 0.025, "brass", 0.007, (x, y + i * 0.006, z + i * 0.081))
    ellipsoid((x, y + 0.018, z + 0.261), (0.057, 0.057, 0.013), "blue", 12, 5)


def scarf():
    for side in (-1, 1):
        rows = []
        for i in range(10):
            u = i / 9
            x = side * u * 0.10 + 0.31 * u ** 1.4
            y = -0.25 * u + 0.061 * sin(u * TAU + side * 0.7)
            z = -(0.44 if side > 0 else 0.28) * u
            width = (0.046 if side > 0 else 0.035) * (1 - 0.42 * u)
            rows.append([(x + width * cos(a), y + cos(a) * width * 0.28 + 0.014 * sin(a), z) for a in angles(6)])
        baker.profile_mesh(list(reversed(rows)), "scarf", "leather", smooth=True)
        for i in range(1, 10):
            for j in (0, 3):
                chip(rows[i][j], (0.008, 0.006, 0.013), "linen")
        for i in range(5):
            p = Vector(rows[-1][0]).lerp(Vector(rows[-1][3]), i / 4)
            tube([p, p + Vector((0.011, -0.005, -0.038))], 0.005, "oxblood", 4)


def build(model, key, distance, compact=False):
    global COMPACT
    COMPACT = compact
    baker.reset_scene()
    model()
    return baker.bake_single_mesh(key, ray_limit=distance)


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
        "navigatorWave": lambda: navigator_sleeve(-1, (0, 0, 0)), "navigatorScope": telescope,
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
    fixed = {"shieldPane", "shieldRunes", "compassReference", "compassPolicy", "navigatorScarf"}
    compact = [(key + "Compact", key, model) for key, model in models.items() if key not in fixed]
    jobs += [(name, lambda name=name, key=key, model=model: build(
        model, name, 0.16 if key.startswith(("leg", "navigator")) else 0.43, compact=True,
    )) for name, key, model in compact]
    groups["Compact machinery and navigator"] = [name for name, _, _ in compact]
    stats = baker.export_assets(jobs, "characters-organs-glb.js", "characterMeshes", Path(__file__).name, groups)
    mechanical = [key for key in models if not key.startswith("navigator")]
    assert sum(stats[key][2] for key in mechanical) >= 1800
    assert sum(stats[key][1] for key in mechanical) <= 48000
    assert sum(stats[key][2] for key in groups["Navigator"]) >= 260
    assert all(0 < stats[name][1] < stats[key][1] for name, key, _ in compact)


if __name__ == "__main__":
    main()
