// Night 1: in through the vent, under the lasers, into the jar, off with the Golden Sardine and down the drain.
import { V3, G } from '../gfx.js'
import { clamp, mix, smooth, ease } from '../cat.js'

const lift = (g, v) => { const C = g.world.case, b = g.world.caseBox; C.lift = v; b.y0 = C.y + v * C.max; b.y1 = b.y0 + C.h }

export default {
  n: 1, title: 'The Golden Sardine', prize: 'the Golden Sardine', steal: 'Steal the Golden Sardine.', dir: '', look: {}, moon: [.74, 1, .27],
  goals: { duct: ['The Air Vent', 'Liquids only.'], west: ['The Laser Gate', 'Trips on anything solid.'], east: ['The Kitchen Scale', 'Opens the case at 4 kg of cat.'], open: ['The Golden Sardine', 'Do not touch. (Touch it.)'], escape: ['The Floor Drain', 'Leads outside.'] },
  start: { phase: 'duct', pos: [-9.52, 2.005, -1.13], cam: [-.35, .26], look: [-8.4, .5, -.9] },
  vac: { home: [3.46, -.2], c: [5.2, 0], r: 1.74, dock: [1.15, 3.62] },
  treats: L => { const st = L.plinths.find(p => p.id === 'statue'), vb = L.plinths.find(p => p.id === 'vaseB'); return [[-4.55, .56, 1.55], [-8.25, .055, -4.22], [vb.x + .15, vb.h + .10, -vb.y + .13], [st.x - .10, st.h + 1.45, 0], 'vac'] },
  props(P) { P.makeScale(); P.makeCase(); P.makeLasers(); P.makeGrille() },

  reset(g) {
    const W = g.world, P = g.props, f = P.fish; W.lasersOn = true; W.grille.down = 0; W.grilleBox.on = false; W.drain.open = false; W.ventGate.on = true; g.jarAim = false; g.crossed = g.reformed = false; lift(g, 0)
    f.visible = true; f.position.set(W.case.x, W.case.y + .20, W.case.z); f.rotation.set(0, 0, 0); f.scale.setScalar(1); P.fishMat.uniforms.uGlow.value = 0
  },
  locked: g => g.phase === 'duct',
  solid(g) {   // the lasers check for anything solid
    const W = g.world, p = g.pos; if (W.lasersOn && g.zapT <= .2 && g.L < .45 && Math.abs(p.x) < .4) for (const b of G.uBall.value) { if (!b.w || Math.abs(b.x) > b.w * .8 || Math.abs(b.z) > 1.27) continue; if (W.lasers.some(l => Math.abs(b.y - l.y) < b.w * .9)) { const s = p.x + Math.cos(g.yaw) * .1 < .06 ? -1 : 1; g.zap((g.lastSide || s) * 3.4, 0); break } }
  },
  melt(g) { const J = g.world.jar, p = g.pos; g.jarAim = g.phase !== 'duct' && g.phase !== 'escape' && p.y > J.top - .15 && Math.hypot(p.x - J.x, p.z - J.z) < .8 },
  flow(g, dt, dir, melt) {
    const o = g.goo, W = g.world, F = o.focus, D = W.drain, J = W.jar, duct = g.phase === 'duct', inJar = o.jarCount / o.n, climb = g.jarAim = g.jarAim && F.y > J.top - .4 && Math.hypot(F.x - J.x, F.z - J.z) < .95; o.jarLift = climb; if (climb) { o.move.x = duct ? 0 : dir.x * .4; o.move.z = duct ? 0 : dir.z * .4 }
    o.spread = Math.abs(F.x) < .8 || dir.n > .1 && W.grille.down > .5 ? 1.36 : 1; o.pull = duct ? .3 : climb ? 0 : inJar > .3 ? 0 : 1; o.ductPush = duct && (melt || g.out > .25) ? 9.5 : 0; o.drain = g.fishOn && Math.hypot(F.x - D.x, F.z - D.z) < .8; D.open = g.fishOn
  },
  after(g) {
    const o = g.goo, W = g.world; if (g.phase === 'duct') { let k = 0; for (let q = 0; q < o.n; q++) if (o.x[q * 3] > W.duct.x1 + .02) k++; g.out = k / o.n; if (g.out > .93 && o.focus.y < .35) { g.setPhase('west'); W.ventGate.on = true } }
    if (g.fishOn && o.drained > o.n * .82) { g.finish(); return true }
  },
  stuck(g) { const o = g.goo, F = o.focus; return g.phase === 'duct' ? g.out < .93 || F.y > .4 : g.world.grille.down > .5 && Math.abs(F.x) < .3 || o.drained > o.n * .04 },
  reform(g, dir, inJar) { if (inJar <= .3) return false; const J = g.world.jar, d = dir.n > .2 ? dir : { x: .75, z: .66 }; g.pos.set(J.x + d.x * .14, J.y0 + J.h - .10, J.z + d.z * .14); g.vel.set(d.x * 2.1, 3.1, d.z * 2.1); g.yaw = Math.atan2(-d.z, d.x); g.grounded = false; g.fromAt = [g.pos.x, g.pos.y, g.pos.z]; return true },   // out of the jar like a cork
  puzzle(g, dt) {
    const W = g.world, C = W.case, P = g.props, S = g.sound, p = g.pos, o = g.goo, w = g.form === 'liquid' ? o.jarCount / o.n : 0; g.weight += (clamp(w * 1.04) - g.weight) * ease(4, dt)
    if (w > .6 && !g.jarred) { g.jarred = true; S.meow('smug', .35) } const inside = g.form !== 'carried' && Math.abs(p.x - C.x) < C.s / 2 + .08 && Math.abs(p.z - C.z) < C.s / 2 + .08 && p.y > C.y - .05, was = C.lift
    if (g.weight > .72 && !g.fishOn) { if (C.lift < .02) { S.play('case'); g.setPhase('open') } lift(g, Math.min(1, C.lift + dt / 1.5)) } else if (C.lift > 0) { const v = inside ? Math.max(was, Math.min(.86, was + dt * 1.8)) : Math.max(0, was - dt / 13); lift(g, v); g.tickT -= dt; if (!g.fishOn && g.tickT < 0 && v > 0) { g.tickT = mix(.12, .6, v); S.play('tick', mix(1.2, .5, v)) } if (v === 0) { S.play('shut', 1); if (!g.fishOn) { g.setPhase('east'); g.ui.pop('Too slow', 'The case has shut.', 'bad') } } }
    const f = P.fish; if (!g.fishOn) { f.position.y = C.y + .20 + Math.sin(P.t * 1.6) * .004; f.rotation.y = P.t * .55; const m = g.form === 'solid' ? g.cat.mouth || [0, 0, 0] : [p.x, p.y, p.z], d = Math.hypot(m[0] - f.position.x, m[1] - f.position.y, m[2] - f.position.z), d2 = Math.hypot(p.x - f.position.x, p.z - f.position.z); if (C.lift > .28 && p.y > C.y - .1 && (d < .16 || d2 < .24) && g.mode === 'play') g.grab() } else {
      g.alarm(() => { W.lasersOn = false; W.grilleBox.on = true; setTimeout(() => S.play('grille', g.near({ x: 0, z: 0 })), 80) }); g.carry(f, dt); P.fishMat.uniforms.uGlow.value = .6 * smooth(.1, 1.6, g.grabT); P.relight(P.fishMat, f.position, .2)
    }
    if (g.alarmT >= 0) { const d = W.grille; d.v = (d.v || 0) + 16 * dt; d.down = Math.min(1, d.down + d.v * dt * .3); if (d.down === 1) d.v = 0 }
  },
  triggers(g) { const p = g.pos; if (g.form === 'carried') return; if (Math.abs(p.x) > .35) g.lastSide = Math.sign(p.x); if (g.phase === 'west' && p.x > .55) { g.setPhase('east'); if (!g.crossed) { g.crossed = true; g.ui.pop('Slipped under', '', 'good') } } },
  finish(g) { g.sound.play('drain'); g.props.fish.visible = false },

  // where his face goes
  flat: g => g.world.lasersOn ? smooth(1.0, .5, Math.abs(g.pos.x)) : 0,
  shine: g => g.phase === 'duct' ? mix(.075, .003, smooth(.1, .7, g.out)) : .0006,
  head(g, f, t, dt) {
    const o = g.goo, W = g.world, J = W.jar; if (g.mode === 'end') { g.endT += dt; const k = smooth(.25, 1.1, g.endT); return { x: W.drain.x, z: W.drain.z, level: mix(.02, -.30, k), y: mix(.03, -.45, k) } }
    if (o.jarCount / o.n > .4) { const level = Math.max(o.heightAt(J.x, J.z, .05), J.y0) + .007; return { x: J.x + f[0] * .012, z: J.z + f[1] * .012, level, y: level + .031, pitch: .05 + Math.sin(t * 1.4) * .05 } }
  },
  gaze(g) { if (g.fishOn || g.pos.x <= .3) return null; const f = g.props.fish.position; return f.distanceTo(g.pos) < 2.6 ? f : null },
  view: g => g.form === 'liquid' && g.goo.jarCount > g.goo.n * .3 ? { y: g.world.jar.y0 + .24, k: 1.05 } : null,
  opening(g, push, t, asp, T0) {   // looking up at the vent
    const wide = smooth(1, 1.5, asp) * (1 - push), tall = smooth(.95, .6, asp) * (1 - push)
    return { eye: V3(mix(-7.62, -7.72, push) + Math.sin(t * .23) * .05, mix(1.62, 1.42, push) + Math.sin(t * .31) * .025, mix(-.06, -.02, push)), at: V3(-9, mix(2.13, 1.98, push) - .28 * wide, mix(-.62, -.86, push) + .30 * wide - .20 * tall).lerp(V3(T0.x, T0.y, T0.z), smooth(.12, .7, g.out)), fov: (asp < .8 ? 62 : 44) - 7 * wide - 9 * tall }
  },
  hint(g) {
    const p = g.pos, W = g.world, J = W.jar, L = g.form === 'liquid', solid = g.form === 'solid', dj = Math.hypot(p.x - J.x, p.z - J.z), ph = g.phase
    if (ph === 'duct') return g.input.melt || g.out > .25 ? '' : 'melt:Hold to melt'; if (g.form === 'carried') return ''
    if (ph === 'west' && g.time < 60 && !g.reformed) { if (L) return 'up:Let go to be a cat'; g.reformed = true; g.movedT = g.time; return '' } if (ph === 'west' && g.distance < 2.2 && solid) return 'move:Move'; if (ph === 'west' && solid && Math.abs(p.x) < 1.7 && Math.abs(p.z) < 2) return 'melt:Hold to slip under'
    if (ph === 'east' && dj < 1.5 && p.y < .3 && solid) return 'jump:Jump up'; if (ph === 'east' && dj < .62 && p.y > .5) return L ? (g.goo.jarCount < g.goo.n * .5 ? 'melt:Keep pouring' : '') : 'melt:Hold to fill the jar'
    if (ph === 'open' && L && W.case.lift > .85) return 'up:Let go, then run'; if (ph === 'open' && solid && Math.hypot(p.x - W.case.x, p.z - W.case.z) < 1.6 && p.y < .5) return 'jump:Jump'
    if (ph === 'escape' && solid && p.x > 0 && p.x < 1.6 && Math.abs(p.z) < 2) return 'melt:Hold to pour through'; if (ph === 'escape' && Math.hypot(p.x - W.drain.x, p.z - W.drain.z) < 1.3 && !L) return 'melt:Hold to go down the drain'
  },
  marker(g) { const W = g.world, J = W.jar, C = W.case, D = W.drain; return { west: [0, .75, 0], east: [J.x, J.y0 + .55, J.z], open: [C.x, C.y + .42, C.z], escape: g.pos.x > .3 ? [0, .75, 0] : [D.x, .35, D.z] }[g.phase] },
  fuse: g => g.phase === 'open' && !g.fishOn && g.world.case.lift < 1 && g.weight < .72 ? g.world.case.lift : 0,

  paper(r, money) {
    const n = r.caught; return r.treats === 5 ? ['Cat steals fish, eats every snack in building', 'Security “just wanted to be liked”'] : n >= 3 ? [`Cat zapped or vacuumed ${n} times, wins anyway`, 'Vacuum on paid leave'] : r.damage > 120000 ? [`Cat smashes ${money(r.damage)} of vases, naps`, '“They were in my way,” says cat'] : r.time < 75 ? [`Golden Sardine gone in ${Math.floor(r.time)} seconds`, 'Police seek something orange and wet'] : !n && !r.damage ? ['Perfect crime. One hair found.', 'It was orange'] : ['Local cat denies everything', '“I was a liquid at the time”']
  }
}
