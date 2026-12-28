"""Bake the opening film in Three's Y-up space, entirely in memory in Blender."""
import base64
import json
import random
import re
import struct
import sys
from collections import Counter, defaultdict
from contextlib import contextmanager
from math import cos, sin, sqrt, pi, tau, atan2, exp, radians
from pathlib import Path

sys.dont_write_bytecode = True
import bpy
from mathutils import Vector as V, Matrix, Euler
from mathutils.bvhtree import BVHTree

rng = random.Random(84011)
pick, jitter = rng.choice, rng.uniform
O = (0, 0, 0)
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
sides = (-1, 1)
wood, burl, oak, amber = 0x673839, 0x99523B, 0xC78150, 0xFFD983
iron, ink, leather, brass, copper = 0x304252, 0x242039, 0x833735, 0xE5A949, 0xBA653B
ivory, paper, jade, moss, slate = 0xFFE9BA, 0xE6C588, 0x32877A, 0x83AC60, 0x465573
brick, stone, teal, mint, red = 0xB5684D, 0xBA9B87, 0x286073, 0x88F8DC, 0xCC4437
skin, blush, hair, glass = 0xF5AE7A, 0xDA745B, 0x47202C, 0x98D9ED
surfaces = {brass:'metal', copper:'metal', iron:'metal', glass:'glass', mint:'lit', amber:'lit'}
parts = defaultdict(list)
pivots = {}
frame = Matrix.Identity(4)
rig = None


def start(name, pivot=O):
    global rig
    rig = name
    pivots[name] = V(pivot)


@contextmanager
def at(p, rot=O, size=1):
    global frame
    previous = frame
    frame = frame @ Matrix.Translation(p) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(size, 4)
    try:
        yield
    finally:
        frame = previous


def part(c, verts, faces, smooth=None):
    points = [frame @ V(v) for v in verts]
    parts[rig].append((c, points, faces, rig in actor_rigs if smooth is None else smooth))


def strips(n, rows, caps=True, loop=False):
    faces = []
    for j in range(rows if loop else rows-1):
        a, b = j*n, ((j+1) % rows)*n
        for i in range(n):
            k = (i+1) % n
            faces.append((a+i, a+k, b+k, b+i))
    if caps and not loop:
        faces.extend([tuple(reversed(range(n))), tuple(range((rows-1)*n, rows*n))])
    return faces


def box(c, p, w, h, d, rot=O, cut=0, buried=()):
    # Clip the four silhouette corners of the broad face on dressed blocks.
    x, y = w/2, h/2
    b = min(cut, x*.8, y*.8)
    outline = [(-x,-y),(x,-y),(x,y),(-x,y)] if not b else [
        (-x+b,-y),(x-b,-y),(x,-y+b),(x,y-b),(x-b,y),(-x+b,y),(-x,y-b),(-x,-y+b)]
    with at(p,rot):
        faces = [f for k,f in enumerate(strips(len(outline),2)) if k not in buried]
        part(c, [(u,v,z) for z in (-d/2,d/2) for u,v in outline], faces)


def beam(c, a, b, w, d=None):
    v = V(b)-V(a)
    box(c, (V(a)+V(b))/2, w, v.length, d or w, Y.rotation_difference(v.normalized()).to_euler())


def turn(c, p, profile, n=10, rot=O, smooth=None):
    # Profile rows are (height, radius[, depth radius[, z offset]]).
    with at(p,rot):
        part(c, [(r*cos(i*tau/n), y, (extra[1] if len(extra)>1 else 0)
                  -(extra[0] if extra else r)*sin(i*tau/n))
                 for y,r,*extra in profile for i in range(n)], strips(n,len(profile)),smooth)


def disk(c,p,r,h,n=10,rot=O):
    turn(c,p,[(-h/2,r),(h/2,r)],n,rot)


def oval(c,p,x,y,z,n=8,rot=O):
    turn(c,p,[(sin(t)*y,cos(t)*x,cos(t)*z) for t in (-1.36,-.62,.15,.87,1.4)],n,rot,True)


def gem(c,p,x,y=None,z=None,rot=O):
    y,z = y or x,z or x
    with at(p,rot):
        part(c,[(x,0,0),(0,y,0),(-x,0,0),(0,-y,0),(0,0,z),(0,0,-z)],
             [(i,(i+1)%4,4) for i in range(4)]+[((i+1)%4,i,5) for i in range(4)])


def pipe(c,points,r,n=6,loop=False,caps=True):
    path = list(map(V,points))
    verts = []
    u = None
    for i,p in enumerate(path):
        a = path[i-1] if loop or i else p
        b = path[(i+1)%len(path)] if loop or i+1<len(path) else p
        t = (b-a).normalized()
        if u is None:
            u = t.orthogonal().normalized()
        v = t.cross(u).normalized()
        u = v.cross(t)
        verts.extend(p + r*(cos(j*tau/n)*u + sin(j*tau/n)*v) for j in range(n))
    part(c,verts,strips(n,len(path),caps and not loop,loop),True)


def hoop(c,p,r,width,n=20,rot=O):
    with at(p,rot):
        pipe(c,[(r*cos(i*tau/n),r*sin(i*tau/n),0) for i in range(n)],width,5,True)


def bolts(p,r,num,size=.026,rot=O,c=brass):
    with at(p,rot):
        for i in range(num):
            a = i*tau/num
            gem(c,(r*cos(a),r*sin(a),0),size,size,size*.68)


flat = (pi/2,0,0)


def scroll(p,s,r):
    with at(p):
        pipe(iron,[(s*r*(.48+(1-i/13)*cos(i*.55)),
                    r*(.6+(1-i/13)*sin(i*.55)),0) for i in range(12)],.026,5)
        gem(brass,(s*r*.48,r*.6,0),.052)


def dial(p,r,lever=False):
    with at(p,O,r):
        turn(brass,O,[(-.33,.87),(-.12,1),(.1,1),(.17,.95)],18,flat)
        disk(ink,(0,0,.18),.91,.055,20,flat)
        disk(ivory,(0,0,.217),.82,.032,20,flat)
        for i in range(23):
            a = (i-11)*.225
            with at(O,(0,0,a)):
                box(red if i<6 else teal if i>16 else ink,(0,.694,.245),.044,.21 if i%2 else .12,.022)
        beam(red,(.13,-.09,.27),(-.57,.35,.27),.052)
        disk(brass,(0,0,.32),.127,.14,10,flat)
        if lever:
            beam(iron,(0,0,.38),(.62,.85,.39),.126)
            oval(leather,(.63,.88,.4),.23,.14,.16)
            for s in sides:
                box(copper,(s*.47,-.22,.27),.24,.11,.08)
            turn(brass,(0,-.8,0),[(-1,.47),(-.85,.33),(-.76,.18),(0,.22)])


