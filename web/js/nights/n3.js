// Night 3: posted in a crate, thrown about by cucumbers, poured through a giant hourglass, off with the Clockwork Mouse and down the solid gold toilet.
import { T, V3, G, drawn } from '../gfx.js'
import { clamp, mix, smooth, ease } from '../cat.js'
import { Solid, lit, glass, SHARDS, parts, BRASS, GOLD } from '../props.js'
import { Vessel, turned } from '../vessel.js'
import { pressed, wrap, use, later, cucumber, GREENS } from './parts.js'
const PI = Math.PI, BLACK = [.012, .012, .014], ENAMEL = [.012, .055, .046], RUBY = [.55, .01, .02], MOON = [-.66, 1, .05], LATE = [.62, 1, -.10]

// ---------------------------------------------------------------- where everything is (game axes)
const CRATE = { x: -8.12, z: -1.0, x1: -7.69, gaps: [.128, .274, .420] }, GLASS = { x: -4.6, z: 0, base: .66, mid: 1.085, top: 1.60, tone: [.62, .92, .95] }, CAB = { x0: 3.25, x1: 5.85, z: -3.40, h: .062 }, THRONE = { x: 8.02, y: .20, z: 0, rim: .587, k: 1.24, lid: 1.72 }
const BULB = [[.060, .700], [.105, .712], [.142, .745], [.163, .790], [.172, .845], [.168, .905], [.150, .960], [.118, 1.005], [.078, 1.040], [.046, 1.062], [.033, 1.076], [.031, 1.085], [.033, 1.094], [.046, 1.108], [.078, 1.130], [.118, 1.165], [.150, 1.210], [.168, 1.265], [.172, 1.325], [.163, 1.380], [.148, 1.430], [.138, 1.475], [.1345, 1.520], [.1345, 1.590]]
const BOWL = [[.034, .157], [.053, .178], [.088, .215], [.119, .265], [.139, .315], [.146, .355], [.149, .385]]
const across = (P, y) => { if (y <= P[0][1]) return P[0][0]; for (let i = 1; i < P.length; i++) if (y <= P[i][1]) return mix(P[i - 1][0], P[i][0], (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1])); return P[P.length - 1][0] }   // how wide it is at this height
const CUKES = [{ x: -6.26, z: -.66, a: .3 }, { x: -5.62, z: -.18, a: 1.35, pad: true }, { x: -3.60, z: -.30, a: .5, pad: true }, { x: -2.45, z: -1.0, a: 2.2 }, { x: -5.60, z: 2.35, a: 2.7 }, { x: 2.2, z: -1.15, a: .9 }, { x: 6.30, z: .35, a: -.5 }]
const OH = [['Cucumber!', 'Cats hate them.'], ['Cucumber!', ''], ['Again?', ''], ['Every time', ''], ['It is a vegetable', ''], ['Still a vegetable', '']]

// ---------------------------------------------------------------- cucumbers
function makeCukes(P) {
  const list = P.cukes = [], W = P.world, one = new Solid().add(cucumber(), GREENS, .32, 0).geo(); for (const c of CUKES) { const m = lit(P.kit), q = P.mesh(one, m, [c.x, .0245, c.z]); q.rotation.y = c.a; P.relight(m, V3(c.x, .15, c.z)); list.push({ ...c, y: 0, mesh: q, cool: 0, wob: 0, on: true }) }
  // one is strapped to the vacuum. It was somebody's idea
  { const S = new Solid().add(cucumber(), GREENS, .32, 0, { at: [0, .1285, 0], turn: [0, PI / 2, 0] }); for (const z of [-.045, .045]) S.add(new T.TorusGeometry(.0262, .0032, 8, 30), [.55, .56, .55], .55, 0, { at: [.0022, .1285, z], scale: [1, 1, 2.2] }).box(.075, .004, .014, [.55, .56, .55], .5, 0, { at: [0, .1055, z] }); P.mesh(S.geo(), P.vacMat, [0, 0, 0], P.vacBody); list.push({ x: 0, y: .1, z: 0, vac: true, cool: 0, wob: 0, on: true }) }
  // and the cuckoo clocks fire more
  const N = 12, S = new Solid(), u = parts(); for (let k = 0; k < N; k++) S.add(cucumber(), GREENS, .32, 0, { part: k }); const m = lit(P.kit, u, SHARDS), q = P.mesh(S.geo(), m); P.relight(m, V3(5.4, .3, .4)); P.volley = { q, u, k: 0, N }; for (let k = 0; k < N; k++) list.push({ x: 0, y: -5, z: 0, part: k, v: V3(), q: new T.Quaternion(), w: V3(), cool: 0, wob: 0, on: false, shot: true })
  P.casters.push({ balls: [[0, .024, 0, .055]], at: () => { let b = 1.9, r = null; const e = P.eyeAt; if (e) for (const c of list) if (c.on && !c.vac) { const d = Math.hypot(c.x - e.x, c.z - e.z); if (d < b) { b = d; r = c } } return r ? [r.x, r.y, r.z] : null } })
  const spin = new T.Quaternion(), ax = V3(); P.moving.push(dt => {
    let any = false; for (const c of list) {
      c.cool = Math.max(0, c.cool - dt); c.wob *= Math.exp(-dt * 5); if (c.vac) { c.x = P.vac.x; c.z = P.vac.z; continue } if (!c.shot) { c.mesh.position.y = .0245 + Math.abs(Math.sin(P.t * 31)) * c.wob * .02; c.mesh.rotation.y = c.a + Math.sin(P.t * 27) * c.wob * .5; c.mesh.rotation.x = Math.sin(P.t * 23) * c.wob; continue }
      if (c.on) { any = true; if (!c.rest) { c.v.y -= 9.8 * dt; c.x += c.v.x * dt; c.y += c.v.y * dt; c.z += c.v.z * dt; const l = c.w.length(); if (l > .01) c.q.premultiply(spin.setFromAxisAngle(ax.copy(c.w).divideScalar(l), l * dt)); const p = { x: c.x, y: c.y, z: c.z }, b = W.push(p, .05, .05, .01); if (b) { c.x = p.x; c.z = p.z; c.v.x *= -.4; c.v.z *= -.4 } const f = W.ground(c.x, c.z, .02, c.y + .08).y; if (c.y < f && c.v.y < 0) { c.y = f; if (c.v.y < -.7) { P.onBonk?.(c, -c.v.y); c.v.y *= -.42; c.w.multiplyScalar(.5); c.w.y += (Math.random() - .5) * 9 } else c.v.y = 0; c.v.x *= .6; c.v.z *= .6; ax.set(1, 0, 0).applyQuaternion(c.q); spin.setFromUnitVectors(ax, V3(ax.x, 0, ax.z).normalize()); c.q.premultiply(spin); if (c.v.length() < .05) { c.rest = true; c.a = Math.atan2(-ax.z, ax.x) } } } else c.q.setFromEuler(EU.set(Math.sin(P.t * 23) * c.wob, c.a + Math.sin(P.t * 27) * c.wob * .5, 0, 'YXZ')) }
      u.uQ.value[c.part].set(c.q.x, c.q.y, c.q.z, c.q.w); u.uT.value[c.part].set(c.x, c.y + .0245 + (c.rest ? Math.abs(Math.sin(P.t * 31)) * c.wob * .02 : 0), c.z, 0)
    } q.visible = any
  })
}
const EU = new T.Euler()
function fire(P, from, to) { const c = P.cukes.filter(q => q.shot)[P.volley.k++ % P.volley.N], t = .85 + Math.random() * .2; c.on = true; c.rest = false; c.cool = .3; c.wob = 0; c.x = from[0]; c.y = from[1]; c.z = from[2]; c.v.set((to[0] - from[0]) / t, (0 - from[1] + 4.9 * t * t) / t, (to[1] - from[2]) / t); c.q.setFromEuler(EU.set(0, PI / 2, 0)); c.w.set((Math.random() - .5) * 16, (Math.random() - .5) * 8, (Math.random() - .5) * 16) }

