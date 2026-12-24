// Test only: just the title. node build/title.mjs out.jpg w h touch dpr
import { open, wait } from './chrome.mjs'
const [out, W, H, t = 0, d = 2] = process.argv.slice(2), c = await open('http://127.0.0.1:5290/index.html#debug', { w: +W, h: +H, dpr: +d, touch: !!+t })
try { await c.until(`document.body.classList.contains('ready')`); await c.run(`setLevel(0)`); await wait(1500); await c.shot(out); const bad = c.errors.filter(e => !/favicon/.test(e)); if (bad.length) console.log(bad.join('\n').slice(0, 900)) } finally { await c.close() }
