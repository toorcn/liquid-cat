// The heist: how he moves, melts, looks and is looked at. What there is to rob, and how, is in nights/: one file for each night.
import { T, V3, G } from './gfx.js'
import { clamp, mix, smooth, ease, quat } from './cat.js'
import { PRICES } from './props.js'
const ACROSS = new T.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI / 2), TQ = new T.Quaternion()
const turn = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k }

export class Game {
  constructor(o) {
    Object.assign(this, o); const P = this.props, S = this.sound; this.goo = this.cat.goo; this.cat.jar = this.world.jar; this.tmp = new Float32Array(this.cat.drops * 3); this.vaseHome = P.vases.map(v => v.mesh.quaternion.clone())
    P.onSmash = v => { const [n, d] = this.N.prices?.[v.id] || PRICES[v.id]; this.damage += d; this.broken++; S.play('smash', this.near(v.p)); this.shake = Math.max(this.shake, .35); this.slow = Math.min(this.slow, .35); this.ui.pop(`-$${d.toLocaleString('en-US')}`, n, 'bad'); if (Math.random() < .5) setTimeout(() => S.meow('mrrp', .3), 420) }
    P.onTinkle = a => S.play('tinkle', a); P.onTouch = (v, s) => { if (s > .3 && S.every('touch', .22)) S.play('clink', clamp(s, .3, 1.4)) }; P.onTip = () => { this.cat.pupil = 1 }
    this.key = 'liquid-cat' + (this.N.n > 1 ? '-' + this.N.n : ''); try { this.best = JSON.parse(localStorage.getItem(this.key) || 'null') } catch { this.best = null } this.reset()
  }
  near(p) { return clamp(1.3 - Math.hypot(p.x - this.pos.x, p.z - this.pos.z) * .11, .15, 1) }
  reset() {
    this.upOnce = false
    const W = this.world, P = this.props, O = this.N.start; Object.assign(this, { mode: 'title', phase: O.phase, pos: V3(...O.pos), vel: V3(), yaw: 0, form: 'solid', L: 0, grounded: true, coy: 0, buf: 0, idle: 0, meltT: 0, formT: 9, time: 0, damage: 0, broken: 0, caught: 0, slurped: 0, treats: 0, zapT: 0, shake: 0, weight: 0, fishOn: false, alarmT: -1, endT: 0, slow: 1, camYaw: O.cam[0], camPitch: O.cam[1], camT: V3(...O.look), camB: 0, shotK: 0, shotL: null, gone: 0, lead: 0, lookT: 9, out: 0, headP: null, headV: 0, headRel: null, level: 0, squash: 1, squashV: 0, wet: 0, soaked: false, meltAt: null, from: null, fromAt: null, crouch: 0, riding: false, tickT: 0, hint: '', photo: null, photoK: 0, photoHad: 0, snapT: 0, jarred: false, liquidT: 0, solidMsg: 0, forward: 0, distance: 0, boing: false, boings: 0, slowTo: 1 })
    G.uAlarm.value = 0; this.cat.liquid = 0; this.cat.wet = 0; this.cat.headAt = null; this.cat.puff = 0; this.cat.mood = 1; this.goo.state.fill(0); this.goo.inJar.fill(0); this.goo.v.fill(0); this.goo.drain = this.goo.jarLift = false; this.goo.vac = this.goo.guide = null; this.goo.ductPush = 0; this.goo.light = .22; this.cat.headOn = 1; this.cat.paint = null
    for (const b of P.shards) { P.root.remove(b.mesh); b.mesh.geometry.dispose() } P.shards.length = 0; P.vases.forEach((v, i) => { v.state = 'sit'; v.p.copy(v.home); v.v.set(0, 0, 0); v.wob = 0; v.mesh.visible = true; v.mesh.position.copy(v.home); v.mesh.quaternion.copy(this.vaseHome[i]) }); for (const t of P.treats) t.on = true; if (P.vac) Object.assign(P.vacC, this.N.vac), Object.assign(P.vac, { x: P.vacC.home[0], z: P.vacC.home[1], yaw: Math.PI / 2, mode: 'patrol', t: 0, wait: 0, rest: 0 }); this.sound.mood = this.sound.c ? 'title' : 'off'; this.N.reset(this)
  }
  start() { this.mode = 'play'; this.sound.start(); this.sound.mood = 'sneak'; this.ui.goal(...this.N.goals[this.phase]); this.sound.meow('mrrp', .3) }
  setPhase(p) { if (this.phase === p) return; this.phase = p; this.ui.goal(...(this.N.goals[p] || ['', ''])) }
  get still() { return !!this.N.locked?.(this) }   // he cannot walk yet: he is in a vent, or a bottle

