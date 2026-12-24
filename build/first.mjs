import { open, wait } from './chrome.mjs'
const O = JSON.parse(process.argv[2] || '{}'), t0 = Date.now(), c = await open('http://127.0.0.1:5290/' + (O.page || 'index.html') + '#debug', O)
try {
  const ready = await c.until(`document.body.classList.contains('ready')`); console.log('ready after', Date.now() - t0, 'ms (page', ready, ')')
  await c.run(`window.ev = []; let l = performance.now(); const m = t => { ev.push([Math.round(l), +(t - l).toFixed(1), game.form[0] + '/' + game.phase, stats().lv]); l = t; requestAnimationFrame(m) }; requestAnimationFrame(m)`)
  console.log(await c.run(`const g = frame.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return [g.getParameter(e.UNMASKED_RENDERER_WEBGL), frame.w, frame.h].join(' ')`))
  await wait(2000); await c.press('#go'); await wait(900); await c.key('ShiftLeft', 1); await wait(3600); await c.key('ShiftLeft', 0); await wait(1200); await c.key('KeyW', 1); await wait(1600); await c.key('KeyW', 0); await wait(600)
  const r = await c.run(`const S = {}; for (const e of ev) { const k = e[2] + ' lv' + e[3], q = S[k] = S[k] || []; q.push(e[1]) } const o = {}; for (const k in S) { const a = S[k].sort((p, q) => p - q); o[k] = [a.length, +(a.reduce((p, q) => p + q, 0) / a.length).toFixed(1), a[Math.floor(a.length * .95)], a.at(-1)] } return { o, long: ev.filter(e => e[1] > 60), mode: game.mode, pos: game.pos.toArray(), audio: sound.c && sound.c.state, lock: [input.locked, input.noLock] }`)
  console.log(JSON.stringify(r)); if (O.shot) await c.shot(O.shot); console.log('errors', JSON.stringify(c.errors))
  const bad = c.errors.filter(e => !/favicon/.test(e)); if (bad.length) console.log('ERRORS', bad.join('\n').slice(0, 1500))
} finally { await c.close() }
