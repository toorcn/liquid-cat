"""Small modelling kit: every part carries its texture UVs and its own lightmap charts (in metres),
so the lightmap can be packed exactly instead of unwrapped by guesswork."""
import math, base64, json
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector

class Part:
    def __init__(s, v, f, mat, uv0=None, uv2=None, chart=None, density=1.0, smooth=42, swap=False):
        s.v = np.asarray(v, 'f8').reshape(-1, 3); s.f = [tuple(x) for x in f]
        s.mat = list(mat) if isinstance(mat, (list, tuple, np.ndarray)) else [mat]*len(s.f)
        s.density, s.smooth = density, smooth
        n = s.face_normals()[0]
        if uv0 is None or uv2 is None:
            ax = np.argmax(np.abs(n)+[1e-4, 0, 2e-4], 1); sg = n[np.arange(len(n)), ax] >= 0
            pr = [(1, 2), (0, 2), (0, 1)]
            proj = [s.v[list(f)][:, pr[a]] for f, a in zip(s.f, ax)]
            if uv0 is None: uv0 = [p[:, ::-1] if swap else p for p in proj]
            if uv2 is None: uv2, chart = proj, s.components(ax*2+sg)
        s.uv0 = [np.asarray(u, 'f8') for u in uv0]; s.uv2 = [np.asarray(u, 'f8') for u in uv2]
        s.chart = np.zeros(len(s.f), 'i4') if chart is None else np.asarray(chart, 'i4')
    def face_normals(s):
        N = np.zeros((len(s.f), 3))
        for i, f in enumerate(s.f):
            p = s.v[list(f)]; q = np.roll(p, -1, 0); N[i] = np.cross(p, q).sum(0)
        a = np.linalg.norm(N, axis=1); return N/np.maximum(a, 1e-14)[:, None], a/2
    def components(s, key):
        par = list(range(len(s.f)))
        def find(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        seen = {}
        for i, f in enumerate(s.f):
            for a, b in zip(f, f[1:]+f[:1]):
                e = (min(a, b), max(a, b), int(key[i]))
                if e in seen: par[find(i)] = find(seen[e])
                else: seen[e] = i
        r = [find(i) for i in range(len(s.f))]; u = {x: k for k, x in enumerate(dict.fromkeys(r))}
        return np.array([u[x] for x in r])
    def corner_normals(s):
        N, A = s.face_normals(); at = [[] for _ in range(len(s.v))]; c = math.cos(math.radians(s.smooth))
        for i, f in enumerate(s.f):
            for v in f: at[v].append(i)
        out = []
        for i, f in enumerate(s.f):
            for v in f:
                k = at[v]; m = sum((N[j]*A[j] for j in k if N[j]@N[i] > c), np.zeros(3)); l = np.linalg.norm(m)
                out.append(m/l if l > 1e-14 else N[i])
        return np.array(out)
    def move(s, M):
        M = np.array(M); s.v = s.v@M[:3, :3].T+M[:3, 3]; return s

def ident(M): return M if M is not None else Matrix()

def box(c, size, mat, bevel=0.0, seg=2, rot=None, density=1.0, swap=False, taper=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    if taper:
        for v in bm.verts:
            if v.co.z > 0: v.co.x *= taper; v.co.y *= taper
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, offset_type='OFFSET', segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    bm.verts.index_update(); v = [tuple(x.co) for x in bm.verts]; f = [tuple(l.vert.index for l in x.loops) for x in bm.faces]; bm.free()
    p = Part(v, f, mat, density=density, swap=swap)
    for u in p.uv0: u += np.array([c[0]*.37+c[1]*.21, c[2]*.31+c[1]*.13])
    return p.move(Matrix.Translation(c)@ident(rot).to_4x4())

def lathe(prof, c, mat, seg=48, rot=None, density=1.0, smooth=42, arc=2*math.pi):
    prof = [tuple(map(float, p)) for p in prof]; n = len(prof); closed = arc > 6.28
    L = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])]; rm = max(max(p[0] for p in prof)*.75, 1e-3)
    m = seg if closed else seg+1
    v = [(r*math.cos(arc*j/seg), r*math.sin(arc*j/seg), z) for j in range(m) for r, z in prof]
    f, uv = [], []
    for j in range(seg):
        k = (j+1) % m
        for i in range(n-1):
            q = [(j*n+i, j, i), (k*n+i, j+1, i), (k*n+i+1, j+1, i+1), (j*n+i+1, j, i+1)]
            if prof[i][0] < 1e-6: q = [q[0], q[2], q[3]]
            elif prof[i+1][0] < 1e-6: q = [q[0], q[1], q[2]]
            f.append(tuple(a for a, _, _ in q)); uv.append([(arc*b/seg*rm, L[d]) for _, b, d in q])
    return Part(v, f, mat, uv, uv, density=density, smooth=smooth).move(Matrix.Translation(c)@ident(rot).to_4x4())