// ---------------------------------------------------------------- the hourglass
function makeGlass(P) {
  const o = [...BULB.map(([r, y]) => [r + .0045, y])], m = P.bulbMat = glass(P.kit, GLASS.tone, 1.35); P.bulb = P.mesh(new Solid().lathe([[0, .6955], ...o], [1, 1, 1], .05, 0, { seg: 88, fine: 150 }).geo(), m, [GLASS.x, 0, GLASS.z]); P.bulb.renderOrder = 5; P.relight(m, V3(GLASS.x, 1.1, GLASS.z))
  P.glassV = new Vessel({ at: [GLASS.x, 0, GLASS.z], lo: [-.19, .68, -.19], hi: [.19, 1.66, .19], wall: .0045, top: GLASS.top, d: turned([[.02, .698], ...BULB, [.1345, 1.9]]), light: .5 })
  const W = P.world, x = GLASS.x, z = GLASS.z; P.glassBox = W.box(x - .31, x + .31, .6, GLASS.top, z - .31, z + .31, 'glass', 'solid'); P.board = W.box(x - .30, x + .30, 1.518, GLASS.top, z - .30, z + .30, 'glass', 'solid'); P.poles = [0, 1, 2, 3].map(i => ({ x: x + .27 * Math.cos(PI / 4 + i * PI / 2), z: z + .27 * Math.sin(PI / 4 + i * PI / 2), r: .026, thin: .024, y0: .66, y1: 1.5, tag: 'pole' }))
}
function breakGlass(P) { P.bulb.visible = false; P.glassBox.on = false; P.board.on = true; for (const q of P.poles) if (!P.world.posts.includes(q)) P.world.posts.push(q); P.shatter([[.02, .698], ...BULB.map(([r, y]) => [r + .002, y])], V3(GLASS.x, 0, GLASS.z), new T.Quaternion(), V3(), { floor: 1.0, thick: .0045, fling: 13, order: 5, mat: (uQ, uT) => glass(P.kit, GLASS.tone, 1.7, { uQ, uT }, SHARDS) }) }

// ---------------------------------------------------------------- every clock in the building
const pointer = (S, l, w, col, metal, part) => { const s = new T.Shape(); s.moveTo(-w * .5, -.17 * l); s.lineTo(w * .5, -.17 * l); s.lineTo(w * .62, .30 * l); s.lineTo(w * .28, .82 * l); s.lineTo(0, l); s.lineTo(-w * .28, .82 * l); s.lineTo(-w * .62, .30 * l); s.closePath(); S.add(new T.ExtrudeGeometry(s, { depth: .0022, bevelEnabled: false }), col, .3, metal, { part }).cyl(w * .95, w * .95, .0045, col, .3, metal, { part, at: [0, 0, .0022], turn: [PI / 2, 0, 0], seg: 20 }) }
const gear = (S, r, n, part, col = BRASS) => { const s = new T.Shape(), t = 2 * PI / n; for (let i = 0; i < n; i++) for (const [f, q] of [[-.30, .93], [-.16, 1.07], [.16, 1.07], [.30, .93]]) { const a = (i + f) * t, x = r * q * Math.cos(a), y = r * q * Math.sin(a); i || f > -.3 ? s.lineTo(x, y) : s.moveTo(x, y) } s.closePath(); const k = r > .2 ? 6 : 5; for (let i = 0; i < k; i++) { const h = new T.Path(), a = (i + .5) / k * 2 * PI; h.absarc(r * .56 * Math.cos(a), r * .56 * Math.sin(a), r * .56 * Math.sin(PI / k) * .74, 0, 2 * PI, true); s.holes.push(h) } S.add(new T.ExtrudeGeometry(s, { depth: .014, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1, curveSegments: 14 }), col, .26, 1, { part }).cyl(r * .16, r * .18, .034, [.30, .31, .32], .25, 1, { part, at: [0, 0, .010], turn: [PI / 2, 0, 0], seg: 24 }) }
const COGS = [[-.93, .47, .300], [-.415, .36, .2266], [.012, .30, .2045], [.462, .425, .2626], [-.875, 2.38, .235], [.875, 2.38, .235]]
function makeClocks(P) {
  const L = P.L, C = []; const add = (room, c, f, r, dial, off) => C.push({ room, c, f, r, pale: dial !== 'gold' && dial !== 'moon', off, n: [Math.sin(f), Math.cos(f)] })
  L.wall.forEach((q, i) => add(0, [q.x, q.z, 3.957], PI, q.r, q.dial, i * 1.37 + .4)); L.cities.forEach((q, i) => add(1, [q.x, q.z, -3.963], 0, q.r, q.dial, [2.8, 9.8, 5.1][i])); L.cuckoos.forEach((q, i) => add(1, [q.x, q.z - .012, 3.840], PI, .081, 'cuckoo', 11.6 + i * .06)); for (const q of L.tall) q.face ? add(0, [q.x, q.h - .49, -q.y + .174], 0, .172, q.dial, q.x * .7 + 20) : add(1, [q.x - .174, q.h - .49, -q.y], -PI / 2, .172, q.dial, q.y + 14); add(1, [3.69, 1.085, -3.580], 0, .085, 'roman', 4.4); add(1, [5.47, 1.065, -3.612], 0, .062, 'gold', 7.7)
  add(0, [-.066, 1.42, 0], -PI / 2, .60, 'gate', 0); add(1, [.066, 1.42, 0], PI / 2, .60, 'gate', 0); C.at(-1).gate = C.at(-2).gate = true
  const S = [new Solid(), new Solid()], U = [parts(), parts()], N = [0, 0]; for (const c of C) { const s = S[c.room], r = c.r, col = c.pale ? BLACK : [.85, .62, .28], m = c.pale ? 0 : 1; c.k = N[c.room]; N[c.room] += 2; pointer(s, r * .52, r * .075, col, m, c.k); pointer(s, r * .80, r * .052, col, m, c.k + 1) }
  // pendulums, cogs on the gate, and what lives in the cuckoo clocks
  const PEN = []; for (const q of L.tall) { const room = q.face ? 0 : 1, k = N[room]++, h = q.h - .84; S[room].cyl(.0035, .0035, .78, BRASS, .3, 1, { part: k, at: [0, -.39, 0], seg: 8 }).lathe([[0, -.010], [.040, -.009], [.058, -.003], [.058, .003], [.040, .009], [0, .010]], BRASS, .18, 1, { part: k, at: [0, -.79, 0], turn: [0, PI / 2, PI / 2], seg: 40 }); PEN.push({ room, k, f: q.face ? 0 : -PI / 2, at: q.face ? [q.x, h, -q.y + .045] : [q.x - .045, h, -q.y], w: 3.6, a: .075, p: q.x }) }
  for (const q of L.cuckoos) { const k = N[1]++; S[1].cyl(.0016, .0016, .19, BRASS, .3, 1, { part: k, at: [0, -.095, 0], seg: 6 }).ball(.024, [.10, .045, .02], .5, 0, { part: k, at: [0, -.20, 0], scale: [.8, 1.25, .28], seg: 14 }); PEN.push({ room: 1, k, f: PI, at: [q.x, q.z - .13, 3.895], w: 7.2, a: .22, p: q.x }) }
  const cogs = [0, 1].map(room => COGS.map(([z, y, r]) => { const k = N[room]++; gear(S[room], r, Math.round(r * 92), k, room ^ (r < .23) ? BRASS : [.52, .50, .46]); return { room, k, z, y, r } })); cogs.flat().forEach(q => { const i = COGS.findIndex(c => c[2] === q.r && c[0] === q.z); q.s = i > 3 ? (i === 4 ? 1 : -1) * .6 : (i % 2 ? -1 : 1) })
  const BIRD = P.birds = L.cuckoos.map(q => { const s = S[1], k = N[1]++, o = { part: k }; s.ball(.021, [.80, .52, .05], .45, 0, { ...o, scale: [1.3, 1, .9], seg: 16 }).ball(.0155, [.80, .52, .05], .45, 0, { ...o, at: [.020, .021, 0], seg: 16 }).cyl(0, .0068, .022, [.85, .20, .02], .35, 0, { ...o, at: [.042, .019, 0], turn: [0, 0, -PI / 2], seg: 10 }).box(.034, .006, .020, [.60, .10, .03], .5, 0, { ...o, at: [-.034, .008, 0], turn: [0, 0, -.35] }).cyl(.0035, .0035, .17, [.30, .31, .32], .4, .7, { ...o, at: [-.075, -.018, 0], turn: [0, 0, PI / 2], seg: 8 }); for (const z of [-1, 1]) s.ball(.0042, [1, 1, 1], .2, 0, { ...o, at: [.030, .026, z * .0095], seg: 10 }).ball(.0024, BLACK, .1, 0, { ...o, at: [.0335, .0265, z * .0105], seg: 8 }).ball(.014, [.68, .36, .03], .5, 0, { ...o, at: [-.004, .002, z * .016], scale: [1.2, .7, .35], seg: 12 }); return { k, x: q.x, y: q.z + .135, out: 0, t: -1 } })
  const M = U.map((u, i) => { const m = lit(P.kit, u, SHARDS); P.mesh(S[i].geo(), m); P.relight(m, i ? V3(4.6, 1.8, 1.6) : V3(-3.6, 1.7, 2.2)); return m })
  P.hours = 0; const Y = V3(0, 1, 0), Z = V3(0, 0, 1), q = new T.Quaternion(), r = new T.Quaternion(), set = (room, k, x, y, z) => { U[room].uQ.value[k].set(q.x, q.y, q.z, q.w); U[room].uT.value[k].set(x, y, z, 0) }
  P.moving.push(dt => {
    const gy = P.gate.y; for (const c of C) { let h = c.gate ? P.hours : c.off + P.hours + P.t / 3600; if (P.strike > 0) h = mix(h, 12 * Math.round(h / 12), smooth(0, .25, P.strike)); for (let i = 0; i < 2; i++) { const a = (i ? h % 1 : h / 12) * 2 * PI, d = .0005 + i * .0035; q.setFromAxisAngle(Y, c.f).multiply(r.setFromAxisAngle(Z, -a)); set(c.room, c.k + i, c.c[0] + c.n[0] * d, c.c[1] + (c.gate ? gy : 0), c.c[2] + c.n[1] * d) } }
    for (const p of PEN) { q.setFromAxisAngle(Y, p.f).multiply(r.setFromAxisAngle(Z, Math.sin(P.t * p.w + p.p) * p.a)); set(p.room, p.k, ...p.at) }
    P.cog = (P.cog || 0) + (P.hours - (P.was ?? P.hours)) * 1.6 + (P.gate.v > .01 ? dt * 4 : 0); P.was = P.hours; for (const c of cogs.flat()) { const w = c.room ? 1 : -1; q.setFromAxisAngle(Y, w * PI / 2).multiply(r.setFromAxisAngle(Z, P.cog * c.s * .30 / c.r)); set(c.room, c.k, w * .040, c.y + gy, c.z * w) }
    for (const b of BIRD) { if (b.t >= 0) b.t += dt; const up = b.t < 0 ? 0 : smooth(0, .07, b.t % .62) * smooth(.40, .30, b.t % .62); b.out += (up - b.out) * ease(28, dt); q.setFromAxisAngle(Y, PI / 2).multiply(r.setFromAxisAngle(Z, Math.sin(b.t * 40) * .10 * b.out)); set(1, b.k, b.x, b.y, 3.915 - b.out * .19) }
  })
  P.strike = 0
}

