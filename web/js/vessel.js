// Something hollow he can fill: a bottle, a picture frame, a glass hand. It is a block of distances to the inside of the glass.
// The droplets bump into it (goo.js) and the drawing presses him flat against it (liquid.js), so both always agree on where the glass is.
import { T, keep } from './gfx.js'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export class Vessel {
  // d(x, y, z): how far outside the hollow a point is, in metres, negative inside. Its own axes, moved to `at`.
  // top: above this height (in the world) there is no glass. stick: once in, he stays in until the night lets him out. light: how much he weighs inside
  constructor(o) {
    Object.assign(this, { at: [0, 0, 0], h: .005, wall: .006, top: 9, light: .22, stick: false, solid: true, g: [0, 1, 0] }, o); const { lo, hi, h, d } = this, n = this.n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), [a, b, c] = n, D = this.D = new Float32Array(a * b * c), H = new Uint16Array(a * b * c * 4), f = T.DataUtils.toHalfFloat
    for (let k = 0; k < c; k++) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) D[i + a * (j + b * k)] = d(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
    const v = (i, j, k) => D[clamp(i, 0, a - 1) + a * (clamp(j, 0, b - 1) + b * clamp(k, 0, c - 1))]
    for (let k = 0; k < c; k++) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = (i + a * (j + b * k)) * 4, x = v(i + 1, j, k) - v(i - 1, j, k), y = v(i, j + 1, k) - v(i, j - 1, k), z = v(i, j, k + 1) - v(i, j, k - 1), l = Math.hypot(x, y, z) || 1; H[q] = f(x / l); H[q + 1] = f(y / l); H[q + 2] = f(z / l); H[q + 3] = f(v(i, j, k)) }
    const t = this.tex = keep(new T.Data3DTexture(H, a, b, c)); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  }
  dist(X, Y, Z) {
    const { D, n, lo, at, h } = this, x = (X - at[0] - lo[0]) / h, y = (Y - at[1] - lo[1]) / h, z = (Z - at[2] - lo[2]) / h, cx = clamp(x, 0, n[0] - 1.001), cy = clamp(y, 0, n[1] - 1.001), cz = clamp(z, 0, n[2] - 1.001), i = cx | 0, j = cy | 0, k = cz | 0, u = cx - i, v = cy - j, w = cz - k, a = n[0], ab = a * n[1], q = i + a * j + ab * k
    const e = (p, r, s) => p + (r - p) * s, f = e(e(e(D[q], D[q + 1], u), e(D[q + a], D[q + a + 1], u), v), e(e(D[q + ab], D[q + ab + 1], u), e(D[q + ab + a], D[q + ab + a + 1], u), v), w), ox = x - cx, oy = y - cy, oz = z - cz; return ox * ox + oy * oy + oz * oz > .01 ? f + Math.sqrt(ox * ox + oy * oy + oz * oz) * h : f
  }
  slope(x, y, z) { const e = this.h, g = this.g; g[0] = this.dist(x + e, y, z) - this.dist(x - e, y, z); g[1] = this.dist(x, y + e, z) - this.dist(x, y - e, z); g[2] = this.dist(x, y, z + e) - this.dist(x, y, z - e); const l = Math.hypot(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l; return g }   // which way is out
  hollow() { const { D, h } = this; let c = 0; for (const v of D) if (v < 0) c++; return c * h ** 3 }   // how much it holds, in cubic metres
}
// ---- shapes to make them from
export const box = (x, y, z, a, b, c, r = 0) => { const u = Math.abs(x) - a + r, v = Math.abs(y) - b + r, w = Math.abs(z) - c + r; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - r }
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
export const stick2 = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) }
export const turned = pts => (x, y, z) => {   // spun on a lathe: pts are [radius, height] from bottom to top, closed at both ends
  const r = Math.hypot(x, z), n = pts.length; let best = 1e9, inside = false
  for (let i = 0, j = n; i <= n; j = i++) { const p = i === n ? [0, pts[n - 1][1]] : pts[i], q = j === n ? [0, pts[0][1]] : pts[j], a = i === 0 ? [0, pts[0][1]] : q, dx = p[0] - a[0], dy = p[1] - a[1], l = dx * dx + dy * dy, t = l ? clamp(((r - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1) : 0; best = Math.min(best, Math.hypot(r - a[0] - dx * t, y - a[1] - dy * t)) }
  let R = -1; for (let i = 1; i < n; i++) if (y >= pts[i - 1][1] && y <= pts[i][1] && pts[i][1] > pts[i - 1][1]) R = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * (y - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1]); inside = r < R; return inside ? -best : best
}
