"""The cat: tabby coat, groomed hairs, skeleton weights, and the smooth liquid he melts into. His shape is in anatomy.py.
blender -b --python blender/cat.py -- build      Metres. x forward, y left, z up."""
import bpy, sys, os, math, time
from mathutils import kdtree
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..'); sys.path.insert(0, HERE)
import sdf; from anatomy import *; from kit import pack_json
BUILD = os.path.join(ROOT, 'build'); argv = sys.argv[sys.argv.index('--')+1:]; rng = np.random.default_rng(7); np.seterr(all='ignore')
unit = lambda a: a/np.maximum(np.linalg.norm(a, axis=1), 1e-9)[:, None]
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))

# ---------- fields over the body ----------
def chain_param(P, g):
    names, pre, end = CHAIN[g]; Q = np.array([J[n] for n in names]+[end], 'f8'); best = np.full(len(P), 9.); s = np.zeros(len(P)); D = np.zeros((len(P), 3))
    for i in range(len(Q)-1):
        ba = Q[i+1]-Q[i]; t = np.clip((P-Q[i])@ba/(ba@ba), 0, 1); d = np.linalg.norm(P-Q[i]-t[:, None]*ba, axis=1); m = d < best; best[m] = d[m]; s[m] = i+t[m]; D[m] = ba/np.linalg.norm(ba)
    return s, best, D
def groups(P, body, sig=.009):
    G = list(CHAIN); d = np.full((len(P), len(G)), 9.)
    for o, p in body.ops:
        if o != '+': continue
        i = G.index(p.bone); m = np.flatnonzero(((P > p.lo-.035)&(P < p.hi+.035)).all(1)); d[m, i] = np.minimum(d[m, i], p.dist(P[m]))
    hz = to_head(P)[:, 2]   # ears start above the brow, so the forehead stays part of the head
    for k in ('EL', 'ER'): d[:, G.index(k)] += .030*np.clip((.034-hz)/.016, 0, 1)
    w = np.exp(-(d-d.min(1)[:, None])/sig); return G, w/w.sum(1)[:, None]
def bones(P, G, g):
    W = np.zeros((len(P), len(BONES)))
    for i, k in enumerate(G):
        names = CHAIN[k][0]; s, _, _ = chain_param(P, k); n = len(names); B = .5 if k == 'axis' else .38; a = np.minimum(s.astype(int), n-1); t = np.clip(s-a, 0, 1)
        lo = np.where(a > 0, 1-sm(-B, B, t), 0); hi = np.where(a < n-1, sm(1-B, 1+B, t), 0); r = np.arange(len(P)); idx = np.array([BONES.index(x) for x in names])
        W[r, idx[a]] += g[:, i]*(1-lo-hi); W[r, idx[np.maximum(a-1, 0)]] += g[:, i]*lo; W[r, idx[np.minimum(a+1, n-1)]] += g[:, i]*hi
    return W
def top4(W): o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); return o.astype('u1'), w/w.sum(1)[:, None]
_L = rng.random((64, 64, 64)).astype('f4')
def noise(P, f, off=0):
    q = P*f+off+100; i = np.floor(q).astype(int); t = q-i; t = t*t*(3-2*t); r = 0
    for a in range(8):
        o = np.array([a >> 2 & 1, a >> 1 & 1, a & 1]); c = (i+o) % 64; r = r+np.where(o, t, 1-t).prod(1)*_L[c[:, 0], c[:, 1], c[:, 2]]
    return r*2-1
def seg(U, pts):   # distance to a line through points in any number of dimensions
    d = np.full(len(U), 9.); pts = np.array(pts, 'f8')
    for a, b in zip(pts, pts[1:]): t = np.clip((U-a)@(b-a)/((b-a)@(b-a)), 0, 1); d = np.minimum(d, np.linalg.norm(U-a-t[:, None]*(b-a), axis=1))
    return d
ORANGE, SAND, RUST, DEEP, CREAM, WHITE = (np.array(c) for c in ((.600, .205, .042), (.700, .315, .098), (.300, .071, .0115), (.215, .053, .0090), (.830, .600, .370), (.880, .815, .720)))
band = lambda v, c, w: sm(w*1.45, w*.60, np.abs(v-c))
line = lambda v, c, w: np.exp(-((v-c)/w)**2)