// ---------------------------------------------------------------- the time lock: a door with a clock on it
function face() {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), h = n / 2, F = '"Old Standard TT", Georgia, serif'; const bg = x.createRadialGradient(h, h, 60, h, h, h); bg.addColorStop(0, '#fbf4e2'); bg.addColorStop(.8, '#efe2c4'); bg.addColorStop(1, '#d9c59c'); x.fillStyle = bg; x.fillRect(0, 0, n, n); x.translate(h, h); x.fillStyle = x.strokeStyle = '#171310'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillStyle = '#b3221c'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 330, -PI / 2, -PI / 2 + 2 * PI * 8 / 12); x.closePath(); x.globalAlpha = .13; x.fill(); x.globalAlpha = 1; x.fillStyle = '#171310'; x.lineWidth = 5; for (const r of [478, 440, 336]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke() }
  for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * PI / 30); x.fillRect(i % 5 ? -2 : -6, -478, i % 5 ? 4 : 12, 38); x.restore() } x.font = `700 92px ${F}`; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { x.save(); x.rotate(i * PI / 6); x.translate(0, -388); if (i === 8) x.fillStyle = '#b3221c'; x.scale(.86, 1); x.fillText(t, 0, 4); x.restore() })
  x.font = `700 60px ${F}`; x.fillText('TIME LOCK', 0, -150); x.fillStyle = '#b3221c'; x.font = `italic 54px ${F}`; x.fillText('Opens at eight', 0, 168); const t = drawn(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t
}
function makeGate(P) {
  const g = new T.Group(); P.root.add(g); const S = new Solid(), s = new T.Shape(); s.moveTo(-1.305, 0); s.lineTo(1.305, 0); s.lineTo(1.305, 2.2); s.absarc(0, 2.2, 1.305, 0, PI, false); s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: .064, bevelEnabled: false, curveSegments: 40 }); S.add(e, ENAMEL, .30, .2, { at: [-.032, 0, 0], turn: [0, PI / 2, 0] })
  const strip = (pts, w, out) => { for (const k of [-1, 1]) for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); S.box(.010, w, l + w * .3, BRASS, .28, 1, { at: [k * (.032 + out), (a[1] + b[1]) / 2, (a[0] + b[0]) / 2], turn: [0, 0, 0] }); const q = S.p.length } }
  for (const k of [-1, 1]) {   // brass edging, rivets, and the rim of the clock
    const bar = (z, y, l, up) => S.box(.010, up ? l : .055, up ? .055 : l, BRASS, .28, 1, { at: [k * .036, y, z] }); bar(-1.270, 1.1, 2.2, 1); bar(1.270, 1.1, 2.2, 1); bar(0, .030, 2.6, 0); bar(-.86, 1.42, .52, 0); bar(.86, 1.42, .52, 0); S.add(new T.TorusGeometry(1.270, .0275, 4, 60, PI), BRASS, .28, 1, { at: [k * .034, 2.2, 0], turn: [0, PI / 2, 0], scale: [1, 1, .30] })
    for (let i = 0; i < 17; i++) for (const z of [-1.27, 1.27]) S.ball(.0105, BRASS, .2, 1, { at: [k * .041, .10 + i * .128, z], scale: [.6, 1, 1], seg: 10 }); for (let i = 1; i < 24; i++) { const a = i / 24 * PI; S.ball(.0105, BRASS, .2, 1, { at: [k * .043, 2.2 + 1.27 * Math.sin(a), 1.27 * Math.cos(a)], scale: [.6, 1, 1], seg: 10 }) }
    S.lathe([[.600, .010], [.606, .034], [.622, .048], [.644, .050], [.668, .040], [.682, .018], [.686, 0]], BRASS, .20, 1, { at: [k * .032, 1.42, 0], turn: [0, 0, -k * PI / 2], seg: 96 }); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; S.ball(.012, BRASS, .2, 1, { at: [k * .080, 1.42 + .646 * Math.sin(a), .646 * Math.cos(a)], scale: [.55, 1, 1], seg: 10 }) }
    S.add(new T.CircleGeometry(.606, 72), [1, 1, 1], .35, 0, { at: [k * .050, 1.42, 0], turn: [0, k * PI / 2, 0] })
  }
  const m = lit(P.kit, { uMap: { value: face() }, uUseMap: { value: 1 } }); P.mesh(S.geo(), m, [0, 0, 0], g); P.relight(m, V3(-.7, 1.4, 0)); const b = P.world.box(-.05, .05, 0, 3.45, -1.31, 1.31, 'gate'), o = P.gate = { g, b, m, y: 0, v: 0, goal: 0 }
  P.moving.push(dt => { const was = o.y; o.y = o.goal ? Math.min(3.42, o.y + dt * 1.75) : 0; o.v = (o.y - was) / Math.max(dt, .001); g.position.y = o.y + (o.v > .01 ? Math.sin(P.t * 70) * .002 : 0); g.visible = o.y < 3.4; b.y0 = o.y; b.y1 = o.y + 3.45; b.on = o.y < 3.3 })
}

