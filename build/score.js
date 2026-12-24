// The trailer's sound: one real jazz record whose speed is the story, and the game's own recorded noises. Used by build/trailer.mjs only
// The record is build/recordings/tunes/strain.mp3 (python3 build/sounds.py get). The noises come out of web/snd
const { Sound, horn } = await import('http://127.0.0.1:5290/js/sound.js')
export const SR = 48000, LONG = 37.4524
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = x => x * x * (3 - 2 * x), dB = v => 10 ** (v / 20)
let seed = 7; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
// a line through points [time, value], easing from one to the next
const line = (k, t) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i]; return x + (y - x) * soft((t - a) / (b - a)) } return k.at(-1)[1] }

// how loud it sounds, as broadcasters measure it: the ear hears bass less and treble more
function heard(x) { const y = new Float32Array(x.length), F = [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585], [1, -2, 1, -1.99004745483398, .99007225036621]]; let s = x; for (const [b0, b1, b2, a1, a2] of F) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < s.length; i++) { const v = s[i], w = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = w; y[i] = w } s = y } return y }
const peakLoud = x => { const y = heard(x), W = Math.floor(SR * .1), H = W >> 2; let m = 1e-9; for (let i = 0; i < Math.max(1, y.length - W + H); i += H) { let e = 0; for (let j = i; j < Math.min(y.length, i + W); j++) e += y[j] * y[j]; m = Math.max(m, e / W) } return Math.sqrt(m) }
export const loudness = ch => { const Y = ch.map(heard), W = Math.floor(SR * .4), H = W >> 2, E = []; for (let i = 0; i + W <= Y[0].length; i += H) { let e = 0; for (const y of Y) for (let j = i; j < i + W; j++) e += y[j] * y[j]; E.push(e / W) } const L = e => -.691 + 10 * Math.log10(e + 1e-12), mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), A = E.filter(e => L(e) > -70), g = L(mean(A)) - 10; return { all: L(mean(A.filter(e => L(e) > g))), at: E.map(L) } }
// the noises, each at an even loudness, by name and number
export async function noises() { history.replaceState(0, '', '/'); const s = new Sound(); await s.load(); if (!s.noise) throw new Error('no noises'); const d = s.noise.getChannelData(0); return Object.fromEntries(Object.entries(s.which).map(([k, T]) => [k, T.map(t => t && d.slice(Math.floor((t[0] + s.shift) * SR), Math.floor((t[0] + s.shift + t[1]) * SR)).map(v => v * t[2]))])) }
export const tune = async u => new OfflineAudioContext(2, 1, SR).decodeAudioData(await (await fetch(u)).arrayBuffer())

// ---------------------------------------------------------------- the record: where the needle is at every moment
// a run is one stretch of the record: when, which second of it plays at `on`, how fast it turns ([time, speed]), and how much it wobbles ([time, depth, times a second])
export const JAZZ = { runs: [
  { t0: .05, t1: 10.4846, on: [5.2923, 4.82], v: [[.05, .10], [.62, .8975], [8.45, .8975], [8.95, .36], [9.35, .26], [9.98, .26], [10.4846, .92]], w: [[.6, .004, 1.3], [8.45, .004, 3.1], [9.0, .11, 3.1], [10.0, .10, 3.1], [10.4, .004, 3.1]] },
  { t0: 10.4846, t1: 19.1385, on: [13.9462, 144.98], v: [[16.86, .884], [17.75, .46], [18.5, .33], [19.1385, .30]], w: [[16.86, .004, 1.3], [17.7, .05, 2.2], [19.1, .09, 2.2]] },
  { t0: 19.1385, t1: 21.5966, on: [19.1385, 'vac'], v: [[19.1385, .98], [20.1, 1.10], [20.9, 1.36], [21.5966, 2.2]], w: [[19.2, .004, 5], [21.5, .06, 7]] },
  { scratch: true, t0: 21.5966, t1: 21.86, from: 'vac', hand: [[0, 0], [.055, -.34], [.115, .07], [.155, -.16], [.262, .02]] },
  { t0: 22.6268, t1: 25.7664, on: [22.6268, 182.00], v: [[0, .965]], w: [[0, .004, 1.3]] },
  { t0: 25.7664, t1: 27.8594, on: [25.7664, 'flush'], v: [[26.7, .98], [27.5, .74], [27.8594, .40]], w: [[25.8, .05, 1.5], [26.8, .10, 2.2], [27.8, .16, 3.6]] },
  { t0: 27.8594, t1: 29.62, on: [27.8594, 'fuse'], v: [[28.3, .98], [29.62, 1.24]], w: [[0, .004, 1.3]] },
  { t0: 32.8370, t1: 37.6, on: [32.8370, 189.48], v: [[0, .98]], w: [[0, .003, 1.3]] }],
  spots: { vac: 165.55, flush: 169.70, fuse: 177.94 },
  // how loud, and how much of it comes out of the little horn (1) instead of the whole room (0)
  loud: [[0, 0], [8.4, 0], [8.9, 2], [10.3, 2], [10.4846, -8], [11.66, -8], [11.9, 1], [13.93, 1], [13.95, -2], [16.8, -3], [19.1385, 0], [19.14, 0], [22.62, 0], [22.6268, 0], [25.766, 0], [25.7665, 1], [32.83, 1], [32.84, 1]],
  horn: [[0, .72], [8.2, .72], [10.48, .8], [10.49, 1], [13.9, 1], [13.95, .72], [19.1385, .72], [19.14, 0], [22.62, 0], [22.6268, .75], [25.766, .75], [25.7665, .05], [32.83, 0], [32.84, .1]] }
