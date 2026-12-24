// Test only: pictures of set moments, to compare two versions by eye.
import { open, wait } from './chrome.mjs'
const out = process.argv[2], c = await open('http://127.0.0.1:5290/' + (process.argv[4] || 'index.html') + '#debug', JSON.parse(process.argv[3] || '{"w":1210,"h":908,"dpr":1.5}'))
try {
  await c.until(`document.body.classList.contains('ready')`); await c.run(`await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'drive.js'; s.onload = r; s.onerror = j; document.head.append(s) }); setLevel(0); fit()`)
  await c.run(`document.querySelector('#go').click(); sim(60); keys('m'); sim(230); keys(''); sim(60); goTo(-3.4, .6, { near: .2 }); keys(''); sim(40); aim(.4, .3); sim(30); pic()`); await c.shot(out + '-stand.jpg')
  await c.run(`keys('m'); sim(60); pic()`); await c.shot(out + '-puddle.jpg')
  const bad = c.errors.filter(e => !/favicon/.test(e)); if (bad.length) console.log('ERRORS', bad.join('\n').slice(0, 1500))
} finally { await c.close() }