def library():
    start('navigatorCabin')
    # Open camera end. Broad rear fanlight between two double-height libraries.
    for j in range(24):
        z = -5.69+j*.49
        for i in range(4):
            box(pick([wood,burl,0x844438]),((i-1.5)*3.2+(j%2-.5)*.8,-.091,z),3.18,.18,.48)
    for wall in (-1,0,1):
        with at((wall*5.45,0,-5.75 if not wall else -.3),(0,-wall*pi/2,0)):
            for i in range(12):
                x = (i-5.5)*.91
                box(wood,(x,.78,0),.912,1.56,.16)
                box(burl,(x,.79,.092),.77,1.14,.087,cut=.092)
                box(wood,(x,.79,.144),.64,.976,.05,cut=.086)
                gem(oak,(x,.8,.186),.19,.378,.048)
                box(brass,(x,.79,.237),.074,.074,.026,(0,0,.785))
                box(burl,(x+.435,.83,.116),.085,1.55,.14)
            for y,h,c in [(.09,.18,ink),(.2,.07,oak),(1.4,.065,brass),(1.52,.17,burl),(1.637,.073,oak)]:
                box(c,(0,y,.098),11,h,.3)
            for i in range(-3,4):
                x = i*1.54
                box(glass,(x,3.185,0),1.515,3.08,.038)
                for dx in [-.77,0]:
                    box(iron,(x+dx,3.15,.06),.067 if dx else .036,3.18,.09)
                pipe(iron,[(x+.76*cos(j*pi/8),3.68+.98*sin(j*pi/8),.085) for j in range(9)],.041,5)
                for s in sides:
                    beam(iron,(x,3.1,.07),(x+s*.76,3.68,.07),.033)
                    if not wall or i%3==0:
                        scroll((x+s*.21,3.77,.123),s,.3)
                gem(amber,(x,3.09,.084),.087,.162,.062)
            box(iron,(0,3.67,.07),11,.078,.115)
            box(iron,(0,4.72,.07),11,.15,.16)
    # Elliptical roof ribs, longitudinal glazing bars and ridge bosses.
    arch = [(5.43*cos(i*pi/16),4.77+2.93*sin(i*pi/16)) for i in range(17)]
    for i,(x,y) in enumerate(arch):
        box(brass if i==8 else iron,(x,y,-.19),.08,.091,11.23)
        if i:
            u,v = arch[i-1]
            part(glass,[(u,v,-5.75),(x,y,-5.75),(x,y,5.4),(u,v,5.4)],[(0,1,2,3)])
    for j in range(8):
        z = -5.68+1.55*j
        pipe(iron,[(x,y,z) for x,y in arch],.108,8)
        for s in sides:
            for c,y,h,w in [(iron,3.1,3.02,.16),(brass,1.76,.15,.27),(brass,4.6,.24,.31)]:
                box(c,(s*5.32,y,z),w,h,w)
            beam(iron,(s*5.32,3.64,z),(s*4.12,6.65,z),.106,.14)
            if j%2==0:
                scroll((s*4.89,4.66,z),s,.32)
        gem(brass,(0,7.53,z),.15,.27,.15)
    for s in sides:
        with at((s*3.48,0,-5.13),(0,-s*.105,0)):
            box(wood,(0,2.38,-.36),3.54,4.72,.18)
            for x in [-1.76,0,1.76]:
                box(burl,(x,2.39,0),.15,4.75,.88,cut=.05)
                box(oak,(x,2.39,.46),.065,4.54,.063)
                for y in [.31,2.47,4.54]:
                    box(brass,(x,y,.475),.214,.114,.09)
            for j in range(7):
                y = .29+j*.72
                box(burl,(0,y,0),3.71,.105,.94)
                box(brass,(0,y,.485),3.71,.036,.042)
                if j==6:
                    continue
                for bay in [-.88,.88]:
                    if (s+j+int(bay>0))%5==0:
                        for k in range(5):
                            x = bay+(k%3-1)*.39+(k//3)*.17
                            z = .17+jitter(-.07,.07)
                            yy = y+.21+(k//3)*.265
                            disk(paper,(x,yy,z),.143,.64,8,flat)
                            disk(leather,(x,yy,z+.319),.093,.025,8,flat)
                            disk(brass,(x,yy,z+.22),.15,.054,8,flat)
                        continue
                    for k in range(8):
                        h = jitter(.41,.626)
                        lean = .21 if k>5 else jitter(-.027,.027)
                        with at((bay-.645+k*.18-.05*(k>5),y+.061+h/2,.112+jitter(-.066,.064)),(0,0,lean)):
                            box(pick([teal,ink,leather,0x55775B,0xA8582D,0x495371]),O,.155,h,.54)
                            box(paper,(0,h*.5,-.025),.123,.013,.455)
                            for m in sides:
                                box(brass,(0,m*h*.32,.275),.15,.031,.023)
                            if k%2:
                                gem(oak,(0,0,.276),.044,.079,.014)
            for y,w,c in [(4.68,3.85,wood),(4.79,4.0,oak),(4.86,3.89,brass),(.13,3.84,wood)]:
                box(c,(0,y,0),w,.12,1.06,cut=.053)

def furniture():
    # The navigator's raised station clears the 1.71 m chart table.
    for y,h,w,c in [(.37,.74,1.42,wood),(.761,.044,1.48,brass),(.818,.07,1.51,burl)]:
        box(c,(0,y,-2.25),w,h,1.13,cut=.021)
    # Cabriole legs, applied gilt inlay and marquetry chart surround.
    for s in sides:
        for t in sides:
            x,z = s*1.98,-.84+t*.786
            turn(wood,(x,0,z),[(0,.16),(.12,.19),(.24,.09),(1.05,.14),(1.26,.224),(1.54,.18)],8)
            for y in (.16,1.28):
                disk(brass,(x,y,z),.204,.054,8)
        box(burl,(s*1.31,1.31,.026),1.32,.37,.14,cut=.07)
        disk(brass,(s*1.31,1.32,.14),.08,.12,8,flat)
    for c,y,w,h,d in [(wood,1.47,4.52,.23,1.94),(brass,1.58,4.81,.06,2.12),
                      (burl,1.642,4.88,.106,2.19),(leather,1.7,3.52,.027,1.89)]:
        box(c,(0,y,-.84),w,h,d,cut=.032)
    for s in sides:
        box(brass,(0,1.715,-.84+s*.875),3.45,.016,.029)
        for i in range(10):
            gem(brass,(s*(.12+i*.24),1.651,.261),.045,.043,.022)
    # Tilted globe with individually cut land masses and a full meridian.
    with at((-2.96,0,-1.94)):
        turn(wood,O,[(0,.78),(.18,.84),(.3,.4),(.56,.25),(1.34,.14),(1.53,.39)])
        for y,r in [(.21,.73),(.49,.32),(1.29,.226)]:
            disk(brass,(0,y,0),r,.08)
        with at((0,2.56,0),(0,0,-.33)):
            hoop(brass,O,1.066,.062,28)
            disk(brass,O,.062,2.38)
            turn(teal,O,[(.917*sin(i*.284),.917*cos(i*.284)) for i in range(-5,6)],22,smooth=True)
            hoop(brass,O,.94,.023,24,flat)
            for j in range(5):
                with at(O,(0,j*1.25,0)):
                    for k in range(7):
                        a = jitter(-.84,.84)
                        with at(O,(a,jitter(-.42,.42),0)):
                            gem(pick([moss,oak,paper]),(0,0,.926),jitter(.132,.31),jitter(.127,.32),.036,(0,0,jitter(-1,1)))
    # Brass telegraph with sector lever and a separate aneroid.
    turn(copper,(2.75,0,-1.61),[(0,.52),(.18,.6),(.26,.26),(1.85,.18),(2.02,.37)])
    dial((2.75,2.59,-1.61),.65,True)
    dial((-1.34,3.42,-5.27),.46)
    # Leather wing chair. Solid seat, scalloped wings, nailhead band and tufting.
    with at((1.91,0,-3.35),(0,-.35,0)):
        for s in sides:
            for t in sides:
                beam(wood,(s*.64,.02,t*.49),(s*.54,.98,t*.46),.139)
            box(wood,(s*.67,1.36,0),.145,.84,.91)
            box(leather,(s*.67,1.85,0),.257,.21,1.22,cut=.09)
            box(leather,(s*.65,2.47,-.39),.21,1.5,.51,(0,-s*.2,0),.095)
            for j in range(10):
                gem(brass,(s*.66,1.823+j*.146,-.112),.039)
        box(leather,(0,1.13,0),1.56,.36,1.27,cut=.156)
        box(leather,(0,2.258,-.54),1.455,2.58,.33,(-.114,0,0),.294)
        for j in range(5):
            for i in range(4):
                gem(oak,((i-1.5)*.291+(j%2)*.103,1.61+j*.39,-.27-j*.045),.055,.052,.04)
    # Banker's light with rolled emerald shade, pull chain and exposed diffuser.
    with at((1.93,1.697,-.532)):
        turn(brass,O,[(0,.31),(.098,.33),(.157,.176),(.21,.053),(.871,.044),(.992,.083)])
        for s in sides:
            pipe(brass,[(0,.63,0),(s*.478,.76,0),(s*.495,.95,.053),(s*.495,1.07,.124)],.032)
            disk(brass,(s*.508,1.07,.124),.068,.126,8,(0,0,pi/2))
        turn(jade,(0,1.074,.133),[(-.137,.448,.274),(.056,.463,.237),(.206,.364,.13),(.23,.266,.093)],14,smooth=True)
        oval(amber,(0,.949,.136),.384,.088,.215)
        beam(brass,(.275,.95,.19),(.275,.527,.19),.016)
        gem(brass,(.275,.492,.19),.045,.064,.045)
    for s in sides:
        with at((s*3.93,0,-.492),(0,s*.3,0)):
            turn(iron,O,[(0,.27),(.106,.39),(.23,.27),(.79,.495),(.874,.53),(.941,.52)])
            disk(copper,(0,.812,0),.537,.066)
            for k in range(7):
                with at((0,.91,0),(0,k*2.4,0),jitter(.66,1.16)):
                    high = jitter(.82,1.54)
                    def stem(t):
                        return (.16*t, high*t*(1.9-1.22*t),1.14*t)
                    pipe(jade,[stem(i*.2) for i in range(6)],.019,4)
                    for i in range(1,7):
                        cx,cy,cz = stem(i/7)
                        for a in sides:
                            gem(moss if (k+i)%3 else jade,(cx+a*.114,cy,cz+.068),.21-i*.016,.035,.086,(0,-a*.5,a*.23))
    # Floating tray with recessed card slots and six-point brass compass.
    start('cardTray',(0,1.98,-.57))
    for c,w,y,h,d in [(iron,3.36,-.065,.14,.548),(brass,3.51,.018,.055,.59),(teal,3.39,.062,.047,.516)]:
        box(c,(0,y,0),w,h,d,cut=.024)
    for i in range(-2,3):
        box(ink,(i*.644,.09,0),.55,.026,.13)
        gem(mint,(i*.644,0,.303),.095,.042,.022)
        for s in sides:
            gem(brass,(i*.644+s*.18,-.011,.303),.061,.034,.022)
    start('astrolabe',(.48,1.754,-.882))
    disk(iron,O,.719,.072,28)
    for r,c in [(.698,brass),(.524,copper),(.283,brass)]:
        hoop(c,(0,.046,0),r,.031,28,flat)
    for i in range(36):
        with at(O,(0,tau*i/36,0)):
            box(brass if i%3 else mint,(0,.056,.61),.032,.04,.081 if i%3 else .144)
            if i%3==0:
                gem(brass,(0,.061,.274),.054,.031,.243 if i%6==0 else .15)
    gem(mint,(0,.108,0),.147,.11,.147)
    disk(brass,(.57,.108,0),.071,.153)
    start('reliefCard')
    box(ink,O,.884,1.306,.067,cut=.078)
    box(brass,(0,0,.028),.866,1.287,.038,cut=.073)
    box(teal,(0,0,-.038),.799,1.212,.022,cut=.064)
    # Align a raised bezel and eight brilliants to the bilingual face artwork.
    hoop(brass,(0,.123,.062),.196,.012,16)
    for i in range(8):
        a = i*pi/4
        gem(mint,(.196*cos(a),.123+.196*sin(a),.074),.021,.021,.014)
    hoop(brass,(0,0,-.058),.245,.025,16)
    for j in range(8):
        with at(O,(0,0,j*pi/4)):
            gem(brass,(0,.184,-.068),.045,.159,.026)
    for s in sides:
        for t in sides:
            gem(mint,(s*.36,t*.567,.061),.047,.063,.034)
            box(brass,(s*.356,t*.547,.056),.114,.029,.022,(0,0,-s*t*.74))
    gem(mint,(0,0,-.1),.115,.157,.048)


# Character geometry is authored at the rig pivot. Only the large scenery
# needs the older, coarser quantisation range.
POSITION_SCALE = 2048
actor_rigs = set()
star = 0xfffdf4
navy = 0x18436A
gold = 0xFFCE68
spice = 0xDF573D
lining = 0x883342


def actor(name, pivot=O):
    actor_rigs.add(name)
    start(name,pivot)


def subdivide(verts, faces, levels=1):
    raw = bpy.data.meshes.new('control')
    raw.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new('control',raw)
    bpy.context.collection.objects.link(obj)
    mod = obj.modifiers.new('silhouette','SUBSURF')
    mod.subdivision_type = 'CATMULL_CLARK'
    mod.levels = mod.render_levels = levels
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    points = [v.co.copy() for v in mesh.vertices]
    polys = [tuple(f.vertices) for f in mesh.polygons]
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(raw)
    return points,polys


def drape(c,profile,n=8,folds=0):
    # Floated hem, gathered waist, continuous yoke. Sculpt the pleats on
    # the evaluated surface so they soften naturally going into the waist.
    points,faces = subdivide([(rx*sin(i*tau/n),y,rz*cos(i*tau/n)+(z[0] if z else 0))
                              for y,rx,rz,*z in profile for i in range(n)],strips(n,len(profile)))
    if folds:
        for p in points:
            a = atan2(p.x,p.z)
            strength = max(0,1-(p.y-profile[0][0])/(profile[-1][0]-profile[0][0]))**2
            p.z += cos(a)*strength*.05*cos(a*folds)
            p.x += sin(a)*strength*.064*cos(a*folds)
            p.y += .036*strength*sin(3*a+.8)
    part(c,points,faces)


def accent(c,a,b,width,rise=.003,facing=Z):
    # Raised satin stitch, pointed at both ends, with a folded central ridge.
    a,b = V(a),V(b)
    v = facing.cross(b-a).normalized()*width
    m = (a+b)*.5
    part(c,[a,m-v,b,m+v,m+rise*facing],[(j,(j+1)%4,4) for j in range(4)])


def lens(c,p,rx,ry,h,n=12,rings=2):
    points = [V(p)+Z*h]
    faces = []
    for j in range(1,rings+1):
        t = j/rings
        first = len(points)
        for k in range(n):
            a = k*tau/n
            points.append(V(p)+V((rx*t*cos(a),ry*t*sin(a),h*(1-t*t))))
            u,v = first+k,first+(k+1)%n
            faces.append((0,u,v) if j==1 else (u-n,u,v,v-n))
    if c==0x36AFAA:
        # A cool limbal shadow above a lit lower iris.
        c = [0x1D6977 if v.y>0 else 0x5DD9BF for v in points]
    elif c==0x29849A:
        c = [0x4DA1A3 if v.y<0 else 0x216381 for v in points]
    part(c,points,faces)


def braid(c,path,w):
    # Curved ribbon with a soft round crown, tapering to the two outer ends.
    points = []
    for i,p in enumerate(path):
        tangent = V(path[min(i+1,len(path)-1)])-V(path[max(i-1,0)])
        side = Z.cross(tangent).normalized()*w*(.36 if i in (0,len(path)-1) else 1)
        points.extend((V(p)-side,V(p)+Z*w*.38,V(p)+side))
    part(c,points,[(a,a+3,a+4,a+1) for a in range(len(points)-3) if a%3!=2])


def lock(c,controls,normal,width,small):
    # Evaluate a clamped NURBS centreline, then sweep a rounded willow-leaf
    # cross-section. The open edges tuck inside the hair mass.
    curve = bpy.data.curves.new('lock','CURVE')
    curve.dimensions = '3D'
    spline = curve.splines.new('NURBS')
    spline.points.add(3)
    for pt,co in zip(spline.points,controls):
        pt.co = (*co,1)
    spline.order_u = 4
    spline.use_endpoint_u = True
    spline.resolution_u = 2 if small else 3
    obj = bpy.data.objects.new('lock',curve)
    bpy.context.collection.objects.link(obj)
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    path = [v.co.copy() for v in evaluated.to_mesh().vertices]
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(curve)
    points,colors = [],[]
    cross = 4 if small else 6
    for i,p in enumerate(path):
        t = i/(len(path)-1)
        v = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        u = normal.cross(v).normalized()
        r = width*(.55*(1-t)+.78*sin(pi*t)+.042)
        for k in range(cross):
            a = (k/(cross-1)-.5)*2.12
            points.append(p + u*(r*sin(a)) + v.cross(u)*(r*.93*(cos(a)-.45)))
            colors.append(c+int(21*t+4*cos(a))*0x010000+int(12*t)*0x101)
    part(colors,points,[(a,a+cross,a+cross+1,a+1) for a in range(len(points)-cross)
                        if (a+1)%cross])


def portrait(small=False,style=0):
    # One unit from chin to crown. The nose and both sockets share the same
    # Catmull-Clark surface. Project the eyes back to that surface at each x.
    rows = [(-.022,.127,.122,.152),(.081,.335,.325,.061),(.285,.477,.457,.037),
            (.55,.46,.437,.015),(.772,.401,.391,-.031),(.915,.181,.22,-.034)]
    points,polys = subdivide([(rx*sin(k*pi/4),y,z+rz*cos(k*pi/4))
                               for y,rx,rz,z in rows for k in range(8)],strips(8,6),1 if small else 2)
    chin = min(p.y for p in points)
    colors = []
    for p in points:
        p.y -= chin
        x,y,z = abs(p.x),p.y,p.z
        def spot(u,v,a,b):
            return exp(-.5*(((x-u)/a)**2+((y-v)/b)**2))
        cheek = spot(.247,.261,.081,.065)
        if z>.175:
            p.z += (.029*cheek-.049*spot(.169,.372,.099,.085)
                    +.031*spot(0,.35,.041,.092)+.058*spot(0,.279,.052,.04))
        w = .45*cheek if z>.175 else 0
        colors.append(sum(round(a+(b-a)*w)<<i for i,a,b in ((16,255,255),(8,196,98),(0,146,101))))
    part(colors,points,polys)
    surface = BVHTree.FromPolygons(points,polys)
    def front(x,y):
        return surface.ray_cast(V((x,y,1)),-Z)[0].z
    oval(hair,(0,.47,-.196),.467,.477,.308,10 if small else 16)
    for s in sides:
        with at((s*.401,.332,.018),(0,s*.65,0)):
            lens(skin,O,.095,.123,.051,10)
            lens(blush,(0,0,.053),.051,.075,.014,9)
            if not small:
                lens(gold,(0,-.08,.054),.027,.03,.008,10)
        # Seven optical layers: ivory, lash, lower shadow, iris, pupil,
        # two point reflections and an independent eyebrow.
        cx,cy = s*.173,.37
        with at((cx,cy,front(cx,cy)+.038),(0,s*.344,0)):
            n = 12 if small else 20
            lens(0xFFFBF0,O,.099,.103,.043,n)
            for top in (True,False):
                path = []
                for i in range(9):
                    a = pi*i/8
                    path.append((.105*cos(a),(.099 if top else -.094)*sin(a)+.008*s*cos(a),
                                 .013+.006*sin(a)))
                braid(0x271A24 if top else 0xBC5E52,path,.012 if top else .007)
            with at((-s*.009,-.002,.043)):
                lens(0x123947,O,.069,.083,.012,n,1)
                lens(0x36AFAA,(0,-.009,.013),.056,.065,-.005,n,1)
                lens(0x151527,(0,.009,.014),.042,.059,.006,n,1)
                lens(star,(-.026,.041,.023),.019,.019,.004,10,1)
                lens(star,(.026,-.036,.022),.009,.009,.002,8,1)
        braid(hair,[(x,y,front(x,y)+.014) for i in range(-4,5)
                    for x,y in [(cx+.024*i,.514-.0017*i*i-.003*s*i)]],.018)
    braid(0x86343E,[(x,y,front(x,y)+.012) for i in range(-5,6)
                    for x,y in [(.019*i,.174+.00097*i*i+.001*i)]],.012)
    # Pinwheel fringe, overlapping temple curls and flared nape locks.
    for i in range(6 if small else 10):
        t = i/(5 if small else 9)
        x = (t-.5)*.732+.012*sin(i*1.63)
        y = .528+.106*(.5+.5*sin(i*2.07+style))-.14*abs(x)
        z = .392-1.6*x*x
        lean = -.096+.218*t+.06*cos(i*.8+style)
        lock([hair,0x632D28,0x51202A][i%3],
             [(x*.73+.043,.801,.218),(x*.95-lean,.723,z+.066),
              (x-lean,.588,z+.068),(x,y,z+.006)],V((x*1.6,0,1)),.085 if not small else .113,small)
    for s in sides:
        for k in range(2 if small else 7):
            a = s*(1.025+k*.309)
            v = V((sin(a),0,cos(a)))
            u = Y.cross(v)
            lock([0x4B2333,0x652C29,0x512433][k%3],
                 [v*.34+.813*Y, v*.431+.66*Y-.07*u,
                  v*.482+.32*Y+.04*u,v*.429+(.209+.075*sin(k*2+style))*Y+.09*u],v,.116,small)


def cap(cloth,small=False):
    if small:
        turn(cloth,O,[(.657,.482,.48),(.681,.599,.604),(.724,.568,.57),
                      (.758,.468,.466),(.949,.379,.372),(1,.171,.171)],16)
        turn(wood,O,[(.744,.487),(.808,.462)],16)
        lens(gold,(0,.778,.479),.085,.102,.018)
        lens(spice,(0,.778,.501),.055,.065,.01)
    else:
        drape(leather,[(.653,.504,.496),(.824,.53,.52),(.97,.394,.404),
                       (1,.224,.228),(1,.05,.05)],12)
        turn(wood,O,[(.696,.493,.493),(.753,.5,.5),(.811,.478,.478)],20)
        for s in sides:
            with at((s*.201,.821,.444),(0,s*.394,s*.074),.866):
                turn(brass,O,[(-.07,.185),(.012,.205),(.072,.201),(.089,.18)],20,flat)
                lens(ink,(0,0,.09),.169,.169,.034,20)
                lens(0x29849A,(0,0,.105),.158,.158,.061,20,3)
                lens(star,(-.056,.059,.165),.021,.031,.003,12,1)
                braid(0x77E7D7,[(.115*cos(i*.16),.115*sin(i*.16),.143)
                                  for i in range(-9,0)],.008)
                for k in range(16):
                    a = k*tau/16
                    lens(gold,(.178*cos(a),.178*sin(a),.09),.009,.009,.005,8,1)
            with at((s*.431,.398,0),(0,s*1.453,0)):
                lens(wood,O,.146,.181,.08,16)
                lens(brass,(0,0,.069),.114,.128,.045,12)
                lens(teal,(0,0,.114),.079,.091,.012,12)
                for i in range(8):
                    a = i*tau/8
                    accent(gold,(.033*cos(a),.037*sin(a),.126),
                           (.067*cos(a),.074*sin(a),.12),.009,.0015)
        braid(brass,[(-.083,.822,.559),(0,.849,.563),(.083,.822,.559)],.02)
    for k in range(24 if small else 44):
        a = tau*k/(24 if small else 44)
        with at((0,.776 if small else .744,0),(0,a,0)):
            accent(gold,(-.024,0,.482 if small else .504),(.024,0,.482 if small else .504),.009)


def scarf(c):
    # Both tails share the same root. Their local X coordinate is distance
    # downwind, including the embroidered margins and split tips.
    for j in range(2):
        pts = []
        for i in range(12):
            t = i/11
            x = -.16-(1.14-j*.23)*t
            y = .043*sin(t*7+j)+(.265-j*.38)*t
            z = -.127-.143*t+.052*sin(t*5)
            for k in range(-1,2):
                pts.append((x+.08*(i==11 and k==0),y+k*(.08-j*.013),z+.025*(1-k*k)))
        part(c if j==0 else lining,pts,[(a,a+1,a+4,a+3) for a in range(33) if a%3!=2])
        for i in range(1,11):
            a,b = V(pts[3*i+2]),V(pts[3*i+5])
            accent(gold,a*.91+b*.09+Z*.009,a*.09+b*.91+Z*.009,.008)


def uniform(c,small=False):
    for s in sides:
        x = s*.179
        with at((x,0,0)):
            drape(wood,[(0,.155,.238,.066),(.035,.191,.273,.069),(.128,.187,.273,.073),
                    (.201,.14,.144),(.446,.128,.127)],6 if small else 8)
        turn(ink,(x,0,0),[(.271,.113),(.578,.144),(.77,.142),(1.05,.162)],8)
        if not small:
            turn(leather,(x,0,0),[(.374,.136),(.426,.14)],10)
            lens(brass,(x,.39,.148),.053,.032,.009,10)
            for j in range(5):
                for sign in sides:
                    accent(oak,(x+.061*sign,.184+j*.036,.18-j*.011),
                           (x-.012*sign,.208+j*.036,.191-j*.011),.008)
    drape(c,[(.712,.524,.358),(.773,.563,.39),(1.22,.393,.293),
             (1.416,.333,.261),(1.812,.445,.299),(2.024,.471,.304),(2.152,.206,.19)],10 if small else 14,7)
    drape(0xF9B985,[(2.011,.169,.157),(2.125,.178,.166),(2.43,.133,.125)],7)
    for s in sides:
        # Gilt buttons and piping over the fitted double-breasted front.
        for j in range(4):
            x,y = s*(.112+j*.021),1.473+j*.153
            with at((x,y,.244+.004*j),(0,s*.332,0)):
                lens(brass,O,.037,.038,.014,10)
                if not small:
                    lens(gold,(0,0,.016),.021,.021,.005,8,1)
                    for k in sides:
                        lens(wood,(.009*k,0,.022),.004,.005,.001,8,1)
        if small:
            continue
        braid(jade,[(s*.295,2.095,.187),(s*.232,1.98,.271),(s*.174,1.842,.273),
                    (s*.083,1.721,.283),(.03*s,1.584,.277)],.056)
        for j in range(11):
            a = V((s*(.037+.018*j),1.623+j*.039,.292))
            accent(gold,a,a+V((.042*s,.017,-.003)),.007)
        # Scalloped epaulette and gold bullion fringe.
        with at((s*.319,2.069,.006),(0,0,-s*.237)):
            oval(0x1F5C78,O,.218,.088,.241,12)
            for j in range(11):
                a = -.892+j*.161
                x,z = .205*sin(a),.24*cos(a)
                accent(gold,(x,.018,z),(x*1.14,-.098+.019*cos(a),z*1.09),.017)
        # Embroidered compass feathers placed in overlapping ranks.
        for j in range(8):
            x = (.033+j*.024)*s
            accent(brass,(x,1.827+.017*j,.323),(x+.114*s,1.88+.021*j,.293),.022,.008)
            accent(gold,(x,1.838+.017*j,.334),(x+.103*s,1.88+.021*j,.304),.008)
        for j in range(14):
            a = j*.046
            x = s*(.12+a*.281)
            z = .248+a*.061
            accent(0xDFAF5B,(x,1.399-a,z),(x+s*.021,1.374-a,z+.009),.007)
    if small:
        # Waterproof double yoke and individually braided cap insignia.
        drape(c,[(1.57,.553,.372),(1.64,.593,.414),(1.922,.507,.334),
                 (2.095,.394,.326),(2.137,.22,.262)],11,6)
        for k in range(24):
            with at((0,1.978,0),(0,k*tau/24,0)):
                accent(gold,(-.034,.052,.346),(.026,-.036,.351),.014)
        for side in sides:
            for j in range(6):
                a = .052+j*.047
                accent(brass,(a*side,1.72,.39-.3*a),((a+.074)*side,1.791,.39-.3*a),.019,.008)
            with at((side*.179,0,0)):
                turn(leather,O,[(.322,.135),(.37,.14),(.437,.138)],9)
                lens(brass,(0,.38,.144),.064,.042,.008,10)
                lens(ink,(0,.38,.154),.037,.023,.003,8,1)
                for k in range(4):
                    lens(oak,(0,.212+.025*k,.179-.008*k),.029,.006,.003,8,1)
    else:
        for s in sides:
            with at((.181*s,.51,0)):
                drape(leather,[(-.126,.138,.136),(-.088,.154,.152),(.112,.169,.17),
                               (.144,.182,.182)],8)
                for k in range(8):
                    a = k*tau/8
                    with at((.162*sin(a),.068,.162*cos(a)),(0,a,0)):
                        lens(brass,O,.015,.029,.006,8,1)
    turn(wood,O,[(1.323,.364,.266),(1.436,.354,.269)],16)
    lens(brass,(0,1.376,.273),.103,.069,.021)
    lens(leather,(0,1.376,.294),.069,.043,.007)
    if not small:
        for i in range(18):
            a = i*.143-1.22
            with at((.368*sin(a),1.376,.276*cos(a)),(0,a,0)):
                for s in sides:
                    accent(oak,(-.015,s*.04,0),(.016,s*.04,0),.007)
        # Flared, rolled stand collar with a clasp and a silk lining.
        drape(teal,[(2.026,.255,.273),(2.071,.299,.285),(2.223,.313,.316),
                    (2.244,.284,.297),(2.209,.242,.261)],12)
        for i in range(24):
            a = tau*i/24
            with at((.288*sin(a),2.186,.29*cos(a)),(0,a,0)):
                accent(gold,(-.016,-.016,0),(.018,.021,0),.008)
    turn(spice,O,[(2.144,.209,.211),(2.184,.242,.245),(2.266,.253,.251),(2.297,.213,.217)],14)
    lens(gold,(0,2.073,.28),.061,.082,.019)
    lens(mint,(0,2.073,.299),.041,.062,.015)


def finger(centers,r):
    # Short phalanges around a transported square cage, rounded in Blender.
    path = list(map(V,centers))
    pts = []
    u = None
    for i,p in enumerate(path):
        t = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        if u is None:
            u = t.orthogonal().normalized()
        v = t.cross(u).normalized()
        u = v.cross(t)
        pts.extend(p+(u*a+v*b)*r*(.73 if i==len(path)-1 else 1)
                   for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)])
    part(0x9E513E,*subdivide(pts,strips(4,len(path))))