const at3 = (d, p) => { const i = Math.floor(p), f = p - i, a = d[i - 1] || 0, b = d[i] || 0, c = d[i + 1] || 0, e = d[i + 2] || 0; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a))) }
export function record(buf, R = JAZZ) {
  const N = Math.ceil((LONG + .2) * SR), L = new Float32Array(N), Q = new Float32Array(N), V = new Float32Array(N), l = buf.getChannelData(0), r = buf.getChannelData(buf.numberOfChannels - 1), sr = buf.sampleRate, end = {}
  for (const u of R.runs) {
    const a = Math.floor(u.t0 * SR), n = Math.min(N - a, Math.floor((u.t1 - u.t0) * SR)), P = new Float64Array(n), spot = x => typeof x === 'string' ? R.spots[x] : x
    if (u.scratch) { const base = end[u.from]; for (let i = 0; i < n; i++) P[i] = base + line(u.hand, i / SR) } else { let ph = 0, s = 0; for (let i = 0; i < n; i++) { const t = u.t0 + i / SR, k = u.w; let q = 0; while (q < k.length - 1 && t >= k[q + 1][0]) q++; ph += k[q][2] * 2 * Math.PI / SR; s += line(u.v, t) * (1 + line(k, t) * Math.sin(ph)) / SR; P[i] = s } const o = P[clamp(Math.round((u.on[0] - u.t0) * SR), 0, n - 1)], to = spot(u.on[1]); for (let i = 0; i < n; i++) P[i] += to - o; if (typeof u.on[1] === 'string') end[u.on[1]] = P[n - 1] }
    for (let i = 0; i < n; i++) { const v = i ? (P[i] - P[i - 1]) * SR : 0, s = P[i] * sr, g = clamp(i / 150) * clamp((n - 1 - i) / 240) * (.35 + .65 * Math.min(1.25, Math.abs(v) / .9)); L[a + i] += at3(l, s) * g; Q[a + i] += at3(r, s) * g; V[a + i] = Math.abs(v) }
  }
  return { L, R: Q, V }
}
// dust and scratches. They sit on the record, so they slow down with it
export function groove() {
  const T = SR * 7, x = new Float32Array(T); let h = 0, l = 0; for (let i = 0; i < T; i++) { const w = rnd() * 2 - 1; l += (w - l) * .42; h += (l - h) * .10; x[i] = (l - h) * .010 } const pop = (i, a, f) => { for (let j = 0; j < 90; j++) x[(i + j) % T] += a * Math.exp(-j / 11) * Math.cos(j * f) }; for (let i = 0; i < 7 * 16; i++) pop(Math.floor(rnd() * T), .035 * -Math.log(rnd() + 1e-4) * (rnd() < .5 ? -1 : 1), .25 + rnd() * .5); for (let i = 0; i < 9; i++) pop(Math.floor(rnd() * T), .20 * (rnd() < .5 ? -1 : 1), .12 + rnd() * .2)
  return x
}
function dust(V) {
  const x = groove(), T = x.length, o = new Float32Array(V.length); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, gone = t > 29.62 && t < 32.837, v = gone ? .95 : V[i]; p += Math.min(2, v); if (p >= T) p -= T; o[i] = at3(x, p) * Math.min(1, v * 1.4) * (gone ? 1.6 * soft(clamp((t - 29.9) / .8)) : 1) }
  for (let t = 30.35; t < 32.8; t += 60 / 78) { const a = Math.floor(t * SR); for (let j = 0; j < 2600; j++) o[a + j] += .05 * Math.exp(-j / 520) * Math.sin(j * 2 * Math.PI * 74 / SR) + .03 * Math.exp(-j / 60) * (rnd() * 2 - 1) }   // the needle knocks once every turn at the end of a record
  return o
}

