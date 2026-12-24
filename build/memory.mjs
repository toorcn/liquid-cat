// Test only: goes through all four nights twice. Whatever a night loads or draws for itself must be gone after leaving it. node build/memory.mjs
import { open, wait } from './chrome.mjs'
const c = await open('http://127.0.0.1:5290/index.html#debug&night=1', { w: 960, h: 600, dpr: 1 }), seen = {}; let bad = 0
try {
  await c.until(`document.body.classList.contains('ready')`, 60000)
  for (const n of [2, 3, 4, 1, 2, 3, 4, 1]) {
    await c.run(`await travel(${n})`); await c.until(`N.n === ${n}`, 20000); await wait(900); const [g, t] = await c.run(`const m = frame.r.info.memory; return [m.geometries, m.textures]`), was = seen[n], more = was && (t > was[1] || g > was[0]); seen[n] ||= [g, t]; if (more) bad++
    console.log(`night ${n}: ${g} shapes, ${t} pictures`, was ? more ? `MORE THAN LAST TIME (${was[0]}, ${was[1]})` : 'same as last time' : '')
  }
} finally { const e = c.errors.filter(e => !/favicon/.test(e)); console.log(e.length ? 'ERRORS ' + e.join('\n').slice(0, 900) : bad ? 'something stays behind' : 'nothing stays behind'); process.exitCode = e.length || bad ? 1 : 0; await c.close() }
