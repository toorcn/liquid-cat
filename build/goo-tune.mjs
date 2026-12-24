import { readFileSync } from 'node:fs'; import { Goo } from '../web/js/goo.js'; import { buildWorld } from '../web/js/world.js'
const L = JSON.parse(readFileSync('level.json')), C = JSON.parse(readFileSync('web/data/cat.json')), d = C.arrays.dpos, D = new Float32Array(Uint8Array.from(Buffer.from(d.data, 'base64')).buffer), n = d.count
const spawn = (g, X, Y, Z) => { for (let i = 0; i < n; i++) g.x.set([X + D[i * 3], Y + D[i * 3 + 2], Z - D[i * 3 + 1]], i * 3); g.v.fill(0); g.finish(1) }
const q = (a, f) => { a.sort((p, r) => p - r); return a[Math.floor((a.length - 1) * f)] }
for (const [k, kn, visc, visc2, sub] of [[62,105,5.5,2.2,2],[14,40,5.5,12,2],[14,40,8,25,2],[8,30,8,25,2],[20,60,8,25,2],[14,80,8,25,2],[20,60,8,40,2],[30,80,10,40,3],[14,40,4,40,2]]) {
  const W = buildWorld(L), g = new Goo(n, .0166); Object.assign(g, { k, kn, visc, visc2 }); spawn(g, -4.5, 0, 0); let ms = 0, f = 0
  for (let s = 0; s < 2.5; s += 1 / 60) { const a = performance.now(); for (let j = 0; j < sub; j++) g.step(1 / 60 / sub, W); g.finish(1 / 60); ms += performance.now() - a; f++ }
  const sp = [], y = [], r = []; for (let i = 0; i < n; i++) { const a = i * 3; sp.push(Math.hypot(g.v[a], g.v[a + 1], g.v[a + 2])); y.push(g.x[a + 1]); r.push(Math.hypot(g.x[a] - g.focus.x, g.x[a + 2] - g.focus.z)) }
  console.log([k, kn, visc, visc2, sub].join(' ').padEnd(18), 'ms', (ms / f).toFixed(2), 'speed p50/p99', q(sp, .5).toFixed(3), q(sp, .99).toFixed(3), 'height p50/p98', q(y, .5).toFixed(3), q(y, .98).toFixed(3), 'radius p50/p98', q(r, .5).toFixed(3), q(r, .98).toFixed(3), 'nbrs', (g.np / n).toFixed(1))
}
