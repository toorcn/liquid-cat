// Test only: prints the shared front page for each night without playing. node build/paper.mjs <prefix> <photo prefix> ['{"1":{"caught":3}}']
// needs <photo prefix>1photo.jpg to 4photo.jpg, which build/heist.mjs and build/nights.mjs leave behind
import { open } from './chrome.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const [out, from, more = '{}'] = process.argv.slice(2), P = [1, 2, 3, 4].map(n => 'data:image/jpeg;base64,' + readFileSync(`${from}${n}photo.jpg`).toString('base64')), c = await open('http://127.0.0.1:5290/css/game.css', { w: 800, h: 600, dpr: 1 })
try {
  const r = await c.run(`const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Bagel+Fat+One&family=Familjen+Grotesk:wght@500;700&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=UnifrakturCook:wght@700&display=swap'; await new Promise(r => { l.onload = l.onerror = r; document.head.append(l) }); const b = document.createElement('base'); b.href = '/'; document.head.append(b)
    const m = await import('/js/post.js'), M = ${more}, R = { 1: { time: 23.9, damage: 0 }, 2: { time: 47.5, damage: 0 }, 3: { time: 38, damage: 250000, boings: 6 }, 4: { time: 54.8, damage: 80000 } }, out = [], P = ${JSON.stringify(P)}
    for (const n of [1, 2, 3, 4]) { const N = (await import('/js/nights/n' + n + '.js')).default || Object.values(await import('/js/nights/n' + n + '.js')).find(q => q?.n === n), r = { night: n, caught: 0, treats: 0, boings: 0, total: 0, all: 0, ...R[n], ...M[n] }, i = new Image(); i.src = P[n - 1]; await i.decode(); const t = performance.now(), c = await m.frontPage(r, N, N.paper(r, d => '$' + Math.round(d).toLocaleString('en-US')), i), ms = performance.now() - t; out.push([c.toDataURL('image/jpeg', .93), Math.round(ms)]) } return out`)
  r.forEach(([d, ms], i) => { writeFileSync(`${out}${i + 1}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log('night', i + 1, 'drawn in', ms, 'ms') }); if (c.errors.length) console.log('ERRORS', c.errors.join('\n').slice(0, 800))
} finally { await c.close() }