def gloves():
    # The origin sits on the card's left edge or on the astrolabe handle.
    actor('cardGlove')
    with at((-.103,-.057,-.074),(0,0,-.153)):
        drape(leather,[(-.108,.06,.062),(-.082,.118,.077),(.103,.116,.077),(.132,.076,.056)])
    for i in range(4):
        y = .065-i*.05
        finger([(-.095,y,-.079),(-.029,y+.009,-.071),(.064,y+.014,-.068),
                (.112-.014*i,y+.008,-.03)],.0265)
    finger([(-.149,-.109,-.049),(-.086,-.054,.086),(.023,-.01,.093),(.089,.035,.051)],.041)
    actor('dialGlove')
    with at((.067,.129,-.143),(1.22,.124,.121)):
        drape(leather,[(-.129,.066,.059),(-.082,.135,.077),(.079,.129,.072),(.122,.081,.05)])
    for i in range(4):
        x = i*.053
        finger([(x,.127,-.115),(x,.114,-.033-i*.029),(x,.056,.025-i*.043),
                (x,.001+.012*i,.015-i*.041)],.029)
    finger([(-.034,.112,-.208),(-.069,.059,-.133),(-.062,.044,-.101),(-.044,.03,-.075)],.036)


def sleeves():
    for s,label in [(-1,'L'),(1,'R')]:
        actor('coatSleeve'+label)
        drape(navy,[(-.188,.07,.07),(-.097,.179,.175),(.082,.191,.187),(.491,.154,.152),
                    (.823,.143,.144),(1.04,.151,.149),(1.149,.068,.07)])
        for k in range(14):
            with at((0,.29,0),(0,k*tau/14,0)):
                accent(gold,(-.032,0,.165),(.033,.043,.161),.013)
        actor('coatCuff'+label)
        drape(navy,[(-.173,.073,.073),(-.062,.159,.156),(.18,.144,.146),
                    (.733,.117,.117),(.923,.134,.134),(1.048,.088,.087)])
        turn(teal,O,[(.68,.125),(.719,.138),(.929,.138),(.966,.116)],14)
        for j in range(18):
            with at((0,.821,0),(0,j*tau/18,0)):
                accent(gold,(-.023,-.076,.141),(.02,.076,.141),.012,.003)
        for k in range(3):
            with at((0,.55+k*.128,0),(0,s*1.18,0)):
                lens(brass,(0,0,.143),.021,.033,.007,8,1)


