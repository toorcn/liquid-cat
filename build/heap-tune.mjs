// after a two metre fall, how fast does the splat gather itself back into a blob?
import { readFileSync } from 'node:fs'; import { buildWorld } from '../web/js/world.js'; import { Goo } from '../web/js/goo.js'
const L = JSON.parse(readFileSync('web/data/level.json')), C = JSON.parse(readFileSync('web/data/cat.json')), b = Buffer.from(C.arrays.dpos.data, 'base64'), d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = d.length / 3
export const run = (set, tag) => {
  const W = buildWorld(L), g = new Goo(n, .0166); Object.assign(g, set); for (let i = 0; i < n; i++) { g.x[i * 3] = d[i * 3] - 9.52; g.x[i * 3 + 1] = d[i * 3 + 2] + 2.005; g.x[i * 3 + 2] = -d[i * 3 + 1] - .95 } g.finish(1); const out = []; let duct = true, t0 = 0
  for (let f = 0; f < 60 * 9; f++) { g.ductPush = duct ? 9.5 : 0; g.pull = duct ? .3 : 1; g.step(1 / 120, W, true); g.step(1 / 120, W, false); g.finish(1 / 60); let k = 0; for (let i = 0; i < n; i++) if (g.x[i * 3] > W.duct.x1 + .02) k++; if (duct && k / n > .93 && g.focus.y < .35) { duct = false; t0 = f } if (!duct && (f - t0) % 30 === 0 && f - t0 <= 240) { const ys = []; for (let i = 0; i < n; i++) ys.push(g.x[i * 3 + 1]); ys.sort((a, b) => a - b); const r = []; for (let i = 0; i < n; i++) r.push(Math.hypot(g.x[i * 3] - g.focus.x, g.x[i * 3 + 2] - g.focus.z)); r.sort((a, b) => a - b); out.push(`${((f - t0) / 60).toFixed(1)}s h${(ys[Math.floor(n * .97)] * 100).toFixed(1)} r${(r[Math.floor(n * .95)] * 100).toFixed(0)}`) } }
  let vm = 0; for (let i = 0; i < n * 3; i++) vm += g.v[i] ** 2; console.log(tag.padEnd(28), out.join(' | '), 'jitter', Math.sqrt(vm / n).toFixed(3))
}
if (process.argv[2] !== 'x') { run({}, 'now'); run({ dome: 7 }, 'dome 7'); run({ dome: 12 }, 'dome 12'); run({ dome: 18 }, 'dome 18') }
