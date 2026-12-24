// Loads the museum, starts the clock, and keeps the frame rate honest.
import { T, V3, G, museum, Frame, lightKit } from './gfx.js'
import { Cat } from './cat.js'
import { buildWorld } from './world.js'
import { Props } from './props.js'
import { Game } from './game.js'
import { Sound } from './sound.js'
import { UI, Input, touchy } from './ui.js'
import n1 from './nights/n1.js'
import n2 from './nights/n2.js'
import n3 from './nights/n3.js'
import n4 from './nights/n4.js'
const debug = /[#&]debug/.test(location.hash), $ = s => document.querySelector(s), ui = new UI(), canvas = $('#view')

// ---- loading, with the real number of kilobytes poured into the jar. What every night shares, and what each brings of its own
const NIGHTS = [n1, n2, n3, n4], SHARED = { 'data/cat.json': 5071, 'img/marble-a.webp': 126, 'img/marble-b.webp': 298, 'img/wood.webp': 288, 'img/detail.webp': 462, 'img/vase.webp': 343, 'snd/noises.mp3': 1900 }, OWN = { 1: { museum: 3045, level: 4, light: 14, arch: 198, props: 216, print: 641, west: 58, east: 63 }, 2: { museum: 3940, level: 5, light: 16, arch: 209, props: 292, print: 593, west: 70, east: 54 }, 3: { museum: 3983, level: 12, light: 14, arch: 202, props: 429, print: 421, west: 83, east: 62 }, 4: { museum: 4197, level: 6, light: 14, arch: 250, props: 420, print: 448, west: 75, east: 66, moon: 80 } }
const paths = N => ({ museum: `data/${N.dir}museum.json`, level: `data/${N.dir}level.json`, light: `data/${N.dir}light.json`, arch: `img/${N.dir}light-arch.webp`, props: `img/${N.dir}light-props.webp`, print: `img/${N.dir}print.webp`, west: `img/${N.dir}room-west.webp`, east: `img/${N.dir}room-east.webp`, ...(OWN[N.n].moon && { moon: `img/${N.dir}moon.webp` }) })
let SIZE = {}, total = 1, got = {}; const expect = o => { SIZE = o; total = Object.values(o).reduce((a, b) => a + b, 0); got = {} }
const tell = () => ui.loading(Math.min(.98, Object.values(got).reduce((a, b) => a + b, 0) / total))
const bytes = async f => {
  const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); if (!r.body?.getReader) { const b = await r.arrayBuffer(); got[f] = SIZE[f]; tell(); return b }
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[f] = Math.min(SIZE[f], n / 1000); tell() } const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length } got[f] = SIZE[f]; tell(); return all.buffer
}, json = async f => JSON.parse(new TextDecoder().decode(await bytes(f)))
const image = async (f, { srgb = false, rep = false, mip = false, flip = false } = {}) => { const t = await new T.TextureLoader().loadAsync(f); t.flipY = flip; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = rep ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = mip ? 8 : 1; got[f] = SIZE[f]; tell(); return t }

// how much detail this machine can take. it only ever steps down when frames run late, and back up after a long calm spell
const LEVELS = [[1, 1], [.86, .9], [.74, .7], [.62, .5], [.5, .34]], phone = touchy() || Math.min(screen.width, screen.height) < 600

