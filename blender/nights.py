"""What changes from night to night: furniture, traps and holes in the walls. museum.py loads this and lends it its lists and materials."""
import math
import numpy as np
from mathutils import Matrix, Vector
from kit import *
import sdf
V3 = lambda *a: np.array(a, 'f8'); TAU = 2*math.pi
def lend(g): globals().update({k: v for k, v in g.items() if not k.startswith('__')})
def to(n): return Vector((0, 0, 1)).rotation_difference(Vector(n)).to_matrix()   # turns "up" towards n

# ---------------------------------------------------------------- shared furniture
def flat(m, u, up, w, h, key, mat=None, n=None):   # a printed picture, no frame
    u, up = np.array(u, 'f8'), np.array(up, 'f8'); a, b, U = u*w/2, up*h/2, ART[key]; m = np.array(m, 'f8'); D.append(poly([m-a-b, m+a-b, m+a+b, m-a+b], np.cross(u, up) if n is None else n, PR if mat is None else mat, 1., [(U[0], U[1]), (U[2], U[1]), (U[2], U[3]), (U[0], U[3])]))
def bolts(pts, n, r=.014, mat=None): D.extend(lathe([(0, r*.55), (r*.6, r*.42), (r, 0)][::-1], p, ST if mat is None else mat, 10, to(n)) for p in pts)
def post(x, y, h):
    D.append(lathe([(.155, 0), (.155, .012), (.14, .022), (.09, .032), (.035, .05), (.02, .07), (.0175, .1), (.0175, h-.1), (.026, h-.095), (.028, h-.05), (.02, h-.04), (.018, h-.03), (.032, h-.012), (.036, h+.012), (.028, h+.038), (0, h+.052)], (x, y, 0), BR, 28))
def rope(a, b, h=.92, sag=.30):
    for x, y in (a, b): post(x, y, h)
    a, b = V3(*a, h-.075), V3(*b, h-.075); t = np.linspace(0, 1, 34); q = a+(b-a)*t[:, None]; q[:, 2] -= sag*(1-(2*t-1)**2); D.append(tube(q, .019, VE, 10))
    for e, k in ((a, 1), (b, -1)): m = (b-a)/np.linalg.norm(b-a)*k; D.append(tube([e+m*.02, e+m*.05-V3(0, 0, .02), e+m*.08-V3(0, 0, .05)], .024, BR, 12))
def stand(s):   # the notice on a stand
    t = math.radians(14); m = V3(s['x'], s['y'], .98); n = V3(-math.cos(t), 0, math.sin(t)); up = V3(math.sin(t), 0, math.cos(t)); D.append(lathe([(.15, 0), (.15, .012), (.13, .022), (.05, .034), (.017, .05), (.0125, .08), (.0125, .82)], (s['x']+.07, s['y'], 0), BR, 28)); w, h = s.get('w', .44), s.get('h', .58); card(m, (0, -1, 0), n, w, h, s['key'], up, .012)
    D.append(orient(poly([m+V3(0, a*(w/2+.007), 0)+up*b*(h/2+.007)-n*.002 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], -n, BR), -n))
def desk(q, mat=None):   # panelled front towards +y (face 1) or -y
    x, y, w, d, h, f = q['x'], q['y'], q['w'], q['d'], q['h'], q['face']; D.extend([box((x, y, h-.022), (w, d, .044), WD, .008, swap=False), box((x, y, h-.052), (w-.05, d-.05, .016), BR, .003), box((x, y+f*(d/2-.05), h/2-.01), (w-.10, .04, h-.10), WD, .005)])
    for s in (-1, 1): D.append(box((x+s*(w/2-.09), y-f*.03, h/2-.02), (.10, d-.14, h-.08), WD, .006, swap=True)); D.append(box((x+s*(w/2-.09), y-f*.03, .025), (.12, d-.12, .05), WD, .005))
    k = max(2, round(w/.62)); u = V3(-f, 0, 0)
    for i in range(k): D.append(frame((x+(i-(k-1)/2)*(w-.34)/k, y+f*(d/2-.03), h/2-.01), u, (0, 0, 1), (0, f, 0), (w-.34)/k-.06, h-.27, [(0, 0), (.004, .010), (.014, .014), (.024, .008), (.028, .001)], WD))
def chair(x, y, a, mat=None):
    R = Matrix.Rotation(a, 3, 'Z'); M = lambda *p: V3(x, y, 0)+np.array(R@Vector(p)); m = LE if mat is None else mat
    for i in range(5): t = i/5*TAU+.3; e = M(math.cos(t)*.27, math.sin(t)*.27, .055); D.append(tube([M(0, 0, .10), e], (.020, .014), IR, 8)); D.append(lathe([(0, -.022), (.022, -.022), (.026, 0), (.022, .022), (0, .022)], e-V3(0, 0, .028), BK, 12, R@Matrix.Rotation(math.pi/2, 3, 'X')))
    D.append(lathe([(.03, .08), (.03, .20), (.016, .21), (.016, .42)], M(0, 0, 0), ST, 14)); D.append(box(M(0, 0, .455), (.46, .46, .075), m, .030, 3, R)); D.append(tube([M(0, -.18, .43), M(0, -.27, .46), M(0, -.275, .70)], .016, ST, 10)); D.append(box(M(0, -.255, .80), (.42, .060, .44), m, .026, 3, R@Matrix.Rotation(.10, 3, 'X')))

# ---------------------------------------------------------------- night 2: the Director's lunch
def vault_wall():   # a slab of steel in the east wall with a round way through, and the strongroom behind it
    v = L['vault']; y0, zc, r, s, hf, top = v['y'], v['z'], v['r'], v['sill'], v['half'], v['top']; xf, x0, x1 = X3-.04, v['x0'], v['x1']; t0 = math.asin((s-zc)/r); T = np.linspace(math.pi/2, math.pi-t0, 33)
    for x, n, w, t in ((xf, (-1, 0, 0), hf, top), (x0, (1, 0, 0), v['w']/2, v['h'])):
        for q in (-1, 1):
            arc = [(y0-q*r*math.cos(a), zc+r*math.sin(a)) for a in T]; b = 0 if x == xf else s
            A.append(poly([(x, y, z) for y, z in [(y0, b), (y0+q*w, b), (y0+q*w, t), (y0, t)]+arc+([(y0, s)] if b < s else [])], n, ST, .8))
    ring = [(y0+r*math.cos(a), zc+r*math.sin(a)) for a in np.linspace(t0, math.pi-t0, 65)]; S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(ring), axis=0), axis=1))]; P = [(x, *p) for p in ring for x in (xf, x0)]; f = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(64)]; uv = [np.array([(S[i], 0), (S[i], x0-xf), (S[i+1], x0-xf), (S[i+1], 0)]) for i in range(64)]
    q = Part(P, f, ST, uv, uv, density=1.); A.append(orient(q, np.array([(0, y0-(ring[i][0]+ring[i+1][0])/2, zc-(ring[i][1]+ring[i+1][1])/2) for i in range(64)]))); c = r*math.cos(t0)
    A.append(poly([(xf, y0-c, s), (x0, y0-c, s), (x0, y0+c, s), (xf, y0+c, s)], (0, 0, 1), ST, 1.)); D.append(box((X3-.24, y0, s/4), (.42, 2*c+.34, s/2), ST, .008)); flat((X3-.4515, y0, s/4), (0, -1, 0), (0, 0, 1), 2*c+.30, s/2-.02, 'hazard'); flat((xf-.0015, y0, s*.75), (0, -1, 0), (0, 0, 1), 2*c-.02, s/2-.02, 'hazard')
    # edges of the slab, a heavy ring round the hole, bolts
    for q in (-1, 1): A.append(poly([(xf, y0+q*hf, 0), (X3, y0+q*hf, 0), (X3, y0+q*hf, top), (xf, y0+q*hf, top)], (0, q, 0), ST, .5))
    A.append(poly([(xf, y0-hf, top), (X3, y0-hf, top), (X3, y0+hf, top), (xf, y0+hf, top)], (0, 0, 1), ST, .5)); t1 = math.asin((s-zc)/(r+.10))
    O = [(0, math.cos(a), math.sin(a)) for a in np.linspace(t1, math.pi-t1, 49)]; D.append(ribbon([(xf, y0+r*o[1], zc+r*o[2]) for o in O], O, (-1, 0, 0), [(0, -.05), (0, .012), (.012, .030), (.05, .040), (.088, .030), (.10, 0)], ST, 1., 50))
    bolts([(xf, y0+(r+.21)*math.cos(a), zc+(r+.21)*math.sin(a)) for a in np.linspace(-.62, math.pi+.62, 21)], (-1, 0, 0), .026); bolts([(xf, y0+a*(hf-.09), z) for a in (-1, 1) for z in np.linspace(.12, top-.10, 9)], (-1, 0, 0), .016)
    # the strongroom
    w, h = v['w']/2, v['h']; A.append(poly([(x0, -w, s), (x1, -w, s), (x1, w, s), (x0, w, s)], (0, 0, 1), FL, 1.2)); A.append(poly([(x0, -w, h), (x1, -w, h), (x1, w, h), (x0, w, h)], (0, 0, -1), ST, .6))
    for a, b, n in (((x0, w), (x1, w), (0, -1, 0)), ((x1, w), (x1, -w), (-1, 0, 0)), ((x1, -w), (x0, -w), (0, 1, 0))):
        a, b, n = V3(*a, 0), V3(*b, 0), V3(*n); ln = np.linalg.norm(b-a); u = (b-a)/ln; A.append(poly([a+(0, 0, s), b+(0, 0, s), b+(0, 0, h), a+(0, 0, h)], n, ST, .8)); nx = round((ln-.16)/.40); q = (ln-.16)/nx
        for j, (z, hh) in enumerate(((.52, .46), (.93, .32), (1.25, .28), (1.53, .24), (1.77, .20), (1.99, .20))):
            for i in range(nx):
                c = a+u*(.08+q*(i+.5))+V3(0, 0, z); D.append(frame(c, u, (0, 0, 1), n, q-.012, hh-.012, [(0, 0), (.004, .010), (.018, .012), (.026, .006)], BR if j == 2 else ST, .55)); m = c+u*(q*.30)+n*.004; D.append(lathe([(0, .010), (.013, .009), (.017, 0)][::-1], m, BR if j != 2 else ST, 10, to(n), .5))
    for z in (h-.03, s+.02): D.append(frame(((x0+x1)/2, 0, z), (1, 0, 0), (0, 1, 0), (0, 0, -1 if z > 1 else 1), x1-x0, 2*w, [(0, .0), (0, .03), (.03, .03), (.05, 0)], BR, .5))
    # gold nobody has bothered to file
    rs = np.random.default_rng(4); gx, gy = x1-.34, -w+.40
    for lv, (nx, ny) in enumerate(((3, 4), (2, 4), (2, 2), (1, 1))):
        for i in range(nx):
            for j in range(ny): R = Matrix.Rotation(rs.normal()*.05+(math.pi/2 if lv % 2 else 0), 3, 'Z'); D.append(box((gx+(i-(nx-1)/2)*(.105 if lv % 2 == 0 else .115)*1.7, gy+(j-(ny-1)/2)*.115*1.05, s+.027+lv*.054), (.17, .085, .052), GO, .007, 2, R, taper=.80))
    card(V3(x1-.62, -w+.80, s+.05), (0, 1, 0), (-1, 0, 0), .16, .08, 'misc', t=.006)

