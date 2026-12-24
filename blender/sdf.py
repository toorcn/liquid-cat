"""Shapes that melt into each other: ellipsoids and tapered limbs blended on a grid, then turned into a mesh."""
import numpy as np
try: import openvdb as vdb
except ImportError:
    try: import pyopenvdb as vdb
    except ImportError: vdb = None   # plain Python can still work out shapes, just not turn them into meshes

def rot(axis, a):
    c, s = np.cos(a), np.sin(a); i = 'xyz'.index(axis); R = np.eye(3); j, k = (i+1) % 3, (i+2) % 3
    R[j, j] = c; R[k, k] = c; R[j, k] = -s; R[k, j] = s; return R
def spline(P, n=6):
    P = np.asarray(P, 'f8'); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for i in range(1, len(Q)-2):
        a, b, c, d = Q[i-1:i+3]
        for t in np.arange(n)/n: out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(out+[P[-1]])

class Prim:
    def __init__(s, kind, bone, k, **q):
        s.kind, s.bone, s.k = kind, bone, k; s.__dict__.update(q)
        if kind == 'e':
            e = np.abs(s.R)@s.r; s.lo, s.hi = s.c-e, s.c+e
        elif kind == 't': w = s.hw*(1+np.abs(s.egg)); s.lo, s.hi = np.array((s.x[0], -w.max(), s.zb.min())), np.array((s.x[-1], w.max(), s.zt.max()))
        elif kind == 'v': s.lo, s.hi = s.c-s.reach, s.c+s.reach
        else: s.lo, s.hi = (s.p-s.rad[:, None]).min(0), (s.p+s.rad[:, None]).max(0)
    def dist(s, P):
        P = P.astype('f4')
        if s.kind == 't':   # a tube along x whose outline is given by tables
            x = np.clip(P[:, 0], s.x[0], s.x[-1]); zt, zb, hw, eg = (np.interp(x, s.fx, a).astype('f4') for a in (s.ft, s.fb, s.fw, s.fe)); c, h = (zt+zb)/2, (zt-zb)/2; y, z = np.abs(P[:, 1]), P[:, 2]-c; w = hw*(1+eg*np.clip(z/h, -1, 1)); rho = ((y/w)**2.2+(np.abs(z)/h)**2.2)**(1/2.2); r = np.sqrt(y*y+z*z)
            d = np.where(rho > 1e-3, r-r/np.maximum(rho, 1e-3), -np.minimum(w, h)); dx = np.abs(P[:, 0]-x); return np.where(dx > 0, np.sqrt(np.maximum(d, 0)**2+dx*dx), d)
        if s.kind == 'v':   # almond: where two circles overlap, pushed out along the frame's x axis
            q = (P-s.c.astype('f4'))@s.R.astype('f4'); y, z = q[:, 1], q[:, 2]; R1, R2 = (s.a**2+s.u**2)/(2*s.u), (s.a**2+s.d**2)/(2*s.d); return np.maximum(np.maximum(np.sqrt(y*y+(z-(s.u-R1))**2)-R1, np.sqrt(y*y+(z+(s.d-R2))**2)-R2), s.x0-q[:, 0])
        if s.kind == 's':   # a thin curved sheet, as a cloud of points with a thickness each
            Q = s.p.astype('f4'); o = Q.mean(0); A, B = P-o, Q-o; bb = (B*B).sum(1); out = np.empty(len(P), 'f4'); rad = s.rad.astype('f4')
            nn, gap = s.n.astype('f4'), s.gap.astype('f4'); c = np.arange(0, len(Q), 11); Bc, bc = B[c], bb[c]   # rough pass first, then only the voxels close by
            for i in range(0, len(P), 16000): a = A[i:i+16000]; out[i:i+16000] = np.sqrt(np.maximum(((a*a).sum(1)[:, None]+bc-2*(a@Bc.T)).min(1), 0))
            out -= np.interp(out, [.012, .016], [0, .0012]).astype('f4'); near = np.flatnonzero(out < .015)
            for i in range(0, len(near), 8000): m = near[i:i+8000]; a = A[m]; k = ((a*a).sum(1)[:, None]+bb-2*(a@B.T)).argmin(1); w = a-B[k]; h = (w*nn[k]).sum(1); out[m] = np.sqrt(h*h+np.maximum(np.sqrt(np.maximum((w*w).sum(1)-h*h, 0))-gap[k], 0)**2)-rad[k]
            return out
        if s.kind == 'e':
            q = (P-s.c.astype('f4'))@s.R.astype('f4'); r = s.r.astype('f4')
            k0 = np.sqrt(((q/r)**2).sum(1)); k1 = np.sqrt(((q/(r*r))**2).sum(1)); return k0*(k0-1)/np.maximum(k1, 1e-5)
        d = np.full(len(P), 9., 'f4'); p, rad = s.p.astype('f4'), s.rad.astype('f4')
        for a, b, ra, rb in zip(p, p[1:], rad, rad[1:]):
            ba = b-a; q = P-a; h = np.clip(q@ba/max(float(ba@ba), 1e-12), 0, 1)
            d = np.minimum(d, np.sqrt(((q-h[:, None]*ba)**2).sum(1))-(ra+(rb-ra)*h))
        return d

