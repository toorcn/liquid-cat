// Test only: node build/snap.mjs out.jpg '<script>' ['{"w":..}'] ... more script/out pairs share the page: out1 js1 out2 js2 --opts {...}
import { open, wait } from './chrome.mjs'
const a = process.argv.slice(2), k = a.indexOf('--opts'), O = k >= 0 ? JSON.parse(a.splice(k, 2)[1]) : {}, c = await open('http://127.0.0.1:5290/' + (O.page || 'index.html') + '#debug' + (O.night ? '&night=' + O.night : ''), { w: 1210, h: 908, dpr: 1.5, ...O })
try {
  await c.until(`document.body.classList.contains('ready')`); await c.run(`await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'drive.js'; s.onload = r; s.onerror = j; document.head.append(s) }); setLevel(${O.lv || 0}); fit(); window.V0 = document.querySelector('#view'); window.begin = () => { document.querySelector('#go').click(); sim(60); keys('m'); sim(230); keys(''); sim(60) }`)
  for (let i = 0; i + 1 < a.length; i += 2) { const r = await c.run(a[i + 1]); if (r !== undefined) console.log(a[i], JSON.stringify(r)); if (a[i] !== '-') await c.shot(a[i], O.clip ? { clip: { ...O.clip, scale: 1 } } : {}) }
  const bad = c.errors.filter(e => !/favicon/.test(e)); if (bad.length) console.log('ERRORS', bad.join('\n').slice(0, 1500))
} finally { await c.close() }
