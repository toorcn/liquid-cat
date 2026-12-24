// Films the game frame by frame for the trailer. node build/reel.mjs <night> <folder> ['{"w":960,"h":540,"dpr":1,"q":0.8,"only":"jar,fish"}']
// leaves <folder>/<shot>/00000.jpg ... and <folder>/night-N.json with the times of every shot and sound
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { open } from './chrome.mjs'
const N = +process.argv[2], dir = process.argv[3], O = { w: 960, h: 540, dpr: 1, q: .8, only: '', ...JSON.parse(process.argv[4] || '{}') }, want = O.only.split(',').filter(Boolean); let frames = 0; const T0 = Date.now()
const srv = createServer((q, r) => { const L = []; q.on('data', d => L.push(d)); q.on('end', () => { if (q.method === 'POST') { writeFileSync(dir + q.url, Buffer.concat(L)); frames++ } r.writeHead(200, { 'access-control-allow-origin': '*' }); r.end() }) }).listen(0, '127.0.0.1'); await new Promise(r => srv.on('listening', r))
const c = await open(`http://127.0.0.1:5290/index.html#debug&night=${N}`, { w: O.w, h: O.h, dpr: O.dpr }), page = s => c.run(`return drive(async () => { ${s} })`, 600000), hold = on => c.run(`press('ShiftLeft', ${on ? 1 : 0})`), wait = ms => page(`await nap(${ms})`), till = (s, ms = 15000) => page(`await till(() => ${s}, ${ms})`)
const shoot = async (name, lens) => { if (want.length && !want.includes(name)) return; rmSync(`${dir}/${name}`, { recursive: true, force: true }); mkdirSync(`${dir}/${name}`, { recursive: true }); await c.run(`shoot('${name}'); ${lens ? `window.lens = ${lens}` : ''}`) }, cut = () => c.run(`cut(); await settle()`)
const { NIGHT } = await import('./shots.mjs')
try {
  await c.until(`document.body.classList.contains('ready')`, 60000); await c.run(`await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'live.js'; s.onload = r; s.onerror = j; document.head.append(s) })`); await c.run(`window.FILM = ${JSON.stringify({ w: O.w, h: O.h, q: O.q, port: srv.address().port })}; stats().Q.capped = true; setLevel(0); fit(); ${readFileSync(new URL('./reel.js', import.meta.url), 'utf8')}`)
  await NIGHT[N]({ page, hold, wait, till, shoot, cut, press: c.press, run: c.run, done: name => want.length && !want.includes(name) })
} catch (e) { console.log('STOPPED', String(e).slice(0, 400), await c.run(`return JSON.stringify({ phase: game.phase, form: game.form, mode: game.mode, pos: game.pos.toArray().map(v => +v.toFixed(2)), t: +game.time.toFixed(1) })`).catch(() => '')) } finally {
  await cut().catch(() => {}); const [marks, events] = await c.run('return [marks, events]').catch(() => [[], []]); writeFileSync(`${dir}/night-${N}.json`, JSON.stringify({ marks, events })); console.log(marks.filter(m => m[2]).map(m => `${m[0].replace(' ends', '')}: ${(m[2] / 60).toFixed(2)} s`).join(' | ')); console.log(`${frames} frames in ${((Date.now() - T0) / 1000).toFixed(0)} s, ${events.length} sounds`, c.errors.filter(e => !/favicon/.test(e)).slice(0, 3).join('\n')); await c.close(); srv.close()
}
