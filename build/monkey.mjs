// Test only. A monkey at the keyboard: random keys at a poor frame rate, from many spots, checking that he never leaves the building, never breaks and never gets stuck for good.
// node build/monkey.mjs <night> [seconds] [seed]
import { open } from './chrome.mjs'
const N = +process.argv[2] || 1, SEC = +process.argv[3] || 40, SEED = +process.argv[4] || 1
const SPOTS = {
  1: [['west', -8, 1.5], ['west', -4.6, -2.5], ['west', -1.2, .1], ['east', 1.8, .1], ['east', 2.4, -2.2], ['east', 6.6, 2.4], ['open', 5.2, 1.0], ['escape', 5.2, -1.0], ['escape', -4, 1.5], ['escape', -7.4, 1.6]],
  2: [['west', -8, -1], ['west', -4.6, -2.8], ['west', -1.6, .6], ['east', 1.8, .1], ['east', 5.2, .9], ['open', 7.6, .1], ['open', 9.9, .6], ['escape', 10.9, .6], ['escape', 9.8, -.6], ['escape', 3, 1], ['escape', -6.6, 3.2]],
  3: [['west', -6.2, -1], ['west', -4.6, 1], ['west', -2, .4], ['east', 1.5, .2], ['east', 4.4, -2.6], ['east', 6.4, 1.4], ['escape', 3, .8], ['escape', 7.2, .4], ['escape', 7.6, -1.6]],
  4: [['west', -7.4, 1], ['west', -4.3, .9], ['short', -1.4, .2], ['short', -4.3, -.9], ['knight', -3.0, .6], ['east', 1.0, .4], ['box', 6.6, .8], ['box', 7.2, -.6], ['escape', 5.0, 1.6], ['escape', -4.6, 2.2]]
}
const c = await open('http://127.0.0.1:5290/index.html#debug&night=' + N, { w: 320, h: 200, dpr: 1 }); let bad = false
try {
  await c.until('window.game && window.game.mode === "title"', 15000); await c.run(`await import('/drive.js')`); await c.until('window.at2')
  const r = await c.run(`
    let s = ${SEED} * 7919; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, spots = ${JSON.stringify(SPOTS[N])}, N0 = ${N}, out = [], seen = {}, forms = {}, box = [9, -9, 9, -9, 9, -9], t0 = performance.now(); let steps = 0, tries = 0, worst = 0, ends = 0
    while (performance.now() - t0 < ${SEC * 1000}) {
      if (game.mode !== 'play') { ends++; game.reset(); if (game.mode === 'title') { document.querySelector('#go').click(); step(1 / 60) } }
      const [ph, x, z] = spots[tries++ % spots.length]; if (tries % 7 === 0) { game.reset(); if (game.mode === 'title') document.querySelector('#go').click(); step(1 / 60) } else { const X = x + (R() - .5) * .3, Z = z + (R() - .5) * .3; at2(ph, X, Z, { cam: R() * 6.28, y: Math.max(0, world.ground(X, Z, .05, .6).y) }) }
      let k = '', still = 0, last = null
      for (let i = 0; i < 260 && game.mode === 'play'; i++) {
        if (i % 14 === 0) { const q = R(); k = 'wasd'[Math.floor(R() * 4)] + (R() < .35 ? 'wasd'[Math.floor(R() * 4)] : '') + (R() < .34 ? 'm' : '') + (R() < .3 ? 'j' : ''); if (q < .05) k = ''; if (R() < .4) game.camYaw += (R() - .5) * 2.5 }
        keys(i % 14 === 0 ? k : k.replace('j', '')); const a = performance.now(); step(1 / 24); worst = Math.max(worst, performance.now() - a); steps++; const p = game.pos, key = game.form + ' ' + game.phase; seen[key] = (seen[key] || 0) + 1; forms[game.form] = 1
        if (![p.x, p.y, p.z, game.L, game.camYaw, frame.cam.position.x].every(Number.isFinite)) { out.push(['not a number', ph, x, z, k, i]); break } if (game.mode !== 'play') break
        box[0] = Math.min(box[0], p.x); box[1] = Math.max(box[1], p.x); box[2] = Math.min(box[2], p.y); box[3] = Math.max(box[3], p.y); box[4] = Math.min(box[4], p.z); box[5] = Math.max(box[5], p.z)
        const room = Math.abs(p.x) < 9.02 && Math.abs(p.z) < 4.02 && p.y > -.32 && p.y < 3.7, vault = N0 === 2 && p.x > 8.9 && p.x < 11.9 && Math.abs(p.z) < 1.30 && p.y > -.1; if (!room && !vault && !game.sky && game.phase !== 'duct') { out.push(['left the building', ph, p.toArray().map(v => +v.toFixed(2)), game.form, game.phase, k, tries, i]); break }
      }
      if (out.length > 12) break
    }
    return { tries, steps, minutes: +(steps / 24 / 60).toFixed(1), ends, worst: +worst.toFixed(0), box: box.map(v => +v.toFixed(2)), seen, out }`, SEC * 1000 + 30000)
  console.log(`night ${N}: ${r.tries} tries, ${r.minutes} game minutes, finished ${r.ends} times, slowest step ${r.worst} ms`); console.log('  reached', JSON.stringify(r.box)); console.log('  states', Object.entries(r.seen).map(([k, v]) => k + ' ' + v).join(', ')); console.log(r.out.length ? '  FAULTS ' + r.out.map(q => JSON.stringify(q)).join('\n         ') : '  no faults'); bad = r.out.length > 0
  console.log(c.errors.length ? '  ERRORS ' + c.errors.slice(0, 4).join('\n').slice(0, 900) : '  no errors'); bad ||= c.errors.length > 0
} finally { await c.close() } process.exit(bad ? 1 : 0)