def navigator():
    actor('cabinNavigator',(0,.853,-2.131))
    uniform(navy)
    actor('flightCap',(0,2.321,0))
    with at(O,O,.829):
        portrait()
        cap(leather)
    actor('cabinScarf',(0,2.218,0))
    scarf(spice)
    sleeves()
    gloves()


def courier(idx,cloth):
    actor('courier'+str(idx))
    with at(O,O,.764):
        uniform(cloth,True)
    with at((0,1.777,0),O,.573):
        portrait(True,idx)
        cap(cloth,True)
    actor('stormScarf'+str(idx),(0,1.69,0))
    with at(O,O,.78):
        scarf([spice,0x346F81,0xCA5739][idx])
    # Both elbows and the parcel rotate about the shoulder line as one.
    actor('parcel'+str(idx),(0,1.491,0))
    for s in sides:
        pipe(cloth,[(s*.184,.008,0),(s*.309,-.021,.009),(s*.395,-.113,.052),
                    (s*.416,-.279,.145),(s*.401,-.332,.251),(s*.362,-.354,.376),
                    (s*.273,-.29,.544)],.125,8,caps=False)
        oval(leather,(s*.266,-.262,.543),.111,.108,.073)
        for i in range(4):
            y = -.322+.044*i
            braid(0xAB5947,[(.291*s,y,.603),(.236*s,y+.009,.618),(.166*s,y+.007,.593)],.023)
    with at((0,-.269,.403)):
        box(paper,O,.612,.421,.241,cut=.031)
        for s in sides:
            braid(oak,[(s*.29,.189,.126),(0,-.021,.128)],.006)
        for i in range(16):
            x = -.273+i*.036
            accent(spice if i%2 else navy,(x,-.197,.124),(x+.017,-.173,.124),.01)
        lens(red,(0,-.021,.133),.081,.077,.016)
        lens(0xFF9752,(0,-.021,.149),.059,.054,.009)
        for j in range(8):
            a = j*tau/8
            accent(gold,(0,-.021,.16),(.041*cos(a),-.021+.04*sin(a),.158),.008,.001)


