"""The cat's bones and flesh. Pure numpy, so shapes can be checked without opening Blender (build/clay.py).
Sizes come from measuring photos of real ginger tabbies and a mounted cat skeleton. Metres. x forward, y left, z up."""
import numpy as np, math
import sdf

# ---------- skeleton ----------
J = {'pelvis': (-.135, 0, .222), 'spine1': (-.075, 0, .230), 'spine2': (0, 0, .229), 'chest': (.075, 0, .222), 'neck': (.124, 0, .234), 'head': (.170, 0, .274)}
for s, k in ((1, 'L'), (-1, 'R')):
    J |= {'arm'+k: (.116, .037*s, .190), 'fore'+k: (.084, .043*s, .122), 'hand'+k: (.102, .039*s, .036), 'thigh'+k: (-.137, .030*s, .200), 'shin'+k: (-.080, .046*s, .139), 'foot'+k: (-.165, .042*s, .075), 'toe'+k: (-.153, .042*s, .014), 'ear'+k: (.199, .033*s, .322)}
for i in range(7): J['tail%d' % i] = (-.194-.0385*i, 0, .238)
BONES = list(J); PARENT = {'pelvis': None, 'spine1': 'pelvis', 'spine2': 'spine1', 'chest': 'spine2', 'neck': 'chest', 'head': 'neck'}
for k in 'LR': PARENT |= {'arm'+k: 'chest', 'fore'+k: 'arm'+k, 'hand'+k: 'fore'+k, 'thigh'+k: 'pelvis', 'shin'+k: 'thigh'+k, 'foot'+k: 'shin'+k, 'toe'+k: 'foot'+k, 'ear'+k: 'head'}
for i in range(7): PARENT['tail%d' % i] = 'tail%d' % (i-1) if i else 'pelvis'
j = lambda n: np.array(J[n], 'f8')

# ---------- head space: 0 is the point midway between the eyes, x out of the face ----------
HC, HS, HP = np.array((.2380, 0, .2910)), 1.17, sdf.rot('y', math.radians(5))
hp = lambda x, y, z: HC+HS*(HP@np.array((x, y, z), 'f8'))
to_head = lambda P: ((P-HC)@HP)/HS
CHAIN = {'axis': (['pelvis', 'spine1', 'spine2', 'chest', 'neck', 'head'], [(-.20, 0, .222)], hp(.008, 0, -.01)), 'tail': (['tail%d' % i for i in range(7)], [], (-.462, 0, .238))}
for s, k in ((1, 'L'), (-1, 'R')): CHAIN |= {'F'+k: (['arm'+k, 'fore'+k, 'hand'+k], [], (.135, .038*s, .010)), 'H'+k: (['thigh'+k, 'shin'+k, 'foot'+k, 'toe'+k], [], (-.115, .042*s, .010)), 'E'+k: (['ear'+k], [], hp(-.0245, .0397*s, .0540))}

# ---------- flesh ----------
#            x      top    under  half-width  egg (+ = wider on top)
TRUNK = np.array([(-.2060, .2420, .2180, .0100, 0), (-.1965, .2490, .1930, .0250, 0), (-.1800, .2550, .1730, .0360, 0), (-.1550, .2600, .1580, .0440, 0), (-.1250, .2625, .1490, .0480, -.05), (-.0850, .2630, .1420, .0500, -.10), (-.0400, .2615, .1370, .0515, -.12), (.0050, .2600, .1350, .0520, -.10),
                  (.0450, .2600, .1370, .0505, -.04), (.0800, .2610, .1420, .0465, .02), (.1080, .2570, .1500, .0415, .06), (.1300, .2460, .1600, .0350, .08), (.1470, .2300, .1740, .0255, .05), (.1580, .2110, .1910, .0100, 0)])
EAR = dict(v=[0, .22, .45, .68, .86, 1], c=[(-.0385, .0218, .0080), (-.0362, .0276, .0250), (-.0326, .0320, .0366), (-.0288, .0358, .0458), (-.0262, .0382, .0510), (-.0245, .0397, .0540)], w=[.0160, .0180, .0158, .0112, .0066, .0024], a=[118, 102, 86, 72, 58, 40], t=[.0042, .0020, .0012, .0010, .0009, .0008])
EYE = dict(c=(.0022, .0184, 0.), turn=11, tip=2, r=.0110, half=.0080, up=.0053, down=.0063, slant=17)