def sweep(path, prof, mat, closed=False, density=1.0, smooth=42):
    """Moulding along a wall. path: (x, y) points with the room on the left. prof: (depth into room, height)."""
    P = [np.array(p, 'f8') for p in path]; m = len(P); ns = m if closed else m-1
    t = [(P[(i+1) % m]-P[i])/np.linalg.norm(P[(i+1) % m]-P[i]) for i in range(ns)]; nl = [np.array((-a[1], a[0])) for a in t]
    mit = []
    for i in range(m):
        a = nl[(i-1) % ns] if closed or i > 0 else nl[0]; b = nl[i % ns] if closed or i < m-1 else nl[-1]
        mit.append((a+b)/(1+a@b))
    k = len(prof); v = [(*(P[i]+mit[i]*d), z) for i in range(m) for d, z in prof]
    L = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])]; f, uv, ch, mm = [], [], [], []; s0 = 0.0
    for i in range(ns):
        j = (i+1) % m; ln = np.linalg.norm(P[j]-P[i])
        for q in range(k-1):
            f.append((i*k+q, i*k+q+1, j*k+q+1, j*k+q)[::-1]); uv.append([(s0, L[q]), (s0, L[q+1]), (s0+ln, L[q+1]), (s0+ln, L[q])][::-1]); ch.append(i)
            mm.append(mat[q] if isinstance(mat, (list, tuple)) else mat)
        s0 += ln
    p = Part(v, f, mm, uv, uv, ch, density, smooth)
    n = p.face_normals()[0]; want = np.array([(*nl[c], 0) for c in ch])
    if (n*want).sum() < 0: p.f = [x[::-1] for x in p.f]; p.uv0 = [u[::-1] for u in p.uv0]; p.uv2 = [u[::-1] for u in p.uv2]
    return p

def poly(pts, normal, mat, density=1.0, uv=None):
    pts = np.asarray(pts, 'f8'); n = np.asarray(normal, 'f8'); a = int(np.argmax(np.abs(n))); pr = [(1, 2), (0, 2), (0, 1)][a]; u = pts[:, pr]
    if np.cross(pts, np.roll(pts, -1, 0)).sum(0)@n < 0:
        pts = pts[::-1]; u = u[::-1]; uv = None if uv is None else np.asarray(uv)[::-1]
    return Part(pts, [tuple(range(len(pts)))], mat, [u if uv is None else uv], [u], density=density)