def coat(P, G, g):
    """Tabby markings, fur length, density and comb direction at each point."""
    n = len(P); x, y, z = P.T; I = {k: i for i, k in enumerate(G)}; n1, n2, n3, n4 = noise(P, 30), noise(P, 75, 9), noise(P, 13, 31), noise(P, 190, 53); H = to_head(P); hx, hy, hz = H.T; ay = np.abs(hy); by = np.abs(y); mix = lambda a, b, w: a*(1-w[:, None])+b*w[:, None]
    ears = g[:, I['EL']]+g[:, I['ER']]; ax = g[:, I['axis']]; tl = g[:, I['tail']]; fr = g[:, I['FL']]+g[:, I['FR']]; hi = g[:, I['HL']]+g[:, I['HR']]; lw = fr+hi
    q = (hx+.052)*.82+(hz+.018)*.57+.0025*n1; head = np.clip(sm(-.014, .006, q)*(ax+ears)*1.02, 0, 1)*(z > .206)
    v = np.zeros((n, 3)); m = np.flatnonzero(ears > .02)
    if len(m):
        for s in (1, -1): k = m[np.sign(hy[m]) == s]; v[k] = ear_uv(H[k], s)
    u, up, side = v.T; inner = ears*sm(-.0002, .0007, side)*sm(.05, .16, up); top = sm(.165, .262, z)
    # ---- body: narrow upright stripes that thin out and break up low down
    w = x+.0085*n1+.0030*n2+.0045*n3-.16*(z-.215)*sm(-.02, -.12, x)+.10*(z-.215)*sm(.0, .09, x); st = np.cos(w*2*np.pi/.0272)+.30*n2; torso = sm(.18, .72, st-.62*(1-top)+.25*n1); st2 = sm(.55, .95, np.cos(w*2*np.pi/.0272+np.pi)+.45*n2)*.28*top; torso = np.maximum(torso, st2)*sm(.140, .172, z+.010*n1)
    back = np.maximum(line(by, 0, .0085+.002*n1)*1.0, .75*line(by, .0195+.0015*n1, .0030))*sm(.232, .250, z)*sm(.150, .10, x); torso = np.maximum(torso, back)
    sn, _, _ = chain_param(P, 'axis'); neck = sm(3.35, 3.75, sn)*ax*(1-head); nl = np.maximum.reduce([line(by, 0, .0030), line(by, .0095, .0028), line(by, .0190, .0030)])*sm(.243, .266, z+.10*(.15-x)); ring = np.maximum(line(sn+.05*n1+.9*(z-.232), 3.72, .085), line(sn+.05*n1+.9*(z-.250), 4.28, .070)*.8)*sm(.010, .024, by)*sm(.195, .215, z); body = torso*(1-neck)+np.maximum(nl*.95, ring*.9)*neck
    # ---- legs and haunches: bars across the outside
    bf = np.cos((z+.25*(x-.09)+.0035*n1+.0012*n2)*2*np.pi/.0195); bh = np.cos((z+.42*(x+.12)+.0045*n1+.0015*n2)*2*np.pi/.0225); out = sm(-.012, .004, by-np.interp(z, [0, .07, .14, .20], [.034, .038, .040, .030])); leg = (fr*sm(.30, .85, bf+.25*n2)*sm(.215, .175, z)+hi*sm(.25, .80, bh+.25*n2))*(.35+.65*out)*sm(.030, .050, z); ts = sm(-.10, .45, np.cos((x+.0025*n1)*2*np.pi/.036)+.2*n2)
    dark = np.clip(body*ax*(1-head)+leg+fr*sm(.17, .215, z)*torso+tl*np.maximum.reduce([ts*.95, .55*sm(.244, .250, z), sm(-.418, -.431, x+.004*n1)]), 0, 1)
    # ---- face: the M, lines off the eyes and cheeks
    aw = ay+.0011*n4+.0014*n2; gap = sm(-.85, -.35, noise(P*[1, 1, .6], 120, 77)); rise = np.maximum(sm(.0070, .0125, hz+.0014*n4), sm(-.040, -.054, hx)*sm(-.022, -.004, hz)); fan = 1+9*np.clip(hz-.014, 0, .03); em = np.maximum.reduce([band(aw, .0034, .0014), band(aw, .0080*fan, .0017), band(aw, .0132*fan, .0018), .85*band(aw, .0184*fan, .0016)])*rise*gap
    S = np.stack([hx, hz], 1)+.0013*np.stack([n2, n4], 1); lat = sm(.0165, .0225, ay); c1 = sm(.0032, .0013, seg(S, [(-.0060, -.0010), (-.0165, -.0085), (-.0400, -.0155), (-.052, -.013)]))*lat; c2 = sm(.0030, .0011, seg(S, [(-.0050, -.0135), (-.0150, -.0205), (-.0350, -.0265), (-.050, -.025)]))*lat*.9; c3 = sm(.0028, .0010, seg(S, [(-.0130, .0060), (-.0260, .0030), (-.0420, -.0010)]))*lat*.75
    tear = np.exp(-(seg(np.stack([ay, hz], 1), [(.0108, -.0045), (.0092, -.0100), (.0084, -.0150)])/.0017)**2)*sm(-.004, .004, hx)*.7; face = np.clip(np.maximum.reduce([em, c1*gap, c2*gap, c3*gap, tear]), 0, 1)*(1-ears); dark = np.clip(np.maximum(dark*(1-head), head*face)+.05*n2, 0, 1)
    base = mix(SAND[None]*np.ones((n, 1)), ORANGE[None], np.clip(.30+.55*top+.30*n3+.30*head*sm(-.012, .012, hz)+.35*tl+.25*lw*sm(.05, .1, z), 0, 1))*(1+.07*n3+.05*n1)[:, None]; deep = np.clip(back*(1-head)*ax+tl*ts*.8+head*em*.35, 0, 1); c = mix(base, mix(RUST[None], DEEP[None], deep), dark)
    # ---- pale and white parts
    under = sm(.176, .146, z+.008*n1)*(1-lw)*(1-tl)*(1-head); inside = lw*sm(.004, -.010, by-np.interp(z, [0, .07, .14, .20], [.034, .038, .040, .030]))*sm(.2, .13, z); c = mix(c, CREAM[None], np.clip(.85*under+.6*inside, 0, 1))
    ee = eye_edge(H); c = mix(c, CREAM[None], head*(1-ears)*.62*sm(.0052, .0014, ee+.0010*n2)*(1-.8*tear)); c = mix(c, CREAM[None], head*.55*np.clip(sm(-.018, -.034, hz+.003*n1)+.5*sm(.040, .024, np.linalg.norm((H-(.006, 0, -.029))*[.8, 1, 1.1], axis=1)), 0, 1)*(1-face)); c = mix(c, CREAM[None], head*.30*line(ay, 0, .0050)*sm(.012, .002, hz)*sm(-.020, -.014, hz))
    wh = head*(1-ears)*sm(.0190, .0135, np.linalg.norm((H-np.array((.0070, 0, -.0340)))*[.72, .98, 1.18], axis=1)+.0022*n2+.0014*n4)
    vent = (x-.10)*.51-(z-.212)*.86; bib = sm(.009, -.007, by-np.interp(z, [.14, .17, .21, .25, .29], [.000, .008, .011, .008, .012])+.011*n1+.007*n2+.004*n4)*sm(.010, .024, vent+.006*n1)*sm(.112, .132, x+.006*n1)*sm(.282, .267, z)*(1-head)*(1-np.clip(lw*1.5-.6, 0, 1)); throat = sm(-.027, -.036, hz+.003*n1)*sm(.020, .012, ay+.003*n2)*(z > .214); wh = np.maximum.reduce([wh, bib*.92, throat*head])
    wh = np.maximum(wh, sm(.004, -.004, z-np.where(x > 0, np.where(y > 0, .026, .015), np.where(y > 0, .023, .038))+.009*n1+.006*n2+.003*n4)*(lw > .3)); c = mix(c, WHITE[None], wh)
    c = mix(c, np.array((.88, .62, .43))[None], np.clip(inner*.92, 0, 1)); spots = np.zeros(n)
    for r in range(4):   # dots at the roots of the whiskers
        for k in range(5): spots = np.maximum(spots, line(np.hypot(ay-(.0088+.0022*k), hz-(-.0240-.0028*r+.0006*k)), 0, .00075))
    c = mix(c, np.array((.33, .13, .055))[None], head*spots*.75*(hx > .0))
    # ---- bare skin
    wz = np.interp(hz, [-.0278, -.0262, -.0245, -.0228, -.0205, -.0186, -.0174], [0, .0018, .0042, .0067, .0064, .0050, 0]); nose = head*sm(.0006, -.0006, ay-wz)*sm(.0110, .0135, hx)*(wz > 0); rim = head*sm(.00125, .0007, ee); lip = seg(np.stack([ay, hz], 1), [(0, -.0264), (0, -.0320), (.0042, -.0342), (.0108, -.0350), (.0168, -.0322)]); mouth = head*sm(.0016, .0006, lip)*sm(-.004, .002, hx)
    # ---- length of the fur
    ln = .0150+.0018*n3; ln = ln+.0040*sm(.21, .16, z)+.0035*under+.0030*neck+.0050*sm(.10, .14, x)*sm(.27, .20, z)*(1-lw); ln = ln*(1-lw)+lw*np.interp(z, [0, .012, .03, .06, .10, .15, .20], [.0025, .0032, .0040, .0052, .0078, .0120, .0145]); ln = ln+hi*.006*sm(-.14, -.18, x)*sm(.13, .17, z); ln = ln*(1-tl)+tl*(.0185+.0015*n1)*np.interp(x, [-.462, -.435, -.385], [.72, .9, 1])
    dn = np.linalg.norm(H-np.array((.0205, 0, -.0215)), axis=1); fl = np.interp(dn, [0, .008, .016, .026, .040, .060, .085], [.0008, .0016, .0028, .0042, .0062, .0095, .0140]); fl = fl+.0045*sm(.024, .038, ay)*sm(.002, -.014, hz)*sm(-.006, -.024, hx); fl = np.minimum(fl, .0016+.75*np.clip(ee, 0, 1)); ln = ln*(1-head)+fl*head
    fur = np.where(side > 0, .0036+.0130*np.exp(-((u+1.0)/.55)**2)*sm(.98, .30, up)+.0070*sm(.42, .10, up), .0027)+.0030*sm(.76, 1, up); ln = ln*(1-ears)+ears*np.where(up > .02, fur, .0045); ln = np.where((nose > .4)|(rim > .5), 0, ln)*(1-.8*mouth)
    rho = 1+2.4*head+3.2*head*sm(.034, .012, dn)+1.3*np.clip(lw-tl, 0, 1)*sm(.12, .05, z)+.3*tl; rho = rho*(1-ears)+ears*np.where(side > 0, 2.4+2.2*np.exp(-((u+1)/.5)**2), 3.4)
    # ---- which way it is combed
    D = np.zeros((n, 3))
    for k, i in I.items():
        _, _, t = chain_param(P, k); t = -t if k == 'axis' else t; D += g[:, i][:, None]*t
    D[:, 2] -= .40*(1-lw)*(1-tl)*(1-head)*sm(.262, .20, z); D[:, 2] -= .9*sm(.105, .145, x)*(1-head)*(1-lw)*sm(.27, .23, z); D[:, 0] -= .45*hi*sm(.12, .17, z); R = unit(P-hp(.0225, 0, -.0205)); R[:, 2] -= .30*sm(-.012, -.034, hz); hh = (head*(1-ears))[:, None]; D = unit(D)*(1-hh)+R*hh
    if len(m):
        for s in (1, -1):
            k = m[np.sign(hy[m]) == s]; a = HP@np.array((.26, .30*s, .92)); o = HP@np.array((-.30, .80*s, .30)); e = np.where(side[k] > 0, 1., 0)[:, None]; t = a[None]*(1-.45*e)+e*o[None]*.75*np.exp(-((u[k]+1)/.8)**2)[:, None]; D[k] = D[k]*(1-ears[k])[:, None]+t*ears[k][:, None]
    D = unit(D)+.10*np.stack([noise(P, 20, a) for a in (3, 17, 41)], 1)+.11*np.stack([noise(P, 95, a) for a in (5, 23, 47)], 1)+.06*np.stack([noise(P, 260, a) for a in (7, 29, 53)], 1); lift = np.radians(15+4*tl*sm(-.447, -.412, x)+3*under-4*lw*sm(.12, .05, z)-1*head+7*head*sm(.030, .016, dn)+30*inner*np.exp(-((u+1)/.6)**2)-4*ears*(side <= 0))
    phase = (w/.0272)*(1-lw-tl).clip(0, 1)+fr*((z+.25*(x-.09)+.0035*n1)/.0195-5)+hi*((z+.42*(x+.12)+.0045*n1)/.0225-11)+tl*((x+.0025*n1)/.036-2); pale = np.clip(np.maximum(wh, .85*under+.6*inside), 0, 1)
    return dict(phase=phase, pale=pale, band=np.clip(np.clip(1.25*top+lw+tl, 0, 1)*(1-pale), 0, 1), col=c, dark=dark, nose=nose, rim=rim, mouth=mouth, inner=inner, up=up, length=ln, rho=rho, comb=D, lift=lift, head=head, tail=tl)