def ear_sheet(s, nu=60, nv=90):
    """The ear flap: a sheet curled round its own axis, open to the front. Returns points and half-thickness, in head space."""
    v = np.linspace(0, 1, nv); f = lambda a: np.interp(v, EAR['v'], a); C = np.stack([f([c[i] for c in EAR['c']]) for i in range(3)], 1)
    w, a, t = f(EAR['w']), np.radians(f(EAR['a'])), f(EAR['t'])
    for _ in range(nv*nv//60):   # rounds off the corners between the table's rows
        for q in (C, w, a, t): q[1:-1] = .5*q[1:-1]+.25*(q[:-2]+q[2:])
    m = max(int(nv*.20), 6); w[-m:] = np.maximum(w[-m]*np.sqrt(1-np.linspace(0, 1, m)), .0006); axis = np.gradient(C, axis=0); axis /= np.linalg.norm(axis, axis=1)[:, None]
    face = np.array((math.cos(math.radians(24)), math.sin(math.radians(24)), .06)); side = np.cross(axis, face); side /= np.linalg.norm(side, axis=1)[:, None]; front = np.cross(side, axis)
    u = np.linspace(-1, 1, nu); ang = u[None]*a[:, None]; R = w/np.sin(np.minimum(a, np.pi/2)); P = C[:, None]+(R[:, None]*np.sin(ang))[..., None]*side[:, None]+(R[:, None]*(1-np.cos(ang))-.42*w[:, None])[..., None]*front[:, None]
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); n = np.cross(du, dv); n /= np.linalg.norm(n, axis=2)[..., None]+1e-12; n *= np.sign((n*front[:, None]).sum(2))[..., None]; gap = .75*np.maximum(np.linalg.norm(du, axis=2), np.linalg.norm(dv, axis=2))
    return P.reshape(-1, 3)*[1, s, 1], np.repeat(t, nu), n.reshape(-1, 3)*[1, s, 1], gap.ravel()

def anatomy(fine=True):
    b = sdf.Body(); T = TRUNK
    b.loft(T[:, 0], T[:, 1], T[:, 2], T[:, 3], T[:, 4], 'axis', .03)
    b.limb([(.055, 0, .213), (.100, 0, .227), (.138, 0, .246), (.176, 0, .272)], [.050, .0485, .0440, .0395], 'axis', .050, smooth=12)
    b.ball((.122, 0, .187), (.034, .036, .042), 'axis', .03)                                      # breast
    for s, k in ((1, 'L'), (-1, 'R')):
        A, E, W = j('arm'+k), j('fore'+k), j('hand'+k)
        b.ball((.088, .0310*s, .218), (.034, .0170, .048), 'F'+k, .026, R=sdf.rot('y', -.38)).ball((.093, .0375*s, .172), (.034, .0190, .044), 'F'+k, .022, R=sdf.rot('y', .42))      # shoulder blade, upper arm
        b.limb([(.110, .037*s, .184), E+[.004, 0, .006], E+[.005, -.001*s, -.022], (W+E)/2+[.003, 0, -.006], W, (.107, .038*s, .020)], [.027, .0232, .0212, .0176, .0144, .0140], 'F'+k, .020, smooth=10)
        b.ball(E+[-.011, 0, .004], (.0105, .0100, .0140), 'F'+k, .014)                            # point of the elbow
        paw(b, (.1170, .0380*s), 'F'+k, s, 1.10)
        T1, N, H, O = j('thigh'+k), j('shin'+k), j('foot'+k), j('toe'+k)
        b.ball((-.130, .0320*s, .186), (.052, .0230, .060), 'H'+k, .028, R=sdf.rot('y', -.50)).ball((-.166, .0250*s, .204), (.030, .0190, .038), 'H'+k, .024, R=sdf.rot('y', .5))      # thigh, seat
        b.limb([(-.122, .034*s, .186), N+[-.002, 0, .002], N*.62+H*.38+[-.004, 0, 0], N*.22+H*.78+[-.002, 0, 0], H], [.037, .0310, .0250, .0182, .0152], 'H'+k, .024, smooth=14)
        b.limb([(-.050, .034*s, .154), (-.080, .042*s, .144)], [.0100, .0150], 'H'+k, .024)      # fold of skin from flank to knee
        b.limb([N*.35+H*.65+[-.013, 0, .004], H+[-.0085, 0, .004]], [.0100, .0100], 'H'+k, .014)  # heel tendon
        b.limb([H+[-.003, 0, -.001], H*.5+O*.5+[.001, 0, .002], O+[.006, 0, .008]], [.0150, .0144, .0146], 'H'+k, .012, smooth=4)
        paw(b, (-.1300, .0420*s), 'H'+k, s, 1.08)
    b.limb([(-.170, 0, .234)]+[J['tail%d' % i] for i in range(7)]+[(-.450, 0, .238)], [.0235, .0172, .0145, .0132, .0124, .0118, .0112, .0104, .0088], 'tail', .026)
    head(b, fine); eyes = [eye_frame(s) for s in (1, -1)]; return b, eyes