  update(dt) {
    dt = Math.min(dt, 1 / 24); const i = this.input, playing = this.mode === 'play'; this.slow += ((this.slowTo || 1) - this.slow) * ease(8, dt); const real = dt; dt *= this.slow; this.stepT = dt; if (playing) this.time += real
    const f = [Math.cos(this.camYaw), Math.sin(this.camYaw)], free = playing && !this.closeUp(), mx = free ? i.x : 0, my = free ? i.y : 0, dir = this.dir = { x: f[0] * my - f[1] * mx, z: f[1] * my + f[0] * mx, n: Math.min(1, Math.hypot(mx, my)) }, melt = playing && i.melt; if (dir.n > 1e-3) { const l = Math.hypot(dir.x, dir.z); dir.x *= dir.n / l; dir.z *= dir.n / l }
    if (playing && i.jumpHit) { this.buf = free ? .14 : 0; i.jumpHit = false }
    // first his coat goes slick, then he lets go. Change your mind and he dries off again
    const soak = this.form === 'solid' && melt && this.formT > .30 && !(this.zapT > .9); if (soak && !this.soaked) this.sound.play('melt'); if (this.form === 'solid') this.soaked = soak; this.wet = clamp(this.wet + (this.form !== 'solid' || soak ? dt / .11 : this.L < .22 ? -dt / .34 : 0)); if (soak && this.wet >= 1) this.melt(); this.cat.wet = this.wet
    if (this.form === 'solid') this.solid(dt, dir); else if (this.form === 'liquid') this.liquid(dt, dir, melt); else if (this.form === 'inside') this.N.inside(this, dt, dir, melt); else this.carried(dt)
    this.L = clamp(this.L + (this.form === 'solid' ? -dt / .42 : dt / .30)); this.cat.liquid = this.L; this.cat.setting = this.form === 'solid'; this.formT += dt
    this.puzzle(dt); this.vacuum(dt); this.N.frame?.(this, dt); this.pose(dt); this.triggers(dt); this.camera(real); this.noises(dt); if (playing) this.hints()
    this.props.updateVases(dt, this.pushers()); this.props.update(dt, { lasers: this.world.lasersOn, zap: this.zapT, weight: this.weight, liquid: this.form === 'liquid' }); G.uTime.value += dt
  }

  // ---------------------------------------------------------------- on four legs
  solid(dt, dir) {
    const p = this.pos, v = this.vel, W = this.world, i = this.input, vac = this.props.vac; if (this.still) { v.set(0, 0, 0); this.turnRate = 0; return }
    const stun = this.zapT > 1.0, top = stun ? 0 : 3.2, k = ease(this.grounded ? 12 : 4.6, dt); if (!stun || this.grounded) { v.x += (dir.x * top - v.x) * k; v.z += (dir.z * top - v.z) * k } const sp = Math.hypot(v.x, v.z), y0 = this.yaw; if (sp > .15 && !stun) this.yaw = turn(this.yaw, Math.atan2(-v.z, v.x), ease(this.grounded ? 11 : 5, dt)); this.turnRate = Math.atan2(Math.sin(this.yaw - y0), Math.cos(this.yaw - y0)) / Math.max(dt, .001)
    this.buf -= dt; this.coy = this.grounded ? .11 : this.coy - dt; if (this.buf > 0 && this.coy > 0 && !stun) { v.y = 5.2; this.grounded = false; this.coy = this.buf = 0; this.riding = false; this.sound.play('hop') } if (!i.jump && v.y > 2.7 && this.zapT < .9 && !this.boing) v.y = 2.7
    v.y -= 11.5 * dt; const n = Math.max(1, Math.ceil(Math.max(sp, Math.abs(v.y)) * dt / .05)), h = dt / n, up = this.N.step || .11; let hit = null
    for (let s = 0; s < n; s++) {
      p.x += v.x * h; p.z += v.z * h; p.y += v.y * h; const F = [Math.cos(this.yaw), -Math.sin(this.yaw)]
      for (const [o, r] of [[.14, .095], [-.07, .105]]) { const q = { x: p.x + F[0] * o, y: p.y, z: p.z + F[1] * o }, x0 = q.x, z0 = q.z, b = W.push(q, r, .33, up); if (b) { hit = b; p.x += q.x - x0; p.z += q.z - z0 } }
      if (hit && !this.grounded && hit.y1 !== undefined && dir.n > .2) { const up = hit.y1 - p.y; if (up > 0 && up < .34 && v.y < 2) v.y = Math.max(v.y, Math.sqrt(23 * (up + .07))) }   // scramble up the last bit of a ledge
      if (v.y > 0 && W.near(p.x - .04, p.x + .04, p.y + .30, p.y + .36, p.z - .04, p.z + .04, 'solid').length) v.y = 0
      let g = W.ground(p.x, p.z, .06, p.y + up + .01).y; const dv = vac ? Math.hypot(p.x - vac.x, p.z - vac.z) : 9, ride = dv < .21 && p.y > .055 && g < .05; if (ride) g = .092
      if (v.y <= 0 && p.y <= g + (this.grounded ? up : 0)) { if (!this.grounded) { if (v.y < -1.6) { this.sound.play('land', clamp(-v.y / 5, .2, 1)); this.crouch = clamp(-v.y / 4.4, .2, 1) } if (ride && !this.riding) { this.sound.meow('mrrp', .35); this.ui.pop('Free ride', '', 'good') } } p.y = g; v.y = 0; this.grounded = true; this.riding = ride; this.boing = false } else if (p.y > g + .02) { this.grounded = false; if (p.y > g + .12) this.riding = false }
      if (this.riding) { p.x += vac.dx * h; p.z += vac.dz * h }
    }
    if (hit && this.grounded) { v.x *= .9; v.z *= .9 } this.distance += sp * dt; this.idle = sp < .1 && this.grounded ? this.idle + dt : 0; if (sp > .3 && this.grounded && this.sound.every('step', .34 - sp * .055)) this.sound.play('step', .5 + sp * .3)
    this.N.solid?.(this, dt, dir)
  }
  zap(vx, vz, a = 'Zapped', b = 'That was solid.', noise = 'zap') { this.zapT = 1.55; this.vel.set(vx, 2.9, vz + (Math.random() - .5) * .8); this.grounded = false; this.cat.puff = 1; this.caught++; this.sound.play(noise); this.ui.flash(); this.flash = 1; this.shake = .6; this.ui.pop(a, b, 'bad'); this.snapT = .3; this.photoK = 2; this.slow = .06 }