# ---------- meshing ----------
def region(body, h, lo, hi):
    b = sdf.Body(); b.ops = body.ops; n = np.ceil((hi-lo)/h).astype(int)+1; ax = [lo[i]+h*np.arange(n[i]) for i in range(3)]; D = np.full(n, 9., 'f4')
    for o, p in b.ops:
        m = p.k+4*h; i0 = np.clip(np.floor((p.lo-m-lo)/h).astype(int), 0, n); i1 = np.clip(np.ceil((p.hi+m-lo)/h).astype(int)+1, 0, n)
        if (i1 <= i0).any(): continue
        sl = tuple(slice(a, c) for a, c in zip(i0, i1)); G = np.stack(np.meshgrid(*[ax[i][sl[i]] for i in range(3)], indexing='ij'), -1); e = p.dist(G.reshape(-1, 3)).reshape(G.shape[:3]); a = D[sl]; k = max(p.k, 1e-6)
        if o == '+': w = np.maximum(k-np.abs(a-e), 0)/k; D[sl] = np.minimum(a, e)-w*w*k/4
        else: e = -e; w = np.maximum(k-np.abs(a-e), 0)/k; D[sl] = np.maximum(a, e)+w*w*k/4
    b.lo, b.h, b.D = lo, h, D; return b
def ripple(P, s):   # a corkscrew ripple along the back and tail: put in before the mesh is thinned and taken out after, so that no facet ends up too long to bend
    x = P[:, 0]; t = sm(-.180, -.205, x); a, b = 2*np.pi*x/.036, 2*np.pi*x/.060; P = P.copy(); P[:, 1] += s*(.0020*t*np.sin(a)+.0011*(1-t)*np.sin(b)); P[:, 2] += s*(.0020*t*np.cos(a)+.0011*(1-t)*np.cos(b)); return P