def paw(b, c, g, s, k):
    x, y = c; b.ball((x-.006, y, .0148), (.0215*k, .0136*k, .0132*k), g, .010)
    for t, d in ((-.0098, -.0010), (-.0034, .0045), (.0034, .0045), (.0098, -.0010)): b.ball((x+(.0105+d)*k, y+t*k, .0100), (.0098*k, .0051*k, .0088*k), g, .0030)
    for t, d in ((-.0066, .0010), (0, .0040), (.0066, .0010)): b.carve([(x+(.0110+d)*k, y+t*k, .0200), (x+(.0200+d)*k, y+t*k, .0130), (x+(.0215+d)*k, y+t*k, .0030)], [.0004, .0009, .0009], g, .0022)

def eye_frame(s):
    c = np.array(EYE['c'])*[1, s, 1]; R = sdf.rot('z', math.radians(EYE['turn'])*s)@sdf.rot('y', math.radians(-EYE['tip'])); m = c-R[:, 0]*EYE['r']; T = R@sdf.rot('x', math.radians(EYE['slant'])*s); return hp(*m), HP@T, EYE['r']*HS

def head(b, fine):
    e = lambda c, r, k, g='axis', R=None, op='+': b.ball(hp(*c), np.array(r)*HS, g, k*HS, R=HP@(np.eye(3) if R is None else R), op=op)
    l = lambda P, r, k, g='axis', op='+', smooth=0: b.limb([hp(*p) for p in P], np.array(r)*HS, g, k*HS, op=op, smooth=smooth)
    e((-.0335, 0, .0060), (.0385, .0368, .0325), .012)                                            # skull
    e((-.0155, 0, .0090), (.0185, .0265, .0185), .010)                                            # forehead
    e((-.0080, 0, -.0130), (.0172, .0258, .0200), .014)                                           # face
    for s in (1, -1):
        e((-.0240, .0278*s, -.0068), (.0235, .0182, .0205), .014); e((-.0270, .0226*s, -.0200), (.0215, .0174, .0160), .014)            # cheeks, jaw
        e((-.0090, .0190*s, -.0160), (.0130, .0112, .0105), .012)                                 # upper lip, running back into the cheek
        l([(-.0040, .0050*s, -.0325), (-.0300, .0185*s, -.0255)], [.0080, .0115], .012)           # jawbone
    e((-.0010, 0, -.0242), (.0165, .0168, .0112), .009)                                           # muzzle
    # eyes: a hollow, a lid that wraps the ball, then an almond opening
    for s in (1, -1):
        c, R, r = eye_frame(s); X, Y, Z = R[:, 0], R[:, 1], R[:, 2]
        b.ball(c+X*.0133*HS, np.array((.0088, .0122, .0098))*HS, 'axis', .0090*HS, R=R, op='-'); b.ball(c, r+.0012*HS, 'axis', .0085*HS)
    l([(-.0040, 0, .0150), (.0030, 0, .0010), (.0086, 0, -.0105), (.0140, 0, -.0190)], [.0094, .0090, .0080, .0064], .0075, smooth=8)   # bridge of the nose
    for s in (1, -1):
        c, R, r = eye_frame(s); q = np.array(EYE['c'])*[1, s, 1]
        l([(.0010, .0098*s, .0092), (-.0010, .0165*s, .0118), (-.0070, .0250*s, .0100)], [.0034, .0040, .0036], .0085, smooth=6)        # brow
        l([(.0052, .0092*s, -.0098), (-.0010, .0190*s, -.0112), (-.0100, .0275*s, -.0070)], [.0036, .0040, .0040], .0090, smooth=6)     # under the eye
        e((.0104, .0199*s, .0002), (.0140, .0140, .0104), .0050, op='-'); b.ball(c, r+.0012*HS, 'axis', .0050*HS)       # slope from the nose down to the inner corner, then the lid again
        b.lens(c, R, EYE['half']*HS, EYE['up']*HS, EYE['down']*HS, r*.35, 'axis', .0009)
        b.carve([hp(*(q+[.0010, -.0062*s, -.0012])), hp(*(q+[.0034, -.0088*s, -.0036]))], [.0006*HS, .0003*HS], 'axis', .0014)          # tear duct
        e((.0064, .0086*s, -.0272), (.0110, .0110, .0086), .0080)                                 # whisker pad
    e((.0024, 0, -.0350), (.0088, .0082, .0062), .0070)                                           # chin
    # nose leather, nostrils, lip line
    e((.0166, 0, -.0212), (.0050, .0060, .0036), .0036)
    for s in (1, -1): e((.0154, .0046*s, -.0228), (.0042, .0024, .0026), .0022)
    e((.0158, 0, -.0252), (.0040, .0028, .0030), .0028)
    if fine:
        for s in (1, -1):
            l([(.0208, .0024*s, -.0230), (.0190, .0044*s, -.0230), (.0160, .0066*s, -.0240)], [.0007, .0008, .0004], .0007, op='-', smooth=4)
            l([(.0190, 0, -.0318), (.0168, .0042*s, -.0342), (.0110, .0108*s, -.0350), (.0020, .0168*s, -.0322)], [.0007, .0008, .0008, .0005], .0016, op='-', smooth=8)
        l([(.0204, 0, -.0250), (.0194, 0, -.0272), (.0189, 0, -.0322)], [.0005, .0007, .0007], .0013, op='-', smooth=4)
    for s, k in ((1, 'L'), (-1, 'R')):
        P, t, n, gap = ear_sheet(s, *((70, 110) if fine else (40, 60))); b.sheet(HC+HS*(P@HP.T), t*HS, n@HP.T, gap*HS, 'E'+k, .0075*HS)