// ---------------------------------------------------------------- the Clockwork Mouse
function makeMouse(P) {
  const S = new Solid(), g = P.mouse = new T.Group(), along = [0, 0, -PI / 2]; P.root.add(g); S.lathe([[0, -.062], [.020, -.0585], [.034, -.036], [.0375, -.008], [.0325, .020], [.0215, .044], [.0095, .062], [0, .0665]], GOLD, .17, 1, { turn: along, seg: 48, fine: 40 }).lathe([[.0378, -.0105], [.0392, -.0085], [.0392, -.0065], [.0378, -.0045]], GOLD, .3, 1, { turn: along, seg: 48 })
  for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; S.ball(.0014, GOLD, .15, 1, { at: [-.0076, .0394 * Math.cos(a), .0394 * Math.sin(a)], seg: 8 }) }
  for (const k of [-1, 1]) S.lathe([[0, .003], [.013, .002], [.0185, .0035], [.0198, .0005], [.0185, -.002], [0, -.002]], GOLD, .2, 1, { at: [.020, .038, k * .021], turn: [k * .35, 0, -PI / 2 + .35], seg: 30 }).ball(.0052, RUBY, .06, 0, { at: [.0455, .0125, k * .0145], glow: .9, seg: 14 }).cyl(.0125, .0125, .009, [.35, .25, .12], .35, 1, { at: [-.020, -.0275, k * .024], turn: [PI / 2, 0, 0], seg: 22 }).cyl(.0004, .0006, .040, [.9, .85, .7], .3, 1, { at: [.055, -.002, k * .021], turn: [k * PI / 2 - k * .25, 0, 0], seg: 5 }).cyl(.0004, .0006, .040, [.9, .85, .7], .3, 1, { at: [.053, -.006, k * .021], turn: [k * PI / 2 + k * .1, 0, 0], seg: 5 })
  S.ball(.0050, RUBY, .1, 0, { at: [.0665, .001, 0], seg: 12 }).cyl(.009, .009, .010, [.35, .25, .12], .35, 1, { at: [.034, -.029, 0], turn: [PI / 2, 0, 0], seg: 18 })
  const K = new Solid().cyl(.0034, .0034, .036, GOLD, .2, 1, { at: [0, .018, 0], seg: 14 }); for (const k of [-1, 1]) K.add(new T.TorusGeometry(.0118, .0032, 10, 26), GOLD, .2, 1, { at: [k * .0125, .044, 0] }); K.ball(.0045, GOLD, .2, 1, { at: [0, .037, 0], seg: 12 }); const tail = new Solid().add(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [-.022, -.004, .002], [-.045, .004, .010], [-.066, .018, .004], [-.082, .036, -.008], [-.084, .054, -.004], [-.072, .060, .002]].map(p => V3(...p))), 40, .0030, 8), GOLD, .2, 1).ball(.0042, GOLD, .2, 1, { at: [-.072, .060, .002], seg: 10 })
  const m = P.mouseMat = lit(P.kit, { uGlow: { value: 1 }, uGlowC: { value: V3(1, .10, .06) } }); P.mesh(S.geo(), m, [0, 0, 0], g); g.key = P.mesh(K.geo(), m, [-.016, .034, 0], g); g.tail = P.mesh(tail.geo(), m, [-.058, 0, 0], g); P.toy = { mode: 'sit', x: 4.5, y: .74, z: 0, yaw: PI, v: 0, t: 0, dir: 1, a: PI, wind: 1, turned: 0 }
  P.casters.push({ balls: [[0, .03, 0, .05]], at: () => P.toy.mode === 'got' ? null : [P.toy.x, P.toy.y, P.toy.z] })
  P.moving.push(dt => { const o = P.toy; g.key.rotation.y -= dt * (o.mode === 'run' ? 16 : o.mode === 'got' ? 9 : o.mode === 'hide' ? 2.5 : 1.1); if (o.mode === 'got') { g.tail.rotation.y = Math.sin(P.t * 24) * .35 * (1 - (o.held || 0)); return } const r = Math.abs(o.v); g.position.set(o.x, o.y + .040 * (o.mode === 'hide' ? .80 : 1.15) + Math.abs(Math.sin(P.t * 38)) * .0025 * Math.min(1, r) + (o.mode === 'hide' ? Math.sin(P.t * 60) * .0008 : 0), o.z); g.quaternion.setFromEuler(EU.set(0, o.yaw + Math.sin(P.t * 30) * .05 * Math.min(1, r), o.tilt || 0, 'YXZ')); g.scale.setScalar(o.mode === 'hide' ? .80 : 1.15); g.tail.rotation.y = Math.sin(P.t * (r > .1 ? 26 : 3)) * .25; g.visible = true; m.uniforms.uGlow.value = o.mode === 'hide' ? 3.2 : 1; P.relight(m, V3(o.x, o.y + .12, o.z), ease(10, dt)) })
}
const LOOP = { x: 4.05, z: 0, a: 1.72, b: 2.30 }, ring = a => { const c = Math.cos(a), s = Math.sin(a), k = 1 / Math.pow(c ** 4 + s ** 4, .25); return [LOOP.x + LOOP.a * c * k, LOOP.z + LOOP.b * s * k] }
function byTail(g, on, dt) {   // flat under the cabinet he only has it by the tail, and it is still trying to leave
  const m = g.props.mouse, o = g.props.toy, M = g.cat.bite, k = o.held = (o.held || 0) + ((on && M ? 1 : 0) - (o.held || 0)) * ease(on ? 14 : 8, dt); if (k < .01 || !M) return
  const t = g.props.t, q = new T.Quaternion().setFromEuler(EU.set(Math.sin(t * 41) * .05, -2.60 + Math.sin(t * 9) * .10 + Math.sin(t * 37) * .03, .56 + Math.sin(t * 23) * .04, 'YXZ')), at = V3(.130, -.060, -.002).multiplyScalar(.95).applyQuaternion(q).add(V3(M[0], Math.max(.024, M[1]), M[2])); at.y = Math.max(at.y, .048); m.position.lerp(at, k); m.quaternion.slerp(q, k)
}
function runMouse(g, dt) {
  const o = g.props.toy, p = g.pos, S = g.sound, d = Math.hypot(p.x - o.x, p.z - o.z); if (g.fishOn) { o.mode = 'got'; return } o.t += dt; const head = (x, z, sp) => { const dx = x - o.x, dz = z - o.z, l = Math.hypot(dx, dz) || 1, k = Math.min(l, sp * dt); o.x += dx / l * k; o.z += dz / l * k; o.v = k / Math.max(dt, .001); if (k > 1e-4) o.yaw += wrap(Math.atan2(-dz, dx) - o.yaw) * ease(16, dt); return l }
  if (o.mode === 'sit') { o.v = 0; if (g.phase === 'east' && g.mode === 'play' && d < 1.45 && p.x > .8) { o.mode = 'hop'; o.t = 0; o.from = [o.x, o.y, o.z]; const a = Math.atan2(o.z - p.z, o.x - p.x); let best = 0, b = 9; for (let i = 0; i < 40; i++) { const [x, z] = ring(i / 40 * 2 * PI), q = Math.abs(wrap(Math.atan2(z - o.z, x - o.x) - a)); if (q < b) { b = q; best = i / 40 * 2 * PI } } o.a = best; o.dir = Math.random() < .5 ? 1 : -1; { const [x, z] = ring(best), l = Math.hypot(x - o.x, z - o.z) || 1; o.go = [(x - o.x) / l, (z - o.z) / l] } S.play('squeak', 1.4); g.ui.pop('It’s loose', '', 'bad') } }
  else if (o.mode === 'hop') { const k = clamp(o.t / .42), [x, z] = ring(o.a), X = mix(o.from[0], x, .55), Z = mix(o.from[2], z, .55); o.x = mix(o.from[0], X, k); o.z = mix(o.from[2], Z, k); o.y = mix(o.from[1], 0, k * k) + Math.sin(k * PI) * .16; o.yaw += wrap(Math.atan2(-(Z - o.from[2]), X - o.from[0]) - o.yaw) * ease(14, dt); o.tilt = Math.cos(k * PI) * .5; if (k >= 1) { o.mode = 'run'; o.t = 0; o.y = 0; o.tilt = 0; S.play('clink', .8) } }
  else if (o.mode === 'run') {
    o.wind = clamp(1 - o.t / 11); const [x, z] = ring(o.a), e = 1e-3, [x2, z2] = ring(o.a + e), per = Math.hypot(x2 - x, z2 - z) / e, sp = mix(2.35, 3.05, o.wind) * (d < .75 ? 1.12 : 1); if (Math.hypot(x - o.x, z - o.z) < .55) o.a += o.dir * sp * dt / per; head(x, z, sp * 1.08)
    const ahead = ((p.x - o.x) * Math.cos(o.yaw) - (p.z - o.z) * Math.sin(o.yaw)) / (d || 1); o.turned = Math.max(0, o.turned - dt); if (d < 1.0 && ahead > .55 && !o.turned) { o.dir *= -1; o.turned = .9; o.a += o.dir * .35; S.play('squeak', 1) } if (S.every('mouse', .16)) S.play('tick', .45 * g.near(o)); if (d < .9 && S.every('squeak', .7)) S.play('squeak', .8)
    if (o.t > 7 && o.z < -1.3 || o.t > 13) { o.mode = 'dive'; o.t = 0; o.goal = clamp(o.x, 3.9, 5.2) }
  } else if (o.mode === 'dive') { const far = o.z > -2.5, l = head(far ? o.goal : o.goal, far ? -2.6 : -3.66, 3.0); if (!far && l < .03) { o.mode = 'hide'; o.t = 0; o.v = 0; o.yaw = -PI / 2; S.play('squeak', 1.2); g.ui.pop('Under the cabinet', '', ''); g.dived = g.props.t } } else if (o.mode === 'hide') { o.v = 0; o.yaw += wrap(-PI / 2 + Math.sin(o.t * 1.7) * .4 - o.yaw) * ease(6, dt); if (S.every('squeak', 1.7)) S.play('squeak', .35) }
  if (g.phase === 'east' && g.mode === 'play' && o.mode !== 'sit' && g.form !== 'carried' && !g.fishOn) { const m = g.form === 'solid' ? g.cat.mouth || [p.x, p.y, p.z] : [p.x, p.y, p.z], q = Math.min(Math.hypot(m[0] - o.x, m[2] - o.z), d); if (Math.abs(p.y - o.y) < .30 && q < (g.form === 'solid' ? .235 : .25)) { S.play('squeak', 1.6); o.mode = 'got'; g.grab('Got it') } }
}

