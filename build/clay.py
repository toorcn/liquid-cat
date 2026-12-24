"""Test only: shape check without Blender. python3 build/clay.py out.png [views] [--fine] [--nolines]
Red lines are outlines traced from the reference photos (measurements only)."""
import sys, os, math, time, warnings; import numpy as np
warnings.filterwarnings('ignore'); from multiprocessing import get_context
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender')); import sdf, anatomy as A
a = [x for x in sys.argv[1:] if not x.startswith('--')]; FINE = '--fine' in sys.argv; LINES = '--nolines' not in sys.argv; out = a[0]; views = (a[1] if len(a) > 1 else 'hfront,hside,hq,side,front,q').split(',')

def region(body, h, lo, hi):
    b = sdf.Body(); b.ops = body.ops; lo = np.array(lo, 'f8'); n = np.ceil((np.array(hi)-lo)/h).astype(int)+1; ax = [lo[i]+h*np.arange(n[i]) for i in range(3)]; D = np.full(n, 9., 'f4')
    for o, p in b.ops:
        m = p.k+4*h; i0 = np.clip(np.floor((p.lo-m-lo)/h).astype(int), 0, n); i1 = np.clip(np.ceil((p.hi+m-lo)/h).astype(int)+1, 0, n)
        if (i1 <= i0).any(): continue
        sl = tuple(slice(x, y) for x, y in zip(i0, i1)); G = np.stack(np.meshgrid(*[ax[i][sl[i]] for i in range(3)], indexing='ij'), -1); e = p.dist(G.reshape(-1, 3)).reshape(G.shape[:3]); c = D[sl]; k = max(p.k, 1e-6)
        if o == '+': w = np.maximum(k-np.abs(c-e), 0)/k; D[sl] = np.minimum(c, e)-w*w*k/4
        else: e = -e; w = np.maximum(k-np.abs(c-e), 0)/k; D[sl] = np.maximum(c, e)+w*w*k/4
    b.lo, b.h, b.D = lo, h, D; return b
def fast(b, P):
    q = (P-b.lo)/b.h; s = np.array(b.D.shape); i = np.floor(q).astype('i4'); ok = ((i >= 0)&(i < s-1)).all(1); i = np.clip(i, 0, s-2); f = (q-i).astype('f4'); D = b.D.ravel(); I = (i[:, 0]*s[1]+i[:, 1])*s[2]+i[:, 2]; fx, fy, fz = f.T; X, Y = s[1]*s[2], s[2]; g = lambda o: D[I+o]
    r = ((g(0)*(1-fz)+g(1)*fz)*(1-fy)+(g(Y)*(1-fz)+g(Y+1)*fz)*fy)*(1-fx)+((g(X)*(1-fz)+g(X+1)*fz)*(1-fy)+(g(X+Y)*(1-fz)+g(X+Y+1)*fz)*fy)*fx; return np.where(ok, r, .02)

P30 = dict(c=541, z=508, k=.0001614); f30 = lambda L: [((P30['c']-x)*P30['k'], (P30['z']-y)*P30['k']) for x, y in L]
FRONT = [f30(L) for L in ([(541, 232), (600, 238), (625, 262), (660, 215), (700, 165), (745, 120), (785, 98), (805, 100), (825, 125), (833, 170), (832, 230), (822, 290), (808, 330), (808, 378), (825, 420), (842, 470), (846, 510), (840, 570), (828, 630), (805, 680), (775, 720), (735, 755)],
    [(541, 232), (480, 238), (455, 262), (420, 215), (380, 160), (335, 115), (300, 97), (270, 100), (252, 130), (247, 185), (252, 240), (262, 285), (265, 330), (277, 380), (255, 420), (240, 470), (237, 510), (243, 570), (255, 630), (280, 680), (310, 720), (350, 755)],
    [(470, 775), (500, 788), (540, 793), (580, 788), (612, 775)], [(500, 618), (497, 640), (500, 660), (520, 680), (543, 698), (566, 680), (584, 660), (585, 640), (580, 618), (500, 618)], [(470, 745), (500, 748), (543, 735), (580, 748), (612, 745)])]
