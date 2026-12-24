"""The six paintings on the museum walls, all of the same suspect.
blender -b --python blender/art.py -- <0-5 or all> [scale] [samples]   ->  build/art0.png ... art5.png ; then: python3 blender/textures.py print"""
import bpy, sys, os, math, time
import numpy as np
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero import *
import sdf
TAU, IX = 2*math.pi, BN.index; J = JT
SIZE = {0: (525, 683), 1: (975, 683), 2: (1024, 683), 3: (1024, 683), 4: (525, 683), 5: (975, 682), 6: (512, 666), 7: (1024, 683)}
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, 'f8')-a)/(b-a), 0, 1)); mix = lambda a, b, t: a+(b-a)*t
unit = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
fb = lambda P, f, o=4, seed=0.: np.array([noise.fractal(Vector(p)*f+Vector((seed, seed*1.7, -seed)), 1., 2., o) for p in np.asarray(P)])

# ---------------------------------------------------------------- shapes and stuff
def mat(name, col, rough=.5, attr=False, **q):
    m = pmat(name, col, rough, attr); b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    for k, v in q.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m
velvet = lambda n, c, k=.6: mat(n, c, .75, Sheen_Weight=k, Sheen_Roughness=.35, Sheen_Tint=(*[min(1, v*3+.12) for v in c], 1))
gold = lambda: mat('gold', (.72, .43, .12), .27, Metallic=1.)
def glass():
    m = bpy.data.materials.new('glass'); m.use_nodes = True; T = m.node_tree; T.nodes.clear(); n = T.nodes.new; g, t, x, p, o = n('ShaderNodeBsdfGlass'), n('ShaderNodeBsdfTransparent'), n('ShaderNodeMixShader'), n('ShaderNodeLightPath'), n('ShaderNodeOutputMaterial'); g.inputs['Roughness'].default_value = 0; g.inputs['IOR'].default_value = 1.45; g.inputs['Color'].default_value = (.93, .98, .95, 1); t.inputs[0].default_value = (.86, .92, .88, 1)
    T.links.new(p.outputs['Is Shadow Ray'], x.inputs[0]); T.links.new(g.outputs[0], x.inputs[1]); T.links.new(t.outputs[0], x.inputs[2]); T.links.new(x.outputs[0], o.inputs[0]); return m
def picture(path, glow=0., rough=.3):
    m = bpy.data.materials.new('picture'); m.use_nodes = True; T = m.node_tree; b = next(x for x in T.nodes if x.type == 'BSDF_PRINCIPLED'); i = T.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(path); b.inputs['Roughness'].default_value = rough
    if glow: T.links.new(i.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = 0
    else: T.links.new(i.outputs[0], b.inputs['Base Color'])
    return m
def ob(name, V, F, m, col=None, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V).tolist(), [], [tuple(f) for f in np.asarray(F).tolist()] if isinstance(F, np.ndarray) else F); me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth)); me.materials.append(m)
    if col is not None: me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(V))].astype('f4').ravel())
    if uv is not None: li = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', li); me.uv_layers.new(name='UV').data.foreach_set('uv', np.asarray(uv, 'f4')[li].ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def sheet(name, f, nu, nv, m, loop=(0, 0), col=None, uv=None):   # f(u, v) -> points; u and v run 0..1
    u, v = (np.linspace(0, 1, n, endpoint=not l) for n, l in zip((nu, nv), loop)); U, W = (a.ravel() for a in np.meshgrid(u, v, indexing='ij')); V = f(U, W); i, j = (a.ravel() for a in np.meshgrid(np.arange(nu if loop[0] else nu-1), np.arange(nv if loop[1] else nv-1), indexing='ij')); q = lambda a, b: (a % nu)*nv+b % nv
    return ob(name, V, np.stack([q(i, j), q(i+1, j), q(i+1, j+1), q(i, j+1)], 1), m, None if col is None else col(U, W, V), None if uv is None else uv(U, W))
def tube(name, P, r, m, seg=14, n=8, wob=None):   # a pipe through points, radius per point
    C = sdf.spline(P, n); t = np.linspace(0, 1, len(C)); R = np.interp(t, np.linspace(0, 1, len(P)), np.broadcast_to(r, len(P))); d = unit(np.gradient(C, axis=0)); a = np.array((0, 0, 1.)) if abs(d[:, 2]).max() < .9 else np.array((.3, 1., .1)); x = unit(np.cross(d, a)); y = np.cross(d, x)
    def f(u, v): i = np.rint(u*(len(C)-1)).astype(int); q = R[i]*(1 if wob is None else wob(u, v)); return C[i]+q[:, None]*(np.cos(v*TAU)[:, None]*x[i]+np.sin(v*TAU)[:, None]*y[i])
    return sheet(name, f, len(C), seg, m, (0, 1))
def lathe(name, prof, m, at=(0, 0, 0), rot=None, seg=96, wob=None, uv=None, n=6):
    C = sdf.spline(np.c_[np.asarray(prof, 'f8'), np.zeros(len(prof))], n)[:, :2]; R = np.eye(3) if rot is None else rot
    def f(u, v): i = np.rint(u*(len(C)-1)).astype(int); r = np.maximum(C[i, 0], 0)*(1 if wob is None else wob(u, v)); return np.stack([r*np.cos(v*TAU), r*np.sin(v*TAU), C[i, 1]], 1)@R.T+np.asarray(at)
    return sheet(name, f, len(C), seg, m, (0, uv is None), uv=uv)
def ball(name, c, r, m, rot=None, wob=0., f=8., nu=64, nv=96):
    R = np.eye(3) if rot is None else rot
    def g(u, v): d = np.stack([np.sin(u*math.pi)*np.cos(v*TAU), np.sin(u*math.pi)*np.sin(v*TAU), np.cos(u*math.pi)], 1); k = 1+wob*fb(d, f*.2) if wob else 1; return (d*np.broadcast_to(r, 3)*(k if np.isscalar(k) else k[:, None]))@R.T+np.asarray(c)
    return sheet(name, g, nu, nv, m, (0, 1))
def box(name, lo, hi, m, bev=.004):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; lo, hi = np.array(lo, 'f8'), np.array(hi, 'f8'); o.scale = hi-lo; o.location = (lo+hi)/2; bpy.ops.object.transform_apply(location=False, scale=True); o.data.materials.append(m)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; b.harden_normals = False; o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool))
    return o
def melt(B, h, name, m, fold=None):   # a blended shape, optionally pushed in and out along its normals
    B.eval(h); V, F = B.mesh(); N = unit(B.grad(V))
    if fold is not None: V = V+N*fold(V, N)[:, None]
    return V, F, N, ob(name, V, F, m)
def start(k, scale, spp, light=(.02, .017, .014), exposure=.6):
    bpy.ops.wm.read_factory_settings(use_empty=True); w, h = SIZE[k]; S = studio(spp, round(w*scale), round(h*scale)); S.view_settings.exposure = exposure; W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (*light, 1); return S

# ---------------------------------------------------------------- the suspect
HEAD, TAIL = ['head', 'earL', 'earR', 'neck'], [f'tail{i}' for i in range(7)]
DARK, MID, PALE = (np.array(c) for c in ((.31, .068, .012), (.600, .205, .042), (.700, .315, .098)))   # the same ginger as cat.py
def head_at(p, yaw=0., pitch=0., roll=0., k=1.): return Matrix.Translation(p)@Matrix.Rotation(yaw, 4, 'Z')@Matrix.Rotation(-pitch, 4, 'Y')@Matrix.Rotation(roll, 4, 'X')@Matrix.Scale(k, 4)@Matrix.Translation(-Vector(J[IX('head')]))
def about(R, a, b): M = np.eye(4); M[:3, :3] = R; M[:3, 3] = np.asarray(b)-R@np.asarray(a); return M
def turn(u, v):
    u, v = unit(np.asarray(u, 'f8')), unit(np.asarray(v, 'f8')); c = float(u@v); w = np.cross(u, v)
    if c < -.9999: return np.diag((-1., 1., -1.))
    K = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]]); return np.eye(3)+K+K@K/(1+c)
def chain(M, names, at, dirs):   # lay a tail along directions, without letting it twist
    p = np.asarray(at, 'f8'); R = np.eye(3); q = np.array((-1., 0, 0))
    for n, d in zip(names, dirs): d = unit(np.asarray(d, 'f8')); R = turn(q, d)@R; q = d; M[IX(n)] = about(R, J[IX(n)], p); p = p+d*.043
    return M