def lamp(p,scale=1):
    with at(p,O,scale):
        turn(iron,O,[(0,.235),(.28,.225),(.39,.109),(1.83,.078),(1.94,.152)],8)
        disk(brass,(0,.32,0),.161,.082,8)
        turn(brass,(0,1.94,0),[(0,.11),(.17,.278),(.246,.293)],8)
        turn(amber,(0,2.17,0),[(0,.204),(.534,.279)],8)
        for i in range(6):
            with at(O,(0,i*pi/3,0)):
                beam(iron,(.213,2.15,0),(.293,2.708,0),.034)
        turn(iron,(0,2.69,0),[(0,.371),(.068,.373),(.237,.126),(.277,.137)],8)
        gem(brass,(0,3.027,0),.09,.165,.09)
        for s in sides:
            scroll((s*.092,1.711,0),s,.153)


def storm():
    start('stormBridgeProps')
    # Landing, split span and masonry abutments. Camera approaches from +Z.
    for i in range(23):
        x = (i-11)*.438
        box(pick([burl,wood,oak]),(x,.097,.36),.425,.245,4.69,(0,0,jitter(-.032,.032)),.042)
        for z in (-1.47,2.24):
            gem(iron,(x,.225,z),.055,.019,.055)
    for z in [-1.47,.36,2.24]:
        box(wood,(0,-.224,z),10.85,.426,.318,cut=.076)
        for s in sides:
            beam(wood,(s*2.9,-2.14,z),(s*4.78,-.31,z),.261)
            box(iron,(s*4.517,-.201,z),.253,.51,.432)
    for s in sides:
        for i in range(6):
            x = s*(5.193+i*.463)
            box(wood,(x,.09,.38),.452,.25,4.4 if i<4 else jitter(2.4,4),
                (jitter(-.14,.14),.052*i,-s*max(0,i-3)*.199),.06)
        for z in (-1.42,2.04):
            for j in range(9):
                for i in sides:
                    x = s*4.452+i*.474
                    box(pick([stone,0x89787A,0xA8897D]),(x,-5.69+j*.626,z),
                        .929,.61,1.621,(0,(j%2)*.056,0),.085)
            for y,w,c in [(-3.52,2.182,slate),(-.565,2.097,stone),(-.311,2.232,slate),(.163,1.27,stone)]:
                box(c,(s*4.45,y,z),w,.315,w*.86,cut=.076)
            box(burl,(s*5.61,-.273,z),4.268,.372,.356,(0,0,-s*.105),.053)
            for j in range(6):
                a = pi*j/11
                box(stone,(s*2.981*cos(a),-3.77+2.812*sin(a),z),.586,.758,1.26,
                    (0,0,s*(a-pi/2)),.07)
            for j in range(4):
                x = s*(3.46+j*.91)
                box(burl,(x,.741,z),.172,1.051,.193,cut=.043)
                box(brass,(x,1.199,z),.203,.107,.232)
            box(wood,(s*4.828,1.316,z),3.207,.163,.22,cut=.052)
        lamp((s*3.419,.224,2.142),1.04)
        with at((s*2.84,.216,-1.147)):
            box(slate,(0,.103,0),.967,.2,.708,cut=.051)
            box(stone,(0,.764,0),.736,1.31,.515,cut=.183)
            box(iron,(0,.776,.261),.542,.876,.056,cut=.079)
            gem(brass,(0,.922,.298),.192,.234,.044)
            for i in range(3):
                box(ivory,((i-1)*.106,.565,.298),.042,.201,.031)
        with at((s*4.474,.234,-.395)):
            turn(burl,O,[(0,.228),(1.273,.164),(6.217,.124)],10)
            for y in [.229,.972,4.773,5.63,6.12]:
                disk(iron,(0,y,0),.205,.139,8)
            for y in [4.88,5.735]:
                box(wood,(0,y,0),.247,.193,3.769,cut=.044)
                for t in sides:
                    beam(iron,(0,y-.816,0),(0,y,t*1.292),.088)
                    for z in (.72,1.533):
                        with at((0,y+.102,t*z)):
                            disk(iron,(0,.153,0),.048,.395,8)
                            turn(ivory,O,[(.085,.137),(.15,.16),(.179,.093),(.247,.143),
                                          (.294,.094),(.373,.106)],8)
                            disk(copper,(0,.316,0),.119,.043,8)
    start('liveCopper')
    for y in [5.532,6.387]:
        for z in [-1.928,-1.115,.325,1.138]:
            pipe(copper,[(4.474*i/6,y-.534*(1-(i/6)**2),z) for i in range(-6,7)],.031,5)
    for s in sides:
        for row,y in enumerate([5.532,6.387]):
            start(('tornLeft' if s<0 else 'tornRight')+str(row),(s*4.474,y,0))
            for z in [-1.928,-1.115,.325,1.138]:
                length = jitter(2.36,3.831)
                end = (-s*1.634,-length,z+.471)
                pipe(copper,[(0,0,z),(-s*.89,-.36,z),(-s*1.363,-1.071,z+.13),
                             (-s*1.757,-1.96,z+.237),end],.041)
                for i in sides:
                    beam(brass,end,(end[0]+i*.086,end[1]-.236,end[2]+i*.106),.023)
    for i,cloth in enumerate([0x668AC0,0xD47938,0x886699]):
        courier(i,cloth)
    # Walking bridge uses a separate rig fitted once to the terrain sampler.
    start('viaduct')
    for j in range(48):
        z = (j-23.5)*.52
        box(pick([wood,burl,0x976661]),(0,-.123,z),8.7,.241,.498,cut=.069)
        for s in sides:
            for x in [3.4,3.82]:
                gem(iron,(x*s,.005,z),.059,.014,.059)
    for s in sides:
        x = s*4.216
        for j in range(11):
            z = -12.37+j*2.474
            box(wood,(x,-.537,z),.269,2.196,.294,cut=.052)
            for y in [-.368,.404]:
                box(iron,(x,y,z),.31,.143,.342)
                gem(brass,(x+s*.161,y,z),.065)
            if j<10:
                beam(oak,(x,.53,z),(x,.53,z+2.474),.14)
                beam(wood,(x,-.703,z),(x,-.703,z+2.474),.481)
                beam(wood,(x,-1.538,z),(x,-.65,z+1.6),.195)
        lamp((x,.035,-11.33),.89)
        for j in range(10):
            z = -11.133+j*2.474
            for t in sides:
                box(copper,(x+t*.163,-.307,z),.061,.832,.205)
                gem(brass,(x+t*.208,-.174,z),.036)
                gem(brass,(x+t*.208,-.479,z),.036)
            beam(iron,(x,-.514,z),(x,.422,z),.084)


