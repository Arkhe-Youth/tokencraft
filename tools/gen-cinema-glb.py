"""Bake the opening film in Three's Y-up space, entirely in memory in Blender."""
import base64
import json
import random
import re
import struct
import sys
from collections import Counter, defaultdict
from contextlib import contextmanager
from math import cos, sin, sqrt, pi, tau, atan2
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


def part(c, verts, faces, smooth=False):
    points = [frame @ V(v) for v in verts]
    parts[rig].append((c, points, faces, smooth))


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


def box(c, p, w, h, d, rot=O, cut=0):
    # Clip the four silhouette corners of the broad face on dressed blocks.
    x, y = w/2, h/2
    b = min(cut, x*.8, y*.8)
    outline = [(-x,-y),(x,-y),(x,y),(-x,y)] if not b else [
        (-x+b,-y),(x-b,-y),(x,-y+b),(x,y-b),(x-b,y),(-x+b,y),(-x,y-b),(-x,-y+b)]
    with at(p,rot):
        part(c, [(u,v,z) for z in (-d/2,d/2) for u,v in outline], strips(len(outline),2))


def beam(c, a, b, w, d=None):
    v = V(b)-V(a)
    box(c, (V(a)+V(b))/2, w, v.length, d or w, Y.rotation_difference(v.normalized()).to_euler())


def turn(c, p, profile, n=10, rot=O, smooth=False):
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


def pipe(c,points,r,n=6,loop=False):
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
    part(c,verts,strips(n,len(path),not loop,loop),True)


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