def sitting(root=np.eye(4), pitch=.62, look=(0, 0), tail=None):
    up = lambda a: sdf.rot('y', -a); M = np.repeat(np.eye(4)[None], len(BN), 0); at = lambda n: J[IX(n)]; pt = lambda n, p: (M[IX(n)]@np.append(p, 1))[:3]
    M[IX('pelvis')] = about(up(pitch), at('pelvis'), (-.095, 0, .092))
    for n, p, a in (('spine1', 'pelvis', .05), ('spine2', 'spine1', -.02), ('chest', 'spine2', -.12)): M[IX(n)] = M[IX(p)]@about(up(a), at(n), at(n))
    M[IX('neck')] = about(sdf.rot('z', look[0]*.4)@up(.30), at('neck'), pt('chest', at('neck'))); M[IX('head')] = about(sdf.rot('z', look[0])@up(look[1]), at('head'), pt('neck', at('head')))
    for e in 'LR': M[IX('ear'+e)] = M[IX('head')]
    def limb(par, a, b, c, end, pole):
        A, B, C = at(a), at(b), at(c); S = pt(par, A); l1, l2 = np.linalg.norm(B-A), np.linalg.norm(C-B); d = end-S; L = min(np.linalg.norm(d), (l1+l2)*.998); u = unit(d); E = S+u*L; q = (l1*l1+L*L-l2*l2)/(2*l1*L); w = np.asarray(pole, 'f8'); w = unit(w-(w@u)*u); K = S+u*l1*q+w*l1*math.sqrt(max(0, 1-q*q)); M[IX(a)] = about(turn(B-A, K-S), A, S); M[IX(b)] = about(turn(C-B, E-K), B, K); return E
    for e, s in (('L', 1), ('R', -1)):
        toe = np.array((.030, s*.078, .013)); ank = toe+np.array((-.061, -s*.004, .016)); E = limb('pelvis', 'thigh'+e, 'shin'+e, 'foot'+e, ank, (1, s*.35, .7)); M[IX('foot'+e)] = about(turn(at('toe'+e)-at('foot'+e), toe-E), at('foot'+e), E); M[IX('toe'+e)] = about(np.eye(3), at('toe'+e), toe)
        S = pt('chest', at('arm'+e)); E = limb('chest', 'arm'+e, 'fore'+e, 'hand'+e, np.array((S[0]+.012, s*.036, .036)), (-1, 0, -.1)); M[IX('hand'+e)] = about(np.eye(3), at('hand'+e), E)
    for n, k in (('pelvis', 1.34), ('spine1', 1.30), ('spine2', 1.18), ('chest', 1.08), ('thighL', 1.40), ('thighR', 1.40), ('shinL', 1.20), ('shinR', 1.20)): M[IX(n)] = M[IX(n)]@about(np.diag((1., k, 1.)), at(n), at(n))   # he spreads when he sits
    chain(M, TAIL, pt('pelvis', at('tail0')), tail if tail is not None else [(-.6, 0, -.5), (-.9, .2, -.2), (-.8, .5, 0), (-.5, .8, 0), (0, 1, 0), (.4, .9, 0), (.6, .7, .1)]); return np.array(root)@M