FRONT += [f30([(cx+rx*math.cos(t), 508+ry*math.sin(t)) for t in np.linspace(0, 2*math.pi, 40)]) for cx, rx, ry in ((427, 44, 42), (658, 45, 41))]
def p40(L, th=9.): c, s = math.cos(math.radians(th)), math.sin(math.radians(th)); return [((220-x)*.000358*c-(238-y)*.000358*s, (220-x)*.000358*s+(238-y)*.000358*c) for x, y in L]
SIDE = [p40(L) for L in ([(430, 108), (400, 105), (385, 100), (340, 88), (300, 70), (262, 48), (242, 45), (250, 75), (270, 115), (255, 135), (240, 146), (220, 160), (203, 178), (192, 195), (187, 215), (186, 240), (180, 270), (172, 295), (166, 308), (165, 318), (175, 335), (180, 345), (190, 355), (205, 368), (215, 378), (235, 385), (250, 384), (275, 378), (320, 376), (365, 376), (390, 410)], [(285, 165), (300, 172), (330, 182), (345, 165), (345, 130)], [(214, 226), (229, 232), (228, 248), (216, 252)])]
# standing outline from the walking grey cat and the slim standing cat, scaled to a 27.5 cm shoulder
TR = lambda L: [(.312-x/1290, (645-y)/1290) for x, y in L]
BODY = [TR(L) for L in ([(195, 306), (250, 311), (330, 316), (420, 309), (480, 304), (540, 302), (590, 310), (630, 326), (665, 345), (690, 360)], [(355, 483), (420, 478), (497, 470)], [(172, 412), (190, 445), (215, 472), (235, 492)], [(283, 485), (281, 540), (283, 590)], [(353, 470), (345, 520), (335, 570)], [(500, 468), (518, 510), (545, 560), (538, 592), (500, 622), (476, 632)], [(600, 480), (592, 530), (606, 578), (585, 612), (545, 642)])]

