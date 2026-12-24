// The museum as the physics sees it: boxes, posts, and the gaps a liquid cat can use.
// Everything here is in game axes: x east, y up, z south (Blender's y is north, so z = -y).

export function buildWorld(L) {   // everything but the four walls is optional: each night has its own mix
  const IN = 0.035, H = L.height, w = { L, H, boxes: [], posts: [], jar: null, case: null, drain: null, slats: null, duct: null, grille: null, hole: null, vessel: null, lasers: [], lasersOn: false }
  const box = w.box = (x0, x1, y0, y1, z0, z1, tag = '', only = '') => { const b = { x0, x1, y0, y1, z0, z1, tag, only, on: true }; w.boxes.push(b); return b }
  const [X0, X1] = L.west.x, [X2, X3] = L.east.x, Z = L.west.y[1], plinth = id => L.plinths.find(p => p.id === id)

  // walls, with holes for the vent, the mouse hole, the gap under a door and the way into a vault
  const v = L.vent, m = L.mousehole, d = L.door, V = L.vault
  if (v) {
    const vz0 = -v.y - v.w / 2, vz1 = -v.y + v.w / 2, [vy0, vy1] = v.z, back = X0 - v.depth
    box(back - 1, X0 + IN, 0, vy0, -Z - 1, Z + 1, 'wall'); box(back - 1, X0 + IN, vy1, H + 1, -Z - 1, Z + 1, 'wall')
    box(back - 1, X0 + IN, vy0, vy1, -Z - 1, vz0, 'wall'); box(back - 1, X0 + IN, vy0, vy1, vz1, Z + 1, 'wall'); box(back - 1, back, vy0, vy1, vz0, vz1, 'wall')
    w.slats = { x0: X0 - 0.034, x1: X0 + 0.012, y0: vy0, n: Math.floor((vy1 - vy0) / v.pitch), h: vy1 - vy0, z0: vz0, z1: vz1, t: 0.0066 }; w.duct = { x0: back, x1: X0, y0: vy0, y1: vy1, z0: vz0, z1: vz1 }
  } else box(X0 - 1, X0 + IN, 0, H + 1, -Z - 1, Z + 1, 'wall')
  if (m) { const a = m.x - m.w / 2, b = m.x + m.w / 2; w.hole = { x: m.x, z: -Z + IN }; box(X0 - 1, a, 0, H, -Z - 1, -Z + IN, 'wall'); box(b, X3 + 1, 0, H, -Z - 1, -Z + IN, 'wall'); box(a, b, m.h, H, -Z - 1, -Z + IN, 'wall'); box(a, b, 0, m.h, -Z - 1, -Z - m.depth, 'wall') } else box(X0 - 1, X3 + 1, 0, H, -Z - 1, -Z + IN, 'wall')
  if (d?.gap) { const a = d.x - d.w / 2, b = d.x + d.w / 2; w.door = { x: d.x, z: Z, half: d.w / 2, gap: d.gap }; box(X0 - 1, a, 0, H, Z - IN, Z + 1, 'wall'); box(b, X3 + 1, 0, H, Z - IN, Z + 1, 'wall'); box(a, b, d.gap, H, Z - IN, Z + 1, 'wall') } else box(X0 - 1, X3 + 1, 0, H, Z - IN, Z + 1, 'wall')
  if (V) {
    const c = -V.y, f = X3 - .04, h = V.w / 2; box(X3 - IN, V.x1 + 1, 0, H, -Z - 1, c - h, 'wall'); box(X3 - IN, V.x1 + 1, 0, H, c + h, Z + 1, 'wall'); box(f, V.x1 + 1, V.h, H, c - h, c + h, 'wall'); box(V.x1, V.x1 + 1, 0, H, c - h, c + h, 'wall'); box(f, V.x1 + 1, 0, V.sill, c - h, c + h, 'sill')
    for (const [y0, y1] of [[V.sill, .36], [.36, .55], [.55, .8], [.8, 1.4], [1.4, 1.7], [1.7, 1.95], [1.95, V.h]]) { const y = (y0 + y1) / 2 - V.z, r = Math.sqrt(Math.max(0, V.r * V.r - y * y)); box(f, V.x0, y0, y1, c - h, c - r, 'wall'); box(f, V.x0, y0, y1, c + r, c + h, 'wall') }   // the round doorway, in steps
  } else box(X3 - IN, X3 + 1, 0, H, -Z - 1, Z + 1, 'wall')
  box(X0 - 2, X3 + 4, H, H + 1, -Z - 1, Z + 1, 'wall')
  const a = L.arch.y; box(X1 - IN, X2 + IN, 0, H, -Z, -a, 'wall'); box(X1 - IN, X2 + IN, 0, H, a, Z, 'wall'); box(X1 - IN, X2 + IN, 3.25, H, -a, a, 'wall')
  if (v) w.ventGate = box(X0 - 0.05, X0 + IN, w.duct.y0, w.duct.y1, w.duct.z0, w.duct.z1, 'vent', 'solid')

  // furniture
  for (const p of L.plinths) box(p.x - p.s / 2, p.x + p.s / 2, 0, p.h, -p.y - (p.d || p.s) / 2, -p.y + (p.d || p.s) / 2, p.id)
  const st = plinth('statue'); if (st) { box(st.x - 0.42, st.x + 0.38, st.h, st.h + 1.0, -st.y - 0.26, -st.y + 0.26, 'statue'); box(st.x - 0.32, st.x + 0.08, st.h + 1.0, st.h + 1.33, -st.y - 0.15, -st.y + 0.15, 'statue') }
  for (const b of L.benches || []) {
    box(b.x - b.w / 2, b.x + b.w / 2, b.h - 0.175, b.h, -b.y - b.d / 2, -b.y + b.d / 2, 'bench')
    for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = b.x + i * (b.w / 2 - 0.1), z = -b.y + j * (b.d / 2 - 0.09); box(x - 0.028, x + 0.028, 0, b.h - 0.17, z - 0.028, z + 0.028, 'leg') }
  }
  for (const b of L.solids || []) box(...b)   // anything else, in game axes: [x0, x1, y0, y1, z0, z1, tag, only]
  const pole = (x, z) => w.posts.push({ x, z, r: 0.024, thin: 0.0175, y0: 0, y1: (L.stanchions?.h || .92) + 0.05, foot: [[.178, 0], [.155, .012], [.14, .022], [.09, .032], [.035, .05], [.02, .07], [.0175, .1]], tag: 'stanchion' })   // foot: how high it is at each distance from the pole
  const s = L.stanchions; if (s) for (const i of [-1, 1]) for (const j of [-1, 1]) pole(s.cx + i * s.r, -s.cy + j * s.r)
  for (const r of L.ropes || []) for (const [x, y] of r) pole(x, -y)
  const q = L.sign || (v ? { x: -1.98, y: 1.02 } : null); if (q) w.posts.push({ x: q.x, z: -q.y, r: 0.018, thin: 0.0125, y0: 0, y1: 1.25, foot: [[.173, 0], [.15, .012], [.13, .022], [.05, .034], [.017, .05], [.0125, .08]], tag: 'sign' })
  w.posts.push({ x: X1 - 0.17, z: -3.72, r: 0.085, thin: 0.08, y0: 0.5, y1: 1.05, tag: 'extinguisher' })

  // the first night's puzzle pieces
  if (L.jar) {
    const sp = plinth('scale'), J = L.jar; w.jar = { x: sp.x, z: -sp.y + 0.02, r: J.r, wall: J.wall, y0: sp.h + 0.178, h: J.h, top: sp.h, s: sp.s }
    w.scaleBox = box(sp.x - 0.15, sp.x + 0.15, sp.h, sp.h + 0.125, -sp.y - 0.13, -sp.y + 0.15, 'scale')
    w.jarBox = box(w.jar.x - J.r - 0.004, w.jar.x + J.r + 0.004, sp.h + 0.12, w.jar.y0 + J.h, w.jar.z - J.r - 0.004, w.jar.z + J.r + 0.004, 'jar', 'solid')
    w.dial = box(sp.x - 0.10, sp.x + 0.10, sp.h, sp.h + 0.52, -sp.y - 0.20, -sp.y - 0.125, 'scale')
  }
  if (L.case) { const cp = plinth('case'), C = L.case; w.case = { x: cp.x, z: -cp.y, y: cp.h, s: C.s, h: C.h, lift: 0, max: C.lift }; w.caseBox = box(cp.x - C.s / 2, cp.x + C.s / 2, cp.h, cp.h + C.h, -cp.y - C.s / 2, -cp.y + C.s / 2, 'case') }
  if (L.drain) w.drain = { x: L.drain.x, z: -L.drain.y, r: L.drain.r, depth: L.drain.depth, bars: L.drain.bars, open: false }
  if (L.lasers) { w.grille = { x: 0, down: 0, r: 0.009, pitch: 0.062, half: a }; w.grilleBox = box(-0.02, 0.02, 0, 3.2, -a, a, 'grille', 'solid'); w.grilleBox.on = false; w.lasers = L.lasers.map((y, i) => ({ y, z0: -a, z1: a, x: 0, i })); w.lasersOn = true }   // the bars drop into the arch when the alarm goes

  w.near = (x0, x1, y0, y1, z0, z1, kind) => w.boxes.filter(b => b.on && (!b.only || b.only === kind) && b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1)

  // highest thing under a small footprint, for feet and shadows
  w.ground = (x, z, r, y, kind = 'solid') => {
    let g = kind === 'goo' && w.drain && Math.hypot(x - w.drain.x, z - w.drain.z) < w.drain.r - 0.02 ? -w.drain.depth : 0, tag = 'floor'
    for (const b of w.boxes) if (b.on && (!b.only || b.only === kind) && b.y1 <= y + 1e-3 && b.y1 > g && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) { g = b.y1; tag = b.tag }
    return { y: g, tag }
  }
  // is the straight line from a to b clear? used to decide which lamps reach the cat
  w.clear = (ax, ay, az, bx, by, bz) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az
    for (const b of w.boxes) {
      if (!b.on || b.only || b.tag === 'case' || b.tag === 'jar' || b.tag === 'glass') continue
      let t0 = 0.02, t1 = 0.96
      for (const [o, d, lo, hi] of [[ax, dx, b.x0, b.x1], [ay, dy, b.y0, b.y1], [az, dz, b.z0, b.z1]]) {
        if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = 2; break } } else { let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q) }
      }
      if (t0 < t1) return false
    }
    return true
  }
  // slide an upright cylinder out of walls and furniture; returns what it touched
  w.push = (p, r, h, step) => {
    let hit = null
    for (let k = 0; k < 3; k++) {
      for (const b of w.near(p.x - r, p.x + r, p.y + step, p.y + h, p.z - r, p.z + r, 'solid')) {
        const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1)); let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz)
        if (d >= r) continue
        hit = b
        if (d > 1e-6) { p.x = cx + dx / d * r; p.z = cz + dz / d * r } else {
          const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], i = o.indexOf(Math.min(...o)); if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r
        }
      }
      for (const q of w.posts) { if (p.y > q.y1 || p.y + h < q.y0) continue; const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), m = r * 0.75 + q.r; if (d < m && d > 1e-6) { p.x = q.x + dx / d * m; p.z = q.z + dz / d * m; hit = hit || q } }
    }
    return hit
  }
  // keep his floating face out of poles and furniture: slides the point [x, y, z] sideways until it is r clear of them, and says which way it had to go
  w.apart = (p, r) => {
    let N = null
    for (const b of w.near(p[0] - r, p[0] + r, p[1] - .02, p[1] + .07, p[2] - r, p[2] + r, 'goo')) { if (b.tag === 'jar' || b.tag === 'glass') continue; const cx = Math.max(b.x0, Math.min(p[0], b.x1)), cz = Math.max(b.z0, Math.min(p[2], b.z1)), dx = p[0] - cx, dz = p[2] - cz, d = Math.hypot(dx, dz); if (d >= r) continue; if (d > 1e-5) { N = [dx / d, dz / d]; p[0] = cx + N[0] * r; p[2] = cz + N[1] * r } else { const s = [p[0] - b.x0, b.x1 - p[0], p[2] - b.z0, b.z1 - p[2]], k = s.indexOf(Math.min(...s)); N = [[-1, 0], [1, 0], [0, -1], [0, 1]][k]; if (k < 2) p[0] = (k ? b.x1 : b.x0) + N[0] * r; else p[2] = (k > 2 ? b.z1 : b.z0) + N[1] * r } }
    for (const q of w.posts) { if (p[1] > q.y1 || p[1] + .07 < q.y0) continue; const dx = p[0] - q.x, dz = p[2] - q.z, d = Math.hypot(dx, dz), m = r + q.thin; if (d < m) { N = d > 1e-5 ? [dx / d, dz / d] : [1, 0]; p[0] = q.x + N[0] * m; p[2] = q.z + N[1] * m } }
    return N
  }
  return w
}
