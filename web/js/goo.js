// The liquid. About 1,950 droplets that push apart when crowded and cling together when stretched
// (double density relaxation, after Clavet, Beaudoin and Poulin 2005). The skin over them is drawn in liquid.js.

export class Goo {
  constructor(n, spacing) {
    this.n = n; this.s = spacing; this.h = spacing * 1.95; this.rp = spacing * 0.48
    const f = k => new Float32Array(n * k)
    this.x = f(3); this.p = f(3); this.v = f(3); this.crowd = f(1).fill(1); this.den = f(1); this.near = f(1); this.state = new Uint8Array(n)   // 0 free, 1 gone for good, 2 in the vacuum, 3 inside something that hides him
    this.ground = new Uint8Array(n); this.side = new Uint8Array(n); this.wn = f(2); this.hit = new Int16Array(n); this.boxes = []; this.solids = []; this.pairs = new Int32Array(n * 60); this.pq = new Float32Array(n * 30); this.np = 0
    this.TS = 8192; this.head = new Int32Array(this.TS); this.next = new Int32Array(n); this.key = new Int32Array(n)
    this.k = 18; this.kn = 55; this.visc = 8; this.visc2 = 26; this.thick = 0; this.pace = 0; this.spread = 1; this.free = n; this.tall = 0; this.top = 0; this.low = 0; this.g = 9.8; this.rho0 = this.restDensity() * 0.98
    this.move = { x: 0, z: 0 }; this.focus = { x: 0, y: 0, z: 0 }; this.lo = { x: 0, y: 0, z: 0 }; this.hi = { x: 0, y: 0, z: 0 }; this.pull = 1; this.jarCount = 0; this.inJar = new Uint8Array(n); this.ductPush = 0; this.jarLift = false; this.vac = null; this.drain = false; this.wall = { x: 0, z: 0 }; this.light = .22; this.guide = null
  }
  restDensity() {   // what a droplet feels in the middle of an evenly packed crowd
    const { s, h } = this; let r = 0
    for (let k = -5; k <= 5; k++) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const o = (k & 1) * s / 2, d = Math.hypot(i * s + o, j * s + o, k * s); if (d > 1e-9 && d < h) r += (1 - d / h) ** 2 }
    return r
  }
  findPairs() {
    const { x, n, h, head, next, key, TS, state } = this, ih = 1 / h, H2 = h * h * 1.2; head.fill(-1)
    for (let i = 0; i < n; i++) {
      if (state[i]) { key[i] = -1; continue }
      const a = Math.floor(x[i * 3] * ih) + 512, b = Math.floor(x[i * 3 + 1] * ih) + 256, c = Math.floor(x[i * 3 + 2] * ih) + 512, k = a | b << 10 | c << 20; key[i] = k
      const t = (a * 73856093 ^ b * 19349663 ^ c * 83492791) & TS - 1; next[i] = head[t]; head[t] = i
    }
    const P = this.pairs, max = P.length - 2, jar = this.inJar, rim = this.rim || -9; let m = 0   // glass keeps the inside from sticking to the outside
    for (let i = 0; i < n; i++) {
      const k = key[i]; if (k < 0 && state[i]) continue
      const a = k & 1023, b = k >> 10 & 1023, c = k >> 20 & 1023, X = x[i * 3], Y = x[i * 3 + 1], Z = x[i * 3 + 2]
      for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (let w = c - 1; w <= c + 1; w++) {
        const kk = u | v << 10 | w << 20
        for (let j = head[(u * 73856093 ^ v * 19349663 ^ w * 83492791) & TS - 1]; j >= 0; j = next[j]) {
          if (j <= i || key[j] !== kk) continue
          const dx = x[j * 3] - X, dy = x[j * 3 + 1] - Y, dz = x[j * 3 + 2] - Z; if (dx * dx + dy * dy + dz * dz < H2 && m < max && (jar[i] === jar[j] || Y > rim && x[j * 3 + 1] > rim)) { P[m++] = i; P[m++] = j }
        }
      }
    }
    this.np = m
  }
  step(dt, world, fresh = true) {   // fresh: look for neighbours again. every other step is enough
    if (!(dt > 0)) return   // speed is distance over time, so no time would mean no numbers
    const { x, p, v, n, h, pairs, np: _, den, near, state, ground } = this, ih = 1 / h, F = this.focus, mv = this.move, moving = Math.hypot(mv.x, mv.z) > 0.05
    const wide = 0.215 * this.spread * Math.sqrt(Math.max(.05, this.free / n)), rimF = 9.8 * 5 * 1.4 * n * this.s ** 3 * Math.max(.05, this.free / n) / (Math.PI * wide ** 3)   // he holds himself together at the edge only, so he lies flat like a real puddle: level on top, round at the rim
    if (fresh) this.findPairs()
    const np = this.np
    // steering, gravity, and a tug that keeps him in one piece. When he leans on a wall most of the push into it is let go, so he slides along it and does not pile up against it
    const wl = Math.hypot(this.wall.x, this.wall.z), into = wl > 1e-3 ? -(mv.x * this.wall.x + mv.z * this.wall.z) / wl : 0, ease = into > 0 ? into * .85 * clamp((wl - .012) / .05, 0, 1) / wl : 0, mvx = mv.x + this.wall.x * ease, mvz = mv.z + this.wall.z * ease
    for (let i = 0; i < n; i++) {
      if (state[i]) continue
      const a = i * 3, dx = F.x - x[a], dz = F.z - x[a + 2], dy = F.y - x[a + 1], d = Math.hypot(dx, dz), jar = this.inJar[i]; v[a + 1] -= this.g * (jar ? this.light : 1) * dt   // light in the jar, so he fills it
      const gr = ground[i] ? 1 : 0.35
      if (!jar || moving) { const k = Math.min(1, (moving ? 9 : 3.2) * gr * dt); let mx = mvx, mz = mvz; if (moving && this.side[i] && this.round(i, mx, mz, x[a] + mx * .1, x[a + 2] + mz * .1, .12)) { mx = this.ex; mz = this.ez } v[a] += (mx - v[a]) * k; v[a + 2] += (mz - v[a + 2]) * k }
      if (this.pull > 0 && !jar && d > 1e-4) {
        const f = this.pull * (d < wide ? rimF * (d / wide) ** 4 : Math.min(26, rimF + (d - wide) * 60)) * dt / d; let ex = dx, ez = dz
        if (this.side[i] && d > wide * .6 && this.round(i, dx, dz, F.x, F.z, 9)) { ex = this.ex; ez = this.ez }
        v[a] += ex * f; v[a + 2] += ez * f; if (dy > 0.25 && d < 0.6) v[a + 1] += 4 * dt }
      if (this.ductPush && x[a] < world.duct.x1 + 0.05 && x[a + 1] > world.duct.y0 - 0.1) { v[a] += this.ductPush * dt; v[a + 2] += (-(world.duct.z0 + world.duct.z1) / -2 - x[a + 2]) * 3 * dt }
      if (this.guide && !jar) { const w = this.guide(x[a], x[a + 1], x[a + 2], i); if (w) { const c = Math.min(1, w[3] * dt); v[a] += (w[0] - v[a]) * c; v[a + 1] += (w[1] - v[a + 1]) * c + this.g * dt * w[4]; v[a + 2] += (w[2] - v[a + 2]) * c } }   // a night can lead him somewhere: [speed x, y, z, how firmly, how much of his weight is carried]
      if (this.jarLift && !jar) {   // he climbs into jars. of course he does
        const J = world.jar, ex = J.x - x[a], ez = J.z - x[a + 2], r = Math.hypot(ex, ez) + 1e-5, rim = J.y0 + J.h, y = x[a + 1]
        if (r < 1.0) {
          let vr = 0, vy = 0, c = Math.min(1, 15 * dt), up = true
          if (r < J.r * 0.9 && y > rim - 0.02) { vr = 0.3; vy = -1.8 }                                  // over the opening: drop in
          else if (y > rim + 0.012) { vr = 2.0; vy = clamp((rim + 0.045 - y) * 10, -1.5, 1.5) }        // over the edge: go in
          else if (r < J.r + 0.12) { vr = r > J.r + 0.045 ? 0.5 : 0; vy = 2.5 }                        // against the glass, or the foot of the scale: climb
          else if (ez > 0.09 && Math.abs(ex) < 0.135) { v[a] += (-Math.sign(ex || 1) * 1.3 - v[a]) * c; vr = 0.2; up = false }   // behind the dial: go round it
          else if (y < J.top + this.rp * 1.5 && Math.max(Math.abs(ex), Math.abs(ez)) > J.s / 2 + this.rp * .9) { vr = .5; vy = 2.6 }   // hanging off the edge: climb back up
          else { vr = Math.min(2.6, r * 8); up = false }                                               // still spread out: gather round
          v[a] += (ex / r * vr - v[a]) * c; v[a + 2] += (ez / r * vr - v[a + 2]) * c; if (up) v[a + 1] += (vy - v[a + 1]) * c + this.g * dt
        }
      }
      if (this.drain) { const D = world.drain, ex = D.x - x[a], ez = D.z - x[a + 2], r = Math.hypot(ex, ez); if (r < 0.9) { const f = 15 * dt / (r + 0.08); v[a] += ex * f; v[a + 2] += ez * f; v[a] -= ez * f * 0.55; v[a + 2] += ex * f * 0.55; if (r < D.r && x[a + 1] < 0.03 && x[a + 1] > -0.06) v[a + 1] = Math.max(-0.30, v[a + 1] - 9 * dt) } }   // he goes down like bath water, not like a brick
      if (this.vac) { const ex = this.vac.x - x[a], ez = this.vac.z - x[a + 2], r = Math.hypot(ex, ez); if (r < 0.42 && x[a + 1] < 0.25) { const f = 7 * dt / (r + 0.10); v[a] += ex * f; v[a + 2] += ez * f; if (r < 0.105 && this.vac.eat) { state[i] = 2; continue } } }
    }
    // viscosity: neighbours that rush together share their speed. In the first moments he is as thick as syrup, so he sags in one piece before he runs
    const thick = this.thick, stiff = this.visc2 + 110 * thick
    for (let q = 0; q < np; q += 2) {
      const a = pairs[q] * 3, b = pairs[q + 1] * 3; let dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2]; const r = Math.sqrt(dx * dx + dy * dy + dz * dz), w = 1 - r * ih; if (w <= 0 || r < 1e-7) continue
      const rx = v[a] - v[b], ry = v[a + 1] - v[b + 1], rz = v[a + 2] - v[b + 2], u = (rx * dx + ry * dy + rz * dz) / r, s = Math.min(0.5, dt * w * stiff * 0.5)
      v[a] -= rx * s; v[a + 1] -= ry * s; v[a + 2] -= rz * s; v[b] += rx * s; v[b + 1] += ry * s; v[b + 2] += rz * s
      if (u > 0) { const I = dt * w * this.visc * u * 0.5 / r; dx *= I; dy *= I; dz *= I; v[a] -= dx; v[a + 1] -= dy; v[a + 2] -= dz; v[b] += dx; v[b + 1] += dy; v[b + 2] += dz }
    }
    const top = this.ductPush ? 4.2 : 7 + (this.pace + 1.9 - 7) * thick; for (let i = 0; i < n * 3; i++) { p[i] = x[i]; x[i] += Math.max(-top, Math.min(top, v[i])) * dt }
    // pressure and cohesion
    den.fill(0); near.fill(0); const Q = this.pq
    for (let q = 0; q < np; q += 2) { const a = pairs[q] * 3, b = pairs[q + 1] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], w = 1 - Math.sqrt(dx * dx + dy * dy + dz * dz) * ih; if (w <= 0) { Q[q >> 1] = 0; continue } Q[q >> 1] = w; const w2 = w * w, w3 = w2 * w, i = pairs[q], j = pairs[q + 1]; den[i] += w2; den[j] += w2; near[i] += w3; near[j] += w3 }
    const k = this.k * dt * dt, kn = this.kn * dt * dt, r0 = this.rho0; for (let i = 0; i < n; i++) { if (this.side[i]) den[i] += .32 * r0; den[i] = k * Math.max(-0.75, (den[i] - r0) / r0) * 3;   // a wall counts as company, or he would ball up and let go of it
      near[i] = kn * near[i] / r0 }
    for (let q = 0; q < np; q += 2) {
      const w = Q[q >> 1]; if (w <= 0) continue
      const i = pairs[q], j = pairs[q + 1], a = i * 3, b = j * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], r = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; let D = ((den[i] + den[j]) * w + (near[i] + near[j]) * w * w) * 0.5; const cap = (0.22 - 0.17 * thick) * this.s; if (D > cap) D = cap; else if (D < -cap) D = -cap; D /= r
      x[a] -= dx * D; x[a + 1] -= dy * D; x[a + 2] -= dz * D; x[b] += dx * D; x[b + 1] += dy * D; x[b + 2] += dz * D
    }
    this.dt = dt; this.collide(world); const idt = 1 / dt; for (let i = 0; i < n; i++) if (!state[i]) { const a = i * 3; v[a] = (x[a] - p[a]) * idt; v[a + 1] = (x[a + 1] - p[a + 1]) * idt; v[a + 2] = (x[a + 2] - p[a + 2]) * idt }
  }
  round(i, dx, dz, X, Z, reach) {   // droplet i wants to go (dx, dz), towards X, Z. If something is in its way, turn it along that and round it, whichever way is shorter
    const nx = this.wn[i * 2], nz = this.wn[i * 2 + 1], b = this.boxes[this.hit[i]], d = Math.hypot(dx, dz); if (dx * nx + dz * nz >= 0) return false
    if (b) { const z = Math.abs(nx) > .5, q0 = z ? b.z0 : b.x0, q1 = z ? b.z1 : b.x1, u = this.x[i * 3 + (z ? 2 : 0)], w = z ? Z : X, l0 = Math.abs(u - q0), l1 = Math.abs(u - q1); if (Math.min(l0, l1) > reach) return false; const s = l0 + Math.abs(w - q0) < l1 + Math.abs(w - q1) ? -d : d; this.ex = z ? 0 : s; this.ez = z ? s : 0 }
    else { const s = nx * dz - nz * dx < 0 ? -d : d; this.ex = -nz * s; this.ez = nx * s }
    return true
  }
  collide(w) {
    const { x, p, n, rp, state, ground, side, inJar } = this, e = 0.045, burst = .35 * this.dt, lo = this.lo, hi = this.hi; lo.x = lo.y = lo.z = 1e9; hi.x = hi.y = hi.z = -1e9
    for (let i = 0; i < n; i++) if (!state[i]) { const a = i * 3; if (x[a] < lo.x) lo.x = x[a]; if (x[a] > hi.x) hi.x = x[a]; if (x[a + 1] < lo.y) lo.y = x[a + 1]; if (x[a + 1] > hi.y) hi.y = x[a + 1]; if (x[a + 2] < lo.z) lo.z = x[a + 2]; if (x[a + 2] > hi.z) hi.z = x[a + 2] }
    const B = w.near(lo.x - e, hi.x + e, lo.y - e, hi.y + e, lo.z - e, hi.z + e, 'goo'), D = w.drain, S = w.slats, J = w.jar, G = w.grille, V = this.vac, jr = J ? J.r - rp * 0.8 : 0, jo = J ? J.r + J.wall + rp : 0, rim = J ? J.y0 + J.h : -9, fr = 0.90, U = w.vessel, um = rp * .8
    const nearSlat = S && lo.x < S.x1 + 0.1, nearDrain = D && lo.x < D.x + D.r + 0.1 && hi.x > D.x - D.r - 0.1 && lo.z < D.z + D.r + 0.1 && hi.z > D.z - D.r - 0.1, nearJar = J && lo.x < J.x + 0.3 && hi.x > J.x - 0.3 && lo.z < J.z + 0.3 && hi.z > J.z - 0.3 && hi.y > J.y0 - 0.1, nearG = G && G.down > 0.02 && lo.x < 0.1 && hi.x > -0.1, posts = w.posts.filter(q => q.x > lo.x - 0.2 && q.x < hi.x + 0.2 && q.z > lo.z - 0.2 && q.z < hi.z + 0.2 && q.y0 < hi.y + e && q.y1 > lo.y - e); this.boxes = B; this.solids = [...posts, ...B.filter(b => b.tag !== 'jar')]; if (V) this.solids.push({ x: V.x, z: V.z, thin: .17, y0: 0, y1: .095 }); let jars = 0, drained = 0, sucked = 0, wx = 0, wz = 0
    for (let i = 0; i < n; i++) {
      if (state[i]) { if (state[i] === 1) drained++; else if (state[i] === 2) sucked++; continue }
      const a = i * 3, X0 = x[a], Y0 = x[a + 1], Z0 = x[a + 2]; let X = X0, Y = Y0, Z = Z0, g = 0, sd = 0, hit = -1, held = false
      if (U) {   // glass of any shape. As with the jar, where he was decides which side he is on
        let d = U.dist(X, Y, Z); const d0 = U.dist(p[a], p[a + 1], p[a + 2]); held = U.stick ? inJar[i] === 1 || d0 < 0 || d < U.take : Y < U.top + .004 && (p[a + 1] > U.top ? d < U.wall * .5 : d0 < 0)
        if (held) { for (let t = 0; t < 3 && d > -um; t++) { const N = U.slope(X, Y, Z), k = d + um; X -= N[0] * k; Y -= N[1] * k; Z -= N[2] * k; if (N[1] < -.55) g = 1; d = U.dist(X, Y, Z) } inJar[i] = 1; jars++ } else { inJar[i] = 0; if (U.solid && Y < U.top && d < U.wall + rp) { const N = U.slope(X, Y, Z), k = U.wall + rp - d; X += N[0] * k; Y += N[1] * k; Z += N[2] * k; if (N[1] > .55) g = 1 } }
      }
      for (let q = 0; !held && q < B.length; q++) {
        const b = B[q], x0 = b.x0 - rp, x1 = b.x1 + rp, y0 = b.y0 - rp, y1 = b.y1 + rp, z0 = b.z0 - rp, z1 = b.z1 + rp; if (X <= x0 || X >= x1 || Y <= y0 || Y >= y1 || Z <= z0 || Z >= z1) continue
        let m = X - x0, s = 0; if (x1 - X < m) { m = x1 - X; s = 1 } if (Y - y0 < m) { m = Y - y0; s = 2 } if (y1 - Y < m) { m = y1 - Y; s = 3 } if (Z - z0 < m) { m = Z - z0; s = 4 } if (z1 - Z < m) { m = z1 - Z; s = 5 }
        if (s === 0) X = x0; else if (s === 1) X = x1; else if (s === 2) Y = y0; else if (s === 3) { Y = y1; g = 1 } else if (s === 4) Z = z0; else Z = z1; if (s < 2 || s > 3) { sd = 1; hit = q }
        if (s < 2) { Y = p[a + 1] + (Y - p[a + 1]) * 0.985; Z = p[a + 2] + (Z - p[a + 2]) * 0.96 } else if (s > 3) { Y = p[a + 1] + (Y - p[a + 1]) * 0.985; X = p[a] + (X - p[a]) * 0.96 }
      }
      if (nearSlat && X > S.x0 - rp && X < S.x1 + rp && Y > S.y0 && Y < S.y0 + S.h) { const pt = S.h / S.n, k = Math.max(0, Math.min(S.n - 1, Math.floor((p[a + 1] - S.y0) / pt))), c = S.y0 + (k + 0.5) * pt, m = S.t / 2 + rp, u = p[a + 1] >= c ? 1 : -1; if ((Y - c) * u < m) Y = c + u * m }
      let hole = false
      if (nearDrain) {
        const dx = X - D.x, dz = Z - D.z, r = Math.hypot(dx, dz); hole = D.open && (r < D.r - rp * 0.5 || p[a + 1] < -0.004)
        if (hole) {
          const m = D.r - 0.006 - rp; if (Y < rp && r > m) { X = D.x + dx / r * m; Z = D.z + dz / r * m }
          if (Y < 0.008 + rp && Y > -0.02) { const pt = 2 * D.r / D.bars, u = X - D.x + D.r, c = (Math.floor(u / pt) + 0.5) * pt - D.r + D.x, q = 0.0055 + rp * 0.7; if (Math.abs(X - c) < q) X = c + (p[a] >= c ? q : -q) }
          if (Y < -0.32) { state[i] = 1; drained++; x[a] = X; x[a + 1] = -0.6; x[a + 2] = Z; continue }
        }
      }
      if (nearJar) {
        const dx = X - J.x, dz = Z - J.z, r = Math.hypot(dx, dz), pr = Math.hypot(p[a] - J.x, p[a + 2] - J.z), py = p[a + 1], inside = Y < rim + 0.004 && (pr < J.r && py < rim + 0.005 && py > J.y0 || py > rim && r < J.r + J.wall * 0.5)   // judged by where it was, so nothing tunnels through the glass
        if (inside) { if (r > jr) { X = J.x + dx / r * jr; Z = J.z + dz / r * jr } if (Y < J.y0 + rp + 0.006) { Y = J.y0 + rp + 0.006; g = 1 } inJar[i] = 1; jars++ } else { inJar[i] = 0; if (Y < rim && Y > J.y0 - 0.06 && r < jo) { X = J.x + dx / (r + 1e-6) * jo; Z = J.z + dz / (r + 1e-6) * jo } }
      } else if (!U) inJar[i] = 0
      if (nearG && Math.abs(X) < G.r + rp && Y > 3.2 * (1 - G.down)) { const c = Math.round((Z + G.half) / G.pitch) * G.pitch - G.half, dz = Z - c, r = Math.hypot(X, dz), m = G.r + rp * 0.8; if (r < m) { X = X / (r + 1e-6) * m; Z = c + dz / (r + 1e-6) * m } }
      for (const q of posts) {
        if (held || Y > q.y1 || Y < q.y0 - rp) continue; const dx = X - q.x, dz = Z - q.z, r = Math.hypot(dx, dz) + 1e-6, f = q.foot, m = q.thin + rp
        if (f && r < f[0][0]) { let k = 1; while (k < f.length - 1 && r < f[k][0]) k++; const [r1, h1] = f[k - 1], [r2, h2] = f[k], up = (h2 - h1) / (r1 - r2), d = h1 + (r1 - Math.max(r, r2)) * up + rp - Y; if (d > 0) { const c = d / (1 + up * up); Y += c; X += dx / r * c * up; Z += dz / r * c * up; g = 1 } }   // the round foot is a low hill: he runs up and over it
        if (r < m) { X = q.x + dx / r * m; Z = q.z + dz / r * m; sd = 1 }
      }
      if (V && !V.eat) { const dx = X - V.x, dz = Z - V.z, r = Math.hypot(dx, dz), m = 0.17 + rp; if (r < m && Y < 0.095) { X = V.x + dx / (r + 1e-6) * m; Z = V.z + dz / (r + 1e-6) * m } }
      if (!hole && !held && Y < rp) { Y = rp; g = 1 }
      const cx = X - X0, cy = Y - Y0, cz = Z - Z0, c = cx * cx + cy * cy + cz * cz; if (c > 1e-10) { const l = 1 / Math.sqrt(c), out = ((X - p[a]) * cx + (Y - p[a + 1]) * cy + (Z - p[a + 2]) * cz) * l - burst; if (out > 0) { p[a] += cx * l * out; p[a + 1] += cy * l * out; p[a + 2] += cz * l * out } if (sd) { wx += cx * l; wz += cz * l; const h = Math.hypot(cx, cz); if (h > 1e-6) { this.wn[i * 2] = cx / h; this.wn[i * 2 + 1] = cz / h } } }   // pushed out of things, never thrown out of them
      if (g) { X = p[a] + (X - p[a]) * fr; Z = p[a + 2] + (Z - p[a + 2]) * fr }
      ground[i] = g; side[i] = sd; this.hit[i] = hit; x[a] = X; x[a + 1] = Y; x[a + 2] = Z
    }
    const lean = Math.min(1, this.dt * 12); this.wall.x += (wx / n - this.wall.x) * lean; this.wall.z += (wz / n - this.wall.z) * lean
    this.rim = U ? U.top : nearJar ? rim : -9; this.jarCount = jars; this.drained = drained; this.sucked = sucked
  }
  // how crowded is each droplet, and where is the middle of him?
  finish(dt) {
    const { x, n, pairs, np, state, h } = this, ih = 1 / h, K = this.kt || (this.kt = new Float32Array(n)); K.fill(0)
    for (let q = 0; q < np; q += 2) { const a = pairs[q] * 3, b = pairs[q + 1] * 3, w = 1 - Math.sqrt((x[b] - x[a]) ** 2 + (x[b + 1] - x[a + 1]) ** 2 + (x[b + 2] - x[a + 2]) ** 2) * ih; if (w > 0) { K[pairs[q]] += w; K[pairs[q + 1]] += w } }
    let mx = 0, my = 0, mz = 0, yy = 0, ys = 0, c = 0, m = 0, top = -9, low = 9; const k = 1 - Math.exp(-dt * 14)
    for (let i = 0; i < n; i++) { if (state[i]) continue; this.crowd[i] += (Math.min(1, K[i] / 6.5) - this.crowd[i]) * k; const a = i * 3; const y = x[a + 1]; mx += x[a]; my += y; mz += x[a + 2]; m++; if (this.crowd[i] > .3) { ys += y; yy += y * y; c++; if (y > top) top = y; if (y < low) low = y } }
    this.free = m; if (m) { const f = this.focus; if (!Number.isFinite(mx + my + mz)) return this.mend(dt); f.x = mx / m; f.y = my / m; f.z = mz / m; this.tall = c ? Math.sqrt(Math.max(0, yy / c - (ys / c) ** 2)) : 0; this.top = top > -9 ? top : f.y; this.low = low < 9 ? low : f.y }
  }
  mend(dt) {   // a droplet that is nowhere comes back to the middle of him. This should never be needed
    const { x, v, p, n, crowd, focus: F } = this; let k = 0; for (let i = 0; i < n; i++) { const a = i * 3; if (Number.isFinite(x[a] + x[a + 1] + x[a + 2] + v[a] + v[a + 1] + v[a + 2] + crowd[i])) continue; const r = .09 * Math.cbrt((i * .754878) % 1), t = i * 2.39996, y = 2 * ((i * .569840) % 1) - 1, q = r * Math.sqrt(1 - y * y); x[a] = F.x + q * Math.cos(t); x[a + 1] = F.y + r * y; x[a + 2] = F.z + q * Math.sin(t); v[a] = v[a + 1] = v[a + 2] = 0; p.set(x.subarray(a, a + 3), a); crowd[i] = 1; k++ } this.mended = (this.mended || 0) + k; if (k) { this.findPairs(); this.finish(dt) }
  }
  centreAt(y, r) { const X = this.x; let a = 0, b = 0, c = 0; for (let i = 0; i < this.n; i++) if (!this.state[i] && this.crowd[i] > .2 && Math.abs(X[i * 3 + 1] - y) < r) { a += X[i * 3]; b += X[i * 3 + 2]; c++ } return c > 5 ? [a / c, b / c] : null }   // the middle of the stream at this height
  heart(x, y, z, r) { const X = this.x; let a = 0, b = 0, c = 0, w = 0; for (let i = 0; i < this.n; i++) if (!this.state[i]) { const q = i * 3, dx = X[q] - x, dy = X[q + 1] - y, dz = X[q + 2] - z, k = 1 - (dx * dx + dy * dy + dz * dz) / (r * r); if (k > 0) { a += dx * k; b += dy * k; c += dz * k; w += k } } return w > 6 ? [a / w, b / w, c / w] : null }   // which way the thick of him lies from this point
  heightAt(x, z, r) { const X = this.x, Y = []; for (let i = 0; i < this.n; i++) if (!this.state[i] && this.crowd[i] > .3) { const a = i * 3; if (Math.abs(X[a] - x) < r && Math.abs(X[a + 2] - z) < r) Y.push(X[a + 1]) } return Y.length ? Y.sort((a, b) => a - b)[Math.floor((Y.length - 1) * .88)] : -9 }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