def frame(o, u, v, n, w, h, prof, mat, density=1.0, smooth=42):
    """Mitred rectangular frame. prof: (inset from the outer edge, height off the wall)."""
    o, u, v, n = (np.asarray(x, 'f8') for x in (o, u, v, n)); C = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; vs, f, uv, ch = [], [], [], []
    for t, d in prof: vs += [o+u*a*(w/2-t)+v*b*(h/2-t)+n*d for a, b in C]
    L = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])]
    for q in range(len(prof)-1):
        for i in range(4):
            j = (i+1) % 4; ln = w if i % 2 == 0 else h; t0, t1 = prof[q][0], prof[q+1][0]
            f.append((q*4+i, q*4+j, q*4+4+j, q*4+4+i)); uv.append([(t0, L[q]), (ln-t0, L[q]), (ln-t1, L[q+1]), (t1, L[q+1])]); ch.append(i)
    return Part(vs, f, mat, uv, uv, ch, density, smooth)

def ribbon(path, out, n, prof, mat, density=1.0, smooth=42):
    """Architrave around an opening. path: 3D points, out: direction away from the opening, prof: (away from edge, off the wall)."""
    P, O, n = np.asarray(path, 'f8'), np.asarray(out, 'f8'), np.asarray(n, 'f8'); k = len(prof)
    v = [P[i]+O[i]*a+n*d for i in range(len(P)) for a, d in prof]; S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    L = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])]; f, uv = [], []
    for i in range(len(P)-1):
        for q in range(k-1): f.append((i*k+q, i*k+q+1, (i+1)*k+q+1, (i+1)*k+q)); uv.append([(S[i], L[q]), (S[i], L[q+1]), (S[i+1], L[q+1]), (S[i+1], L[q])])
    p = Part(v, f, mat, uv, uv, density=density, smooth=smooth); N, A = p.face_normals()
    if ((N@n)*A).sum() < 0: p.f = [x[::-1] for x in p.f]; p.uv0 = [u[::-1] for u in p.uv0]; p.uv2 = [u[::-1] for u in p.uv2]
    return p

def tube(path, r, mat, seg=10, density=1.0, caps=False):
    P = np.asarray(path, 'f8'); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; up = np.array((0, 0, 1.)) if abs(T[0][2]) < .9 else np.array((1., 0, 0))
    v = []; S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; R = np.broadcast_to(r, len(P))
    for p, t, rr in zip(P, T, R):
        a = np.cross(up, t); a /= np.linalg.norm(a); b = np.cross(t, a); up = b
        v += [p+rr*(a*math.cos(2*math.pi*j/seg)+b*math.sin(2*math.pi*j/seg)) for j in range(seg)]
    f, uv = [], []; c = 2*math.pi*R.mean()/seg
    for i in range(len(P)-1):
        for j in range(seg): k = (j+1) % seg; f.append((i*seg+j, i*seg+k, (i+1)*seg+k, (i+1)*seg+j)); uv.append([(S[i], j*c), (S[i], (j+1)*c), (S[i+1], (j+1)*c), (S[i+1], j*c)])
    return Part(v, f, mat, uv, uv, density=density)

