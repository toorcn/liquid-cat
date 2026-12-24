"""The museum: built, lit and baked here, played in the browser.
blender -b --python blender/museum.py -- build | preview | bake <arch|props> | probes
NIGHT=2 in front of that works on the second night's museum instead."""
import bpy, sys, os, json, math, time
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..'); sys.path.insert(0, HERE)
from kit import *
import sdf, nights
NIGHT = int(os.environ.get('NIGHT', '1')); SUB = '' if NIGHT == 1 else f'n{NIGHT}'; WEB = os.path.join(ROOT, 'web')
L = json.load(open(os.path.join(ROOT, f'level{NIGHT if NIGHT > 1 else ""}.json'))); BUILD = os.path.join(ROOT, 'build', SUB); [os.makedirs(os.path.join(*d), exist_ok=True) for d in ((BUILD,), (WEB, 'data', SUB), (WEB, 'img', SUB))]; argv = sys.argv[sys.argv.index('--')+1:]
MATS = ['floor', 'wallpaper', 'wood', 'plaster', 'brass', 'plinth', 'leather', 'velvet', 'iron', 'marble', 'steel', 'print', 'lens', 'exit', 'black', 'stone', 'gold', 'red']
I = {m: i for i, m in enumerate(MATS)}
FL, WP, WD, PL, BR, PT, LE, VE, IR, MA, ST, PR, LN, EX, BK, SN, GO, RD = range(len(MATS))
H, X0, X1, X2, X3, Y = L['height'], L['west']['x'][0], L['west']['x'][1], L['east']['x'][0], L['east']['x'][1], L['west']['y'][1]
A, D, P = [], [], []   # architecture, detail props

def orient(p, want):
    n, a = p.face_normals()
    if ((n*np.broadcast_to(want, n.shape)).sum(1)*a).sum() < 0: p.f = [x[::-1] for x in p.f]; p.uv0 = [u[::-1] for u in p.uv0]; p.uv2 = [u[::-1] for u in p.uv2]
    return p