def cooler(q):
    x, y, d, w, h, t = (q[k] for k in ('x', 'y', 'd', 'w', 'h', 'tap')); f = x+d/2; D.extend([box((x, y, .03+(h-.06)/2), (d, w, h-.06), PT, .018, 3), box((x, y, .02), (d-.05, w-.05, .04), IR, .004), box((x, y, h-.018), (d-.02, w-.02, .036), PT, .012, 3)])
    r = q['bottle']['r']; D.append(lathe([(r+.022, 0), (r+.026, .020), (r+.018, .046), (r+.004, .050), (r-.012, .030), (.045, .004), (.030, .004), (.030, -.06), (0, -.06)], (x, y, h-.004), PT, 40))
    D.append(frame((f, y, t-.09), (0, 1, 0), (0, 0, 1), (1, 0, 0), w-.05, .36, [(0, 0), (.004, .006), (.016, .006), (.022, -.004), (.026, .0008)], IR, 1.)); D.append(poly([(f+.0006, y+a*(w/2-.05), t-.09+b*.155) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (1, 0, 0), BK))
    for s, m in ((-1, RD), (1, BR)):
        c = V3(f, y+s*.062, t); D.append(tube([c, c+(.045, 0, 0), c+(.056, 0, -.012), c+(.056, 0, -.040)], (.013, .013, .012, .010), ST, 12)); D.append(box(c+(.052, 0, .022), (.052, .026, .014), m, .005))
    D.append(box((f+.035, y, t-.245), (.09, w-.09, .018), IR, .006)); D.append(box((f+.036, y, t-.234), (.076, w-.11, .003), ST)); D.append(lathe([(.036, 0), (.036, .34), (.039, .34), (.039, 0)], (x+.06, y-w/2-.040, h-.44), ST, 18)); D.append(lathe([(.029, -.002), (.034, .022)], (x+.06, y-w/2-.040, h-.462), PT, 18))
def watertight():   # every way he came in last time
    y, z, w, h = .95, 2.27, 1.25, .74; D.append(box((X0+.012, y, z), (.024, w, h), ST, .005)); flat((X0+.0255, y, z), (0, 1, 0), (0, 0, 1), .94, .94*130/760, 'watertight', n=(1, 0, 0)); bolts([(X0+.024, y+a*(w/2-.055), z+b*(h/2-.055)) for a in (-1, -.5, 0, .5, 1) for b in (-1, 1)]+[(X0+.024, y+a*(w/2-.055), z) for a in (-1, 1)], (1, 0, 0), .018)
    c = V3(-7.4, -2.45, 0); D.append(lathe([(.32, 0), (.318, .010), (0, .010)], c, ST, 48)); bolts([c+(.27*math.cos(a), .27*math.sin(a), .010) for a in np.arange(8)/8*TAU], (0, 0, 1), .018)
    for a, z in ((.34, .085), (-.28, .080)): D.append(box((-8.25, Y-.075, z), (.36, .018, .065), WD, .003, 1, Matrix.Rotation(a, 3, 'Y')))
def shredded(p):   # the picture has slipped halfway out of its frame, in strips
    x, z, w, h = p['x'], p['z'], p['w'], p['h']; o = V3(x, Y, z); n = V3(0, -1, 0); u = V3(1, 0, 0); U = ART['shred']; D.append(frame(o, u, (0, 0, 1), n, w+.3, h+.3, [(0, 0), (0, .05), (.012, .065), (.03, .07), (.045, .06), (.06, .075), (.085, .09), (.11, .077), (.125, .055), (.14, .05), (.15, .02)], GO, 1.2))
    D.append(poly([o+n*.006+u*a*w/2+V3(0, 0, b*h/2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n, PL)); drop = .60; k = 17; rs = np.random.default_rng(3); V = lambda t: U[1]+(U[3]-U[1])*t
    D.append(poly([o+n*.022+u*a*w/2+V3(0, 0, b) for a, b in ((-1, -h/2), (1, -h/2), (1, h/2-drop), (-1, h/2-drop))], n, PR, 1., [(U[0], V(drop/h)), (U[2], V(drop/h)), (U[2], V(1)), (U[0], V(1))]))
    for i in range(k):
        a, b = -w/2+w*i/k+.002, -w/2+w*(i+1)/k-.002; m = 9; T = np.linspace(0, 1, m); sw = rs.normal()*.012; cu = .018+abs(rs.normal())*.035; ln = drop*(1-abs(rs.normal())*.012); pts = []; uv = []
        for t in T: zz = -h/2-.15+.02-ln*t; dx = sw*t*t+.004*math.sin(t*5+i); dy = .100+cu*t*t+.006*math.sin(t*7+i*2.1); pts += [o+u*(a+dx)+n*dy+V3(0, 0, zz), o+u*(b+dx)+n*(dy+.006*math.sin(i*1.7))+V3(0, 0, zz)]
        f = [(2*j, 2*j+1, 2*j+3, 2*j+2) for j in range(m-1)]; q = lambda j, s: (U[0]+(U[2]-U[0])*((b if s else a)+w/2)/w, V(drop/h*(1-T[j]))); uv = [np.array([q(j, 0), q(j, 1), q(j+1, 1), q(j+1, 0)]) for j in range(m-1)]; l2 = [np.array([(0, T[j]*ln), (b-a, T[j]*ln), (b-a, T[j+1]*ln), (0, T[j+1]*ln)]) for j in range(m-1)]
        s = Part(pts, f, PR, uv, l2, density=1.); D.append(orient(s, n)); back = Part([p_+n*-.0015 for p_ in pts], f, PL, l2, l2, density=.4); D.append(orient(back, -n))
def hand(q):   # a seat for a cat, or the left hand of a giant
    x, y, s, h = q['x'], q['y'], q['s'], q['h']; D.extend([box((x, y, .06), (s+.12, s+.12, .12), SN, .012), box((x, y, .12+(h-.17)/2), (s, s, h-.17), SN, .01), box((x, y, h-.03), (s+.06, s+.06, .06), SN, .014), box((x, y, .135), (s+.02, s+.02, .022), BR, .005)]); card(V3(x-s/2, y, h*.62), (0, -1, 0), (-1, 0, 0), .20, .13, 'label_hand')
    b = sdf.Body(); b.limb([(-.02, 0, 0), (-.015, 0, .10), (-.03, 0, .18)], (.150, .128, .135), k=.05, smooth=4).ball((-.02, .005, .235), (.235, .205, .085), k=.10); b.ball((-.17, .06, .245), (.105, .115, .062), k=.06).ball((-.14, -.10, .245), (.10, .085, .055), k=.06)
    F = [((.10, .150), (.205, .185), (.255, .215), (.262, .205), (.046, .043, .038, .031), (.27, .345, .47, .585)), ((.13, .055), (.250, .062), (.300, .072), (.302, .076), (.048, .045, .039, .031), (.27, .355, .50, .645)), ((.13, -.040), (.248, -.050), (.292, -.062), (.292, -.070), (.046, .043, .038, .030), (.27, .350, .485, .610)), ((.09, -.125), (.200, -.160), (.236, -.188), (.236, -.200), (.041, .037, .032, .026), (.265, .335, .440, .530))]
    for a, c, d, e, r, z in F: b.limb([(*a, z[0]), (*c, z[1]), (*d, z[2]), (*e, z[3])], r, k=.030, smooth=5); b.ball((d[0]*.995, d[1], z[2]), (r[2]*1.07,)*3, k=.02); b.ball((c[0], c[1], z[1]), (r[1]*1.08,)*3, k=.025)
    b.limb([(-.13, .10, .245), (-.075, .235, .285), (-.010, .305, .370), (.030, .318, .455)], (.062, .052, .045, .034), k=.05, smooth=5); b.ball((-.010, .305, .370), (.048,)*3, k=.02)
    b.carve((-.045, 0, .385), (.205, .165, .100), k=.07)   # the hollow of the palm
    for (p, d) in (((.268, .206, .583), (-1, -.1, .15)), ((.308, .076, .643), (-1, 0, .15)), ((.297, -.070, .608), (-1, 0, .15)), ((.240, -.200, .528), (-1, .1, .15))): pass
    b.eval(.0060); V, F_ = b.mesh(.0); D.append(('hand', V*1.04+V3(x-.02, y, h-.004), F_, MA))
def cabinets(q):
    x0, y, n, w, d, h, ft = (q[k] for k in ('x0', 'y', 'n', 'w', 'd', 'h', 'foot')); rs = np.random.default_rng(8); fr = y-d/2
    for i in range(n):
        x = x0+(i+.5)*w; D.append(box((x, y, ft+(h-ft)/2), (w-.006, d, h-ft), PT, .006)); [D.append(box((x+a*(w/2-.035), y+b*(d/2-.04), ft/2), (.034, .034, ft), IR, .003)) for a in (-1, 1) for b in (-1, 1)]
        for j in range(4):
            z = ft+.022+(j+.5)*(h-ft-.036)/4; o = .05+rs.random()*.05 if (i, j) in ((2, 3), (5, 1)) else 0; D.append(box((x, fr-.006-o/2, z), (w-.040, .016+o, (h-ft-.036)/4-.014), PT, .004)); g = fr-.0145-o
            D.append(tube([(x-.055, g, z-.03), (x-.050, g-.020, z-.034), (x+.050, g-.020, z-.034), (x+.055, g, z-.03)], .0062, BR, 8)); D.append(frame((x, g, z+.045), (-1, 0, 0), (0, 0, 1), (0, -1, 0), .10, .045, [(0, 0), (.001, .004), (.006, .004), (.007, .0008)], BR, .6)); D.append(poly([(x+a*.043, g-.0010, z+.045+b*.0155) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (0, -1, 0), PL, .6))
def monitors(q):
    x, y, z, w, h, nx, ny = (q[k] for k in ('x', 'y', 'z', 'w', 'h', 'nx', 'ny')); D.append(box((x, y-.045, z), (nx*(w+.075)+.02, .03, .05), IR, .004)); D.append(box((x, y-.045, z), (.08, .03, ny*(h+.075)+.02), IR, .004))
    for i in range(nx*ny): c = V3(x+(i % nx-(nx-1)/2)*(w+.075), y, z+((ny-1)/2-i//nx)*(h+.075)); D.append(box(c, (w+.045, .075, h+.045), IR, .012, 3)); flat(c+(0, .0386, 0), (-1, 0, 0), (0, 0, 1), w, h, 'screen%d' % i, EX, (0, 1, 0))
def console(q):   # what it wants is a hand
    x, y, s, d, h = (q[k] for k in ('x', 'y', 's', 'd', 'h')); D.extend([box((x, y, .02), (s*.80, d*.80, .04), IR, .006), box((x, y, .04+(h-.11)/2), (s*.64, d*.64, h-.11), ST, .014, 3, taper=1.08), box((x, y, h-.045), (s-.02, d-.02, .03), BR, .006), box((x, y, h-.018), (s, d, .036), IR, .012, 3)])
    for a in (-1, 1): D.append(box((x+a*(s*.32+.008), y, .34), (.006, .30, .012), BR, .002)); D.append(box((x, y+a*(d*.32+.008), .34), (.34, .006, .012), BR, .002))
    card(V3(x-s*.32-.012, y, .47), (0, -1, 0), (-1, 0, 0), .34, .34*110/500, 'scan'); k = q['screen']; c = V3(x+k['x'], y, k['z']); D.append(tube([(x+s/2-.05, y, h-.01), (x+s/2-.045, y, h+.10), c-(-.03, 0, .06)], .016, ST, 12)); t = .20; R = Matrix.Rotation(-t, 3, 'Y'); D.append(box(c, (.034, k['w']+.04, k['h']+.04), IR, .010, 3, R))
def wet(x, y, a):   # folding floor sign
    R = np.array(Matrix.Rotation(a, 3, 'Z')); W, H_, sp = .30, .60, .13
    for s in (-1, 1):
        top, bot = V3(s*.008, 0, H_), V3(s*sp, 0, .004); up = (top-bot)/np.linalg.norm(top-bot); u = V3(0, s, 0); n = np.cross(u, up); c = V3(x, y, 0)+R@((top+bot)/2); flat(c, R@u, R@up, W, H_, 'wet', n=R@n); D.append(orient(poly([c-R@n*.006+R@(u*i*W/2)+R@(up*j*H_/2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], -(R@n), PL, .5), -(R@n)))
    D.append(box((x, y, H_-.004), (.026, W-.02, .014), GO, .004, 2, Matrix.Rotation(a, 3, 'Z')))
def mug(x, y, z, a=0., m=None): m = PT if m is None else m; D.append(lathe([(0, .004), (.034, .004), (.034, .088), (.038, .092), (.040, .088), (.040, .004), (.036, 0), (0, 0)][::-1], (x, y, z), m, 24)); D.append(lathe([(0, .072), (.034, .072)], (x, y, z), LE, 24)); t = np.linspace(-1.35, 1.35, 9); R = Matrix.Rotation(a, 3, 'Z'); D.append(tube([V3(x, y, z+.046)+np.array(R@Vector((.036+.026*math.cos(b), 0, .026*math.sin(b)))) for b in t], .0055, m, 8))
def torus(c, R0, r, m, n=28, k=12, sq=1.): D.append(lathe([(R0+r*math.cos(a), r*sq*math.sin(a)) for a in np.linspace(0, TAU, k+1)], c, m, n, smooth=80))

def night2():
    v = L['vault']; watertight(); cooler(L['cooler']); hand(next(p for p in L['plinths'] if p['id'] == 'hand')); console(next(p for p in L['plinths'] if p['id'] == 'console')); cabinets(L['cabinets']); monitors(L['screens']); stand(L['sign']); wet(-7.62, .58, .35)
    for q in L['desks']: desk(q)
    for a, b in L['ropes']: rope(a, b)
    p = L['frame']; o = V3(p['x'], Y, p['z']); D.append(frame(o, (1, 0, 0), (0, 0, 1), (0, -1, 0), p['w']+.26, p['h']+.26, [(0, 0), (0, .035), (.012, .055), (.03, .062), (.045, .050), (.06, .066), (.085, .080), (.105, .066), (.118, .046), (.124, .042), (.13, 0)], GO, 1.4)); card(o+V3(p['w']/2+.36, 0, -.33), (1, 0, 0), (0, -1, 0), .26, .26*152/278, 'label_frame')
    # reception: nobody there, and a bell
    q = L['desks'][0]; x, y, h = q['x'], q['y'], q['h']; f = y+q['d']/2; D.append(box((x, f-.10, h+.12), (q['w'], .26, .036), MA, .010)); D.append(box((x, f-.05, h+.05), (q['w']-.08, .05, .11), WD, .005)); flat((x, f+.0245, h+.050), (-1, 0, 0), (0, 0, 1), .36, .36*80/280, 'reception', n=(0, 1, 0)); flat((x+.68, f+.004, .40), (-1, 0, 0), (0, 0, 1), .30, .43, 'wanted', n=(0, 1, 0))
    chair(x+.25, y-.62, -.5); D.append(box((x-.45, y-.10, h+.20), (.44, .045, .30), IR, .012, 3)); D.append(box((x-.45, y-.09, h+.03), (.06, .05, .07), IR, .004)); D.append(box((x-.45, y-.09, h+.006), (.22, .16, .012), IR, .004)); D.append(box((x-.40, y-.27, h+.010), (.40, .13, .018), IR, .005)); card(V3(x-.30, f-.10, h+.138+.045), (-1, 0, 0), (0, .97, .24), .18, .18*114/230, 'back', (0, -.24, .97))
    # the guards' desk: coffee, doughnuts, a hat, no guards
    q = L['desks'][1]; x, y, h = q['x'], q['y'], q['h']; chair(x-.35, y+.86, 2.6); chair(x+.62, y+.80, 3.6); mug(x-.80, y+.12, h, 2.2); mug(x+.30, y-.05, h, .6, RD); D.append(box((x, y+.02, h+.010), (.44, .15, .020), IR, .005)); D.append(box((x+.42, y+.05, h+.012), (.064, .10, .024), IR, .010, 3))
    for i, (a, b, c) in enumerate(((.78, .10, 0), (.90, .00, 0), (.84, .06, .036))): torus((x+a, y+b, h+.022+c), .034, .020, LE, 24, 10, .85); torus((x+a, y+b, h+.029+c), .034, .0195, VE if i != 1 else PT, 24, 10, .70)
    D.append(lathe([(.135, 0), (.140, .010), (.110, .020), (.098, .022), (.096, .060), (.120, .095), (.128, .112), (.100, .128), (0, .135)], (x-.42, y+.02, h+.001), IR, 32)); D.append(lathe([(.0985, .024), (.0985, .048)], (x-.42, y+.02, h), GO, 32)); card(V3(3.42, -Y, 1.62), (-1, 0, 0), (0, 1, 0), .40, .40*410/311, 'memo')
    # round the vault
    card(V3(X3-.04, 0, 2.52), (0, -1, 0), (-1, 0, 0), 1.30, 1.30*110/500, 'director', t=.012); flat((X3-.0415, -1.33, 1.42), (0, -1, 0), (0, 0, 1), .15, .15*116/108, 'nocat'); q = next(p for p in L['plinths'] if p['id'] == 'lunch'); x, y, s, h = q['x'], q['y'], q['s'], q['h']; z = v['sill']
    D.extend([box((x, y, z+.03), (s+.06, s+.06, .06), GO, .010), box((x, y, z+.06+(h-z-.11)/2), (s-.02, s-.02, h-z-.11), VE, .006), box((x, y, h-.025), (s+.03, s+.03, .05), GO, .012)]); [D.append(box((x+a*(s/2-.015), y+b*(s/2-.015), (z+h)/2), (.022, .022, h-z-.1), GO, .004)) for a in (-1, 1) for b in (-1, 1)]; flat((x-s/2+.007, y+.01, (z+h)/2+.03), (0, -.997, -.07), (0, -.07, .997), .17, .17*116/170, 'mine', n=(-1, 0, 0))
def nudge(night, q):   # keep the light meters out of the furniture
    if night > 2:
        for b in L['solids']:
            if len(b) < 8 and b[0]-.10 < q[0] < b[1]+.10 and -b[5]-.10 < q[1] < -b[4]+.10 and b[2]-.10 < q[2] < b[3]+.10: q[0] = b[0]-.28 if q[0]-b[0] < b[1]-q[0] else b[1]+.28
    if 'vault' in L and q[0] > X3: q[0] = min(q[0], L['vault']['x1']-.5); q[1] = np.clip(q[1], -.8, .8)
    for p in L['plinths']:
        if abs(q[0]-p['x']) < p['s']/2+.05 and abs(q[1]-p['y']) < p.get('d', p['s'])/2+.05 and q[2] < p['h']+.5: q[0] = p['x']-(p['s']/2+.3)*(1 if q[0] < p['x'] else -1)
    return q
# ---------------------------------------------------------------- night 3: the time gallery
def inked(q, key, wide=.95, rs=None):   # cut a part out of a printed material, grain along its longest side
    U = ART[key]; su, sv = U[2]-U[0], U[3]-U[1]; tall = wide*sv/su; o = (.5, .5) if rs is None else rs.random(2); out = []
    for u in q.uv0:
        m = u-u.min(0); e = m.max(0)
        if e[1] > e[0]: m = m[:, ::-1]; e = e[::-1]
        m = np.minimum(m+(o[0]*max(0, wide-e[0]), o[1]*max(0, tall-e[1])), (wide, tall)); out.append(np.c_[U[0]+m[:, 0]/wide*su, U[1]+m[:, 1]/wide*su])
    q.uv0 = out; return q
def place(parts, x, y, a, z=0): M = Matrix.Translation((x, y, z))@Matrix.Rotation(a, 4, 'Z'); D.extend(p.move(M) for p in parts)
def disc(c, u, up, r, key, n=44, mat=None):   # a round picture
    u, up = V3(*u), V3(*up); U = ART[key]; t = np.arange(n)/n*TAU; c = V3(*c); return poly([c+u*r*math.cos(a)+up*r*math.sin(a) for a in t], np.cross(u, up), PR if mat is None else mat, 1.2, [(U[0]+(U[2]-U[0])*(.5+.496*math.cos(a)), U[1]+(U[3]-U[1])*(.5+.496*math.sin(a))) for a in t])
def clock(c, n, r, key, m=None, deep=.05, fat=1.):   # a clock on a wall that faces n
    c, n = V3(*c), V3(*n); u = np.cross((0, 0, 1.), n); f = fat*r*.16; k = to(n); D.append(lathe([(r+f, 0), (r+f, deep*.5), (r+f*.8, deep*.86), (r+f*.45, deep), (r+f*.12, deep*.92), (r-.002, deep*.62)], c, WD if m is None else m, 48, k)); D.append(lathe([(r+f*.16, deep*.90), (r+f*.10, deep*1.02), (r-.004, deep*.98), (r-.006, deep*.60)], c, BR, 48, k)); D.append(disc(c+n*deep*.60, u, (0, 0, 1), r, 'dial_'+key))
def tall_clock(q):   # a grandfather
    h = q['h']; h1, h2 = .46, h-.80; w, d = .50, .34; o = []; f = -d/2; a = o.append; W2, D2 = .35, .25; top = h-.22
    a(box((0, 0, .05), (w+.03, d+.03, .10), WD, .008)); a(box((0, 0, .10+(h1-.10)/2), (w-.03, d-.03, h1-.10), WD, .006)); a(box((0, 0, h1+.012), (w, d, .03), WD, .010)); a(frame((0, f+.015, .28), (1, 0, 0), (0, 0, 1), (0, -1, 0), w-.12, .25, [(0, 0), (.004, .010), (.014, .014), (.024, .006), (.028, .001)], WD))
    for s in (-1, 1): a(box((s*(W2/2-.022), 0, (h1+h2)/2), (.044, D2, h2-h1), WD, .005, swap=True)); a(lathe([(.017, h1+.05), (.013, h1+.07), (.013, h2-.07), (.017, h2-.05)], (s*(W2/2+.004), -D2/2+.006, 0), BR, 14))
    a(box((0, D2/2-.012, (h1+h2)/2), (W2-.05, .02, h2-h1), BK)); a(box((0, 0, h1+.03), (W2-.05, D2-.02, .02), WD)); a(box((0, 0, h2-.02), (W2-.05, D2-.02, .04), WD)); a(frame((0, -D2/2+.004, (h1+h2)/2), (1, 0, 0), (0, 0, 1), (0, -1, 0), W2-.075, h2-h1-.06, [(0, -.01), (0, .012), (.010, .017), (.022, .010), (.028, -.004)], BR))
    for s in (-1, 1): a(lathe([(.020, 0), (.022, .004), (.022, .20), (.020, .205), (0, .206)], (s*.075, .015, h2-.50-s*.07), BR, 18)); a(tube([(s*.075, .015, h2-.30-s*.07), (s*.075, .015, h2-.03)], .0022, BR, 5))   # weights
    a(box((0, 0, h2+.02), (w+.01, d, .04), WD, .012)); a(box((0, 0, (h2+top)/2+.02), (w-.04, d-.03, top-h2-.02), WD, .005)); a(box((0, 0, top+.015), (w+.05, d+.03, .035), WD, .010)); zc = (h2+top)/2+.02; e = f+.012
    a(box((0, e, zc), (w-.10, .012, top-h2-.10), BR, .003)); k = to((0, -1, 0)); a(lathe([(.192, 0), (.192, .010), (.182, .016), (.172, .012), (.170, .004)], (0, e-.006, zc), BR, 44, k)); a(disc((0, e-.0105, zc), (1, 0, 0), (0, 0, 1), .172, 'dial_'+q['dial']))
    for s in (-1, 1):   # a broken pediment, with brass balls
        t = np.linspace(0, 1, 13); C = [(s*(w/2+.01-.19*x), -.02, top+.035+.15*math.sin(x*1.45)) for x in t]; a(ribbon([V3(x, f+.01, z) for x, _, z in C], [(s*.25, 0, .97)]*13, (0, -1, 0), [(-.05, -.12), (-.05, .004), (-.02, .012), (.0, .020), (.018, .014), (.018, -.12)], WD)); a(lathe([(.020, 0), (.014, .012), (.010, .02), (.022, .036), (.026, .055), (.018, .075), (.006, .088), (.003, .115), (0, .118)], (s*(w/2-.02), f+.05, top+.034), BR, 18))
    a(lathe([(.024, 0), (.016, .014), (.012, .03), (.028, .052), (.032, .075), (.022, .10), (.007, .115), (.004, .15), (0, .154)], (0, f+.06, top+.034), BR, 18)); place(o, q['x'], q['y'], -math.pi/2 if q['face'] == 0 else 0)
def cuckoo(q):   # a small house for a bird, on the south wall
    x, z = q['x'], q['z']; Y0 = -Y; rs = np.random.default_rng(int(x*100)); n = V3(0, 1, 0); d = .15; w, h = .25, .25; D.append(poly([(x-w/2, Y0+d, z-h/2), (x+w/2, Y0+d, z-h/2), (x+w/2, Y0+d, z+h/2), (x, Y0+d, z+h/2+.13), (x-w/2, Y0+d, z+h/2)], n, WD, 1.6))
    for s in (-1, 1): D.append(poly([(x+s*w/2, Y0, z-h/2), (x+s*w/2, Y0+d, z-h/2), (x+s*w/2, Y0+d, z+h/2), (x+s*w/2, Y0, z+h/2)], (s, 0, 0), WD, 1.)); D.append(box((x+s*.088, Y0+d/2+.025, z+h/2+.074), (.235, d+.075, .018), WD, .004, 2, Matrix.Rotation(s*math.atan2(.13, w/2), 3, 'Y')))
    D.append(box((x, Y0+d/2, z-h/2-.006), (w+.05, d+.03, .022), WD, .006)); D.append(poly([(x+a*.040, Y0+d+.001, z+.143+b*.042) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n, BK)); D.append(frame((x, Y0+d, z+.143), (-1, 0, 0), (0, 0, 1), n, .10, .104, [(0, 0), (.002, .010), (.008, .010), (.010, .001)], BR)); k = to(n)
    D.append(lathe([(.094, 0), (.094, .008), (.086, .012), (.080, .006)], (x, Y0+d, z-.012), BR, 32, k)); D.append(disc((x, Y0+d+.0045, z-.012), (-1, 0, 0), (0, 0, 1), .081, 'dial_cuckoo'))
    for i in range(16):   # carved leaves
        s = 1 if i % 2 else -1; t = (i//2)/7; c = V3(x+s*mix(.02, .150, t), Y0+d+.028, z+h/2+mix(.150, -.005, t)); a = s*mix(.4, 1.5, t); D.append(lathe([(.001, -.034), (.013, -.012), (.014, .004), (.006, .022), (0, .030)], c, WD, 6, Matrix.Rotation(a, 3, 'Y')@Matrix.Diagonal((1, .45, 1))))
    for s, l in ((-1, .52+rs.random()*.2), (1, .36+rs.random()*.2)): D.append(tube([(x+s*.05, Y0+.075, z-h/2), (x+s*.05, Y0+.075, z-h/2-l)], .0026, BR, 5)); D.append(lathe([(0, 0), (.010, .006), (.022, .030), (.025, .055), (.020, .085), (.008, .108), (.004, .118)], (x+s*.05, Y0+.075, z-h/2-l-.11), IR, 14))
mix = lambda a, b, t: a+(b-a)*t
def crate(q):
    x, y, d, w, h, n, g, t = (q[k] for k in ('x', 'y', 'd', 'w', 'h', 'slats', 'gap', 't')); rs = np.random.default_rng(12); P_ = lambda c, z, rot=None: D.append(inked(box(c, z, PR, .0025, 1, rot), 'pine', .95, rs)); x0, x1, y0, y1 = x-d/2, x+d/2, y-w/2, y+w/2; hh = (h-g*(n-1))/n; j = lambda: rs.normal()*.0022
    for i in range(n): z = i*(hh+g)+hh/2; P_((x1-t/2+j(), y, z), (t, w, hh)); [D.append(lathe([(0, .004), (.004, .0032), (.0065, 0)][::-1], (x1+.0008, y+a*(w/2-.035), z+b*.026), ST, 8, to((1, 0, 0)))) for a in (-1, 1) for b in (-1, 1)]
    k = 6; bh = h/k
    for i in range(k):
        z = (i+.5)*bh
        for s in (-1, 1): P_((x-t/2, y+s*(w/2-t/2)+j(), z), (d-t, t, bh-.005))
        P_((x0+t/2+j(), y, z), (t, w-2*t, bh-.005))
    for i in range(6): P_((x, y0+(i+.5)*w/6, h+t/2+j()), (d+.02, w/6-.005, t))
    for s in (-1, 1):
        P_((x1-.075, y+s*(w/2+t/2), h/2), (.10, t, h)); P_((x0+.05, y+s*(w/2+t/2), h/2), (.10, t, h)); P_((x-.01, y+s*(w/2+t/2), h/2), (math.hypot(d-.2, h-.14), t-.004, .085), Matrix.Rotation(s*.86, 3, 'Y')); P_((x+.01, y+s*(w/2-.10), .012), (d-.08, .07, .024)); P_((x1-t-.018, y+s*(w/2-t-.018), h/2), (.034, .034, h))
    P_((x, y, .012), (d-.06, w-.06, .018)); flat((x1+.0078, y+.255, h-hh-.5*g), (0, 1, 0), (0, 0, 1), .30, .30*300/440, 'crate', n=(1, 0, 0)); flat((x1-.42, y0-t-.0012, h*.64), (1, 0, 0), (0, 0, 1), .19, .19*300/263, 'up', n=(0, -1, 0)); D.append(orient(poly([(x1+.0066, y+.255+a*.15, h-hh-.5*g+b*.102) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (-1, 0, 0), PL, .5), (-1, 0, 0)))
    for i in range(120):   # packing straw, some of it already on the floor
        out = i % 3 == 0; c = V3(x1+abs(rs.normal())*.13, y+rs.normal()*.26, .004+rs.random()*.01) if out else V3(x+(rs.random()-.5)*(d-.16), y+(rs.random()-.5)*(w-.16), .026+rs.random()*.035); a = rs.random()*TAU; l = .05+rs.random()*.08; u = V3(math.cos(a), math.sin(a), 0); v = V3(-u[1], u[0], 0); b = rs.normal()*.03; D.append(inked(tube([c-u*l+v*b, c, c+u*l+v*b*.6+V3(0, 0, rs.random()*(.006 if out else .05))], .0018, PR, 4), 'pine', .95, rs))
def great_glass(q):
    x, y, s, b, R, top = (q[k] for k in ('x', 'y', 's', 'base', 'ring', 'top')); D.extend([box((x, y, .045), (s+.07, s+.07, .09), SN, .012), box((x, y, .09+(b-.19)/2), (s-.05, s-.05, b-.19), SN, .008), box((x, y, b-.075), (s, s, .05), SN, .014), box((x, y, .108), (s-.02, s-.02, .020), BR, .005)])
    for n in ((-1, 0, 0), (1, 0, 0), (0, -1, 0), (0, 1, 0)): n = V3(*n); u = np.cross((0, 0, 1.), n); D.append(frame(V3(x, y, .325)+n*(s/2-.025), u, (0, 0, 1), n, s-.20, .32, [(0, 0), (.003, .009), (.012, .012), (.021, .005), (.025, .001)], BR))
    D.append(lathe([(R+.015, b-.05), (R+.022, b-.036), (R+.012, b-.012), (R-.012, b), (.10, b)], (x, y, 0), WD, 64)); D.append(lathe([(R+.006, b-.006), (R+.001, b+.007), (R-.016, b+.004)], (x, y, 0), BR, 64)); D.append(lathe([(.135, b-.002), (.132, b+.016), (.118, b+.030), (.104, b+.036), (.100, b+.020), (0, b+.020)], (x, y, 0), BR, 48))
    D.append(lathe([(.155, top-.082), (R-.018, top-.082), (R+.012, top-.068), (R+.022, top-.050), (R+.010, top-.030), (R-.012, top-.022), (.150, top-.022), (.150, top-.082)], (x, y, 0), WD, 64)); D.append(lathe([(.166, top-.024), (.176, top-.010), (.178, top), (.170, top+.003), (.150, top-.010), (.136, top-.040), (.136, top-.095), (.146, top-.095)], (x, y, 0), BR, 56)); D.append(lathe([(R+.004, top-.026), (R-.002, top-.016), (R-.020, top-.020)], (x, y, 0), BR, 64))
    lo, hi = b, top-.082; H_ = hi-lo; P_ = [(.030, 0), (.034, .010), (.030, .022), (.018, .034), (.014, .06), (.020, .11), (.027, .17), (.026, .21), (.014, .31), (.0115, .40), (.017, .455), (.023, .475), (.023, .525), (.017, .545)]; P_ += [(r, 1-t) for r, t in P_[::-1]]
    for i in range(4): a = math.pi/4+i*math.pi/2; c = (x+(R-.030)*math.cos(a), y+(R-.030)*math.sin(a), lo); D.append(lathe([(r, t*H_) for r, t in P_], c, WD, 20)); D.append(lathe([(.0245, .474*H_), (.0265, .485*H_), (.0265, .515*H_), (.0245, .526*H_)], c, BR, 20))
def cabinet(q):
    x, y, w, d, h, ft = (q[k] for k in ('x', 'y', 'w', 'd', 'h', 'foot')); f = y-d/2; D.extend([box((x, y+.04, (h+ft)/2-.01), (w-.05, d+.02, h-ft-.04), WD, .006), box((x, y+.03, h-.016), (w+.02, d+.09, .032), WD, .010), box((x, f+.012, ft+.022), (w-.02, .036, .044), WD, .008), box((x, f+.018, h-.045), (w-.04, .012, .010), BR, .002)])
    for a in (-1, 1):
        for b in (-1, 1): D.append(lathe([(.020, 0), (.030, .012), (.032, .030), (.022, .048), (.026, ft+.004)], (x+a*(w/2-.05), y+b*(d/2-.05), 0), BR, 18))
    k = 5; u = V3(-1, 0, 0); n = V3(0, -1, 0)
    for i in range(k):
        c = V3(x+(i-(k-1)/2)*(w-.08)/k, f+.015, (h+ft)/2-.005); pw = (w-.08)/k-.03; D.append(frame(c, u, (0, 0, 1), n, pw, h-ft-.16, [(0, 0), (.004, .010), (.014, .014), (.024, .006), (.030, .001)], WD)); D.append(frame(c, u, (0, 0, 1), n, pw-.13, h-ft-.29, [(0, 0), (.012, .008), (.03, .010)], WD)); m = c+V3((pw/2-.03)*(1 if i % 2 else -1), -.004, .02); D.append(lathe([(0, .026), (.010, .024), (.014, .016), (.008, .008), (.006, 0)][::-1], m, BR, 14, to(n)))
    # what lives on top: three more clocks
    c = V3(x-.86, y+.02, h); D.append(box(c+(0, 0, .022), (.46, .20, .044), WD, .008)); t = np.linspace(0, math.pi, 17); D.append(ribbon([c+V3(.125*math.cos(a)*1.15, -.085, .044+.125+.125*math.sin(a)) for a in t], [(math.cos(a), 0, math.sin(a)) for a in t], n, [(.02, -.17), (.02, 0), (.0, .008), (-.02, .002)], WD)); D.append(poly([c+V3(.144*math.cos(a), -.086, .044+.125+.125*math.sin(a)) for a in t]+[c+V3(-.144, -.086, .044), c+V3(.144, -.086, .044)], n, WD)); D.append(box(c+(0, 0, .105), (.288, .165, .122), WD, .004)); k2 = to(n)
    D.append(lathe([(.098, 0), (.098, .010), (.088, .014), (.084, .006)], c+(0, -.087, .165), BR, 32, k2)); D.append(disc(c+(0, -.0935, .165), (1, 0, 0), (0, 0, 1), .085, 'dial_roman'))
    c = V3(x+.92, y, h); D.extend([box(c+(0, 0, .012), (.19, .15, .024), BR, .005), box(c+(0, 0, .245), (.19, .15, .022), BR, .005)]); [D.append(lathe([(.010, 0), (.007, .01), (.007, .20), (.010, .21)], c+(a*.080, b*.060, .024), BR, 10)) for a in (-1, 1) for b in (-1, 1)]; D.append(box(c+(0, .01, .13), (.150, .10, .205), PT, .004)); D.append(disc(c+(0, -.0415, .145), (1, 0, 0), (0, 0, 1), .062, 'dial_gold')); T_ = np.linspace(0, math.pi, 13); D.append(tube([c+V3(.055*math.cos(a), 0, .262+.055*math.sin(a)) for a in T_], .0055, BR, 8))
def drapes(x, y0, y1, z0, z1):   # red velvet, hung from a gold rail
    ny, nz = 150, 26; v = []; f = []
    for j in range(nz+1):
        for i in range(ny+1): t = i/ny; s = j/nz; y = mix(y0, y1, t); a = .050*(.65+.35*(1-s)); k = math.sin(t*TAU*11+.6*math.sin(t*17))*a+math.sin(t*TAU*23+1.)*a*.22; v.append((x-.165+k+.012*math.sin(s*5+t*9), y+.012*math.sin(t*TAU*11+1.3), mix(z0, z1, s)))
    for j in range(nz):
        for i in range(ny): a = j*(ny+1)+i; f.append((a, a+1, a+ny+2, a+ny+1))
    L_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(v[:ny+1]), axis=0), axis=1))]; uv = [np.array([(L_[k % (ny+1)], v[k][2]) for k in q]) for q in f]; D.append(orient(Part(v, f, VE, uv, uv, density=.9, smooth=70), (-1, 0, 0))); D.append(tube([(x-.165, y0-.10, z1+.012), (x-.165, y1+.10, z1+.012)], .020, GO, 14)); [D.append(lathe([(.020, 0), (.034, .02), (.040, .045), (.028, .075), (0, .09)], (x-.165, e, z1+.012), GO, 20, to((0, k, 0)))) for e, k in ((y0-.10, -1), (y1+.10, 1))]
def throne(q):   # solid gold, and plumbed in
    x, y, z = q['x'], q['y'], q['z']; o = []; K = 1.24
    def oval(prof, m=GO, seg=60, c=(0, 0, 0), dens=1.6): p = lathe(prof, (0, 0, 0), m, seg, density=dens); p.v[:, 0] *= K; p.v += V3(*c); o.append(p)
    oval([(.150, 0), (.157, .008), (.152, .026), (.120, .052), (.100, .095), (.101, .150), (.126, .225), (.166, .295), (.188, .345), (.193, .368), (.189, .382), (.176, .387), (.158, .386), (.150, .378), (.148, .355), (.141, .315), (.121, .265), (.090, .215), (.055, .178), (.036, .160)]); oval([(.036, .161), (.031, .150), (.031, .100), (0, .100)], BK, 32)
    oval([(.150, .392), (.200, .390), (.206, .398), (.199, .408), (.176, .413), (.154, .408), (.147, .399), (.150, .392)]); o.append(box((.275, 0, .300), (.17, .20, .17), GO, .030, 3)); o.append(box((.345, 0, .605), (.165, .43, .39), GO, .028, 4)); o.append(box((.345, 0, .815), (.190, .455, .036), GO, .014, 3)); [o.append(lathe([(.016, 0), (.016, .020), (.010, .026), (0, .027)], (.225, s*.075, .405), GO, 14)) for s in (-1, 1)]
    o.append(lathe([(.019, 0), (.019, .006), (.011, .010), (.009, .018)], (.262, .145, .735), GO, 18, to((-1, 0, 0)))); [p.move(Matrix.Translation((x, y, z))) for p in o]; D.extend(o)
    # paper, on a stand of its own
    c = V3(x-.10, y+.47, z); D.append(lathe([(.075, 0), (.075, .010), (.060, .018), (.012, .028), (.008, .05), (.008, .44), (.012, .45), (0, .455)], c, GO, 24)); D.append(tube([c+V3(0, 0, .40), c+V3(-.03, 0, .405), c+V3(-.045, 0, .40), c+V3(-.045, -.13, .40)], .0055, GO, 8)); D.append(lathe([(.020, 0), (.052, 0), (.054, .003), (.054, .097), (.052, .10), (.020, .10), (.020, 0)], c+V3(-.045, -.02, .386), PT, 32, to((0, -1, 0)))); D.append(box(c+V3(-.0985, -.07, .345), (.0016, .098, .10), PT))
def night3():
    q = L['dais']; x0, x1, w, h, t = q['x0'], q['x1'], q['w'], q['rise'], q['tread']; crate(L['crate']); great_glass(L['glass']); cabinet(L['cabinet']); throne(L['throne'])
    for s in L['signs']: stand(s)
    for a, b in L['ropes']: rope(a, b)
    for c in L['tall']: tall_clock(c)
    for c in L['wall']: clock((c['x'], -Y, c['z']), (0, 1, 0), c['r'], c['dial'], [WD, BR, IR][int(c['r']*100) % 3], .06)
    for i, c in enumerate(L['cities']): clock((c['x'], Y, c['z']), (0, -1, 0), c['r'], c['dial'], IR, .05, .7); card(V3(c['x'], Y, c['z']-c['r']-.16), (1, 0, 0), (0, -1, 0), .34, .34*84/212, 'city%d' % i)
    for c in L['cuckoos']: cuckoo(c)
    card(V3(-4.0, -Y, 1.22), (-1, 0, 0), (0, 1, 0), .46, .46*150/420, 'clocks'); card(V3(X1, 0, 4.085), (0, -1, 0), (-1, 0, 0), 1.5, 1.5*110/640, 'gallery', t=.012)
    # the mouse has a cushion
    q = next(p for p in L['plinths'] if p['id'] == 'mouse'); x, y, s, z = q['x'], q['y'], q['s'], q['h']; D.extend([box((x, y, .04), (s+.10, s+.10, .08), SN, .010), box((x, y, .10), (s+.02, s+.02, .035), BR, .006), box((x, y, .115+(z-.20)/2), (s-.06, s-.06, z-.20), WD, .006, swap=True), box((x, y, z-.050), (s+.03, s+.03, .045), SN, .010), box((x, y, z-.015), (s-.05, s-.05, .050), VE, .022, 4)])
    for n in ((-1, 0, 0), (1, 0, 0), (0, -1, 0), (0, 1, 0)): n = V3(*n); D.append(frame(V3(x, y, .40)+n*(s/2-.03), np.cross((0, 0, 1.), n), (0, 0, 1), n, s-.17, .42, [(0, 0), (.004, .010), (.014, .014), (.024, .008), (.028, .001)], WD))
    card(V3(x-s/2-.012, y, z-.115), (0, -1, 0), (-.94, 0, .34), .21, .21*152/278, 'label_mouse', (.34, 0, .94))
    for a in (-1, 1):   # tassels
        for b in (-1, 1): D.append(lathe([(0, -.05), (.009, -.045), (.007, -.012), (.010, -.004), (.006, .006), (0, .010)], (x+a*(s/2-.03), y+b*(s/2-.03), z-.03), GO, 10))
    # a table under the cuckoos
    q = L['shelf']; x, y, w2, d, z, ft = (q[k] for k in ('x', 'y', 'w', 'd', 'h', 'foot')); D.append(box((x, y, z-.018), (w2, d, .036), MA, .010)); D.append(box((x, y, (ft+z)/2-.012), (w2-.05, d-.05, z-ft-.030), WD, .006)); [D.append(lathe([(.020, 0), (.028, .02), (.018, .05), (.024, .12), (.030, .24), (.030, ft)], (x+a*(w2/2-.06), y+b*(d/2-.06), 0), WD, 16)) for a in (-1, 1) for b in (-1, 1)]
    # the dais
    for i, o in enumerate((0, t)): D.append(box(((x0+o+X3)/2, 0, h*(i+.5)), (X3-x0-o, w-2*o, h), SN if i == 0 else MA, .008)); D.append(box(((x0+o+X3)/2, 0, h*(i+1)-.018), (X3-x0-o+.006, w-2*o+.006, .010), GO, .002))
    c = .46; xs = [(x0-1.15, .004), (x0-.012, .004), (x0-.012, h+.004), (x0+t-.012, h+.004), (x0+t-.012, 2*h+.004), (L['throne']['x']+.10, 2*h+.004)]
    for (a, z0), (b, z1) in zip(xs, xs[1:]): D.append(poly([(a, -c, z0), (b, -c, z1), (b, c, z1), (a, c, z0)], (0, 0, 1) if z0 == z1 else (-1, 0, 0), VE, 1.)); [D.append(poly([(a-.0008, e*c, z0+.0008*(z0 == z1)), (b-.0008, e*c, z1+.0008*(z0 == z1)), (b-.0008, e*(c-.035), z1+.0008*(z0 == z1)), (a-.0008, e*(c-.035), z0+.0008*(z0 == z1))], (0, 0, 1) if z0 == z1 else (-1, 0, 0), GO, .5)) for e in (-1, 1)]
    drapes(X3, -1.22, 1.22, 2*h, 3.05); m = V3(X3-.225, 0, 3.17); D.append(lathe([(.200, 0), (.206, .012), (.206, .050), (.198, .062), (.188, .050), (.188, .012), (.200, 0)], m, GO, 40))
    for i in range(8): a = (i+.5)/8*TAU; u = V3(math.cos(a), math.sin(a), 0); v = V3(-u[1], u[0], 0); D.append(orient(poly([m+u*.200+v*.066+(0, 0, .055), m+u*.218+(0, 0, .19), m+u*.200-v*.066+(0, 0, .055)], u, GO), u)); D.append(orient(poly([m+u*.196+v*.066+(0, 0, .055), m+u*.214+(0, 0, .19), m+u*.196-v*.066+(0, 0, .055)], -u, GO), -u)); D.append(lathe([(0, -.018), (.013, -.012), (.018, 0), (.013, .012), (0, .018)], m+u*.217+(0, 0, .20), GO, 12)); D.append(lathe([(0, -.012), (.009, -.008), (.012, 0), (.009, .008), (0, .012)], m+u*.205+(0, 0, .031), RD, 10))
# ---------------------------------------------------------------- night 4: the armoury, and the gifts
def aim(d): return Vector((0, 0, 1)).rotation_difference(Vector(d)).to_matrix()
def pipe(q):   # fire sprinklers. They drip
    x, y, z = q['x'], q['y'], q['z']; top = 4.22; D.append(tube([(X0, y, top), (x-.10, y, top), (x-.03, y, top-.02), (x, y, top-.09), (x, y, z+.10)], .027, RD, 14))
    for p, n in (((X0+.012, y, top), (1, 0, 0)), ((x-.16, y, top), (1, 0, 0)), ((x, y, top-.17), (0, 0, 1)), ((x, y, z+.14), (0, 0, 1))): D.append(lathe([(0, -.022), (.045, -.022), (.050, -.012), (.050, .012), (.045, .022), (0, .022)], p, RD, 20, to(n)))
    for a in (.45, 1.0): D.append(box((X0+a, y, (top+H)/2), (.012, .012, H-top), ST)); D.append(torus_z((X0+a, y, top), .030, .005, ST))
    D.append(lathe([(.012, .10), (.022, .10), (.022, .070), (.015, .066), (.015, .046), (.026, .042), (.026, .030), (.010, .026)][::-1], (x, y, z), BR, 24))   # the head: a frame, a little glass bulb, a toothed plate
    for s in (-1, 1): D.append(tube([(x+s*.020, y, z+.036), (x+s*.030, y, z+.016), (x+s*.026, y, z-.012), (x+s*.006, y, z-.028)], .0042, BR, 8))
    D.append(lathe([(.0045, -.024), (.0045, .030)], (x, y, z), RD, 10)); D.append(lathe([(0, -.036), (.034, -.036), (.036, -.033), (.034, -.030), (0, -.030)], (x, y, z), BR, 24)); card(V3(X0, y+.42, 1.62), (0, 1, 0), (1, 0, 0), .34, .34*110/300, 'sprinkler')
def torus_z(c, R0, r, m): return lathe([(R0+r*math.cos(a), r*math.sin(a)) for a in np.linspace(0, TAU, 9)], c, m, 18, to((1, 0, 0)), smooth=80)
def slab(pts, o, u, v, t, m):   # a flat shape cut from plate, both faces and the edge. pts in (u, v), anticlockwise
    o, u, v = V3(*o), V3(*u), V3(*v); n = np.cross(u, v); P_ = [o+u*a+v*b for a, b in pts]; k = len(P_); D.append(orient(poly([p+n*t/2 for p in P_], n, m), n)); D.append(orient(poly([p-n*t/2 for p in P_], -n, m), -n))
    for i in range(k): a, b = P_[i], P_[(i+1) % k]; e = np.cross(b-a, n); D.append(orient(poly([a-n*t/2, b-n*t/2, b+n*t/2, a+n*t/2], e, m), e))
def halberd(y, k, h):   # leaning in the rack, one of three kinds
    x = X0+.115; D.append(tube([(x, y, .06), (x, y, h)], .0165, WD, 10)); D.append(lathe([(0, 0), (.012, .03), (.018, .07), (.018, .09)], (x, y, -.0+.02), ST, 10)); D.append(lathe([(.017, 0), (.021, .01), (.021, .20), (.018, .22), (.012, .24)], (x, y, h-.14), ST, 12)); u, v, o = (0, 1, 0), (0, 0, 1), (x, y, h)
    slab([(-.018, .06), (.018, .06), (.020, .16), (.006, .46), (0, .50), (-.006, .46), (-.020, .16)], o, u, v, .010, ST)
    if k == 0: slab([(.016, -.09), (.060, -.10), (.165, -.18), (.200, -.03), (.185, .11), (.060, .030), (.016, .035)], o, u, v, .008, ST); slab([(-.016, .02), (-.070, .02), (-.165, -.055), (-.075, -.020), (-.016, -.045)], o, u, v, .008, ST)
    elif k == 1: slab([(.016, -.06), (.055, -.06), (.110, -.02), (.150, .10), (.215, .20), (.120, .15), (.060, .05), (.016, .03)], o, u, v, .008, ST); slab([(-.016, .03), (-.060, .05), (-.120, .15), (-.215, .20), (-.150, .10), (-.110, -.02), (-.055, -.06), (-.016, -.06)], o, u, v, .008, ST)
    else: slab([(.016, -.16), (.100, -.20), (.150, -.12), (.158, .05), (.130, .16), (.050, .10), (.016, .10)], o, u, v, .008, ST); slab([(-.016, .0), (-.130, -.012), (-.016, -.035)], o, u, v, .010, ST)
    for a in range(5): D.append(lathe([(.019, -.006), (.027, 0), (.019, .006)], (x, y, h-.17-a*.011), RD if a % 2 else GO, 14))
def shield(q, W_=.56, H_=.70):   # heater shield, curved to the arm it once covered
    y0, z0, U = q['y'], q['z'], ART[q['key']]; nu, nv = 14, 22; half = lambda v: W_/2*min(1., math.sin(math.pi/2*min(1., (v+.012)/.62))**.86); V_, F_, uv = [], [], []; at = lambda u, v, o=0: V3(X0+.045+.075*(1-u*u)+o, y0-u*half(v), z0-H_/2+H_*v)
    for j in range(nv+1):
        for i in range(nu+1): V_.append(at(-1+2*i/nu, j/nv))
    for j in range(nv):
        for i in range(nu): q_ = [(i, j), (i+1, j), (i+1, j+1), (i, j+1)]; F_.append(tuple(b*(nu+1)+a for a, b in q_)); uv.append(np.array([(U[0]+(U[2]-U[0])*(.5+(-1+2*a/nu)*half(b/nv)/W_*.98), U[1]+(U[3]-U[1])*(.01+.98*b/nv)) for a, b in q_]))
    p = orient(Part(V_, F_, PR, uv, None, None, density=1.2, smooth=80), (1, 0, 0)); D.append(p); e = [at(-1, v, .004) for v in np.linspace(1, 0, 30)]+[at(1, v, .004) for v in np.linspace(0, 1, 30)][1:]+[at(u, 1, .004) for u in np.linspace(1, -1, 16)][1:]; D.append(tube(e, .0125, ST, 8))
    for v in (.94, .70, .45): D.extend(lathe([(0, .006), (.007, .004), (.010, 0)][::-1], at(s*.90, v, .002), GO, 10, to((1, 0, 0))) for s in (-1, 1))
def rack(q):
    y0, y1 = q['y']; x = X0+.10
    for z, w in ((.06, .20), (1.52, .11)): D.append(box((X0+w/2, (y0+y1)/2, z), (w, y1-y0+.16, .07), WD, .008)); D.append(box((X0+w+.002, (y0+y1)/2, z), (.006, y1-y0+.10, .030), BR, .002))
    for i, y in enumerate(np.linspace(y0+.10, y1-.10, 6)): halberd(y, (0, 1, 2, 2, 1, 0)[i], q['h']-.32+.05*(i % 2)); D.append(torus_z((x+.075, y, 1.52), .022, .004, BR))
def tapestry(q):   # hangs a little loose
    x, z, w, h = q['x'], q['z'], q['w'], q['h']; U = ART['bayeux']; nx, nz = 96, 8; v = []; f = []; uv = []; lm = []; at = lambda i, j: (x+w/2-w*i/nx, -Y+.030+.011*math.sin(i*.55+.8*math.sin(i*.13))*(1-.55*j/nz)+.006*math.sin(i*1.7), z-h/2+h*j/nz)
    v = [at(i, j) for j in range(nz+1) for i in range(nx+1)]
    for j in range(nz):
        for i in range(nx): q_ = [(i, j), (i+1, j), (i+1, j+1), (i, j+1)]; f.append(tuple(b*(nx+1)+a for a, b in q_)); uv.append(np.array([(U[0]+(U[2]-U[0])*a/nx, U[1]+(U[3]-U[1])*b/nz) for a, b in q_])); lm.append(np.array([(w*a/nx, h*b/nz) for a, b in q_]))
    D.append(orient(Part(v, f, PR, uv, lm, np.zeros(len(f), 'i4'), density=1.1, smooth=80), (0, 1, 0))); r = z+h/2+.012; D.append(tube([(x-w/2-.09, -Y+.034, r), (x+w/2+.09, -Y+.034, r)], .017, WD, 12)); [D.append(lathe([(.017, 0), (.030, .012), (.034, .034), (.020, .055), (0, .062)], (x+s*(w/2+.09), -Y+.034, r), GO, 16, to((s, 0, 0)))) for s in (-1, 1)]; card(V3(x-w/2-.36, -Y, z-.16), (-1, 0, 0), (0, 1, 0), .26, .26*152/278, 'label_bayeux')
def plinth_low(p, label=None, n=(0, -1, 0), lw=.24):
    x, y, s, h = p['x'], p['y'], p['s'], p['h']; D.extend([box((x, y, h/2-.006), (s, s, h-.012), SN, .012), box((x, y, h-.010), (s-.05, s-.05, .020), WD, .004), box((x, y, .012), (s+.016, s+.016, .020), BR, .004)])
    if label: n = V3(*n); u = np.cross((0, 0, 1.), n); t = math.radians(38); c = V3(x, y, .052)+n*(s/2+.050); card(c, u, n*math.cos(t)+V3(0, 0, math.sin(t)), lw, lw*152/278, label, V3(0, 0, math.cos(t))-n*math.sin(t)); D.append(box(c-V3(0, 0, .030)-n*.004, (lw+.02 if abs(u[0]) > .5 else .09, .09 if abs(u[0]) > .5 else lw+.02, .040), BR, .006))
def helmet(c, a=0., K_=1.):   # a close helmet, on its own
    M = Matrix.Translation(Vector(c))@Matrix.Rotation(a, 4, 'Z'); o = []; b = lathe([(.086, 0), (.094, .010), (.090, .030), (.094, .070), (.112, .120), (.122, .170), (.122, .215), (.108, .262), (.076, .297), (.036, .314), (0, .318)], (0, 0, 0), ST, 48); b.v[:, 0] *= 1.16; o.append(b)
    v = lathe([(.110, .052), (.124, .085), (.140, .130), (.134, .172), (.127, .178)], (0, 0, 0), ST, 30, arc=2.3); an = np.arctan2(v.v[:, 1], v.v[:, 0])-1.15; r = np.hypot(v.v[:, 0], v.v[:, 1]); k = 1+.34*np.exp(-(an/.34)**2)*np.clip((v.v[:, 2]-.045)/.09, 0, 1)*np.clip((.20-v.v[:, 2])/.05, 0, 1); v.v[:, 0] = r*np.cos(an)*k*1.16; v.v[:, 1] = r*np.sin(an)*k; o.append(v); o.append(tube([(.150*math.cos(t)*1.0, .128*math.sin(t), .194) for t in np.linspace(-.95, .95, 16)], .0055, BK, 8))
    for s in (-1, 1): o.append(lathe([(0, .012), (.012, .010), (.017, 0)][::-1], (.0, s*.121, .172), BR, 14, to((0, s, 0))))
    o.append(tube([(.118*math.cos(t), 0, .20+.122*math.sin(t)) for t in np.linspace(.5, 2.9, 20)], .0075, ST, 8)); D.extend(p.move(M) for p in o)
def workbench(q):   # somebody has been polishing it for years
    desk(q); x, y, h = q['x'], q['y'], q['h']; D.append(box((x+.36, y+.02, h+.006), (.62, .42, .010), VE, .004)); helmet((x+.38, y+.03, h+.011), 1.05); D.append(lathe([(.046, 0), (.048, .003), (.048, .030), (.050, .032), (.050, .042), (.046, .045), (0, .046)], (x-.05, y+.10, h), GO, 28)); D.append(lathe([(.050, 0), (.050, .009), (.047, .011), (0, .011)], (x-.17, y+.14, h), GO, 28))
    v = []; f = []; n = 16   # a rag
    for j in range(n+1):
        for i in range(n+1): a, b = i/n-.5, j/n-.5; v.append((x-.36+a*.30+.02*math.sin(b*9), y+.05+b*.24+.02*math.sin(a*8), h+.006+.020*abs(math.sin(a*11+b*5)*math.cos(b*9))*(1-1.6*max(abs(a), abs(b))**2)))
    f = [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(n) for i in range(n)]; D.append(Part(v, f, RD, None, None, density=1., smooth=80)); D.append(tube([(x-.70, y-.05, h+.016), (x-.44, y-.12, h+.016)], .012, WD, 10)); D.append(box((x-.71, y-.046, h+.026), (.040, .115, .040), IR, .006, 2, Matrix.Rotation(-.26, 3, 'Z'))); mug(x+.80, y+.08, h, .4, RD)
def mortar(q):   # bronze, 1453. The bed is oak
    T_, d, b = V3(*q['at']), V3(*q['dir']), q['bore']; R = aim(d); up = q['up']; o = lambda *p: T_+np.array(R@Vector(p)); GM = GO
    prof = [(0, -.47), (.05, -.468), (.062, -.450), (.052, -.430), (.040, -.418), (.075, -.400), (.165, -.360), (.232, -.290), (.262, -.215), (.270, -.205), (.284, -.200), (.290, -.185), (.284, -.170), (.268, -.165), (.262, -.150), (.256, .055), (.262, .062), (.276, .068), (.282, .085), (.276, .102), (.262, .108), (.254, .116), (.250, .330), (.256, .345), (.284, .372), (.304, .405), (.308, .440), (.300, .470), (.284, .488), (.262, .500), (.236, .500), (b+.010, .488), (b, .470), (b, -.12), (b*.8, -.17), (0, -.19)]
    D.append(lathe(prof[:-3], T_, GM, 64, R, density=1.3)); D.append(lathe([(b, .470), (b, .10)], T_, GM, 48, R, density=.6)); D.append(lathe([(b, .10), (b, -.12), (b*.8, -.17), (0, -.19)], T_, BK, 48, R, density=.4))
    for s in (-1, 1): D.append(lathe([(.075, 0), (.075, .16), (.068, .172), (0, .175)], T_+np.array(R@Vector((0, 0, -.04)))+V3(*(np.cross(d, (0, 0, 1.))/np.linalg.norm(np.cross(d, (0, 0, 1.))) * s*.235)), GM, 28, to(np.cross(d, (0, 0, 1.))/np.linalg.norm(np.cross(d, (0, 0, 1.)))*s)))
    c = np.cross(d, (0, 0, 1.)); c /= np.linalg.norm(c); f = np.cross((0, 0, 1.), c)   # c: across, f: the way it points
    if f@d < 0: f = -f
    ang = math.atan2(f[1], f[0]); Z_ = Matrix.Rotation(ang, 3, 'Z'); w = lambda a, e, z: V3(T_[0], T_[1], 0)+f*a+c*e+V3(0, 0, z)
    for s in (-1, 1):   # cheeks, stepped, with a round seat for the trunnion
        P_ = [(-.62, .10), (.62, .10), (.62, .24), (.40, .30), (.22, .52), (.10, .60), (-.10, .60), (-.26, .50), (-.62, .40)]; slab(P_, w(0, s*.345, 0), f, (0, 0, 1), .10, WD)
        for a, z in ((-.50, .30), (.48, .20)): D.append(lathe([(.030, 0), (.030, .008), (.016, .016), (0, .018)], w(a, s*.397, z), IR, 14, to(c*s)))
        D.append(tube([w(-.14, s*.345, .585), w(-.12, s*.345, .685), w(0, s*.345, .728), w(.12, s*.345, .685), w(.14, s*.345, .585)], .024, IR, 10)); D.append(box(w(0, s*.398, .20), (1.10, .010, .045), IR, .003, 1, Z_))
        for a in (-.42, .42): D.append(lathe([(0, -.045), (.030, -.045), (.034, -.035), (.120, -.035), (.128, -.026), (.128, .026), (.120, .035), (.034, .035), (.030, .045), (0, .045)], w(a, s*.44, .128), WD, 32, to(c))); D.append(lathe([(.129, -.024), (.134, -.020), (.134, .020), (.129, .024)], w(a, s*.44, .128), IR, 32, to(c)))
    for a, z, k in ((-.46, .24, .14), (.46, .17, .12)): D.append(box(w(a, 0, z), (.16, .60, k), WD, .010, 2, Z_))
    D.append(box(w(-.40, 0, .335), (.36, .18, .055), WD, .008, 2, Matrix.Rotation(ang, 3, 'Z')@Matrix.Rotation(-.16, 3, 'Y')))
    e = o(-.0, 0, -.300)   # touch hole
    # ammunition: boxes to climb, and stone balls
    for x, y, h in ((T_[0]+.93, T_[1]+.16, .34), (T_[0]+.93, T_[1]-.29, .68)):
        for i in range(int(h/.34+.5)):
            z0 = i*.34; D.append(box((x, y, z0+.165), (.42, .42, .326), WD, .006, swap=False)); [D.append(box((x+a*.200, y+b_*.200, z0+.168), (.034, .034, .336), WD, .003)) for a in (-1, 1) for b_ in (-1, 1)]; [D.append(box((x, y, z0+z), (.428, .428, .022), IR, .003)) for z in (.05, .285)]
    for x, y, z in ((-.88, -.42, 0), (-.88, .0, 0), (-1.23, -.21, 0), (-.995, -.21, .30)): D.append(lathe([(.18*math.sin(t), -.18*math.cos(t)) for t in np.linspace(0, math.pi, 15)], (T_[0]+x+.10, T_[1]+y-.20, z+.18), PT, 28, density=.7))
def tower(p):   # the finest cat tower money can buy. Not a scratch on it
    plinth_low(p, 'label_tower'); x, y, h = p['x'], p['y'], p['h']; Q = ((-.18, -.14, .24, .58), (.20, .10, .24, 1.04), (-.06, .04, .24, 1.50)); D.append(box((x, y, h+.020), (.78, .78, .040), GO, .008)); D.append(box((x, y, h+.050), (.74, .74, .026), VE, .010, 3))
    for a, b, r, z in Q:
        D.append(lathe([(0, z-.052), (r-.02, z-.052), (r, z-.045), (r+.004, z-.034), (r, z-.024), (r-.004, z-.022)], (x+a, y+b, 0), GO, 44)); D.append(lathe([(r-.004, z-.024), (r+.002, z-.012), (r-.010, z), (r-.05, z+.002), (0, z-.006)], (x+a, y+b, 0), VE, 44))
        z0 = h+.06; k = int((z-.055-z0)/.0125); D.append(lathe([(.034, z0), (.034, z-.052)], (x+a, y+b, 0), LE, 18)); pr = [(.0345+.0085*abs(math.sin(math.pi*t)), z0+(z-.055-z0)*t/k) for t in np.linspace(0, k, k*4+1)]; D.append(lathe(pr, (x+a, y+b, 0), LE, 16, smooth=70, density=.7))
        for q in (z0, z-.060): D.append(lathe([(.044, 0), (.054, .004), (.054, .020), (.046, .026)], (x+a, y+b, q-.004), GO, 24))
    c = V3(x-.06, y+.04, 1.50); D.append(tube([c+V3(.16, -.12, 0), c+V3(.16, -.12, .20), c+V3(.12, -.17, .27), c+V3(.02, -.24, .27)], .008, GO, 10)); D.append(tube([c+V3(.02, -.24, .27), c+V3(.02, -.24, .13)], .0018, WD, 5)); D.append(lathe([(.030*math.sin(t), -.030*math.cos(t)) for t in np.linspace(0, math.pi, 11)], c+V3(.02, -.24, .10), GO, 18))
def silk_bed(p):
    x, y, s, h = p['x'], p['y'], p['s'], p['h']; D.extend([box((x, y, .04), (s, s, .08), SN, .010), box((x, y, .08+(h-.12)/2), (s-.06, s-.06, h-.12), WD, .008), box((x, y, h-.022), (s, s, .044), GO, .010)]); n = V3(0, 1, 0); card(V3(x, y+s/2-.030, .20), (-1, 0, 0), n, .30, .30*152/278, 'label_bed')
    R0 = .285; r = .085; pr = [(R0+r*math.cos(a)*1.05, h+.060+r*.86*math.sin(a)) for a in np.linspace(-math.pi*.62, math.pi*1.0, 18)]; t = lathe(pr, (0, 0, 0), PT, 88, smooth=80); a = np.arctan2(t.v[:, 1], t.v[:, 0]); k = 1+.020*np.sin(a*14)*np.clip((t.v[:, 2]-h)/.10, 0, 1); t.v[:, :2] *= k[:, None]; t.v += V3(x, y, 0); D.append(t); D.append(lathe([(R0-.075, h+.040), (.16, h+.062), (.07, h+.050), (0, h+.036)], (x, y, 0), VE, 44, smooth=80)); D.append(torus_flat((x, y, h+.012), R0+.085, .010, GO))
    for a in range(4): t = a/4*TAU+TAU/8; D.append(lathe([(0, .0), (.026, .004), (.030, .018), (.020, .034), (.028, .050), (0, .072)], (x+math.cos(t)*.545, y+math.sin(t)*.545, h-.002), GO, 16))
def torus_flat(c, R0, r, m, n=56): return lathe([(R0+r*math.cos(a), r*math.sin(a)) for a in np.linspace(0, TAU, 11)], c, m, n, smooth=80)
def gone(p, key):   # an empty cushion
    x, y, s, h = p['x'], p['y'], p['s'], p['h']; D.extend([box((x, y, .03), (s, s, .06), SN, .008), box((x, y, .06+(h-.12)/2), (s-.05, s-.05, h-.12), WD, .006, swap=True), box((x, y, h-.045), (s+.02, s+.02, .036), SN, .008), box((x, y, h-.012), (s-.06, s-.06, .046), VE, .020, 4)]); card(V3(x, y-s/2+.022, h*.66), (1, 0, 0), (0, -1, 0), .27, .27*152/278, key); D.append(lathe([(.062, 0), (.060, .0012), (0, .0016)], (x, y, h+.0095), RD, 28))
def ring(q, r2=.13):   # keep back
    U = ART['hazard']; n = 60; o = V3(q['x'], q['y'], .0012)
    for i in range(n): a, b = i/n*TAU, (i+1)/n*TAU; k = (i % 6)/6; m = k+1/6; P_ = lambda t, r: o+V3(math.cos(t)*r, math.sin(t)*r, 0); D.append(poly([P_(a, q['r']), P_(a, q['r']+r2), P_(b, q['r']+r2), P_(b, q['r'])], (0, 0, 1), PR, .8, [(U[0]+(U[2]-U[0])*k, U[1]), (U[0]+(U[2]-U[0])*k, U[3]), (U[0]+(U[2]-U[0])*m, U[3]), (U[0]+(U[2]-U[0])*m, U[1])]))
def stick(q):   # you must be this tall
    x, y, h = q['x'], q['y'], q['h']; D.append(lathe([(.19, 0), (.19, .012), (.17, .022), (.07, .034), (.03, .05)], (x+.03, y, 0), BR, 32)); D.append(box((x+.012, y, .90), (.030, .36, 1.72), WD, .006, swap=True)); flat((x-.0045, y, .93), (0, -1, 0), (0, 0, 1), .30, .30*900/190, 'tall', n=(-1, 0, 0)); D.append(tube([(x+.045, y, .03), (x+.045, y, 1.76)], .016, BR, 12)); D.append(lathe([(0, .07), (.018, .055), (.028, .030), (.022, .008), (.016, 0)][::-1], (x+.045, y, 1.76), BR, 18))
    e = y-.16; slab([(0, -.050), (.30, -.036), (.30, -.085), (.46, 0), (.30, .085), (.30, .036), (0, .050)], (x-.012, e, h), (0, -1, 0), (0, 0, 1), .020, RD)
def staff():
    for i, x in enumerate((5.0, 5.68, 6.36, 7.04)): card(V3(x, -Y, 1.98), (-1, 0, 0), (0, 1, 0), .42, .42*250/200, 'staff%d' % (3-i), t=.016, mat=GO)
def night4():
    pl = {p['id']: p for p in L['plinths']}; pipe(L['pipe']); rack(L['rack']); [shield(q) for q in L['shields']]; tapestry(L['tapestry']); workbench(L['desks'][0]); mortar(L['mortar']); tower(pl['tower']); silk_bed(pl['bed']); ring(L['ring']); stick(L['stick']); staff()
    for s in L['signs']: stand(s)
    plinth_low(pl['armour'], 'label_armour', (-1, 0, 0), .28); [plinth_low(pl['suit%d' % i], 'label_suit%d' % i) for i in range(4)]; [gone(pl['stolen%d' % i], 'label_stolen%d' % i) for i in range(3)]
    # the box has the best seat in the house
    q = pl['box']; x, y, s, z = q['x'], q['y'], q['s'], q['h']; D.extend([box((x, y, .04), (s+.22, s+.22, .08), SN, .010), box((x, y, .10), (s+.10, s+.10, .040), GO, .008), box((x, y, .12+(z-.20)/2), (s-.06, s-.06, z-.20), MA, .008), box((x, y, z-.058), (s+.03, s+.03, .044), GO, .012), box((x, y, z-.019), (s-.03, s-.03, .050), VE, .022, 4)]); card(V3(x-s/2+.028, y, .44), (0, -1, 0), (-1, 0, 0), .32, .32*152/278, 'label_box')
    for a in (-1, 1):
        for b in (-1, 1): D.append(lathe([(0, -.05), (.009, -.045), (.007, -.012), (.010, -.004), (.006, .006), (0, .010)], (x+a*(s/2-.02), y+b*(s/2-.02), z-.034), GO, 10))
    drapes(X3, -1.30, 1.30, 0.02, 3.25); card(V3(X3-.27, 0, 2.62), (0, -1, 0), (-1, 0, 0), 1.72, 1.72*120/760, 'thebox', t=.014); card(V3(X1, 0, 4.085), (0, 1, 0), (-1, 0, 0), 1.5, 1.5*110/640, 'gifts', t=.012); card(V3(X2, 0, 4.085), (0, -1, 0), (1, 0, 0), 1.5, 1.5*110/640, 'armoury', t=.012)
def ghosts():   # what the game puts here itself: it throws its shadow in the bake, and is then left out
    if NIGHT != 4: return []
    o = []; f = lambda pr, c, k=1.: (lambda p: (p.v.__setitem__((slice(None), 0), (p.v[:, 0]-c[0])*k+c[0]), o.append(p)))(lathe(pr, c, ST, 20))
    for p in L['plinths']:
        if p['id'][:4] == 'suit':
            x, y, h = p['x'], p['y'], p['h']; [o.append(lathe([(.055, h), (.062, h+.30), (.060, h+.46), (.085, h+.80), (0, h+.86)], (x+s*.11, y, 0), ST, 14)) for s in (-1, 1)]; f([(.16, h+.72), (.15, h+.98), (.17, h+1.25), (.15, h+1.44), (.08, h+1.52), (.115, h+1.62), (.10, h+1.80), (0, h+1.86)], (x, y, 0), 1.25); [o.append(lathe([(.045, h+.70), (.055, h+1.10), (.075, h+1.36), (0, h+1.45)], (x+s*.25, y, 0), ST, 12)) for s in (-1, 1)]
    q = L['dragon']; o.append(lathe([(0, .10), (.52, .10), (.54, .30), (.54, 1.05), (.44, 1.30), (0, 1.42)], (q['x'], q['y'], 0), BK, 30)); return o
NIGHTS = {2: night2, 3: night3, 4: night4}