def fur_on(S, name, V, F, n, ln, paint, flow, lift=.45, rad=.00026, seed=1, mess=.22):
    rng = np.random.default_rng(seed); T = np.array([t for f in F for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))[:len(f)-2]]); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; fn = np.cross(b-a, c-a); A = np.linalg.norm(fn, axis=1); vn = np.zeros_like(V); [np.add.at(vn, T[:, k], fn) for k in range(3)]; vn = unit(vn)
    i = rng.choice(len(T), n, p=A/A.sum()); r = rng.random((n, 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1-r, r); w = np.c_[1-r.sum(1), r]; P = (V[T[i]]*w[..., None]).sum(1); N = unit((vn[T[i]]*w[..., None]).sum(1)); t = flow(P, N); t = unit(t-N*(t*N).sum(1, keepdims=True)); D = unit(N*lift+t*(1-lift)+rng.normal(0, mess, (n, 3))*.6); L = np.broadcast_to(ln(P) if callable(ln) else ln, n)*(.62+.6*rng.random(n))
    hairs(S.collection, name, P, D, N, L, dye(paint(P, N)*(.86+.28*rng.random(n))[:, None]), np.where(rng.random(n) < .3, rad*.65, rad), 5, .24, hair_mat(name, .30, pale=.5), .16)
down = lambda P, N: np.broadcast_to(np.array((0, 0, -1.)), P.shape)+.04*np.stack([np.sin(P[:, 2]*40), np.cos(P[:, 0]*37), 0*P[:, 0]], 1)
def tabby(k): s = sm(.30, .80, k)[:, None]; return mix(mix(MID, PALE, .30), DARK, s)

# ---------------------------------------------------------------- the suspect, melted: one smooth body with his face in it, and not a hair
import base64, openvdb as vdb
arr = lambda k, t: np.frombuffer(base64.b64decode(C['arrays'][k]['data']), t); HQ = C['head']; HB = sdf.Body(); HB.lo, HB.h = np.array(HQ['lo']), HQ['h']; HB.D = arr('hsdf', '<u2').reshape(HQ['n'][::-1]).transpose(2, 1, 0)/65535*.04-.02; HM = (arr('hmap', 'u1').reshape(64, 128, 3)/255.)**2
smin = lambda a, b, k: (lambda h: np.minimum(a, b)-h*h*k/4)(np.maximum(k-np.abs(a-b), 0)/k)
def syrup(phase, pale=0., band=1., P=None):   # the same tabby bands as the liquid in the game
    n = .5+.5*np.clip(fb(P, 9, 2, 5.), -1, 1); b = .5+.5*np.cos(TAU*(phase+.10*n)); dark = sm(.40, .86, b)*band; fine = sm(.80, 1., .5+.5*np.cos(TAU*(phase*3+.4*n)))*band; L = lambda a, b, t: a+(np.array(b)-a)*np.asarray(t)[:, None]
    c = L(np.broadcast_to(np.array((.66, .225, .038)), P.shape), (.72, .315, .080), .55*n); c = L(c, (.36, .090, .012), fine*.35); c = L(c, (.235, .050, .0065), dark*.92); return L(c, (.86, .66, .45), sm(.22, .70, pale*np.ones(len(P))))
def face(P, M):   # his head in the liquid: how far away it is, and its markings
    I = np.array(M.inverted()); k = M.to_scale()[0]; Q = P@I[:3, :3].T+I[:3, 3]; hi = HB.lo+HB.h*(np.array(HB.D.shape)-1); q = np.clip(Q, HB.lo, hi); d = np.full(len(P), 9.); near = np.linalg.norm(Q-q, axis=1) < .05; d[near] = (HB.sample(q[near])+np.linalg.norm(Q-q, axis=1)[near])*k; return d, Q
def marks(Q):
    r = unit(Q-np.array(HQ['c'])); u, v = (np.arctan2(r[:, 1], r[:, 0])/TAU+.5)*128-.5, np.clip((np.arcsin(np.clip(r[:, 2], -1, 1))/math.pi+.5)*64-.5, 0, 62.999); i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = (u-i)[:, None], (v-j)[:, None]; T = lambda y, x: HM[y, x % 128]; c = (T(j, i)*(1-a)+T(j, i+1)*a)*(1-b)+(T(j+1, i)*(1-a)+T(j+1, i+1)*a)*b; return c**np.array((1., 1.10, 1.22))*1.04
def goo():
    m = pmat('goo', rough=.20, attr=True, coat=1.); b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Coat Roughness'].default_value = .035; b.inputs['Subsurface Weight'].default_value = .30; b.inputs['Subsurface Radius'].default_value = (1, .42, .16); b.inputs['Subsurface Scale'].default_value = .010; return m
def melted(S, name, D, lo, h, M, paint, more=None, blend=.026, pupil=.5, lid=.26, fix=None):   # D: a grid of his body, below zero inside. paint: colours at points
    def mesh(D): b = sdf.Body(); b.lo, b.h, b.D = np.asarray(lo, 'f8'), h, np.ascontiguousarray(D, 'f4'); return b, *b.mesh()   # openvdb reads the memory as it lies
    _, V, F = mesh(D); g = vdb.FloatGrid.createLevelSetFromPolygons(V-lo, triangles=np.array([f for f in F if len(f) == 3], 'i4').reshape(-1, 3), quads=np.array([f for f in F if len(f) == 4], 'i4').reshape(-1, 4), transform=vdb.createLinearTransform(h), halfWidth=.04/h); E = np.full(D.shape, .04, 'f4'); g.copyToArray(E); E = np.where(D < 0, -np.abs(E), np.abs(E))
    n = np.array(D.shape); G = np.stack(np.meshgrid(*[lo[i]+h*np.arange(n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3); c = np.array(M@Vector(HQ['c'])); hd = np.full(len(G), 9.); near = np.linalg.norm(G-c, axis=1) < .16; hd[near] = face(G[near], M)[0]; E = smin(E.ravel(), hd, blend)
    if more is not None: E = smin(E, more(G), .030)
    b, V, F = mesh(E.reshape(n)); o = ob(name, V, F, goo()); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; m.factor = .5; V = np.array([v.co for v in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().vertices]); o.modifiers.remove(m)
    if fix: V = fix(V)
    o.data.vertices.foreach_set('co', V.astype('f4').ravel()); d, Q = face(V, M); w = sm(.0075, -.0015, d)[:, None]; col = paint(V)*(1-w)+marks(Q)*w; o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(V))].astype('f4').ravel()); o.data.update()
    hb = np.array(M); col = bpy.data.collections.new('eyes'); S.collection.children.link(col); add_eyes(col, hb, pupil, 1.10, .0016); r = float(Z['eyer'])*1.045*1.10*1.075; m = goo()
    for c, R in zip(Z['eye'], Z['eyeR']):   # heavy lids, made of the same stuff
        nu, nv = 120, 60; th, ph = np.meshgrid(np.linspace(0, math.pi*.60, nv), np.linspace(0, TAU, nu, endpoint=False), indexing='ij'); L = np.stack([np.cos(th), np.sin(th)*np.cos(ph), np.sin(th)*np.sin(ph)], -1).reshape(-1, 3); y = L[:, 1]; top = mix(1.02, -.30, lid)-.30*y*y; k = np.minimum(L[:, 2]-top, 0); L[:, 2] -= k*(k > -.12); ok = k > -.12; X = (c+R[:, 0]*.0016+L*r@R.T)@hb[:3, :3].T+hb[:3, 3]; F = [f for f in ((i*nu+j, i*nu+(j+1) % nu, (i+1)*nu+(j+1) % nu, (i+1)*nu+j) for i in range(nv-1) for j in range(nu)) if ok[list(f)].all()]; ob('lid', X, F, m, np.broadcast_to(np.array((.70, .275, .062)), X.shape))
    return o

# ---------------------------------------------------------------- the paintings
def ruff(c, tilt, r0, r1, n, amp, m, layers=3, thick=.006):
    R = sdf.rot('y', tilt)
    for k in range(layers):
        def f(u, v, k=k): a = v*TAU; r = mix(r0, r1*(1-.05*abs(k-1)), u); q = sm(.0, .45, u); z = amp*q*np.sin(a*n+k*2.1)+thick*(k-(layers-1)/2)*1.9; a2 = a+q*.055*np.sin(2*(a*n+k*2.1)); return np.stack([r*np.cos(a2), r*np.sin(a2), z], 1)@R.T+np.asarray(c)
        sheet('ruff', f, 26, n*22, m, (0, 1))
def backdrop(c, y=.9, n=(1, 0, 0), size=6, rough=.9):   # a wall far behind, facing direction n
    n = unit(np.asarray(n, 'f8')); s = np.cross((0, 0, 1.), n); return sheet('wall', lambda u, v: -n*y+np.outer((u-.5)*size, s)+np.outer((v-.5)*size, (0, 0, 1.)), 2, 2, mat('wall', c, rough))
def gentleman(S):
    a = math.radians(-24); eye = lambda p: Vector(p); add_cat(S, solve({}, head_at((.176, 0, .312), 0, -.02, .03, 1.18)), None, .28, HEAD)
    ruff((.156, 0, .246), .13, .040, .134, 23, .0125, mat('linen', (.86, .84, .78), .8, Subsurface_Weight=.25, Subsurface_Radius=(.004, .003, .002)))
    B = sdf.Body().ball((.150, 0, .120), (.092, .112, .100), k=.03).ball((.150, 0, .195), (.055, .075, .035), k=.04).limb([(.150, .095, .175), (.150, .150, .110), (.175, .165, .0)], [.040, .052, .042], k=.03, smooth=5).limb([(.150, -.095, .175), (.150, -.150, .110), (.175, -.165, .0)], [.040, .052, .042], k=.03, smooth=5).ball((.150, 0, -.02), (.105, .125, .15), k=.04)
    melt(B, .003, 'doublet', velvet('black velvet', (.012, .011, .012), .5), lambda V, N: .0016*np.sin(np.arctan2(V[:, 1], V[:, 0]-.15)*46)*sm(.21, .16, V[:, 2])+.004*fb(V, 16))
    g = gold(); X = lambda y, z: float(B.sample(np.array([[x, y, z] for x in np.linspace(.15, .32, 400)])).searchsorted(0)) if 0 else .15+.17*np.argmax(B.sample(np.array([[x, y, z] for x in np.linspace(.15, .32, 400)])) > 0)/399
    for z in np.arange(.196, -.06, -.021): ball('button', (X(0, z)+.004, 0, z), .0048, g, nu=16, nv=24)
    t = np.linspace(-1, 1, 64); Y = t*.088; Q = .194-.082*(1-t*t)**.8; P = np.array([(X(y, z)+.006, y, z) for y, z in zip(Y, Q)])
    for i, p in enumerate(P): d = unit(P[min(i+1, 63)]-P[max(i-1, 0)]); ball('link', p, (.0044, .0018 if i % 2 else .0034, .0034 if i % 2 else .0018), g, turn((1, 0, 0), d), nu=12, nv=16)
    fx, fz = P[32][0]+.004, P[32][2]-.028; ball('medal', (fx, 0, fz), (.004, .024, .0095), g, nu=24, nv=32); sheet('fin', lambda u, v: np.stack([fx+.002*np.cos(v*TAU), -.018-u*.018, fz+(.002+u*.011)*np.sin(v*TAU)], 1), 6, 12, g, (0, 1)); ball('eye', (fx+.004, .015, fz+.002), .0018, mat('dot', (.01, .01, .01), .2), nu=8, nv=12)
    c = Vector((.95*math.cos(a), .95*math.sin(a), .315)); backdrop((.10, .066, .036), .75, (math.cos(a), math.sin(a), 0)); camera(S, c+Vector((.16, 0, 0)), (.182, .004, .262), 25)
    lamp(S, (.62, -.62, .82), (.2, 0, .28), 9, .22, (1, .84, .62)); lamp(S, (.8, .7, .3), (.2, 0, .25), .7, .6, (.8, .85, 1)); lamp(S, (-.35, .55, .75), (.15, 0, .3), 3.2, .25, (1, .8, .6)); lamp(S, (-.2, .3, .2), (-.6, -.1, .35), 1.3, .3, (1, .75, .5))
def pearl(S):
    add_cat(S, solve({}, head_at((.186, 0, .302), 0, .03, -.07)), None, .55, HEAD); blue, yel = mat('blue', (.055, .16, .42), .7, Sheen_Weight=.3), mat('yellow', (.72, .47, .10), .75, Sheen_Weight=.3)
    f1 = unit(np.array((.096, 0, .058))); c0 = np.array((.1975, 0, .3405))
    def band(k):
        def f(u, v): a = u*TAU; b = v*TAU; o = c0+np.outer(np.cos(a)*(.0545+k*.004), f1)+np.outer(np.sin(a)*(.0600+k*.002), (0, 1, 0)); out = unit(np.outer(np.cos(a), f1)+np.outer(np.sin(a), (0, 1, 0))); n = np.cross(f1, (0, 1., 0)); r = .0118*(1+.15*np.sin(b*3+a*5+k*2)+.07*np.sin(b*6-a*7)); return o+out*(r*.62*np.cos(b))[:, None]+np.outer(r*1.05*np.sin(b)+k*.0165, n)
        return f
    for k in (-.40, .48): sheet('band', band(k), 260, 40, blue, (1, 1))
    sheet('swirl', lambda u, v: (lambda p, a: np.array((.158, 0, .372))+(np.stack([np.sin(p)*np.cos(a)*.053, np.sin(p)*np.sin(a)*.053, np.cos(p)*.049], 1)*(1+.055*np.abs(np.sin(a*3.5+p*2.6))**.7*np.sin(p))[:, None])@sdf.rot('y', -.45).T)(u*math.pi*.80, v*TAU), 120, 260, yel, (0, 1)); ball('crown', (.156, 0, .366), (.050, .050, .044), yel, sdf.rot('y', -.5), 0, 8, 90, 140)
    def fall(s, w0, w1, x1, z1, y1):
        def f(u, v): q = (v-.5)*2; w = mix(w0, w1, sm(0, .8, u)); fold = .0055*np.sin(q*7+u*3+s)+.003*np.sin(q*15-u*4); x = .126-x1*np.sin(u*1.5)+fold; z = .380+.018*np.sin(u*math.pi)*(1-u)-z1*u**1.25; return np.stack([x-.006*q*q, y1*u+q*w, z], 1)
        return sheet('fall', f, 90, 60, yel)
    fall(0, .030, .030, .012, .235, .062); fall(2, .018, .020, .004, .19, .088); tube('knot', [(.140, -.02, .388), (.128, 0, .396), (.126, .022, .386)], [.012, .016, .011], yel, 24, 10, lambda u, v: 1+.12*np.sin(v*TAU*4+u*9))
    p = np.array((.180, .0600, .2915)); ball('pearl', p, .0098, mat('pearl', (.83, .81, .77), .10, Coat_Weight=1., Coat_Roughness=.02, Subsurface_Weight=.3, Subsurface_Radius=(.004, .004, .004))); tube('hook', [p+(0, 0, .009), p+(.001, -.001, .018), (.186, .0560, .326)], .0008, gold(), 8)
    R = sdf.rot('z', -.85); q = lambda x, y, z: np.array((.15, 0, 0))+R@np.array((x, y, z)); B = sdf.Body().ball(q(0, 0, .075), (.10, .13, .115), k=.03, R=R).ball(q(0, 0, .17), (.055, .078, .045), k=.05, R=R).limb([q(0, .09, .135), q(.02, .15, .05), q(.06, .17, -.06)], [.050, .058, .052], k=.04, smooth=5).limb([q(0, -.09, .135), q(.02, -.15, .05), q(.06, -.17, -.06)], [.050, .058, .052], k=.04, smooth=5)
    melt(B, .003, 'jacket', mat('jacket', (.36, .20, .055), .6, Sheen_Weight=.3), lambda V, N: .011*np.abs(np.sin(V[:, 2]*26+V[:, 1]*30+2.5*fb(V, 7, 2)))**.7+.004*fb(V, 22, 3))
    def collar(u, v): a = u*TAU; r = .040+.050*v**.8; return np.array((.147, 0, .246))+np.stack([r*np.cos(a), r*np.sin(a), -.040*v**1.6+.010*np.sin(v*math.pi)+.0022*np.sin(a*9+2*np.sin(a*4))*v-.14*r*np.cos(a)], 1)
    sheet('collar', collar, 260, 30, mat('white', (.84, .82, .76), .8), (1, 0)); a = math.radians(27); backdrop((.006, .007, .007), .8, (math.cos(a), math.sin(a), 0)); camera(S, (.185+.92*math.cos(a), .92*math.sin(a), .325), (.172, .016, .278), 19.5)
    lamp(S, (.95, -.40, .72), (.2, 0, .31), 8.5, .24, (1, .93, .82)); lamp(S, (.4, .9, .35), (.18, 0, .28), .55, .7, (.8, .85, 1))
def evidence(S):
    wood, linen, cloth = mat('table', (.085, .045, .022), .35), mat('linen', (.80, .77, .70), .85), velvet('cloth', (.030, .062, .050), .4); T0 = 0.
    box('table', (-.75, -.30, -.05), (.75, .55, 0), wood); box('apron', (-.72, -.27, -.5), (.72, .5, -.05), wood)
    def drape(u, v): x = mix(-.62, .02, u); s = v*.70; e = .315; y = np.where(s < e, .22-s*1.65, -.30-.012); z = np.where(s < e, .004, .004-(s-e)); k = sm(e-.05, e+.05, s); y2 = y-k*(.012+.018*np.sin(x*52+np.sin(x*21)*2)*sm(e, e+.18, s)); return np.stack([x+.012*np.sin(s*22+x*8)*k, y2, z+(1-k)*.006*(1+np.sin(x*31+y*27)*np.sin(y*36-x*11))], 1)
    sheet('cloth', drape, 260, 220, cloth)
    # him
    jc = np.array((-.205, .02, .006)); r = .094; g = glass(); out = [(0, .002), (.07, .002), (r, .008), (r, .03), (r, .19), (r-.006, .212), (r-.022, .226), (r-.022, .238), (r-.012, .246), (r-.010, .252)]; inn = [(a-.0034 if a > .05 else a, max(b, .0065)) for a, b in out[::-1]]; lathe('jar', out+[(r-.0125, .2545)]+inn[1:], g, jc, n=5)
    yaw = math.radians(-78); h = Vector(jc)+Vector((0, .006, .143)); M = head_at(h-Vector((.028*math.cos(yaw), .028*math.sin(yaw), 0)), yaw, -.02, .10, .86); ri, z0, z1 = r-.0034+.0004, jc[2]+.0061, jc[2]+.109; g3 = .0019; lo = jc+(-.105, -.105, -.004); n = np.ceil(np.array((.21, .21, .27))/g3).astype(int); G = np.stack(np.meshgrid(*[lo[i]+g3*np.arange(n[i]) for i in range(3)], indexing='ij'), -1); q = np.hypot(G[..., 0]-jc[0], G[..., 1]-jc[1]); z = G[..., 2]
    lip = z1+.0045*sm(ri-.016, ri, q)+.0016*np.sin(q*170); D = np.maximum(np.maximum(q-ri, z0-z), z-lip)   # it creeps a little way up the glass
    def snug(V): q = np.hypot(V[:, 0]-jc[0], V[:, 1]-jc[1]); k = np.where((q > ri-.0035) & (V[:, 2] < z1-.002) & (V[:, 2] > z0+.003), ri/np.maximum(q, 1e-6), 1.)[:, None]; V[:, :2] = jc[:2]+(V[:, :2]-jc[:2])*k; return V
    ang = lambda P: np.arctan2(P[:, 1]-jc[1], P[:, 0]-jc[0]); melted(S, 'poured', D, lo, g3, M, lambda P: syrup((P[:, 2]-jc[2])*17+.42*np.sin(ang(P)*2+.6)+.55*fb(P, 11, 2), .85*sm(.25, .6, fb(P, 9, 2, 3.)), 1., P), pupil=.55, lid=.22, fix=snug)
    # what he did
    vp = [(0, 0), (.030, 0), (.034, .006), (.031, .016), (.050, .045), (.066, .090), (.064, .125), (.046, .155), (.026, .172), (.023, .195), (.031, .212), (.033, .216)]; R = sdf.rot('z', -1.15)@sdf.rot('x', math.radians(-94)); pic = picture(os.path.join(ROOT, 'web/img/vase.webp'), 0, .12); lathe('vase', vp+[(.030, .214), (.021, .195), (.024, .172)], pic, (-.035, .150, .068), R, 128, uv=lambda u, v: np.stack([v, .672+.32*np.clip(u*1.2, 0, 1)], 1))
    ball('spill', (.135, .02, .0006), (.095, .070, .0022), mat('water', (.02, .02, .02), .02, Transmission_Weight=1., IOR=1.33), None, .35, 7)
    pl = np.array((.325, -.03, .004)); lathe('plate', [(0, .003), (.075, .003), (.088, .010), (.128, .018), (.131, .0195), (.128, .0205), (.088, .0125), (.074, .0055), (0, .0055)], mat('pewter', (.36, .36, .35), .30, Metallic=1.), pl); bone = mat('bone', (.80, .72, .56), .5); sp = lambda t: pl+np.array((mix(-.090, .080, t), -.018*np.sin(t*3)+.008, .0125+.004*np.sin(t*math.pi))); tube('spine', [sp(t) for t in np.linspace(0, 1, 12)], np.linspace(.0026, .0012, 12), bone, 10, 6, lambda u, v: 1+.25*np.sin(u*260))
    for t in np.linspace(.14, .86, 17):
        L = .034*math.sin(math.pi*(t*.80+.12)); c = sp(t)
        for s in (-1, 1): tube('rib', [c, c+(L*.30, s*L*.55, .008*(1-t)), c+(L*.62, s*L, -.004)], [.0011, .0009, .0004], bone, 6, 4)
    ball('skull', sp(0)+(-.019, 0, .001), (.026, .016, .0105), bone, None, .16, 9); ball('socket', sp(0)+(-.022, -.008, .009), (.0052, .0048, .0032), mat('hole', (.015, .01, .008), .4)); sheet('tail', lambda u, v: sp(1)+np.stack([u*.034, (v-.5)*2*(.003+u*.026)*(1+.05*np.sin(v*40)), .002+.003*np.sin(v*50)*u-.004*u], 1), 14, 90, bone)
    lem = lambda n: mat(n, (.86, .56, .035), .36, Subsurface_Weight=.25, Subsurface_Radius=(.01, .008, .002)); lp = [(0, -.043), (.005, -.041), (.010, -.036), (.024, -.025), (.0305, 0), (.024, .025), (.010, .036), (.004, .040), (0, .041)]
    for c, a, b in (((.420, .165, .0305), 1.35, .5), ((.470, .105, .0305), 1.5, 2.3)): lathe('lemon', lp, lem('lemon'), c, sdf.rot('z', b)@sdf.rot('x', a), 90, lambda u, v: 1+.012*np.sin(u*93+v*7)*np.sin(v*TAU*22))
    c = np.array((.165, -.165, .0295)); lathe('bare', lp, mat('pith', (.88, .74, .38), .5, Subsurface_Weight=.5, Subsurface_Radius=(.01, .008, .003)), c, sdf.rot('z', .3)@sdf.rot('x', 1.45), 60)
    def peel(u, v): a = u*TAU*2.6+1.2; r = .0295+.006*np.sin(u*9); q = (v-.5)*.017; y = -.196-.115*sm(0, .33, u); z = np.where(u < .33, .034-.02*u, 0)+np.where(u >= .33, .027-(u-.33)*.27, 0); return np.stack([.177+r*np.cos(a)*1.0+.03*u, y+r*.62*np.sin(a), z+q+.010*np.cos(a)], 1)
    sheet('peel', peel, 240, 8, lem('peel'))
    gp = [(0, .0), (.033, .001), (.034, .004), (.010, .012), (.008, .03), (.012, .042), (.031, .060), (.037, .085), (.033, .112), (.031, .1125), (.0345, .085), (.028, .0625), (0, .050)]; lathe('goblet', gp, g, (.330, .235, .036), sdf.rot('z', 1.95)@sdf.rot('x', 1.42)); ball('ring', (-.02, -.20, .004), (.016, .016, .004), gold())
    for i, (x, y, a) in enumerate(((.055, -.075, .9), (.030, -.130, .7), (.075, -.180, .8), (.045, -.240, .7))):   # wet paw prints
        w = mat('wet', (.012, .008, .006), .06); R = sdf.rot('z', a); ball('pad', np.array((x, y, .0005))+R@np.array((0, 0, 0)), (.0068, .0085, .0007), w, R, nu=12, nv=20); [ball('toe', np.array((x, y, .0005))+R@np.array((.0105*math.cos(b), .0115*math.sin(b), 0)), (.0030, .0026, .0006), w, R, nu=8, nv=12) for b in (-.95, -.32, .32, .95)]
    backdrop((.030, .023, .015), .62, (0, -1, 0)); camera(S, (.09, -1.55, .43), (.052, .02, .080), 27.5); lamp(S, (-.95, -.75, .95), (0, .05, .05), 34, .32, (1, .87, .68)); lamp(S, (1.1, -1.1, .5), (.1, 0, .1), 2.4, .8, (.75, .85, 1)); lamp(S, (-.75, .35, .55), (-.1, .7, .3), 5, .3, (1, .8, .55)); lamp(S, (-.30, .42, .42), tuple(jc+(0, 0, .13)), 3.5, .12, (1, .9, .75))
def wanderer(S):
    R = [(-.75, -.12, -.55), (-.75, -.35, -.55), (-.5, -.6, -.55), (-.3, -.75, -.6), (-.35, -.6, -.75), (-.5, -.35, -.7), (-.5, -.25, -.35)]; add_cat(S, sitting(look=(.20, .06), tail=R), None)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=8, radius=1); o = bpy.context.object; me = o.data; n = len(me.vertices); D = np.empty(n*3); me.vertices.foreach_get('co', D); D = unit(D.reshape(-1, 3)); q = fb(D, 1.6, 6); rid = 1-np.abs(fb(D*np.array((1, 1, 2.4)), 2.7, 6, 4.)); V = D*np.array((.50, .62, .66))*(1+.30*q+.42*(rid-.72))[:, None]; V[:, 2] -= .60; flat = sm(.26, .13, np.hypot(V[:, 0]+.03, V[:, 1])); V[:, 2] = np.where(D[:, 2] > 0, V[:, 2]*(1-flat)+(.004*fb(V, 30, 2)-.002)*flat, V[:, 2]); V[:, 2] = np.minimum(V[:, 2], .0+.30*sm(.20, .5, np.hypot(V[:, 0], V[:, 1]))*0+.004)
    me.vertices.foreach_set('co', V.ravel()); c = mix(np.array((.052, .042, .034)), np.array((.19, .16, .125)), sm(-.5, .6, fb(V, 9, 5))[:, None])*(.55+.6*sm(-.3, .5, fb(V, 40, 3)))[:, None]; me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[c, np.ones(n)].astype('f4').ravel()); me.materials.append(mat('rock', (1, 1, 1), .85, True)); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.update()
    m = picture(os.path.join(BUILD, 'matte.png'), 1.0); w = 9.6; sheet('fog', lambda u, v: np.stack([np.full(len(u), 5.), (.5-u)*w, (v-.5)*w/1.5+.02], 1), 2, 2, m, uv=lambda u, v: np.stack([u, v], 1))
    camera(S, (-1.62, -.10, .36), (0, .0, .112), 42); lamp(S, (1.4, 1.6, 1.7), (0, 0, .15), 62, .9, (1, .92, .80)); lamp(S, (-1.6, -1.2, .8), (0, 0, .1), 15, 1.4, (.62, .76, 1)); S.world.node_tree.nodes['Background'].inputs[0].default_value = (.26, .32, .40, 1)
