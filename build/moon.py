# Paints the full moon of the last night: web/img/n4/moon.webp. The dark seas and the big craters sit where they really are, the small ones are made up.
# python3 build/moon.py [out.webp] [size to paint at]
import subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
OUT, N, rng = sys.argv[1] if len(sys.argv) > 1 else 'web/img/n4/moon.webp', int(sys.argv[2]) if len(sys.argv) > 2 else 2048, np.random.default_rng(7)
perm = rng.permutation(256); grad = rng.normal(size=(256, 3)); grad /= np.linalg.norm(grad, axis=1)[:, None]; grad = grad.astype(np.float32)

def some(p):   # smooth 3D noise, no grid to be seen
    i = np.floor(p).astype(np.int32); f = (p - i).astype(np.float32); u = f * f * f * (f * (f * 6 - 15) + 10); r = 0
    for c in range(8):
        o = (c & 1, c >> 1 & 1, c >> 2); h = perm[(perm[(perm[(i[..., 0] + o[0]) & 255] + i[..., 1] + o[1]) & 255] + i[..., 2] + o[2]) & 255]; g = grad[h]; w = 1
        for a in range(3): w = w * (u[..., a] if o[a] else 1 - u[..., a])
        r = r + w * sum(g[..., a] * (f[..., a] - o[a]) for a in range(3))
    return (r * 1.55).astype(np.float32)
pool = ThreadPoolExecutor(4)
def noise(p): return np.concatenate(list(pool.map(some, np.array_split(p, 8)))) if len(p) > 64 else some(p)

