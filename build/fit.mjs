// Test only: does everything on the title page and the pause page fit, at many window shapes? node build/fit.mjs <prefix> [touch 0|1]
import { open, wait } from './chrome.mjs'
const [out, t = 0] = process.argv.slice(2), touch = !!+t
const SIZES = touch ? [[390, 844], [360, 640], [844, 390], [667, 375], [932, 430], [768, 1024], [1024, 768], [1180, 820]] : [[1440, 900], [1280, 800], [1280, 720], [1211, 908], [1100, 700], [1024, 768], [900, 700], [800, 600], [700, 560], [640, 800], [1366, 768], [1536, 864], [1920, 1080], [2560, 1300], [1000, 500], [1280, 600]]
const c = await open('http://127.0.0.1:5290/index.html#debug', { w: SIZES[0][0], h: SIZES[0][1], dpr: 1, touch }); let bad = 0
const look = () => c.run(`
  const W = innerWidth, H = innerHeight, R = e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom] }, seen = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'
  const text = e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].map(q => [q.x, q.y, q.right, q.bottom]) }, items = []
  for (const s of document.querySelectorAll('#title h1 span')) { const [x0, y0, x1, y1] = R(s), h = y1 - y0; items.push(['heading ' + s.textContent, [x0, y0 + h * .12, x1, y1 - h * .10]]) }
  for (const q of ['#title p', '#best']) { const e = document.querySelector(q); if (seen(e)) for (const r of text(e)) items.push([q, r]) }
  for (const e of document.querySelectorAll('#title .keys li, #title .night, #go, #sound')) if (seen(e)) items.push([(e.id || e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 12), R(e)])
  const say = []; for (const [n, r] of items) if (r[0] < -1 || r[1] < -1 || r[2] > W + 1 || r[3] > H + 1) say.push(n + ' off the edge ' + r.map(Math.round))
  for (let i = 0; i < items.length; i++) for (let k = i + 1; k < items.length; k++) { const a = items[i], b = items[k]; if (/^night/.test(a[0]) && /^night/.test(b[0])) continue; const x = Math.min(a[1][2], b[1][2]) - Math.max(a[1][0], b[1][0]), y = Math.min(a[1][3], b[1][3]) - Math.max(a[1][1], b[1][1]); if (x > 1 && y > 1) say.push(a[0] + ' over ' + b[0] + ' by ' + Math.round(x) + 'x' + Math.round(y)) }
  return { items: items.length, say }`)
try {
  await c.until(`document.body.classList.contains('ready')`); await wait(700); await c.run(`document.querySelector('#best').textContent = 'Fastest: 10:23'`)
  for (const [w, h] of SIZES) { await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: touch }); await wait(350); const r = await look(); if (r.say.length) bad++; console.log(`${w}x${h}`.padEnd(10), r.items, 'things', r.say.length ? 'BAD ' + r.say.join(' | ') : 'ok'); await c.shot(`${out}-${w}x${h}.jpg`) }
  console.log(bad ? `${bad} of ${SIZES.length} shapes BAD` : `all ${SIZES.length} shapes fit`)
} finally { await c.close() }