def assets(S):
    red, gd = velvet('red velvet', (.150, .006, .010), .45), gold(); Z0, Y0, r = .44, -.30, .055
    S1, S2, S3, S4 = .60, .60+r*math.pi/2, .60+r*math.pi/2+Z0-r-.035, .60+r*math.pi/2+Z0-r-.035+.035*math.pi/2
    def path(s):   # across the seat, over the edge, down the skirt and out along the floor: position and outward normal
        s = np.asarray(s, 'f8'); a = np.clip((s-S1)/r, 0, math.pi/2); b = np.clip((s-S3)/.035, 0, math.pi/2); y = .30-np.minimum(s, S1)-r*np.sin(a)-.035*(1-np.cos(b))-np.maximum(s-S4, 0); z = Z0-r*(1-np.cos(a))-np.clip(s-S2, 0, S3-S2)-.035*np.sin(b); q = a-b; return y, z, -np.sin(q), np.cos(q)
    def seat(u, v): x = (u-.5)*1.72; s = v*S3; y, z, ny, nz = path(s); k = .004*np.sin(x*23+s*9)*np.sin(s*21)+(.007*np.abs(np.sin(x*17))**.6)*sm(S2+.10, S2+.13, s); return np.stack([x, y+ny*k, z+nz*k], 1)
    sheet('seat', seat, 700, 200, red); X = np.linspace(-.86, .86, 60); tube('braid', [(x, Y0-.060, Z0-r-.115+.002*math.cos(x*40)) for x in X], .0085, gd, 12, 4, lambda u, v: 1+.22*np.sin(u*420+v*TAU))
    def back(u, v):   # button tufting on a camel back
        x = (u-.5)*1.72; h = .44+.16*np.exp(-(x/.42)**2); z = Z0-.03+v*h; a, b = x/.15+z/.13, x/.15-z/.13; d = np.abs(np.sin(a*math.pi/2)*np.sin(b*math.pi/2))**.42; e = sm(0, .06, v)*sm(1, .90, v); return np.stack([x, .30-.055*d*e-.03*e+.05*sm(.93, 1, v), z], 1)
    sheet('back', back, 520, 300, red); tube('crest', [(x, .315, Z0-.02+.44+.16*math.exp(-(x/.42)**2)) for x in X], .021, gd, 16, 3, lambda u, v: 1+.16*np.sin(u*190)*np.cos(v*TAU))
    # him, as a layer of icing: a flat outline first, then thickness, then wrapped over the sofa
    drips = [(-.285, .775, .020), (-.215, .925, .031), (-.125, .745, .020), (-.02, 1.02, .058), (.105, .80, .024), (.180, .985, .030), (.265, .745, .020), (.315, .84, .017)]; nx, ns = 460, 700; U, W = np.meshgrid(np.linspace(-.52, .52, nx), np.linspace(.06, 1.52, ns), indexing='ij')
    def smin(a, b, k): h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b)-h*h*k/4
    def el(cx, cs, rx, rs): a, b = np.hypot((U-cx)/rx, (W-cs)/rs), np.hypot((U-cx)/rx**2, (W-cs)/rs**2); return a*(a-1)/np.maximum(b, 1e-6)
    d = smin(el(0, .40, .335, .235), el(.03, .56, .335, .115), .08)
    for x, e, w in drips: t = np.clip((W-.52)/(e-.52), 0, 1); q = np.hypot(U-x-.010*np.sin(W*17+x*30)*sm(.68, .9, W), W-(.52+t*(e-.52))); d = smin(d, q-w*(1+.75*sm(.45, 0, t)+(.42*sm(.72, 1, t) if e < 1.01 else 0)), .055)
    d = smin(d, el(.0, 1.235, .235, .125), .07); d = smin(d, el(.17, 1.31, .11, .06), .05); T = .050*sm(.78, .45, W)+.024+.012*sm(1.02, 1.12, W)
    for x, e, w in drips[:3]+drips[4:]: T = T+w*.62*np.exp(-((U-x)/(w*1.3))**2-((W-e)/(w*1.7))**2)
    e = np.clip(-d/.040, 0, 1); H = T*np.sqrt(np.maximum(1-(1-e)**2, 0))-np.maximum(d, 0)*1.5-.004*(d > 0); ss = np.linspace(.06, 1.52, 1460); py, pz, ny, nz = path(ss); g3 = .0034; lo = np.array((-.40, -.56, -.02)); n = np.ceil(np.array((.80, .72, .98))/g3).astype(int); ax = [lo[i]+g3*np.arange(n[i]) for i in range(3)]; yy, zz = (a.ravel() for a in np.meshgrid(ax[1], ax[2], indexing='ij')); near = np.concatenate([((a[:, None]-py)**2+(b[:, None]-pz)**2).argmin(1) for a, b in zip(np.array_split(yy, 60), np.array_split(zz, 60))]); up = (yy-py[near])*ny[near]+(zz-pz[near])*nz[near]
    iu = np.clip((ax[0]+.52)/1.04*(nx-1), 0, nx-1.001); iw = np.clip((ss[near]-.06)/1.46*(ns-1), 0, ns-1.001); a, b = np.floor(iu).astype(int), np.floor(iw).astype(int); fa, fb_ = (iu-a)[:, None], (iw-b)[None]; Hh = (H[a][:, b]*(1-fa)+H[a+1][:, b]*fa)*(1-fb_)+(H[a][:, b+1]*(1-fa)+H[a+1][:, b+1]*fa)*fb_; D = np.maximum(np.maximum(up[None]-Hh, -.012-up[None]), 0*Hh-9).reshape(n)*.7
    yaw = math.radians(-94); M = head_at((-.075, -.130, .546), yaw, .04, -.10, 1.08); tl = sdf.spline(np.array([(.225, .03, .47), (.240, .034, .53), (.254, .036, .59), (.250, .036, .640), (.228, .036, .682), (.208, .036, .715), (.215, .036, .750)]), 10); tr = np.interp(np.linspace(0, 1, len(tl)), [0, .12, .5, .9, 1], [.034, .022, .019, .0165, .0135])
    from mathutils.kdtree import KDTree; kd = KDTree(len(tl)); [kd.insert(p, i) for i, p in enumerate(tl)]; kd.balance()
    def tail(P): d = np.full(len(P), 9.); q = np.nonzero((P[:, 2] > .43) & (np.abs(P[:, 0]-.225) < .09) & (np.abs(P[:, 1]-.034) < .07))[0]; f = [kd.find(p) for p in P[q]]; d[q] = [r[2] for r in f]-tr[[r[1] for r in f]]; return d
    def paint(P):
        i = np.concatenate([((a[:, None]-py)**2+(b[:, None]-pz)**2).argmin(1) for a, b in zip(np.array_split(P[:, 1], 80), np.array_split(P[:, 2], 80))]); q = np.stack([P[:, 0], ss[i]*.42, 0*P[:, 0]], 1); c = syrup(P[:, 0]*8.6+1.15*fb(q, 5.5, 3), .8*sm(.30, .62, fb(q, 7, 2, 3.)), 1., P); t = tail(P); k = np.nonzero(t < .012)[0]; f = np.array([kd.find(p)[1] for p in P[k]], int); w = (sm(.012, .001, t[k])*sm(.50, .56, P[k, 2]))[:, None] if len(k) else 0
        if len(k): c = c.copy(); c[k] = c[k]*(1-w)+syrup(f/len(tl)*7.5, 0., 1., P[k])*w
        return c
    melted(S, 'icing', D, lo, g3, M, paint, tail, .034, .34, .30)
    par = mat('floor', (.11, .050, .024), .20, Coat_Weight=.4); sheet('floor', lambda u, v: np.stack([(u-.5)*6, (v-.6)*5, 0*u], 1), 2, 2, par); backdrop((.052, .072, .058), .62, (0, -1, 0), 8)
    camera(S, (.22, -2.40, .80), (.02, -.20, .392), 31); lamp(S, (-1.7, -1.3, 1.9), (0, -.1, .4), 120, .4, (1, .86, .68)); lamp(S, (1.7, -1.6, .9), (0, 0, .4), 7, 1., (.7, .8, 1)); lamp(S, (.9, .35, 1.6), (0, 0, .45), 26, .3, (1, .8, .6))