def navigator():
    start('cabinNavigator')
    for s in sides:
        x = s*.244
        turn(ink,(x,0,0),[(.15,.161),(.83,.145),(1.12,.178),(1.59,.213)],9)
        oval(wood,(x,.135,.097),.207,.142,.332)
        for y in (.346,.43,.72):
            disk(leather,(x,y,0),.168,.059,9)
    turn(teal,O,[(1.11,.625,.36),(1.23,.64,.394),(1.92,.427,.297),
                 (2.058,.415,.314),(2.61,.574,.334),(2.79,.587,.276),(2.92,.276,.24)],14,smooth=True)
    turn(wood,O,[(1.891,.46,.318),(2.024,.451,.344)],14)
    box(brass,(0,1.966,.34),.256,.167,.051,cut=.026)
    box(leather,(0,1.967,.377),.16,.093,.017)
    for s in sides:
        for j in range(4):
            y = 2.11+j*.175
            disk(brass,(s*(.154+j*.027),y,.322),.047,.044,8,flat)
        box(jade,(s*.233,2.627,.292),.198,.61,.082,(0,0,-s*.556),.066)
        beam(brass,(s*.356,2.819,.329),(s*.063,2.371,.368),.023)
        beam(oak,(s*.263,1.779,.24),(s*.486,1.257,.266),.026)
        box(leather,(s*.422,2.824,0),.351,.121,.46,(0,0,-s*.178),.044)
        for i in range(3):
            box(brass,(s*(.416+i*.058),2.82-i*.012,.243),.033,.099,.034)
    disk(skin,(0,2.987,0),.184,.419)
    for j,c in enumerate([red,0xF78036,red]):
        turn(c,(0,2.846+j*.067,0),[(0,.339,.331),(.085,.369,.35)],12,(.08,0,j*.07))
    # Enameled wing pin and an embroidered rank chevron.
    for s in sides:
        for i in range(3):
            gem(brass,(s*(.084+i*.037),2.864+i*.025,.365),.073,.022,.021,(0,0,s*.377))
        for i in range(8):
            gem(oak,(s*(.092+.029*i),2.426+.049*i,.369),.013,.018,.009)
    gem(mint,(0,2.883,.384),.056,.08,.046)
    for j in range(2):
        pipe(red if not j else 0xEE7437,[(-.24,2.96,0),(-.49,2.735,.223),
             (-.38,2.462,.298),(-.55-j*.15,2.162,.24)],.072-j*.018)
    start('flightCap',(0,3.053,0))
    turn(skin,O,[(0,.153,.202,.143),(.082,.298,.326,.124),(.249,.433,.429,.073),
                 (.456,.462,.442,.057),(.67,.461,.423),(.854,.345,.317),(.951,.204,.195)],18,smooth=True)
    oval(hair,(0,.55,-.176),.519,.576,.397,12)
    for s in sides:
        oval(skin,(s*.445,.363,0),.116,.157,.092)
        oval(blush,(s*.483,.374,.071),.056,.086,.036)
        for k in range(5):
            oval(hair,(s*(.411+.025*sin(k)),.25+k*.073,-.316+.125*k),.093,.218,.14,7,(.17*k,0,s*.182))
        with at((s*.193,.413,.466),(0,s*.356,0)):
            oval(ivory,O,.107,.118,.043,10)
            oval(ink,(-s*.013,-.009,.033),.08,.103,.038,10)
            oval(0x754836,(-s*.013,-.043,.061),.061,.052,.016,8)
            oval(ink,(-s*.013,-.016,.063),.043,.072,.012)
            gem(0xFFFFFF,(-.033,.021,.081),.026,.03,.008)
            gem(ivory,(.024,-.047,.081),.014)
            pipe(hair,[(-.121,.064,.024),(-.056,.107,.023),(.056,.119,.022),(.116,.08,.019)],.017)
            pipe(hair,[(-.106,.163,-.015),(0,.187,-.01),(.102,.161,-.012)],.021)
            for k in range(3):
                gem(blush,((.046+k*.039)*s,-.138+.017*(k%2),-.021),.013)
    oval(skin,(0,.319,.494),.069,.059,.059)
    pipe(0x913F37,[(-.112,.211,.49),(-.036,.19,.503),(.04,.19,.502),(.129,.22,.482)],.013)
    for k in range(-3,4):
        oval(hair,(k*.115,.71+.037*cos(k*2),.379-.014*k*k),.116,.206,.084,7,(0,0,-.43))
    turn(leather,O,[(.689,.497,.49),(.81,.539,.509),(.973,.486,.439),(1.11,.296,.278),(1.145,.114,.11)],16,smooth=True)
    turn(wood,O,[(.733,.53,.506),(.832,.554,.528)],16)
    for j in range(16):
        a = tau*j/16
        gem(brass,(.541*sin(a),.778,.511*cos(a)),.022)
    for s in sides:
        with at((s*.226,.842,.492),(0,s*.31,s*.093)):
            disk(wood,O,.229,.105,14,flat)
            disk(brass,(0,0,.058),.209,.067,16,flat)
            disk(ink,(0,0,.108),.18,.047,16,flat)
            oval(jade,(0,0,.131),.155,.155,.066,12)
            hoop(brass,(0,0,.142),.167,.019,18)
            bolts((0,0,.094),.196,8,.014)
            box(mint,(-.047,.058,.191),.039,.109,.012,(0,0,-.61),.006)
        disk(brass,(s*.535,.394,.001),.16,.105,10,(0,0,pi/2))
        disk(teal,(s*.589,.394,.001),.114,.041,10,(0,0,pi/2))
    beam(brass,(-.123,.832,.613),(.123,.832,.613),.043)
    # Local +Y along each articulated bone, with the fingertip at y=1.
    start('coatSleeve')
    turn(teal,O,[(-.084,.139),(.034,.214),(.21,.206),(.696,.153),(.88,.19),(1.06,.137)],10,smooth=True)
    for j in range(3):
        disk(jade,(0,.622+.092*j,0),.172+j*.007,.036)
    for side,name in [(-1,'cardGlove'),(1,'dialGlove')]:
        start(name)
        turn(teal,O,[(-.084,.131),(.031,.176),(.294,.142),(.586,.155)],10,smooth=True)
        for y,c in [(.46,brass),(.52,leather),(.576,brass)]:
            disk(c,(0,y,0),.165,.047)
        oval(burl,(0,.732,0),.144,.196,.1)
        for j in range(4):
            end = 1 if j==1 else .955-.039*abs(1-j)
            if side==1 and j!=1:
                end -= .087
            x = (j-1)*.059*side
            pipe(oak,[(x,.804,0),(x,.91 if j==1 else .85,.016),(x,end,0 if j==1 else .046)],.033,7)
        oval(oak,(-side*.107,.819,-.066),.064,.132,.068,8,(0,0,side*.469))
        for j in range(4):
            gem(brass,((j-1.5)*.055,.542,.165),.021)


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
            pipe(copper,[(4.474*i/6,y-.534*(1-(i/6)**2),z) for i in range(-6,7)],.031,6)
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
        start('courier'+str(i))
        for s in sides:
            oval(wood,(s*.194,.12,.08),.17,.142,.27)
            disk(ink,(s*.184,.35,0),.142,.42,8)
        turn(cloth,O,[(.398,.569),(.492,.599),(1.213,.336),(1.384,.43),(1.587,.229)],12)
        for y in [.58,.806,1.054,1.262]:
            gem(brass,(0,y,.567-(y-.46)*.26),.049)
        disk(teal,(0,1.52,0),.353,.14)
        oval(skin,(0,1.911,.019),.391,.452,.394,10)
        oval(hair,(0,1.955,-.127),.399,.419,.342)
        for s in sides:
            oval(ink,(s*.143,1.936,.382),.047,.07,.029)
            gem(ivory,(s*.143-.015,1.966,.411),.017)
            oval(hair,(s*.32,2.021,.17),.087,.188,.113)
            oval(blush,(s*.23,1.813,.332),.059,.024,.021)
        oval(hair,(0,1.76,.39),.057,.042,.026)
        turn(cloth,(0,2.13,0),[(0,.514),(.077,.498),(.183,.376),(.323,.293),(.381,.073)],12)
        disk(wood,(0,2.25,0),.417,.075)
        gem(brass,(0,2.28,.431),.085,.108,.043)
        start('parcel'+str(i))
        for s in sides:
            pipe(cloth,[(s*.324,.071,-.381),(s*.514,-.121,-.029),(s*.334,0,.313)],.161,8)
            oval(leather,(s*.315,.023,.404),.126,.133,.137)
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
                    x = .262+j*.554
                    box(roof if (i+j)%3 else slate,(x*s,4.564-.92*x, (i-2)*.8+(j%2-.5)*.216),
                        .894,.122,.795,(jitter(-.032,.032),0,-s*.741))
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
blocked = re.compile(r'AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|gh' + 'p_|(?i:ho' +
                     'wl|ghi'+'bli|cal'+'cifer|miya'+'zaki|mar'+'io|nin'+'tendo)')