def view(name):
    b, eyes = A.anatomy(FINE); H = name[0] == 'h'; W, Ht = (620, 620) if H else (900, 620)
    g = region(b, .0010 if FINE else .0014, (.130, -.080, .215), (.310, .080, .420)) if H else region(b, .0026, (-.53, -.10, -.012), (.31, .10, .42)); hd = None if H else region(b, .0016, (.150, -.075, .225), (.305, .075, .415))
    f = (lambda P: fast(g, P)) if H else (lambda P: np.where((P[:, 0] > .165)&(P[:, 2] > .235), fast(hd, P), fast(g, P)))
    R = A.HP if H else np.eye(3); yaw, el = dict(hfront=(0, 0), hside=(-90, 0), hq=(-38, 6), hq2=(-62, 0), htop=(0, 89), hlow=(-30, -28), side=(-90, 0), front=(0, 0), q=(-42, 14), back=(-140, 18), top=(-90, 89))[name]; y, e = math.radians(yaw), math.radians(el); d = R@np.array((math.cos(e)*math.cos(y), math.cos(e)*math.sin(y), math.sin(e))); up = R@np.array((0, 0, 1.)); s = np.cross(up, d); s /= np.linalg.norm(s); u = np.cross(d, s)
    at = A.HC+R@np.array((-.022, 0, .005)) if H else np.array((-.03, 0, .165)); at = at if name != 'front' else np.array((0, 0, .19)); half = .082 if H else .30 if name != 'front' else .26; ortho = name in ('hfront', 'hside', 'side', 'front', 'top', 'htop')
    X, Y = np.meshgrid((np.arange(W)+.5-W/2)/(W/2)*half, -(np.arange(Ht)+.5-Ht/2)/(W/2)*half); X, Y = X.ravel(), Y.ravel()
    if ortho: O = at+d*.6+X[:, None]*s+Y[:, None]*u; V = np.broadcast_to(-d, O.shape)
    else: dist = .62 if H else 1.5; O = np.broadcast_to(at+d*dist, (len(X), 3)); V = -d*dist+X[:, None]*s+Y[:, None]*u; V = V/np.linalg.norm(V, axis=1)[:, None]
    t = np.zeros(len(X)); live = np.arange(len(X)); hit = np.zeros(len(X), bool); lo, hi = (g.lo, g.lo+g.h*(np.array(g.D.shape)-1)); inv = 1/np.where(np.abs(V) < 1e-9, 1e-9, V); a0, a1 = (lo-O)*inv, (hi-O)*inv; t0 = np.minimum(a0, a1).max(1); t1 = np.maximum(a0, a1).min(1); t = np.maximum(t0, 0)+1e-4; live = live[t1 > t]
    for _ in range(420):
        if not len(live): break
        D = f(O[live]+t[live, None]*V[live]); h = D < .00012; hit[live[h]] = True; t[live[~h]] += np.clip(D[~h]*.75, .00015, g.h*4 if H else .0062); live = live[~h]; live = live[t[live] < t1[live]]
    P = O+t[:, None]*V; N = np.zeros_like(P); eps = .0009 if H else .0016; k = np.flatnonzero(hit)
    N[k] = np.stack([f(P[k]+np.eye(3)[i]*eps)-f(P[k]-np.eye(3)[i]*eps) for i in range(3)], 1); N[k] /= np.linalg.norm(N[k], axis=1)[:, None]+1e-9
    ao = np.zeros(len(P)); 
    for h in (.004, .010, .022): ao[k] += np.clip((h-f(P[k]+N[k]*h))/h, 0, 1)/3
    key, fill = d*.55+s*-.55+u*.75, d*.6+s*.8+u*.1; key, fill = key/np.linalg.norm(key), fill/np.linalg.norm(fill); col = np.array((.80, .62, .46))*(np.clip(N@key, 0, 1)*.85+np.clip(N@fill, 0, 1)*.30+.16)[:, None]*(1-.75*ao)[:, None]; bg = np.array((.20, .23, .26)); img = np.where(hit[:, None], col, bg); tt = np.where(hit, t, 9)
    for m, Q, r in eyes:
        oc = O-m; B = (oc*V).sum(1); dd = B*B-((oc*oc).sum(1)-r*r); z = -B-np.sqrt(np.maximum(dd, 0)); e = (dd > 0)&(z < tt+.0002); n = (O+z[:, None]*V-m)/r; q = n@Q; rr = np.hypot(q[:, 1], q[:, 2]); c = np.where((np.hypot(q[:, 1]/.40, q[:, 2]/.52) < 1)[:, None], .01, np.where((rr < .74)[:, None], np.array((.55, .36, .05)), np.array((.05, .03, .02)))); c = c*(np.clip(n@key, 0, 1)*.8+.35)[:, None]; h = key+d; h /= np.linalg.norm(h); c = c+(np.clip(n@h, 0, 1)**400*.9)[:, None]; img = np.where(e[:, None], c, img)
    im = Image.fromarray((np.clip(img, 0, 1)**(1/2.2)*255).astype('u1').reshape(Ht, W, 3)); dr = ImageDraw.Draw(im); px = lambda x, y: (W/2+x/half*W/2, Ht/2-y/half*W/2)
    if LINES and name in ('hfront', 'hside', 'side'):
        L = FRONT if name == 'hfront' else SIDE if name == 'hside' else BODY
        for q in L: dr.line([px(*((p[0]*1.0, p[1]-.005) if name == 'hfront' else (p[0]+.022, p[1]-.005) if name == 'hside' else (p[0]+.03, p[1]-.165))) for p in q], fill=(255, 40, 40), width=1)
        if name == 'side': dr.line([px(-.3, -.165), px(.3, -.165)], fill=(90, 100, 110), width=1)
    dr.text((6, 5), name, fill=(255, 255, 255)); return im
if __name__ == '__main__':
    t0 = time.time()
    with get_context('fork').Pool(min(3, len(views))) as p: I = p.map(view, views, 1)
    w = 0; rows = [[]]
    for i in I:
        if w+i.width > 1900: rows.append([]); w = 0
        rows[-1].append(i); w += i.width+4
    S = Image.new('RGB', (max(sum(i.width+4 for i in r) for r in rows), sum(max(i.height for i in r)+4 for r in rows))); y = 0
    for r in rows:
        x = 0
        for i in r: S.paste(i, (x, y)); x += i.width+4
        y += max(i.height for i in r)+4
    S.save(out); print('clay', round(time.time()-t0, 1), 's', S.size)
