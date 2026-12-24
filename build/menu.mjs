// Test only: the title page, moving between nights, the newspaper's buttons. node build/menu.mjs <prefix> <w> <h> <touch 0|1> <dpr>
import { open, wait } from './chrome.mjs'
const [out, W, H, t = 0, d = 1] = process.argv.slice(2), c = await open('http://127.0.0.1:5290/index.html#debug', { w: +W, h: +H, dpr: +d, touch: !!+t }), S = n => c.shot(`${out}-${n}.jpg`)
const box = q => c.run(`return [...document.querySelectorAll(${JSON.stringify(q)})].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)] })`)
const up = n => c.until(`game?.N.n === ${n} && !document.querySelector('#title').hidden && document.querySelector('#load').hidden`, 20000), mem = () => c.run(`return [frame.r.info.memory.geometries, frame.r.info.memory.textures, frame.r.info.programs.length]`)
try {
  await c.until(`document.body.classList.contains('ready')`); await wait(900); await S('title1'); console.log('cards', JSON.stringify(await box('.night')), 'row', JSON.stringify(await box('#title .row')), 'h1', JSON.stringify(await box('#title h1')), 'keys', JSON.stringify(await box('#title .keys')), 'view', W, H)
  for (const n of [2, 3, 4]) { const t0 = Date.now(); await c.press(`.night:nth-child(${n})`); await up(n); const s = Date.now() - t0; await wait(1100); await S('title' + n); console.log('night', n, 'in', s, 'ms', await c.run(`return [document.querySelector('#title p').textContent, location.hash, document.querySelector('.night[aria-pressed=true] i').textContent]`), 'memory', JSON.stringify(await mem())) }
  await c.press('.night:nth-child(1)'); await up(1); console.log('back to 1, memory', JSON.stringify(await mem()))
  for (const n of [1, 2, 3, 4]) {   // hand in each night, read the paper, go on
    await c.press('#go'); await wait(500); await c.run(`game.time = ${n * 11}; game.photo ||= document.querySelector('#view'); game.finish()`); await c.until(`!document.querySelector('#end').hidden`, 9000); await wait(900); await S('paper' + n)
    console.log('paper', n, JSON.stringify(await c.run(`const v = q => !document.querySelector(q).hidden; return { next: v('#next'), again: v('#again'), pick: v('#pick'), main: [...document.querySelectorAll('#end .main')].filter(b => !b.hidden).map(b => b.textContent), first: document.activeElement?.textContent, high: document.querySelector('#end').scrollHeight }`)))
    if (n < 4) { await c.press('#next'); await up(n + 1); await wait(400) } else { await c.press('#pick'); await wait(900) }
  }
  await S('done'); console.log('stamps', JSON.stringify(await c.run(`return [...document.querySelectorAll('.night')].map(b => b.getAttribute('aria-label'))`)), await c.run(`return [game.N.n, game.mode, document.querySelector('#best').textContent]`))
  await c.press('#go'); await wait(500); await c.press('#pausebtn'); await wait(600); await S('pause'); await c.press('#pause [data-home]'); await wait(500); console.log('pause to title', await c.run(`return [!document.querySelector('#title').hidden, game.mode]`))
  const bad = c.errors.filter(e => !/favicon/.test(e)); console.log(bad.length ? 'ERRORS ' + bad.join('\n').slice(0, 1500) : 'no errors')
} finally { await c.close() }