async function boot() {
  let frame; try { frame = new Frame(canvas) } catch (e) { ui.fail('This needs WebGL 2. Try another browser.'); throw e }
  if (debug) frame.r.debug.onShaderError = (gl, p, v, f) => console.error('VS', gl.getShaderInfoLog(v), 'FS', gl.getShaderInfoLog(f), 'LINK', gl.getProgramInfoLog(p))
  const wrap = { srgb: true, rep: true, mip: true }, asked = NIGHTS[(+(location.hash.match(/night=?(\d)/)?.[1]) || 1) - 1] || n1, dare = +(location.hash.match(/beat=(\d{1,4})\b/)?.[1] || 0), rival = dare ? { n: asked.n, t: dare } : null,   // a link from a friend: /2?t=47 opens Night 2 with 0:47 to beat
    own = N => Object.fromEntries(Object.entries(paths(N)).map(([k, f]) => [f, OWN[N.n][k]]))
  const fetchNight = async N => { const f = paths(N), [mj, level, light, arch, props, print, west, east, moon] = await Promise.all([json(f.museum), json(f.level), json(f.light), image(f.arch), image(f.props), image(f.print, { srgb: true, mip: true, flip: true }), image(f.west), image(f.east), f.moon && image(f.moon, { srgb: true, mip: true, flip: true })]); return { N, mj, level, light, arch, props, print, west, east, moon } }
  const sound = new Sound(); expect({ ...SHARED, ...own(asked) }); const [cj, marbA, marbB, wood, detail, vase, first] = await Promise.all([json('data/cat.json'), image('img/marble-a.webp', wrap), image('img/marble-b.webp', wrap), image('img/wood.webp', wrap), image('img/detail.webp', { rep: true, mip: true, flip: true }), image('img/vase.webp', { srgb: true, mip: true, flip: true }), fetchNight(asked), sound.load(bytes)]); vase.wrapS = T.RepeatWrapping
  const input = new Input(canvas); let cat = null, stage = null, game = null, size = null
  // what has been stolen so far, kept on this device
  const kept = N => { try { return JSON.parse(localStorage.getItem('liquid-cat' + (N.n > 1 ? '-' + N.n : '')) || 'null') } catch { return null } }, shelf = () => ui.night(game.N, NIGHTS, kept)
  // build a night around the cat, and only then take the last one down
  const enter = D => {
    const { N, level, light } = D, old = stage; G.uMoonD.value.set(...N.moon).normalize(); G.uAlarm.value = G.uLaser.value = G.uTorchP.value.w = 0; G.uRoomW.value = D.west; G.uRoomE.value = D.east; G.uRoomEnc.value.set(...light.room)
    const M = museum(D.mj, { enc: light.light, arch: D.arch, props: D.props, marbA, marbB, wood, detail, print: D.print }, N.look), mir = on => { M.material.uniforms.uMirror.value = on ? null : frame.mirror.texture }; frame.scene.add(M); frame.mirrored.push(mir)
    const world = buildWorld(level), kit = lightKit(level, light, world); if (cat) cat.kit = kit; else cat = new Cat(cj, frame, kit); if (old) { frame.scene.remove(old.M); old.P.gone(); cat.surface.u.uVs.value = null; frame.mirrored = frame.mirrored.filter(f => f !== old.mir) } const P = new Props(frame, world, kit, level, { vase, wood, print: D.print, moon: D.moon }, N); if (D.moon) frame.r.initTexture(D.moon)
    // draw everything once now, so nothing stutters the first time it appears
    cat.liquid = cat.wet = 0; cat.jar = world.jar; frame.size(320, 200, 1); frame.cam.position.set(-4, 1.4, 1.5); frame.cam.lookAt(-5, .8, -2); P.smash(P.vases[0], 0); N.warm?.(P); cat.pose({ x: -5, y: 0, z: 0, yaw: 0, speed: 0, turn: 0, vy: 0, grounded: true, dt: .016 }); cat.shape(cat.goo.x); cat.goo.state.fill(0); cat.goo.finish(1); cat.wet = .5; P.update(.016, { lasers: true, zap: 0, weight: 0 }); if (P.grille) P.grille.visible = true; for (const l of ['far', 'mid', 'near', 'hero']) { cat.sync(1, V3(), frame.cam); cat.lod = l; frame.draw(); cat.fur[l].visible = false } cat.wet = 1; cat.liquid = .6; for (const v of N.glass ? [null, P.glasses[0]] : [null]) { cat.surface.vessel(v); cat.sync(1, V3(), frame.cam); frame.draw() } cat.surface.vessel(null); cat.liquid = cat.wet = 0
    game = new Game({ frame, world, props: P, kit, cat, sound, ui, input, L: level, N }); stage = { M, mir, P, D }; if (old) { old.M.geometry.dispose(); old.M.material.dispose(); for (const k of ['arch', 'props', 'print', 'west', 'east', 'moon']) old.D[k]?.dispose() }
    sound.record(N.n, phone); shelf(); if (debug) Object.assign(window, { world, cat, P, game, N }); if (size) size()
  }
  enter(first)

  let level0 = phone ? 2 : 0, lv = level0, state = 'title', last = 0, muted = false; const px = () => Math.min(devicePixelRatio || 1, phone ? 2 : 1.5), setLevel = n => { lv = n; frame.scale = LEVELS[n][0]; cat.quality = LEVELS[n][1] * (phone ? .62 : 1) }; setLevel(lv)
  const fit = size = () => frame.size(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, px())
  const go = s2 => { state = s2; ui.show(s2); input.live = s2 === 'play'; $('#sound').hidden = s2 !== 'title' }
  const play = () => { sound.start(); go('play'); input.lock(); sound.mute(muted) }
  const restart = () => { clean(); game.start(); play() }
  const travel = async N => { input.unlock(); if (sound.c) sound.mood = 'off'; ui.show('load'); ui.loading(0, `Night ${N.n}`); go('load'); expect(own(N)); const D = await fetchNight(N); ui.treats(0); ui.cost(0); ui.hint(''); ui.goal('', ''); enter(D); ui.loading(1); game.update(.016); cat.sync(1, V3(), frame.cam); last = 0; await new Promise(r => setTimeout(r, 420)); fit(); best(); go('title'); try { history.replaceState(null, '', N.n > 1 ? '#night=' + N.n : location.pathname + location.search) } catch {} }
  const clean = () => { input.unlock(); game.reset(); ui.treats(0); ui.cost(0); ui.hint(''); ui.goal('', '') }, home = () => { clean(); if (sound.c) { sound.mood = 'off'; sound.c.resume().catch(() => {}) } shelf(); best(); go('title') }
  ui.onNight = N => { if (state === 'load' || N.n === game.N.n && state === 'title') return; if (N.n === game.N.n) return home(); travel(N).catch(async e => { console.error(e); ui.fail('Could not load. Try again.'); await new Promise(r => setTimeout(r, 1500)); home() }) }
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, best = () => { const v = rival?.n === game.N.n ? rival.t : 0; ui.rival = v; ui.el.best.classList.toggle('dare', !!v); ui.el.best.textContent = v ? `Beat ${mmss(v)}` : game.best ? `Fastest: ${mmss(game.best.time)}` : '' }
  const mute = () => { muted = !muted; sound.mute(muted); for (const b of document.querySelectorAll('[data-sound]')) { b.setAttribute('aria-pressed', String(!muted)); b.title = b.ariaLabel = muted ? 'Sound off' : 'Sound on' } }
  $('#go').onclick = () => { game.start(); play() }; $('#resume').onclick = play; $('#again').onclick = $('#restart').onclick = restart; $('#next').onclick = () => ui.onNight(NIGHTS[NIGHTS.indexOf(game.N) + 1]); for (const b of document.querySelectorAll('[data-home]')) b.onclick = home; for (const b of document.querySelectorAll('[data-sound]')) b.onclick = mute; $('#pausebtn').onclick = () => pause(true)
  // bragging: the paper as a picture, and words to go with it. Fetched only when there is something to brag about
  let post = null, due = null; const press = () => post ||= import('./post.js').then(m => new m.Post(sound)); for (const b of document.querySelectorAll('[data-post]')) b.onclick = async () => { try { await (await press()).open(b.dataset.post, b, due) } catch (e) { console.error(e); post = null } }
  const pause = force => { if (state === 'play' && game.mode === 'play') { go('pause'); input.unlock(); if (sound.c) sound.c.suspend().catch(() => {}) } else if (state === 'pause' && force !== true) play() }; input.onPause = pause; input.onMute = mute; document.addEventListener('visibilitychange', () => { if (debug) return; if (document.hidden) { pause(true); if (sound.c && state !== 'play') sound.c.suspend().catch(() => {}) } else { last = 0; if (state !== 'pause' && sound.c) sound.c.resume().catch(() => {}) } })
  const wasEnd = ui.end.bind(ui); ui.end = (r, p, N) => { const all = NIGHTS.map(kept); r.total = all.every(Boolean) ? all.reduce((a, b) => a + b.time, 0) : 0; if (rival?.n === N.n) { r.rival = rival.t; r.beat = Math.floor(r.time) < rival.t } input.unlock(); const next = NIGHTS[NIGHTS.indexOf(N) + 1]; r.all = next ? 0 : r.total; wasEnd(r, p, N, next); due = [r, N, N.paper(r, d => '$' + Math.round(d).toLocaleString('en-US')), p]; press().then(m => setTimeout(() => m.prepare(...due), 900)).catch(() => { post = null }); go('end'); sound.play('paper'); setTimeout(() => sound.meow('smug', .4), 700); shelf(); best() }

  // every three quarters of a second: were the frames on time? if not, a little less detail. if even the least detail does not help, something else holds the rate, so put it back
  const Q = { sum: 0, n: 0, avg: 16.7, calm: 0, failed: -1, from: null, capped: false, again: true }
  const judge = raw => {
    if (raw > 120) return; Q.sum += raw; if (++Q.n < 45) return; const m = Q.avg = Q.sum / Q.n, last = LEVELS.length - 1; Q.sum = Q.n = 0
    if (m > 19.5) { Q.calm = 0; if (Q.capped) return; if (lv < last) { Q.from ??= { lv, m }; Q.failed = Math.max(Q.failed, lv); setLevel(Math.min(last, lv + (m > 38 ? 2 : 1))) } else if (Q.from && m > Q.from.m * .9) { Q.capped = true; setLevel(Q.from.lv) } return }
    Q.from = null; Q.calm = m < 17.8 ? Q.calm + 1 : 0; if (Q.calm > 80 && Q.again) { Q.again = false; Q.failed = -1 } if (Q.calm > 16 && lv > level0 && lv - 1 > Q.failed) { Q.calm = 0; setLevel(lv - 1) }
  }
  const step = dt => { input.pad(); game.update(dt); ui.cost(game.damage); cat.sync(dt, game.vel, frame.cam) }
  const tick = now => {   // a browser may give two frames the same time. The second one is skipped
    requestAnimationFrame(tick); if (window.manual || last && now <= last) return; const raw = last ? now - last : 16.7; last = now; if (document.hidden) return; fit()
    if (state === 'load') return; if (state !== 'pause') step(Math.min(raw / 1000, .05)); game.snap(canvas, raw / 1000); frame.draw()
    if (state === 'play' || state === 'title') judge(raw)
  }
  best(); ui.loading(1); game.update(.016); cat.sync(1, V3(), frame.cam); setTimeout(() => { fit(); frame.draw(); go('title'); document.body.classList.add('ready') }, 520); fit(); requestAnimationFrame(tick)
  if (debug) Object.assign(window, { T, V3, G, frame, cat, sound, input, ui, step, fit, setLevel, travel: n => travel(NIGHTS[n - 1]), stats: () => ({ lv, avg: Q.avg, Q, w: frame.w, h: frame.h, tris: frame.r.info.render.triangles }) })
}
boot().catch(e => { console.error(e); if ($('#loadword').textContent === 'Pouring the cat') ui.fail('Could not load. Refresh to try again.') })