// ---------------------------------------------------------------- the throne
function makeThrone(P) {
  const W = P.world, t = THRONE; P.bowlV = new Vessel({ at: [t.x, t.y, t.z], lo: [-.20, .145, -.165], hi: [.20, .43, .165], wall: .040, top: t.y + .405, light: .7, d: (() => { const f = turned([...BOWL, [.149, .7]]); return (x, y, z) => f(x / t.k, y, z) })() }); W.box(t.x - .24, t.x + .24, t.y, t.y + .41, -.19, .19, 'throne', 'solid'); W.box(t.x - .10, t.x + .12, t.y, t.y + .14, -.085, .085, 'throne', 'goo')
  const g = P.lid = new T.Group(); P.root.add(g); g.position.set(t.x + .228, t.y + .418, 0); const S = new Solid().lathe([[0, .020], [.150, .017], [.188, .011], [.203, .003], [.200, -.003], [.170, -.004], [0, .002]], GOLD, .17, 1, { at: [-.222, 0, 0], scale: [t.k * .98, 1, 1], seg: 72 }).ball(.012, GOLD, .15, 1, { at: [-.222, .024, 0], seg: 14 }), m = P.goldMat = lit(P.kit, {}, '#define POLISH\n'); P.mesh(S.geo(), m, [0, 0, 0], g); P.relight(m, V3(t.x, .9, 0)); const H = P.lever = P.mesh(new Solid().cyl(.017, .020, .022, GOLD, .18, 1, { turn: [PI / 2, 0, 0], seg: 22 }).cyl(.0065, .0085, .115, GOLD, .18, 1, { at: [-.055, 0, -.020], turn: [0, 0, PI / 2], seg: 14 }).ball(.0125, GOLD, .15, 1, { at: [-.115, 0, -.020], seg: 16 }).geo(), m, [t.x + .345, t.y + .72, -.226]); P.lidA = 1; P.lidV = 0; P.pull = 0
  P.moving.push(() => { g.rotation.z = -P.lidA * 1.70; H.rotation.z = P.pull * .75 })
}