def fbm(p, n, gain=.5): return sum(noise(p * 2.03 ** k + 11.7 * k) * gain ** k for k in range(n))
def step(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def at(lat, lon): a, b = np.radians([lat, lon]); return np.array([np.cos(a) * np.sin(b), np.sin(a), np.cos(a) * np.cos(b)], np.float32)
def dot(p, c): return p[..., 0] * c[0] + p[..., 1] * c[1] + p[..., 2] * c[2]
def far(p, c): return np.arccos(np.clip(dot(p, c), -1, 1))

s = (np.arange(N, dtype=np.float32) + .5) / N * 2 - 1; X, Y = np.meshgrid(s, -s); r = np.hypot(X, Y); k = np.where(r > .999, .999 / r, 1); X, Y = X * k, Y * k; Z = np.sqrt(1 - X * X - Y * Y)
t = np.radians(16); P = np.stack([X * np.cos(t) + Y * np.sin(t), Y * np.cos(t) - X * np.sin(t), Z], -1).astype(np.float32)   # tilted, as it hangs in the evening

# the seas: latitude, longitude, size
SEAS = [(33, -16, .335), (28, 17.5, .20), (9, 30, .235), (17, 59, .135), (-6, 51, .19), (-15, 35, .105), (19, -55, .34), (2, -46, .29), (44, -52, .20), (-24, -38.6, .125), (-21, -16, .20), (-10, -24, .16), (8, -31, .20), (13, 4, .085), (2, 1, .06), (56, -30, .075), (58, -12, .07), (58, 6, .07), (56, 24, .07), (-3, 40, .10)]
warp = np.stack([fbm(P * 2.6 + o, 4) for o in (0, 31, 67)], -1); rough = np.stack([fbm(P * 10 + o, 3) for o in (3, 45, 88)], -1); W = P + .10 * warp + .030 * rough; W /= np.linalg.norm(W, axis=-1)[..., None]; dry = 1
for a, b, q in SEAS: dry = dry * (1 - step(1.20, .76, far(W, at(a, b)) / q) * (.80 + .20 * np.sin(a * 7 + b)))
sea = 1 - dry; fine = fbm(P * 9, 6, .6)
A = (.825 + .075 * fbm(P * 3.1 + 5, 5) + .060 * fine) * dry + (.475 + .085 * fbm(P * 4.4 + 40, 5) + .030 * fine) * sea

# bright craters with rays: latitude, longitude, size, how far the rays go, how strong
for n, (a, b, q, go, k) in enumerate([(-43, -11, .026, .62, 1), (9.6, -20, .028, .20, .75), (8, -38, .011, .15, .65), (23.7, -47.5, .013, .10, .8), (16, 47, .009, .12, .6), (-9, 61, .034, .12, .35), (-16, -61, .012, .12, .45), (37, 50, .012, .14, .45)]):
    c = at(a, b); d = far(P, c); e = np.cross([0, 1, 0], c); e /= np.linalg.norm(e); f = np.cross(c, e); th = np.arctan2(dot(P, f), dot(P, e)); ring = np.stack([np.cos(th) * 4.2, np.sin(th) * 4.2, d * 1.5 + n * 9], -1).astype(np.float32)
    ray = step(.06, .62, noise(ring) + .45 * noise(ring * 2.7) + .22 * fine); A += k * (.33 * ray * np.exp(-d / go) + .20 * np.exp(-(d / (q * 3.0)) ** 2)) * step(q * .8, q * 1.6, d) * (.70 + .30 * sea) - k * .09 * np.exp(-((d - q * 1.5) / (q * .45)) ** 2)

# relief: light grazing in from the upper left
H = fbm(P * 11 + 20, 5, .62) * (.30 + .70 * dry); gy, gx = np.gradient(H); L = (gx - gy) * N / 2 * .0011 * Z; ux, uy = -.707, .707
def dent(c, q, deep):
    d0 = c[2]; cx, cy = c[0] * np.cos(t) - c[1] * np.sin(t), c[0] * np.sin(t) + c[1] * np.cos(t); m = q * 2.4; x0, x1 = [int(np.clip((v + 1) / 2 * N, 0, N)) for v in (cx - m, cx + m)]; y0, y1 = [int(np.clip((1 - v) / 2 * N, 0, N)) for v in (cy + m, cy - m)]
    if x1 - x0 < 3 or y1 - y0 < 3: return
    p = P[y0:y1, x0:x1]; v = far(p, c) / q; dx, dy = X[y0:y1, x0:x1] - cx, Y[y0:y1, x0:x1] - cy; g = np.hypot(dx, dy) + 1e-6; slope = np.where(v < 1, 1.7 * v ** 3, 0) * step(1.12, .92, v) - 1.15 * np.exp(-((v - 1.16) / .20) ** 2)
    L[y0:y1, x0:x1] -= deep * slope * (dx * ux + dy * uy) / g; A[y0:y1, x0:x1] += deep * (.10 * np.exp(-((v - 1.02) / .13) ** 2) - .06 * step(1, .7, v))
for i in range(2300):
    v = rng.normal(size=3); v /= np.linalg.norm(v); v[2] = abs(v[2]); q = min(.0052 * rng.random() ** -.62, .062); c = v.astype(np.float32); wet = 1 - np.prod([1 - step(1.1, .86, far(c, at(a, b)) / z) for a, b, z in SEAS])
    if v[2] < .12 or rng.random() < wet * .80: continue
    dent(c, q, (.03 + .065 * rng.random()) * (1 - .30 * wet) * min(1, .5 + q * 28))
for a, b, q in [(-43, -11, .026), (9.6, -20, .028), (8, -38, .011), (-58, -14, .066), (-9, 61, .034), (51.6, -9, .029), (-9, -2, .045), (-13, -3, .034), (-18, -2, .028), (-13.4, 26, .029), (-11, 24, .028), (-18, 23.6, .028)]: dent(at(a, b), q, .13)

C = np.clip(A * (1 + L) * (.84 + .16 * Z ** .55), 0, 1)[..., None] * (np.array([1.0, .975, .925]) * dry[..., None] + np.array([.985, .975, .965]) * sea[..., None])
im = Image.fromarray((np.clip(C, 0, 1) * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS) if N != 1024 else Image.fromarray((np.clip(C, 0, 1) * 255 + .5).astype(np.uint8))
with tempfile.NamedTemporaryFile(suffix='.png') as f: im.save(f.name); subprocess.run(['cwebp', '-quiet', '-q', '84', '-m', '6', f.name, '-o', OUT], check=True)