def arrangement(S):
    blk = mat('dress', (.013, .012, .014), .7, Sheen_Weight=.25, Sheen_Roughness=.4); lace = mat('lace', (.78, .78, .74), .9, Subsurface_Weight=.2, Subsurface_Radius=(.004, .004, .004)); wood = mat('chair', (.022, .014, .011), .35)
    B = sdf.Body().ball((.02, 0, .325), (.088, .080, .075), k=.04).limb([(.03, 0, .32), (.022, 0, .42), (-.002, 0, .500)], [.078, .062, .053], k=.05, smooth=5).limb([(.01, 0, .305), (-.12, 0, .300), (-.215, 0, .275)], [.080, .074, .062], k=.05, smooth=5).limb([(-.215, 0, .275), (-.245, 0, .17), (-.265, 0, .07)], [.062, .072, .080], k=.04, smooth=5).ball((-.255, 0, .055), (.115, .085, .035), k=.05).ball((-.03, 0, .20), (.13, .080, .10), k=.06).limb([(.012, -.055, .462), (.020, -.088, .385), (-.095, -.070, .365)], [.028, .031, .022], k=.025, smooth=6)
    melt(B, .003, 'dress', blk, lambda V, N: (.0045*np.sin(V[:, 0]*150+V[:, 2]*22+3*fb(V, 6, 2))+.004*fb(V, 13, 3))*sm(.34, .22, V[:, 2])+.0035*fb(V, 17, 3))
    hk, hy, hp = 1.15, .34, np.array((-.012, 0, .540)); worn = lambda X: hp+hk*(X-hp)@sdf.rot('z', hy).T; add_cat(S, solve({}, head_at(hp, math.pi+hy, -.05, 0, hk)), None, .30, ['head', 'earL', 'earR'])
    def cap(u, v): a = v*TAU; p = u*1.62; w = 1+.035*np.sin(a*26)*sm(.72, 1, u); return np.array((-.030, 0, .558))+np.stack([np.cos(p)*.060*w, np.sin(p)*np.cos(a)*.0665*w, np.sin(p)*np.sin(a)*.0625*w], 1)@sdf.rot('y', -.12).T
    sheet('cap', lambda u, v: worn(cap(u, v)), 50, 240, lace, (0, 1))
    for y in (-.052, .052): sheet('lappet', lambda u, v, y=y: worn(np.stack([-.004+.040*np.sin(u*1.3)+(v-.5)*.034*(1+.1*np.sin(u*60)), y+np.sign(y)*(.010*np.sin(u*2)+.0025*np.sin(v*9+u*7)), .552-u*.150], 1)), 60, 24, lace)
    lathe('cuff', [(.017, 0), (.026, -.006), (.031, -.016), (.030, -.017), (.018, -.004)], lace, (-.098, -.070, .366), sdf.rot('y', math.pi/2+.25), 120, lambda u, v: 1+.07*np.sin(v*TAU*15)); V, F, N, o = melt(sdf.Body().limb([(-.095, -.068, .364), (-.125, -.062, .358)], [.0145, .0165], k=.01).ball((-.133, -.060, .355), (.019, .017, .014), k=.012), .0016, 'paw', mat('skin', MID*.5, .8)); fur_on(S, 'paw fur', V, F, 26000, .0058, lambda P, N: mix(MID, np.array((.88, .80, .70)), sm(-.108, -.126, P[:, 0])[:, None]), lambda P, N: np.broadcast_to(np.array((-1, 0, -.15)), P.shape), .3, .0002); box('hanky', (-.150, -.082, .3445), (-.070, -.035, .3475), lace, .001)
    for x, z0, z1, l in ((.088, 0, .235, 0), (.108, .235, .56, .035), (-.13, 0, .235, 0)):
        for y in (-.082, .082): tube('post', [(x+l*.4 if z0 == 0 else x, y, z0), (x, y, (z0+z1)/2), (x+l, y, z1)], .0075, wood, 12)
    box('seat', (-.145, -.092, .228), (.112, .092, .244), wood); [tube('slat', [(.112+q*.035, -.082, .235+q*.325), (.119+q*.035, 0, .235+q*.325), (.112+q*.035, .082, .235+q*.325)], .009, wood, 10) for q in (.45, .72, .97)]; box('stool', (-.375, -.075, .0), (-.185, .075, .028), mat('stool', (.12, .085, .050), .6), .006)
    M = np.repeat(np.eye(4)[None], len(BN), 0); chain(M, TAIL, (.098, -.055, .262), [(.75, -.35, -.6), (.75, -.15, -.65), (.9, 0, -.35), (.95, 0, .15), (.75, 0, .7), (.35, 0, .95), (-.25, 0, .95)]); add_cat(S, M, None, keep=TAIL, eyes=False)
    wy = .34; grey = mat('wall', (.255, .262, .262), .9); sheet('wall', lambda u, v: np.stack([(u-.5)*5, np.full(len(u), wy), v*3], 1), 2, 2, grey); box('skirting', (-2.5, wy-.012, 0), (2.5, wy, .075), mat('dark', (.028, .030, .032), .5)); box('line', (-2.5, wy-.014, .075), (2.5, wy, .083), mat('dark2', (.012, .012, .012), .4)); sheet('floor', lambda u, v: np.stack([(u-.5)*5, wy-v*3, 0*u], 1), 2, 2, mat('floor', (.23, .205, .175), .8))
    def print_on(x, z, w, h, sea):
        y = wy-.016; box('frame', (x-w/2-.014, y-.008, z-h/2-.014), (x+w/2+.014, wy, z+h/2+.014), mat('frame', (.010, .009, .009), .25), .003); box('mount', (x-w/2, y-.010, z-h/2), (x+w/2, y-.006, z+h/2), mat('mount', (.62, .60, .54), .9), 0); a, b = w*.30, h*.27; box('scene', (x-a, y-.012, z-b), (x+a, y-.009, z+b*.92), mat('scene', (.16, .165, .16), .8), 0); box('water', (x-a, y-.0135, z-b), (x+a, y-.010, z-b*.15), mat('river', (.045, .050, .052), .6), 0)
        if sea: ball('moon', (x+a*.35, y-.013, z+b*.45), (.0085, .002, .0085), mat('moon', (.55, .53, .46), .8)); m = mat('ink', (.008, .008, .009), .8); ball('boat', (x-a*.2, y-.014, z-b*.12), (.030, .002, .0075), m); ball('cat', (x-a*.2, y-.015, z+b*.05), (.0085, .002, .0095), m); ball('cathead', (x-a*.2-.005, y-.015, z+b*.27), (.0058, .002, .0052), m); [ball('ear', (x-a*.2-.005+k*.0034, y-.015, z+b*.39), (.0016, .002, .0032), m) for k in (-1, 1)]
    print_on(-.268, .655, .215, .165, True); print_on(.425, .655, .20, .17, False)
    def curtain(u, v): x = -.62+u*.235; return np.stack([x+.01*np.sin(v*5), .14-.024*np.sin(u*TAU*3.6+.4*np.sin(v*4))-.010*np.sin(u*TAU*8.1), v*1.25], 1)
    def flowers(U, W, V): c = np.broadcast_to(np.array((.020, .021, .024)), V.shape).copy(); a, b = U*4.2, W*13; i, j = np.floor(a), np.floor(b); h = lambda k: np.modf(np.abs(np.sin(i*127.1+j*311.7+k*74.7)*43758.5453))[0]; d = np.hypot((a-i-.5-.25*(h(1)-.5))*1.0, (b-j-.5-.3*(h(2)-.5))*1.0); t = np.arctan2(b-j-.5, a-i-.5); r = .20*(1+.35*np.cos(t*5+h(3)*6)); k = (h(4) > .45)*sm(r, r-.06, d); c = mix(c, mix(np.array((.30, .30, .29)), np.array((.42, .13, .025)), (h(5) > .72)[:, None]*1.), k[:, None]); return mix(c, np.array((.09, .10, .10)), ((np.abs(np.sin(a*5.1+np.sin(b*2.3)*1.7)) < .05)*.6)[:, None])
    sheet('curtain', curtain, 420, 700, mat('curtain', (1, 1, 1), .85, True), col=flowers); camera(S, (-.085, -2.30, .420), (-.085, 0, .395), 26.5); lamp(S, (-1.5, -1.5, 1.6), (-.05, 0, .35), 62, 1.0, (1, .95, .87)); lamp(S, (1.5, -1.8, .9), (0, 0, .35), 15, 1.4, (.85, .92, 1)); S.world.node_tree.nodes['Background'].inputs[0].default_value = (.09, .09, .088, 1)