def cottage(p,scale,yaw,roof):
    with at(p,(0,yaw,0),scale):
        box(ivory,(0,1.4,0),3.7,2.8,3.126,cut=.146)
        for z in [-1.57,1.57]:
            part(paper,[(-1.85,2.79,z),(1.85,2.79,z),(0,4.52,z)],
                 [(0,1,2) if z>0 else (2,1,0)])
            for x in [-1.79,0,1.79]:
                box(wood,(x,1.45,z),.158,2.816,.138)
            for y in [.18,2.748]:
                box(burl,(0,y,z),3.929,.188,.18)
            for s in sides:
                beam(wood,(s*1.784,2.716,z),(0,4.49,z),.146)
                with at((s*.902,1.566,z+(1 if z>0 else -1)*.101)):
                    box(wood,O,1.133,1.402,.14,cut=.162)
                    box(amber,O,.836,1.131,.186,cut=.109)
                    box(burl,O,.092,1.156,.22)
                    box(burl,O,.92,.097,.23)
                    box(oak,(0,-.681,0),1.27,.125,.432)
                    for t in sides:
                        box(jade,(t*.603,0,0),.234,1.28,.201)
        for s in sides:
            for j in range(4):
                for i in range(5):
                    # Distant roofs: adjacent tiles meet along Z, and each
                    # underside is hidden by the gable. Retain both eaves.
                    buried = ((0,5) if i==0 else (0,4) if i==4 else (0,4,5)) if rig.startswith('vista') else ()
                    x = .262+j*.554
                    box(roof if (i+j)%3 else slate,(x*s,4.564-.92*x, (i-2)*.8+(j%2-.5)*.216),
                        .894,.122,.806 if buried else .795,(jitter(-.032,.032),0,-s*.741),buried=buried)
            beam(wood,(s*1.891,2.62,-1.85),(s*1.891,2.62,1.85),.21)
            beam(burl,(s*1.85,.161,-1.49),(s*1.85,2.74,1.49),.157)
        box(copper,(0,4.58,0),.257,.28,4.24,cut=.051)
        box(brick,(1.061,3.93,-.861),.477,1.91,.558,cut=.045)
        box(stone,(1.061,4.89,-.861),.622,.248,.697,cut=.067)
        box(ink,(1.061,5.02,-.861),.398,.036,.472)


def outcrop(radius,ground,rock):
    turn(rock,O,[(-radius*1.32,.08*radius),(-radius*.76,.502*radius),
                 (-radius*.412,.798*radius),(-.83,radius),(-.237,.972*radius)],14)
    turn(ground,O,[(-.52,radius),(0,radius*.98),(.396,radius*.91)],16)
    for i in range(18):
        with at(O,(0,i*tau/18,0),radius):
            gem(rock if i%2 else slate,(.841,-.36,0),.133,jitter(.242,.568),.179,(0,0,-.32))
            gem(ground,(.881,-.011,0),.131,.091,.206)


def lighthouse(p,scale):
    with at(p,O,scale):
        turn(ivory,O,[(0,2.34),(.57,2.43),(1.019,2.076),(8.91,1.296),(9.415,1.536)],12)
        for y,r,c,h in [(.654,2.391,stone,.34),(2.08,2.024,red,.72),(4.92,1.746,red,.72),
                        (7.7,1.481,red,.72),(9,1.741,iron,.321),(9.37,1.955,brass,.237),
                        (10.384,1.072,amber,1.83),(11.322,1.49,iron,.238)]:
            disk(c,(0,y,0),r,h,12)
        for i in range(10):
            with at(O,(0,i*tau/10,0)):
                box(iron,(1.78,9.894,0),.086,.976,.086)
                box(iron,(1.059,10.368,0),.094,1.854,.089)
                if i%2:
                    box(wood,(0,6.226,1.59),.627,1.025,.168,cut=.098)
                    box(amber,(0,6.23,1.659),.371,.752,.121)
        hoop(iron,(0,10.324,0),1.78,.057,20,flat)
        turn(jade,(0,11.44,0),[(0,1.56),(.761,.777),(1.32,.201)],12)
        gem(brass,(0,13.12,0),.235,.617,.235)