// ---------------------------------------------------------------- every noise in the trailer: [when, what, which take, how loud, more]
export const CUES = [
  [.00, 'glug', 1, -17], [.10, 'plunger', 3, -18], [.42, 'plunger', 5, -20], [.66, 'cat', 2, -13], [1.10, 'plop', 0, -16], [1.62, 'purr', 0, -24, { len: 1.36 }],
  [2.985, 'stretch', 1, -18, { r: 1.12, len: .8 }], [3.335, 'plop', 1, -19], [3.635, 'plop', 2, -20], [3.735, 'plop', 3, -20], [3.90, 'plunger', 1, -18],
  [4.145, 'clank', 0, -18, { r: 1.7, len: .5 }], [4.80, 'siren', 1, -25, { len: 2.1, fi: .4, fo: .8 }], [4.995, 'slam', 0, -10, { len: .62, fo: .42 }], [5.112, 'fall', 1, -19, { len: .4 }],
  ...Array.from({ length: 10 }, (_, k) => [5.426 + k / 6, 'steps', k % 8, -25, { r: 1.45 }]),
  [7.146, 'boing', 2, -14], [7.24, 'siam', 0, -16, { r: 1.12 }], [8.13, 'steps', 3, -21],
  [8.177, 'hum', 0, -30, { len: 2.3, fi: .1, fo: .4 }], [8.46, 'stretch', 0, -18, { r: 1.05, r1: .62, len: 1.5, fo: .5 }], [8.50, 'cat', 3, -13, { r: 1, r1: .36, len: 1.7, fo: .4 }], [9.05, 'bubbles', 1, -23, { r: .72, len: 1.25, fo: .3 }], [9.574, 'plop', 0, -20], [9.774, 'plop', 4, -21], [10.22, 'plunger', 6, -18], [10.457, 'cork', 0, -13],
  [11.991, 'throat', 0, -15], [14.003, 'bell', 0, -15],
  ...Array.from({ length: 6 }, (_, k) => [14.583 + k / 4, 'tick', k, -20, { r: 1 + k * .09 }]), [15.966, 'bell', 0, -16, { r: 1.26 }], [16.06, 'cat', 0, -14], [16.216, 'latch', 0, -19], [16.26, 'slam', 0, -18, { r: .8, len: .55 }],
  'ticks', [16.85, 'fuse', 0, -31, { len: 1.65, fi: .1, fo: .3 }], [17.28, 'stretch', 2, -20, { r: 1.25, r1: 1.7, len: .58 }], [17.702, 'corks', 3, -11], [18.561, 'chime', 0, -16, { r: .8, len: 1.1, fo: .6 }], [18.977, 'latch', 0, -19],
  [19.142, 'pipe', 0, -21, { len: .5 }], [19.15, 'vacuum', 0, -19, { r: .86, r1: 1.4, len: 2.45, fo: .01 }], [19.375, 'suck', 1, -21, { len: 1.4, fo: .3 }], [20.008, 'catfight', 1, -11, { r: 1, r1: 1.4, len: .95, fo: .2 }], [20.55, 'bubbles', 1, -18, { r: 1.2, len: .75 }], [21.10, 'stretch', 3, -19, { r: 1.3, r1: 2.3, len: .5 }],
  [21.597, 'cork', 0, -9, { r: .8 }], [21.597, 'pane', 0, -12, { len: 1.05, fo: .7 }], [21.60, 'boom', 0, -14, { len: .7, fo: .5 }], [21.82, 'vacuum', 1, -20, { r: 1, r1: .4, len: 1.2, fo: .6 }], [22.08, 'glass', 0, -19], [22.21, 'glass', 3, -20], [22.33, 'glass', 4, -20], [22.46, 'glass', 1, -21], [22.613, 'fall', 0, -20, { len: .5 }],
  [22.72, 'paper', 1, -27, { len: .8, fo: .3 }], [23.70, 'swish', 1, -19, { len: .6 }], [23.85, 'paper', 3, -18, { r: .75, len: .3 }], [23.88, 'fall', 3, -19, { len: .5 }], [23.985, 'cork', 0, -16, { r: .68 }], [24.02, 'plunger', 6, -19], [24.983, 'boing', 1, -18, { len: .75, fo: .3 }], [25.02, 'mew', 0, -14],
  [25.766, 'flush', 0, -14, { len: 2.09, fo: .25 }], [26.35, 'now', 0, -17, { r: 1, r1: .72, len: 1 }], [27.04, 'glug', 1, -15, { r: .8 }],
  [28.187, 'latch', 0, -24, { r: 1.5, len: .12 }], [28.19, 'fuse', 0, -21, { r: 1.1, len: 1.43, fi: .05, fo: .01 }], [28.97, 'mew', 0, -15, { r: 1.18 }], [29.62, 'boom', 0, -5, { len: 1.1, fo: .95, wet: .4 }], [29.62, 'slam', 0, -9, { len: .4, fo: .3 }], [29.70, 'catfight', 2, -14, { r: 1.15, r1: .5, len: 1.25, fo: .7, wet: .9 }], [29.87, 'pane', 0, -16, { len: .6, fo: .5 }],
  [30.0, 'bomb', 0, -27, { r: 1.0, r1: .5, len: 2.4, fi: .3, fo: .8, wet: .6 }], [31.264, 'cat', 2, -18, { wet: 1 }], [32.70, 'swish', 0, -22],
  [32.957, 'cork', 0, -13], ...Array.from({ length: 20 }, (_, k) => [33.617 + k * .042, 'tick', k * 5, -21, { r: 1.1 + (k * 7 % 5) * .05 }]), [34.537, 'fall', 1, -17, { len: .5 }], [34.55, 'plunger', 3, -18], [34.95, 'plop', 1, -20], [35.287, 'cat', 1, -13], [36.05, 'purr', 1, -25, { len: 1.35, fo: .3 }]]