class Body:
    def __init__(s): s.ops = []
    def ball(s, c, r, bone='', k=.02, R=None, op='+'):
        r = np.broadcast_to(np.asarray(r, 'f8'), 3).copy(); s.ops.append((op, Prim('e', bone, k, c=np.asarray(c, 'f8'), r=r, R=np.eye(3) if R is None else R))); return s
    def limb(s, p, rad, bone='', k=.02, op='+', smooth=0):
        p = np.asarray(p, 'f8'); rad = np.asarray(rad, 'f8')
        if smooth: rad = np.interp(np.linspace(0, len(p)-1, (len(p)-1)*smooth+1), np.arange(len(p)), rad); p = spline(p, smooth)
        s.ops.append((op, Prim('c', bone, k, p=p, rad=rad))); return s
    def loft(s, x, zt, zb, hw, egg, bone='', k=.02):
        x, zt, zb, hw, egg = (np.asarray(a, 'f8') for a in (x, zt, zb, hw, egg)); f = spline(np.stack([x, zt, zb, hw, egg], 1), 8); s.ops.append(('+', Prim('t', bone, k, x=x, zt=zt, zb=zb, hw=hw, egg=egg, fx=f[:, 0], ft=f[:, 1], fb=f[:, 2], fw=f[:, 3], fe=f[:, 4]))); return s
    def lens(s, c, R, a, up, down, x0, bone='', k=.001): s.ops.append(('-', Prim('v', bone, k, c=np.asarray(c, 'f8'), R=R, a=a, u=up, d=down, x0=x0, reach=a*2.6))); return s
    def sheet(s, P, t, n, gap, bone='', k=.005): s.ops.append(('+', Prim('s', bone, k, p=np.asarray(P, 'f8'), rad=np.asarray(t, 'f8'), n=np.asarray(n, 'f8'), gap=np.asarray(gap, 'f8')))); return s
    def carve(s, *a, **q): return getattr(s, 'limb' if np.ndim(a[1]) == 1 and np.ndim(a[0]) == 2 else 'ball')(*a, op='-', **q)
    def eval(s, h, pad=.02):
        lo = np.min([p.lo for o, p in s.ops if o == '+'], 0)-pad; hi = np.max([p.hi for o, p in s.ops if o == '+'], 0)+pad
        n = np.ceil((hi-lo)/h).astype(int)+1; ax = [lo[i]+h*np.arange(n[i]) for i in range(3)]; D = np.full(n, 9., 'f4')
        for o, p in s.ops:
            m = p.k+4*h; i0 = np.clip(np.floor((p.lo-m-lo)/h).astype(int), 0, n); i1 = np.clip(np.ceil((p.hi+m-lo)/h).astype(int)+1, 0, n)
            if (i1 <= i0).any(): continue
            sl = tuple(slice(a, b) for a, b in zip(i0, i1)); G = np.stack(np.meshgrid(*[ax[i][sl[i]] for i in range(3)], indexing='ij'), -1)
            e = p.dist(G.reshape(-1, 3)).reshape(G.shape[:3]); a = D[sl]; k = max(p.k, 1e-6)
            if o == '+': w = np.maximum(k-np.abs(a-e), 0)/k; D[sl] = np.minimum(a, e)-w*w*k/4
            else: e = -e; w = np.maximum(k-np.abs(a-e), 0)/k; D[sl] = np.maximum(a, e)+w*w*k/4
        s.lo, s.h, s.D = lo, h, D; return s
    def mesh(s, adapt=0.):
        g = vdb.FloatGrid(9.); g.copyFromArray(s.D); V, T, Q = g.convertToPolygons(0., adapt); V = V*s.h+s.lo
        F = [tuple(t[::-1]) for t in T.tolist()]+[tuple(q[::-1]) for q in Q.tolist()]
        f = F[0]; p = V[list(f)]; nn = np.cross(p[1]-p[0], p[2]-p[0]); e = s.sample((p.mean(0)+nn/np.linalg.norm(nn)*s.h)[None])[0]
        return V, F if e > 0 else [x[::-1] for x in F]
    def sample(s, P):
        q = (np.asarray(P)-s.lo)/s.h; i = np.clip(np.floor(q).astype(int), 0, np.array(s.D.shape)-2); f = np.clip(q-i, 0, 1); r = 0
        for a in range(8):
            o = np.array([a >> 2 & 1, a >> 1 & 1, a & 1]); r = r+np.where(o, f, 1-f).prod(1)*s.D[tuple((i+o).T)]
        return r
    def grad(s, P, e=None):
        e = e or s.h; return np.stack([(s.sample(P+np.eye(3)[i]*e)-s.sample(P-np.eye(3)[i]*e))/(2*e) for i in range(3)], 1)
