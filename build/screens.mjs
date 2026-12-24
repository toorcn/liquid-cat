// Test only: play, pause and ending at a given size. node build/screens.mjs <prefix> <w> <h> <touch 0|1> <dpr>
import { open, wait } from './chrome.mjs'
const [out, W, H, t = 0, d = 2] = process.argv.slice(2), c = await open('http://127.0.0.1:5290/index.html#debug', { w: +W, h: +H, dpr: +d, touch: !!+t }), S = n => c.shot(`${out}-${n}.jpg`)
try {
  await c.until(`document.body.classList.contains('ready')`); await wait(700); await S('title')
  await c.run(`await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'drive.js'; s.onload = r; s.onerror = j; document.head.append(s) }); setLevel(${t > 0 ? 2 : 0}); window.V0 = document.querySelector('#view'); window.manual = false`); await c.press('#go'); await wait(300)
  await c.run(`window.manual = true; sim(60); keys('m'); sim(230); keys(''); sim(60); goTo(-2.2, .3, { near: .2 }); keys(''); sim(50); window.manual = false`); await wait(900); await S('play')
  await c.press('#pausebtn'); await wait(700); await S('pause'); await c.press('#resume'); await wait(300)
  await c.run(`window.manual = true; game.setPhase('open'); world.case.lift = 1; game.pos.set(4.3, 0, 0); aim(0, .25); sim(20); world.case.lift = 1; sim(1); game.damage = 62000; game.treats = 3; goTo(4.98, -.05, { near: .12, jump: 1, jumpAt: .62, max: 3 }); let n = 0; while (!game.fishOn && n++ < 300) step(1 / 60); window.manual = false`); await wait(1300); await S('grab'); await wait(4500)
  await c.run(`window.manual = true; goTo(3.6, .6, { near: .2 }); goTo(1.0, 0, { near: .2 }); goTo(-1.2, 0, { melt: 1, near: .15, max: 8 }); keys(''); sim(40); goTo(-6.6, 1.9, { near: .2, max: 9 }); goTo(-7.2, 2.35, { melt: 1, near: .12, max: 4 }); keys('m'); let n = 0; while (game.mode !== 'end' && n++ < 600) step(1 / 60); window.manual = false`); await wait(4600); await S('end')
  console.log(await c.run(`const o = {}; for (const q of ['#end article', '#again', '#brag']) { const r = document.querySelector(q).getBoundingClientRect(); o[q] = [Math.round(r.x), Math.round(r.y), Math.round(r.right), Math.round(r.bottom)] } o.view = [innerWidth, innerHeight, document.documentElement.scrollWidth, document.querySelector('#end').scrollHeight]; return o`))
  await c.press('#again'); await wait(900); console.log('again ->', await c.run(`return [game.mode, game.phase, document.querySelector('#end').hidden]`))
  const bad = c.errors.filter(e => !/favicon/.test(e)); if (bad.length) console.log('ERRORS', bad.join('\n').slice(0, 1500))
} finally { await c.close() }