export default {
  n: 3, title: 'The Clockwork Mouse', prize: 'the Clockwork Mouse', steal: 'Steal the Clockwork Mouse.', dir: 'n3/', glass: true, moon: MOON, coda: 3300,
  look: { paper: [[.118, .020, .030], [.205, .060, .062]], dark: [3.3, .46, .52], pale: [.98, .94, .86], vein: .8, shine: .9, tint: { 16: [.90, .56, .15], 4: [.82, .52, .19] } },
  goals: { crate: ['The Crate', 'One vase. Not a cat.'], west: ['The Great Hourglass', 'Out of sand.'], east: ['The Clockwork Mouse', 'Fully wound.'], escape: ['The Throne', 'Solid gold. It works.'] },
  start: { phase: 'crate', pos: [CRATE.x + .15, .015, CRATE.z], cam: [.75, .24], look: [-7.2, .3, -.9] },
  vac: { home: [-3.1, .6], c: [GLASS.x, 0], r: 1.5, dock: [-1.95, 3.62], west: true, drop: [-1.95, 3.35] }, treats: L => L.treats,
  prices: { glass: ['The Great Hourglass', 250000] },
  props(P) {
    makeGate(P); makeGlass(P); makeClocks(P); makeCukes(P); makeMouse(P); makeThrone(P); P.glasses = [P.glassV, P.bowlV]
    P.world.box(-8.55, CRATE.x1, 0, .84, -1.49, -.51, 'crate', 'cam')
    for (const s of P.L.signs.slice(1)) P.world.posts.push({ x: s.x, z: -s.y, r: .018, thin: .0125, y0: 0, y1: 1.25, foot: [[.173, 0], [.15, .012], [.13, .022], [.05, .034], [.017, .05], [.0125, .08]], tag: 'sign' })
  },
  warm: P => breakGlass(P), use,

  reset(g) {
    const P = g.props, W = g.world; use(g, null); W.posts = W.posts.filter(q => q.tag !== 'pole'); P.bulb.visible = P.glassBox.on = true; P.board.on = false; Object.assign(P.gate, { y: 0, goal: 0, v: 0 }); P.hours = 0; P.was = 0; P.strike = 0; P.lidA = 1; P.lidV = P.pull = 0; P.volley.k = 0; for (const c of P.cukes) { c.cool = 0; c.wob = 0; if (c.shot) { c.on = false; c.y = -5 } } for (const b of P.birds) { b.t = -1; b.out = 0 }
    Object.assign(P.toy, { mode: 'sit', x: 4.5, y: .74, z: 0, yaw: PI, v: 0, t: 0, wind: 1, turned: 0, tilt: 0 }); P.mouse.visible = true; G.uMoonD.value.set(...MOON).normalize(); Object.assign(g, { aimG: false, aimT: false, sand: { up: 1, top: 1.3, pile: .75, t: 0, q: 0, done: false, after: 0, face: 'ride' }, pad: null, crate: 0, face: 'in', flush: 0, dived: -9, volley: 0, cool: false, wide: 0, swirl: 0, todo: [], slide: 0, popped: false, stood: false, sat: 0 }); g.yaw = 0
  },
  locked: g => g.phase === 'crate',

  // ---- cats and cucumbers
  solid(g, dt, dir) {
    const P = g.props, p = g.pos, v = g.vel, S = g.sound; P.eyeAt = p; if (g.pad && !g.boing) { v.x *= .1; v.z *= .1; g.pad = null }
    if (g.pad) { const t = GLASS.top, h = v.y * v.y + 23 * (p.y - t), left = h > 0 ? (v.y + Math.sqrt(h)) / 11.5 : 0; if (left > .03) { v.x = (GLASS.x - p.x) / left; v.z = (GLASS.z - p.z) / left } }   // some of them throw him exactly where he needs to go
    if (g.grounded && g.phase === 'west' && !g.sand.done && p.y > 1.5) { const u = p.x - GLASS.x, w = p.z - GLASS.z, r = Math.hypot(u, w); v.x *= .3; v.z *= .3; if (r > .10 && r < .34) { p.x -= u / r * (r - .10) * ease(14, dt); p.z -= w / r * (r - .10) * ease(14, dt) } }   // he minds his step up there
    if (g.boing) g.slowTo = Math.abs(v.y) < 1.1 && !g.fishOn ? .30 : 1; else if (g.slowTo === .30) g.slowTo = 1
    if (g.mode !== 'play' || g.L > .45 || g.zapT > .6) return; const f = [Math.cos(g.yaw), -Math.sin(g.yaw)]; for (const c of P.cukes) {
      if (!c.on || c.cool || Math.abs(p.y - c.y) > .28 || c.shot && !c.rest && c.v.y > 0) continue; const d = Math.min(Math.hypot(p.x + f[0] * .20 - c.x, p.z + f[1] * .20 - c.z) + .06, Math.hypot(p.x - c.x, p.z - c.z)); if (d > (c.vac ? .36 : .33)) continue
      g.pad = c.pad && g.phase === 'west' && !g.sand.done ? c : null; v.y = g.pad ? 6.78 : 6.0; if (!g.pad) { v.x = dir.x * 1.7; v.z = dir.z * 1.7 } g.grounded = false; g.boing = true; g.boings++; g.riding = false; c.cool = .9; c.wob = 1; g.cat.puff = 1; g.cat.pupil = 1; g.crouch = 0; S.play('boing'); S.meow('yowl', .34); const [a, b] = OH[Math.min(g.boings, OH.length) - 1]; g.ui.pop(a, b, g.boings === 1 ? 'bad' : ''); if (g.photoK < 2) { g.snapT = .42; g.photoK = 1.5 } break
    }
  },
  melt(g) { const p = g.pos; g.aimG = g.phase === 'west' && p.y > 1.35 && Math.hypot(p.x - GLASS.x, p.z - GLASS.z) < .6; g.aimT = g.phase === 'escape' && Math.hypot(p.x - THRONE.x, p.z) < 1.5; use(g, g.aimG ? g.props.glassV : g.aimT ? g.props.bowlV : null); if (g.phase === 'crate') g.crate = .001 },
  q: [0, 0, 0, 0, 0],
  flow(g, dt, dir) {
    const o = g.goo, P = g.props, s = o.x, v = o.v, n = o.n, q = this.q, F = o.focus; P.eyeAt = g.pos; o.light = .5
    if (g.phase === 'crate') { g.crate += dt; o.pull = 0; o.move.z = 0; o.move.x = 1.1 * smooth(.35, .8, g.out); o.guide = (x, y, z) => { if (x > CRATE.x1 + .014) return null; let b = CRATE.gaps[0]; for (const k of CRATE.gaps) if (Math.abs(k - y) < Math.abs(b - y)) b = k; const e = b - y, at = x > CRATE.x1 - .055; q[0] = at && Math.abs(e) > .012 ? 0 : 1.5; q[1] = clamp(e * 18, -1.6, 1.6); q[2] = (CRATE.z - z) * .8; q[3] = 13; q[4] = 1; return q }; return }
    if (g.slide > 0) { g.slide -= dt; if (dir.n < .1) o.move.x = 1.25 }   // out he slithers, clear of the crate
    if (g.aimG) {   // into the funnel, and through
      o.pull = 0; o.move.x = o.move.z = 0; o.guide = (x, y, z) => { const u = x - GLASS.x, w = z - GLASS.z, r = Math.hypot(u, w) + 1e-5; q[3] = 13; q[4] = 1; if (r < .115 && y > GLASS.top - .1) { q[0] = -u * 2; q[2] = -w * 2; q[1] = -1.6; q[4] = 0 } else if (y > GLASS.top + .003) { q[0] = -u / r * 1.7; q[2] = -w / r * 1.7; q[1] = clamp((GLASS.top + .030 - y) * 10, -1.5, 1.5) } else if (r < .46) { const k = r < .335 ? .7 : r > .37 ? -.4 : 0; q[0] = u / r * k; q[2] = w / r * k; q[1] = 2.5 } else { q[0] = -u / r * 2.3; q[2] = -w / r * 2.3; q[1] = 0; q[3] = 9; q[4] = 0 } return q }
      for (let i = 0; i < n; i++) { if (o.state[i] || !o.inJar[i]) continue; const a = i * 3, u = s[a] - GLASS.x, w = s[a + 2] - GLASS.z, d = s[a + 1] - GLASS.mid, r = Math.hypot(u, w) + 1e-5; if (d > -.035 && d < .050) { const k = Math.min(1, 24 * dt); v[a] += (-u * 8 - v[a]) * k; v[a + 1] += (-.80 - v[a + 1]) * k; v[a + 2] += (-w * 8 - v[a + 2]) * k } else if (d >= .050 && d < .24) { const k = Math.min(1, 7 * dt), t = .34 * smooth(.24, .08, d); v[a] += (-u / r * .28 - w / r * t - v[a]) * k; v[a + 1] += (-.25 - v[a + 1]) * k; v[a + 2] += (-w / r * .28 + u / r * t - v[a + 2]) * k } }
      return
    }
    if (g.phase === 'escape' && !g.aimT && Math.hypot(F.x - THRONE.x, F.z) < 1.2) { g.aimT = true; use(g, P.bowlV) }
    if (g.aimT) {   // up the steps, up the side, over the edge and in
      const t = THRONE, W = g.world, rim = t.rim + .018; o.pull = 0; o.move.x = o.move.z = 0; o.light = .7; o.guide = (x, y, z) => {
        const u = (x - t.x) / t.k, w = z - t.z, r = Math.hypot(u, w) + 1e-5; q[3] = 13; q[4] = 1; if (r < .135 && y > rim - .06) { q[0] = -u * .6; q[1] = -1.6; q[2] = -w * .6; q[4] = 0 } else if (y > rim + .008) { q[0] = -u / r * 1.9; q[2] = -w / r * 1.7; q[1] = clamp((rim + .035 - y) * 10, -1.5, 1.5) } else if (r < .262 && y > .19) { const k = r < .205 ? .5 : -.35; q[0] = u / r * k; q[2] = w / r * k; q[1] = 2.6 }
        else { const c = u > .16 && Math.abs(w) < .26 ? 1 : 0, dx = c ? -.15 : -u / r, dz = c ? Math.sign(w || 1) : -w / r, h = W.ground(x + dx * .07, z + dz * .07, .02, y + .20, 'goo').y; q[0] = dx * 2.5; q[2] = dz * 2.5; const up = h + .016 - y; q[1] = up > .004 ? 1.7 : 0; q[3] = 10; q[4] = up > .004 ? 1 : 0 } return q }
      if (g.flush > 0) {   // round and round and down
        const k = smooth(0, .8, g.flush), c = Math.min(1, 9 * dt), hole = t.y + .185; let take = Math.floor((g.lead += 900 * k * dt)); g.lead -= take; for (let i = 0; i < n; i++) { if (o.state[i] || !o.inJar[i]) continue; const a = i * 3, u = s[a] - t.x, w = s[a + 2] - t.z, r = Math.hypot(u, w) + 1e-5, sp = k * mix(1.9, 1.15, smooth(.02, .15, r)); v[a] += (-w / r * sp - u / r * .55 * k - v[a]) * c; v[a + 2] += (u / r * sp - w / r * .55 * k - v[a + 2]) * c; if (r < .07) v[a + 1] -= 9 * k * dt; if (take > 0 && s[a + 1] < hole + .012 && r < .060) { o.state[i] = 1; take-- } }
      }
    }
    if (F.z < CAB.z + .25 && F.x > CAB.x0 - .2 && F.x < CAB.x1 + .2) o.spread = 1.4
  },
  after(g, dt) {
    const o = g.goo, n = o.n, x = o.x, S = g.sound, P = g.props
    if (g.phase === 'crate') { let k = 0; for (let i = 0; i < n; i++) if (x[i * 3] > CRATE.x1 + .01) k++; g.out = k / n; if (S.every('drip', .1)) S.play('drip', .7); if (g.crate > 3) for (let i = 0; i < n; i++) if (x[i * 3] < CRATE.x1 + .01) { x[i * 3] = CRATE.x1 + .05; o.v[i * 3] = .6 } if (g.out > .97 && g.face === 'free') { g.slide = .62; g.setPhase('west'); g.pos.set(o.focus.x, o.focus.y, o.focus.z) } return }
    if (g.aimG) {
      const s = g.sand, B = this.bins || (this.bins = new Int16Array(110)); B.fill(0); let up = 0, lo = 0; for (let i = 0; i < n; i++) if (!o.state[i]) { const y = x[i * 3 + 1]; if (o.inJar[i] && y < GLASS.mid) lo++; else up++; if (o.inJar[i]) B[clamp(Math.floor((y - .69) * 100), 0, 109)]++ } s.t += dt; s.up = up / n; const M = Math.floor((GLASS.mid - .69) * 100); let a = 109; while (a > M + 2 && B[a] < 13) a--; let b = M - 4; while (b > 1 && B[b] < 24) b--; s.top += (.70 + a * .01 - s.top) * ease(14, dt); s.pile += (.70 + b * .01 - s.pile) * ease(9, dt)
      if (!lo && s.t > 2.5 && !o.jarCount) { g.aimG = false; use(g, null) }   // he fell off
      if (!s.done) { const h = 8 * lo / n; P.hours = Math.max(P.hours, P.hours + (h - P.hours) * ease(9, dt)); if (lo > 20) { if (S.every('tick', mix(.16, .07, 1 - s.up))) S.play('tick', .6); if (S.every('sand', .06)) S.play('sand', .5) } G.uMoonD.value.set(...MOON.map((v, i) => mix(v, LATE[i], smooth(0, 1, P.hours / 8)))).normalize() }
      if (s.face === 'glass' && s.q > .46 && !s.posed) { s.posed = true; g.snapT = .001; g.photoK = 4.2 }
      if (!s.done && (s.face === 'glass' && s.q > .55 || s.t > 13)) { s.done = true; s.after = 0; P.hours = 8; for (let i = 0; i < n; i++) if (x[i * 3 + 1] > GLASS.mid) { x[i * 3] = GLASS.x; x[i * 3 + 1] = GLASS.mid - .06; x[i * 3 + 2] = GLASS.z; o.inJar[i] = 1; o.v.fill(0, i * 3, i * 3 + 3) } S.play('dong'); g.ui.pop('Eight hours later', '', 'good'); later(g, .42, () => { P.gate.goal = 1; S.play('rattle') }); later(g, 1.9, () => S.meow('smug', .35)) }
      if (s.done) s.after += dt
    }
    if (g.aimT) { const k = o.jarCount / n; g.sat = (g.sat || 0) + dt; if (!g.flush && (k > .93 || g.sat > 3.4 && k > .6)) { g.flush = .001; g.lead = 0; S.play('flush') } if (g.flush) { g.flush += dt; P.pull = smooth(0, .12, g.flush) * smooth(1.3, .8, g.flush); if (g.flush > 2.2) for (let i = 0; i < n; i++) if (!o.state[i] && !o.inJar[i]) o.state[i] = 1; if (o.drained > n * .985 || g.flush > 6) { o.state.fill(1); g.finish(); return true } } }
  },
  stuck(g) { const F = g.goo.focus, s = g.sand; return g.phase === 'crate' || g.aimG && (g.goo.jarCount > g.goo.n * .1 || F.y > 1.4) && !(s.done && s.after > 2.35) || g.aimT && g.goo.jarCount > g.goo.n * .25 || F.z < CAB.z + .10 && F.x > CAB.x0 - .1 && F.x < CAB.x1 + .1 },
  reform(g, dir, inJar) {
    const P = g.props, S = g.sound, was = g.aimG && g.sand.done; g.aimG = g.aimT = false; g.sat = 0; use(g, null); if (!was) return false
    const d = dir.n > .2 ? dir : { x: 1, z: 0 }, x = Math.abs(d.x) >= Math.abs(d.z), a = x ? [Math.sign(d.x), 0] : [0, Math.sign(d.z)]; breakGlass(P); const [name, cost] = this.prices.glass; g.damage += cost; g.broken++; S.play('smash'); later(g, .06, () => S.play('smash', .6)); g.ui.pop('-$' + cost.toLocaleString('en-US'), name, 'bad'); g.shake = .8; g.slow = .07; g.snapT = .16; g.photoK = 3; g.cat.pupil = 1
    g.pos.set(GLASS.x, .70, GLASS.z); g.vel.set(a[0] * 2.2, 2.3, a[1] * 2.2); g.yaw = Math.atan2(-a[1], a[0]); g.grounded = false; g.fromAt = [...g.pos.toArray()]; later(g, .8, () => S.meow('mrrp', .3)); return true
  },
  puzzle(g, dt) {
    const P = g.props, S = g.sound, p = g.pos; runMouse(g, dt); if (g.phase === 'west' && g.pos.x > .5 && g.form !== 'carried') g.setPhase('east')
    if (g.form === 'liquid' && !g.cool && !g.aimG && g.phase !== 'crate' && g.L > .9) for (const c of P.cukes) if (c.on && !c.vac && Math.hypot(c.x - p.x, c.z - p.z) < .16) { g.cool = true; g.ui.pop('Unbothered', '', 'good'); break }
    if (g.fishOn) {
      g.alarm(() => { P.vacC.west = false; Object.assign(P.vacC, { c: [4.2, 0], r: 1.9, drop: [2.0, 2.7] }); Object.assign(P.vac, { x: .5, z: .15, yaw: 0, mode: 'patrol', v: 0, rest: 1.5 }); g.volley = .001; P.birds.forEach((b, i) => later(g, .12 + i * .095, () => { b.t = 0 })) })
      if (g.mode !== 'end') { g.carry(P.mouse, dt, undefined, .95, .004); byTail(g, this.flat(g) > .3, dt); if (P.birds.some(b => b.out > .5) && S.every('cuckoo', .62)) S.play('cuckoo', g.alarmT < 4 ? 1 : .35) } P.relight(P.mouseMat, P.mouse.position, .2)
    }
    if (g.volley && g.mode === 'play') { const was = g.volley, L = P.L.cuckoos; g.volley += dt; P.strike = g.volley; [.35, 2.7, 5.1].forEach((t0, w) => L.forEach((c, i) => { const t = t0 + i * .13; if (was < t && g.volley >= t && (w === 0 || i % 2 === w % 2)) { const lead = w ? [p.x + g.vel.x * .8 + (Math.random() - .5) * 1.1, p.z + g.vel.z * .8 + (Math.random() - .5) * 1.1] : [[3.0, -.6], [4.9, .9], [6.0, -.75], [6.35, .75], [7.0, -.35]][i]; fire(P, [c.x, c.z + .14, 3.72], [clamp(lead[0], .8, 7.6), clamp(lead[1], -2.6, 2.9)]); S.play('pop') } })) }
  },
  triggers(g) { g.props.onBonk ||= (c, v) => g.sound.play('bonk', clamp(v / 4, .2, 1) * g.near(c)) },
  frame(g, dt) {
    const P = g.props; for (let i = g.todo.length; i--;) if ((g.todo[i][0] -= dt) <= 0) g.todo.splice(i, 1)[0][1](); if (g.mode === 'end') { const e = g.endT; if (e > .45 && P.lidA > 0) { P.lidV += 17 * dt; P.lidA = Math.max(0, P.lidA - P.lidV * dt); if (P.lidA === 0) { g.sound.play('shut'); g.sound.play('clink', 1.2); g.shake = .25; P.lidV = 0; g.burp = 0 } } if (P.lidA === 0 || g.burp > 0) { g.burp = (g.burp || 0) + dt; P.lidA = .16 * Math.max(0, Math.sin(clamp((g.burp - .85) / .30) * PI)); if (g.burp > .85 && !g.burped) { g.burped = true; g.sound.play('gulp'); later(g, .52, () => g.sound.play('squeak', .6)) } } } else g.burp = g.burped = 0
  },
  finish(g) { g.world.vessel = null; g.props.mouse.visible = false; g.sound.play('pop') },

  // ---- where his face goes
  flat: g => g.form === 'liquid' && g.pos.x > CAB.x0 - .1 && g.pos.x < CAB.x1 + .1 ? smooth(CAB.z + .45, CAB.z + .15, g.pos.z) : 0,
  shine: g => g.phase === 'crate' ? mix(.085, .004, smooth(.1, .8, g.out)) : .0006,
  head(g, f, t, dt) {
    const o = g.goo, cam = g.frame.cam.position
    if (g.phase === 'crate') {   // up to a gap, flat as a letter, through, and plop
      const y = CRATE.gaps[1], c = g.crate; if (g.face === 'free') return null; if (g.face === 'in' && g.out > .30) { g.face = 0 }
      if (g.face === 'in') { const k = smooth(0, .4, c); return { x: mix(CRATE.x + .28, CRATE.x1 - .085, k), y: mix(.24, y, k), z: CRATE.z, level: y - .02, yaw: 0, press: [1, mix(1, .30, k), mix(1, 1.18, k)], calm: true, flat: 1, pitch: 0, roll: 0, width: .02 } }
      g.face += dt; const q = g.face, k = smooth(0, .30, q), pop = smooth(.26, .36, q), x = mix(CRATE.x1 - .085, CRATE.x1 + .085, k), fall = Math.max(0, q - .34), Y = y - 4.9 * fall * fall, low = Math.max(.03, o.heightAt(x + .1, CRATE.z, .06) + .02); if (pop > .5 && !g.popped) { g.popped = true; g.sound.play('pop') } if (Y < low) { g.face = 'free'; g.popped = false; return null } return { x: x + fall * .35, y: Y, z: CRATE.z, level: Y - .03, yaw: 0, press: [1, mix(.30, 1, pop), mix(1.18, 1, pop)], quick: true, calm: true, flat: 1, pitch: .05, roll: 0, width: .02 }
    }
    if (g.aimG) {
      const s = g.sand, a = Math.atan2(cam.z - GLASS.z, cam.x - GLASS.x), n = [Math.cos(a), Math.sin(a)], yaw = Math.atan2(-n[1], n[0]), X = GLASS.x, Z = GLASS.z; if (s.face === 'ride') {
        const up = s.up, y = Math.max(s.top + .022, GLASS.mid + .055), w = clamp((across(BULB, y) - .006) / .070, .45, 1), rim = y > GLASS.top - .05; if (s.up < .085 && s.t > .8) { s.face = 'neck'; s.q = 0; s.y0 = y; s.w0 = w; g.sound.play('slip') } g.swirl += dt * 2.2 * smooth(.95, .3, up); return { x: X + n[0] * .010 * w, y: rim ? Math.max(y, s.top + .03) : y, z: Z + n[1] * .010 * w, level: s.top + .002, yaw: yaw + Math.sin(g.swirl * 1.3) * .55, pitch: .10, roll: Math.sin(g.swirl * 2.1) * .20, press: [w, mix(1.12, 1, w), w], calm: true, flat: 1, width: .04 * w }
      }
      if (s.face === 'neck') { s.q += dt; const q = s.q, k = smooth(0, .34, q), E = 1.02, out = smooth(E, E + .08, q), w = mix(s.w0, .42, k), tall = mix(1.1, 1.75, k) + (q > .34 ? Math.sin(q * 31) * .10 : 0), y = q < E ? mix(s.y0, GLASS.mid + .016, k) + (q > .34 ? Math.sin(q * 31) * .006 : 0) : GLASS.mid + .016 - (q - E) * 1.1 - 4.9 * (q - E) ** 2; if (q > .62 && !s.shot) { s.shot = true; g.snapT = .001; g.photoK = 4 } if (out > .5 && !s.pop) { s.pop = true; g.sound.play('pop') } if (y < s.pile + .03) { s.face = 'glass'; s.fy = y; s.q = 0; return { x: X, y, z: Z, level: y - .03, yaw, press: [1, .8, 1], quick: true, calm: true, flat: 1, width: .03 } } return { x: X, y, z: Z, level: y - .035, yaw, pitch: 0, roll: 0, press: [mix(w, 1, out), mix(tall, 1, out), mix(w, 1, out)], quick: true, calm: true, flat: 1, width: .02 } }
      const y = s.fy = mix(s.fy, clamp(s.pile + .004, .80, .93), ease(6, dt)), r = across(BULB, y); s.q += dt; const k = smooth(0, .3, s.q); return { ...pressed(X + n[0] * (r + .003), y + Math.sin(t * 1.3) * .003, Z + n[1] * (r + .003), n, .30, mix(1, 1.18, k)), roll: Math.sin(t * 1.1) * .07 }
    }
    if (g.aimT || g.mode === 'end') {
      const T0 = THRONE, F = g.flush; if (g.mode === 'end') { g.endT += dt; return { x: T0.x, y: .05, z: 0, level: 0, press: [.1, .1, .1], quick: true, calm: true, flat: 1, width: .01 } }
      if (o.jarCount < o.n * .3) return null; const y0 = Math.max(o.heightAt(T0.x, 0, .10), T0.y + .19), gone = o.drained / o.n, last = smooth(.80, .97, gone); if (!F) return { x: T0.x, y: y0 + .026, z: 0, level: y0 + .004, yaw: PI - .25, pitch: .16, roll: Math.sin(t * 1.4) * .05, calm: true }
      g.swirl += dt * mix(4, 17, smooth(.3, 2.2, F)); const y = mix(y0 + .020, T0.y + .13, last), w = clamp(across(BOWL, y - T0.y) / .095, .40, 1), r = mix(.062, .004, smooth(.2, .9, gone)), a = -g.swirl; return { x: T0.x + Math.cos(a) * r * 1.2, y, z: -Math.sin(a) * r * -1, level: y - .024, yaw: -a * .9, pitch: .10, roll: Math.sin(g.swirl * .5) * .3, press: [w, mix(1.6, 1, w), w], quick: true, calm: true, flat: 1, width: .035 * w }
    }
    const F = o.focus, k = this.flat(g); if (k > .3) { const lead = .04, H = g.headP, out = g.fishOn && H ? smooth(CAB.z - .015, CAB.z + .050, H[2]) : 0; return { x: F.x + f[0] * lead, z: F.z + (g.fishOn ? clamp(CAB.z + .075 - F.z, lead, .25) : f[1] * lead), y: mix(mix(.040, .0245, k), .058 + Math.sin(t * 9) * .0015, out), level: mix(.010, .022, out), yaw: k > .6 ? -PI / 2 + (g.fishOn ? .18 : clamp(g.props.toy.x - F.x, -.35, .35) * 2.6) : undefined, press: [1, mix(mix(.85, .36, k), 1, out), mix(mix(1, 1.18, k), 1, out)], pitch: .06 * out, roll: Math.sin(t * 9) * .03 * out, calm: true, flat: 1, width: mix(.03, .045, out) } }
  },
  gaze(g, best) {
    const P = g.props, p = g.pos, o = P.toy; if (g.aimG) { g.wide = g.sand.done ? .3 : .1; const c = g.frame.cam.position; return g.sand.done && g.sand.after < 2 ? { x: 0, y: 1.6, z: 0, first: true } : { x: c.x, y: c.y, z: c.z, first: true } } g.wide = g.boing ? .5 : 0; if (g.boing) { let b = null, d = 9; for (const c of P.cukes) if (c.on) { const q = Math.hypot(c.x - p.x, c.z - p.z); if (q < d) { d = q; b = c } } if (b) return { x: b.x, y: b.y, z: b.z, first: true } }
    if (g.phase === 'east' && !g.fishOn) return { x: o.x, y: o.y + .03, z: o.z, first: true }; if (g.fishOn && o.held > .5) { const c = g.frame.cam.position; return { x: c.x, y: c.y, z: c.z, first: true } } return null
  },
  view: g => g.form !== 'liquid' ? null : g.aimG ? { y: 1.12, k: 1.15 } : null,
  opening(g, push, t, asp, T0) {   // a crate. One vase. Not a cat
    const wide = smooth(1, 1.5, asp) * (1 - push), tall = smooth(.95, .6, asp), k = smooth(.25, .95, g.out)
    return { eye: V3(mix(-6.28, -6.50, push) + Math.sin(t * .23) * .04, mix(.40, .34, push) + Math.sin(t * .31) * .012, mix(-1.98, -1.66, push)).lerp(V3(-6.42, .74, -2.02), k), at: V3(CRATE.x1, mix(.40, .32, push), CRATE.z).add(V3(.24 * wide, -.02 * wide, .36 * wide)).lerp(V3(-7.22, .14, -.95), k), fov: (asp < .8 ? 56 : 41) + 4 * tall }
  },
  shot(g, asp, t) {
    const P = g.props, s = g.sand, o = P.toy, up = asp < .8 ? 15 : 0, S = (a, b, fov, cut) => ({ eye: V3(...a), at: V3(...b), fov: fov + up, cut, own: g.fishOn })
    if (g.mode === 'end') return S([6.86, .98, -.92], [8.12, .60, 0], 34, .5); if (g.mode !== 'play') return null; if (g.aimT && g.goo.jarCount > g.goo.n * .35) return S([7.30, 1.22, -.46], [8.04, .47, 0], 40, .55)
    if (g.aimG && g.form === 'liquid') { if (s.done && s.after > .30 && s.after < 2.0) return S([-3.1, 1.12, 1.25], [0, 1.50, -.10], 48, .4); return s.face === 'neck' || !s.done && s.face === 'glass' ? S([-5.60, 1.12, .30], [-4.45, 1.02, -.03], 36, .28) : s.done ? S([-5.62, 1.02, .34], [-4.34, .93, -.10], 38, .5) : S([-6.32, 1.30, .54], [-4.12, 1.14, -.06], 40, .6) }
    if (g.form === 'liquid' && this.flat(g) > .15 && (!g.fishOn || g.alarmT < .34)) { const x = clamp(g.pos.x, CAB.x0 + .3, CAB.x1 - .3), h = g.fishOn && g.cat.headPos ? g.cat.headPos[0] : x; return g.fishOn ? S([h + (up ? .02 : .10), .10, CAB.z + (up ? 1.06 : .80)], [h - .040, .062, CAB.z + .08], 25, .26) : S([x + .15, .052, CAB.z + .62], [x * .5 + o.x * .5, .050, CAB.z - .20], 31, .34) }   // flat on the floor, looking in under the cabinet
    if (g.phase === 'east' && (o.mode === 'hop' || o.mode === 'run' && o.t < .35) && o.go) { const [x, z] = o.go; return S([4.5 + x * .45 - z * 1.45, .92, z * .45 + x * 1.45], [4.5 + x * .45, .42, z * .45], 46, .16) } if (g.phase === 'east' && P.t - g.dived < 1.1 && o.mode === 'hide') return S([o.x - .20, .050, CAB.z + .56], [o.x, .062, CAB.z - .2], 30, .30)
    if (g.alarmT > .10 && g.alarmT < 1.6) return S([1.92, 2.25 + g.alarmT * .01, 3.06 - g.alarmT * .05], [up ? 2.53 : 2.98, 2.125, up ? 3.80 : 3.66], up ? 40 : 47, .001)   // along the wall: one after another
    return null
  },
  photo: g => g.photoK === 4.2 ? { eye: [-5.62, 1.02, .34], at: [-4.34, .93, -.10], fov: 38 } : null,
  drag: g => g.aimG && g.goo.jarCount ? .3 : 1,   // in the hourglass, even the music takes its time
  noises(g, S, on) { if (on && !g.aimG && S.every('tock', 1)) { g.tock = !g.tock; S.play('tock', (g.tock ? 1 : .8) * .5) } },
  fuse: g => g.props.toy.mode === 'run' && !g.fishOn ? g.props.toy.wind : 0,
  hint(g) {
    const p = g.pos, L = g.form === 'liquid', solid = g.form === 'solid', ph = g.phase, o = g.props.toy; if (g.form === 'carried') return ''; if (ph === 'crate') return L ? '' : 'melt:Hold to melt'
    if (ph === 'west') { if (g.aimG) return g.sand.done && g.sand.after > 2.3 ? 'up:Let go' : ''; const d = Math.hypot(p.x - GLASS.x, p.z); if (solid && p.y > 1.4 && d < .5) return 'melt:Hold to be the sand'; if (L && !g.stood) return 'up:Let go to be a cat'; if (solid) g.stood = true; if (g.distance < 1.6 && solid) return 'move:Move'; if (solid && d < 1.9 && !g.boing && g.props.gate.y < 1) return 'move:Go near a cucumber' }
    if (ph === 'east') { if (o.mode === 'run') return solid && g.distance < 99 && o.t < 4 ? 'move:Catch it' : ''; if (o.mode === 'hide') return solid && Math.hypot(p.x - o.x, p.z - o.z) < 1.8 ? 'melt:Hold to pour under' : '' }
    if (ph === 'escape' && solid && Math.hypot(p.x - THRONE.x, p.z) < 1.5) return 'melt:Hold to climb in'; if (ph === 'escape' && g.aimT) return ''
  },
  marker(g) { const o = g.props.toy; return { west: g.props.gate.y > 1 ? [0, 1.0, 0] : [GLASS.x, 1.95, 0], east: [o.x, o.y + .30, o.z], escape: [THRONE.x, 1.35, 0] }[g.phase] },
  paper(r, money) { const n = r.boings; return r.treats === 5 ? ['Cat robs museum, eats everything', 'Cucumbers untouched'] : n >= 9 ? [`Same cat startled ${n} times by salad`, 'Cucumbers “just doing their job”'] : r.time < 80 ? ['Eight hours pass in four seconds', 'Whole city late for work'] : r.caught ? ['Cat vacuumed at museum. Again.', 'Vacuum had a cucumber on. Nobody asks why'] : ['Gold mouse gone. Gold toilet blocked.', 'Plumber: “It was looking at me”'] }
}
