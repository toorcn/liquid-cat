// Test only: node build/drape.mjs <folder> [settings.json]   Drapes the melted cat over an edge that is not there and photographs him alone,
// on black and on grey, so that build/cards.py can cut him out. He goes over the top of the shared front page.
import { open } from './chrome.mjs'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
const out = process.argv[2], O = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : {}; mkdirSync(out, { recursive: true })
const c = await open('http://127.0.0.1:5290/index.html#debug', { w: O.w || 1400, h: O.h || 1100, dpr: 1 })
try {
  await c.until(`document.body.classList.contains('ready')`); await c.run(`await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'drive.js'; s.onload = r; s.onerror = j; document.head.append(s) }); setLevel(0); fit()`)
  const r = await c.run(`const O = ${JSON.stringify(O)}; ${readFileSync(new URL('./drape.js', import.meta.url), 'utf8')}`, 90000)
  for (const [k, v] of Object.entries(r.pics)) writeFileSync(`${out}/${k}.png`, Buffer.from(v.split(',')[1], 'base64')); delete r.pics; console.log(JSON.stringify(r)); if (c.errors.length) console.log('ERRORS', c.errors.join('\n').slice(0, 1500))
} finally { await c.close() }