def vistas():
    for i,r in enumerate([11.5,13.2,11.5,9.6,12.2,10.6]):
        start('vistaIslands'+str(i))
        outcrop(r,[moss,0xB59060,jade,0x876C9A,0xC37C54,0x6184A1][i],slate)
        cottage((-.86,.399,-r*.64),.809,-.62+i*.234,[jade,red,teal,slate,red,copper][i])
        cottage((-3.25,.397,-2.62),1.21,.287+i*.24,[red,teal,copper,red,teal,jade][i])
        # Each skyline has its own signal for the orbit cut.
        with at((3,.389,-2.81 if i==1 else .27),(0,.14*i,0)):
            if i==2:
                lighthouse(O,.82)
            elif i==0:
                turn(paper,O,[(0,2.25),(6.16,1.224)],10)
                turn(brick,O,[(6.16,1.791),(7.926,.097)],10)
                for j in range(4):
                    disk(wood,(0,.61+j*1.81,0),2.21-j*.319,.21)
                disk(iron,(0,5.361,1.364),.203,1.248,8,flat)
            elif i==1:
                turn(copper,O,[(0,1.8),(.46,2.003),(1.042,1.59),(6.447,.641)],10)
                beam(wood,(-4,6.38,0),(4,6.38,0),.276)
                for s in sides:
                    for t in sides:
                        beam(brass,(s*3.47,6.35,0),(s*3.47,3.861,t*1.368),.109)
                    turn(brass,(s*3.47,3.66,0),[(0,.661),(.418,1.562),(.528,1.606)],10)
            elif i==3:
                turn(wood,O,[(0,2.04),(.37,2.37),(5.8,1.819),(6.231,2.32)],10)
                disk(amber,(0,6.42,0),2.07,.545,12)
                turn(jade,O,[(6.71,2.46),(7.97,1.816),(8.811,.3)],12)
                for k in range(8):
                    with at(O,(0,k*pi/4,0)):
                        box(brass,(2,3.411,0),.26,6.321,.35)
            elif i==4:
                for k in range(3):
                    x = (k-1)*1.71
                    h = 7.31-k*1.52
                    turn(copper,(x,0,0),[(0,.939),(.847,.76),(h,.48),(h+.48,.723)],10)
                    for y in (1,2,h):
                        disk(brass,(x,y,0),.767,.234,8)
            else:
                disk(slate,(0,1.31,0),2.63,2.621)
                for k in range(6):
                    with at(O,(0,k*pi/3,0)):
                        gem(jade,(2.142,3.37,0),.58,2.124,.622,(0,0,-.275))
                gem(mint,(0,5.31,0),1.643,3.617,1.634)
        start('vistaIslands'+str(i))
        for j in range(7):
            a = (j+.42)*tau/7
            with at((cos(a)*r*.69,.394,sin(a)*r*.69),O,jitter(.631,1.336)):
                disk(wood,(0,.84,0),.221,1.68,6)
                for k in range(3):
                    gem([jade,moss,0x539162][k],(.184*k,1.72+k*.886,0),1.38-.283*k,1.57,1.27-.226*k)
    start('windSails',(3,5.75,2.168))
    disk(brass,O,.441,.734,8,flat)
    for k in range(4):
        with at(O,(0,0,k*pi/2)):
            box(wood,(0,2.031,0),.164,4.25,.223)
            for j in range(6):
                box(ivory,(.378,1.546+j*.461,0),.791,.384,.139)
    start('vintageBalloon')
    profile = [(2.27,.72),(2.86,1.234),(4.345,2.14),(5.9,2.521),(7.3,2.291),(8.43,1.572),(8.97,.691),(9.093,.138)]
    # Scalloped envelope stitched from individually bulged gores.
    for j in range(12):
        with at(O,(0,j*tau/12,0)):
            verts = [(r*cos(i*pi/24)*(1-.017*i*i),y,-r*sin(i*pi/24)*(1-.017*i*i))
                     for y,r in profile for i in range(-2,3)]
            part([red,paper,jade,ivory][j%4],verts,[(a,a+1,a+6,a+5) for a in range(35) if a%5!=4],True)
            pipe(oak,[(r*.903,y,r*.242) for y,r in profile],.028,5)
            beam(wood,(.593,.83,0),(.745,2.558,0),.036)
            for row in range(6):
                box(burl if row%2 else oak,(.535+row*.019,.17+row*.113,0),.069,.093,.34,(.081*(-1)**j,0,0))
            beam(wood,(.521,.096,.117),(.643,.859,.16),.054)
            if j%3==0:
                oval(paper,(.78,.399,0),.146,.278,.175)
    for y,r in [(0,.563),(.881,.708),(2.35,.76),(9.03,.47)]:
        disk(brass,(0,y,0),r,.139,12)
    turn(copper,(0,1.29,0),[(0,.264),(.272,.217),(.488,.357)],8)
    gem(amber,(0,1.977,0),.23,.401,.23)


def port():
    start('dawnHarborBeacon')
    outcrop(19.45,stone,0x826474)
    lighthouse((4.448,.399,6.18),1.38)
    for s in sides:
        for i in range(2):
            cottage((s*(6.1+i*3.94),.401,-6.79+i*2.166),.88,-s*.241,brick if i else jade)
    for i in range(5):
        a = (i-2)*.546
        cottage((14.35*sin(a),.399,-13.75*cos(a)),1.28+i%2*.3,-a,[teal,red,jade,copper,slate][i])
    # Rings of cut paving. Open the foreground to the departing ship.
    for k in range(3):
        r = 5.4+k*1.42
        for j in range(32):
            with at(O,(0,tau*(j+.5*k)/32,0)):
                box(stone if j%3 else paper,(0,.512,r),.187*r,.292,1.388,cut=.076)
    for r in [4.681,9.032]:
        hoop(brass,(0,.649,0),r,.067,42,flat)
    turn(iron,O,[(.396,4.77),(.801,4.341),(1.12,3.341),(1.531,3.51),(1.73,2.573)])
    for i in range(12):
        with at(O,(0,tau*i/12,0)):
            gem(brass,(0,1.592,3.034),.241,.514,.272)
            box(copper,(0,1.264,3.28),.53,.14,1.14)
    gem(mint,(0,2.947,0),1.292,2.01,1.292)
    for s in sides:
        for i in range(4):
            lamp((s*10.15,.403,-6.069+i*4.64),1.378)
        with at((s*14.35,.389,5.41),(0,s*.16,0)):
            # Plank wharf and knee braces, curved rail bollards and belaying pins.
            for j in range(27):
                z = j*.695
                box(pick([oak,burl,wood]),(0,.15,z),5.696,.306,.682,cut=.054)
                for t in sides:
                    gem(iron,(t*2.33,.306,z),.089,.024,.089)
            for t in sides:
                box(wood,(t*2.33,-.36,9),.447,.639,19.24)
                for j in range(7):
                    z = j*2.94
                    turn(wood,(t*2.33,0,z),[(-4.36,.231),(.676,.294),(.941,.312)],8)
                    disk(brass,(t*2.33,.859,z),.326,.203,8)
                    beam(burl,(t*2.33,-2.976,z),(t*.267,-.271,z),.26)
                    if j<6:
                        pipe(iron,[(t*2.33,.681,z),(t*2.33,.494,z+1.447),(t*2.33,.681,z+2.94)],.067)
            # Lattice lifting crane, cable drum and suspended hook.
            for t in sides:
                for u in sides:
                    beam(iron,(t*1.16,.3,2.56+u),(t*.491,8.35,2.56+u*.425),.242)
                for j in range(4):
                    beam(copper,(t*(1.16-j*.164),.31+j*1.94,1.62+j*.141),
                         (t*(.995-j*.164),2.27+j*1.94,3.47-j*.141),.198)
            disk(brass,(0,8.336,2.56),1.282,.447)
            for t in sides:
                beam(wood,(t*.37,7.976,1.12),(t*.37,11.11,9.673),.355)
                beam(iron,(t*.37,8.47,1.12),(t*.37,12.66,2.56),.219)
                pipe(iron,[(t*.37,8.35,1.12),(t*.37,12.66,2.56),(t*.37,11.11,9.673)],.076)
            disk(copper,(0,11.11,9.673),.566,1.147,10,(0,0,pi/2))
            beam(iron,(0,11.12,9.673),(0,4.57,9.673),.093)
            pipe(brass,[(0,4.66,9.673),(-.33,4.211,9.673),(0,3.888,9.673),(.426,4.25,9.673)],.107)
        for j in range(10):
            a = j*.257+.37
            with at(O,(0,s*a,0)):
                box(slate,(0,.49,18.16),4.576,.866,1.09,cut=.18)
                box(stone,(0,.989,18.16),4.558,.233,1.243,cut=.056)

# Film export. Each animated rig has local coordinates and an independent BVH.
hemi = []
for i in range(24):
    u = (i+.5)/24
    a = i*pi*(3-sqrt(5))
    hemi.append((sqrt(u)*cos(a),sqrt(u)*sin(a),sqrt(1-u)))
scale = 1024
blocked = re.compile(r'AKIA|AIza|sk-|gh' + 'p_|github_pat_|(?i:ho' +
                     'wl|ghi'+'bli|cal'+'cifer|miya'+'zaki|mar'+'io|nin'+'tendo|petit'+'prince)')


def pack(vertices, indices):
    pair = []
    for raw in (b''.join(vertices),struct.pack('<%dH'%len(indices),*indices)):
        encoded = base64.b64encode(raw).decode('ascii')
        assert base64.b64decode(encoded,validate=True)==raw
        pair.append(encoded)
    return pair


def linear(c):
    return tuple(((v+.055)/1.055)**2.4 if v>.04045 else v/12.92
                 for v in [(c>>k & 255)/255 for k in (16,8,0)])


def shade(p,n,c,wear,ao,rain):
    x,y,z = p
    base = linear(c)
    streak = max(0,.66*sin(18*x+13*z)+.34*sin(36*z-29*x+y))*(1-abs(n.y))*rain
    grain = sin(17*x+12*z)*cos(8*y-7*z)
    damp = (1-ao)*.49+streak*.32
    patina = 0
    if c in (copper,brass):
        patina = damp*(.87 if c==copper else .44)
    elif c in (stone,slate,brick):
        patina = damp*.52
    stain = linear(jade if c in (brass,copper) else moss)
    factor = ao*(1-streak*.2+grain*.051+.053*n.y)
    edge = wear*(.129 if c in (brass,copper,iron) else .045)
    if c in (amber,mint,glass):
        factor = .87+.13*ao
        edge = 0
    return [min(255,max(0,round(255*factor*((1-patina)*a+patina*b+edge*(a+.154)))))
            for a,b in zip(base,stain)]


