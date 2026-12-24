// can he fill the jar from anywhere on the scale plinth? prints the share of him in the jar after 2 and 3.5 seconds
import { readFileSync } from 'node:fs'; import { Goo } from '../web/js/goo.js'; import { buildWorld } from '../web/js/world.js'
const L = JSON.parse(readFileSync('level.json')), C = JSON.parse(readFileSync('web/data/cat.json')), d = C.arrays.dpos, D = new Float32Array(Uint8Array.from(Buffer.from(d.data, 'base64')).buffer), n = d.count, W = buildWorld(L), J = W.jar, P = W.boxes.find(b => b.tag === 'scale' && b.x1 - b.x0 > .5) || W.boxes.find(b => b.tag === 'scale')
console.log('plinth', P, 'jar', J)
const spots = []; for (const [ox, oz] of [[-.32, 0], [.32, 0], [0, .32], [-.3, .3], [.3, .3], [-.36, .2], [.36, -.1], [.1, .36]]) for (const yaw of [0, 1.57, 3.14, 4.71]) spots.push([ox, oz, yaw])
let worst = 1, sum = 0, bad = []
for (const v0 of [0, 1.5]) for (const [ox, oz, yaw] of spots) {
  const g = new Goo(n, 0.0166), c = Math.cos(yaw), s = Math.sin(yaw), X = J.x + ox, Z = J.z + oz; for (let i = 0; i < n; i++) { const x = D[i * 3], y = D[i * 3 + 2], z = -D[i * 3 + 1]; g.x.set([X + x * c + z * s, J.top + y, Z - x * s + z * c], i * 3); g.v[i * 3] = c * v0; g.v[i * 3 + 2] = -s * v0 } g.finish(1); let a2 = 0
  let meltT = 0; for (let f = 0; f < 210; f++) { meltT += 1 / 60; const F = g.focus, near = Math.hypot(F.x - J.x, F.z - J.z); const lift = globalThis.RULE ? globalThis.RULE(g, J, meltT) : F.y > J.top - .12 && near < .5; g.jarLift = lift && (globalThis.RULE ? true : meltT > .2); g.pull = lift ? 0 : g.jarCount / n > .3 ? 0 : 1; g.step(1 / 120, W, true); g.step(1 / 120, W, false); g.finish(1 / 60); if (f === 119) a2 = g.jarCount / n }
  const a = g.jarCount / n; worst = Math.min(worst, a); sum += a; if (a < .9) bad.push(`${ox},${oz} yaw ${yaw} v ${v0}: ${(a2 * 100) | 0}% then ${(a * 100) | 0}%`)
}
console.log('mean', (sum / spots.length / 2 * 100).toFixed(0) + '%', 'worst', (worst * 100).toFixed(0) + '%', 'below 90%:', bad.length, 'of', spots.length * 2); console.log(bad.slice(0, 12).join('\n'))
