// The cat: bones, walk, fur and eyes. What he looks like as a liquid is in liquid.js.
import { T, V3, G, LAMPS, LIT, raw, decode } from './gfx.js'
import { Goo } from './goo.js'
import { SHADE, Surface, SKIN } from './liquid.js'

// ---- small vector and 3x4 matrix helpers (rows of a, b, c, tx)
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), mulk = (a, k) => [a[0] * k, a[1] * k, a[2] * k], norm = a => mulk(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }, ease = (k, dt) => 1 - Math.exp(-k * dt), mixv = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const mul = (A, B) => { const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = A[r * 4] * B[c] + A[r * 4 + 1] * B[4 + c] + A[r * 4 + 2] * B[8 + c] + (c === 3 ? A[r * 4 + 3] : 0); return o }
const pt = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3], M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7], M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11]], dr = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[4] * p[0] + M[5] * p[1] + M[6] * p[2], M[8] * p[0] + M[9] * p[1] + M[10] * p[2]]
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
const qaxis = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)] }, qeul = (roll, yaw, pitch) => qmul(qmul(qaxis(0, 1, 0, yaw), qaxis(0, 0, 1, pitch)), qaxis(1, 0, 0, roll))   // forward is +x, up +y, pitch lifts the nose
const qfrom = (a, b) => { a = norm(a); b = norm(b); const c = cross(a, b), w = 1 + dot(a, b), l = Math.hypot(...c, w) || 1; return [c[0] / l, c[1] / l, c[2] / l, w / l] }
const qslerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1, o = [0, 1, 2, 3].map(i => mix(a[i], b[i] * s, t)), l = Math.hypot(...o); return o.map(v => v / l) }
const mat = (q, p) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), p[0], 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), p[1], 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), p[2]] }
const about = (q, p0, p1) => { const M = mat(q, [0, 0, 0]), o = dr(M, p0); M[3] = p1[0] - o[0]; M[7] = p1[1] - o[1]; M[11] = p1[2] - o[2]; return M }   // turn by q, taking rest point p0 to p1
const quat = M => { const t = M[0] + M[5] + M[10]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(M[9] - M[6]) / s, (M[2] - M[8]) / s, (M[4] - M[1]) / s, s / 4] } else if (M[0] > M[5] && M[0] > M[10]) { const s = Math.sqrt(1 + M[0] - M[5] - M[10]) * 2; q = [s / 4, (M[1] + M[4]) / s, (M[2] + M[8]) / s, (M[9] - M[6]) / s] } else if (M[5] > M[10]) { const s = Math.sqrt(1 + M[5] - M[0] - M[10]) * 2; q = [(M[1] + M[4]) / s, s / 4, (M[6] + M[9]) / s, (M[2] - M[8]) / s] } else { const s = Math.sqrt(1 + M[10] - M[0] - M[5]) * 2; q = [(M[2] + M[8]) / s, (M[6] + M[9]) / s, s / 4, (M[4] - M[1]) / s] } return q }
const g3 = p => [p[0], p[2], -p[1]]   // Blender to game axes

const BALLS = [['pelvis', -.15, 0, .208, .056], ['spine1', -.085, 0, .202, .059], ['spine2', -.015, 0, .199, .060], ['chest', .055, 0, .201, .061], ['chest', .108, 0, .204, .054], ['neck', .140, 0, .246, .046], ['head', .202, 0, .290, .052], ['head', .238, 0, .276, .033], ['earL', .205, .040, .338, .015], ['earR', .205, -.040, .338, .015], ['tail1', -.2325, 0, .238, .021], ['tail4', -.348, 0, .238, .018]]
for (const [s, k] of [[1, 'L'], [-1, 'R']]) BALLS.push(['arm' + k, .098, .040 * s, .158, .031], ['fore' + k, .092, .041 * s, .080, .020], ['hand' + k, .110, .039 * s, .016, .019], ['thigh' + k, -.115, .036 * s, .170, .041], ['shin' + k, -.122, .044 * s, .107, .024], ['toe' + k, -.136, .042 * s, .016, .019])

