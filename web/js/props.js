// Things in the museum that move, break, glow or get stolen.
import { T, V3, G, LIT, raw, FRAG, drawn, forget } from './gfx.js'
import { clamp, mix, smooth, ease } from './cat.js'

// ---- a little modelling kit: join simple solids into one mesh, with colour, roughness, metal and glow stored per corner
export class Solid {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.s = []; this.i = [] }
  add(g, col, rough = .4, metal = 0, o = {}) {
    g = g.clone(); const M = new T.Matrix4().compose(V3(...(o.at || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.turn || [0, 0, 0]), 'YXZ')), V3(...(o.scale || [1, 1, 1]))); g.applyMatrix4(M); if (o.flat) g = g.toNonIndexed(), g.computeVertexNormals()
    const b = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(...(typeof col === 'function' ? col(P.getX(i), P.getY(i), P.getZ(i)) : col)); this.m.push(rough, metal, o.glow || 0); this.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); this.s.push(o.part || 0) }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(b + i); return this
  }
  box(w, h, d, col, r, m, o) { return this.add(new T.BoxGeometry(w, h, d), col, r, m, o) }
  cyl(r0, r1, h, col, r, m, o = {}) { return this.add(new T.CylinderGeometry(r0, r1, h, o.seg || 32, 1), col, r, m, o) }
  lathe(pts, col, r, m, o = {}) { return this.add(lathe(pts, o.seg || 48, o.fine), col, r, m, o) }
  ball(r, col, ro, m, o = {}) { return this.add(new T.SphereGeometry(r, o.seg || 28, 18), col, ro, m, o) }
  geo() { const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('col', f(this.c, 3)); g.setAttribute('rmg', f(this.m, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('part', f(this.s, 1)); g.setIndex(this.i); return g }
}
export const lathe = (pts, seg = 48, fine = 0) => new T.LatheGeometry(fine ? new T.SplineCurve(pts.map(p => new T.Vector2(Math.max(p[0], 1e-4), p[1]))).getPoints(fine) : pts.map(p => new T.Vector2(Math.max(p[0], 1e-4), p[1])), seg)
const VS = `in vec3 position, normal, col, rmg; in vec2 uv; in float part; out vec3 vP, vN, vC, vM, vL; out vec2 vU;
#ifdef SHARDS
uniform vec4 uQ[72], uT[72]; vec3 rot(vec4 q, vec3 v) { return v+2.*cross(q.xyz, cross(q.xyz, v)+q.w*v); }
void main() { int k = int(part+.5); vP = rot(uQ[k], position*(1.+uT[k].w))+uT[k].xyz; vN = rot(uQ[k], normal);
#else
void main() { vP = (modelMatrix*vec4(position, 1.)).xyz; vN = normalize(mat3(modelMatrix)*normal);
#endif
vC = col; vM = rmg; vU = uv; vL = position; gl_Position = proj(vP); }`
const FS = LIT + `in vec3 vP, vN, vC, vM, vL; in vec2 vU; uniform sampler2D uMap; uniform float uUseMap, uGlow; uniform vec3 uGlowC;
#ifdef HERO
uniform float uHero;   // the two lamps that follow the cat about
#endif
void main() {
  if (uMir < 0. && vP.y < .001) discard; vec3 N = normalize(vN), V = normalize(vec3(uEye.x, uEye.y*uMir, uEye.z)-vP); if (dot(N, V) < 0. && uUseMap > 1.5) N = -N; vec3 alb = vC; float r = vM.x, m = vM.y; if (uUseMap > .5 && vC.r > .99) { vec4 t = texture(uMap, vU); alb = t.rgb; if (uUseMap > 2.5) { r = mix(.30, .16, step(.5, t.r)); } }
  float ao = .5+.5*smoothstep(-1., .3, N.y), nv = max(dot(N, V), .001), a2 = max(r*r*r*r, 1e-4); vec3 E = ambient(N)*ao, f0 = mix(vec3(.045), alb, m), sp = vec3(0.);
  for (int i = 0; i < 4; i++) { vec3 L, I; if (i < 3) { L = uLP[i].xyz-vP; float d2 = dot(L, L); L /= sqrt(d2); I = uLC[i]/max(d2, .05); } else { L = uMoonD; I = uMoonC*moon(vP); } float nl = max(dot(N, L), 0.); if (nl <= 0.) continue; E += I*nl; float nh = dot(N, normalize(L+V)), q = nh*nh*(a2-1.)+1.; sp += I*nl*min(a2/(PI*q*q), 60.)*.25; }
#ifdef HERO
  for (int i = 3; i < 5; i++) { vec3 L = uLP[i].xyz-vP; float d2 = dot(L, L); E += uHero*uLC[i]/max(d2, .2)*max(dot(N, L)/sqrt(d2), 0.); }
#endif
  E += beacon(vP, N); vec3 F = f0+(max(vec3(1.-r), f0)-f0)*pow(max(1.-nv, 0.), 5.); float so = clamp(lum(E)*2.6+.2, 0., 1.);
#ifdef POLISH
  { float u = reflect(-V, N).y*.5+.5; E *= .10+1.05*u*u*u; }
#endif
  vec3 g = uGlowC*vM.z*uGlow;
#ifdef PLATE
  so = clamp(so*1.35+.30, 0., 1.6); g += mix(vec3(.10, .14, .26), vec3(.34, .20, .12), clamp(N.x*.5+.5, 0., 1.))*pow(1.-nv, 2.6)*(.35+.65*smoothstep(-.6, .7, N.y))*mix(.5, 1., m);   // a little light round the edges, so a suit of armour never drowns in the dark
#endif
#ifdef GILT
  float gy = reflect(-V, N).y; g *= .05+.95*smoothstep(.10, .85, gy)+.22*smoothstep(-.25, -.95, gy);   // a private skylight, so the sardine stays gold in the dark
#endif
  o = done(alb*(1.-m*.6)*E/PI+(room(vP, reflect(-V, N), r)*so+sp)*F+g, 1.);
}`
export const lit = (kit, o = {}, defs) => { const u = { ...kit.make(), uMap: { value: null }, uUseMap: { value: 0 }, uGlow: { value: 1 }, uGlowC: { value: V3(1, 1, 1) }, ...o }; return raw((defs || '') + VS, (defs || '') + FS, u) }
const GLASS = LIT + `in vec3 vP, vN, vC, vM, vL; in vec2 vU; uniform vec3 uTone; uniform float uFill;
void main() { if (uMir < 0. && vP.y < .001) discard; vec3 N = normalize(vN), V = normalize(vec3(uEye.x, uEye.y*uMir, uEye.z)-vP); if (dot(N, V) < 0.) N = -N; float nv = max(dot(N, V), .001), F = .04+.96*pow(max(1.-nv, 0.), 5.), e = pow(max(1.-nv, 0.), 2.2)*uFill; vec3 c = room(vP, reflect(-V, N), .03)*(F*1.5+.02), R = reflect(-V, N); for (int i = 0; i < 3; i++) { vec3 L = uLP[i].xyz-vP; float d2 = dot(L, L); L /= sqrt(d2); c += uLC[i]/d2*(pow(max(dot(R, L), 0.), 700.)*5.+pow(max(dot(R, L), 0.), 40.)*.02); } c += uTone*ambient(N)*(.02+e*.30)+beacon(vP, N)*.04; float a = clamp(F*.7+e*.35+.02, 0., .8); c = c/(1.+max(c.r, max(c.g, c.b))); o = vec4(c, a); }`
export const glass = (kit, tone, fill = 1, o = {}, defs = '') => raw(defs + VS, defs + GLASS, { ...kit.make(), uTone: { value: V3(...tone) }, uFill: { value: fill }, ...o }, { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })
export const glow = (vs, fs, u) => raw(vs, fs, u, { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor })
export const SHARDS = '#define SHARDS\n'   // up to 72 loose parts in one mesh, each with its own place, turn and swelling
export const parts = n => ({ uQ: { value: Array.from({ length: 72 }, () => new T.Vector4(0, 0, 0, 1)) }, uT: { value: Array.from({ length: 72 }, () => new T.Vector4()) } })
export const BRASS = [.80, .55, .24], STEEL = [.46, .47, .48], BLACK = [.012, .012, .014], CREAM = [.74, .68, .54], RED = [.45, .02, .015], ENAMEL = [.015, .10, .085], WOOD = [.12, .055, .03], GOLD = [1, .70, .24]

const PROFILE = [
  [[0, 0], [.062, 0], [.066, .010], [.062, .03], [.074, .09], [.103, .18], [.127, .27], [.13, .32], [.111, .37], [.066, .405], [.041, .421], [.037, .440], [.045, .455], [.041, .458]],
  [[0, 0], [.055, 0], [.058, .012], [.035, .030], [.037, .050], [.080, .110], [.121, .200], [.131, .270], [.111, .335], [.063, .375], [.050, .420], [.053, .460], [.072, .480], [.067, .487]],
  [[0, 0], [.060, 0], [.063, .012], [.100, .050], [.144, .120], [.157, .190], [.144, .260], [.100, .325], [.068, .345], [.065, .365], [.073, .374], [.069, .376]]]
export const PRICES = { vaseA: ['Ming-ish vase', 48000], vaseB: ['Greek pot, older than Greece', 62000], vaseC: ['Priceless jar', 99999], vaseD: ['The good vase', 35000], vaseE: ["Nana's urn", 12] }

export class Props {
  constructor(frame, world, kit, level, tex, N) {
    Object.assign(this, { frame, world, kit, L: level, tex, N, casters: [], moving: [], laserOn: 0 }); this.root = new T.Group(); frame.scene.add(this.root); this.lights = []; this.vases = []; this.shards = []; this.t = 0
    this.makeVases(); if (N.vac) this.makeVac(N.vac); this.makeBeacons(); this.makeTreats(); this.makeAir(); N.props(this)
    frame.mirrored.push(this.hide = on => { if (this.beams) this.beams.visible = !on && this.laserOn > .01; this.dust.visible = !on; this.cones.visible = !on; for (const m of this.lights) m.visible = !on && m.on !== false })   // light hanging in the air is not mirrored in the floor
  }
  gone() {   // the next night needs the room
    forget(); this.frame.scene.remove(this.root); this.root.traverse(q => { q.geometry?.dispose(); q.material?.dispose?.() }); this.frame.mirrored = this.frame.mirrored.filter(f => f !== this.hide)
  }
  mesh(g, m, p = [0, 0, 0], parent = this.root) { const q = new T.Mesh(g, m); q.position.set(...p); q.frustumCulled = false; parent.add(q); return q }
  relight(m, p, k = 1) { this.kit.update({ uSH: m.uniforms.uSH, uLP: m.uniforms.uLP, uLC: m.uniforms.uLC }, p, k) }

  // ---------------------------------------------------------------- vases
  makeVases() {
    const geo = PROFILE.map((p, k) => { const g = lathe(p, 72, 64), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, (2 - k + U.getY(i) * .996 + .002) / 3); const s = new Solid().add(g, [1, 1, 1], .16, 0); if (k === 1) for (const a of [0, Math.PI]) { const c = new T.CatmullRomCurve3([[.05, .445], [.095, .455], [.128, .42], [.128, .36], [.104, .325]].map(q => V3(q[0] * Math.cos(a), q[1], q[0] * Math.sin(a)))); s.add(new T.TubeGeometry(c, 20, .0095, 10), [.02, .016, .014], .2, 0) } return s.geo() })
    for (const p of this.L.plinths) if (p.vase !== undefined) { const m = lit(this.kit, { uMap: { value: this.tex.vase }, uUseMap: { value: 2 } }), at = V3(p.x, p.h, -p.y), q = this.mesh(geo[p.vase], m, at.toArray()); q.rotation.y = p.x * 3; this.relight(m, V3(at.x, at.y + .3, at.z)); this.vases.push({ id: p.id, k: p.vase, mesh: q, home: at.clone(), p: at.clone(), v: V3(), spin: V3(), q: q.quaternion, state: 'sit', half: p.s / 2, r: [.12, .12, .15][p.vase], h: [.458, .487, .376][p.vase] }) }
  }
  updateVases(dt, pushers) {
    for (const s of this.vases) {
      if (s.state === 'gone') continue
      if (s.state === 'sit') {
        for (const b of pushers) { const dx = s.p.x - b.x, dz = s.p.z - b.z, d = Math.hypot(dx, dz), m = b.r + s.r * .92; if (d < m && b.y < s.p.y + s.h * .9 && b.y + b.h > s.p.y + .01) { const k = (m - d) / (d || 1); s.p.x += dx * k * .8; s.p.z += dz * k * .8; const sp = Math.max(0, (b.vx * dx + b.vz * dz) / (d || 1)); s.v.x += dx / (d || 1) * sp * .22; s.v.z += dz / (d || 1) * sp * .22; s.wob = Math.min(.22, (s.wob || 0) + sp * .05); this.onTouch?.(s, sp) } }
        s.p.x += s.v.x * dt; s.p.z += s.v.z * dt; s.v.multiplyScalar(Math.exp(-5 * dt)); s.wob = (s.wob || 0) * Math.exp(-2.2 * dt); const t = this.t * 13; s.mesh.rotation.set(Math.sin(t) * s.wob, s.mesh.rotation.y, Math.cos(t * .93) * s.wob)
        const ox = s.p.x - s.home.x, oz = s.p.z - s.home.z; if (Math.max(Math.abs(ox), Math.abs(oz)) > s.half - .005) { s.state = 'fall'; const n = V3(ox, 0, oz).normalize(); s.v.set(s.v.x + n.x * .55, .1, s.v.z + n.z * .55); s.spin.set(n.z * 3.4, 0, -n.x * 3.4); s.q0 = s.mesh.quaternion.clone(); this.onTip?.(s) }
      } else {
        s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); const w = s.spin.length(); if (w) s.mesh.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(s.spin.clone().divideScalar(w), w * dt)); const g = this.world.ground(s.p.x, s.p.z, .02, s.p.y + .15, 'solid').y; if (s.p.y < g + .06) { this.smash(s, g); continue }
      }
      s.mesh.position.copy(s.p)
    }
    this.updateShards(dt)
  }
  smash(s, floor) {
    s.state = 'gone'; s.mesh.visible = false; this.shatter(PROFILE[s.k], s.p, s.mesh.quaternion, s.v, { floor, uv: v => (2 - s.k + v * .996 + .002) / 3, mat: (uQ, uT) => lit(this.kit, { uMap: { value: this.tex.vase }, uUseMap: { value: 2 }, uQ, uT }, SHARDS) }); this.onSmash?.(s)
  }
  // break anything that was spun on a lathe into 72 pieces
  shatter(prof, at0, turned, vel, o) {
    const pr = new T.SplineCurve(prof.map(p => new T.Vector2(Math.max(p[0], 1e-4), p[1]))).getPoints(64), nu = 9, nv = 8, thick = o.thick || .007, fling = o.fling || 9, S = new Solid(), P = [], j = () => (Math.random() - .5) * .75, U = [], Vv = []; for (let b = 0; b <= nv; b++) { U.push(Array.from({ length: nu }, () => j())); Vv.push(Array.from({ length: nu }, () => b === 0 || b === nv ? 0 : j() * .8)) }
    const at = (u, v, d) => { const i = clamp(v, 0, 1) * 64, k = Math.min(63, Math.floor(i)), f = i - k, r = Math.max(.002, mix(pr[k].x, pr[k + 1].x, f)), y = mix(pr[k].y, pr[k + 1].y, f), a = u * Math.PI * 2, tx = pr[k + 1].x - pr[k].x, ty = pr[k + 1].y - pr[k].y, l = Math.hypot(tx, ty) || 1; return [V3((r - d * ty / l) * Math.sin(a), y + d * tx / l, (r - d * ty / l) * Math.cos(a)), V3(ty / l * Math.sin(a), -tx / l, ty / l * Math.cos(a))] }
    for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) {
      const c = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].map(([x, y]) => [(x + U[y][x % nu]) / nu, (y + Vv[y][x % nu]) / nv]), k = P.length, M = 4, g = [], pos = [], nor = [], uv = [], id = [], mid = at((c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2, .003)[0]
      for (const side of [0, thick]) for (let y = 0; y <= M; y++) for (let x = 0; x <= M; x++) { const e = x / M, f = y / M, u = mix(mix(c[0][0], c[1][0], e), mix(c[3][0], c[2][0], e), f), v = mix(mix(c[0][1], c[1][1], e), mix(c[3][1], c[2][1], e), f), [q, n] = at(u, v, side); pos.push(q.x - mid.x, q.y - mid.y, q.z - mid.z); nor.push(...(side ? n.negate() : n).toArray()); uv.push(u, o.uv ? o.uv(v) : v) }
      const n1 = M + 1, sq = n1 * n1; for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const q = y * n1 + x; id.push(q, q + 1, q + n1, q + 1, q + n1 + 1, q + n1, sq + q, sq + q + n1, sq + q + 1, sq + q + 1, sq + q + n1, sq + q + n1 + 1) } const rim = []; for (let x = 0; x < M; x++) rim.push([x, x + 1], [M * n1 + x + 1, M * n1 + x]); for (let y = 0; y < M; y++) rim.push([(y + 1) * n1, y * n1], [y * n1 + M, (y + 1) * n1 + M]); for (const [p, q] of rim) id.push(p, sq + p, q, q, sq + p, sq + q)
      const G2 = new T.BufferGeometry(); G2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G2.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G2.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); G2.setIndex(id); S.add(G2, [1, 1, 1], .2, 0, { part: k })
      const w = mid.clone().applyQuaternion(turned).add(at0), out = w.clone().sub(at0).setY(0); P.push({ p: w, q: turned.clone(), v: V3(vel.x * .5 + out.x * fling + (Math.random() - .5) * 1.5, Math.random() * 2.4 + .4, vel.z * .5 + out.z * fling + (Math.random() - .5) * 1.5), w: V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(26), up: at((c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2, 0)[1], life: 0 })
    }
    const uQ = { value: Array.from({ length: 72 }, () => new T.Vector4(0, 0, 0, 1)) }, uT = { value: Array.from({ length: 72 }, () => new T.Vector4()) }, m = o.mat(uQ, uT); m.side = T.DoubleSide; this.relight(m, V3(at0.x, o.floor + .15, at0.z)); const mesh = this.mesh(S.geo(), m); mesh.renderOrder = o.order || 0; const b = { P, uQ, uT, mesh, rest: 0 }; this.shards.push(b); this.placeShards(b)
  }
  updateShards(dt) {
    const q = new T.Quaternion(), n = V3(); for (const b of this.shards) {
      if (b.rest > 4) continue; let still = true
      for (const s of b.P) { if (s.done) continue; still = false; s.life += dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); const w = s.w.length(); if (w > 1e-3) s.q.premultiply(q.setFromAxisAngle(n.copy(s.w).divideScalar(w), w * dt)); const g = this.world.ground(s.p.x, s.p.z, .0, s.p.y + .1, 'solid').y + .008; if (s.p.y < g) { s.p.y = g; if (s.v.y < -1.2) { this.onTinkle?.(-s.v.y); s.w.multiplyScalar(.55).add(V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(8)) } s.v.y = Math.abs(s.v.y) * .28; s.v.x *= .72; s.v.z *= .72; n.copy(s.up).applyQuaternion(s.q); const f = V3(0, n.y > 0 ? 1 : -1, 0); q.setFromUnitVectors(n, f); s.q.slerp(q.multiply(s.q), .25); s.w.multiplyScalar(.6); if (s.v.length() < .12 && s.life > .7) s.done = true } const p = this.world.push(s.p, .02, .02, .0); if (p) { s.v.x *= -.3; s.v.z *= -.3 } }
      b.rest = still ? b.rest + 1 : 0; this.placeShards(b)
    }
  }
  placeShards(b) { b.P.forEach((s, i) => { b.uQ.value[i].set(s.q.x, s.q.y, s.q.z, s.q.w); b.uT.value[i].set(s.p.x, s.p.y, s.p.z, 0) }) }

  // ---------------------------------------------------------------- the scale, the jar on it, and the case it opens
  makeScale() {
    const J = this.world.jar, S = new Solid(), y = J.top, c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#f4ecd8'; x.fillRect(0, 0, 512, 512); x.translate(256, 256); x.fillStyle = x.strokeStyle = '#1b1712'; x.textAlign = 'center'; x.textBaseline = 'middle'
    for (let i = 0; i <= 40; i++) { const a = (-135 + i * 270 / 40) * Math.PI / 180; x.save(); x.rotate(a); x.fillRect(i % 5 ? -1.5 : -4, -226, i % 5 ? 3 : 8, i % 5 ? 16 : 30); x.restore() } x.lineWidth = 26; x.strokeStyle = '#c8452a'; x.beginPath(); x.arc(0, 0, 186, (-90 + 54) * Math.PI / 180, (-90 + 135) * Math.PI / 180); x.stroke()
    x.font = '600 46px Georgia, serif'; ['0', '1', '2', '3', '4', '5'].forEach((t, i) => { const a = (-135 + i * 54) * Math.PI / 180; x.fillText(t, Math.sin(a) * 148, -Math.cos(a) * 148) }); x.font = 'italic 34px Georgia, serif'; x.fillText('kilos of cat', 0, 92)
    this.dialTex = drawn(c); this.dialTex.colorSpace = T.SRGBColorSpace; this.dialTex.anisotropy = 8
    S.box(.30, .10, .27, ENAMEL, .22, 0, { at: [0, .062, .0] }).box(.32, .022, .29, BRASS, .3, 1, { at: [0, .011, 0] }).lathe([[0, .108], [.05, .11], [.045, .125], [.028, .135], [.026, .158], [.05, .166], [.06, .170]], BRASS, .26, 1, { at: [0, 0, .02] })
    S.lathe([[0, .166], [.12, .167], [.168, .172], [.178, .186], [.180, .186], [.172, .170], [.12, .1645], [0, .1635]], BRASS, .2, 1, { at: [0, 0, .02], fine: 0 }).box(.05, .30, .035, ENAMEL, .22, 0, { at: [0, .25, -.155] }).cyl(.118, .118, .05, BRASS, .24, 1, { at: [0, .41, -.165], turn: [Math.PI / 2, 0, 0], seg: 56 }).add(new T.RingGeometry(0, .106, 56), [1, 1, 1], .3, 0, { at: [0, .41, -.139] })
    this.scaleMat = lit(this.kit, { uMap: { value: this.dialTex }, uUseMap: { value: 1 } }); this.scale = this.mesh(S.geo(), this.scaleMat, [J.x, y, J.z - .02]); this.relight(this.scaleMat, V3(J.x, y + .25, J.z))
    const N = new Solid().box(.006, .092, .003, [.35, .02, .015], .3, 0, { at: [0, .036, 0] }).cyl(.011, .011, .008, BRASS, .25, 1, { turn: [Math.PI / 2, 0, 0] }); this.needle = this.mesh(N.geo(), this.scaleMat, [J.x, y + .41, J.z - .02 - .134]); this.needleA = 0
    const r = J.r, w = J.wall, h = J.h, prof = [[0, 0], [r - .01, 0], [r, .008], [r, h - .02], [r + .004, h - .008], [r + .003, h], [r - w, h], [r - w - .001, h - .012], [r - w, .02], [r - w - .012, .012], [0, .011]]; this.jarMat = glass(this.kit, [.75, .95, .88], 1); this.jar = this.mesh(new Solid().lathe(prof, [1, 1, 1], .05, 0, { seg: 64 }).geo(), this.jarMat, [J.x, J.y0, J.z]); this.jar.renderOrder = 5; this.relight(this.jarMat, V3(J.x, J.y0 + .2, J.z))
  }
  makeCase() {
    const C = this.world.case, s = C.s, h = C.h, g = this.caseG = new T.Group(); this.root.add(g); g.position.set(C.x, C.y, C.z); const t = .009, S = new Solid(); for (const [w, a, d, p] of [[s, h, t, [0, h / 2, s / 2]], [s, h, t, [0, h / 2, -s / 2]], [t, h, s, [s / 2, h / 2, 0]], [t, h, s, [-s / 2, h / 2, 0]], [s, t, s, [0, h, 0]]]) S.box(w, a, d, [1, 1, 1], .05, 0, { at: p })
    this.caseMat = glass(this.kit, [.7, .95, .85], .8); const q = this.mesh(S.geo(), this.caseMat, [0, 0, 0], g); q.renderOrder = 6; this.relight(this.caseMat, V3(C.x, C.y + .3, C.z))
    const B = new Solid(); for (const k of [-1, 1]) B.box(s + .02, .022, .016, BRASS, .25, 1, { at: [0, .011, k * s / 2] }).box(.016, .022, s + .02, BRASS, .25, 1, { at: [k * s / 2, .011, 0] }); for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(.009, h, .009, [.35, .5, .45], .1, 0, { at: [a * s / 2, h / 2, b * s / 2] }); B.cyl(.03, .035, .03, BRASS, .25, 1, { at: [0, h + .018, 0] }).cyl(.003, .003, 4, STEEL, .3, 1, { at: [0, h + 2, 0], seg: 8 }); this.metalMat = lit(this.kit); this.relight(this.metalMat, V3(C.x, C.y + .3, C.z)); this.mesh(B.geo(), this.metalMat, [0, 0, 0], g)
    // the Golden Sardine
    const F = new Solid(), nx = 90, ny = 40, L2 = .105, pos = [], idx = [], hh = u => .030 * Math.pow(Math.sin(Math.PI * Math.pow(u, .62)), .8) + .003, sc = (u, a) => { const r = u * 26, k = Math.floor(r), f = r - k, q = (a / Math.PI * 9 + (k & 1) * .5); return u > .20 && u < .86 ? .0011 * (1 - f) * Math.pow(Math.abs(Math.cos(q * Math.PI)), .5) : 0 }
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const u = i / nx, a = j / ny * Math.PI * 2, r = hh(u) + sc(u, a); pos.push((u - .5) * -2 * L2 * .86 + .01, r * Math.cos(a), r * .50 * Math.sin(a)); if (i < nx && j < ny) { const b = i * (ny + 1) + j; idx.push(b, b + ny + 1, b + 1, b + 1, b + ny + 1, b + ny + 2) } } const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals(); F.add(bg, GOLD, .20, 1, { glow: 1 })
    const fin = (pts, at) => { const s2 = new T.Shape(pts.map(p => new T.Vector2(...p))), e = new T.ExtrudeGeometry(s2, { depth: .0025, bevelEnabled: true, bevelSize: .0012, bevelThickness: .0012, bevelSegments: 2 }); F.add(e, GOLD, .26, 1, { at, glow: 1 }) }; fin([[0, 0], [-.045, .034], [-.036, .004], [-.036, -.004], [-.045, -.034]], [-.078, 0, -.00125]); fin([[-.02, 0], [-.023, .011], [.008, .008], [.018, 0]], [0, .028, -.00125]); fin([[-.01, 0], [-.018, -.013], [.008, -.004]], [.02, -.026, -.00125]); for (const k of [-1, 1]) F.ball(.0052, [.02, .02, .02], .08, 0, { at: [.082, .006, k * .0085] }).add(new T.TorusGeometry(.0058, .0013, 8, 24), GOLD, .2, 1, { at: [.082, .006, k * .0096] })
    this.fishMat = lit(this.kit, { uGlow: { value: 0 }, uGlowC: { value: V3(1, .60, .17) } }, '#define GILT\n'); this.fish = this.mesh(F.geo(), this.fishMat, [C.x, C.y + .20, C.z]); this.fishTaken = false; this.relight(this.fishMat, V3(C.x, C.y + .2, C.z)); this.mesh(new Solid().lathe([[0, 0], [.075, 0], [.078, .008], [.06, .018], [.02, .03], [.010, .05], [.008, .13], [.018, .142], [.02, .146], [0, .146]], BRASS, .22, 1, { fine: 0 }).lathe([[0, 0], [.14, 0], [.145, .006], [.14, .012], [0, .012]], [.20, .012, .02], .9, 0).geo(), this.metalMat, [C.x, C.y, C.z])
  }

  // ---------------------------------------------------------------- the robot vacuum
  makeVac(V) {
    this.vacC = { ...V }
    const S = new Solid(), W = [.60, .61, .60]; S.lathe([[0, .018], [.150, .018], [.166, .026], [.170, .036], [.170, .056], [.166, .062]], BLACK, .4, 0, { seg: 64 }).lathe([[.165, .060], [.168, .066], [.166, .080], [.156, .0885], [.120, .0905], [0, .0908]], W, .18, 0, { seg: 64 }).lathe([[.052, .090], [.053, .098], [.049, .1035], [0, .1045]], BLACK, .16, 0, { seg: 40 }).add(new T.TorusGeometry(.0505, .0022, 8, 48), [1, 1, 1], .4, 0, { at: [0, .1025, 0], turn: [Math.PI / 2, 0, 0], glow: 1 })
    for (const z of [-1, 1]) S.box(.016, .0035, .022, [.2, .2, .2], .3, 0, { at: [.098, .0915, z * .018] }).cyl(.026, .026, .022, BLACK, .8, 0, { at: [0, .026, z * .112], turn: [Math.PI / 2, 0, 0], seg: 20 }); S.box(.05, .012, .09, [.02, .02, .02], .3, 0, { at: [.146, .073, 0], glow: 0 }); for (const z of [-1, 1]) S.ball(.0085, [1, 1, 1], .2, 0, { at: [.1665, .0735, z * .026], glow: 2.2, seg: 14 })
    this.vacMat = lit(this.kit, { uGlowC: { value: V3(.2, .8, 1) } }); const g = this.vacG = new T.Group(); this.root.add(g); this.vacBody = this.mesh(S.geo(), this.vacMat, [0, 0, 0], g); const B = new Solid(); for (let i = 0; i < 3; i++) for (let k = -3; k <= 3; k++) B.box(.062, .0015, .0014, [.03, .03, .03], .8, 0, { at: [Math.cos(i * 2.094 + k * .06) * .036, 0, Math.sin(i * 2.094 + k * .06) * .036], turn: [0, -(i * 2.094 + k * .06), 0] }); this.brush = this.mesh(B.geo(), this.vacMat, [.108, .010, -.108], g)
    this.vac = { x: V.home[0], z: V.home[1], yaw: Math.PI / 2, v: 0, mode: 'patrol', s: 0, t: 0, eaten: 0, puff: 0 }; const D = this.dock = { x: V.dock[0], z: V.dock[1] }; this.mesh(new Solid().box(.26, .20, .10, [.60, .61, .60], .25, 0, { at: [0, .10, .19] }).box(.30, .016, .34, BLACK, .5, 0, { at: [0, .008, .08] }).box(.03, .008, .006, [1, 1, 1], .4, 0, { at: [0, .155, .137], glow: 1 }).geo(), this.dockMat = lit(this.kit, { uGlowC: { value: V3(.2, .8, 1) } }), [D.x, 0, D.z]); this.relight(this.dockMat, V3(D.x, .2, D.z)); this.world.boxes.push({ x0: D.x - .13, x1: D.x + .13, y0: 0, y1: .2, z0: D.z + .14, z1: D.z + .24, tag: 'dock', only: '', on: true })
  }
  updateVac(dt, s) {   // s: {liquid, x, y, z, alarm, cat:{x,y,z}}
    const v = this.vac, W = this.world, [cx, cz] = this.vacC.c, R = this.vacC.r; v.t += dt; if (v.mode === 'stuck') { this.event = null; v.v = 0; this.vacG.position.set(v.x, 0, v.z); this.vacG.rotation.y = v.yaw; this.vacMat.uniforms.uGlowC.value.set(3.2, .10, .06).multiplyScalar(.5 + .5 * Math.sin(this.t * 18)); this.relight(this.vacMat, V3(v.x, .15, v.z), ease(8, dt)); return } v.rest = Math.max(0, (v.rest || 0) - dt); let tx, tz, sp; const turbo = s.alarm ? 1.5 : 1, near = !v.rest && s.liquid && (this.vacC.west ? s.x < -.3 && s.x > -7.5 : s.x > .3) && s.y < .25 && Math.hypot(s.x - v.x, s.z - v.z) < (s.alarm ? 4 : 2.1); this.event = null
    if (v.mode === 'patrol' && near) { v.mode = 'chase'; v.t = 0; this.event = 'spot' } else if (v.mode === 'chase' && !near && v.t > .6) { v.mode = 'patrol' }
    if (v.mode === 'patrol') { v.s += dt * .34 * turbo; const a = v.s, c = Math.cos(a), z = Math.sin(a), k = R / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(z), 5), .2); tx = cx + c * k; tz = cz + z * k; if (Math.hypot(tx - v.x, tz - v.z) > 1.1) { let b = 9, q = 0; for (let i = 0; i < 48; i++) { const e = i / 48 * Math.PI * 2, x = Math.cos(e), y = Math.sin(e), l = R / Math.pow(Math.pow(Math.abs(x), 5) + Math.pow(Math.abs(y), 5), .2), d = Math.hypot(cx + x * l - v.x, cz + y * l - v.z); if (d < b) { b = d; q = e } } v.s = q + .3 } sp = .62 * turbo } else if (v.mode === 'chase') { tx = s.x; tz = s.z; sp = .92 * turbo } else if (v.mode === 'carry') { const H = this.vacC.drop; tx = H ? H[0] : this.dock.x; tz = H ? H[1] : this.dock.z - .1; sp = 1.7; if (!H && (Math.abs(v.x - 5.2) < 1.6 && v.x > 3.2 || v.z < -1.8)) { tx = 3.0; tz = v.z < 0 ? -1.5 : 1.9; if (v.x < 3.4) { tx = 1.6; tz = 2 } } if (Math.hypot((H ? H[0] : this.dock.x) - v.x, (H ? H[1] : this.dock.z) - v.z) < .42 || v.t > 6) { v.mode = 'spit'; v.t = 0; this.event = 'spit' } } else { tx = v.x + Math.cos(v.yaw); tz = v.z - Math.sin(v.yaw); sp = 0; if (v.t > 2.6) { v.mode = 'patrol'; v.t = 0; v.rest = 4 } }
    if (v.wait > 0) { v.wait -= dt; sp = -.25 }
    let d = Math.atan2(-(tz - v.z), tx - v.x) - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const tr = clamp(d * 5, -3.2, 3.2) * (v.mode === 'spit' ? 0 : 1); v.yaw += tr * dt + (v.mode === 'spit' ? dt * 5 * Math.exp(-v.t * 1.5) : 0); v.v += (sp * (Math.abs(d) > 1.2 ? .25 : 1) - v.v) * ease(6, dt); const p = { x: v.x + Math.cos(v.yaw) * v.v * dt, y: 0, z: v.z - Math.sin(v.yaw) * v.v * dt }; W.push(p, .172, .09, .005); v.dx = (p.x - v.x) / (dt || 1); v.dz = (p.z - v.z) / (dt || 1); v.x = p.x; v.z = p.z
    if (s.cat && s.cat.y < .085) { const dx = s.cat.x - v.x, dz = s.cat.z - v.z, q = Math.hypot(dx, dz); if (q < .29 && !(v.wait > 0)) { v.wait = .35; v.yaw += (Math.random() - .5) * 1.2; this.event = 'boop' } }
    v.puff += ((v.mode === 'carry' ? 1 : 0) - v.puff) * ease(7, dt); const k = 1 + v.puff * (.10 + Math.sin(this.t * 22) * .025); this.vacG.position.set(v.x, v.mode === 'carry' ? Math.abs(Math.sin(this.t * 19)) * .006 : 0, v.z); this.vacG.rotation.y = v.yaw; this.vacBody.scale.set(k, 1 + v.puff * .35, k); this.brush.rotation.y -= dt * 26; const c = this.vacMat.uniforms.uGlowC.value; c.lerp(v.mode === 'chase' || s.alarm ? V3(3.2, .10, .06) : v.mode === 'spit' ? V3(1.6, 1.2, .1) : v.mode === 'carry' ? V3(.3, 2.4, .4) : V3(.25, 1.1, 1.5), ease(9, dt)); this.relight(this.vacMat, V3(v.x, .15, v.z), ease(8, dt))
  }

  // ---------------------------------------------------------------- lasers, bars, lamps
  makeLasers() {
    const n = this.world.lasers.length, p = [], q = [], ix = []; this.world.lasers.forEach((l, i) => { for (const z of [-1.27, 1.27]) for (const s of [-1, 1]) { p.push(0, l.y, z); q.push(s, i) } const b = i * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3) }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('q', new T.Float32BufferAttribute(q, 2)); g.setIndex(ix); this.laserOn = 1
    this.beams = this.mesh(g, glow(`in vec3 position; in vec2 q; uniform float uPx; out vec3 vP; out vec2 vQ; out float vW; void main() { vec3 e = vec3(uEye.x, uEye.y*uMir, uEye.z), p = position, V = e-p; vec3 S = normalize(cross(vec3(0., 0., 1.), vec3(e.x, e.y-p.y, 0.))); vW = max(.016, uPx*length(V)*5.); p += S*vW*q.x; vP = p; vQ = q; gl_Position = proj(p); }`, `in vec3 vP; in vec2 vQ; in float vW; void main() { float d = abs(vQ.x)*vW, k = exp(-d*d/(.0022*.0022))*2.6+exp(-d*320.)*.40+exp(-d*90.)*.05; float f = .82+.18*noise(vec2(vP.z*26.+vQ.y*9., uTime*2.2+vQ.y)); k *= smoothstep(1., .55, abs(vQ.x)); vec3 c = vec3(1., .045, .06)*k*f*uLaser*3.; c += vec3(1., .5, .5)*exp(-d*d/(.0011*.0011))*uLaser*1.6; c *= smoothstep(.22, .95, length(uEye-vP)); o = vec4(c/(1.+max(c.r, max(c.g, c.b))), 0.); }`, {})); this.beams.renderOrder = 8
    const S = new Solid(); for (const z of [-1, 1]) { S.box(.05, 2.16, .022, [.035, .036, .04], .35, .4, { at: [0, 1.08, z * 1.284] }); for (const l of this.world.lasers) S.cyl(.013, .016, .016, STEEL, .25, 1, { at: [0, l.y, z * 1.270], turn: [Math.PI / 2, 0, 0], seg: 18 }).cyl(.0075, .0075, .004, [1, 1, 1], .3, 0, { at: [0, l.y, z * 1.260], turn: [Math.PI / 2, 0, 0], seg: 14, glow: 3 }) } this.emitMat = lit(this.kit, { uGlowC: { value: V3(3, .1, .1) } }); this.mesh(S.geo(), this.emitMat); this.relight(this.emitMat, V3(-.4, .8, 0))
    
  }
  makeBeacons() {
    const B = new Solid(); for (const x of [-1, 1]) B.cyl(.05, .055, .02, BLACK, .4, 0, { at: [x * .285, 3.72, 0], turn: [0, 0, Math.PI / 2] }).ball(.045, [.5, .01, .01], .1, 0, { at: [x * .30, 3.72, 0], glow: 1 }); this.beaconMat = lit(this.kit, { uGlow: { value: 0 }, uGlowC: { value: V3(9, .25, .15) } }); this.mesh(B.geo(), this.beaconMat); this.relight(this.beaconMat, V3(-1, 3.4, 0))
  }
  makeGrille() { const a = this.world.grille, S = new Solid(), n = Math.round(2 * a.half / a.pitch); for (let i = 0; i <= n; i++) S.cyl(a.r, a.r, 3.55, STEEL, .32, 1, { at: [0, 1.775, i * a.pitch - a.half], seg: 10 }).cyl(.0005, a.r, .03, STEEL, .3, 1, { at: [0, -.0, i * a.pitch - a.half], turn: [Math.PI, 0, 0], seg: 10 }); for (let k = 0; k < 7; k++) S.box(.026, .014, 2 * a.half, STEEL, .3, 1, { at: [0, .30 + k * .5, 0] }); this.grilleMat = lit(this.kit); this.grille = this.mesh(S.geo(), this.grilleMat, [0, 3.62, 0]); this.relight(this.grilleMat, V3(-.5, 1, 0)); this.grille.visible = false }
  makeTreats() {
    const s = new T.Shape(); s.moveTo(.03, 0); s.quadraticCurveTo(.012, .019, -.012, .006); s.lineTo(-.03, .016); s.lineTo(-.025, 0); s.lineTo(-.03, -.016); s.lineTo(-.012, -.006); s.quadraticCurveTo(.012, -.019, .03, 0); const e = new T.ExtrudeGeometry(s, { depth: .007, bevelEnabled: true, bevelSize: .0035, bevelThickness: .0035, bevelSegments: 4, curveSegments: 18 }); e.translate(0, 0, -.0035); const g = new Solid().add(e, [.86, .42, .09], .38, 0, { glow: .22 }).ball(.0028, [.1, .04, .01], .5, 0, { at: [.016, .004, .0068], seg: 10 }).ball(.0028, [.1, .04, .01], .5, 0, { at: [.016, .004, -.0068], seg: 10 }).geo(), m = this.treatMat = lit(this.kit, { uGlowC: { value: V3(1.5, .72, .16) } }); { const q = this.N.treats(this.L)[0]; this.relight(m, V3(q[0], q[1] + .24, q[2])) }
    this.treats = this.N.treats(this.L).map(p => { const rides = typeof p === 'string'; return { on: true, vac: rides, by: p, p: rides ? V3() : V3(...p), mesh: this.mesh(g, m, rides ? [0, 0, 0] : p) } })   // some ride on things that move
  }
  // dust in the moonlight, and faint cones under the lamps
  makeAir() {
    const n = 420, M = G.uMoonD.value, mx = M.x / M.y, mz = M.z / M.y, p = [], q = []; for (let i = 0; i < n; i++) { const e = i % 2, y = Math.random() * 3.6, x = (e ? 3.1 : -6.9) + Math.random() * 4.2 - mx * (4.8 - y), z = Math.random() * 2.3 - 1.15 - mz * (4.8 - y); p.push(x, y, z); q.push(Math.random(), Math.random() * 6.28) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('q', new T.Float32BufferAttribute(q, 2))
    this.dust = new T.Points(g, glow(`in vec3 position; in vec2 q; uniform float uPx; out float vA; void main() { vec3 p = position+vec3(sin(uTime*.13+q.y)*.16, sin(uTime*.09+q.y*2.)*.13, cos(uTime*.11+q.y*3.)*.16); float d = length(uEye-p); vA = (.35+.65*sin(uTime*(.5+q.x)+q.y)*.5+.5)*smoothstep(.25, .8, d)*smoothstep(7., 3., d); gl_Position = proj(p); gl_PointSize = clamp((.0022+.0026*q.x)/(uPx*d), 1.2, 9.); }`, `in float vA; void main() { vec2 q = gl_PointCoord*2.-1.; float r = dot(q, q); if (r > 1.) discard; o = vec4(vec3(.42, .55, .85)*vA*(1.-r)*.14*(1.-.6*uAlarm), 0.); }`, {})); this.dust.frustumCulled = false; this.dust.renderOrder = 7; this.root.add(this.dust)
    const S = [], N = [], C = [], K = [], I = []; for (const s of this.kit.spots) { const len = (s.at.y - .02) / Math.max(.3, -s.dir.y) * .62, r = Math.tan(Math.acos(s.cos)) * .72, u = V3(0, 1, 0).cross(s.dir).normalize(), w = V3().crossVectors(s.dir, u), b = S.length / 3; for (let i = 0; i <= 28; i++) for (const t of [.03, 1]) { const a = i / 28 * 6.2832, n2 = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)), p2 = s.at.clone().addScaledVector(s.dir, len * t).addScaledVector(n2, r * len * t + .03); S.push(...p2.toArray()); N.push(...n2.toArray()); C.push(...s.col.toArray().map(v => v * Math.min(1, s.I / 40))); K.push(t); if (i < 28) { const q = b + i * 2; if (t < .5) I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) } } }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(S, 3)); cg.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); cg.setAttribute('col', new T.Float32BufferAttribute(C, 3)); cg.setAttribute('k', new T.Float32BufferAttribute(K, 1)); cg.setIndex(I); this.cones = this.mesh(cg, glow(`in vec3 position, normal, col; in float k; out vec3 vP, vN, vC; out float vK; void main() { vP = position; vN = normal; vC = col; vK = k; gl_Position = proj(vP); }`, `in vec3 vP, vN, vC; in float vK; void main() { vec3 V = normalize(uEye-vP); float f = pow(abs(dot(normalize(vN), V)), 2.4), a = f*pow(max(1.-vK, 0.), 1.7)*.05*(.7+.6*noise(vP.xz*2.+uTime*.05))*smoothstep(.2, 1.2, length(uEye-vP)); o = vec4(vC*a*(1.-.8*uAlarm), 0.); }`, {})); this.cones.renderOrder = 7
  }
  update(dt, s) {
    this.t += dt; const W = this.world, a = G.uAlarm.value; this.laserOn += ((s.lasers ? 1 : 0) - this.laserOn) * ease(12, dt); G.uLaser.value = this.laserOn * (s.zap > 0 ? .4 + .6 * Math.abs(Math.sin(this.t * 60)) : 1); if (this.beams) { this.beams.visible = this.laserOn > .01; this.emitMat.uniforms.uGlow.value = this.laserOn } this.beaconMat.uniforms.uGlow.value = a * (.5 + .5 * Math.sin(this.t * 9.2))
    if (this.needle) { const ta = mix(-135, 135, clamp(s.weight)) + Math.sin(this.t * 14) * 1.6 * (s.weight > .02 && s.weight < .97 ? 1 : 0); this.needleA += (ta - this.needleA) * ease(5, dt); this.needle.rotation.z = -this.needleA * Math.PI / 180; this.caseG.position.y = W.case.y + W.case.lift * W.case.max }
    if (this.grille) { this.grille.visible = W.grille.down > .001; this.grille.position.y = (1 - W.grille.down) * 3.6 } for (const f of this.moving) f(dt, s)
    for (const t of this.treats) { t.mesh.visible = t.on; if (!t.on) continue; if (t.by === 'vac') t.p.set(this.vac.x, .185, this.vac.z); else if (t.vac) t.p.copy(this[t.by].top); t.mesh.position.set(t.p.x, t.p.y + Math.sin(this.t * 2.3 + t.p.x) * .009, t.p.z); t.mesh.rotation.y = this.t * 1.7 + t.p.x }
    // the six nearest things that throw a soft shadow
    const P = G.uProp.value, Lp = G.uPropL.value, w = G.uPropW.value; let g = 0; const put = (o, balls, x, y, z) => { if (g > 5) return; this.kit.update(this.tmp || (this.tmp = this.kit.make()), V3(x, y + .2, z), 1); const l = this.tmp.top[0]; if (l && l[0] > .02) { Lp[g].copy(l[2].at); w[g] = .72 } else { Lp[g].set(x + 3, 6, z + 1); w[g] = .25 } for (let i = 0; i < 3; i++) { const b = balls[i]; if (b) P[g * 3 + i].set(x + b[0], y + b[1], z + b[2], b[3]); else P[g * 3 + i].set(0, -9, 0, 0) } g++ }
    const v = this.vac; for (const c of this.casters) { const p = c.at(); if (p) put(c, c.balls, ...p) } if (v) put(v, [[0, .05, 0, .085], [.07, .045, .07, .08], [-.07, .045, -.07, .08]], v.x, 0, v.z); for (const s2 of this.vases) if (s2.state !== 'gone') put(s2, [[0, s2.h * .25, 0, s2.r * .75], [0, s2.h * .6, 0, s2.r], [0, s2.h * .9, 0, s2.r * .4]], s2.p.x, s2.p.y, s2.p.z); for (; g < 6; g++) for (let i = 0; i < 3; i++) P[g * 3 + i].set(0, -9, 0, 0)
  }
}