WHAT = {0: gentleman, 1: evidence, 2: wanderer, 3: assets, 4: pearl, 5: arrangement}
def lunch(S):   # a tuna sandwich, painted with all the respect it is owed
    rs = np.random.default_rng(7); bread = mat('crumb', (.86, .72, .48), .82, True, Subsurface_Weight=.15, Subsurface_Radius=(.012, .008, .004)); leaf = mat('leaf', (.16, .36, .045), .38, Subsurface_Weight=.35, Subsurface_Radius=(.004, .010, .002)); tuna = mat('tuna', (.62, .40, .27), .55, Subsurface_Weight=.3, Subsurface_Radius=(.01, .006, .004)); tom = mat('tomato', (.55, .035, .018), .16, Subsurface_Weight=.4, Subsurface_Radius=(.02, .004, .002)); silver = mat('silver', (.62, .61, .58), .16, Metallic=1.)
    box('table', (-.8, -.5, -.06), (.8, .7, 0), mat('table', (.060, .032, .018), .30)); cl = velvet('cloth', (.12, .010, .018), .5)
    def drape(u, v): x = mix(-.36, .36, u); y = mix(.30, -.62, v); k = sm(-.30, -.36, y); z = .006+.004*np.sin(x*25+np.sin(y*17)*1.3)*np.sin(y*21)-k*(y*-1-.33)*1.0; y2 = np.where(y < -.34, -.34-.02-.012*np.sin(x*48+np.sin(x*20)*2), y); return np.stack([x+.02*np.sin(y*9), y2, z], 1)
    sheet('cloth', drape, 220, 240, cl); C = np.array((0, -.02, .012)); lathe('plate', [(0, .004), (.10, .004), (.118, .012), (.182, .024), (.188, .026), (.184, .028), (.118, .0155), (.098, .007), (0, .007)], silver, C, None, 128)
    def slab(name, z0, z1, m, tri, wob=0., seed=0, puff=0., yaw=0., n=220):   # a triangular slice, corners rounded, standing on its long crust
        t = np.linspace(0, TAU, n, endpoint=False); P = []
        for a in t: d = np.array((math.cos(a), math.sin(a))); P.append(d*min(tri/max(d@np.array(q), 1e-6) if d@np.array(q) > 0 else 9 for q in ((0, -1.), (.866, .5), (-.866, .5))))
        P = np.array(P); K = 13; ker = np.hanning(K+2)[1:-1]; P = np.stack([np.convolve(np.r_[P[-K:, i], P[:, i], P[:K, i]], ker/ker.sum(), 'same')[K:-K] for i in (0, 1)], 1); w = 1+wob*(np.sin(t*9+seed)+.7*np.sin(t*17+seed*2)+.5*np.sin(t*31+seed*3)); R = sdf.rot('z', yaw)[:2, :2]
        prof = [(0, 0), (.95, 0), (1, .14), (1.004, .5), (1, .86), (.95, 1), (0, 1)]; k = 40; u = np.linspace(0, 1, k); L = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])]; L /= L[-1]; r = np.interp(u, L, [a for a, _ in prof]); h = np.interp(u, L, [b for _, b in prof]); V = []
        for i in range(k): q = P*(r[i]*w)[:, None]@R.T; V.append(np.c_[q, np.full(n, z0+(z1-z0)*h[i])+puff*np.maximum(1-r[i], 0)*(h[i]-.5)*2])
        V = np.concatenate(V)+C; f = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(k-1) for j in range(n)]; col = None
        if m is bread:   # toasted on the flat, crust on the two outer edges, white crumb where it was cut
            n1 = fb(V, 60, 4); n2 = fb(V, 15, 3, 5.); q = (V-C)[:, :2]@R/tri; cut = sm(-.86, -.98, q[:, 1]); edge = sm(.82, 1.0, np.maximum(q@np.array((.866, .5)), q@np.array((-.866, .5)))); hh = np.repeat(h, n); face = sm(.35, .5, abs(hh-.5)); rim = sm(.72, 1., np.repeat(r, n)); a = lambda *x: np.array(x)[None]; t = lambda v: v[:, None]
            col = mix(mix(a(.80, .56, .27), a(.42, .19, .055), t(np.clip(.38+.75*n2+.35*n1, 0, 1))), a(.90, .79, .58)*t(1+.25*n1), t(1-face)); col = mix(col, a(.34, .145, .042)*t(1+.5*n1), t(edge*.92)); col = mix(col, a(.92, .82, .62)*t(1+.35*n1), t(cut*(1-face))); V = V+.0016*(n1*(.5+cut))[:, None]
        return ob(name, V, f, m, col)
    def half(yaw, off, tip):   # one half, leaning
        n0 = set(bpy.data.objects); z = 0; T = .078
        for nm, h, m, k, wob in (('bread', .022, bread, 1., 0), ('leaf', .006, leaf, 1.10, .045), ('tuna', .020, tuna, 1.0, .028), ('tomato', .008, tom, .93, .012), ('leaf2', .006, leaf, 1.12, .055), ('bread2', .022, bread, 1.01, 0)): slab(nm, z, z+h, m, T*k, wob, yaw*3+z*70, .004 if 'bread' in nm else .001); z += h*.94
        M = Matrix.Translation(off)@Matrix.Rotation(yaw, 4, 'Z')@Matrix.Rotation(tip, 4, 'X')
        for o in set(bpy.data.objects)-n0: o.data.transform(Matrix.Translation(-Vector(C)-Vector((0, 0, 0)))); o.data.transform(M); o.data.transform(Matrix.Translation(Vector(C)))
    half(.15, (-.040, .018, .012), math.radians(74)); half(-.35, (.055, -.055, .010), 0.)
    for i in range(26): a, r = rs.random()*TAU, .09+rs.random()*.07; ball('crumb', C+np.array((math.cos(a)*r, math.sin(a)*r-.01, .016)), .0014+rs.random()*.0022, bread, None, .4, 60, 8, 12)
    for a, x in ((.4, .118), (.9, .137)): lathe('pickle', [(0, -.024), (.006, -.022), (.0105, -.010), (.011, .006), (.007, .020), (0, .023)], mat('pickle', (.10, .18, .025), .22), C+np.array((x, .040+x*.1, .030)), sdf.rot('z', a)@sdf.rot('y', 1.5), 40, lambda u, v: 1+.07*np.sin(v*TAU*6+u*9)*np.sin(u*40))
    lathe('dome', [(.190, 0), (.194, .003), (.186, .010), (.184, .06), (.160, .125), (.105, .165), (.045, .180), (.012, .183), (.010, .196), (.020, .204), (.022, .214), (.014, .224), (0, .226)], silver, (-.150, .290, .125), sdf.rot('z', .42)@sdf.rot('x', math.radians(-74)), 128)
    tube('stick', [np.array((.055, -.055, .115)), np.array((.055, -.055, .05))], (.0016, .0008), mat('wood', (.62, .42, .22), .6)); ball('olive', (.055, -.055, .110), (.0105, .0105, .0135), mat('olive', (.16, .20, .035), .2))
    backdrop((.034, .026, .018), .72, (0, -1, 0)); camera(S, (.05, -1.42, .50), (.0, .05, .118), 23.5); lamp(S, (-.85, -.55, .90), (0, 0, .05), 30, .28, (1, .86, .66)); lamp(S, (.9, -.8, .35), (0, 0, .08), 2.2, .8, (.75, .85, 1)); lamp(S, (.05, .35, .95), (0, .02, .02), 7, .25, (1, .90, .72)); lamp(S, (-.7, .45, .5), (-.1, .72, .3), 4, .3, (1, .8, .55))