  // ---------------------------------------------------------------- as a liquid
  melt() {
    const g = this.goo, n = g.n, v = this.vel, c = this.cat, p = this.pos; if (this.L < .02) { c.shape(g.x); g.state.fill(0); g.inJar.fill(0); g.ground.fill(0) } for (let i = 0; i < n; i++) { const a = i * 3; g.v[a] = v.x + (Math.random() - .5) * .2; g.v[a + 1] = v.y * .8 - .2; g.v[a + 2] = v.z + (Math.random() - .5) * .2 } g.findPairs(); g.finish(1); const F = g.focus; this.meltAt = { x: p.x - F.x, y: p.y, z: p.z - F.z, yaw: this.yaw }; this.form = 'liquid'; this.meltT = 0; this.idle = 0; g.thick = this.still ? 0 : 1; g.pace = Math.hypot(v.x, v.z); g.side.fill(0); g.wall.x = g.wall.z = 0; this.root = [0, 0]; this.sink = this.way = this.lost = 0
    this.N.melt?.(this); this.headP = [...c.headPos]; this.headV = v.y * .8; this.headOff = null; this.level = p.y + .05; this.squash = 1; this.squashV = 0; this.riding = false; if (Math.random() < .25) this.sound.meow('smug', .16)
  }
  liquid(dt, dir, melt) {
    const g = this.goo, W = this.world, F = g.focus, N = this.N, vac = this.props.vac, still = this.still, inJar = g.jarCount / g.n; this.meltT += dt; g.thick = Math.max(0, g.thick - dt / .36)
    g.move.x = still ? 0 : dir.x * 2.15; g.move.z = still ? 0 : dir.z * 2.15; g.spread = 1; g.pull = inJar > .3 ? 0 : 1; g.ductPush = 0; g.jarLift = g.drain = false; g.guide = null; const dv = vac ? Math.hypot(F.x - vac.x, F.z - vac.z) : 9; g.vac = dv < 1 && F.y < .3 ? { x: vac.x, z: vac.z, eat: vac.mode === 'chase' && dv < .62 } : null
    N.flow?.(this, dt, dir, melt)   // the puddle above is the usual one. A night changes whatever it needs to
    const n = this.substeps || clamp(Math.round(dt * 120), 1, 2); for (let s = 0; s < n; s++) g.step(Math.min(dt / n, 1 / 85), W, s === 0 || n > 2 && s === 2); g.finish(dt); if (!g.free) { g.free = 1 } const mv = Math.hypot(g.move.x, g.move.z)
    const px = this.pos.x, pz = this.pos.z; this.pos.set(F.x, g.drain ? Math.min(F.y, .07) : F.y, F.z); this.vel.set((F.x - px) / Math.max(dt, .004), 0, (F.z - pz) / Math.max(dt, .004)).clampLength(0, 4); this.grounded = false; this.turnRate = 0
    if (dir.n > .1) this.yaw = turn(this.yaw, Math.atan2(-dir.z, dir.x), ease(6, dt)); else if (g.tall > .12) { const c = this.frame.cam.position; this.yaw = turn(this.yaw, Math.atan2(F.z - c.z, c.x - F.x), ease(10, dt)) } else if (!still) this.yaw = turn(this.yaw, Math.atan2(Math.sin(this.camYaw), -Math.cos(this.camYaw)), ease(inJar > .4 ? 5 : 1.8, dt))   // when idle he looks at you
    if (N.after?.(this, dt, dir, melt)) return
    if (vac && g.sucked > g.n * .42 && vac.mode === 'chase') { g.state.fill(2); this.form = 'carried'; vac.mode = 'carry'; vac.t = 0; this.slurped++; this.sound.play('gulp'); this.ui.pop('Slurped', 'He has been vacuumed.', 'bad'); this.shake = .3; this.snapT = .9; this.photoK = 3; return }
    if (!melt && this.meltT > .42 && !N.stuck?.(this) && this.mode === 'play') this.reform(dir, inJar)
  }
  reform(dir, inJar) {
    const g = this.goo, F = g.focus, W = this.world; this.form = 'solid'; this.formT = 0; this.idle = 0; g.jarLift = g.drain = false; g.vac = g.guide = null; this.gather(); this.jarred = false; this.sound.play(inJar > .3 ? 'pop' : 'form'); this.crouch = 1
    if (this.N.reform?.(this, dir, inJar)) return
    this.vel.multiplyScalar(.8); const p = this.pos; p.set(F.x, 0, F.z); p.y = Math.max(0, W.ground(p.x, p.z, .02, F.y + .10).y); W.push(p, .12, .33, .11); this.grounded = true; this.vel.y = 0; this.fromAt = [p.x, p.y, p.z]
  }
  gather() {   // every droplet takes the place in the cat that matches where it lies in the puddle, so he rises out of it in one smooth piece
    const c = this.cat, g = this.goo, n = g.n, x = g.x, A = c.A.dpos, K = 12, f = Math.cos(this.yaw), s = Math.sin(this.yaw), col = q => Float32Array.from({ length: n }, (_, i) => q(i * 3))
    const rank = (a, b, h) => { const I = Array.from({ length: n }, (_, i) => i).sort((p, q) => a[p] - a[q]), o = [], part = (L, k) => L.slice(L.length * k / K | 0, L.length * (k + 1) / K | 0); for (let u = 0; u < K; u++) { const S = part(I, u).sort((p, q) => b[p] - b[q]); for (let w = 0; w < K; w++) o.push(...part(S, w).sort((p, q) => h[p] - h[q])) } return o }
    const F = g.focus; for (let i = 0; i < n; i++) if (g.state[i]) { x[i * 3] = F.x; x[i * 3 + 1] = F.y; x[i * 3 + 2] = F.z } g.state.fill(0); g.inJar.fill(0)
    const site = this.sites || (this.sites = rank(col(a => A[a]), col(a => A[a + 1]), col(a => A[a + 2]))), drop = rank(col(a => x[a] * f - x[a + 2] * s), col(a => -x[a] * s - x[a + 2] * f), col(a => x[a + 1]))
    for (const [q, k] of [[x, 3], [g.v, 3], [c.surface.mat, 3], [g.crowd, 1], [g.ground, 1]]) { const was = q.slice(); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) q[site[i] * k + j] = was[drop[i] * k + j] } this.from = x.slice(); g.findPairs()
  }
  carried(dt) { const v = this.props.vac; this.pos.set(v.x, .1, v.z); this.vel.set(0, 0, 0); this.yaw = v.yaw; this.turnRate = 0; this.meltT = 0 }
  vacuum(dt) {
    const P = this.props, v = P.vac, L = this.form === 'liquid'; if (!v) return; if (this.form === 'solid' && this.phase !== this.N.start.phase) this.upOnce = true; if (!this.upOnce) v.rest = Math.max(v.rest || 0, 1.5)   // nobody is eaten before he has stood up once
    P.updateVac(dt, { liquid: L && this.L > .5 && !this.fishDone && this.mode === 'play', x: this.pos.x, y: this.pos.y, z: this.pos.z, alarm: this.alarmT > 0, cat: this.form === 'solid' ? this.pos : null }); const e = P.event, S = this.sound; if (e === 'spot') S.play('spot'); if (e === 'boop' && !this.riding) { S.play('boop'); const dx = this.pos.x - v.x, dz = this.pos.z - v.z, d = Math.hypot(dx, dz) || 1; this.vel.x += dx / d * 1.3; this.vel.z += dz / d * 1.3 }
    if (e === 'spit' && this.form === 'carried') { const g = this.goo, c = Math.cos(v.yaw), s = -Math.sin(v.yaw); for (let i = 0; i < g.n; i++) { const a = i * 3, r = Math.cbrt(Math.random()) * .11, t = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u); g.x[a] = v.x - c * .20 + r * q * Math.cos(t); g.x[a + 1] = .22 + r * u; g.x[a + 2] = v.z - s * .20 + r * q * Math.sin(t); g.v[a] = -c * 2.1 + (Math.random() - .5) * .8; g.v[a + 1] = 1.9 + Math.random() * 1.3; g.v[a + 2] = -s * 2.1 + (Math.random() - .5) * .8 } g.state.fill(0); g.inJar.fill(0); g.side.fill(0); g.findPairs(); g.finish(1); this.form = 'liquid'; this.meltT = -.5; this.headOff = 0; S.play('spit'); this.ui.pop('Ptooey', '', 'good'); this.shake = .3; setTimeout(() => S.meow('smug', .4), 900) }
  }

  // ---------------------------------------------------------------- the prize, the alarm, the treats
  puzzle(dt) {
    this.N.puzzle(this, dt); if (this.alarmT >= 0) { this.alarmT += dt; G.uAlarm.value += (1 - G.uAlarm.value) * ease(5, dt) }
    this.zapT = Math.max(0, this.zapT - dt); this.cat.puff = this.zapT > 0 ? Math.max(this.cat.puff * Math.exp(-dt * .2), .5) : this.cat.puff * Math.exp(-dt * 1.5); this.flash = Math.max(0, (this.flash || 0) - dt * 3.5); this.frame.post.material.uniforms.flash.value = this.flash * .12
  }
  // he has it: time slows, he looks at the camera, and then every bell in the building goes off
  grab(say = 'Got it') { const S = this.sound; this.fishOn = true; this.grabT = 0; this.slowTo = .22; this.slow = .3; this.mugA = this.mug(.95, .1); this.mugH = null; S.play('gold'); S.mood = 'off'; this.ui.pop(say, '', 'gold'); this.snapT = .5; if (this.photoK < 2) this.photoK = 1; this.cat.pupil = 1 }
  alarm(then) { this.grabT += this.stepT / this.slow; if (this.grabT > .75 && this.alarmT < 0) { this.alarmT = 0; this.slowTo = 1; this.setPhase('escape'); this.sound.mood = 'alarm'; this.sound.level('siren', .16); then?.() } }
  carry(m, dt, turned = ACROSS, size = .86, drop = 0) { const t = this.cat.bite || this.pos.toArray(), k = this.grabT < .5 ? ease(22, dt / this.slow) : 1, f = m.position; f.x = mix(f.x, t[0], k); f.y = mix(f.y, t[1] - drop, k); f.z = mix(f.z, t[2], k); m.quaternion.slerp(TQ.set(...quat(this.cat.headM)).multiply(turned), k); m.scale.setScalar(size); m.visible = this.form !== 'carried' }   // in his mouth
  triggers(dt) {
    const p = this.pos, P = this.props; this.N.triggers?.(this, dt)
    if (this.mode === 'play' && this.form !== 'carried') for (const t of P.treats) if (t.on) { const y = this.form === 'solid' ? p.y + .15 : p.y + .03, d = Math.hypot(p.x - t.p.x, p.z - t.p.z), r = t.vac ? .24 : .25; if (d < r && Math.abs(y - t.p.y) < .26) { t.on = false; this.treats++; this.sound.play('treat'); this.ui.pop(`Treat ${this.treats} of 5`, '', 'gold'); this.ui.treats(this.treats) } }
  }
  finish() { if (this.mode === 'end') return; this.mode = 'end'; this.endT = 0; this.setPhase('end'); const S = this.sound; S.level('siren', 0, .6); S.mood = 'off'; S.finale(); this.N.finish(this); const r = { night: this.N.n, time: this.time, damage: this.damage, caught: this.caught + this.slurped, treats: this.treats, broken: this.broken, boings: this.boings }; const b = this.best; r.record = !b || r.time < b.time; if (r.record) { this.best = { time: r.time }; try { localStorage.setItem(this.key, JSON.stringify(this.best)) } catch {} } r.best = this.best.time; this.result = r; setTimeout(() => this.ui.end(r, this.photo, this.N), this.N.coda || 2300) }

  // ---------------------------------------------------------------- body language
  pose(dt) {
    const c = this.cat, g = this.goo, p = this.pos, W = this.world, t = this.props.t, solid = this.form === 'solid', sp = Math.hypot(this.vel.x, this.vel.z); this.crouch *= Math.exp(-dt * 9); const flat = this.N.flat?.(this) || 0, still = this.still
    c.look = this.gaze(); c.pupil = this.mode === 'title' ? .8 : clamp((this.L > .5 ? .60 : .54) + (this.zapT > 0 ? .5 : 0) + (this.phase === 'open' ? .3 : 0) + (this.wide || 0) + (this.fishOn ? .2 : 0), 0, 1); c.shine = this.N.shine?.(this) ?? .0006; c.lid = this.L > .5 && this.form === 'liquid' ? (flat > .5 ? .35 : .16) : this.idle > 9 ? .55 : this.zapT > 0 ? 0 : .06; c.chew = 0
    if (this.L > 0) {
      const f = [Math.cos(this.yaw), -Math.sin(this.yaw)]; let press = null, width = 0, at = null, pitch = .20 + Math.sin(t * 1.7) * .04, roll = Math.sin(t * 2.2) * .06 * (1 - flat)
      if (!solid) {   // his face comes down with the rest of him, lands, wobbles, and floats
        let hx = p.x + f[0] * .035, hz = p.z + f[1] * .035, hy, level, flatTo = mix(1, .84, smooth(.5, 2, sp)); const inJar = g.jarCount / g.n; at = this.form === 'carried' ? null : this.N.head?.(this, f, t, dt); const pour = at || this.form === 'carried' || g.jarLift || g.drain ? 0 : smooth(.10, .17, g.tall); this.pour = (this.pour || 0) + (pour - (this.pour || 0)) * ease(9, dt)
        if (this.form === 'carried') { const v = this.props.vac; hx = v.x + f[0] * .02; hz = v.z + f[1] * .02; level = .088; hy = .112; pitch = .1 + Math.sin(t * 23) * .04 } else if (at) { hx = at.x; hy = at.y; hz = at.z; level = at.level ?? hy - .031; pitch = at.pitch ?? pitch; roll = at.roll ?? roll; press = at.press || null; width = at.width || 0; if (at.yaw !== undefined) this.yaw = at.quick ? at.yaw : turn(this.yaw, at.yaw, ease(8, dt)); flatTo = at.flat ?? flatTo } else { const H0 = this.headP, under = H0 && !still && (!g.drain || g.drained < g.n * .04) ? g.heightAt(H0[0], H0[2], .04) : -9, mid = g.heightAt(hx, hz, .04); if (mid < -5) { hx = p.x; hz = p.z } level = (under > -5 ? under : mid > -5 ? mid : p.y) + .007; if (g.drain) { const k = smooth(.05, .75, g.drained / g.n), D = W.drain; hx = mix(hx, D.x, k); hz = mix(hz, D.z, k); level = mix(clamp(level, .006, .05), -.012, k) } hy = level + mix(.016, -.006, smooth(.6, 2, sp)) - flat * .012 + (this.fishOn ? .026 : 0); flatTo = mix(flatTo, .50, flat); pitch = mix(pitch, .02, flat); if (H0 && W.hole) { const O = W.hole, k = smooth(.20, .07, Math.abs(H0[0] - O.x)) * smooth(.15, .06, H0[2] - O.z); hy = mix(hy, Math.min(hy, .088), k); flatTo = mix(flatTo, .70, k); pitch = mix(pitch, .02, k) } }   // he ducks into the mouse hole
        const snap = this.form === 'carried' || at?.quick, early = !snap && !still && !at?.calm && this.mode !== 'end' && this.meltT < .8, e = snap ? 1 : ease(still || at?.calm ? 6 : mix(3, 15, smooth(.25, .9, this.meltT)), dt), H = this.headP || (this.headP = [hx, hy, hz]), x0 = H[0], z0 = H[2]; if (!snap && !still && !at?.calm) { H[0] += this.vel.x * dt * .9; H[2] += this.vel.z * dt * .9 } if (this.headOff == null) { this.headOff = early ? H[1] - hy : 0; if (early) this.level = level } hy += this.headOff * (1 - smooth(.08, .42, this.meltT)); this.level += (level - this.level) * (snap ? 1 : ease(early ? 30 : 14, dt)); H[0] += (hx - H[0]) * e; H[2] += (hz - H[2]) * e
        if (early) { const y = H[1]; H[1] += (hy - y) * ease(30, dt); const vy = (H[1] - y) / Math.max(dt, .004); this.squashV -= (vy - this.headV) * 1.2; this.headV = vy }   // he rides down on the liquid right under his chin, a little long on the way and a little flat when it stops
        else if (H[1] > hy + .012 && !snap && this.meltT < .8) { this.headV -= 9.8 * dt; H[1] = Math.max(hy, H[1] + this.headV * dt); if (H[1] === hy) { this.squashV += this.headV * 1.6; this.headV = 0 } } else H[1] += (hy - H[1]) * e
        if (this.pour > .02) {   // while he pours, his face rides in the stream
          const e2 = ease(16, dt) * this.pour; H[1] += (clamp(p.y + .06, g.low + .02, g.top - .03) - H[1]) * e2; H[1] = Math.min(H[1], g.top + .02); const m = g.centreAt(H[1], .06); if (m) { const k = ease(30, dt) * this.pour; H[0] += (m[0] + f[0] * .022 - H[0]) * k; H[2] += (m[1] + f[1] * .022 - H[2]) * k } this.level += (H[1] - .02 - this.level) * e2; flatTo = 1
        }
        if (!snap && !still && !at && this.pour < .3 && inJar <= .4 && !g.jarLift && !g.drain && !(this.lost > .3)) {   // poles and furniture turn his face aside. He goes there in small steps, so that he slips round things and never through them
          const free = !W.apart([hx, H[1], hz], .054); let met = false; const dx = H[0] - x0, dz = H[2] - z0, l = Math.hypot(dx, dz), n = l < .2 ? Math.max(1, Math.ceil(l / .010)) : 1; if (n > 1) { H[0] = x0; H[2] = z0 }
          const clear = () => { const A = W.apart(H, .054), M = [H[0] + f[0] * .034, H[1], H[2] + f[1] * .034], mx = M[0], mz = M[2], B = W.apart(M, .044); H[0] += M[0] - mx; H[2] += M[2] - mz; return A || B }   // his head, and then his nose
          for (let i = 0; i < n; i++) {
            if (n > 1) { H[0] += dx / n; H[2] += dz / n } const N = clear(); if (!N) continue; met = true; const ex = hx - H[0], ez = hz - H[2], e = Math.hypot(ex, ez), a = N[0] * ez - N[1] * ex
            if (free && ex * N[0] + ez * N[1] < -.15 * e) { if (Math.abs(a) > .3 * e || !this.way) this.way = a < 0 ? -1 : 1; H[0] -= N[1] * this.way * l / n; H[2] += N[0] * this.way * l / n; clear() }   // the rest of him is on the far side: go round
          } if (!met) this.way = 0
          this.lost = met && Math.hypot(hx - H[0], hz - H[2]) > .17 ? (this.lost || 0) + dt : 0
        } else if (Math.hypot(hx - H[0], hz - H[2]) < .06) this.lost = 0   // cut off from the rest of him for too long: never mind what is in the way
        this.squashV += ((flatTo - this.squash) * 260 - this.squashV * 13) * dt; this.squash = clamp(this.squash + this.squashV * dt, .42, 1.22); this.headRel = [H[0] - p.x, H[1] - p.y, H[2] - p.z, this.level - p.y]; if (this.L > .98) this.landed = true
      }
      const Q = this.headRel || [0, .1, 0, .05], h = [p.x + Q[0], p.y + Q[1], p.z + Q[2]], lv = p.y + Q[3]; const q = this.pour || 0, N = [h[0] - f[0] * mix(.014, .030, q), Math.min(lv, h[1] - .012) - mix(.060, .045, q), h[2] - f[1] * mix(.014, .030, q)]; const down = this.mode === 'end' && !at?.calm ? 1 : g.drain ? smooth(.05, .75, g.drained / g.n) : 0; this.sink = (this.sink || 0) + (down - (this.sink || 0)) * ease(10, dt); if (!solid) { const m = g.free > 200 ? g.heart(N[0], N[1] + .02, N[2], .10) : null, r = this.root || (this.root = [0, 0]), k = ease(12, dt); r[0] += ((m ? m[0] : 0) - r[0]) * k; r[1] += ((m ? m[2] : 0) - r[1]) * k }   // his neck grows out of the thick of him, wherever that has gone
      if (this.root) { N[0] += this.root[0]; N[2] += this.root[1] } N[1] -= .17 * this.sink   // down the drain he goes long and thin
      c.floatHead([h[0], h[1] + Math.sin(t * 2.7) * .002, h[2]], this.yaw, pitch, roll, lv, N, this.squash, width || mix(mix(.072, .034, q), .034, this.sink), press, at?.out)
    }
    const rise = solid && this.L > 0, gone = 1 - this.L, R = this.meltAt; c.risen = rise ? smooth(.03, .83, gone) : 0
    c.pose({ x: solid || !R ? p.x : p.x + R.x, y: solid || !R ? p.y : R.y, z: solid || !R ? p.z : p.z + R.z, yaw: solid || !R ? this.yaw : R.yaw, speed: solid ? sp : 0, turn: solid ? this.turnRate || 0 : 0, vy: solid ? this.vel.y : 0, grounded: solid ? this.grounded : true, sit: solid && (this.idle > 4.5 || this.mode === 'title' && false), crouch: this.crouch * .5 + (still ? .74 : 0), dt })
    if (rise && this.from) {   // up out of the puddle, his back first, then his legs
      const n = g.n, q = c.shape(this.tmp), x = g.x, v = g.v, S = this.from, A = c.A.dpos, d = [p.x - this.fromAt[0], p.y - this.fromAt[1], p.z - this.fromAt[2]], s = 1 / Math.max(dt, .004); for (let i = 0; i < n; i++) { const late = .20 * (1 - Math.min(1, A[i * 3 + 2] / .34)), e = smooth(late, late + .80, gone); for (let k = 0; k < 3; k++) { const a = i * 3 + k, to = mix(S[a] + d[k], q[a], e); v[a] = (to - x[a]) * s * .5; x[a] = to } } g.finish(dt)
    }
  }
  gaze() {   // what has caught his eye, as a turn and tilt from straight ahead
    const p = this.pos, P = this.props; let t = null, best = 1.9; if (this.mode === 'title') { const c = this.frame.cam.position; t = c } else { for (const q of P.treats) if (q.on) { const d = q.p.distanceTo(p); if (d < best) { best = d; t = q.p } } const N = this.N.gaze?.(this, best); if (N && (!t || N.first)) t = N; const v = P.vac, d = v ? Math.hypot(v.x - p.x, v.z - p.z) : 9; if (!this.riding && d < 1.5 && d < best && !N?.first) t = { x: v.x, y: .08, z: v.z }; if (!t && this.idle > 1.2) t = this.frame.cam.position } if (!t) { const h = this.cat.headPos || [p.x, p.y + .3, p.z]; this.cat.gazeAt = { x: h[0] + Math.cos(this.yaw) * 3, y: h[1] - .15, z: h[2] - Math.sin(this.yaw) * 3 }; return [0, 0] } this.cat.gazeAt = t
    const h = this.cat.headPos || [p.x, p.y + .3, p.z], dx = t.x - h[0], dz = t.z - h[2], a = Math.atan2(-dz, dx) - this.yaw, y = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(y) > 2 ? [0, 0] : [y, Math.atan2(t.y - h[1], Math.hypot(dx, dz))]
  }
  pushers() {
    const p = this.pos, v = this.vel, o = []; if (this.form === 'solid' && this.L < .6) { const F = [Math.cos(this.yaw), -Math.sin(this.yaw)]; for (const [a, r, h] of [[.24, .055, .38], [.10, .085, .33], [-.08, .09, .30]]) o.push({ x: p.x + F[0] * a, z: p.z + F[1] * a, y: p.y, h, r, vx: v.x, vz: v.z }) } else if (this.form === 'liquid') o.push({ x: p.x, z: p.z, y: p.y - .03, h: .1, r: .15, vx: v.x * .5, vz: v.z * .5 }); else if (this.form === 'inside') return this.N.pushers?.(this) || o; return o
  }

  // ---------------------------------------------------------------- camera, sounds, hints
  camera(dt) {
    const c = this.frame.cam, i = this.input, p = this.pos, W = this.world, liq = smooth(0, 1, this.L); this.lookT += dt; const [lx, ly] = i.takeLook(); if (Math.abs(lx) + Math.abs(ly) > 0) { this.camYaw += lx; this.camPitch = clamp(this.camPitch + ly, -.12, 1.15); this.lookT = 0 }
    const sp = Math.hypot(this.vel.x, this.vel.z), mv = this.dir.n > .1 && sp > .3; if (this.lookT > 1.1 && mv && this.mode === 'play') { const a = Math.atan2(this.vel.z, this.vel.x), d = Math.atan2(Math.sin(a - this.camYaw), Math.cos(a - this.camYaw)); if (Math.abs(d) < 2.5) this.camYaw += d * ease(1.5, dt); this.camPitch += (mix(.24, .42, liq) - this.camPitch) * ease(.9, dt) }
    const see = this.form === 'solid' ? null : this.N.view?.(this), ty = this.form === 'solid' ? p.y + .25 : see ? see.y : Math.max(p.y, 0) + .12, T0 = this.camT, k = ease(13, dt); T0.x += (p.x - T0.x) * k; T0.y += (ty - T0.y) * ease(8, dt); T0.z += (p.z - T0.z) * k
    let dist = mix(mix(1.12, 1.42, smooth(.3, 3, sp)), 1.18, liq) * (see ? see.k : 1) * (this.fishOn && this.grabT < .8 ? .72 : 1); this.dist = this.dist ? this.dist + (dist - this.dist) * ease(3, dt) : dist; const free = q => { const cp = Math.cos(q), d = [Math.cos(this.camYaw) * cp, -Math.sin(q), Math.sin(this.camYaw) * cp]; let far = this.dist, by = null
    for (const b of W.boxes) { if (!b.on || b.only && b.only !== 'cam' || b.tag === 'case' || b.tag === 'glass' || b.tag === 'leg' || b.tag === 'scale' && b.y1 - b.y0 < .6) continue; const m = b.only ? .05 : .10; let t0 = 0, t1 = this.dist; for (const [o, dd, lo, hi] of [[T0.x, -d[0], b.x0 - m, b.x1 + m], [T0.y, -d[1], b.y0 - m, b.y1 + m], [T0.z, -d[2], b.z0 - m, b.z1 + m]]) { if (Math.abs(dd) < 1e-6) { if (o < lo || o > hi) t0 = 99 } else { let a = (lo - o) / dd, e = (hi - o) / dd; if (a > e) [a, e] = [e, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, e) } } if (t0 <= t1 && t0 > .02 && t0 < far) { far = t0; by = b } } return [far, d, by] }
    let up = 0; const at0 = free(this.camPitch); if (at0[0] < .5 && at0[2].y1 < 1.5) for (let q = .1; this.camPitch + q < 1.53; q += .1) if (free(this.camPitch + q)[0] > .72) { up = q; break }   // squeezed against a table: look down over it, not out from inside it. Walls can be seen through
    this.camUp = (this.camUp || 0) + (up - (this.camUp || 0)) * ease(up ? 11 : 3, dt); const [far, d] = free(this.camPitch + this.camUp); this.near2 = this.near2 === undefined ? far : far < this.near2 ? far : this.near2 + (far - this.near2) * ease(4, dt); const e = Math.max(.42, this.near2), eye = V3(T0.x - d[0] * e, Math.max(.09, T0.y - d[1] * e + (this.N.lift || 0) * Math.max(0, this.dist - e)), T0.z - d[2] * e), at = V3(T0.x + d[0] * .4, T0.y + d[1] * .25, T0.z + d[2] * .4); let fov = 52
    // the opening shot, and then whatever the night wants us to look at
    const asp = this.frame.cam.aspect, t = this.props.t; this.camB += ((this.still ? 0 : 1) - this.camB) * ease(this.still ? 3 : 2.1, dt); if (this.camB < .995) { this.push = (this.push || 0) + ((this.mode === 'title' ? 0 : 1) - (this.push || 0)) * ease(1.2, dt); const O = this.N.opening(this, this.push, t, asp, T0), k2 = this.camB; eye.lerpVectors(O.eye, eye, k2); at.lerpVectors(O.at, at, k2); fov = mix(O.fov, 52, k2) } else this.push = 0
    if (this.frame.cam.aspect < .8) fov += 14 * this.camB
    const Q = this.N.shot?.(this, asp, t); this.shotK = clamp(this.shotK + (Q ? dt / (Q.cut || .7) : -dt / .8)); if (Q) this.shotL = Q; if (this.shotK > 0 && this.shotL) { const q = smooth(0, 1, this.shotK), l = this.shotL; eye.lerp(l.eye, q); at.lerp(l.at, q); fov = mix(fov, l.fov, q) }
    if (this.closeUp() && !Q?.own) {
      const h = this.cat.headPos, q = smooth(0, 1.2, this.grabT), H = this.mugH || (this.mugH = [...h]), t = this.mugA + (q - .5) * .30, r = mix(.92, .66, q); for (let n = 0; n < 3; n++) H[n] += (h[n] - H[n]) * ease(14, dt); eye.set(H[0] + Math.cos(t) * r, H[1] + mix(.0, .13, q), H[2] - Math.sin(t) * r); at.set(H[0] - Math.cos(this.yaw) * .06, H[1] - mix(.07, .03, q), H[2] + Math.sin(this.yaw) * .06); fov = this.frame.cam.aspect < .8 ? 58 : 43
    }
    if (this.shake > .01) { this.shake *= Math.exp(-dt * 5); const q = this.shake * .035; eye.x += (Math.random() - .5) * q; eye.y += (Math.random() - .5) * q; eye.z += (Math.random() - .5) * q } c.position.copy(eye); c.lookAt(at); if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix() } this.sound.ear = { x: eye.x, z: eye.z }
  }
  noises(dt) {
    const S = this.sound; if (!S.c) return; if (this.mode !== 'end') S.turn({ melt: +(this.form !== 'solid'), run: Math.hypot(this.vel.x, this.vel.z), time: this.slow * (this.N.drag?.(this) ?? 1), fast: this.goo.vac?.eat || this.form === 'carried' ? .8 : this.belly ? this.spin || 0 : 0 }, dt / this.slow); const p = this.pos, v = this.props.vac, d = v ? Math.hypot(v.x - p.x, v.z - p.z) : 9, sp = Math.hypot(this.vel.x, this.vel.z), L = this.form === 'liquid', on = this.mode === 'play' ? 1 : 0; if (v) S.level('vac', on * (v.mode === 'spit' ? 0 : .20) / (1 + d * d * .8)); if (v) S.pitch('vac', v.mode === 'chase' ? 1.38 : v.mode === 'carry' ? .8 : 1); S.level('hum', on * (this.world.lasersOn ? .11 : 0) / (1 + p.x * p.x * 1.4)); S.level('slosh', L ? clamp(sp * .16, 0, .30) : 0, .06); S.pitch('slosh', .8 + sp * .3 + Math.sin(this.props.t * 11) * .12); S.level('purr', on * (this.idle > 3 || L && !this.still && this.goo.jarCount > this.goo.n * .6 ? .34 : 0), .5); this.N.noises?.(this, S, on); S.level('suck', this.goo.vac?.eat ? .3 : this.draught || 0); if (L && sp > .4 && S.every('drip', .09) && Math.random() < .5) S.play('drip', 1); if (this.alarmT > 0) S.level('siren', this.mode === 'play' ? mix(.15, .055, clamp(this.alarmT / 6)) : 0, .5)
  }
  hints() {
    const p = this.pos, u = this.ui, N = this.N, h = N.hint(this) || '', g = N.marker(this)
    if (h !== this.hint) { this.hint = h; u.hint(h) } u.clock(this.time); u.marker(g && !this.closeUp() && this.shotK < .3 && this.time > 1 && Math.hypot(g[0] - p.x, g[2] - p.z) > 1.05 ? g : null, this.frame.cam); u.fuse(N.fuse?.(this) || 0)
  }
  closeUp() { return this.fishOn && this.grabT < 1.2 && this.mugA !== null && this.mode === 'play' }
  mug(r, up) { const h = this.cat.headPos; for (const a of [.55, -.55, .25, -.25, .95, -.95, 1.5, -1.5, 2.2, -2.2, 3.1]) { const t = this.yaw + a, e = [h[0] + Math.cos(t) * r, h[1] + up, h[2] - Math.sin(t) * r]; if (Math.abs(e[2]) < 4.3 && e[0] > -9 && e[0] < (this.world.L.vault?.x1 || 9) && this.world.clear(h[0], h[1] + .05, h[2], ...e)) return t } return null }
  // the picture for the paper: for one frame a security camera looks him in the face
  snap(canvas, dt) {
    if (!(this.snapT > 0) || (this.snapT -= dt) > 0 || this.photo && this.photoK < this.photoHad) return; this.photoHad = this.photoK; const { cam } = this.frame, was = [cam.position.clone(), cam.quaternion.clone(), cam.fov], h = this.cat.headPos, up = this.photoK === 1 ? .16 : .10, r = this.photoK === 1 ? .74 : .92, Q = this.N.photo?.(this), t = Q ? 0 : this.mug(r, up); if (t === null) return; if (Q) this.photoK = 0; const eye = Q ? Q.eye : [h[0] + Math.cos(t) * r, h[1] + up, h[2] - Math.sin(t) * r]
    const a = 1.5, w = Math.min(canvas.width, canvas.height * a), H = w / a; cam.position.set(...eye); cam.lookAt(...(Q ? Q.at : [h[0] - Math.cos(this.yaw) * .05, h[1] - .055, h[2] + Math.sin(this.yaw) * .05])); cam.fov = 2 * Math.atan(Math.tan((Q?.fov || 42) * Math.PI / 360) * canvas.height / H) * 180 / Math.PI; cam.updateProjectionMatrix(); this.cat.sync(0, this.vel, cam); this.frame.draw()
    try { const c = document.createElement('canvas'); c.width = 1080; c.height = 720; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, (canvas.width - w) / 2, (canvas.height - H) / 2, w, H, 0, 0, 1080, 720); this.photo = c } catch {} cam.position.copy(was[0]); cam.quaternion.copy(was[1]); cam.fov = was[2]; cam.updateProjectionMatrix(); this.cat.sync(0, this.vel, cam)
  }
}