def architecture():
    dr, ar, sp = L.get('drain'), L['arch']['y'], L['arch']['spring']
    # floor with a round hole for the drain
    if dr:
        c = np.array([dr['x'], dr['y']]); n = 48; ring = [c+dr['r']*np.array([math.cos(2*math.pi*i/n), math.sin(2*math.pi*i/n)]) for i in range(n)]
        sq = [c+.5*np.array(k) for k in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; v = [(*q, 0) for q in ring]+[(*q, 0) for q in sq]; f = []
        for s in range(4):
            a = [(n//8+s*n//4+i) % n for i in range(n//4+1)]; f.append((n+s, n+(s+1) % 4, *a[::-1]))
        xs, ys = [X0, c[0]-.5, c[0]+.5, X3], [-Y, c[1]-.5, c[1]+.5, Y]; b = len(v); v += [(x, y, 0) for y in ys for x in xs]
        f += [(b+j*4+i, b+j*4+i+1, b+j*4+i+5, b+j*4+i+4) for j in range(3) for i in range(3) if (i, j) != (1, 1)]
        uv = [np.array([v[i][:2] for i in q]) for q in f]; A.append(orient(Part(v, f, FL, uv, uv, density=1.55), (0, 0, 1)))
        A.append(orient(lathe([(dr['r'], 0), (dr['r'], -dr['depth']), (0, -dr['depth'])], (*c, 0), IR, 32, density=.5), 0*c[0]+np.array((0, 0, 1))))
    else: A.append(poly([(X0, -Y, 0), (X3, -Y, 0), (X3, Y, 0), (X0, Y, 0)], (0, 0, 1), FL, 1.55))
    # mouldings
    low = [(.045, 0), (.045, .15), (.038, .165), (.028, .172), (.02, .19), (.02, .86), (.035, .875), (.055, .885), (.062, .905), (.055, .925), (.03, .94), (0, .95)]
    lm = [SN]*4+[WD]*7
    up = [(0, 3.75), (.02, 3.76), (.035, 3.79), (.02, 3.83), (0, 3.84), (0, 4.33), (.03, 4.35), (.035, 4.42), (.07, 4.44), (.09, 4.5), (.16, 4.58), (.25, 4.63), (.27, 4.7), (.33, 4.72), (.33, H)]
    um = [GO]*4+[PL]*10; vl = L.get('vault'); e = ar+.17; dx, dw = L['door']['x'], L['door']['w']/2+.13
    for path in ([(X1, e), (X1, Y), (X0, Y), (X0, -Y), (dx-dw, -Y)], [(dx+dw, -Y), (X1, -Y), (X1, -e)], *([[(X2, -e), (X2, -Y), (X3, -Y), (X3, Y), (X2, Y), (X2, e)]] if not vl else [[(X2, -e), (X2, -Y), (X3, -Y), (X3, -vl['half'])], [(X3, vl['half']), (X3, Y), (X2, Y), (X2, e)]])): A.append(sweep(path, low, lm, density=1.1))
    for path in ([(X0, -Y), (X1, -Y), (X1, Y), (X0, Y)], [(X2, -Y), (X3, -Y), (X3, Y), (X2, Y)]): A.append(sweep(path, up, um, True, density=.7))
    # wallpaper
    a, b = .95, 3.75; vt = L.get('vent'); y0, y1, (z0, z1) = (vt['y']-vt['w']/2, vt['y']+vt['w']/2, vt['z']) if vt else (0, 0, (0, 0)); dh = L['door']['h']+.13
    rect = lambda ax, k, u0, u1, w0, w1, n: poly([(k, u, w) if ax == 'x' else (u, k, w) for u, w in ((u0, w0), (u1, w0), (u1, w1), (u0, w1))], n, WP)
    A.extend([rect('y', Y, X0, X1, a, b, (0, -1, 0)), rect('y', Y, X2, X3, a, b, (0, -1, 0)), rect('y', -Y, X2, X3, a, b, (0, 1, 0))])
    A.extend([rect('x', X3, -Y, Y, a, b, (-1, 0, 0))] if not vl else [rect('x', X3, -Y, -vl['half'], a, b, (-1, 0, 0)), rect('x', X3, vl['half'], Y, a, b, (-1, 0, 0)), rect('x', X3, -vl['half'], vl['half'], vl['top'], b, (-1, 0, 0))])
    A.extend([rect('x', X0, -Y, Y, a, b, (1, 0, 0))] if not vt else [rect('x', X0, -Y, Y, a, z0, (1, 0, 0)), rect('x', X0, -Y, Y, z1, b, (1, 0, 0)), rect('x', X0, -Y, y0, z0, z1, (1, 0, 0)), rect('x', X0, y1, Y, z0, z1, (1, 0, 0))])
    A.append(poly([(x, -Y, z) for x, z in ((X0, a), (dx-dw, a), (dx-dw, dh), (dx+dw, dh), (dx+dw, a), (X1, a), (X1, b), (X0, b))], (0, 1, 0), WP))
    arc = [(math.cos(t), math.sin(t)) for t in np.linspace(0, math.pi, 41)]
    for x, n in ((X1, (-1, 0, 0)), (X2, (1, 0, 0))):
        A.append(poly([(x, y, z) for y, z in [(Y, a), (e, a)]+[(e*q, sp+e*r) for q, r in arc]+[(-e, a), (-Y, a), (-Y, b), (Y, b)]], n, WP))
        path = [(x, ar, z) for z in np.linspace(0, sp, 6)]+[(x, ar*q, sp+ar*r) for q, r in arc[1:-1]]+[(x, -ar, z) for z in np.linspace(sp, 0, 6)]
        out = [(0, 1, 0)]*6+[(0, q, r) for q, r in arc[1:-1]]+[(0, -1, 0)]*6
        A.append(ribbon(path, out, n, [(0, -.03), (0, .03), (.025, .045), (.045, .03), (.115, .03), (.135, .055), (.155, .055), (.17, .02), (.17, -.06)], MA, density=1.2))
        A.append(box((x+n[0]*.035, 0, sp+ar+.09), (.09, .2, .26), MA, .012, taper=1.25))
    pts = [(ar, z) for z in np.linspace(0, sp, 6)]+[(ar*q, sp+ar*r) for q, r in arc[1:-1]]+[(-ar, z) for z in np.linspace(sp, 0, 6)]
    v = [(x, *p) for p in pts for x in (X1-.0, X2)]; f = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(pts)-1)]; S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(pts), axis=0), axis=1))]
    uv = [np.array([(S[i], 0), (S[i], .5), (S[i+1], .5), (S[i+1], 0)]) for i in range(len(pts)-1)]; q = Part(v, f, MA, uv, uv, density=1.2)
    A.append(orient(q, np.array([(0, -sum(pts[i][0] for i in (k, k+1)), sp*.5-(pts[k][1]+pts[k+1][1])/2) for k in range(len(f))])))
    # raised wainscot panels
    def panels(o, u, n, ln):
        k = max(1, round(ln/1.08)); w = ln/k
        for i in range(k):
            c = np.array(o)+np.array(u)*(w*(i+.5)); c[2] = .525; c = c+np.array(n)*.02; pw = w-.17
            A.append(frame(c, u, (0, 0, 1), n, pw, .50, [(0, 0), (.004, .012), (.014, .018), (.026, .012), (.032, .001)], WD, 1.1))
            A.append(frame(c, u, (0, 0, 1), n, pw-.12, .38, [(0, 0), (.03, .012)], WD, 1.1)); q = np.array(u)*(pw/2-.09); h = np.array((0, 0, .16)); m = c+np.array(n)*.012
            A.append(poly([m-q-h, m+q-h, m+q+h, m-q+h], n, WD, 1.1)); A[-1].uv0 = [x[:, ::-1] for x in A[-1].uv0]
    panels((X0+.05, Y, 0), (1, 0, 0), (0, -1, 0), X1-X0-.1); panels((X0, -Y+.05, 0), (0, 1, 0), (1, 0, 0), 2*Y-.1); panels((dx+dw+.02, -Y, 0), (1, 0, 0), (0, 1, 0), X1-dx-dw-.07); panels((X0+.05, -Y, 0), (1, 0, 0), (0, 1, 0), dx-dw-X0-.07)
    for x, n in ((X1, -1), (X2, 1)): panels((x, e+.02, 0), (0, 1, 0), (n, 0, 0), Y-e-.07); panels((x, -Y+.05, 0), (0, 1, 0), (n, 0, 0), Y-e-.07)
    panels((X2+.05, Y, 0), (1, 0, 0), (0, -1, 0), X3-X2-.1); panels((X2+.05, -Y, 0), (1, 0, 0), (0, 1, 0), X3-X2-.1)
    if not vl: panels((X3, -Y+.05, 0), (0, 1, 0), (-1, 0, 0), 2*Y-.1)
    else: panels((X3, -Y+.05, 0), (0, 1, 0), (-1, 0, 0), Y-vl['half']-.07); panels((X3, vl['half']+.02, 0), (0, 1, 0), (-1, 0, 0), Y-vl['half']-.07); nights.vault_wall()
    # ceilings, lanterns and glazing bars
    for (x0, x1), s in (((X0, X1), L['skylights'][0]), ((X2, X3), L['skylights'][1])):
        o = [(x0+.33, -Y+.33), (x1-.33, -Y+.33), (x1-.33, Y-.33), (x0+.33, Y-.33)]; i = [(s['x'][a], s['y'][b]) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]
        for k in range(4): j = (k+1) % 4; A.append(poly([(*o[k], H), (*o[j], H), (*i[j], H), (*i[k], H)], (0, 0, -1), PL, .5))
        cx, cy, w, h = sum(s['x'])/2, sum(s['y'])/2, s['x'][1]-s['x'][0], s['y'][1]-s['y'][0]; T = H+L['lantern']
        A.append(frame((cx, cy, H), (0, 1, 0), (1, 0, 0), (0, 0, -1), h+.36, w+.36, [(0, 0), (.01, .035), (.05, .05), (.09, .03), (.14, .035), (.18, 0)], PL, .7))
        A.append(frame((cx, cy, H), (0, 1, 0), (1, 0, 0), (0, 0, -1), 5.9, x1-x0-1.7, [(0, 0), (.008, .025), (.03, .032), (.05, .012), (.06, 0)], GO, .6))
        for k in range(4): j = (k+1) % 4; m = np.array([cx-(i[k][0]+i[j][0])/2, cy-(i[k][1]+i[j][1])/2, 0]); A.append(poly([(*i[k], H), (*i[j], H), (*i[j], T), (*i[k], T)], m, PL, .7))
        for k in range(s['nx']+1): D.append(box((s['x'][0]+w*k/s['nx'], cy, T), (.045 if k % 3 else .075, h, .09), IR, density=.4))
        for k in range(s['ny']+1): D.append(box((cx, s['y'][0]+h*k/s['ny'], T+.005), (w, .045, .085), IR, density=.4))