WHAT[6] = lunch
def drape(path, s0, s1, out, thick, lo, hi, g):   # a layer of cat over a path in y and z. out: how far outside his outline (x, s) is, thick: how deep he lies there
    lo = np.array(lo, 'f8'); n = np.ceil((np.array(hi)-lo)/g).astype(int); X, Yv, Zv = (lo[i]+g*np.arange(n[i]) for i in range(3)); yy, zz = (a.ravel() for a in np.meshgrid(Yv, Zv, indexing='ij')); ss = np.linspace(s0, s1, 1300); py, pz, ny, nz = path(ss)
    near = np.concatenate([((a[:, None]-py)**2+(b[:, None]-pz)**2).argmin(1) for a, b in zip(np.array_split(yy, 60), np.array_split(zz, 60))]); up = (yy-py[near])*ny[near]+(zz-pz[near])*nz[near]; x, s = X[:, None], ss[near][None]; d = out(x, s); e = np.clip(-d/.040, 0, 1); H = thick(x, s)*np.sqrt(np.maximum(1-(1-e)**2, 0))-np.maximum(d, 0)*1.5-.004*(d > 0)
    at = lambda P: ss[np.concatenate([((a[:, None]-py)**2+(b[:, None]-pz)**2).argmin(1) for a, b in zip(np.array_split(P[:, 1], 80), np.array_split(P[:, 2], 80))])]; return lo, np.maximum(up[None]-H, -.012-up[None]).reshape(n)*.7, at
