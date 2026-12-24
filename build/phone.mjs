// Test only: plays the opening on a phone-sized screen with real touches.
import { open, wait } from './chrome.mjs'
const [out, W = 390, H = 844, N = 1] = process.argv.slice(2), c = await open('http://127.0.0.1:5290/index.html#debug&night=' + N, { w: +W, h: +H, dpr: 3, touch: true }), S = n => c.shot(`${out}-${n}.jpg`)
const st = () => c.run(`return { mode: game.mode, form: game.form, phase: game.phase, pos: game.pos.toArray().map(v => +v.toFixed(2)), stats: stats(), hint: document.querySelector('#hint')?.innerText, w: innerWidth, sw: document.documentElement.scrollWidth }`)
try {
  await c.until(`document.body.classList.contains('ready')`); await wait(600); await S('title'); console.log(await st())
  await c.press('#go'); await wait(2500); await S('duct'); console.log(await st())
  const b = await c.run(`return [...document.querySelectorAll('button, [data-key], .stick')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className || e.tagName, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), getComputedStyle(e).visibility, getComputedStyle(e).opacity] })`); console.log(b)
  const m = await c.run(`const e = document.querySelector('.tb[data-k=melt]'); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`)
  await c.touch('touchStart', [{ x: m[0], y: m[1], id: 1 }]); await wait(4200); await S('melted'); console.log(await st()); await c.touch('touchEnd', []); await wait(1200)
  // left thumb walks, right thumb looks
  const x = W * .22, y = H * .72; await c.touch('touchStart', [{ x, y, id: 2 }]); for (let i = 1; i <= 8; i++) { await c.touch('touchMove', [{ x, y: y - i * 7, id: 2 }]); await wait(30) } await wait(1500); await S('walk'); console.log(await st()); await c.touch('touchEnd', [])
  await c.touch('touchStart', [{ x: W * .7, y: H * .4, id: 3 }]); for (let i = 1; i <= 14; i++) { await c.touch('touchMove', [{ x: W * .7 - i * 9, y: H * .4, id: 3 }]); await wait(20) } await c.touch('touchEnd', []); await wait(400); await S('look'); console.log(await st())
  const bad = c.errors.filter(e => !/favicon/.test(e)); if (bad.length) console.log('ERRORS', bad.join('\n').slice(0, 1500))
} finally { await c.close() }
