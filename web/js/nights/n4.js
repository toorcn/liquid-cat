// Night 4: in through the sprinkler, past the doorman in a suit of armour, through the Dragon, into the box and out of a cannon.
import { T, V3, G, drawn } from '../gfx.js'
import { clamp, mix, smooth, ease } from '../cat.js'
import { Solid, lit, SHARDS, parts, BRASS, STEEL, BLACK } from '../props.js'
import { use, later, tick, wrap, cucumber, GREENS, pressed, makePuffs, beamLine } from './parts.js'
import { Suit, jelly, GAPS, on } from './knight.js'
import { makeDragon, sleep, runDragon, whirl, dizzy, burst, BIN, ROOT } from './dragon.js'
import { makeGuard } from './n2.js'
import { makeBox, newBox, climb, filled, reveal, cubeFace, hop, peek, warden, SEAT } from './box.js'
import { makeCannon, newCannon, makeSky, near, enter, load, orbit, skyShot, loadShot, airFace } from './cannon.js'
const PI = Math.PI, MOON = [-.66, 1, -.05], IRON = [.030, .030, .033], RUBBER = [.012, .012, .013]
// ---------------------------------------------------------------- where everything is (game axes)
const TAP = { x: -7.5, y: 2.676, z: .9 }, ARMOUR = { x: -4.3, y: .12, z: 0 }, POST = { x: -1.15, z: .95 }, MARK = V3(-.86, 1.5, -.70)
const CUKES = [[-3.15, .55, .3], [-2.45, -.42, 1.35], [-1.95, .22, 2.4], [-5.35, 1.35, .5], [-6.25, -.55, 2.7], [-3.7, -1.55, 1.0]], OH = [['Cucumber!', 'Again?'], ['Every time', ''], ['It is a vegetable', ''], ['Still a vegetable', '']]

// ---------------------------------------------------------------- the four who never move, and the one who does
function makeSuits(P) {
  P.statues = ['steel', 'blued', 'gilt', 'foil'].map((look, i) => { const p = P.L.plinths.find(q => q.id === 'suit' + i), s = new Suit(P, { look, x: p.x, y: p.h, z: -p.y, yaw: -PI / 2 }); s.light(6); return s }); P.suit = new Suit(P, { look: 'steel', ...ARMOUR, helmet: false }); P.jelly = jelly(P)
  P.casters.push({ balls: [[0, .10, 0, .24], [0, .75, 0, .25], [0, 1.25, 0, .27]], at: () => P.suit.heap ? null : [P.suit.x, P.suit.y, P.suit.z] })
}
// orange shows between the plates, from the feet up
function showJelly(P, fill, dt) { const { u, m } = P.jelly, S = P.suit; GAPS.forEach(([n, r, at], k) => { const a = S.at[n], q = smooth(at - .07, at + .05, fill), T0 = u.uT.value[k]; T0.set(a.x, a.y, a.z, q > .01 ? -1 + q * (1 + .05 * Math.sin(P.t * 9 + k * 1.7)) : -1); u.uQ.value[k].copy(S.u.uQ.value[n === 'waist' ? 0 : 2]) }); P.jelly.q.visible = fill > 0; if (fill > 0) P.relight(m, V3(S.x, S.y + 1, S.z), ease(8, dt)) }

// ---------------------------------------------------------------- the doors: walnut, iron, and a rubber seal
function makeDoors(P) {
  const w = 640, h = 1724, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = P.tex.wood.image, n = 6, b = w / n; for (let i = 0; i < n; i++) { x.save(); x.beginPath(); x.rect(i * b, 0, b, h); x.clip(); x.translate(i * b, 0); x.rotate(PI / 2); const sy = (i * 211) % 800, off = (i * 397) % 1024; for (let k = -1; k < 2; k++) x.drawImage(im, 0, sy, 1024, 170, k * 1024 + off, -b, 1024, b); x.restore(); x.fillStyle = `rgba(8,3,1,${.18 + .16 * ((i * .618) % 1)})`; x.fillRect(i * b, 0, b, h); const e = x.createLinearGradient(i * b, 0, i * b + b, 0); e.addColorStop(0, 'rgba(0,0,0,.95)'); e.addColorStop(.035, 'rgba(0,0,0,.45)'); e.addColorStop(.06, 'rgba(255,210,160,.10)'); e.addColorStop(.12, 'rgba(0,0,0,0)'); e.addColorStop(.94, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.8)'); x.fillStyle = e; x.fillRect(i * b, 0, b, h) } const map = drawn(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter
  const R = 1.3, top = u => 2.2 + Math.sqrt(Math.max(0, R * R - (R - u) ** 2)) - .010, D = .064, s = new T.Shape(); s.moveTo(.004, .006); s.lineTo(R - .003, .006); for (let i = 0; i <= 40; i++) { const u = (R - .003) * (1 - i / 40) + .004 * i / 40; s.lineTo(u, top(u)) } s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 1 }), U = g.attributes.uv, Q = g.attributes.position; g.translate(0, 0, -D / 2); for (let i = 0; i < U.count; i++) U.setXY(i, Q.getX(i) / R, 1 - (3.5 - Q.getY(i)) / 3.5)
  const S = new Solid().add(g, [1, 1, 1], .36, 0).box(R - .01, .040, D + .012, RUBBER, .7, 0, { at: [R / 2, .022, 0] }); for (const y of [.46, 1.48, 2.36]) for (const k of [-1, 1]) { S.box(.98, .058, .008, IRON, .42, .8, { at: [.52, y, k * (D / 2 + .004)] }).cyl(.0005, .050, .10, IRON, .42, .8, { at: [1.055, y, k * (D / 2 + .004)], turn: [0, 0, -PI / 2], scale: [.6, 1, .10], seg: 4 }).add(new T.TorusGeometry(.034, .009, 8, 26), IRON, .42, .8, { at: [1.13, y, k * (D / 2 + .004)], scale: [1, 1, .6] }); for (let i = 0; i < 6; i++) S.ball(.0135, IRON, .32, .9, { at: [.10 + i * .165, y, k * (D / 2 + .008)], scale: [1, 1, .7], seg: 12 }) }
  for (const k of [-1, 1]) S.lathe([[0, .016], [.012, .014], [.018, .006], [.050, .004], [.056, 0]], IRON, .35, .9, { at: [1.150, 1.10, k * D / 2], turn: [k * PI / 2, 0, 0], seg: 30 }).add(new T.TorusGeometry(.062, .0085, 10, 44), IRON, .30, .9, { at: [1.150, 1.046, k * (D / 2 + .016)], turn: [k * .12, 0, 0] })
  const geo = S.geo(), m = P.doorMat = lit(P.kit, { uMap: { value: map }, uUseMap: { value: 1 } }), leaf = [-1, 1].map(k => { const q = P.mesh(geo, m, [0, 0, k * R]); q.k = k; return q }); P.relight(m, V3(-.7, 1.4, 0), 1.35); const W = P.world, shut = W.box(-.05, .05, 0, 3.3, -1.31, 1.31, 'door'), open = [-1, 1].map(k => { const b = W.box(.0, 1.28, 0, 3.3, Math.min(k * 1.24, k * 1.33), Math.max(k * 1.24, k * 1.33), 'leaf'); b.on = false; return b })
  const o = P.doors = { a: 0, goal: 0 }; P.moving.push(dt => { o.a = clamp(o.a + (o.goal ? dt / 1.5 : -dt / 1.5)); const q = smooth(0, 1, o.a) * 1.66; for (const l of leaf) l.rotation.y = l.k > 0 ? PI / 2 - q : -PI / 2 + q; shut.on = o.a < .42; for (const b of open) b.on = o.a > .9 })
}
// ---------------------------------------------------------------- vegetables
function makeCukes(P) {
  const one = new Solid().add(cucumber(), GREENS, .32, 0).geo(), L = P.cukes = CUKES.map(([x, z, a]) => { const m = lit(P.kit), q = P.mesh(one, m, [x, .0245, z]); q.rotation.y = a; P.relight(m, V3(x, .15, z)); return { x, z, a, mesh: q, cool: 0, wob: 0, flat: 0 } })
  P.moving.push(dt => { for (const c of L) { c.cool = Math.max(0, c.cool - dt); c.wob *= Math.exp(-dt * 5); if (c.flat) c.flat = Math.min(1, c.flat + dt / .05); const f = c.flat; c.mesh.position.y = .0245 * (1 - .84 * f) + Math.abs(Math.sin(P.t * 31)) * c.wob * .02; c.mesh.rotation.set(Math.sin(P.t * 23) * c.wob, c.a + Math.sin(P.t * 27) * c.wob * .5, 0); c.mesh.scale.set(1 + .30 * f, 1 - .84 * f, 1 + 1.35 * f) } })
}