def picture(p):
    n = (0, -1, 0) if p['wall'] == 'N' else (0, 1, 0); u = (1, 0, 0) if n[1] < 0 else (-1, 0, 0); u = (-u[0], 0, 0) if False else u
    y = Y if p['wall'] == 'N' else -Y; o = np.array((p['x'], y, p['z'])); w, h = p['w'], p['h']; u = np.array((1, 0, 0) if n[1] < 0 else (-1, 0, 0), 'f8')
    D.append(frame(o, u, (0, 0, 1), n, w+.3, h+.3, [(0, 0), (0, .035), (.012, .05), (.03, .055), (.045, .045), (.06, .06), (.085, .075), (.11, .062), (.125, .04), (.14, .036), (.15, .02)], GO, 1.2))
    q = u*w/2; v = np.array((0, 0, h/2)); m = o+np.array(n)*.02; U = ART[p['art']]
    D.append(poly([m-q-v, m+q-v, m+q+v, m-q+v], n, PR, 1.0, [(U[0], U[1]), (U[2], U[1]), (U[2], U[3]), (U[0], U[3])]))
    m = o+u*(w/2+.36)+np.array((0, 0, -.45)); m[1] = y; card(m, u, n, .2, .13, 'label%d' % p['art'] if NIGHT == 1 else 'label_'+p['art'])

def card(m, u, n, w, h, key, up=(0, 0, 1), t=.008, mat=BR):
    u, n, up = np.array(u, 'f8'), np.array(n, 'f8'), np.array(up, 'f8'); U = ART[key]; a, b = u*w/2, up*h/2; q = m+n*t
    if np.dot(np.cross(u, up), n) < 0: U = (U[2], U[1], U[0], U[3])   # whichever way round it was asked for, the picture reads left to right
    D.append(frame(m, u, up, n, w+.014, h+.014, [(0, 0), (0, t), (.007, t)], mat)); D.append(poly([q-a-b, q+a-b, q+a+b, q-a+b], n, PR, 1.0, [(U[0], U[1]), (U[2], U[1]), (U[2], U[3]), (U[0], U[3])]))

