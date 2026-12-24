// test only: plays the first seconds live and reports every gap in the picture, with a heartbeat beside it. Not published.
window.stall = async (o = {}) => {
  const W = ms => new Promise(r => setTimeout(r, ms)), ev = [], hb = [], marks = []; let L1 = performance.now(), H1 = L1, on = true; const mark = n => marks.push([n, Math.round(performance.now())])
  const m = t => { const n = performance.now(); if (n - L1 > 60) ev.push([Math.round(L1), Math.round(n - L1), game.form, +game.L.toFixed(2)]); L1 = n; if (on) requestAnimationFrame(m) }; requestAnimationFrame(m); const id = setInterval(() => { const n = performance.now(); if (n - H1 > 60) hb.push([Math.round(H1), Math.round(n - H1)]); H1 = n }, 10)
  await W(o.before ?? 1500); mark('click'); document.querySelector('#go').click(); await W(o.gap ?? 800); mark('melt'); if (!o.nomelt) dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', key: 'Shift' })); await W(o.hold ?? 4000); mark('let go'); dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', key: 'Shift' })); await W(1200); on = false; clearInterval(id)
  return { gaps: ev, heart: hb, marks, hidden: document.hidden, lv: stats().lv, audio: sound.c?.state }
}