// ---------------------------------------------------------------- putting it together
export const hall = (c, s = 1.7) => { const n = Math.floor(s * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (rnd() * 2 - 1 - l) * (.62 - .5 * t); d[i] = l * Math.pow(1 - t, 2.6) * Math.exp(-3.2 * t) * (i < 400 ? i / 400 : 1) } for (const [ms, g] of [[11, .5], [19, .42], [31, .34], [43, .26], [61, .2]]) d[Math.floor((ms + k * 2.3) * c.sampleRate / 1000)] += g } return b }
const biquad = (c, type, f, q, g) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q !== undefined) b.Q.value = q; if (g !== undefined) b.gain.value = g; return b }
const curve = (p, k, f, t1 = LONG) => { const n = Math.ceil(t1 * 200), v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = f(typeof k === 'function' ? k(i / 200) : line(k, i / 200)); p.setValueCurveAtTime(v, 0, t1) }
export async function render(tune, N, { music = 1, fx = .8, target = -14.3, R = JAZZ } = {}) {
  seed = 7; const c = new OfflineAudioContext(2, Math.ceil(LONG * SR), SR), out = c.createGain(), room = c.createConvolver(), wet = c.createGain(), rec = record(tune, R); room.buffer = hall(c); wet.gain.value = .55; room.connect(wet); wet.connect(out); out.connect(c.destination)
  if (music) {
    const b = c.createBuffer(2, rec.L.length, SR), d = dust(rec.V), k = dB(-19) / peakLoud(rec.L.slice(3 * SR, 8 * SR)) * 1.0; b.copyToChannel(rec.L.map((x, i) => x * k + d[i] * .5), 0); b.copyToChannel(rec.R.map((x, i) => x * k + d[i] * .5), 1)
    const s = c.createBufferSource(), lp = biquad(c, 'lowpass', 20000, .8), g = c.createGain(), dry = c.createGain(), h = horn(c), hg = c.createGain(), send = c.createGain(); s.buffer = b; s.connect(lp); lp.connect(g); g.connect(dry); g.connect(h.in); h.out.connect(hg); dry.connect(out); hg.connect(out); hg.connect(send); dry.connect(send); send.connect(room); send.gain.value = .16
    curve(lp.frequency, t => rec.V[Math.floor(t * SR)] || 1, v => v > .8 ? 20000 : clamp(20000 * Math.pow(v / .8, 2.7), 620, 20000)); curve(g.gain, R.loud, v => dB(v) * music); curve(dry.gain, R.horn, v => 1 - v); curve(hg.gain, R.horn, v => v * 1.9); s.start(0)
  }
  if (fx) {
    const cues = CUES.flatMap(q => { if (q !== 'ticks') return [q]; const o = []; let t = 16.844, k = 0; while (t < 18.5) { o.push([t, 'tick', k, -19, { r: .55 + .5 * Math.min(1, (rec.V[Math.floor(t * SR)] || .9) / .88) }]); k++; t += .125 / Math.max(.3, (rec.V[Math.floor(t * SR)] || .9) / .88) } return o })
    for (const [t, what, which, level, o = {}] of cues) { const T = N[what], d = T?.length && T[which % T.length]; if (!d) continue; layer(c, d, t, level, o, out, room, fx) }
  }
  const b = await c.startRendering(), ch = [b.getChannelData(0), b.getChannelData(1)], was = loudness(ch); if (target !== null) { const k = dB(target - was.all); for (let pass = 0; pass < 2; pass++) limit(ch, pass ? dB(target - loudness(ch).all) : k) } const F = Math.floor(.35 * SR); for (const x of ch) for (let i = 0; i < F; i++) x[x.length - 1 - i] *= i / F; return { buffer: b, was: was.all, now: loudness(ch), V: rec.V }
}
export function layer(c, d, t, level, { r = 1, r1, len, fi = 0, fo = 0, pan = 0, wet = .22 } = {}, out, room, vol = 1) { const s = c.createBufferSource(), g = c.createGain(), b = d.buf || (d.buf = {}), key = c.sampleRate; if (!b.a) { b.a = new AudioBuffer({ length: d.length, sampleRate: SR, numberOfChannels: 1 }); b.a.copyToChannel(d, 0) } s.buffer = b.a; s.playbackRate.setValueAtTime(r, t); const D = len || d.length / SR / r; if (r1) s.playbackRate.exponentialRampToValueAtTime(r1, t + D); const v = dB(level) * vol; g.gain.setValueAtTime(fi ? .0001 : v, t); if (fi) g.gain.linearRampToValueAtTime(v, t + fi); if (len) { const f = Math.max(.012, fo); g.gain.setValueAtTime(v, Math.max(t + fi, t + D - f)); g.gain.linearRampToValueAtTime(0, t + D) } const w = c.createGain(); w.gain.value = wet; s.connect(g); let o = g; if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p } o.connect(out); o.connect(w); w.connect(room); s.start(t); s.stop(t + D + .05); return s }
// turns it up, and leans on anything that would still be too loud
function limit(ch, k, top = dB(-1.2)) { const n = ch[0].length, A = Math.floor(.004 * SR), G = new Float32Array(n + A).fill(1), rel = Math.exp(-1 / (.09 * SR)); for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(ch[0][i]), Math.abs(ch[1][i])) * k; G[i] = p > top ? top / p : 1 } const M = new Float32Array(n), Q = []; for (let i = n - 1; i >= 0; i--) { while (Q.length && G[Q.at(-1)] >= G[i]) Q.pop(); Q.push(i); while (Q[0] > i + A) Q.shift(); M[i] = G[Q[0]] } let e = 1; for (let i = 0; i < n; i++) { e = M[i] < e ? e + (M[i] - e) * .035 : 1 - (1 - e) * rel; const g = Math.min(e, G[i]) * k; ch[0][i] *= g; ch[1][i] *= g } }