// limbs that throw his shadow while he is solid: [bone, x, y, z, radius] at each end. The tail comes first
const LIMBS = [[0, 1], [1, 2.3], [2.3, 3.6], [3.6, 4.9], [4.9, 6]].map(l => l.map(i => ['tail' + Math.round(i), -.194 - .0385 * i, 0, .238, i > 5 ? .014 : .0215 - .0007 * i]))
LIMBS.push([['pelvis', -.150, 0, .205, .058], ['chest', .100, 0, .205, .058]], [['chest', .108, 0, .206, .053], ['head', .200, 0, .288, .050]], [['head', .202, 0, .290, .051], ['head', .246, 0, .276, .027]])
for (const [s, k] of [[1, 'L'], [-1, 'R']]) LIMBS.push([['ear' + k, .199, .034 * s, .322, .017], ['ear' + k, .215, .046 * s, .354, .004]], [['arm' + k, .105, .039 * s, .168, .032], ['hand' + k, .107, .039 * s, .014, .016]], [['thigh' + k, -.125, .036 * s, .176, .044], ['foot' + k, -.158, .042 * s, .074, .017]], [['foot' + k, -.160, .042 * s, .074, .017], ['toe' + k, -.138, .042 * s, .014, .018]])
export class Cat {
  constructor(json, frame, kit) {
    const A = this.A = decode(json), C = json; this.names = C.bones; this.parent = C.parent; this.J = C.joints.map(g3); this.ix = Object.fromEntries(C.bones.map((b, i) => [b, i])); this.nb = C.bones.length; this.frame = frame; this.kit = kit; this.light = kit.make()
    this.W = this.J.map(() => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]); this.uB = { value: Array.from({ length: this.nb * 3 }, () => new T.Vector4()) }
    this.balls = BALLS.map(b => ({ i: this.ix[b[0]], p: g3([b[1], b[2], b[3]]), r: b[4] })); this.limbs = LIMBS.map(l => l.map(b => ({ i: this.ix[b[0]], p: g3([b[1], b[2], b[3]]), r: b[4] }))); this.headC = C.head.c; this.eyeDef = C.eyes.map(e => ({ c: g3(e.c), b: e.c, r: e.r, R: e.R })); this.nose = g3(C.nose)
    this.phase = 0; this.t = 0; this.tail = Array.from({ length: 7 }, () => [0, 0]); this.look = [0, 0]; this.lookNow = [0, 0]; this.ear = [0, 0]; this.earT = 2; this.lid = 0; this.blink = 1.5; this.pupil = 0.5; this.puff = 0; this.air = 0; this.sit = 0; this.crouch = 0; this.lean = 0; this.speedS = 0; this.bob = 0; this.mood = 1; this.chew = 0
    this.liquid = 0; this.wet = 0; this.setting = false; this.risen = 0; this.headAt = null; this.headOn = 1; this.neckA = [0, 0, 0, .036]; this.neckB = [0, 0, 0, .043]; this.neckW = .017; this.root = [0, 0, 0]   // wet: 0 furry, 1 slick. headAt: where his face floats while he is a puddle
    this.drops = A.dpos.length / 3; this.goo = new Goo(this.drops, 0.0166)
    this.centre = V3(); this.clusters = Array.from({ length: 24 }, (_, i) => V3(Math.cos(i * 2.4) * .01 * i, 0, Math.sin(i * 2.4) * .01 * i)); this.group = new T.Group(); this.group.frustumCulled = false; frame.scene.add(this.group)
    this.uni = { ...this.light, uB: this.uB, uLo: { value: V3(...C.lo) }, uHi: { value: V3(...C.hi) }, uPuff: { value: 0 }, uVel: { value: V3() }, uWet: { value: 0 } }
    this.buildBody(C); this.buildFur(C); this.buildEyes(); this.buildWhiskers(); this.surface = new Surface(this, frame, C); for (const e of this.eyes) e.u.uHm.value = this.surface.u.uHm.value
  }

  // ---------------------------------------------------------------- pose
  // p: {x, y, z, yaw, speed, turn, vy, grounded, dt}
  pose(s) {
    const { J, ix, W } = this, dt = s.dt, t = this.t += dt, at = n => J[ix[n]]; this.speedS += (s.speed - this.speedS) * ease(10, dt); this.air += ((s.grounded ? 0 : 1) - this.air) * ease(s.grounded ? 16 : 12, dt); this.sit += ((s.sit ? 1 : 0) - this.sit) * ease(s.sit ? 3.2 : 9, dt); this.crouch += ((s.crouch || 0) - this.crouch) * ease(18, dt); this.lean += (clamp(s.turn * 0.09, -.35, .35) - this.lean) * ease(7, dt)
    const v = Math.abs(this.speedS), go = smooth(.04, .35, v), run = smooth(1.35, 2.3, v), stride = mix(.34, .74, run), air = this.air, sit = this.sit; this.phase = (this.phase + dt * v / stride + (go > .01 ? 0 : 0)) % 1; const ph = this.phase, w = Math.PI * 2 * ph, breathe = Math.sin(t * 2.1) * (1 - go)
    // body
    const rise = clamp(s.vy * .16, -.55, .6) * air, flex = Math.sin(w + .5) * .20 * run * go * (1 - air), pitch = rise + Math.sin(w + 1.9) * .085 * run * go * (1 - air) + sit * .50, drop = -.024 * this.crouch * 2 - sit * .108 + (Math.cos(w * 2) * .004 * (1 - run) + (Math.cos(w) * .013 - .012) * run) * go * (1 - air) + breathe * .0008
    const M = new Array(this.nb), put = (n, q, p0, p1) => { M[ix[n]] = about(q, p0, p1) }, hang = (n, par, q) => { const a = at(n); M[ix[n]] = mul(M[ix[par]], about(q, a, a)) }
    put('pelvis', qeul(Math.sin(w) * .05 * (1 - run) * go, -this.lean * .5 + Math.sin(w) * .05 * (1 - run) * go, pitch - flex * .5), at('pelvis'), add(at('pelvis'), [sit * .035, drop, 0]))
    hang('spine1', 'pelvis', qeul(0, this.lean * .35, flex * .45 - sit * .05)); hang('spine2', 'spine1', qeul(0, this.lean * .35, flex * .45 - sit * .02 + breathe * .004)); hang('chest', 'spine2', qeul(-Math.sin(w) * .04 * (1 - run) * go, this.lean * .3 - Math.sin(w) * .06 * (1 - run) * go, flex * .3 - sit * .06))
    // eyes on something: neck and head share the turn, and steady the head while the body works
    const [ly, lp] = this.look; this.lookNow[0] += (clamp(ly, -1.35, 1.35) - this.lookNow[0]) * ease(9, dt); this.lookNow[1] += (clamp(lp, -.7, .8) - this.lookNow[1]) * ease(9, dt); const [yy, pp] = this.lookNow, steady = -(pitch + flex * .7)
    hang('neck', 'chest', qeul(0, yy * .42, pp * .35 + steady * .55 - this.crouch * .12 + run * go * -.12)); hang('head', 'neck', qeul(Math.sin(t * .7) * .03 * (1 - go), yy * .55, pp * .65 + steady * .45 + run * go * .10 + Math.sin(t * 17) * .03 * this.chew))
    // legs
    const legs = [['L', 1, 0, .0], ['R', 1, .5, .10], ['L', 0, .25, .52], ['R', 0, .75, .62]], duty = mix(.62, .40, run), L = Math.min(stride * duty, .2), lift = mix(.032, .06, run)
    for (const [k, hind, pw, pr] of legs) {
      const p = (ph + mix(pw, pr, run > .5 ? 1 : 0) + 1) % 1, st = p < duty, u = st ? p / duty : (p - duty) / (1 - duty), dx = (st ? L * (.5 - u) : L * (-.5 + u * u * (3 - 2 * u))) * go, up = (st ? 0 : Math.sin(u * Math.PI) * lift) * go, zz = k === 'L' ? -1 : 1, fall = smooth(.6, -1.6, s.vy)
      if (hind) {
        const H = pt(M[ix.pelvis], at('thigh' + k)), t0 = at('toe' + k), f0 = at('foot' + k); let toe = add(t0, [dx + sit * .105, up, zz * sit * .012]), roll = (st ? smooth(.55, 1, u) * -.55 : Math.sin(u * Math.PI) * -.75) * go + sit * 1.02
        if (air > .01) { const a = add(pt(M[ix.pelvis], t0), [mix(-.10, .075, fall), mix(.012, .055, fall), 0]); toe = mixv(toe, a, air); roll = mix(roll, mix(-.95, .25, fall), air) }
        const ank = add(toe, dr(mat(qaxis(0, 0, 1, roll), [0, 0, 0]), sub(f0, t0))); this.limb(M, H, ank, ['thigh' + k, 'shin' + k, 'foot' + k], [1, .12, 0]); const an = this.end; M[ix['foot' + k]] = about(qfrom(sub(t0, f0), sub(toe, an)), f0, an); const tt = pt(M[ix['foot' + k]], t0); M[ix['toe' + k]] = about(qaxis(0, 0, 1, roll * -.25 * (1 - sit) * (st ? 1 : .4) + air * -.35), t0, tt)
      } else {
        const S = pt(M[ix.chest], at('arm' + k)), h0 = at('hand' + k); let hand = add(h0, [dx + sit * -.012, up, 0]), curl = (st ? smooth(.7, 1, u) * -.5 : -Math.sin(Math.min(1, u * 1.25) * Math.PI) * 1.15) * go
        if (air > .01) { const a = add(pt(M[ix.chest], h0), [mix(.062, .072, fall), mix(.075, .018, fall), 0]); hand = mixv(hand, a, air); curl = mix(curl, mix(-1.2, .25, fall), air) }
        this.limb(M, S, hand, ['arm' + k, 'fore' + k, 'hand' + k], [-1, -.1, 0]); M[ix['hand' + k]] = about(qaxis(0, 0, 1, curl), h0, this.end)
      }
    }
    // ears and tail
    this.earT -= dt; if (this.earT < 0) { this.earT = 1.2 + Math.random() * 4; this.ear[Math.random() < .5 ? 0 : 1] = 1 } for (const [i, k] of ['L', 'R'].entries()) { const s2 = k === 'L' ? 1 : -1; this.ear[i] *= Math.exp(-dt * 7); const back = run * go * .35 + this.puff * .8 + (1 - this.mood) * .5; hang('ear' + k, 'head', qeul(s2 * -.25 * back, s2 * (.5 * Math.sin(this.ear[i] * 9) * this.ear[i] + back * .9), .30 * back)) }
    const sway = Math.sin(t * 1.7) * .16 * (1 - go * .6) + Math.sin(w) * .10 * go, base = mix(mix(1.02, .42, run * go), .25, sit), curve = [0, .13, .16, .10, -.10, -.30, -.36]
    for (let i = 0; i < 7; i++) { const T0 = this.tail[i], k = ease(mix(15, 5.5, i / 6), dt); const tp = -(i === 0 ? base - air * .35 - rise * .6 : curve[i] * mix(1, .35, run * go) * (1 - sit * .7) + Math.sin(t * 1.3 - i * .6) * .035 + (this.puff ? .06 : 0)), ty = -this.lean * .55 + sway * (.35 + i * .13) * (i ? 1 : .4) + sit * .28 * (i > 0); T0[0] += (tp - T0[0]) * k; T0[1] += (ty - T0[1]) * k }
    let par = M[ix.pelvis]; for (let i = 0; i < 7; i++) { const a = J[ix['tail' + i]], [p, y] = this.tail[i]; par = M[ix['tail' + i]] = mul(par, about(qeul(0, y, p), a, a)) }
    // to the world. As he melts, his face rides down with the rest of him and comes to float on the puddle
    const root = about(qaxis(0, 1, 0, s.yaw), [0, 0, 0], this.root = [s.x, s.y, s.z]); for (let i = 0; i < this.nb; i++) W[i] = mul(root, M[i])
    const hj = at('head'), F = this.headAt, m = !F || this.liquid <= 0 ? 0 : this.setting ? 1 - this.risen : smooth(.10, .80, this.liquid), mp = this.setting ? m : smooth(0, .12, this.liquid), nb = pt(W[ix.neck], g3([.138, 0, .243])); let head = W[ix.head], hs = head; const h0 = pt(head, hj), sunk = mp > 0 && F ? [0, 1, 2].map(k => nb[k] + (F.p[k] - h0[k]) * mp) : nb   // the root of his neck goes wherever his head goes
    if (m > 0 || mp > 0 && F) { head = about(qslerp(quat(head), F.q, m), hj, mixv(h0, F.p, mp)); for (const k of ['earL', 'earR']) W[ix[k]] = mul(head, mul(this.inverse(M[ix.head]), M[ix[k]])); W[ix.head] = head; const y = mix(1, F.squash, m), w = mix(1, 1 / Math.sqrt(F.squash), m * .8), c = F.p; hs = mul([w, 0, 0, c[0] * (1 - w), 0, y, 0, F.level * (1 - y), 0, 0, w, c[2] * (1 - w)], head); if (F.press) { const [a, b, d] = F.press.map(k => mix(1, k, m)); hs = mul(hs, [a, 0, 0, hj[0] * (1 - a), 0, b, 0, hj[1] * (1 - b), 0, 0, d, hj[2] * (1 - d)]) } }
    this.headM = head; this.headS = hs; this.neckA = [...pt(hs, g3([.178, 0, .270])), F?.press ? .036 * mix(1, Math.min(1, ...F.press), m) : .036]; this.neckB = m > 0 ? [...mixv(sunk, F.base, m), mix(.043, F.width, m)] : [...sunk, .043]; this.neckW = mix(.017, .026, m)
    for (let i = 0; i < this.nb; i++) for (let r = 0; r < 3; r++) this.uB.value[i * 3 + r].set(W[i][r * 4], W[i][r * 4 + 1], W[i][r * 4 + 2], W[i][r * 4 + 3])
    // blinking
    this.blink -= dt; if (this.blink < 0) { this.blinkT = .26; this.blink = 1.8 + Math.random() * 4.5 } this.blinkT = Math.max(0, (this.blinkT || 0) - dt); const bl = this.blinkT ? Math.sin(clamp(this.blinkT / .26) * Math.PI) ** .6 : 0; this.lidNow = Math.max(bl, this.lid)
    this.headPos = pt(hs, hj); this.mouth = pt(hs, add(this.nose, [-.006, -.0125, 0])); this.bite = pt(hs, add(this.nose, [-.010, -.020, 0]))
  }
  inverse(M) { const [a, b, c, x, d, e, f, y, g, h, i, z] = M, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C), o = [A * k, (c * h - b * i) * k, (b * f - c * e) * k, 0, B * k, (a * i - c * g) * k, (c * d - a * f) * k, 0, C * k, (b * g - a * h) * k, (a * e - b * d) * k, 0]; for (let r = 0; r < 12; r += 4) o[r + 3] = -(o[r] * x + o[r + 1] * y + o[r + 2] * z); return o }
  at(M, p) { return pt(M, p) }
  limb(M, S, W, [a, b, c], pole) {
    const { J, ix } = this, A = J[ix[a]], B = J[ix[b]], C = J[ix[c]], la = len(sub(B, A)), lb = len(sub(C, B)); let v = sub(W, S), d = len(v); const dir = mulk(v, 1 / (d || 1)); d = clamp(d, Math.abs(la - lb) * 1.02 + 1e-4, (la + lb) * .9995)
    const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x)), pr = norm(sub(pole, mulk(dir, dot(pole, dir)))), E = add(add(S, dir, x), pr, h), end = this.end = add(S, dir, d); M[ix[a]] = about(qfrom(sub(B, A), sub(E, S)), A, S); M[ix[b]] = about(qfrom(sub(C, B), sub(end, E)), B, E)
  }
  // his face on the puddle: where, facing which way, the level of the liquid round it, where its neck of liquid stands, and how flat it is pressed
  // press: [depth, height, width] of his face against glass, 1 for as he is
  floatHead(p, yaw, pitch, roll, level, base, squash = 1, width = .072, press = null, out = false) { this.headAt = { p, q: qeul(roll, yaw, pitch), level, base, squash, width, press, out } }

  // ---------------------------------------------------------------- droplets
  shape(out) {   // where each droplet belongs in the solid cat, in the current pose
    const { A, W, drops: n } = this, d = A.dpos, b = A.dbone, w = A.dwgt
    for (let i = 0; i < n; i++) { const x = d[i * 3], y = d[i * 3 + 2], z = -d[i * 3 + 1]; let X = 0, Y = 0, Z = 0; for (let k = 0; k < 4; k++) { const g = w[i * 4 + k] / 255; if (!g) continue; const M = W[b[i * 4 + k]]; X += g * (M[0] * x + M[1] * y + M[2] * z + M[3]); Y += g * (M[4] * x + M[5] * y + M[6] * z + M[7]); Z += g * (M[8] * x + M[9] * y + M[10] * z + M[11]) } out[i * 3] = X; out[i * 3 + 1] = Y; out[i * 3 + 2] = Z } return out
  }
  sync(dt, vel, cam) {   // push everything to the graphics card
    const { goo: g, drops: n, uni } = this, L = this.liquid, wet = this.wet; this.surface.fill(dt)
    uni.uWet.value = wet; uni.uPuff.value = this.puff; uni.uVel.value.lerp(vel, ease(8, dt)); this.furry = wet < .985 && L < .5; this.body.visible = wet < .72 && L < .5; this.whiskers.visible = this.furry
    // balls that stand in for him when shadows are worked out
    const B = G.uBall.value, C = this.clusters; let c = this.centre
    if (L < .5) { c.set(0, 0, 0); this.balls.forEach((b, i) => { const p = pt(this.W[b.i], b.p); B[i].set(p[0], p[1], p[2], b.r * (1 + this.puff * .25)); c.x += p[0] / 24; c.y += p[1] / 24; c.z += p[2] / 24 }) } else {
      const S = C.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i++) { if (g.state[i] || g.crowd[i] < .08) continue; const a = i * 3; let m = 9, q = 0; for (let k = 0; k < 24; k++) { const d = (C[k].x - g.x[a]) ** 2 + 2 * (C[k].y - g.x[a + 1]) ** 2 + (C[k].z - g.x[a + 2]) ** 2; if (d < m) { m = d; q = k } } const s = S[q]; s[0] += g.x[a]; s[1] += g.x[a + 1]; s[2] += g.x[a + 2]; s[3]++ }
      c.set(g.focus.x, g.focus.y, g.focus.z); S.forEach((s, k) => { if (s[3] > 0) { C[k].set(s[0] / s[3], s[1] / s[3], s[2] / s[3]); B[k].set(C[k].x, C[k].y, C[k].z, Math.cbrt(s[3] * 4.6e-6 * .2387) * 1.12) } else { const q = Math.floor(Math.random() * n) * 3; C[k].set(g.x[q], g.x[q + 1], g.x[q + 2]); B[k].w = 0 } })
    }
    const SA = G.uStickA.value, SB = G.uStickB.value, sn = G.uSticks.value = L < .5 ? this.limbs.length : 0, sk = 1 + this.puff * .25; for (let i = 0; i < sn; i++) { const [a, b] = this.limbs[i], p = pt(this.W[a.i], a.p), q = pt(this.W[b.i], b.p); SA[i].set(p[0], p[1], p[2], a.r * sk); SB[i].set(q[0] - p[0], q[1] - p[1], q[2] - p[2], (b.r - a.r) * sk) } if (sn) { const tc = G.uTailC.value.set((SA[0].x + SA[4].x) / 2, (SA[0].y + SA[4].y) / 2, (SA[0].z + SA[4].z) / 2, 0); for (let i = 0; i < 5; i++) for (const e of [0, 1]) tc.w = Math.max(tc.w, Math.hypot(SA[i].x + SB[i].x * e - tc.x, SA[i].y + SB[i].y * e - tc.y, SA[i].z + SB[i].z * e - tc.z) + .03) }
    let R = 0; for (let i = 0; i < sn; i++) R = Math.max(R, Math.hypot(SA[i].x + SB[i].x - c.x, SA[i].y + SB[i].y - c.y, SA[i].z + SB[i].z - c.z) + .015); for (const b of B) if (b.w) R = Math.max(R, Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) + b.w); G.uBallC.value.set(c.x, c.y, c.z, R)
    const px = V3(c.x, c.y + .05, c.z); this.kit.update(this.light, px, dt > .2 ? 1 : ease(9, dt)); const S = this.light.uSH.value, amb = Math.max(.01, .886 * lum(S[0]) + 1.02 * lum(S[1])), up = [], tp = this.light.top || []
    for (const e of tp.slice(0, 2)) up.push([lum(e[2].col) * e[0] * Math.max(.1, (e[2].at.y - px.y) / e[2].at.distanceTo(px)), e[2].at.x, e[2].at.y, e[2].at.z, 1]); const mk = moonAt(px); up.push([mk * 1.02 * .77, G.uMoonD.value.x, G.uMoonD.value.y, G.uMoonD.value.z, 0]); const sum = amb + up.reduce((a, b) => a + b[0], 0), Wt = ['x', 'y', 'z']
    for (let i = 0; i < 3; i++) { const e = up[i]; if (!e) { G.uShW.value[Wt[i]] = 0; continue } G.uShL.value[i].set(e[1], e[2], e[3], e[4]); const w = clamp(e[0] / sum) * .94; G.uShW.value[Wt[i]] += (w - G.uShW.value[Wt[i]]) * ease(8, dt) }
    if (cam) { const f = V3().subVectors(c, cam.position).setY(0).normalize(), s = V3(-f.z, 0, f.x), k = this.keyLight ?? 1; this.light.uLP.value[3].set(c.x - f.x * 1.1 + s.x * .85, c.y + 1.15, c.z - f.z * 1.1 + s.z * .85, 1); this.light.uLC.value[3].set(1, .86, .68).multiplyScalar(1.75 * k); this.light.uLP.value[4].set(c.x + f.x * .95 - s.x * .75, c.y + .85, c.z + f.z * .95 - s.z * .75, 1); this.light.uLC.value[4].set(.70, .84, 1).multiplyScalar(1.45 * k) }
    for (const e of this.eyes) e.update(); const dist = cam ? Math.min(cam.position.distanceTo(c), cam.position.distanceTo(V3(...this.headPos)) + .12) * Math.tan(cam.fov * Math.PI / 360) / .488 : 2; this.setHair(dist)
  }

  // ---------------------------------------------------------------- meshes
  buildBody(C) {
    const A = this.A, n = A.pos.length / 3, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A.pos, 3, true)); g.setAttribute('normal', new T.BufferAttribute(A.nrm, 3, true)); g.setAttribute('col', new T.BufferAttribute(A.col, 3, true)); { const q = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { q[i * 2] = A.ao[i]; q[i * 2 + 1] = A.flen[i] } g.setAttribute('aux', new T.BufferAttribute(q, 2, true)) } g.setAttribute('bone', new T.BufferAttribute(A.bone, 4)); g.setAttribute('wgt', new T.BufferAttribute(A.wgt, 4, true)); g.setIndex(new T.BufferAttribute(A.idx, 1))
    this.body = new T.Mesh(g, raw(SKIN + `
in vec3 position, normal, col; in vec4 bone, wgt; in vec2 aux; out vec3 vP, vN, vC, vR; out vec2 vX;
void main() { mat4 M = skin(bone, wgt); vR = mix(uLo, uHi, position).xzy*vec3(1., 1., -1.); vec3 n = normal.xzy*vec3(1., 1., -1.); vN = normalize((vec4(n, 0.)*M).xyz); vX = aux; vP = (vec4(vR, 1.)*M).xyz-vN*.0012*smoothstep(.01, .09, aux.y); vC = col*col; gl_Position = proj(vP); }`, LIT + `
in vec3 vP, vN, vC, vR; in vec2 vX; uniform vec3 uNose;
void main() {
  if (uMir < 0. && vP.y < .001) discard; vec3 N = normalize(vN), V = normalize(vec3(uEye.x, uEye.y*uMir, uEye.z)-vP); float bare = 1.-smoothstep(.0, .03, vX.y), ao = (.46+.54*smoothstep(-1., .45, N.y))*mix(.40, 1., vX.x), wet = bare*smoothstep(.0135, .0095, distance(vR, uNose)); vec3 g = vR*2600.; N = normalize(N+wet*.30*(vec3(noise(g.xy), noise(g.yz), noise(g.zx))-.5)); vec3 E = ambient(N)*ao+ambient(vec3(0., 1., 0.))*(.5-.5*N.y)*.30*vX.x, sp = vec3(0.);
  for (int i = 0; i < 5; i++) { vec3 L = uLP[i].xyz-vP; float d2 = dot(L, L); L /= sqrt(d2); float nl = dot(N, L); E += uLC[i]/d2*max((nl+.22)/1.22, 0.)*ao; sp += uLC[i]/d2*pow(max(dot(N, normalize(L+V)), 0.), 38.)*.22; } E += uMoonC*moon(vP)*max(dot(N, uMoonD), 0.)+beacon(vP, N);
  float grain = .86+.28*noise(vR.xy*vec2(900., 2600.)+vR.z*1700.); vec3 c = vC*E/PI*mix(.92*grain, 1.04, bare); wet *= smoothstep(.05, .22, vC.r); if (wet > 0.) c += wet*(sp*.30+room(vP, reflect(-V, N), .45)*(.03+.35*pow(max(1.-max(dot(N, V), 0.), 0.), 4.))); o = done(c, 1.);
}`, { ...this.uni, uNose: { value: V3(...this.nose) } })); this.body.frustumCulled = false; this.group.add(this.body)
  }
  buildFur(C) {
    const A = this.A, N = A.hlen.length; this.nh = N; this.fur = {}
    const strip = new Float32Array([-1, 0, 0, 1, 0, 0, -1, .36, 0, 1, .36, 0, -1, .70, 0, 1, .70, 0, -1, 1, 0, 1, 1, 0]), idx = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6, 6, 5, 7]
    const vert = SKIN + LAMPS_V + LIT + `
in vec3 position, hpos, hnrm, hdir, hcol, hmid, htip; in float hlen, hao; in vec4 hbone, hwgt; uniform vec3 uVel; uniform float uPuff, uPx, uThick, uWet; uniform int uKids; out vec3 vC, vQ; out float vA; flat out float vH;
float h1(uint n) { n = (n<<13U)^n; n = n*(n*n*15731U+789221U)+1376312589U; return float(n&0x7fffffffU)/2147483647.; }
void main() {
  int kid = gl_InstanceID%uKids; uint id = uint(gl_InstanceID/uKids*8+kid)*3U+11U; float luck = h1(id*5U+7919U); vec3 r = vec3(h1(id), h1(id+1U), h1(id+2U)); float t = position.y, wet = uWet <= 0. ? 0. : smoothstep(0., 1., clamp(uWet*1.7-.55*clamp(mix(uLo.z, uHi.z, hpos.z)/.34, 0., 1.)-.15*r.y, 0., 1.)); if (wet > .985) { gl_Position = vec4(2., 2., 2., 1.); return; } float len = hlen*.05*(kid == 0 ? 1. : .70+.36*r.z), tone = .92+.16*r.x; vec3 ck = t < .46 ? mix(hcol, hmid, t/.46) : mix(hmid, htip, min((t-.46)/.46, 1.)), col = ck*ck*tone*(1.-.45*smoothstep(0., .5, wet));
  mat4 M = skin(hbone, hwgt); vec3 P = (vec4(mix(uLo, uHi, hpos).xzy*vec3(1., 1., -1.), 1.)*M).xyz, N = normalize((vec4(hnrm.xzy*vec3(1., 1., -1.), 0.)*M).xyz), D = normalize((vec4(hdir.xzy*vec3(1., 1., -1.), 0.)*M).xyz), X = normalize(cross(N, D)+1e-5), Y = cross(N, X); float a = r.x*6.2832, q = kid == 0 ? 0. : .0004+.0021*sqrt(r.y); q *= clamp(len*70., .22, 1.); vec3 off = (X*cos(a)+Y*sin(a))*q;
  P += off; D = normalize(D+(kid == 0 ? 0. : 1.)*(X*(r.y-.5)*.16+N*(r.z-.5)*.10)); D = normalize(mix(D, normalize(D*.35+N), clamp(uPuff, 0., 1.)*.85)); len *= 1.+uPuff*.9; D = normalize(D-N*dot(D, N)*.75*smoothstep(0., .6, wet)); len *= 1.-smoothstep(.12, 1., wet);   // when he melts, his coat goes dark and slick from the paws up and sinks into the liquid
  { vec3 q = vec3(uEye.x, uEye.y*uMir, uEye.z)-P; if (dot(N, q) < -.46*length(q)) { gl_Position = vec4(2., 2., 2., 1.); return; } }   // on his far side
  float fine = uThick*clamp(hlen*3.4, .30, 1.); if (fine*9. < uPx*distance(P, vec3(uEye.x, uEye.y*uMir, uEye.z))*.62*luck*8.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 sag = vec3(0., -.16, 0.)-uVel*.035; vec3 p = P+D*len*t+sag*len*t*t-off*t*(.35+.5*r.z); vec3 T = normalize(D+sag*2.*t), eye = vec3(uEye.x, uEye.y*uMir, uEye.z), V = eye-p; float dist = length(V); V /= dist; float R = fine*(1.-.30*t*t), px = uPx*dist*.62; vQ = vec3(position.x*.5+.5, t, clamp(1.8-hlen*3., 1., 1.7)); vH = luck*61.; vA = min(1., R/px)*9.-luck*8.; R = max(R, px); vec3 S = normalize(cross(T, V)); p += S*R*position.x; if (uMir < 0.) p.y = max(p.y, .0015); gl_Position = proj(p);
  // light: diffuse from the coat's shape, two highlights along the strand, and a glow when lit from behind
  float deep = mix(.60, 1.08, smoothstep(0., .72, t)), ao = (.46+.54*smoothstep(-1., .45, N.y))*mix(.46, 1., hao), nv = abs(dot(N, V)), rim = pow(max(1.-nv, 0.), 2.6); vec3 E = ambient(normalize(N+T*.25))*ao+ambient(vec3(0., 1., 0.))*(.5-.5*N.y)*.30, sp = vec3(0.), bk = vec3(0.);
  for (int i = 0; i < 6; i++) { vec3 L, I; if (i < 5) { L = uLP[i].xyz-p; float d2 = dot(L, L); L /= sqrt(d2); I = uLC[i]/d2; } else { L = uMoonD; I = uMoonC*moon(P); } if (I.r+I.b < 1e-4) continue; float nl = dot(N, L), tl = dot(T, L), st = sqrt(max(1.-tl*tl, 0.)); E += I*clamp((nl+.28)/1.28, 0., 1.)*(.45+.55*st)*ao; vec3 H = normalize(L+V); float a1 = dot(T, H)+.06+.05*(r.y-.5), a2 = dot(T, H)-.10+.06*(r.x-.5), vis = smoothstep(-.12, .35, nl); sp += I*vis*(pow(max(1.-a1*a1, 0.), 110.)*.050+col*pow(max(1.-a2*a2, 0.), 24.)*.26); bk += I*pow(max(dot(-V, L), 0.)*.5+.5, 5.)*rim*smoothstep(-.9, .2, nl+.6); }
  E += beacon(P, N)*ao; vC = (col*E/PI*1.12+sp*deep*(1.+wet*4.)+col*bk*.42*t+col*rim*ambient(-V)*.10)*deep;
}`
    const frag = `in vec3 vC, vQ; in float vA; flat in float vH; uniform float uStr;   // each strip is a small lock: several fine hairs side by side, ending at different lengths
void main() {
  float n = uStr, u = vQ.x*n, k = floor(u), f = abs(u-k-.5), h = fract(sin(vH*12.9898+k*78.233)*43758.5453), h2 = fract(h*57.31), w = fwidth(u), t = vQ.y, e = .5*(1.-.80*t*t), far = smoothstep(.55, 1.25, w);
  float a = mix(smoothstep(e+w*.6, e-w*.6, f)*smoothstep(1.02, .94, t/(.70+.32*h2)), 1.6*e*(1.-.55*t*t), far); vec3 c = vC*mix((.80+.40*h)*(1.06-.9*f*f), 1., far*.7); o = done(c, clamp(vA, 0., 1.)*clamp(a, 0., 1.));
}`
    for (const [name, kids, count, thick, str] of [['far', 1, N, .00190, 2], ['mid', 2, N, .00112, 3], ['near', 3, N, .00068, 5], ['hero', 5, N, .00046, 5]]) {
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(strip, 3)); g.setIndex(idx); const at = (n, a, k, nr) => g.setAttribute(n, new T.InstancedBufferAttribute(a, k, nr, kids)); at('hpos', A.hpos, 3, true); at('hnrm', A.hnrm, 3, true); at('hdir', A.hdir, 3, true); at('hcol', A.hcol, 3, true); at('hmid', A.hmid, 3, true); at('htip', A.htip, 3, true); at('hao', A.hao, 1, true); at('hlen', A.hlen, 1, true); at('hbone', A.hbone, 4); at('hwgt', A.hwgt, 4, true); g.instanceCount = count * kids
      const m = new T.Mesh(g, raw(vert, frag, { ...this.uni, uKids: { value: kids }, uThick: { value: thick }, uStr: { value: str } }, { side: T.DoubleSide, alphaToCoverage: true })); m.frustumCulled = false; m.visible = false; this.fur[name] = m; m.full = count; m.thick = thick; this.group.add(m)
    }
    this.quality = 1; this.lod = 'mid'; this.frame.mirrored.push(on => { if (on) { this.fur[this.lod].visible = false; const f = this.fur.far; f.visible = this.furry && this.furOn !== false; f.geometry.instanceCount = Math.floor(f.full * .34); f.material.uniforms.uThick.value = .0030 } else { this.fur.far.visible = false; this.fur.far.material.uniforms.uThick.value = this.fur.far.thick / (this.share || 1); const f = this.fur[this.lod]; if (this.count) f.geometry.instanceCount = this.count; f.visible = this.furry && this.furOn !== false } })
  }
  setHair(dist) { const q = this.quality, want = dist < .72 && q > .8 ? 'hero' : dist < 1.5 && q > .55 ? 'near' : dist < 3.2 && q > .3 ? 'mid' : 'far'; if (want !== this.lod) this.fur[this.lod].visible = false; this.lod = want; const f = this.fur[want], k = this.share = want === 'far' ? clamp(q * 1.4, .35, 1) : clamp(q, .5, 1); f.material.uniforms.uThick.value = f.thick / k; this.count = f.geometry.instanceCount = Math.floor(f.full * k) * f.material.uniforms.uKids.value }
  buildEyes() {
    const hc = this.headC; this.eyes = this.eyeDef.map((e, side) => {
      const g = new T.SphereGeometry(1, 40, 28), u = { uM: { value: Array.from({ length: 3 }, () => new T.Vector4()) }, uLid: { value: 0 }, uPupil: { value: .5 }, uShine: { value: 0 }, uGaze: { value: new T.Vector2() }, uHm: { value: null }, uEr: { value: new T.Matrix3().set(...e.R[0], ...e.R[1], ...e.R[2]) }, uEc: { value: V3(e.b[0] - hc[0], e.b[1] - hc[1], e.b[2] - hc[2]).divideScalar(e.r) } }
      const m = new T.Mesh(g, raw(`in vec3 position; uniform vec4 uM[3]; out vec3 vP, vL; void main() { vL = position; vec4 p = vec4(position, 1.); vP = vec3(dot(uM[0], p), dot(uM[1], p), dot(uM[2], p)); gl_Position = proj(vP); }`, LIT + `
in vec3 vP, vL; uniform vec4 uM[3]; uniform float uLid, uPupil, uShine, uWet; uniform vec2 uGaze; uniform sampler2D uHm; uniform mat3 uEr; uniform vec3 uEc;
float thru(vec3 P, vec3 L) { return .10; }
` + SHADE.slice(13) + `void main() {
  if (uMir < 0. && vP.y < .001) discard; vec3 l = normalize(vL); mat3 R = mat3(uM[0].xyz, uM[1].xyz, uM[2].xyz); R /= length(R[0]); vec3 N = normalize(l*R), V = normalize(vec3(uEye.x, uEye.y*uMir, uEye.z)-vP), vl = R*V;   // l: x out of the eye, y left, z up
  float top = mix(1.02, -.30, uLid)-.30*l.y*l.y, bot = mix(-1.1, -.34, uLid)+.22*l.y*l.y; vec3 E = ambient(N)*.8, sp = vec3(0.); for (int i = 0; i < 5; i++) { vec3 L = uLP[i].xyz-vP; float d2 = dot(L, L); L /= sqrt(d2); E += uLC[i]/d2*max(dot(N, L), 0.); sp += uLC[i]/d2*(smoothstep(.9965, .9990, dot(reflect(-V, N), L))*34.+pow(max(dot(reflect(-V, N), L), 0.), 60.)*.5); } E += uMoonC*moon(vP)*max(dot(N, uMoonD), 0.)+beacon(vP, N); vec3 c;
  if (l.z > top || l.z < bot) { float e = min(abs(l.z-top), abs(l.z-bot)); c = mix(vec3(.11, .036, .026), vec3(.66, .33, .14), smoothstep(.03, .14, e))*E/PI*(.75+.5*noise(l.yz*vec2(60., 18.)));
    float wet = smoothstep(.30, .80, uWet); if (wet > 0.) { vec3 r = normalize(uEc+uEr*(l*vec3(1., 1.2, 1.)+vec3(0., 0., l.z > top ? 1.25 : -1.1))), a = textureLod(uHm, vec2(atan(r.y, r.x)/(2.*PI)+.5, asin(clamp(r.z, -1., 1.))/PI+.5), 0.).rgb; a = mix(pow(a*a, vec3(1., 1.10, 1.22))*1.04, vec3(.70, .275, .062), .72); c = mix(c, shade(vP, N, V, a*mix(.42, 1., smoothstep(.0, .10, e)), .52+.48*smoothstep(-.9, .5, N.y), 1.), wet); } o = done(c, 1.); return; }
  vec3 rf = refract(-vl, l, .72); float k = (l.x-.76)/max(-rf.x, .15); vec2 q = l.yz+rf.yz*max(k, 0.)+uGaze; float r = length(q)/.98, f2; vec2 qd = q/max(length(q), 1e-3); float fib = noise(qd*13.+r*1.1)*.55+noise(qd*31.+r*2.6)*.45; f2 = noise(qd*6.+r*3.); float e = length(q/vec2(mix(.07, .50, uPupil), mix(.40, .52, uPupil)));
  vec3 iris = mix(vec3(.80, .47, .050), vec3(.40, .46, .085), smoothstep(.38, .80, r))*(.35+.95*fib)*(.75+.5*f2); iris = mix(iris, vec3(.86, .60, .10), exp(-25.*(e-1.12)*(e-1.12))*.6); iris *= mix(.25, 1., smoothstep(.93, .70, r)); iris *= smoothstep(.93, 1.06, e); iris = mix(iris, vec3(.34, .22, .18), smoothstep(1.03, 1.10, r)); float lid = smoothstep(0., .34, top-l.z)*.75+.25;
  c = iris*(E*1.15+.03)*lid/PI*1.35; c += uShine*vec3(.50, 1., .34)*smoothstep(1.05, .75, e)*pow(max(dot(N, V), 0.), 1.5)*2.6; float F = .035+.7*pow(max(1.-max(dot(N, V), 0.), 0.), 5.); c += (room(vP, reflect(-V, N), .02)*1.4+sp)*F*lid; { vec3 up = normalize(vec3(0., 1., 0.)-V*V.y), rt = cross(up, V); vec3 h1 = vec3(1., 0., 0.)+vl*.55, ue = R*up, re = R*rt; float g1 = dot(l, normalize(h1+ue*.30-re*.24)), g2 = dot(l, normalize(h1-ue*.24+re*.28)); c += (smoothstep(.984, .990, g1)*1.7+smoothstep(.994, .998, g2)*.45)*vec3(1., .97, .92)*(.05+.55*lum(ambient(up))+.10*lum(uLC[3])); } c += vec3(.35, .40, .5)*smoothstep(.05, .0, length(l.yz-vec2(-.30, .42))-.10)*.05*lid*(.4+lum(E)); o = done(c, 1.);
}`, { ...this.uni, ...u })); m.frustumCulled = false; this.group.add(m)
      const B = [[1, 0, 0], [0, 0, 1], [0, -1, 0]], R = B.map(r => [0, 1, 2].map(c => (r[0] * e.R[0][c] + r[1] * e.R[1][c] + r[2] * e.R[2][c]) * e.r * 1.055)), out = B.map(r => r[0] * e.R[0][0] + r[1] * e.R[1][0] + r[2] * e.R[2][0])   // eye axes to game axes, scaled. As he turns to liquid his skin swells a little, and his eyes with it
      return { mesh: m, u, update: () => { const w = smooth(.2, .8, this.wet), q = 1 + .10 * w, z = .0016 * w, L = [R[0][0] * q, R[0][1] * q, R[0][2] * q, e.c[0] + out[0] * z, R[1][0] * q, R[1][1] * q, R[1][2] * q, e.c[1] + out[1] * z, R[2][0] * q, R[2][1] * q, R[2][2] * q, e.c[2] + out[2] * z]; let M = mul(this.headS, L); if (this.warp) M = mul(this.warp, M); for (let i = 0; i < 3; i++) u.uM.value[i].set(M[i * 4], M[i * 4 + 1], M[i * 4 + 2], M[i * 4 + 3]); u.uLid.value = this.lidNow; u.uPupil.value += (this.pupil - u.uPupil.value) * .12; u.uShine.value = this.shine || 0; let gy = side ? .035 : -.035, gz = 0; if (this.gazeAt) { const k = u.uM.value, d = [this.gazeAt.x - M[3], this.gazeAt.y - M[7], this.gazeAt.z - M[11]], f = [0, 1, 2].map(c => k[0].getComponent(c) * d[0] + k[1].getComponent(c) * d[1] + k[2].getComponent(c) * d[2]), l = Math.hypot(...f) || 1; if (f[0] / l > .15) { const s = Math.min(1, .55 / Math.hypot(f[1] / l, f[2] / l)) * .34; gy += f[1] / l * s * .8; gz = f[2] / l * s } } u.uGaze.value.x += (-gy - u.uGaze.value.x) * .3; u.uGaze.value.y += (-gz - u.uGaze.value.y) * .3 } }
    })
  }
  buildWhiskers() {
    const A = this.A, n = A.wlen.length, S = 8, p = [], d = [], q = [], ix = []; for (let i = 0; i < n; i++) for (let k = 0; k < S; k++) for (const s of [-1, 1]) { p.push(...g3(A.wpos.subarray(i * 3, i * 3 + 3))); d.push(...g3(A.wdir.subarray(i * 3, i * 3 + 3)).map?.(v => v)); q.push(k / (S - 1), s, A.wlen[i]); if (k < S - 1 && s < 0) { const b = (i * S + k) * 2; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3) } }
    const g = new T.BufferGeometry(), f = (a, k) => new T.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', f(p, 3)); g.setAttribute('dir', f(d, 3)); g.setAttribute('q', f(q, 3)); g.setIndex(ix)
    const m = this.whiskers = new T.Mesh(g, raw(SKIN + LAMPS_V + LIT + `in vec3 position, dir, q; uniform float uPx, uWet; uniform vec3 uVel; out float vA; out vec3 vC;
void main() { vec4 a = uB[${this.ix.head * 3}], b = uB[${this.ix.head * 3 + 1}], c = uB[${this.ix.head * 3 + 2}]; vec4 p4 = vec4(position, 1.), d4 = vec4(dir, 0.); vec3 P = vec3(dot(a, p4), dot(b, p4), dot(c, p4)), D = vec3(dot(a, d4), dot(b, d4), dot(c, d4)); float t = q.x; vec3 sag = vec3(0., -.30, 0.)-uVel*.05; float l = q.z*(1.-smoothstep(.1, .85, uWet)); vec3 p = P+D*l*t+sag*l*t*t, T = normalize(D+sag*2.*t), V = vec3(uEye.x, uEye.y*uMir, uEye.z)-p; float dist = length(V), R = .00021*(1.-.85*t), px = uPx*dist*.45; vA = min(1., R/px); p += normalize(cross(T, V))*max(R, px)*q.y; vec3 E = ambient(vec3(0., 1., 0.))*.6; for (int i = 0; i < 5; i++) { vec3 L = uLP[i].xyz-p; E += uLC[i]/dot(L, L)*.6; } vC = vec3(.9)*E/PI+vec3(.012); gl_Position = proj(p); }`, `in float vA; in vec3 vC; void main() { o = done(vC, vA); }`, this.uni, { side: T.DoubleSide, alphaToCoverage: true })); m.frustumCulled = false; this.group.add(m)
  }

}
const lum = c => c.x * .2126 + c.y * .7152 + c.z * .0722
export const moonAt = p => { const M = G.uMoonD.value, t = (4.8 - p.y) / M.y, x = p.x + M.x * t, z = p.z + M.z * t, f = (a, b, v) => smooth(a - .1, a + .1, v) * smooth(b + .1, b - .1, v); return f(-1.15, 1.15, z) * Math.max(f(-6.9, -2.7, x), f(3.1, 7.3, x)) }
const LAMPS_V = `const float PI = 3.14159265; uniform float uAlarm; uniform vec3 uMoonD, uMoonC;\n` + LAMPS
export { qeul, about, mul, pt, dr, mat, quat, qaxis, g3 }