def decimate(V, F, ratio, smooth=2):
    me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], [list(f) for f in F]); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .4; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m = o.modifiers.new('t', 'TRIANGULATE'); g = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    v = np.array([x.co for x in g.vertices]); f = np.array([p.vertices[:] for p in g.polygons]); bpy.data.objects.remove(o); return v, f

if argv[0] == 'build':
    t0 = time.time(); say = lambda *a: print(*a, round(time.time()-t0, 1), 's', flush=True); bpy.ops.wm.read_factory_settings(use_empty=True); body, eyes = anatomy(); TRI = dict(body=17500, head=26000)
    cut = .168; A = region(body, .0026, np.array((-.50, -.10, -.012)), np.array((cut+.045, .10, .34))); Bh = region(body, .00085, np.array((cut-.030, -.075, .212)), np.array((.284, .075, .378))); say('fields')
    va, fa = A.mesh(); vb, fb = Bh.mesh(); lit = (A.D < 0).sum()*A.h**3*1000; say('raw', len(fa), len(fb), 'body litres', round(float(lit), 2)); va, fa = decimate(ripple(va, 1), fa, TRI['body']/(2*len(fa))); va = ripple(va, -1); vb, fb = decimate(vb, fb, TRI['head']/(2*len(fb)), 1); ca, cb = va[fa].mean(1), vb[fb].mean(1)
    fa = fa[(ca[:, 0] < cut+.006)|(ca[:, 2] < .2275)]; fb = fb[(cb[:, 0] > cut-.022)&(cb[:, 2] > .2210)]; V = np.vstack([va, vb]); F = np.vstack([fa, fb+len(va)]); u, inv = np.unique(F, return_inverse=True); V = V[u]; F = inv.reshape(-1, 3)
    isB = lambda P: (P[:, 0] > cut)&(P[:, 2] > .2235); field = lambda P: np.where(isB(P), Bh.sample(P), A.sample(P)); grad = lambda P: np.where(isB(P)[:, None], Bh.grad(P, .0011), A.grad(P, .004))
    N = unit(grad(V)); tv = V[F]; bad = (np.cross(tv[:, 1]-tv[:, 0], tv[:, 2]-tv[:, 0])*N[F].mean(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; say('faces turned the right way round', int(bad.sum()))   # browsers hide the backs of faces
    def shade(P, n):   # how much of the sky each point can see, from the distance field
        a = np.zeros(len(P))
        for h, w in ((.005, .16), (.012, .22), (.026, .30), (.050, .32)): a += w*np.clip((h-np.minimum(field(P+n*h), h))/h, 0, 1)
        return np.clip(1-a, 0, 1)
    G, g = groups(V, body); W = bones(V, G, g); bi, bw = top4(W); C = coat(V, G, g); mixc = lambda a, c, w: a*(1-w[:, None])+np.array(c)*w[:, None]
    skin = C['col']*.86; skin = mixc(skin, (.78, .43, .32), np.clip(C['inner']*sm(-.1, .35, C['up']), 0, 1)*.9); skin = mixc(skin, (.66, .235, .165), C['nose']); skin = mixc(skin, (.110, .036, .026), C['rim']); skin = mixc(skin, (.13, .038, .028), C['mouth']*(1-C['nose'])); nh = to_head(V); hole = np.minimum.reduce([seg(nh, [(.0208, .0024*s, -.0230), (.0190, .0044*s, -.0230), (.0160, .0066*s, -.0240)]) for s in (1, -1)]); skin = mixc(skin, (.06, .012, .010), C['head']*sm(.0014, .0007, hole)); vao = np.maximum(shade(V, N), .72*C['inner']); say('mesh', len(V), 'verts', len(F), 'tris')
    # droplets: a jittered lattice inside him. It reaches slightly past his skin to keep the puddle generous
    s = .0166; q0 = np.stack(np.meshgrid(*[np.arange(a, b, s) for a, b in ((-.52, .31), (-.11, .11), (0, .43))], indexing='ij'), -1).reshape(-1, 3); q0[:, 0] += s/2*(np.round(q0[:, 2]/s) % 2); q0[:, 1] += s/2*(np.round(q0[:, 2]/s) % 2); q0 += rng.normal(0, s*.06, q0.shape); fd = np.minimum(field(q0), .5); lim = np.sort(fd)[1948]; q = q0[fd < lim]; dg, dw = groups(q, body); pi, pw = top4(bones(q, dg, dw)); say('droplets', len(q), 'reach', round(float(lim)*1000, 1), 'mm')
    # his shape as smooth liquid: a finer crowd of points filling him out to about a third of the way into his fur, and his head as a distance field with a map of its markings
    onto = lambda P: P-unit(grad(P))*np.clip(field(P), -.03, .03)[:, None]
    s2 = .0086; f0 = np.stack(np.meshgrid(*[np.arange(a, b, s2) for a, b in ((-.48, .215), (-.10, .10), (.003, .335))], indexing='ij'), -1).reshape(-1, 3); odd = s2/2*(np.round(f0[:, 2]/s2) % 2); f0[:, 0] += odd; f0[:, 1] += odd; fd = field(f0); f0, fd = f0[fd < .010], fd[fd < .010]
    t_, ear_t = EAR['t'], [.0052, .0042, .0036, .0032, .0030, .0028]; EAR['t'] = ear_t; hb = sdf.Body(); head(hb, False); EAR['t'] = t_; hh_ = .0028; hlo, hhi = np.array((.144, -.066, .226)), np.array((.282, .066, .374)); Hd = region(hb, hh_, hlo, hhi); Hs = np.clip(Hd.D, -.02, .02)-.0012
    for ax_ in (0, 1, 2)*2: Hs = .5*Hs+.25*(np.take(Hs, np.minimum(np.arange(Hs.shape[ax_])+1, Hs.shape[ax_]-1), ax_)+np.take(Hs, np.maximum(np.arange(Hs.shape[ax_])-1, 0), ax_))
    Hd.D = Hs.astype('f4'); inbox = ((f0 > hlo+.003)&(f0 < hhi-.003)).all(1); hdist = np.where(inbox, Hd.sample(np.clip(f0, hlo, hhi-hh_)), 9.); keep = hdist > .003; f0, fd = f0[keep], fd[keep]; fs = onto(f0); fg, fw = groups(fs, body); FC = coat(fs, fg, fw); keep = (fd < .0015+.30*FC['length']); f0, fs = f0[keep], fs[keep]; fmat = [FC[k][keep] for k in ('phase', 'pale', 'band')]; fi, fwt = top4(bones(f0, *groups(f0, body))); say('fine points', len(f0), 'head field', Hs.shape)
    hc0 = hp(-.018, 0, .002); mu, mv = np.meshgrid((np.arange(128)+.5)/128, (np.arange(64)+.5)/64); an, el = (mu.ravel()-.5)*2*np.pi, (mv.ravel()-.5)*np.pi; dv = np.stack([np.cos(el)*np.cos(an), np.cos(el)*np.sin(an), np.sin(el)], 1); tt = np.full(len(dv), .0); done_ = np.zeros(len(dv), bool)
    for t in np.arange(.112, .004, -.0007): P_ = hc0+dv*t; ins = ((P_ > hlo)&(P_ < hhi-hh_)).all(1); d_ = np.where(ins, Hd.sample(np.clip(P_, hlo, hhi-hh_)), 9.); hit = (d_ < 0)&~done_; tt[hit] = t; done_ |= hit
    hp_ = onto(hc0+dv*tt[:, None]); hg_, hw_ = groups(hp_, body); HM = coat(hp_, hg_, hw_); hmap = mixc(HM['col'], (.66, .235, .165), HM['nose']); hmap = mixc(hmap, (.78, .43, .32), np.clip(HM['inner']*sm(-.1, .35, HM['up']), 0, 1)*.8)
    ds_ = onto(q); dg2, dw2 = groups(ds_, body); DC = coat(ds_, dg2, dw2); mat16 = lambda a: np.stack([np.clip((a[0]+16)/32, 0, 1), np.clip(a[1], 0, 1), np.clip(a[2], 0, 1)], 1); say('liquid shapes', 'phase', np.round([DC['phase'].min(), DC['phase'].max()], 1))
    # hairs
    tri = V[F]; ar = np.linalg.norm(np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]), axis=1)/2; rho = C['rho'][F].mean(1)*(C['length'][F].min(1) > 0); pr = ar*rho; pr /= pr.sum()
    def lock(P, n, D, ln, hd, every, pull, tone):   # real fur gathers into locks: lean each hair's tip toward a neighbour's
        g = rng.choice(len(P), len(P)//every, replace=False); K = kdtree.KDTree(len(g))
        for i, p in enumerate(P[g].tolist()): K.insert(p, i)
        K.balance(); find = K.find; k = np.fromiter((find(p)[1] for p in P.tolist()), 'i4', len(P)); G = g[k]; a = pull*(.35+.65*rng.random(len(g)))[k]*(1-.35*hd)*((n*n[G]).sum(1) > .6); T = P+D*ln[:, None]; U = P[G]+D[G]*ln[:, None]; W = T+(U-T)*a[:, None]-P; l = np.linalg.norm(W, axis=1); return (W/np.maximum(l, 1e-9)[:, None]).astype('f4'), np.minimum(l, ln*1.25).astype('f4'), (1+rng.normal(0, tone, len(g)).clip(-2.2*tone, 2.2*tone))[k][:, None].astype('f4')
    def grow(NH, face=1.0, every=6, pull=.45, tone=.10):
        w = pr*(1+(face-1)*C['head'][F].mean(1)); f = rng.choice(len(F), NH, p=w/w.sum()); r1, r2 = np.sqrt(rng.random(NH)), rng.random(NH); B = np.stack([1-r1, r1*(1-r2), r1*r2], 1); P = (tri[f]*B[..., None]).sum(1); step = 50000
        def work(i):
            r_ = np.random.default_rng((NH, i)); sl = slice(i, i+step); p, ff, b = P[sl], F[f[sl]], B[sl]; k = len(p); n = unit(grad(p)); p = p-n*np.clip(field(p), -.0015, .0015)[:, None]; hg = sum(g[ff[:, a]]*b[:, a:a+1] for a in range(3)); hi, hw = top4(sum(W[ff[:, a]]*b[:, a:a+1] for a in range(3)).astype('f4')); K = coat(p, G, hg); d = K['comb']; d = unit(d-(d*n).sum(1)[:, None]*n); a = K['lift']+r_.normal(0, .055, k); s2 = unit(np.cross(n, d)); az = r_.normal(0, .085, k)
            d = unit(d*np.cos(az)[:, None]+s2*np.sin(az)[:, None]); D = unit(d*np.cos(a)[:, None]+n*np.sin(a)[:, None]); ln = K['length']*(1+r_.normal(0, .13, k)).clip(.55, 1.5); r = r_.random(k); f1 = (1+r_.normal(0, .07, k))[:, None]
            vary = lambda c: np.where((r < .10)[:, None], c*f1*.70+CREAM*.30, np.where((r > .93)[:, None], c*f1*.72+RUST*.28, c*f1)); at = lambda t: vary(coat(p+D*(ln*t)[:, None], G, hg)['col'])   # colour is read where each part of the hair lies, so stripes stay crisp
            ok = ln > .0007; return [x[ok].astype(t) for x, t in ((p, 'f4'), (n, 'f4'), (D, 'f4'), (ln, 'f4'), (vary(K['col']), 'f4'), (hi, 'u1'), (hw, 'f4'), (K['head'], 'f4'), (np.maximum(shade(p, n), .72*K['inner']), 'f4'), (at(.92), 'f4'), (at(.46), 'f4'))]
        with ThreadPoolExecutor(6) as ex: parts = list(ex.map(work, range(0, NH, step)))
        X = [np.concatenate(z) for z in zip(*parts)]; X[2], X[3], f = lock(X[0], X[1], X[2], X[3], X[7], every, pull, tone)
        for i in (4, 9, 10): X[i] *= f
        return X
    P, n, D, ln, col, hi, hw, hd, hao, tip, mid = grow(82000, 1.5); NH = len(P); say('hairs', NH)
    # whiskers, rooted on the skin
    wP, wD, wL = [], [], []
    for s in (1, -1):
        for r in range(4):
            for c in range(4 if r < 3 else 3): wP.append(hp(.0140-.0040*c, s*(.0092+.0028*c), -.0240-.0028*r+.0006*c)); wD.append(HP@np.array((.42-.26*c, s*1., .20-.17*r))); wL.append((.034, .052, .060, .056)[c]*(1-.09*r)*(1+.10*rng.random()))
        for c in range(4): wP.append(hp(.0030-.0030*c, s*(.0110+.0034*c), .0128+.0006*c)); wD.append(HP@np.array((.55-.12*c, s*(.22+.28*c), 1.))); wL.append((.026, .036, .038, .030)[c])
        wP.append(hp(-.0260, s*.0400, -.0190)); wD.append(HP@np.array((-.25, s, -.12))); wL.append(.024)
    wP, wD = np.array(wP), unit(np.array(wD))
    for _ in range(6): wP = wP-unit(Bh.grad(wP, .0011))*np.clip(Bh.sample(wP), -.004, .004)[:, None]
    o = rng.permutation(NH); P, n, D, ln, col, hi, hw, hd, hao, tip, mid = (x[o] for x in (P, n, D, ln, col, hi, hw, hd, hao, tip, mid))
    np.savez(os.path.join(BUILD, 'cat.npz'), V=V, F=F, N=N, skin=skin, ao=vao, P=P, n=n, D=D, ln=ln, col=col, wP=wP, wD=wD, wL=wL, bi=bi, bw=bw, hi=hi, hw=hw, eye=np.array([e[0] for e in eyes]), eyeR=np.array([e[1] for e in eyes]), eyer=eyes[0][2], q=q)
    ub = lambda a: np.clip(np.round(a*255), 0, 255).astype('u1'); sg = lambda a: np.clip(np.round(a*127), -127, 127).astype('i1'); enc = lambda c: ub(np.sqrt(np.clip(c, 0, 1))); lo, hi_ = np.array((-.55, -.12, -.03)), np.array((.34, .12, .46)); u16 = lambda a: np.round((a-lo)/(hi_-lo)*65535).astype('u2')
    f = os.path.join(ROOT, 'web/data/cat.json'); pack_json(f, dict(bones=BONES, parent=[BONES.index(PARENT[b]) if PARENT[b] else -1 for b in BONES], joints=[J[b] for b in BONES], lo=lo.tolist(), hi=hi_.tolist(), eyes=[dict(c=e[0].tolist(), R=e[1].tolist(), r=e[2]) for e in eyes], nose=hp(.0208, 0, -.0218).tolist(), head=dict(lo=hlo.tolist(), h=hh_, n=list(Hs.shape), c=hc0.tolist()), fine=s2),
        pos=u16(V), nrm=sg(N), col=enc(skin), ao=ub(vao), flen=ub(np.clip(C['length'], 0, .05)/.05), bone=bi, wgt=ub(bw), idx=F.astype('u4').ravel() if len(V) > 65535 else F.astype('u2').ravel(), hpos=u16(P), hnrm=sg(n), hdir=sg(D), hlen=ub(ln/.05), hcol=enc(col), htip=enc(tip), hmid=enc(mid), hao=ub(hao), hbone=hi, hwgt=ub(hw), dpos=q.astype('f4'), dmat=np.round(mat16([DC[k] for k in ('phase', 'pale', 'band')])*65535).astype('u2'), dbone=pi, dwgt=ub(pw), fpos=u16(f0), fmat=np.round(mat16(fmat)*65535).astype('u2'), fbone=fi, fwgt=ub(fwt), hsdf=np.round((np.clip(Hs, -.02, .02)+.02)/.04*65535).astype('u2').transpose(2, 1, 0).ravel(), hmap=enc(hmap), wpos=wP.astype('f4'), wdir=wD.astype('f4'), wlen=np.array(wL, 'f4'))
    say('cat.json', round(os.path.getsize(f)/1e6, 2), 'MB')
    if '--quick' not in argv: X = grow(1400000, 1.8, 62, .92, .17); np.savez(os.path.join(BUILD, 'cat_dense.npz'), **dict(zip(('P', 'n', 'D', 'ln', 'col', 'hi', 'hw', 'head', 'ao', 'tip', 'mid'), X))); say('dense hairs', len(X[0]))