def ear_uv(P, s):
    """For points on an ear (head space): how far across (-1 inner edge, 1 outer edge), how far up (0 to 1), and how far in front of the flap (+ is the open side)."""
    nu, nv = 40, 60; Q, t, n, gap = ear_sheet(s, nu, nv); out = np.zeros((len(P), 3))
    for i in range(0, len(P), 8000): a = P[i:i+8000]; k = ((a*a).sum(1)[:, None]+(Q*Q).sum(1)-2*(a@Q.T)).argmin(1); out[i:i+8000] = np.stack([(k%nu)/(nu-1)*2-1, (k//nu)/(nv-1), ((a-Q[k])*n[k]).sum(1)], 1)
    return out
def eye_edge(H):
    """Distance outside the almond opening of the nearer eye, in head space (large when nowhere near)."""
    d = np.full(len(H), 9.)
    for s in (1, -1):
        c, R, r = eye_frame(s); c = to_head(c[None])[0]; R = HP.T@R; q = (H-c)@R; m = (q[:, 0] > r/HS*.35)&(np.abs(q[:, 1]) < .02)&(np.abs(q[:, 2]) < .02); y, z = q[m, 1], q[m, 2]; a, u, w = EYE['half'], EYE['up'], EYE['down']; R1, R2 = (a*a+u*u)/(2*u), (a*a+w*w)/(2*w)
        d[m] = np.minimum(d[m], np.maximum(np.sqrt(y*y+(z-(u-R1))**2)-R1, np.sqrt(y*y+(z+(w-R2))**2)-R2))
    return d