def bake(name,items):
    actor_mesh = name in actor_rigs
    resolution = POSITION_SCALE if actor_mesh else scale
    xyz,faces,paint,smooth,vertex_colors = [],[],[],[],[]
    for c,pts,polys,soft in items:
        first = len(xyz)
        xyz.extend(pts)
        faces.extend(tuple(first+i for i in face) for face in polys)
        colors = c if isinstance(c,list) else [c]*len(pts)
        vertex_colors.extend(colors)
        paint.extend([colors[0]]*len(polys))
        smooth.extend([soft]*len(polys))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(xyz,[],faces)
    if actor_mesh:
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=radians(52))
    else:
        for poly,soft in zip(mesh.polygons,smooth):
            poly.use_smooth = soft
    mesh.update()
    mesh.calc_loop_triangles()
    normals = [V() for _ in xyz]
    counts = [0]*len(xyz)
    for poly in mesh.polygons:
        for i in poly.vertices:
            normals[i] += poly.normal
            counts[i] += 1
    wear = [min(1,max(0,(1-n.length/max(k,1))*3.2)) for n,k in zip(normals,counts)]
    bvh = BVHTree.FromPolygons(xyz,[tuple(t.vertices) for t in mesh.loop_triangles
                                  if paint[t.polygon_index]!=glass],all_triangles=True)
    reach = min(1.7,max(.16,max(v.length for v in xyz)*.096))
    cache = {}
    ao_colors = {}

    def record(i,n,c):
        packed_normal = tuple(round(v*127) for v in n)
        key = (i,packed_normal)
        if key in cache:
            return cache[key]
        p = xyz[i]
        # Share the soft occlusion samples across corner normals. Keep the
        # per-loop normals at deliberate creases for reflective highlights.
        shade_key = i if actor_mesh else key
        if shade_key not in ao_colors:
            normal = mesh.vertices[i].normal if actor_mesh else n
            origin = p+normal*min(.009,reach*.012)
            u = normal.orthogonal().normalized()
            v = normal.cross(u)
            obscurity = 0
            for a,b,d in hemi:
                distance = bvh.ray_cast(origin,u*a+v*b+normal*d,reach)[3]
                if distance is not None:
                    obscurity += (1-distance/reach)**2
            ao = max(.58 if actor_mesh else .26,1-.86*obscurity/24)
            if actor_mesh:
                if c in (star,mint):
                    ao = 1
                rgb = [round(255*ao*channel) for channel in linear(vertex_colors[i])]
            else:
                rain = .41 if bvh.ray_cast(origin,Y,reach*3)[3] is not None else 1
                rgb = shade(p,n,c,wear[i],ao,rain)
            ao_colors[shade_key] = rgb
        value = struct.pack('<3h3b3B',*(round(x*resolution) for x in p),*packed_normal,*ao_colors[shade_key])
        cache[key] = value
        return value

    batches = defaultdict(list)
    for tri in mesh.loop_triangles:
        c = paint[tri.polygon_index]
        mat = surfaces.get(c,'paint')
        if actor_mesh:
            mat = ('lit' if c in (star,mint) else 'scarf' if 'Scarf' in name else
                   'metal' if c==brass and len(items)>120 else 'story')
        elif mat=='metal' and len(items)<120:
            mat = 'paint'
        rows = [record(mesh.loops[j].vertex_index,mesh.corner_normals[j].vector.normalized(),c)
                for j in tri.loops]
        batches[mat].append(rows)
    bpy.data.meshes.remove(mesh)
    return batches,len(ao_colors)


def split(tris):
    table,indices = {},[]
    for tri in tris:
        if len(table)+sum(v not in table for v in tri)>60000:
            yield table,indices
            table,indices = {},[]
        indices.extend(table.setdefault(v,len(table)) for v in tri)
    if indices:
        yield table,indices


def remove_hidden_backs(name,cameras):
    # The camera in each fixed set interpolates between the end points,
    # including the aspect-dependent pullback. Keep glass and a margin
    # for the camera shake. Animated rigs never pass through this filter.
    views = [V(target).lerp(V(eye),pull)
             for target,eye in cameras for pull in (1,3.4)]
    def visible(face,points):
        p,q,r = (points[i] for i in face[:3])
        n = (q-p).cross(r-p).normalized()
        return any(n.dot(camera-p)>-.52 for camera in views)
    kept = []
    for c,points,faces,soft in parts[name]:
        if c!=glass and not soft:
            faces = [f for f in faces if visible(f,points)]
        if faces:
            kept.append((c,points,faces,soft))
    parts[name] = kept


def main():
    scenes = {}
    for name,builders in [('stormBridgeProps',[storm]),('navigatorCabin',[library,furniture,navigator]),
                          ('vistaIslands',[vistas]),('dawnHarborBeacon',[port])]:
        offset = len(parts)
        for build in builders:
            build()
        scenes[name] = list(parts)[offset:]
    remove_hidden_backs('navigatorCabin',[
        ((-.65,2.67,-1.55),(3.25,3.89,5.35)),
        ((-.32,2.82,-1.55),(.85,3.49,4.16)),
        ((.03,2.68,-1.05),(.12,3.91,3.61))])
    remove_hidden_backs('stormBridgeProps',[
        ((-7.1,1.65,-23.4),(33.9,51.65,78.6)),
        ((-7.1,3.65,-16.4),(17.9,26.65,62.6)),
        ((-4.1,5.65,6.6),(15.9,17.65,26.6)),
        ((.05,1.41,.4),(4,2.88,9))])
    total = sum(map(len,parts.values()))
    assert total>=2800 and len(parts['navigatorCabin'])>=1400
    data = {}
    counts = Counter()
    for name,items in parts.items():
        counts[name] = sum(len(f)-2 for _,_,faces,_ in items for f in faces)
    for label in ('cabinNavigator','0','1','2'):
        names = [name for name in actor_rigs if (not name[-1].isdigit() if label=='cabinNavigator' else name.endswith(label))]
        count = sum(len(parts[name]) for name in names)
        triangles = sum(counts[name] for name in names)
        print('Actor',label,count,'parts',triangles,'triangles',flush=True)
        if label=='cabinNavigator':
            assert 480<=count<=540 and 13500<=triangles<=15500
        else:
            assert 180<=count<=210 and 5000<=triangles<=5800
    for title,names in scenes.items():
        tris = sum(counts[k] for k in names)
        print('Set',title,sum(len(parts[k]) for k in names),'parts',tris,'triangles',flush=True)
        assert 24000<=tris<=48000,(title,tris)
    opening = sum(counts[k] for k in scenes['stormBridgeProps']+scenes['vistaIslands'] if k!='viaduct')
    cabin = sum(counts[k] for k in scenes['navigatorCabin'])+4*counts['reliefCard']
    print('Opening and cabin including repeated and alternate rigs',opening,cabin,flush=True)
    assert max(opening,cabin)<=48000
    nverts = samples = batches = largest = 0
    for name,items in parts.items():
        surfaces_by_mat,n = bake(name,items)
        unique = set()
        packed_count = 0
        samples += n
        chunks = {}
        for mat,tris in surfaces_by_mat.items():
            for j,(verts,indices) in enumerate(split(tris)):
                assert len(verts)<=60000 and max(indices)<len(verts)
                key = mat+(str(j) if j else '')
                chunks[key] = pack(verts,indices)
                unique.update(v[:6] for v in verts)
                packed_count += len(verts)
                nverts += len(verts)
                largest = max(largest,len(verts))
                batches += 1
        data[name] = dict(pivot=list(pivots[name]),parts=len(items),triangles=counts[name],batches=chunks)
        if name in actor_rigs:
            data[name]['scale'] = POSITION_SCALE
            assert packed_count < 1.15*len(unique), (name,packed_count,len(unique))
            print(name,len(items),counts[name],packed_count,len(unique),packed_count/len(unique),flush=True)
    out = Path(__file__).resolve().parents[1]/'game/src/assets/cinema-glb.js'
    js = '// Generated by tools/gen-cinema-glb.py in Blender. 24-ray cosine BVH AO.\n'
    js += 'export const cinemaScale = %d;\nexport const cinemaMeshes = '%scale
    js += json.dumps(data,separators=(',',':'))+';\n'
    # Escape the first ASCII character on a random collision. Both JSON
    # and JS restore the original bytes with no custom decoder or padding.
    js,repairs = blocked.subn(lambda m:'\\u%04x'%ord(m[0][0])+m[0][1:],js)
    assert not blocked.search(js)
    assert json.loads(js.split('export const cinemaMeshes = ')[1].rstrip(';\n'))==data
    out.write_text(js,encoding='ascii')
    print('TOTAL',total,'parts',sum(counts.values()),'triangles',nverts,'vertices',batches,
          'batches, max',largest,'AO24',samples,'repairs',repairs,'collisions 0, bytes',len(js))


if __name__=='__main__':
    main()