# ---------- lightmap packing ----------
def pack(parts, size, pad=3):
    R = []
    for pi, p in enumerate(parts):
        by = {}
        for fi, c in enumerate(p.chart): by.setdefault(int(c), []).append(fi)
        for c, fs in by.items():
            a = np.concatenate([p.uv2[i] for i in fs]); lo, hi = a.min(0), a.max(0); R.append((pi, fs, lo, (hi-lo)*p.density))
    wh = np.array([r[3] for r in R]); rot = wh[:, 1] > wh[:, 0]; wh[rot] = wh[rot][:, ::-1]
    order = sorted(range(len(R)), key=lambda i: (-wh[i, 1], -wh[i, 0]))
    def attempt(s):
        W = np.ceil(wh*s).astype(int)+2*pad+1; sky = [(0, 0, size)]; pos = {}   # x, y, width
        for i in order:
            w, h = W[i]; best = None
            if w > size: return None
            for k in range(len(sky)):
                x = sky[k][0]
                if x+w > size: break
                y, left, j = 0, w, k
                while left > 0: y = max(y, sky[j][1]); left -= sky[j][2]; j += 1
                if y+h <= size and (best is None or y+h < best[0]): best = (y+h, x, y)
            if best is None: return None
            top, x, y = best; pos[i] = (x, y); new = []
            for a, b, c in sky:
                if a+c <= x or a >= x+w: new.append((a, b, c)); continue
                if a < x: new.append((a, b, x-a))
                if a+c > x+w: new.append((x+w, b, a+c-x-w))
            new.append((x, top, w)); new.sort(); sky = []
            for q in new:
                if sky and sky[-1][1] == q[1]: sky[-1] = (sky[-1][0], q[1], sky[-1][2]+q[2])
                else: sky.append(q)
        return pos
    hi = math.sqrt(size*size/max(wh.prod(1).sum(), 1e-9)); lo = hi*.3; best = None
    for _ in range(9):
        mid = (lo+hi)/2; r = attempt(mid)
        if r is None: hi = mid
        else: lo, best = mid, (mid, r)
    s, pos = best
    for i, (pi, fs, mn, _) in enumerate(R):
        p = parts[pi]; x, y = pos[i]
        for f in fs:
            q = (p.uv2[f]-mn)*p.density*s
            if rot[i]: q = q[:, ::-1]
            p.uv2[f] = (q+[x+pad+.5, y+pad+.5])/size
    print(f'PACKED {len(R)} charts at {s:.0f} texels/m into {size}')

# ---------- Blender mesh and export ----------
def to_mesh(name, parts, mats):
    V, F, M, U0, U2, N, o = [], [], [], [], [], [], 0
    for p in parts:
        V.append(p.v); F += [tuple(i+o for i in f) for f in p.f]; o += len(p.v); M += p.mat; U0 += p.uv0; U2 += p.uv2; N.append(p.corner_normals())
    me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(V).tolist(), [], F)
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set('material_index', np.array(M, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    for n, U in (('UVMap', U0), ('Light', U2)): me.uv_layers.new(name=n).data.foreach_set('uv', np.concatenate(U).astype('f4').ravel())
    me.normals_split_custom_set(np.concatenate(N).tolist())
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob

def corners(ob, layer=0):
    """Unindexed triangle corners -> unique vertices and an index."""
    me = ob.data; me.calc_loop_triangles(); nt = len(me.loop_triangles)
    tl = np.empty(nt*3, 'i4'); me.loop_triangles.foreach_get('loops', tl); tp = np.empty(nt, 'i4'); me.loop_triangles.foreach_get('polygon_index', tp)
    mi = np.empty(len(me.polygons), 'i4'); me.polygons.foreach_get('material_index', mi)
    vi = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices)*3, 'f4'); me.vertices.foreach_get('co', co)
    nr = np.empty(len(me.loops)*3, 'f4'); me.corner_normals.foreach_get('vector', nr)
    uv = []
    for n in ('UVMap', 'Light'): a = np.empty(len(me.loops)*2, 'f4'); me.uv_layers[n].data.foreach_get('uv', a); uv.append(a.reshape(-1, 2)[tl])
    A = np.c_[co.reshape(-1, 3)[vi[tl]], nr.reshape(-1, 3)[tl], uv[0], uv[1], np.repeat(mi[tp], 3), np.full(nt*3, layer)].astype('f4')
    key = np.round(A*[2e4]*1 if False else A*np.array([2e4]*3+[127]*3+[4e3]*2+[65535]*2+[1, 1])).astype('i8')
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return A[first], inv.reshape(-1).astype('u4')

def y_up(v): return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def pack_json(path, meta, **arrs):
    T = {'f4': 'f32', 'u4': 'u32', 'u2': 'u16', 'i2': 'i16', 'u1': 'u8', 'i1': 'i8'}
    json.dump({**meta, 'arrays': {k: {'type': T[a.dtype.str[1:]], 'size': 1 if a.ndim == 1 else a.shape[1], 'count': len(a), 'data': b64(a)} for k, a in arrs.items()}}, open(path, 'w'), separators=(',', ':'))