def _atlas():
    S = 2048.; px = {2: (0, 0, 1024, 683), 3: (1024, 0, 1024, 683), 0: (0, 683, 525, 683), 4: (525, 683, 525, 683), 1: (1050, 683, 975, 683), 5: (0, 1366, 975, 682), 'sign': (975, 1366, 517, 682),
                     'exit': (1492, 1366, 556, 226), **{'label%d' % i: (1492+278*(i % 2), 1592+152*(i//2), 278, 152) for i in range(6)}}
    e = .5; return {k: ((x+e)/S, 1-(y+h-e)/S, (x+w-e)/S, 1-(y+e)/S) for k, (x, y, w, h) in px.items()}
ART = _atlas() if NIGHT == 1 else json.load(open(os.path.join(ROOT, 'blender', f'atlas{NIGHT}.json')))

def props():
    for p in L['paintings']: nights.shredded(p) if p.get('shred') else picture(p)
    for q in L['plinths']:
        x, y, s, h = q['x'], q['y'], q['s'], q['h']
        if q.get('own') or q['id'] in ('hand', 'console', 'lunch'): continue
        if q['id'] == 'statue':
            D.extend([box((x, y, .07), (s+.24, s+.24, .14), SN, .012), box((x, y, .14+(h-.2)/2), (s, s, h-.2), SN, .01), box((x, y, h-.03), (s+.1, s+.1, .06), SN, .014), box((x, y, .165), (s+.03, s+.03, .025), BR, .006)])
        elif q['id'] == 'case':
            D.extend([box((x, y, .05), (s+.08, s+.08, .1), SN, .01), box((x, y, h/2+.03), (s-.04, s-.04, h-.12), WD, .006, swap=True), box((x, y, h-.025), (s+.04, s+.04, .05), SN, .012), box((x, y, .11), (s, s, .018), BR, .004), box((x, y, h-.06), (s, s, .018), BR, .004)])
            for n in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)):
                n = np.array(n, 'f8'); u = np.cross((0, 0, 1), n); D.append(frame(np.array((x, y, .48))+n*(s/2-.02), u, (0, 0, 1), n, s-.2, .56, [(0, 0), (.004, .01), (.014, .014), (.024, .008), (.028, .001)], WD))
        elif q['id'] == 'scale':
            D.extend([box((x, y, .04), (s-.06, s-.06, .08), SN, .008), box((x, y, h/2+.02), (s-.03, s-.03, h-.12), WD, .008, swap=True), box((x, y, h-.02), (s+.04, s+.04, .04), WD, .01), box((x, y, h-.045), (s+.01, s+.01, .012), BR, .003)])
            for n in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)):
                n = np.array(n, 'f8'); u = np.cross((0, 0, 1), n)
                for z in (.22, .46): D.append(frame(np.array((x, y, z))+n*(s/2-.015), u, (0, 0, 1), n, s-.14, .2, [(0, 0), (.003, .008), (.012, .011), (.02, .006), (.024, .001)], WD))
                if n[1] < 0 or n[0] < 0:
                    for z in (.22, .46): D.append(lathe([(0, .034), (.009, .032), (.013, .024), (.008, .012), (.006, .0)][::-1], np.array((x, y, z))+n*(s/2-.015), BR, 16, Vector((0, 0, 1)).rotation_difference(Vector(n)).to_matrix()))
        else:
            D.extend([box((x, y, .02), (s-.05, s-.05, .04), BK), box((x, y, .04+(h-.065)/2), (s-.012, s-.012, h-.065), PT, .005), box((x, y, h-.0125), (s, s, .025), PT, .005)])
            if q['id'] != 'x': n = np.array((0, -1. if y > 0 else 1., 0)); u = np.cross((0, 0, 1), n); card(np.array((x, y, h*.66))+n*(s/2-.006), u, n, .17, .11, 'label%d' % (q['vase'] % 6) if NIGHT == 1 else 'label_vase')
    for b in L['benches']:
        x, y, w, d, h = (b[k] for k in 'xywdh'); nx, ny = 88, 30; g = lambda i, n, t: -t/2+t*i/n; v, top = [], .1
        def z(px, py):
            ex, ey = 1-(abs(px)/(w/2))**10, 1-(abs(py)/(d/2))**6; q = 0.0
            for ox, oy in ((0, 0), (.145, .1)):
                a, c = (px+ox+.0725) % .29-.145, (py+oy+.05) % .2-.1; q += math.exp(-(a*a+c*c)/.0009)*1.0+.25*math.exp(-min(abs(a*.2-c*.29), abs(a*.2+c*.29))**2/2.2e-6)*.6
            return h-.028*(1-max(ex, 0)**.5*max(ey, 0)**.5)-.016*min(q, 1.2)
        v = [(x+g(i, nx, w), y+g(j, ny, d), z(g(i, nx, w), g(j, ny, d))) for j in range(ny+1) for i in range(nx+1)]; f = [(j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]
        uv = [np.array([v[i][:2] for i in q]) for q in f]; D.append(Part(v, f, LE, uv, uv, density=1.2, smooth=70)); D.append(box((x, y, h-.085), (w, d, .115), LE, .02)); D.append(box((x, y, h-.155), (w-.06, d-.06, .04), WD, .006))
        for a in (-1, 1):
            for c in (-1, 1): D.append(box((x+a*(w/2-.1), y+c*(d/2-.09), (h-.17)/2), (.05, .05, h-.17), WD, .006, swap=True, rot=None)); D.append(box((x+a*(w/2-.1), y+c*(d/2-.09), .012), (.056, .056, .024), BR, .003))
        D.append(box((x, y, .1), (w-.2, .028, .03), WD, .004))
    if 'stanchions' in L:
        s = L['stanchions']; c4 = [(s['cx']+a*s['r'], s['cy']+b*s['r']) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; h = s['h']
        for x, y in c4:
            D.append(lathe([(.155, 0), (.155, .012), (.14, .022), (.09, .032), (.035, .05), (.02, .07), (.0175, .1), (.0175, h-.1), (.026, h-.095), (.028, h-.05), (.02, h-.04), (.018, h-.03), (.032, h-.012), (.036, h+.012), (.028, h+.038), (0, h+.052)], (x, y, 0), BR, 28))
        for i in range(4):
            a, b = np.array((*c4[i], h-.075)), np.array((*c4[(i+1) % 4], h-.075)); t = np.linspace(0, 1, 34); q = a+(b-a)*t[:, None]; q[:, 2] -= .30*(1-(2*t-1)**2); D.append(tube(q, .019, VE, 10))
            for e, k in ((a, 1), (b, -1)): m = (b-a)/np.linalg.norm(b-a)*k; D.append(tube([e+m*.02, e+m*.05-np.array((0, 0, .02)), e+m*.08-np.array((0, 0, .05))], .024, BR, 12))
    # vent, drain, mouse hole
    if 'vent' in L:
        v = L['vent']; y, (z0, z1), w = v['y'], v['z'], v['w']; zc, hh = (z0+z1)/2, z1-z0
        D.append(frame((X0, y, zc), (0, 1, 0), (0, 0, 1), (1, 0, 0), w+.14, hh+.14, [(0, 0), (.004, .018), (.012, .024), (.055, .024), (.066, .012), (.07, -.05)], ST, 1.3)); k = int(hh/v['pitch'])
        for i in range(k): D.append(box((X0-.012, y, z0+(i+.5)*hh/k), (.05, w, v['slat']*.55), ST, .002, 1, Matrix.Rotation(.45, 3, 'Y')))
        for a in (-1, 1): D.append(box((X0-.012, y+a*w/6, zc), (.012, .012, hh), ST))
        for a in (-1, 1):
            for b in (-1, 1): D.append(lathe([(0, .006), (.007, .004), (.009, 0)][::-1], (X0+.024, y+a*(w/2+.035), zc+b*(hh/2+.035)), ST, 10, Matrix.Rotation(math.pi/2, 3, 'Y')))
        dp = v['depth']; q = lambda pts, n: A.append(poly(pts, n, ST, .5)); a, b, c, d = y-w/2, y+w/2, z0, z1
        q([(X0, a, c), (X0, b, c), (X0-dp, b, c), (X0-dp, a, c)], (0, 0, 1)); q([(X0, a, d), (X0, b, d), (X0-dp, b, d), (X0-dp, a, d)], (0, 0, -1)); q([(X0, a, c), (X0, a, d), (X0-dp, a, d), (X0-dp, a, c)], (0, 1, 0)); q([(X0, b, c), (X0, b, d), (X0-dp, b, d), (X0-dp, b, c)], (0, -1, 0)); q([(X0-dp, a, c), (X0-dp, b, c), (X0-dp, b, d), (X0-dp, a, d)], (1, 0, 0))
    if 'drain' in L:
        d = L['drain']; r = d['r']; D.append(lathe([(r-.012, -.03), (r-.012, .004), (r-.004, .008), (r+.03, .008), (r+.036, 0)][::-1], (d['x'], d['y'], 0), BR, 56))
        for i in range(d['bars']): o = -r+2*r*(i+.5)/d['bars']; ln = 2*math.sqrt(max(r*r-o*o, 0)); D.append(box((d['x']+o, d['y'], -.004), (.011, ln, .016), BR, .002, 1))
        D.append(box((d['x'], d['y'], -.006), (2*r, .012, .014), BR, .002, 1))
    if 'mousehole' in L:
        m = L['mousehole']; x, w, h = m['x'], m['w'], m['h']; arc = [(x+w/2*math.cos(t), h-w/2+w/2*math.sin(t)) for t in np.linspace(0, math.pi, 17)]; yy = Y-.0465
        D.append(poly([(x+w/2, yy, 0)]+[(a, yy, b) for a, b in arc]+[(x-w/2, yy, 0)], (0, -1, 0), BK, .5))
        D.append(ribbon([(x+w/2, yy, 0)]+[(a, yy, b) for a, b in arc]+[(x-w/2, yy, 0)], [(1, 0, 0)]+[(math.cos(t), 0, math.sin(t)) for t in np.linspace(0, math.pi, 17)]+[(-1, 0, 0)], (0, -1, 0), [(-.002, 0), (-.002, .012), (.018, .012), (.022, 0)], WD))
    # locked double door
    g = L['door']; x, w, h, gap = g['x'], g['w'], g['h'], g.get('gap', 0); pt = [(x-w/2, -Y, z) for z in np.linspace(0, h, 5)]+[(x+w/2, -Y, z) for z in np.linspace(h, 0, 5)]; o = [(-1, 0, 0)]*4+[(-1, 0, 1), (1, 0, 1)]+[(1, 0, 0)]*4
    A.append(poly([(x-w/2, -Y, .0005), (x+w/2, -Y, .0005), (x+w/2, -Y-.08, .0005), (x-w/2, -Y-.08, .0005)], (0, 0, 1), SN, .5)); A.append(poly([(x-w/2, -Y, h), (x+w/2, -Y, h), (x+w/2, -Y-.08, h), (x-w/2, -Y-.08, h)], (0, 0, -1), WD, .5))
    A.append(ribbon(pt, o, (0, 1, 0), [(0, -.08), (0, .03), (.02, .045), (.035, .03), (.09, .03), (.11, .05), (.125, .05), (.13, .04), (.13, -.06)], WD, 1.1, smooth=30)); gap or A.append(poly([(x-w/2, -Y-.05, 0), (x+w/2, -Y-.05, 0), (x+w/2, -Y-.05, h), (x-w/2, -Y-.05, h)], (0, 1, 0), WD)); gap and A.extend([poly([(x-w/2, -Y-.08, .0005), (x+w/2, -Y-.08, .0005), (x+w/2, -Y-.9, .0005), (x-w/2, -Y-.9, .0005)], (0, 0, 1), SN, .5), poly([(x-w/2, -Y-.05, gap), (x+w/2, -Y-.05, gap), (x+w/2, -Y-.05, h), (x-w/2, -Y-.05, h)], (0, 1, 0), WD), poly([(x-w/2, -Y-.005, gap), (x+w/2, -Y-.005, gap), (x+w/2, -Y-.055, gap), (x-w/2, -Y-.055, gap)], (0, 0, -1), WD)])
    for s in (-1, 1):
        cx = x+s*w/4; D.append(box((cx, -Y-.03, h/2+gap/2), (w/2-.006, .05, h-.01-gap), WD, .004, swap=True))
        for z, k in ((.5, .72), (1.28, .56), (1.95, .56)): D.append(frame((cx, -Y-.005, z), (-1, 0, 0), (0, 0, 1), (0, 1, 0), w/2-.2, k, [(0, 0), (.005, .012), (.018, .016), (.03, .008), (.06, .002), (.09, .012)], WD)); D.append(poly([(cx+a*(w/4-.19), -Y+.007, z+b*(k/2-.09)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (0, 1, 0), WD))
        hx = x+s*.07; D.append(tube([(hx, -Y-.0, .92), (hx, -Y+.055, .93), (hx, -Y+.06, .97), (hx, -Y+.06, 1.25), (hx, -Y+.055, 1.29), (hx, -Y, 1.30)], .011, BR, 12)); D.append(box((hx, -Y-.003, 1.11), (.05, .01, .46), BR, .003))
    D.append(box((x, -Y+.03, 2.72), (.46, .05, .2), IR, .006)); U = ART['exit']; D.append(poly([(x+.215, -Y+.0565, 2.635), (x-.215, -Y+.0565, 2.635), (x-.215, -Y+.0565, 2.805), (x+.215, -Y+.0565, 2.805)], (0, 1, 0), EX, 1, [(U[0], U[1]), (U[2], U[1]), (U[2], U[3]), (U[0], U[3])]))
    # the sign: no liquids beyond this point
    if 'sign' not in L:
        m = np.array((-2.05, 1.02, .98)); t = math.radians(14); n = np.array((-math.cos(t), 0, math.sin(t))); up = np.array((math.sin(t), 0, math.cos(t))); D.append(lathe([(.15, 0), (.15, .012), (.13, .022), (.05, .034), (.017, .05), (.0125, .08), (.0125, .82)], (-1.98, 1.02, 0), BR, 28)); card(m, (0, -1, 0), n, .44, .58, 'sign', up, .012)
        D.append(orient(poly([m+np.array((0, a*.227, 0))+up*b*.297-n*.002 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], -n, BR), -n))
    # lamps, cameras, extinguisher
    for s in L['spots']:
        a, b = np.array(s['at']), np.array(s['to']); d = (b-a)/np.linalg.norm(b-a); R = Vector((0, 0, 1)).rotation_difference(Vector(d)).to_matrix(); q = a-d*.03
        D.append(lathe([(0, -.17), (.035, -.17), (.05, -.15), (.055, -.02), (.055, .0), (.047, .0), (.045, -.02)], q, IR, 20, R, .7)); D.append(orient(lathe([(0, -.018), (.0455, -.018)], q, LN, 20, R, .5), d)); D.append(tube([q-d*.1, (q-d*.1)*[1, 1, 0]+[0, 0, H]], .009, IR, 6, .5))
    for x, y, u in ((X0+.35, Y-.35, (1, -1)), (X3-.35, -Y+.35, (-1, 1))):
        d = Vector((u[0]*.7, u[1]*.7, -.45)).normalized(); R = Vector((0, 0, 1)).rotation_difference(d).to_matrix(); c = np.array((x, y, 4.05)); D.append(lathe([(0, -.1), (.045, -.1), (.05, -.09), (.05, .1), (.042, .11), (.03, .1), (0, .096)], c, PT, 20, R)); D.append(tube([c, c+[0, 0, .2], c*[1, 1, 0]+[0, 0, 4.36]], .014, PT, 8))
    e = (X1-.17, 3.72, .5); D.append(lathe([(0, 0), (.07, 0), (.08, .012), (.08, .36), (.07, .41), (.035, .44), (.02, .45), (.02, .5), (0, .5)], e, RD, 28)); D.append(box((e[0], e[1], .99), (.05, .03, .05), IR, .006)); D.append(box((e[0]-.03, e[1], 1.03), (.15, .022, .014), IR, .003)); D.append(tube([(e[0]-.02, e[1], 1.0), (e[0]-.09, e[1], .99), (e[0]-.105, e[1], .9), (e[0]-.095, e[1], .66)], .012, BK, 8))
    # the marble cat
    if NIGHT > 1: nights.NIGHTS[NIGHT]()
    if any(p['id'] == 'statue' for p in L['plinths']):
        b = sdf.Body(); K = 1.32
        b.ball((-.17, 0, .20), (.24, .19, .21), k=.05).limb([(-.14, 0, .28), (-.03, 0, .50), (.05, 0, .63), (.065, 0, .78)], [.185, .15, .128, .078], k=.08, smooth=5)
        for s in (-1, 1):
            b.ball((-.08, .135*s, .175), (.175, .08, .16), k=.05, R=sdf.rot('y', -.35)).ball((.09, .15*s, .034), (.125, .044, .036), k=.03)
            b.limb([(.10, .072*s, .56), (.145, .068*s, .30), (.15, .066*s, .07)], [.066, .043, .035], k=.045, smooth=4).ball((.185, .067*s, .03), (.064, .042, .032), k=.025)
            for t in (-1, 0, 1): b.ball((.236, .067*s+t*.021, .026), (.018, .0125, .02), k=.012)
        b.ball((.10, 0, .905), (.108, .112, .097), k=.05).ball((.178, 0, .872), (.052, .05, .04), k=.035).ball((.215, 0, .885), (.016, .02, .013), k=.018)
        for s in (-1, 1):
            b.ball((.10, .072*s, .876), (.072, .05, .055), k=.03).ball((.194, .02*s, .862), (.03, .026, .024), k=.012)
            b.ball((.165, .046*s, .92), (.028, .03, .021), k=.012, R=sdf.rot('z', .45*s)); b.carve((.196, .055*s, .921), (.012, .022, .009), k=.006, R=sdf.rot('z', .5*s))
            b.limb([(.07, .070*s, .955), (.062, .090*s, 1.03), (.058, .102*s, 1.082)], [.048, .027, .005], k=.03); b.carve((.112, .086*s, 1.012), (.032, .027, .05), k=.014, R=sdf.rot('x', -.25*s))
        b.limb([(-.36, 0, .07), (-.33, -.17, .05), (-.15, -.255, .042), (.06, -.255, .04), (.2, -.21, .036), (.27, -.12, .032)], [.05, .042, .038, .035, .033, .026], k=.03, smooth=5)
        b.eval(.0062); V, F = b.mesh(.0); q = next(k for k in L['plinths'] if k['id'] == 'statue'); np.savez(os.path.join(BUILD, 'statue.npz'), v=V, f=np.array([list(f)+[-1]*(4-len(f)) for f in F]))
        c = np.array((q['x']+.03, q['y'], q['h'])); D.append(('statue', V*K*[-1, -1, 1]+c, F, MA))
        t = np.linspace(0, 2*math.pi, 41); D.append(tube(np.stack([c[0]-K*(.066+.09*np.cos(t)), c[1]+K*.088*np.sin(t), c[2]+K*(.735-.02*np.cos(t))], 1), .014, BR, 8)); D.append(lathe([(0, -.03), (.02, -.022), (.026, 0), (.02, .022), (0, .03)], (c[0]-K*.165, c[1], c[2]+K*.69), BR, 20))
        t = np.linspace(0, 2*math.pi, 25); D.append(tube(np.stack([c[0]-K*.066+0*t, c[1]-K*(.118+.02*np.cos(t)), c[2]+K*(1.0+.024*np.sin(t))], 1), .005, BR, 8))

def materials():
    C = dict(floor=(.42, .41, .37), wallpaper=(.040, .135, .128), wood=(.120, .058, .030), plaster=(.62, .58, .50), brass=(.80, .55, .24), plinth=(.72, .69, .63), leather=(.20, .055, .028), velvet=(.26, .012, .022), iron=(.03, .03, .032), marble=(.78, .75, .70), steel=(.46, .47, .48), print=(.3, .25, .18), lens=(1, .8, .55), exit=(.05, .8, .35), black=(.004,)*3, stone=(.030, .055, .045), gold=(.83, .58, .22), red=(.45, .02, .015)); C.update(L.get('tint', {})); C['wallpaper'] = L.get('paper', C['wallpaper'])
    Rg = dict(floor=.12, wallpaper=.62, wood=.34, plaster=.8, brass=.28, plinth=.45, leather=.42, velvet=.9, iron=.4, marble=.2, steel=.38, print=.5, black=1, stone=.18, gold=.36, red=.25); out = []
    for m in MATS:
        k = bpy.data.materials.new(m); k.use_nodes = True; t = k.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); q = b.inputs
        q['Base Color'].default_value = (*C[m], 1); q['Roughness'].default_value = Rg.get(m, .5); q['Metallic'].default_value = float(m in ('brass', 'gold', 'steel'))
        if m in ('lens', 'exit'): q['Emission Color'].default_value = (*C[m], 1); q['Emission Strength'].default_value = 60 if m == 'lens' else 3
        if m == 'lens':   # lamps glow to the eye and in reflections, the real light comes from the spots
            p = t.nodes.new('ShaderNodeLightPath'); q2 = t.nodes.new('ShaderNodeMath'); q2.operation = 'MULTIPLY_ADD'; q2.inputs[1].default_value = -60; q2.inputs[2].default_value = 60
            t.links.new(next(o for o in p.outputs if o.name == 'Is Diffuse Ray'), q2.inputs[0]); t.links.new(q2.outputs[0], q['Emission Strength']); k.cycles.emission_sampling = 'NONE'
        if m == 'floor':
            u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; c = t.nodes.new('ShaderNodeTexChecker'); c.inputs['Scale'].default_value = 1/.75; c.inputs['Color1'].default_value = (.66, .62, .54, 1); c.inputs['Color2'].default_value = (*L.get('dark', (.026, .06, .048)), 1); c.inputs['Color1'].default_value = (*L.get('pale', (.66, .62, .54)), 1); t.links.new(u.outputs[0], c.inputs['Vector']); t.links.new(c.outputs[0], q['Base Color'])
        if m in ('print', 'exit') and os.path.exists(f'{WEB}/img/{SUB}/print.webp'):
            u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{WEB}/img/{SUB}/print.webp'); t.links.new(u.outputs[0], i.inputs['Vector']); t.links.new(i.outputs[0], q['Base Color']); m == 'exit' and t.links.new(i.outputs[0], q['Emission Color'])
        n = t.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; out.append(k)
    return out

def lights(S):
    for i, s in enumerate(L['spots']):
        l = bpy.data.lights.new('spot%d' % i, 'SPOT'); l.energy = s['power']; l.spot_size = math.radians(s['deg']); l.spot_blend = .55; l.shadow_soft_size = .04; l.color = s['color']
        o = bpy.data.objects.new(l.name, l); S.collection.objects.link(o); a, b = Vector(s['at']), Vector(s['to']); o.location = a; o.rotation_euler = (b-a).to_track_quat('-Z', 'Y').to_euler()
    m = L['moon']; l = bpy.data.lights.new('moon', 'SUN'); l.energy = m['strength']; l.color = m['color']; l.angle = math.radians(.9); o = bpy.data.objects.new('moon', l); S.collection.objects.link(o); o.rotation_euler = Vector(m['dir']).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('night'); S.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (.10, .19, .42, 1); b.inputs[1].default_value = 2.4
    w.cycles_visibility.diffuse = False   # sky light comes in through area lamps in the lanterns instead, which is far less noisy
    for s in L['skylights']:
        a, b = s['x'][1]-s['x'][0], s['y'][1]-s['y'][0]; l = bpy.data.lights.new('sky', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = a, b; l.energy = 4*a*b*2.4; l.color = (.10, .19, .42)
        o = bpy.data.objects.new('sky', l); S.collection.objects.link(o); o.location = (sum(s['x'])/2, sum(s['y'])/2, H+L['lantern']-.06); o.visible_camera = o.visible_glossy = False
    if L['door'].get('gap'):   # a street lamp, somewhere on the other side of the front door
        l = bpy.data.lights.new('street', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 1.4, .5; l.energy = 230; l.color = (1., .70, .36); o = bpy.data.objects.new('street', l); S.collection.objects.link(o); o.location = (L['door']['x'], -Y-.85, .42); o.rotation_euler = Vector((0, .93, -.36)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = o.visible_glossy = False
    # a black shell stops light leaking in behind the mouldings
    x0, x1, y1, z0, z1 = X0-1.5, L['vault']['x1']+.3 if 'vault' in L else X3+.5, Y+(1. if L['door'].get('gap') else .5), -.8, H+L['lantern']-.03; g = [[(x0, -y1, z0), (x1, -y1, z0), (x1, y1, z0), (x0, y1, z0)]]
    for a, b in (((x0, -y1), (x1, -y1)), ((x1, -y1), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, -y1))): g.append([(*a, z0), (*b, z0), (*b, z1), (*a, z1)])
    (a, b), (c, d) = L['skylights'][0]['x'], L['skylights'][1]['x']; e = L['skylights'][0]['y'][1]
    for u, v, p, q in ((x0, x1, e, y1), (x0, x1, -y1, -e), (x0, a, -e, e), (b, c, -e, e), (d, x1, -e, e)): g.append([(u, p, z1), (v, p, z1), (v, q, z1), (u, q, z1)])
    me = bpy.data.meshes.new('shell'); me.from_pydata([p for f in g for p in f], [], [tuple(range(i*4, i*4+4)) for i in range(len(g))]); me.materials.append(bpy.data.materials['black']); S.collection.objects.link(bpy.data.objects.new('shell', me))

def cycles(S, spp):
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.samples = spp; S.cycles.max_bounces = 7; S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 6; S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False

nights.lend(globals())
if argv[0] == 'build':
    t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; architecture(); props(); stone = [d for d in D if isinstance(d, tuple)]; D = [d for d in D if not isinstance(d, tuple)]
    # the statue is organic, so let Blender unwrap it, then pack it with everything else
    for st in stone:
        me = bpy.data.meshes.new('s'); me.from_pydata(st[1].tolist(), [], [list(f) for f in st[2]]); o = bpy.data.objects.new('s', me); S.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = st[4] if len(st) > 4 else .30; m = o.modifiers.new('m', 'SMOOTH'); m.iterations = 3; m.factor = .5; bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.modifier_apply(modifier='m')
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        me = o.data; V = np.array([v.co for v in me.vertices]); F = [tuple(p.vertices) for p in me.polygons]; U = np.empty(len(me.loops)*2, 'f4'); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2)
        a3 = sum(p.area for p in me.polygons); uv = [U[list(p.loop_indices)] for p in me.polygons]; a2 = sum(abs(np.cross(np.c_[u, 0*u[:, :1]], np.roll(np.c_[u, 0*u[:, :1]], -1, 0)).sum(0)[2])/2 for u in uv); k = math.sqrt(a3/a2); uv = [u*k for u in uv]
        key, par = {}, list(range(len(F)))
        def find(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for i, (f, u) in enumerate(zip(F, uv)):
            for v, q in zip(f, u):
                h = (v, round(q[0]*1e4), round(q[1]*1e4))
                if h in key: par[find(i)] = find(key[h])
                else: key[h] = i
        r = [find(i) for i in range(len(F))]; n = {x: j for j, x in enumerate(dict.fromkeys(r))}; bpy.data.objects.remove(o)
        D.append(Part(V, F, st[3], None, uv, [n[x] for x in r], density=1.0, smooth=80)); print(st[0], len(F), 'faces', len(n), 'charts')
    pack(A, 2048); pack(D, 2048); M = materials(); to_mesh('arch', A, M); to_mesh('props', D, M); G = nights.ghosts()
    if G: n = np.cumsum([0]+[len(p.v) for p in G]); me = bpy.data.meshes.new('ghosts'); me.from_pydata(np.concatenate([p.v for p in G]).tolist(), [], [tuple(int(i)+int(o) for i in f) for p, o in zip(G, n) for f in p.f]); [me.materials.append(k) for k in M]; me.polygons.foreach_set('material_index', [m for p in G for m in p.mat]); S.collection.objects.link(bpy.data.objects.new('ghosts', me))
    lights(S); cycles(S, 64)
    for o in S.objects: o.type == 'MESH' and print(o.name, len(o.data.polygons), 'faces')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD, 'museum.blend')); print('BUILT in', round(time.time()-t, 1), 's')

def camera(S, loc, at, fov=52):
    c = bpy.data.cameras.new('c'); c.angle = math.radians(fov); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.camera = o; return o

if argv[0] == 'preview':
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, 'museum.blend')); S = bpy.context.scene; cycles(S, int(argv[2]) if len(argv) > 2 else 48); S.cycles.use_denoising = True
    S.render.resolution_x, S.render.resolution_y = 1120, 630; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 1.1
    V = {'start': ((-6.2, -.9, .75), (-9, .95, 1.75)), 'west': ((-8.35, 1.5, .62), (0, -.1, 1.05)), 'east': ((1.15, -1.0, .8), (7.4, .35, 1.0)), 'back': ((-1.2, .2, 1.6), (-9, -1.4, .9)), 'scale': ((3.9, .9, 1.1), (2.0, 3.4, .75)), 'statue': ((5.9, -.75, 1.55), (8.0, .02, 1.45)), 'top': ((-4.6, -3.4, 4.3), (-3.6, 2.6, .4))}; V = L.get('views', V)
    for k in (argv[1].split(',') if len(argv) > 1 and argv[1] != 'all' else V):
        t = time.time(); camera(S, *V[k], 62); S.render.filepath = os.path.join(BUILD, f'preview_{k}.png'); bpy.ops.render.render(write_still=True); print('VIEW', k, round(time.time()-t, 1), 's', flush=True)

if argv[0] == 'bake':
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, 'museum.blend')); S = bpy.context.scene; cycles(S, int(argv[2])); S.cycles.use_adaptive_sampling = False; n = argv[1]; o = S.objects[n]; sz = int(argv[3]) if len(argv) > 3 else 2048
    im = bpy.data.images.new('LM', sz, sz, alpha=True, float_buffer=True); im.generated_color = (0, 0, 0, 0)
    for k in bpy.data.materials: b = k.node_tree.nodes['BAKE']; b.image = im; k.node_tree.nodes.active = b
    if NIGHT > 2:   # bare metal has no diffuse light to bake, so it is painted for the moment
        for k in bpy.data.materials:
            for q in k.node_tree.nodes:
                if q.type == 'BSDF_PRINCIPLED': q.inputs['Metallic'].default_value = 0
    for q in S.objects: q.select_set(q == o)
    bpy.context.view_layer.objects.active = o; o.data.uv_layers['Light'].active = True; o.data.uv_layers['Light'].active_render = False; t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3, margin_type='EXTEND', use_clear=True, uv_layer='Light')
    a = np.empty(sz*sz*4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(sz, sz, 4); np.save(os.path.join(BUILD, f'light_{n}.npy'), a.astype('f2')); print('BAKED', n, argv[2], 'spp', round(time.time()-t, 1), 's  max', a[..., :3].max(0).max(0), 'mean', a[..., :3].mean(), flush=True)

if argv[0] == 'export':
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, 'museum.blend')); parts = [corners(bpy.data.objects[n], i) for i, n in enumerate(('arch', 'props'))]
    V = np.concatenate([p[0] for p in parts]); F = np.concatenate([parts[0][1], parts[1][1]+len(parts[0][0])]); P = y_up(V[:, :3]); lo, hi = P.min(0)-1e-3, P.max(0)+1e-3
    pack_json(os.path.join(WEB, 'data', SUB, 'museum.json'), dict(mats=MATS, lo=lo.tolist(), hi=hi.tolist()), pos=np.round((P-lo)/(hi-lo)*65535).astype('u2'), nrm=np.round(y_up(V[:, 3:6])*127).astype('i1'), uv=V[:, 6:8].astype('f4'), luv=np.round(V[:, 8:10].clip(0, 1)*65535).astype('u2'), mat=V[:, 10:12].astype('u1'), idx=F.astype('u4'))
    print('EXPORT', len(V), 'verts', len(F)//3, 'tris', round(os.path.getsize(os.path.join(WEB, 'data', SUB, 'museum.json'))/1e6, 2), 'MB')

if argv[0] == 'denoise':
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    for n in argv[1:]:
        a = np.load(os.path.join(BUILD, f'light_{n}.npy')).astype('f4'); sz = a.shape[0]; im = bpy.data.images.new('src', sz, sz, alpha=True, float_buffer=True); a[..., 3] = 1; im.pixels.foreach_set(a.ravel()); p = os.path.join(BUILD, f'src_{n}.exr'); im.filepath_raw = p; im.file_format = 'OPEN_EXR'; im.save(); im = bpy.data.images.load(p)
        T = bpy.data.node_groups.new('C', 'CompositorNodeTree'); T.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); i = T.nodes.new('CompositorNodeImage'); i.image = im; d = T.nodes.new('CompositorNodeDenoise'); g = T.nodes.new('NodeGroupOutput'); T.links.new(i.outputs[0], d.inputs[0]); T.links.new(d.outputs[0], g.inputs[0]); S.compositing_node_group = T
        for q in d.inputs: q.name == 'HDR' and setattr(q, 'default_value', True)
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; S.render.engine = 'BLENDER_WORKBENCH'; S.render.resolution_x = S.render.resolution_y = sz; S.render.resolution_percentage = 100; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '16'; S.render.use_compositing = True; S.render.filepath = os.path.join(BUILD, f'clean_{n}.exr'); bpy.ops.render.render(write_still=True)
        o = bpy.data.images.load(S.render.filepath); b = np.empty(sz*sz*4, 'f4'); o.pixels.foreach_get(b); np.save(os.path.join(BUILD, f'clean_{n}.npy'), b.reshape(sz, sz, 4)[..., :3].astype('f2')); print('DENOISED', n, a[..., :3].mean(), b.reshape(-1, 4)[:, :3].mean())