oval = lambda x, s, cx, cs, rx, rs: (lambda a, b: a*(a-1)/np.maximum(b, 1e-6))(np.hypot((x-cx)/rx, (s-cs)/rs), np.hypot((x-cx)/rx**2, (s-cs)/rs**2))
def drip(x, s, cx, s0, s1, w0, w1, bend=0.): t = np.clip((s-s0)/(s1-s0), 0, 1); return np.hypot(x-cx-bend*np.sin(t*2.6), s-(s0+t*(s1-s0)))-(w0+(w1-w0)*t)
def persistence(S):   # The Persistence of Cat
    W, H_ = .46, .40; E = (-.96, -.10); wood = mat('block', (.21, .105, .045), .5); box('block', (E[0], -.22, -.02), (E[1], .62, H_), wood, .012)
    def sky(name, f, stops):   # painted light: a sheet that glows with its own colours
        o = f; m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; b = next(x for x in T.nodes if x.type == 'BSDF_PRINCIPLED'); a = T.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; T.links.new(a.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = 0; o.data.materials.clear(); o.data.materials.append(m); return o
    ramp = lambda v, stops: np.stack([np.interp(v, [q[0] for q in stops], [q[1][i] for q in stops]) for i in range(3)], 1)
    sky('sky', sheet('sky', lambda u, v: np.stack([(u-.5)*40, 0*u+14, v*9-.2], 1), 3, 60, wood, col=lambda u, v, V: ramp(V[:, 2], [(0, (1.10, .72, .26)), (.55, (.98, .72, .34)), (1.35, (.56, .60, .46)), (2.3, (.17, .33, .46)), (3.8, (.055, .15, .31)), (7, (.03, .09, .21))])), None)
    def land(u, v): x, y = (u-.5)*30, -2.2+v*v*15.5; return np.stack([x, y, 0*u-.0015*np.abs(np.sin(x*3+y*2))], 1)
    sheet('land', land, 40, 220, mat('land', (.2, .12, .06), .9, True), col=lambda u, v, V: ramp(V[:, 1], [(-2.2, (.045, .022, .012)), (.2, (.16, .080, .034)), (1.4, (.34, .18, .070)), (4, (.52, .32, .13)), (7.2, (.60, .42, .20)), (7.3, (.10, .20, .26)), (14, (.36, .42, .34))]))
    def cliff(u, v): x = mix(1.0, 7.4, u); h = (.42+.55*sm(.05, .45, u)+.35*sm(.5, .9, u))*(1+.30*fb(np.stack([x, 0*x, 0*x], 1), .9, 5)); y = 7.0-1.2*np.sin(u*9)*.4+.9*v+fb(np.stack([x*2, v*3, 0*x], 1), 1.2, 4)*.45; return np.stack([x, y, h*v*1.15], 1)
    sheet('cliff', cliff, 420, 130, mat('cliff', (.5, .3, .1), .9, True), col=lambda u, v, V: ramp(v+.18*fb(V, 1.6, 4), [(0, (.46, .27, .12)), (.4, (.80, .50, .19)), (1, (1.0, .72, .32))]))
    # a dead olive tree growing out of the furniture
    bark = mat('bark', (.13, .085, .05), .8); wob = lambda u, v: 1+.10*np.sin(v*TAU*5+u*9)+.08*np.sin(u*40+v*TAU*2); B = [(-.78, .26, .40), (-.775, .255, .62), (-.74, .245, .84), (-.62, .235, .955), (-.42, .225, .965), (-.18, .22, .955), (.03, .215, .975), (.17, .21, 1.03)]; tube('trunk', B, (.052, .043, .037, .031, .027, .024, .017, .006), bark, 24, 14, wob); tube('twig', [(-.76, .25, .78), (-.86, .24, .95), (-.90, .24, 1.10), (-.87, .23, 1.21)], (.027, .019, .013, .004), bark, 18, 10, wob); tube('stub', [(-.20, .22, .95), (-.17, .21, .85)], (.013, .005), bark, 14, 8, wob)
    ln = lambda a, b, t: a+(b-a)*t
    # one: over the edge, like something left out in the sun
    r = .030; Y0 = -.22; s1 = .46; s2 = s1+r*math.pi/2
    def edge(s): s = np.asarray(s, 'f8'); a = np.clip((s-s1)/r, 0, math.pi/2); return Y0+r+s1-np.minimum(s, s1)-r*np.sin(a), H_-r*(1-np.cos(a))-np.maximum(s-s2, 0), -np.sin(a), np.cos(a)
    def o1(x, s): d = smin(oval(x, s, -.52, .30, .245, .185), oval(x, s, -.50, .47, .205, .14), .07); d = smin(d, drip(x, s, -.47, .45, .735, .165, .062, .02), .06); d = smin(d, drip(x, s, -.635, .45, .640, .055, .024), .045); return smin(d, drip(x, s, -.335, .45, .655, .050, .020), .040)
    lo, D, at = drape(edge, 0., .84, o1, lambda x, s: .040*sm(.62, .40, s)+.024+.020*np.exp(-((s-.725)/.05)**2), (-.86, -.34, .02), (-.22, .30, .56), .0042)
    def p1(P, at=at): q = np.stack([P[:, 0], at(P)*.42, 0*P[:, 0]], 1); return syrup(P[:, 0]*8.2+1.2*fb(q, 5.5, 3), .8*sm(.30, .62, fb(q, 7, 2, 3.)), 1., P)
    melted(S, 'edge', D, lo, .0042, head_at((-.535, -.175, .474), math.radians(-86), -.22, -.24, 1.18), p1, None, .040, .30, .60)
    # two: hung over a branch to dry
    by, bz, R = .222, .958, .027; q0 = .30; w0 = math.pi*R
    def bough(s): s = np.asarray(s, 'f8'); a = np.clip((s-q0)/R, 0, math.pi); y = by+R*np.cos(a); z = bz+R*np.sin(a)-np.maximum(q0-s, 0)-np.maximum(s-q0-w0, 0); return y, z, np.cos(a), np.sin(a)
    def o2(x, s): c = q0+w0/2; d = oval(x, s, -.27, c, .150, .135); d = smin(d, drip(x, s, -.285, c, c+.335, .125, .066, -.012), .05); d = smin(d, drip(x, s, -.20, c, c+.215, .040, .020), .04); d = smin(d, drip(x, s, -.375, c, c+.165, .036, .018), .04); return smin(d, drip(x, s, -.24, c, c-.27, .075, .022, .02), .05)
    lo, D, at = drape(bough, 0., .82, o2, lambda x, s: .022+.016*np.exp(-((s-q0-w0/2-.30)/.07)**2), (-.52, .06, .50), (-.02, .38, 1.06), .0042)
    def p2(P, at=at): q = np.stack([P[:, 0], at(P)*.42, 0*P[:, 0]], 1); return syrup(at(P)*8.0+.9*fb(q, 5.5, 3), .6*sm(.35, .7, fb(q, 7, 2, 4.)), 1., P)
    melted(S, 'bough', D, lo, .0042, head_at((-.292, .128, .652), math.radians(-86), .06, .16, .92), p2, None, .036, .42, .40)
    # three: asleep on the beach
    flat = lambda s: (np.asarray(s, 'f8')-.36, 0*np.asarray(s, 'f8'), 0*np.asarray(s, 'f8'), 0*np.asarray(s, 'f8')+1)
    def o3(x, s): d = smin(oval(x, s, .40, .44, .325, .155), oval(x, s, .56, .37, .20, .115), .06); d = smin(d, oval(x, s, .13, .36, .11, .052), .07); return smin(d, oval(x, s, .74, .50, .10, .05), .06)
    lo, D, at = drape(flat, .10, .80, o3, lambda x, s: .046+.050*np.exp(-((x-.42)/.20)**2), (-.04, -.28, -.02), (.90, .34, .24), .0044)
    def p3(P): q = P*np.array((1, 1, .3)); return syrup(P[:, 0]*7.5+1.1*fb(q, 5, 3, 2.), .8*sm(.30, .62, fb(q, 6, 2, 3.)), 1., P)
    melted(S, 'beach', D, lo, .0044, head_at((.355, -.030, .118), math.radians(-80), -.06, .42, 1.12), p3, None, .042, .3, .62)
    # and a watch, which is perfectly fine
    au = gold(); lathe('watch', [(0, .010), (.052, .010), (.060, .016), (.064, .026), (.058, .034), (.050, .036), (0, .036)], au, (-.80, .02, H_-.008)); tube('bow', [(-.80+.064*math.cos(a)*.0+.075+.016*math.cos(a), .02+.016*math.sin(a), H_+.016) for a in np.linspace(0, TAU, 16)], .0036, au, 10, 3)
    camera(S, (.06, -2.45, .86), (-.085, .2, .475), 41); lamp(S, (2.4, -1.7, 2.3), (-.2, 0, .3), 210, .35, (1, .80, .52)); lamp(S, (-2.0, -1.8, 1.5), (-.3, 0, .4), 16, 1.2, (.55, .72, 1)); lamp(S, (.4, 2.2, 2.2), (-.3, .1, .6), 40, .8, (1, .82, .55))
WHAT[7] = persistence
if __name__ == '__main__':
    scale = float(argv[1]) if len(argv) > 1 else 1.; spp = int(argv[2]) if len(argv) > 2 else 128
    for k in (range(6) if argv[0] == 'all' else map(int, argv[0].split(','))):
        t = time.time(); S = start(k, scale, spp); WHAT[k](S); t2 = time.time(); S.render.filepath = os.path.join(BUILD, f'art{k}.png' if scale >= 1 else f'draft{k}.png'); bpy.ops.render.render(write_still=True); print('ART', k, WHAT[k].__name__, 'built in', round(t2-t, 1), 's, rendered in', round(time.time()-t2, 1), 's', flush=True)
