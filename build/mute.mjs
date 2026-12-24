// Test only: pause with real taps, mute there, resume, and see that the sound stays off
import { open, wait } from './chrome.mjs'
const c = await open('http://127.0.0.1:5290/index.html#debug', { w: 390, h: 844, dpr: 3, touch: true })
try { await c.until(`document.body.classList.contains('ready')`); await wait(900); await c.press('#go'); await wait(500); await c.press('#pausebtn'); await wait(400); await c.press('#pause [data-sound]'); await wait(200)
  console.log(await c.run(`return [...document.querySelectorAll('[data-sound]')].map(b => [b.id || 'on pause', b.getAttribute('aria-pressed'), b.ariaLabel])`)); await c.press('#resume'); await wait(500); console.log(await c.run(`return [game.mode, document.querySelector('#pause').hidden, sound.c.state, sound.master ? sound.master.gain.value : Object.keys(sound).join(' ')]`)); console.log(c.errors.filter(e => !/favicon/.test(e)).join('\n') || 'no errors')
} finally { await c.close() }