export default {
  n: 4, title: 'The Box', prize: 'the Box', steal: 'Steal the Box.', dir: 'n4/', glass: false, moon: MOON, coda: 3300, step: .13,
  look: { paper: [[.060, .026, .098], [.125, .066, .165]], dark: [.85, .52, 1.5], pale: [.98, .94, .86], vein: .8, shine: .9, tint: { 16: [.90, .56, .15], 4: [.82, .52, .19] } },
  goals: { drip: ['The Sprinkler', 'Tested daily.'], west: ['The Doorman', 'You must be this tall.'], short: ['The Armour', 'Empty. They checked.'], knight: ['The Doorman', 'Stand up straight.'], east: ['Gifts for a Cat', 'Do not wake the vacuum.'], belly: ['The Dragon', 'It has eaten.'], box: ['The Box', 'The best one.'], escape: ['The Great Mortar', 'Not loaded. They think.'] },
  start: { phase: 'drip', pos: [TAP.x, 2.4, TAP.z], cam: [.18, .24], look: [TAP.x, .3, TAP.z] },
  vac: { home: [-3.1, 1.6], c: [ARMOUR.x, 0], r: 1.55, dock: [-1.95, 3.62], west: true, drop: [-1.95, 3.35] }, treats: L => L.treats, prices: { dragon: ['The Dragon', 80000] },
  props(P) {
    P.L.guard ||= { path: [[POST.x, -POST.z]] }; makePuffs(P); makeSuits(P); makeDoors(P); makeCukes(P); makeGuard(P); makeDragon(P); makeBox(P); makeCannon(P); makeSky(P)
    P.lineEnd = V3(-.272, 1.5, 1.42); P.line = beamLine(P, MARK, P.lineEnd.clone(), .011); const m = lit(P.kit, { uGlowC: { value: V3(2.6, .10, .08) } }); P.mesh(new Solid().box(.026, .070, .050, BLACK, .35, .3, { at: [-.274, 1.5, 1.42] }).ball(.011, [1, .1, .1], .2, 0, { at: [-.288, 1.5, 1.415], glow: 1 }).geo(), P.eyeMat = m); P.relight(m, V3(-.5, 1.5, 1.2))
    for (const s of P.L.signs.slice(1)) P.world.posts.push({ x: s.x, z: -s.y, r: .018, thin: .0125, y0: 0, y1: 1.25, foot: [[.173, 0], [.15, .012], [.13, .022], [.05, .034], [.017, .05], [.0125, .08]], tag: 'sign' })
  },
  use,

  reset(g) {
    const P = g.props, o = g.goo, W = g.world, s = o.x, S = P.suit; g.todo = []; use(g, null); P.calm(); sleep(P); newBox(P); newCannon(P); Object.assign(g, { B: null, inBox: 0, sat: 0, satK: 0, satLast: 0, sky: 0, fooled: 0, tight: false }); Object.assign(P.doors, { a: 0, goal: 0 }); G.uMoonD.value.set(...MOON).normalize(); for (const c of P.cukes) c.cool = c.wob = c.flat = 0; P.vacBody.rotation.set(0, 0, 0); P.vacBody.position.set(0, 0, 0)
    Object.assign(S, { ...ARMOUR, yaw: 0, heap: null, helmet: false }); Object.assign(S.J, { hip: [0, 0], knee: [0, 0], arm: [0, 0], out: [.03, .03], elbow: [.18, .18], lean: 0, roll: 0, twist: 0 }); S.pose(); S.light(1); W.posts = W.posts.filter(q => q.tag !== 'armour'); P.armourPost = { x: ARMOUR.x, z: ARMOUR.z, r: .20, thin: .001, y0: .12, y1: 1.6, tag: 'armour' }; W.posts.push(P.armourPost); if (!W.boxes.some(b => b.tag === 'armoured')) P.armourBox = W.box(ARMOUR.x - .19, ARMOUR.x + .19, .12, 1.5, -.27, .27, 'armoured', 'solid'); P.armourBox.on = true; showJelly(P, 0, 1)
    Object.assign(P.guard, { x: POST.x, z: POST.z, yaw: PI, v: 0, mode: 'door', t: 0, seen: 0, rest: 0, face: 'calm', aim: 0, tilt: 0, look: 0, beam: 0, late: 0, cool: 0, k: 0, nod: 0 }); Object.assign(g, { K: null, fill: 0, aimS: false, aimB: false, belly: false, wide: 0, turned: false, sealed: false, spin: 0, whirlT: 0, pipe: [], out: 0, squashed: 0, denied: 0, gapSaid: false, swirl: 0, swirlV: 1, last: 0, passed: false, draught: 0, shotT: 0, wave: 0 })
    // a third of him is hanging out of the sprinkler already
    const M = 860, R = this.drop(M), D = g.drop = { fell: false, t: 0, C: V3(TAP.x, TAP.y - R * 1.30, TAP.z), was: V3(), R, land: -1 }; g.form = 'liquid'; g.L = g.wet = g.cat.liquid = g.cat.wet = 1; g.soaked = true; o.v.fill(0); o.inJar.fill(0); o.pace = 1; o.thick = 0; for (let i = 0; i < o.n; i++) { const a = i * 3; if (i < M) { const y = 1 - (i + .5) * 2 / M, r = R * .98 * Math.cbrt((i * .618034) % 1), t = i * 2.39996, k = Math.sqrt(1 - y * y); s[a] = D.C.x + r * k * Math.cos(t); s[a + 1] = D.C.y + r * y; s[a + 2] = D.C.z + r * k * Math.sin(t); o.state[i] = 0 } else { s[a] = TAP.x; s[a + 1] = TAP.y + .05; s[a + 2] = TAP.z; o.state[i] = 3 } } o.p.set(s); g.yaw = 0; D.was.copy(D.C); for (let k = 0; k < 90; k++) { this.hang(g, 1 / 90, false); o.step(1 / 90, W, true) } o.finish(1); g.headP = null; g.pos.set(TAP.x, 2.4, TAP.z)
  },
  drop: n => Math.cbrt(n * 4.6e-6 / 4.95),   // how wide a hanging drop of so many droplets is
  locked: g => g.phase === 'drip',

  // ---- a drop on a sprinkler
  hang(g, dt, open) {
    const o = g.goo, D = g.drop, q = this.q, n = o.n, s = o.x, t = g.props.t; o.pull = D.fell ? .5 : 0; o.move.x = o.move.z = 0; if (D.fell) { o.guide = null; return } let free = 0; for (let i = 0; i < n; i++) if (!o.state[i]) free++; if (open && free < n) { g.lead = (g.lead || 0) + 1150 * dt; let k = Math.floor(g.lead); g.lead -= k; for (let i = 0; i < n && k > 0; i++) if (o.state[i] === 3) { const a = i * 3, r = Math.sqrt((i * .618) % 1) * .017, e = i * 2.4; s[a] = TAP.x + r * Math.cos(e); s[a + 1] = TAP.y - .010 - k * .0007; s[a + 2] = TAP.z + r * Math.sin(e); o.p.set(s.subarray(a, a + 3), a); o.v[a] = o.v[a + 2] = 0; o.v[a + 1] = -.7; o.state[i] = 0; k-- } if (g.sound.every('glug', .15)) g.sound.play('glug') }
    const full = free / n, R = D.R += (this.drop(free) - D.R) * ease(9, dt), sag = 1.30 + .55 * smooth(.80, 1, full) * smooth(0, .34, D.t); D.was.copy(D.C); D.C.set(TAP.x + Math.sin(t * 1.35) * .010, TAP.y - R * sag + Math.sin(t * 2.3) * .006, TAP.z + Math.cos(t * 1.1) * .008); const vx = (D.C.x - D.was.x) / dt, vy = clamp((D.C.y - D.was.y) / dt, -1.6, .5), vz = (D.C.z - D.was.z) / dt; if (free >= n) D.t += dt; const neck = mix(.024, .004, smooth(.12, .34, D.t)), hi = sag
    o.guide = (x, y, z, i) => { const u = x - D.C.x, v = y - D.C.y, w = z - D.C.z, h = v / R, hold = (i * .618034) % 1, r = Math.hypot(u, w) + 1e-5, m = h < .28 ? R * Math.sqrt(Math.max(.0004, 1 - h * h)) : mix(R * .96, neck, smooth(.28, hi * .94, h)), e = r > m ? (r - m) * 26 : 0; q[0] = vx - u / r * e; q[2] = vz - w / r * e; q[1] = vy + (h < -1 ? (-1 - h) * R * 26 : 0) - (y > TAP.y - .012 ? 1.5 : 0); q[3] = 11; q[4] = .86; if (hold < .13 && D.t < .26) { q[1] = vy + clamp((mix(.34, hi * .97, hold / .13) * R - v) * 13, -1.2, 1.2); q[4] = 1 } return q }
    if (D.t > .36) { D.fell = true; D.t0 = 0; o.guide = null; g.sound.play('pop') }
  },
  q: [0, 0, 0, 0, 0],

  // ---- as a cat
  solid(g, dt, dir) {
    const P = g.props, p = g.pos, v = g.vel, S = g.sound; P.eyeX = p.x; if (g.boing) g.slowTo = Math.abs(v.y) < 1.1 && !g.fishOn ? .34 : 1; else if (g.slowTo === .34) g.slowTo = 1
    if (g.phase === 'box' && !g.tight && g.grounded && p.y > .7 && Math.hypot(p.x - SEAT.x, p.z) < .42) { g.tight = true; g.ui.pop('Too small', 'He disagrees.', '') }
    if (g.mode !== 'play' || g.L > .45 || g.zapT > .6) return; const f = [Math.cos(g.yaw), -Math.sin(g.yaw)]; for (const c of P.cukes) {
      if (c.flat || c.cool || p.y > .28) continue; const d = Math.min(Math.hypot(p.x + f[0] * .20 - c.x, p.z + f[1] * .20 - c.z) + .06, Math.hypot(p.x - c.x, p.z - c.z)); if (d > .33) continue
      v.y = 6.0; v.x = dir.x * 1.7; v.z = dir.z * 1.7; g.grounded = false; g.boing = true; g.boings++; g.riding = false; c.cool = .9; c.wob = 1; g.cat.puff = 1; g.cat.pupil = 1; g.crouch = 0; S.play('boing'); S.meow('yowl', .34); const [a, b] = OH[Math.min(g.boings, OH.length) - 1]; g.ui.pop(a, b, g.boings === 1 ? 'bad' : ''); if (g.photoK < 2) { g.snapT = .42; g.photoK = 1.5 } break
    }
  },
  melt(g) { const p = g.pos; g.aimS = ['west', 'short'].includes(g.phase) && Math.hypot(p.x - ARMOUR.x, p.z) < 1.25; g.aimB = g.phase === 'box' && Math.hypot(p.x - SEAT.x, p.z) < 1.25; g.sat = g.satK = g.satLast = 0; use(g, g.aimB ? g.props.boxV : null) },

  // ---- as a liquid
  flow(g, dt, dir, melt) {
    const o = g.goo, P = g.props, q = this.q, F = o.focus; P.eyeX = g.pos.x; if (g.phase === 'drip') return this.hang(g, dt, g.mode === 'play' && (melt || g.drop.t > 0 || g.out > .86)); if (g.belly) return whirl(g, dt, melt)
    if (g.inBox) { o.pull = 0; o.move.x = o.move.z = 0; o.light = .5; return }
    if (g.phase === 'box' && !g.aimB && Math.hypot(F.x - SEAT.x, F.z) < .85) { g.aimB = true; use(g, P.boxV) } if (g.aimB) return climb(g, q)
    if (!g.aimS && ['west', 'short'].includes(g.phase) && Math.hypot(F.x - ARMOUR.x, F.z) < .80) g.aimS = true
    if (g.aimS) {   // up on the plinth and in at the feet
      const e = .47; o.pull = 0; o.move.x = o.move.z = 0; o.guide = (x, y, z) => { const u = x - ARMOUR.x, w = z, m = Math.max(Math.abs(u), Math.abs(w)), s = w < 0 ? -1 : 1, a = .045 - u, b = .115 * s - w, l = Math.hypot(a, b) + 1e-5; q[3] = 12; if (m < e + .016 && y > .122) { q[0] = a / l * 1.9; q[2] = b / l * 1.9; q[1] = l < .075 ? 1.4 : 0; q[4] = l < .075 ? 1 : 0 } else if (m < e + .040) { q[0] = -u * 1.3; q[2] = -w * 1.3; q[1] = 1.9; q[4] = 1 } else { const d = Math.hypot(u, w); q[0] = -u / d * 2.5; q[2] = -w / d * 2.5; q[1] = 0; q[4] = 0 } return q }
    }
  }, 
  after(g, dt) {
    const o = g.goo, n = o.n, x = o.x, S = g.sound, P = g.props
    if (g.phase === 'drip') {
      const D = g.drop; let k = 0; for (let i = 0; i < n; i++) if (!o.state[i]) k++; g.out = k / n; if (D.fell && o.low < .05) { S.play('splat'); g.shake = .5; g.ui.pop('Raining cat', '', 'good'); const F = o.focus; for (let i = 0; i < n; i++) { const a = i * 3, u = x[a] - F.x, w = x[a + 2] - F.z, r = Math.hypot(u, w) + .01, e = Math.random(), sp = .8 + 2.1 * e * e; o.v[a] += u / r * sp; o.v[a + 2] += w / r * sp; if (e > .80) o.v[a + 1] = 1.0 + Math.random() * 1.7 } for (let i = 0; i < 9; i++) P.puff({ x: F.x + Math.cos(i * .7) * .12, y: .05, z: F.z + Math.sin(i * .7) * .12, vx: Math.cos(i * .7) * 1.2, vz: Math.sin(i * .7) * 1.2, size: .10, grow: .22, life: .7, a: .10, col: [.5, .30, .12] }); D.land = P.t; g.setPhase('west'); g.meltT = 0; g.headOff = null; g.landed = false; later(g, .8, () => S.meow('mrrp', .3)) } return }
    if (g.belly && g.spun > 2.2) { g.reform({ x: 0, z: 0, n: 0 }, 0); return true }   // he was told to let go
    if (g.aimB && !g.inBox) filled(g, dt)
    if (g.aimS) {   // one leg after the other
      let k = 0; const was = g.fill; for (let i = 0; i < n; i++) { if (o.state[i] === 3) { k++; continue } const a = i * 3, u = x[a] - ARMOUR.x - .045, w = Math.abs(x[a + 2]) - .115; if (x[a + 1] > .115 && u * u + w * w < .0058 && k < was * n + 1500 * dt + 2) { o.state[i] = 3; k++ } } g.fill = k / n; if (g.fill > .02) g.fillT = (g.fillT || 0) + dt; else g.fillT = 0; if (g.fill > .03 && S.every('glug', .12)) S.play('glug')
      GAPS.forEach(([, , at], i) => { if (was < at && g.fill >= at) { S.play('clank', .55 + .3 * Math.random()); g.jolt = { k: i, t: P.t, a: .30 } } }); g.last = g.fill > was + .0005 ? 0 : (g.last || 0) + dt; if (g.fill > .97 || g.fill > .80 && g.last > .16 || g.fillT > 2.6) { o.state.fill(3); this.rise(g); return true }
    }
  },
  stuck: g => g.phase === 'drip' || g.aimS && g.fill > .04 || g.belly && !(g.spin > .55) || g.inBox > 0 || g.aimB && g.goo.jarCount > g.goo.n * .06,
  reform(g, dir, inJar) { g.aimS = g.aimB = false; if (g.belly) return burst(g); use(g, null); return false },
  puzzle(g, dt) { if (g.inBox && !g.B) reveal(g, dt) },

  // ---- as a knight
  rise(g) {
    const P = g.props, S = g.sound; P.world.posts = P.world.posts.filter(q => q.tag !== 'armour'); P.armourBox.on = false; g.form = 'inside'; g.fill = 1; g.aimS = false; g.K = { x: ARMOUR.x, y: ARMOUR.y, z: ARMOUR.z, yaw: 0, v: 0, w: 0, ph: 0, step: 0, fall: 0, t: 0, st: 0, px: 0, pz: 0, look: 0, sway: V3(), lag: null, held: false }; g.setPhase('knight'); g.L = 1; later(g, .40, () => { S.play('pop'); S.play('clank', 1); g.ui.pop('Sir Spillalot', '', 'gold'); g.shake = .3; g.snapT = .75; g.photoK = Math.max(g.photoK, 3) }); later(g, .95, () => S.meow('smug', .4))
  },
  inside(g, dt, dir, melt) { if (g.K) this.knight(g, dt, dir, melt); else if (g.sky) orbit(g, dt); else if (g.B.in) load(g, dt); else { hop(g, dt, dir); if (dir.n > .1) g.stood = true; if (g.mode === 'play' && near(g.B)) enter(g) } },
  knight(g, dt, dir, melt) {
    const P = g.props, K = g.K, S = P.suit, J = S.J, W = g.world, A = g.sound, t = P.t; K.t += dt; P.eyeX = K.x; const ready = K.t > 1.15 && !K.held && !K.empty, n = ready ? dir.n : 0, da = n > .1 ? wrap(Math.atan2(-dir.z, dir.x) - K.yaw) : K.held && !K.empty ? wrap((K.aim || 0) - K.yaw) : 0, fear = K.fear || 0; K.w += (clamp(da * 3.6, -2.9, 2.9) - K.w) * ease(9, dt); K.yaw += K.w * dt; const go = 1.55 * n * Math.max(0, 1 - Math.abs(da) / 1.25) * (K.st ? .3 : 1); K.v += (go - K.v) * ease(go > K.v ? 3.6 : 7, dt)
    const vx = Math.cos(K.yaw) * K.v + K.px, vz = -Math.sin(K.yaw) * K.v + K.pz, p = { x: K.x + vx * dt, y: K.y, z: K.z + vz * dt }; if (W.push(p, .29, 1.5, .13)) K.v *= Math.exp(-dt * 5); g.vel.set((p.x - K.x) / Math.max(dt, .004), 0, (p.z - K.z) / Math.max(dt, .004)); K.x = p.x; K.z = p.z; const f = W.ground(K.x, K.z, .08, K.y + .135).y; if (K.y > f + .002) { K.fall += 9.8 * dt; K.y = Math.max(f, K.y - K.fall * dt); if (K.y === f) { if (K.fall > .5) { A.play('stomp', .6); g.shake = Math.max(g.shake, .25) } K.fall = 0 } } else { K.y = f; K.fall = 0 }
    // the walk: one leg swings while the other carries him, everything clanks
    const k = clamp(K.v / 1.55), slide = Math.hypot(K.px, K.pz); K.ph += dt * K.v * 2 * PI / 1.12; const s = Math.floor((K.ph - PI / 2) / PI); if (s > K.step && k > .12) { const i = s & 1 ? 1 : 0; this.foot(g, S.at['ankle' + i], .55 + .25 * k) } K.step = s
    if (g.buf > 0 && ready && !K.st) { K.st = .001; g.buf = 0 } let lift = 0; if (K.st) { const was = K.st; K.st += dt; lift = smooth(0, .24, K.st) * (1 - smooth(.27, .33, K.st)); if (was < .33 && K.st >= .33) this.foot(g, S.at.ankle1, 1.6) ; if (K.st > .62) K.st = 0 }
    const wake = smooth(.30, .55, K.t) * (1 - smooth(.85, 1.25, K.t)), e = ease(20, dt), to = (a, i, v) => { a[i] += (v - a[i]) * e }, shiver = (wake + fear * .5) * .05 * Math.sin(t * 47); for (const i of [0, 1]) { const q = K.ph + i * PI, sw = Math.max(0, Math.cos(q)), side = i ? 1 : -1; to(J.hip, i, k * .47 * Math.sin(q) + .04 + (i ? 1.15 * lift : 0) + (i ? 1 : -1) * fear * .16); to(J.knee, i, -(.06 + .95 * k * sw + (i ? 1.50 * lift : 0) + (i ? 0 : .10 * lift)) - fear * .16); to(J.arm, i, -k * .42 * Math.sin(q) + .10 * wake + fear * (1.15 + .10 * Math.sin(t * 31 + i * 2))); to(J.out, i, .07 + .05 * k + 1.15 * wake + .45 * lift + slide * .3); to(J.elbow, i, .30 + .16 * k - .10 * k * Math.sin(q) + .55 * wake + fear * .45) }
    const b = e * .6; J.roll += (k * .060 * Math.sin(K.ph + .5) + .014 * Math.sin(t * 1.6) * (1 - k) + shiver - J.roll) * b; J.twist += (k * .17 * Math.sin(K.ph) - J.twist) * b; J.lean += (-.05 * k + .10 * lift - fear * .13 + slide * .30 + .020 * Math.sin(t * 2.1) + (K.st > .3 ? -.12 : 0) - J.lean) * b; Object.assign(S, { x: K.x, y: K.y, z: K.z, yaw: K.yaw }); S.pose(); P.relight(S.m, V3(K.x, K.y + 1.1, K.z), ease(6, dt)); g.pos.set(K.x, K.y, K.z); g.yaw = K.yaw; showJelly(P, K.empty ? 0 : K.sk ? 1 - K.sk : 1, dt); P.suit.fall(dt, (v, b) => this.clatter(g, v))
    if (K.sk) this.stream(g, dt); else this.collar(g, dt)
    for (const c of P.cukes) if (!c.flat) for (const i of [0, 1]) { const a = S.at['ankle' + i]; if (a.y - K.y < .16 && Math.hypot(a.x + Math.cos(K.yaw) * .07 - c.x, a.z - Math.sin(K.yaw) * .07 - c.z) < .19) this.squash(g, c) }
    const v = P.vac; if (v.mode !== 'stuck' && Math.hypot(v.x - K.x, v.z - K.z) < .50 && K.t > 1.2) { const dx = v.x - K.x, dz = v.z - K.z, l = Math.hypot(dx, dz) || 1; v.mode = 'stuck'; K.kicked = [dx / l, dz / l, K.x, K.z]; v.kick = [dx / l * 3.4, dz / l * 3.4]; v.flip = .001; A.play('bonk', 1.4); A.play('clank', 1); A.play('deny'); g.ui.pop('Revenge', '', 'good'); g.shake = .35 }
  },
  foot(g, a, k) {   // a steel shoe comes down
    const P = g.props; g.sound.play('stomp', k); g.shake = Math.max(g.shake, .20 * k); for (let i = 0; i < (k > 1 ? 14 : 4); i++) { const e = Math.random() * 6.283, r = k > 1 ? 1.5 : .5; P.puff({ x: a.x + Math.cos(e) * .08, y: g.K.y + .03, z: a.z + Math.sin(e) * .08, vx: Math.cos(e) * r, vz: Math.sin(e) * r, size: .05, grow: .16 * k, life: .8, a: .13 * k }) } if (k < 1) return
    g.stomped = P.t; for (const v of P.vases) { const dx = v.p.x - a.x, dz = v.p.z - a.z, d = Math.hypot(dx, dz); if (v.state === 'sit' && d < 2.4) { v.wob = .2; if (d < 1.5) { v.v.x += dx / d * 1.9 * (1.7 - d); v.v.z += dz / d * 1.9 * (1.7 - d) } } } for (const c of P.cukes) if (!c.flat) { const d = Math.hypot(c.x - a.x, c.z - a.z); if (d < .55) this.squash(g, c); else if (d < 2.5) c.wob = 1 }
  },
  squash(g, c) { const P = g.props; c.flat = .001; g.squashed++; g.sound.play('crunch'); for (let i = 0; i < 8; i++) { const e = i * .8; P.puff({ x: c.x, y: .04, z: c.z, vx: Math.cos(e) * 1.6, vy: .8, vz: Math.sin(e) * 1.6, size: .03, grow: .10, life: .5, a: .30, col: [.10, .24, .05] }) } if (g.squashed === 1) g.ui.pop('Revenge', 'It was only a vegetable.', 'good') },
  collar(g, dt) {   // what will not fit slops about in the neck ring
    const o = g.goo, K = g.K, S = g.props.suit, n = K.empty ? 0 : 250; if (!K.lag) K.lag = [g.vel.x, g.vel.z, 0, 0]; const L = K.lag, c = Math.cos(K.yaw), s = -Math.sin(K.yaw), ax = (g.vel.x - L[0]) / Math.max(dt, .004), az = (g.vel.z - L[1]) / Math.max(dt, .004); L[0] = g.vel.x; L[1] = g.vel.z; K.sway.x += (clamp(-ax, -9, 9) * .030 - K.sway.x * 90 * dt - K.sway.z * 0) * dt * 6; K.sway.z += (clamp(-az, -9, 9) * .030 - K.sway.z * 90 * dt) * dt * 6; K.sway.multiplyScalar(Math.exp(-dt * 5)); const up = smooth(.40, .62, K.t)
    for (let i = 0; i < o.n; i++) { if (i >= n) { o.state[i] = 3; continue } const a = i * 3, r = Math.sqrt((i + .5) / n), e = i * 2.39996, h = (i * .7548776662) % 1, y = 1.452 + h * (.070 - .030 * r * r) * up + Math.sin(g.props.t * 5 + e) * .0015, q = on(S.chest, [r * .063 * Math.cos(e), y, r * .063 * Math.sin(e)]), m = h * h * 1.2; o.x[a] = q.x + K.sway.x * m; o.x[a + 1] = q.y; o.x[a + 2] = q.z + K.sway.z * m; o.state[i] = 0; o.inJar[i] = 0; o.ground[i] = 0 } if (n) { o.findPairs(); o.finish(dt) } else { o.focus.x = K.x; o.focus.y = 1.2; o.focus.z = K.z }
  },
  stream(g, dt) {   // out through the neck and into the Dragon, body first. His face holds on as long as it can
    const o = g.goo, K = g.K, D = g.props.dragon, n = o.n, x = o.x, t = g.props.t, s = K.empty ? 2 : K.sk, A = on(g.props.suit.chest, [0, 1.485, 0]), M = D.mouth, f = D.f, B = A.clone().add(V3(0, .17, 0)), C = M.clone().addScaledVector(f, .20); K.bez = (e, q) => { const r = 1 - e, a = r * r * r, b = 3 * r * r * e, c = 3 * r * e * e, d = e * e * e; return q.set(A.x * a + B.x * b + C.x * c + M.x * d, A.y * a + B.y * b + C.y * c + M.y * d, A.z * a + B.z * b + C.z * c + M.z * d) }
    const pt = Array.from({ length: 25 }, (_, i) => K.bez(i / 24, V3())), S1 = [], S2 = [], T0 = V3(), Z = V3(0, 0, 1); for (let i = 0; i < 25; i++) { T0.copy(pt[Math.min(24, i + 1)]).sub(pt[Math.max(0, i - 1)]).normalize(); S1.push(V3().crossVectors(T0, Z).normalize()); S2.push(V3().crossVectors(T0, S1[i])) }
    for (let i = 0; i < n; i++) { const a = i * 3, q = (i >= 250 ? i - 250 : n - 250 + i) / n, u = (s * 1.36 - q) / .36; if (u >= 1 || u <= 0 && i >= 250) { o.state[i] = 3; continue } o.state[i] = 0; o.inJar[i] = 0; o.ground[i] = 0; if (u <= 0) { const r = Math.sqrt((i + .5) / 250), e = i * 2.39996, h = (i * .7548776662) % 1, p = on(g.props.suit.chest, [r * .063 * Math.cos(e), 1.452 + h * (.080 - .03 * r * r) + Math.sin(t * 40 + e) * .003, r * .063 * Math.sin(e)]); x[a] = p.x; x[a + 1] = p.y; x[a + 2] = p.z; continue }
      const e = Math.pow(u, 1.25), k = e * 24, j = Math.min(23, k | 0), w = k - j, R = mix(.066, .056, e) * (1 - .44 * Math.sin(PI * e)) * Math.sqrt((i * .618034) % 1), c = i * 2.39996 + e * 6 + t * 9, wob = Math.sin(t * 27 - e * 9) * .014 * Math.sin(PI * e), cs = R * Math.cos(c) + wob, sn = R * Math.sin(c); x[a] = mix(pt[j].x, pt[j + 1].x, w) + S1[j].x * cs + S2[j].x * sn; x[a + 1] = mix(pt[j].y, pt[j + 1].y, w) + S1[j].y * cs + S2[j].y * sn; x[a + 2] = mix(pt[j].z, pt[j + 1].z, w) + S1[j].z * cs + S2[j].z * sn } if (s < 1) { o.findPairs(); o.finish(dt) } else { o.focus.x = K.x; o.focus.y = 1.2; o.focus.z = K.z }
  },
  clatter(g, v) { if (g.sound.every('clatter', .05)) g.sound.play('clank', clamp(v / 4, .2, 1.1)) },
  // ---- the doorman. He has one rule
  doorman(g, dt) {
    const P = g.props, o = P.guard, p = g.pos, K = g.K, S = g.sound, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), U = P.line.u, on = U.uCol.value; o.t += dt; o.cool = Math.max(0, (o.cool || 0) - dt); o.beam = 0; o.v = 0
    const e = ease(7, dt), see = d < 3.3 && p.x < .4 && g.mode === 'play' && g.phase !== 'drip'; o.look += ((see ? clamp(wrap(Math.atan2(-dz, dx) - o.yaw), -1.35, 1.35) : Math.sin(P.t * .5) * .35) - o.look) * e; o.nod = (o.nod || 0) + ((o.bow > 0 ? -.55 : see ? (K ? .16 : -.34 * smooth(2.6, 1, d)) : 0) - (o.nod || 0)) * e; o.bow = Math.max(0, (o.bow || 0) - dt)
    const front = p.x > -2.05 && p.x < -.05 && Math.abs(p.z) < 1.30 && g.mode === 'play'; let block = 0; const B = P.lineEnd; if (K) { const ax = MARK.x, az = MARK.z, lx = B.x - ax, lz = B.z - az, l = Math.hypot(lx, lz), q = ((K.x - ax) * lx + (K.z - az) * lz) / l, r = Math.abs((K.x - ax) * lz - (K.z - az) * lx) / l; if (r < .13 && q > 0 && q < l) block = (q - Math.sqrt(.0169 - r * r)) / l } U.uB.value.copy(block ? MARK.clone().lerp(B, block) : B)
    if (K && o.mode === 'no') { o.mode = 'door'; o.cool = 0 }
    if (o.mode === 'door') { o.face = 'calm'
      if (front && !K && g.form === 'solid' && g.L < .3 && g.grounded && !o.cool) { o.mode = 'no'; o.t = 0; o.said = 0; S.play('hmm') } else if (front && g.form === 'liquid' && g.goo.focus.x > -.55 && !g.gapSaid && g.meltT > .5) { g.gapSaid = true; S.play('deny'); g.ui.pop('No gap', 'They have learned.', 'bad'); o.mode = 'no'; o.t = .6; o.said = 1 }
      if (K && K.t > 1.2 && (block || K.x > -.95 && Math.abs(K.z) < 1)) { o.mode = 'check'; o.t = 0; o.said = 0; K.held = true; K.aim = 0 }
    } else if (o.mode === 'no') { o.face = o.t < .62 ? 'tall' : 'no'; if (o.t > .62 && !o.said) { o.said = 1; S.play('deny'); const L = [['Too short', 'You must be this tall.'], ['Still too short', 'He measured again.'], ['Nice try', 'Tiptoes do not count.']][Math.min(2, g.denied++)]; g.ui.pop(L[0], L[1], 'bad'); if (g.phase === 'west') g.setPhase('short') } if (o.t > 2.1) { o.mode = 'door'; o.cool = 3.5 }
    } else if (o.mode === 'check') { o.face = 'tall'; const k = Math.floor(o.t / .30); if (k > o.said && k < 4) { o.said = k; S.play('beep') } on.set(1, .05 + .35 * (o.t % .3 < .15), .05); if (o.t > 1.25) { o.mode = 'open'; o.t = 0; o.bow = .9; P.doors.goal = 1; S.play('welcome'); S.play('hinge'); on.set(.10, 1, .25); g.ui.pop('Welcome, sir', '', 'good'); g.setPhase('east') }
    } else if (o.mode === 'open') { o.face = o.t < 2.4 ? 'sir' : 'happy'; U.uK.value = Math.max(0, 1 - o.t / 1.2); if (K && o.t > .55 && K.held && P.dragon.mode === 'sleep') K.held = false } if (o.mode !== 'open' && o.mode !== 'check') { on.set(1, .05, .05); U.uK.value = 1 }
  },
  pushers(g) { const K = g.K, B = g.B; if (B) return B.in ? [] : [{ x: B.x, z: B.z, y: B.y, h: .24, r: .13, vx: B.vx, vz: B.vz }]; return K && !K.empty ? [{ x: K.x, z: K.z, y: K.y, h: 1.5, r: .27, vx: g.vel.x, vz: g.vel.z }] : [] },
  triggers() {},
  frame(g, dt) {
    const P = g.props; tick(g, dt); if (g.phase !== 'escape' && g.phase !== 'end') this.doorman(g, dt); else warden(g, dt); runDragon(g, dt); const v = P.vac; if (v.flip) { v.flip += dt; v.x += v.kick[0] * dt; v.z += v.kick[1] * dt; const p = { x: v.x, y: 0, z: v.z }; if (P.world.push(p, .175, .09, .005)) { v.kick[0] *= -.5; v.kick[1] *= -.5; if (Math.hypot(...v.kick) > .5) g.sound.play('bonk') } v.x = p.x; v.z = p.z; const k = Math.exp(-dt * (v.flip > .45 ? 2.6 : .4)); v.kick[0] *= k; v.kick[1] *= k; v.yaw += dt * 9 * Math.exp(-v.flip * 1.2); const a = Math.min(1, v.flip / .42); P.vacBody.rotation.x = smooth(0, 1, a) * PI; P.vacBody.position.y = .105 * smooth(0, 1, a) + Math.sin(a * PI) * .30 }
    if (!g.K && !P.suit.heap) { const S = P.suit, j = g.jolt, J = S.J; if (g.fill > 0) { const r = j ? Math.exp(-(P.t - j.t) * 7) * j.a * Math.sin((P.t - j.t) * 38) : 0, k = j?.k ?? 0; J.hip[k & 1] = .05 * r; J.knee[k & 1] = -Math.abs(r) * .8; J.roll = r * .10; J.out[k & 1] = .03 + Math.abs(r) * (k > 6 ? 1.1 : .25); J.elbow[k & 1] = .18 + Math.abs(r) * (k > 6 ? 1.6 : .2); S.pose() } showJelly(P, g.fill, dt) }
    if (!g.K) P.suit.fall(dt, (v, b) => this.clatter(g, v))
  },
  finish() {},

  // ---- where his face goes
  shine: g => g.phase === 'drip' ? .004 : .0006,
  head(g, f, t, dt) {
    const o = g.goo, cam = g.frame.cam.position
    if (g.phase === 'drip') { const D = g.drop, C = D.fell ? o.focus : D.C, a = Math.atan2(cam.z - C.z, cam.x - C.x), n = [Math.cos(a), Math.sin(a)], r = D.R - (D.fell ? .062 : .050), v = D.fell ? clamp(o.v[1] * -.05, 0, .35) : 0; return { x: C.x + n[0] * r, y: C.y + (D.fell ? .0 : -.004), z: C.z + n[1] * r, yaw: Math.atan2(-n[1], n[0]), pitch: D.fell ? .28 : .04 + .03 * Math.sin(t * 1.4), roll: Math.sin(t * 1.35) * .07, press: [1, 1 + v, 1 - v * .4], quick: true, calm: true, flat: 1, width: .036 } }
    if (g.phase !== 'drip' && g.aimS && g.fill > .03) {   // into a boot with his face, and he is gone
      const k = smooth(.03, .42, g.fill), s = mix(.92, .42, k), H = g.bootH || (g.bootH = [...(g.headP || [ARMOUR.x - .3, .2, 0])]); if (g.fill < .60) { const e = ease(9, dt); H[0] += (ARMOUR.x - .035 - H[0]) * e; H[1] += (mix(.205, .150, k) - H[1]) * e; H[2] += (.115 - H[2]) * e } const c = Math.atan2(cam.z - H[2], cam.x - H[0]), out = g.fill > .55 ? .1 : s; return { x: H[0], y: H[1] + Math.sin(t * 40) * .003, z: H[2], yaw: Math.atan2(-Math.sin(c), Math.cos(c)), pitch: .05, roll: Math.sin(t * 23) * .16, press: [out, out * 1.15, out], quick: true, calm: true, flat: 1, width: .03 }
    } g.bootH = null
    if (g.B) return g.B.in || g.sky ? airFace(g, cam) : peek(g, cam); if (g.inBox) return cubeFace(g, dt)
    if (g.belly) return g.props.dragon.gone > .30 ? dizzy(g, dt, cam) : { x: BIN.x, y: .8, z: 0, press: [.1, .1, .1], quick: true, calm: true, flat: 1, width: .01 }
    if (g.K && g.K.sk) {   // hanging on by the neck ring
      const K = g.K, s = K.empty ? 2 : K.sk, D = g.props.dragon, e = clamp((s - .60) / .30), q = K.bez ? K.bez(Math.pow(e, 1.3), V3()) : V3(K.x, 1.55, K.z), h = smooth(.60, .40, s), c = Math.atan2(cam.z - q.z, cam.x - q.x), k = s > .93 ? .1 : mix(1, .62, e); q.y += .055 * (1 - e); q.addScaledVector(V3(D.mouth.x - q.x, 0, D.mouth.z - q.z), .10 * smooth(0, .5, s) * (1 - e)); return { x: q.x + Math.sin(t * 53) * .004, y: q.y + Math.sin(t * 47) * .004, z: q.z, yaw: Math.atan2(-Math.sin(c), Math.cos(c)) + .25 * h, pitch: .10 + .4 * e, roll: Math.sin(t * 31) * .10 + e * 2.6, press: [k * mix(1.05, 1.3, e), k * mix(1, .85, e), k * mix(1 + .35 * smooth(0, .5, s), 1, e)], quick: true, calm: true, flat: 1, width: .040 * k }
    }
    if (g.K) { const K = g.K, up = smooth(.40, .54, K.t), over = Math.sin(clamp((K.t - .40) / .6) * PI * 3) * .022 * (1 - smooth(.5, 1.2, K.t)), q = on(g.props.suit.chest, [.012, 1.548 + (up - 1) * .12 + over, 0]), s = mix(.30, 1, up), look = K.look += ((K.t < 1.3 ? .9 * Math.sin((K.t - .55) * 7) * smooth(.55, .7, K.t) : clamp(K.w * .16, -.5, .5) + .35 * Math.sin(t * .8) * (1 - clamp(K.v))) - K.look) * ease(9, dt); return { x: q.x + K.sway.x, y: q.y, z: q.z + K.sway.z, level: q.y - .040, yaw: K.yaw + look, pitch: .06 + g.props.suit.J.lean * .5, roll: g.props.suit.J.roll * 1.4 + K.sway.z * 2, press: [s, s * (1 + over * 4), s], quick: true, calm: true, flat: 1, width: .046 } }
    return null
  },
  gaze(g) { if (g.inBox && !g.B) { const c = g.frame.cam.position; return { x: c.x, y: c.y, z: c.z, first: true } } if (g.phase === 'drip') { const c = g.frame.cam.position; return g.drop.fell ? { x: TAP.x, y: 0, z: TAP.z, first: true } : { x: c.x, y: c.y, z: c.z, first: true } } if (g.B) { const F = g.props.fuse, a = g.props.spark.uAt.value; if (g.B.in && F.k > 0 && !g.sky) return { x: a.x, y: a.y, z: a.z, first: true }; g.wide = g.B.stun ? .5 : 0; const y = g.B.yaw, c = g.frame.cam.position; return g.B.in || g.sky ? { x: c.x, y: c.y, z: c.z, first: true } : { x: g.B.x + Math.cos(y) * 3, y: g.B.y + .2, z: g.B.z - Math.sin(y) * 3, first: true } } if (g.K) { g.wide = g.K.t < 1.2 ? .5 : 0; const y = g.K.yaw; return { x: g.K.x + Math.cos(y) * 4, y: 1.1, z: g.K.z - Math.sin(y) * 4, first: true } } g.wide = g.boing ? .5 : 0; return null },
  view: g => g.K ? { y: g.K.y + 1.10, k: 2.02 } : g.B ? { y: g.B.y + .26, k: 1.16 } : g.aimB ? { y: .92, k: 1.35 } : g.belly ? { y: .64, k: .95 } : g.aimS && g.fill > .02 ? { y: .95, k: 1.85 } : null,
  opening(g, push, t, asp) {   // a sprinkler with a face
    const D = g.drop, fall = D.fell ? smooth(0, .75, (g.fallT = (g.fallT || 0) + g.stepT)) : (g.fallT = 0), y = mix(TAP.y - .13, .10, fall * fall), wide = smooth(1, 1.5, asp) * (1 - push); return { eye: V3(TAP.x + mix(1.02, 1.18, push) + Math.sin(t * .23) * .03, mix(TAP.y - .20 + Math.sin(t * .31) * .012, .62, fall), TAP.z - mix(.62, .52, push)), at: V3(TAP.x, y, TAP.z).add(V3(.10 * wide, -.05 * wide, .25 * wide)), fov: (asp < .8 ? 52 : 38) + 14 * fall }
  },
  photo: g => g.sky ? { eye: [40, 10, 0], at: [60, 10.30, 0], fov: 25 } : null,
  shot(g, asp) {
    const P = g.props, D = P.dragon, K = g.K, thin = asp < .8 ? 15 : 0, m = D.mode
    if (g.sky) return skyShot(g, thin); if (g.B?.in) return g.B.in.t > .10 ? loadShot(g, thin) : null; if (g.inBox && !g.B) return g.inBox > 1.0 ? { eye: V3(6.72, 1.16, .52), at: V3(SEAT.x + .02, .89, .02), fov: 35 + thin, cut: .001 } : null; if (g.aimB && g.sat > .02) return { eye: V3(6.55, 1.50, .92), at: V3(SEAT.x, .86, 0), fov: 44 + thin, cut: .5 }
    if (g.aimS && g.fill > .05 && g.form === 'liquid') return { eye: V3(ARMOUR.x + 1.50, 1.30, ARMOUR.z + 1.62), at: V3(ARMOUR.x, .92, 0), fov: 46 + thin, cut: .001 }
    if (K && K.t < 1.45 && K.t > 0) return { eye: V3(ARMOUR.x + 1.12, 1.58, ARMOUR.z + 1.22), at: V3(ARMOUR.x, 1.44, 0), fov: 46 + thin, cut: .001 }
    if (P.guard.mode === 'no' && g.denied < 2 && !K && P.guard.t < 1.75) return { eye: V3(-3.05, .86, -.12), at: V3(-.75, .74, .10), fov: 47 + thin, cut: .35 }
    if (K && P.vac.flip && P.vac.flip < .95 && K.kicked) { const [a, b, x, z] = K.kicked, v = P.vac; return { eye: V3(x + a * .75 + b * 1.75, .42, z + b * .75 - a * 1.75), at: V3(mix(x, v.x, .55), .42, mix(z, v.z, .55)), fov: 50 + thin, cut: .001 } }   // from the side, like a penalty
    if (K && m === 'wake') return { eye: V3(K.x - 1.25, 1.78, K.z - 1.05), at: V3(mix(K.x, D.p.x, .62), 1.38, mix(K.z, D.p.z, .5)), fov: 50 + thin, cut: .5 }
    if (K && ['hunt', 'suck', 'gulp'].includes(m)) { const x = (K.x + D.p.x) / 2; return { eye: V3(x - .12, 1.60, K.z - 1.62), at: V3(x + .05, 1.42, K.z), fov: 46 + thin, cut: .55 } }
    if (K && m === 'swallow') { const q = D.along ? D.along(clamp(D.bulge), V3()) : V3(4, 1.6, 0); g.watch ||= V3(3.4, 1.5, 0); g.watch.lerp(q, ease(5, g.stepT)); return { eye: V3(3.55, 1.50, -2.35), at: V3(mix(g.watch.x, K.x, .25), g.watch.y - .12, g.watch.z), fov: 50 + thin, cut: .5 } } g.watch = null
    if (g.belly) return { eye: V3(3.98, .86, .86), at: V3(BIN.x - .02, .66, -.04), fov: mix(44, 38, g.spin) + thin, cut: .6 }
    return null
  },
  hint(g) { const L = g.form === 'liquid', p = g.pos; if (g.phase === 'drip') return g.drop.fell || g.out > .99 ? '' : 'melt:Hold to drip'; if (g.K) return g.K.t > 1.2 && g.distance < 1e9 && g.phase === 'knight' && !g.K.moved ? 'move:Walk' : ''; if (g.phase === 'short' && !L && Math.hypot(p.x - ARMOUR.x, p.z) < 1.25) return 'melt:Hold to climb in'; if (g.belly) return g.props.dragon.gone < .9 ? '' : g.spin > .97 ? 'up:Now let go' : 'melt:Hold to spin'; if (g.phase === 'box' && !L && Math.hypot(p.x - SEAT.x, p.z) < 1.25) return 'melt:Hold to fit'; if (g.B) return g.B.t > 1 && g.B.hops < 1 ? 'move:Hop' : ''; if (L && !g.stood && !g.aimS && !g.aimB) return 'up:Let go to be a cat'; return '' },
  marker: g => g.K && g.props.dragon.mode !== 'sleep' ? null : ({ west: [-.5, 1.2, 0], short: [ARMOUR.x, 1.95, 0], knight: [-.5, 1.7, 0], east: [6.6, 1.2, 0], box: [7.75, 1.35, 0], escape: g.B?.in ? null : [-5.8, 1.5, 2.1] }[g.phase]),
  paper: r => r.total ? ['Museum gives up, hires cat', 'New head of security “a bit damp”'] : r.treats === 5 ? ['Cat in box leaves museum by air', 'Box was mostly snacks'] : r.caught >= 3 ? [`Guard checks same box ${r.caught} times`, 'Box then left by air'] : ['Cat in box leaves museum by air', 'Moon “briefly had ears”']
}