if argv[0] == 'probes':
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, 'museum.blend')); S = bpy.context.scene; cycles(S, 256); S.cycles.use_denoising = True; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'
    c = bpy.data.cameras.new('pano'); c.type = 'PANO'; c.clip_start = .01
    try: c.panorama_type = 'EQUIRECTANGULAR'
    except AttributeError: c.cycles.panorama_type = 'EQUIRECTANGULAR'
    o = bpy.data.objects.new('pano', c); S.collection.objects.link(o); S.camera = o; R = Matrix(((0, 0, -1), (-1, 0, 0), (0, 1, 0))).to_4x4()
    def shot(p, w, h, spp, dn):
        o.matrix_world = Matrix.Translation(p)@R; S.render.resolution_x, S.render.resolution_y = w, h; S.cycles.samples = spp; S.cycles.use_denoising = dn; f = os.path.join(BUILD, 'pano.exr'); S.render.filepath = f; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f, check_existing=False); a = np.empty(w*h*4, 'f4'); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h, w, 4)[..., :3].copy()
    t = time.time(); big = {k: shot(p, 1024, 512, 220, True) for k, p in (('west', (-4.4, .35, 1.0)), ('east', (3.55, -.35, 1.0)))}; print('PANOS', round(time.time()-t, 1), 's', flush=True)
    g = L.get('probes', dict(x=[-8, 8, 2], y=[-2.6, 2.6, 2.6], z=[.4, 1.5])); G = [(round(x, 3), round(y, 3), z) for z in g['z'] for y in np.arange(g['y'][0], g['y'][1]+.01, g['y'][2]) for x in np.arange(g['x'][0], g['x'][1]+.01, g['x'][2])]; sh = []
    for p in G:
        q = np.array(p, 'f8'); q[1] = 0 if abs(q[0]) < .1 else q[1]
        if NIGHT == 1:
            if abs(q[0]-6) < .1 and abs(q[1]) < .1: q[0] = 6.35
            if q[0] > 7.9 and abs(q[1]) < .1: q[0] = 7.1
        else: q = nights.nudge(NIGHT, q)
        a = shot(q, 48, 24, 160, False); h, w = a.shape[:2]; v, u = np.meshgrid((np.arange(h)+.5)/h, (np.arange(w)+.5)/w, indexing='ij'); el, az = (v-.5)*math.pi, math.pi*(1-2*u); d = np.stack([np.cos(el)*np.cos(az), np.cos(el)*np.sin(az), np.sin(el)], -1); d = np.stack([d[..., 0], d[..., 2], -d[..., 1]], -1); dw = np.cos(el)*(math.pi/h)*(2*math.pi/w); a = np.minimum(a, 4.)
        x, y, z = d[..., 0], d[..., 1], d[..., 2]; B = [.282095+0*x, .488603*y, .488603*z, .488603*x, 1.092548*x*y, 1.092548*y*z, .315392*(3*z*z-1), 1.092548*x*z, .546274*(x*x-y*y)]; sh.append([[float((a[..., k]*b*dw).sum()) for k in range(3)] for b in B])
    np.savez(os.path.join(BUILD, 'probes.npz'), west=big['west'], east=big['east'], sh=np.array(sh), at=np.array(G)); print('PROBES', len(G), round(time.time()-t, 1), 's')