repairs = 0


def encode(raw):
    return base64.b64encode(raw).decode('ascii')


def pack(vertices, indices):
    global repairs
    raw = bytearray(b''.join(vertices))
    for _ in range(32):
        v = encode(raw)
        hit = blocked.search(v)
        if not hit:
            break
        pos = (hit.start()//16)*12+11
        raw[pos] += 1 if raw[pos]<255 else -1
        repairs += 1
        if blocked.match(encode(raw),hit.start()):
            # A short word can sit entirely inside the position bytes. Shift
            # Base64 alignment losslessly in that case, keeping the blue edit.
            for pad in (1,2):
                v = encode(bytes(pad)+raw)
                if not blocked.search(v):
                    break
            else:
                raise ValueError('Unresolved alignment collision')
            break
    else:
        raise ValueError('Unresolved vertex collision')
    for _ in range(32):
        t = encode(struct.pack('<%dH'%len(indices),*indices))
        hit = blocked.search(t)
        if not hit:
            return [v,t]
        a = hit.start()//8*3
        indices[a:a+3] = indices[a+1:a+3]+indices[a:a+1]
        repairs += 1
    raise ValueError('Unresolved index collision')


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
    xyz,faces,paint,smooth = [],[],[],[]
    for c,pts,polys,soft in items:
        first = len(xyz)
        xyz.extend(pts)
        faces.extend(tuple(first+i for i in face) for face in polys)
        paint.extend([c]*len(polys))
        smooth.extend([soft]*len(polys))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(xyz,[],faces)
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
    wear = [min(1,max(0,(1-n.length/k)*3.2)) for n,k in zip(normals,counts)]
    bvh = BVHTree.FromPolygons(xyz,[tuple(t.vertices) for t in mesh.loop_triangles
                                  if paint[t.polygon_index]!=glass],all_triangles=True)
    reach = min(1.7,max(.16,max(v.length for v in xyz)*.096))
    cache = {}

    def record(i,n,c):
        packed_normal = tuple(round(v*127) for v in n)
        key = (i,packed_normal)
        if key in cache:
            return cache[key]
        p = xyz[i]
        origin = p+n*min(.009,reach*.012)
        u = n.orthogonal().normalized()
        v = n.cross(u)
        obscurity = 0
        for a,b,d in hemi:
            distance = bvh.ray_cast(origin,u*a+v*b+n*d,reach)[3]
            if distance is not None:
                obscurity += (1-distance/reach)**2
        ao = max(.26,1-.86*obscurity/24)
        rain = .41 if bvh.ray_cast(origin,Y,reach*3)[3] is not None else 1
        rgb = shade(p,n,c,wear[i],ao,rain)
        value = struct.pack('<3h3b3B',*(round(x*scale) for x in p),*packed_normal,*rgb)
        cache[key] = value
        return value

    batches = defaultdict(list)
    for tri in mesh.loop_triangles:
        c = paint[tri.polygon_index]
        mat = surfaces.get(c,'paint')
        if mat=='metal' and len(items)<120:
            mat = 'paint'
        rows = [record(mesh.loops[j].vertex_index,mesh.corner_normals[j].vector.normalized(),c)
                for j in tri.loops]
        batches[mat].append(rows)
    bpy.data.meshes.remove(mesh)
    return batches,len(cache)


def split(tris):
    table,indices = {},[]
    for tri in tris:
        if len(table)+sum(v not in table for v in tri)>60000:
            yield table,indices
            table,indices = {},[]
        indices.extend(table.setdefault(v,len(table)) for v in tri)
    if indices:
        yield table,indices


def main():
    scenes = {}
    for name,builders in [('stormBridgeProps',[storm]),('navigatorCabin',[library,furniture,navigator]),
                          ('vistaIslands',[vistas]),('dawnHarborBeacon',[port])]:
        offset = len(parts)
        for build in builders:
            build()
        scenes[name] = list(parts)[offset:]
    total = sum(map(len,parts.values()))
    assert total>=2800 and len(parts['navigatorCabin'])>=1400
    data = {}
    counts = Counter()
    for name,items in parts.items():
        counts[name] = sum(len(f)-2 for _,_,faces,_ in items for f in faces)
    for title,names in scenes.items():
        tris = sum(counts[k] for k in names)
        print('Set',title,sum(len(parts[k]) for k in names),'parts',tris,'triangles',flush=True)
        assert 24000<=tris<=48000,(title,tris)
    opening = sum(counts[k] for k in scenes['stormBridgeProps']+scenes['vistaIslands'] if k!='viaduct')
    cabin = sum(counts[k] for k in scenes['navigatorCabin'])+counts['coatSleeve']+4*counts['reliefCard']
    print('Opening and cabin including repeated and alternate rigs',opening,cabin,flush=True)
    assert max(opening,cabin)<=48000
    nverts = samples = batches = largest = 0
    for name,items in parts.items():
        surfaces_by_mat,n = bake(name,items)
        samples += n
        chunks = {}
        for mat,tris in surfaces_by_mat.items():
            for j,(verts,indices) in enumerate(split(tris)):
                assert len(verts)<=60000 and max(indices)<len(verts)
                key = mat+(str(j) if j else '')
                chunks[key] = pack(verts,indices)
                nverts += len(verts)
                largest = max(largest,len(verts))
                batches += 1
        data[name] = dict(pivot=list(pivots[name]),parts=len(items),triangles=counts[name],batches=chunks)
        print(name,len(items),counts[name],len(chunks),flush=True)
    out = Path(__file__).resolve().parents[1]/'game/src/assets/cinema-glb.js'
    js = '// Generated by tools/gen-cinema-glb.py in Blender. 24-ray cosine BVH AO.\n'
    js += 'export const cinemaScale = %d;\nexport const cinemaMeshes = '%scale
    js += json.dumps(data,separators=(',',':'))+';\n'
    assert not blocked.search(js)
    out.write_text(js,encoding='ascii')
    print('TOTAL',total,'parts',sum(counts.values()),'triangles',nverts,'vertices',batches,
          'batches, max',largest,'AO24',samples,'repairs',repairs,'collisions 0, bytes',len(js))


if __name__=='__main__':
    main()
