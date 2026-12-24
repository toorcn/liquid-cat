// Sharing: the front page as a picture, and something to say with it. Loaded when the morning paper is out.
const HOME = 'https://liquidcat.hong.build', clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, money = d => '$' + Math.round(d).toLocaleString('en-US')
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
const WALL = { 1: ['#1c5c53', '#071d1a'], 2: ['#2b4377', '#0a1128'], 3: ['#7a2430', '#240a10'], 4: ['#56346f', '#170c24'] }
const LOST = { 1: 'One sardine, gold. Please check your cat.', 2: 'One lunch. Had an olive in it.', 3: 'One mouse, gold. Winds up.', 4: 'One box. Was empty. Is now cat.' }
export const link = r => r.all ? HOME : `${HOME}/${r.night}?t=${Math.floor(r.time)}`

// words that fit a width: the largest size that takes no more than so many lines
function fit(x, text, font, w, max, min, lines) {
  for (let s = max; ; s -= 2) { x.font = font(s); const L = ['']; for (const word of text.split(' ')) { const t = (L.at(-1) + ' ' + word).trim(); if (x.measureText(t).width > w && L.at(-1)) L.push(word); else L[L.length - 1] = t } if (L.length <= lines && L.every(l => x.measureText(l).width <= w) || s <= min) return { s, L } }
}
function even(x, L, w) {   // two lines of about the same length read better than one and a bit
  if (L.length !== 2) return L; const words = L.join(' ').split(' '); let best = L, d = 1e9; for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), A = x.measureText(a).width, B = x.measureText(b).width; if (A <= w && B <= w && Math.abs(A - B) < d) { d = Math.abs(A - B); best = [a, b] } } return best
}
let fonts, cat
const ready = () => { fonts ||= Promise.all(['700 80px UnifrakturCook', '700 80px "Old Standard TT"', '400 40px "Old Standard TT"', 'italic 400 40px "Old Standard TT"', '400 60px "Bagel Fat One"', '700 30px "Familjen Grotesk"'].map(f => document.fonts.load(f).catch(() => 0))); cat ||= load('img/drape.webp'); return Promise.all([fonts, cat]).then(a => a[1]) }

// the picture: tonight's front page, with him over the top of it. 4 by 5 fills most of a phone on all three sites
export async function frontPage(r, N, head, photo) {
  const him = await ready(), c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, x = c.getContext('2d'), INK = '#17150f', news = s => `700 ${s}px "Old Standard TT", "Times New Roman", serif`, plain = s => `400 ${s}px "Old Standard TT", "Times New Roman", serif`, slant = s => `italic 400 ${s}px "Old Standard TT", "Times New Roman", serif`, fat = s => `400 ${s}px "Bagel Fat One", "Arial Rounded MT Bold", sans-serif`
  // the museum wall at night, with a lamp on it
  const [a, b] = WALL[N.n], g = x.createRadialGradient(W * .62, 60, 40, W * .55, 420, 1150); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = b; x.fillRect(0, 0, W, H); x.fillStyle = g; x.fillRect(0, 0, W, H)
  x.save(); x.translate(W / 2, H / 2); x.rotate(-.018); x.translate(-W / 2, -H / 2)
  const L = 58, R = W - 58, T = 206, B = H - 142, M = L + 40, w = R - L - 80; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 60; x.shadowOffsetY = 26; x.fillStyle = '#e9e2d2'; x.fillRect(L, T, R - L, B - T); x.shadowColor = 'transparent'
  const age = x.createLinearGradient(L, T, R, B); age.addColorStop(0, 'rgba(255,250,235,.55)'); age.addColorStop(.55, 'rgba(255,250,235,0)'); age.addColorStop(1, 'rgba(120,92,48,.20)'); x.fillStyle = age; x.fillRect(L, T, R - L, B - T)
  const rule = (y, h = 2) => { x.fillStyle = INK; x.fillRect(M, y, w, h) }; x.fillStyle = INK; x.textBaseline = 'alphabetic'
  // its name in two lines on the left: he takes up the right
  x.textAlign = 'left'; const old = z => `700 ${z}px UnifrakturCook, "Old Standard TT", serif`; x.font = old(100); const z = Math.min(92, 33600 / x.measureText('The Nightly').width); x.font = old(z); x.fillText('The Nightly', M - 4, T + 84); x.fillText('Mews', M - 4, T + 84 + z * .86); const mx = M + x.measureText('Mews').width + 18; x.font = slant(26); x.fillText('Late edition', mx, T + 84 + z * .86 - 26); x.fillText('Price: one fish', mx, T + 84 + z * .86 + 2); let y = T + 84 + z * .86 + 24; rule(y, 5); rule(y + 9, 2); y += 11
  // the headline
  const hw = w - 52, F = fit(x, head[0], news, hw, 98, 56, 2); x.font = news(F.s); const HL = even(x, F.L, hw); x.fillStyle = INK; x.textAlign = 'center'; y += 10; for (const l of HL) { y += F.s * .94; x.fillText(l, M + hw / 2, y) } y += F.s * .30   // his longest drip hangs in the right margin
  // his picture, in colour
  const foot = B - 134, ph = foot - y - 62, pw = w; x.fillStyle = '#17150f'; x.fillRect(M, y, pw, ph); if (photo) { const k = Math.max(pw / photo.width, ph / photo.height), sw = pw / k, sh = ph / k, sx = (photo.width - sw) / 2, sy = (photo.height - sh) * .45; x.save(); x.beginPath(); x.rect(M, y, pw, ph); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(photo, sx, sy, sw, sh, M, y, pw, ph); x.globalCompositeOperation = 'soft-light'; x.globalAlpha = .55; x.drawImage(photo, sx, sy, sw, sh, M, y, pw, ph); x.globalCompositeOperation = 'screen'; x.globalAlpha = .22; x.drawImage(photo, sx, sy, sw, sh, M, y, pw, ph); x.restore() }
  x.strokeStyle = INK; x.lineWidth = 2; x.strokeRect(M, y, pw, ph); const py = y, pb = y + ph; { const D = fit(x, head[1], slant, w, 38, 26, 1); x.font = slant(D.s); x.fillStyle = INK; x.fillText(D.L[0], W / 2, pb + 44, w) }
  // the small print
  y = foot; rule(y); const ads = [['Correction', 'We said cats are solid. We regret the error.'], r.caught > 0 ? ['Arrests', r.caught === 1 ? 'One. He dripped out of the cuffs.' : `${r.caught}. None of them held.`] : r.damage > 0 ? ['Damage', `${money(r.damage)}. He watched it fall.`] : ['Lost', LOST[N.n]]], cw = (w - 44) / 2; x.textAlign = 'left'; ads.forEach(([t, s], i) => { const X = M + i * (cw + 44); x.fillStyle = INK; if (i) x.fillRect(X - 23, y + 16, 1.5, 104); x.font = news(34); x.fillText(t, X, y + 44); const q = fit(x, s, plain, cw, 32, 24, 2); x.font = plain(q.s); even(x, q.L, cw).forEach((l, j) => x.fillText(l, X, y + 82 + j * q.s * 1.12)) })
  // the stamp: how long it took
  x.save(); x.translate(M + 150, pb - 78); x.rotate(-.16); const st = clock(r.all || r.time); x.fillStyle = 'rgba(200,28,20,.95)'; x.strokeStyle = 'rgba(200,28,20,.95)'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 18; x.beginPath(); x.roundRect(-172, -70, 344, 140, 16); x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = '#fff3df'; x.lineWidth = 4; x.beginPath(); x.roundRect(-162, -60, 324, 120, 10); x.stroke(); x.fillStyle = '#fff3df'; x.textAlign = 'center'; x.font = '700 32px "Familjen Grotesk", sans-serif'; x.fillText(r.all ? 'ALL FOUR IN' : 'STOLEN IN', 0, -20); x.font = fat(76); x.fillText(st, 0, 48); x.restore()
  // and him, over the top edge
  const cw2 = 600, ch = cw2 * him.height / him.width; x.shadowColor = 'rgba(20,8,0,.45)'; x.shadowBlur = 26; x.shadowOffsetX = 5; x.shadowOffsetY = 16; x.drawImage(him, R - cw2 + 14, T - 182, cw2, ch); x.restore()
  // what it is, and where
  x.textAlign = 'left'; x.fillStyle = '#ffe9cc'; x.font = fat(58); x.fillText('Can you beat it?', 58, H - 52); x.textAlign = 'right'; x.fillStyle = '#ff9b4a'; x.font = '700 42px "Familjen Grotesk", sans-serif'; x.fillText('liquidcat.hong.build', W - 58, H - 54); return c
}

// ---------------------------------------------------------------- something to say with it. r is how the night went
const SAY = {
  x: {
    1: ['The museum’s lasers were built for solids. That’s on them.', 'He got into a jar. The jar was part of the security system.', 'Cats are liquid. I have now used this in a crime.'],
    2: ['I opened a vault by pouring a cat into the hand scanner. It said “Welcome, Director.”', 'I hid from a guard by being a painting. He counted the paintings. I was a painting.', 'I broke into a vault and took the Director’s lunch. It had an olive.'],
    3: ['I was the sand in an hourglass, then I left through a solid gold toilet. Normal evening.', 'I escaped a museum by flushing myself. Would flush again.', 'I stole a golden clockwork mouse. I chased it first, for tradition.'],
    4: ['I filled a cardboard box until I was a perfect cube. Then I left by cannon.', 'I walked past a guard in a full suit of armour. I was 100% liquid at the time.', 'A whole museum of treasure and I took the box.'],
    all: ['I robbed the same museum four nights running. They’ve hired me.', 'Stolen so far: one sardine, one lunch, one mouse, one box. I am a master criminal.', 'Four nights, four heists, one wet cat. The museum has given up.']
  },
  instagram: {
    1: ['He is a liquid. The jar is full. The sardine is gone.', 'If it fits, he pours.', 'Bottled by choice.'],
    2: ['Portrait of a cat pretending to be a portrait of a cat.', 'He came for the art. He left with the sandwich.', 'The scanner said “Welcome, Director.” He is not the Director.'],
    3: ['He is the sand now.', 'Flushed. With success.', 'Time is a flat puddle.'],
    4: ['Cat³.', 'If I fits, I sits. He fits. He is a cube.', 'He left by cannon. The box was his idea.'],
    all: ['Four nights. Four heists. One very wet floor.', 'The museum gave up and hired him.', 'Employee of the month. Also the reason for the mop.']
  },
  linkedin: {
    1: ['I’m thrilled to announce that I have stolen a golden sardine.\n\nIt took {t}. Here’s what being a liquid taught me about leadership:\n\n1. Every vent is a door.\n2. Take the shape of the jar you’re given.\n3. If you break a vase, make eye contact.\n\nAgree?'],
    2: ['Last night I opened the Director’s vault with the Director’s hand.\n\nIt was not my hand. I am a liquid.\n\n{t}. Three lessons on fitting in:\n\n1. Be the portrait you want to see in the gallery.\n2. Fill the role. Literally.\n3. Never skip lunch. Especially someone else’s.\n\nAgree?'],
    3: ['People ask how I manage my time.\n\nI became the sand in the hourglass.\n\n{t}. Three takeaways:\n\n1. Own your time. Be it, if possible.\n2. Chase one mouse at a time.\n3. Have an exit strategy. Mine was a gold toilet.\n\nAgree?'],
    4: ['Everyone says to think outside the box.\n\nI filled the box. Every corner. I am now a cube.\n\n{t}. What I learned:\n\n1. Dress for the job you want. I wore armour.\n2. If a vacuum swallows you, disrupt the vacuum.\n3. Leave on a high. I left by cannon.\n\nAgree?'],
    all: ['Some personal news: after robbing the museum four nights running, I’m joining it as Head of Security.\n\nThey said I was a great fit. I am a liquid. I fit everything.\n\nTotal time: {t}. Open to connecting, mostly with drains.'],
    any: ['Unpopular opinion: solids are holding your team back.\n\nI stole {prize} in {t} by having no fixed shape and no fixed plan.\n\nWe need fewer silos and more puddles.\n\nThoughts?', 'I was rejected by 14 museums.\n\nSo I went in through the vent.\n\n{t} later I had {prize}. Never let anyone tell you what shape to be.']
  }
}
export function captions(site, r, N) {
  const all = !!r.all, t = clock(r.all || r.time), prize = all ? 'a sardine, a lunch, a mouse and a box' : N.prize, own = SAY[site][all ? 'all' : N.n], fill = s => s.replaceAll('{t}', t).replaceAll('{prize}', prize)
  if (site === 'linkedin') return [...own, ...SAY.linkedin.any].map(fill)
  if (site === 'instagram') return own.map(s => `${s}\n\n${t}. Your turn: liquidcat.hong.build\n\n#liquidcat #catsareliquid #gingercat #catsofinstagram #indiegame`)
  const how = []; if (!all) {   // what only this run can say goes first
    if (r.beat) how.push(`Someone dared me to rob a museum faster than ${clock(r.rival)}. I did it in ${t}.`)
    if (r.caught > 1) how.push(`Caught ${r.caught === 2 ? 'twice' : r.caught + ' times'} and still got away with ${prize}. You can’t handcuff a puddle. ${t}.`); if (r.damage > 0) how.push(`I stole ${prize} in ${t} and did ${money(r.damage)} of damage, because it was near an edge.`); else if (!r.caught) how.push(`I stole ${prize} in ${t}. No alarms, no damage, one wet floor.`)
  }
  const mine = own.map(s => `${s} ${t}.`), first = !all && (r.beat || r.caught > 1 || r.damage > 0); return (first ? [how[0], ...mine, ...how.slice(1)] : [mine[0], ...how, ...mine.slice(1)]).map(s => s + '\n\nBeat me:')
}

// ---------------------------------------------------------------- the panel: pick a site, change the words if you like, go
const $ = s => document.querySelector(s), touchy = () => matchMedia('(hover: none) and (pointer: coarse)').matches || document.body.classList.contains('touch'), PASTE = /Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V', NAME = { x: 'X', instagram: 'Instagram', linkedin: 'LinkedIn' }
// what the button says, and what is left to do. sheet: a phone that hands the picture straight to an app. phone: one that cannot. desk: a computer
const GO = {
  sheet: { x: ['Share picture', 'Then pick X.'], instagram: ['Share picture', 'Then pick Instagram and paste your words.'], linkedin: ['Share picture', 'Then pick LinkedIn and paste your words.'] },
  phone: { x: ['Save picture, open X', 'Then add the picture.'], instagram: ['Save picture, open Instagram', 'Then add the picture and paste your words.'], linkedin: ['Copy words, open LinkedIn', 'Then paste your words.'] },
  desk: { x: ['Copy picture, open X', `Then press ${PASTE} to add the picture.`], instagram: ['Save picture, open Instagram', 'Then add the picture and paste your words.'], linkedin: ['Copy words, open LinkedIn', `Then press ${PASTE} to add your words.`] }
}
const blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), type, q))
export class Post {
  constructor(sound) {
    Object.assign(this, { sound, site: 'x', at: {}, own: {}, made: null, from: null, r: null }); $('#shut').onclick = () => this.close(); $('#post').addEventListener('click', e => { if (e.target === e.currentTarget) this.close() })
    addEventListener('keydown', e => { if ($('#post').hidden) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close() } else if (e.key === 'Tab') { const f = [...$('#post').querySelectorAll('button, textarea, a[href]')].filter(b => b.offsetParent && !b.disabled), i = f.indexOf(document.activeElement); if (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0).focus() } } }, true)
    for (const b of document.querySelectorAll('#sites button')) b.onclick = () => this.pick(b.dataset.site); $('#words').oninput = e => { this.own[this.site] = e.target.value }; for (const k of ['keydown', 'keyup']) $('#words').addEventListener(k, e => e.stopPropagation()); $('#another').onclick = () => { this.at[this.site] = (this.at[this.site] || 0) + 1; delete this.own[this.site]; this.sound?.play('drip'); this.pick(this.site) }; $('#send').onclick = () => this.send(); $('#keep').onclick = () => { this.save(); this.tell('Picture saved.', true) }
  }
  // print it ahead of time, so that a click can act at once
  prepare(r, N, head, photo) {
    if (this.r === r && !this.bad) return this.made; Object.assign(this, { r, N, at: {}, own: {}, png: null, file: null, bad: false }); $('#front').removeAttribute('src'); $('#front').alt = ''
    return this.made = (async () => {
      try {
        const c = await frontPage(r, N, head, photo || await load(`img/night-${N.n}.webp`)), [png, jpg] = await Promise.all([blob(c, 'image/png'), blob(c, 'image/jpeg', .93)]); if (this.r !== r) return; if (this.src) URL.revokeObjectURL(this.src)
        Object.assign(this, { png, file: new File([jpg], `liquid-cat-night-${N.n}.jpg`, { type: 'image/jpeg' }), src: URL.createObjectURL(jpg) }); const i = $('#front'); i.src = this.src; i.alt = `The Nightly Mews: ${head[0]}. ${r.all ? 'All four' : 'Stolen'} in ${clock(r.all || r.time)}.`
      } catch (e) { console.error(e); if (this.r === r) this.bad = true }   // the words and the link still work without it
    })()
  }
  async open(site, from, due) { const made = this.prepare(...due); this.from = from; $('#post').hidden = false; $('#end').inert = true; this.pick(site); this.sound?.play('paper'); await made; if ($('#post').hidden) return; this.pick(this.site); if (!touchy() && document.activeElement !== $('#words')) $('#send').focus({ preventScroll: true }) }
  close() { $('#post').hidden = true; $('#end').inert = false; this.from?.focus?.({ preventScroll: true }) }
  get way() { let s = false; try { s = touchy() && !!this.file && !!navigator.canShare?.({ files: [this.file] }) } catch {} return s ? 'sheet' : touchy() ? 'phone' : 'desk' }
  pick(site) {
    this.site = site; for (const b of document.querySelectorAll('#sites button')) b.setAttribute('aria-pressed', String(b.dataset.site === site)); const L = captions(site, this.r, this.N), W = $('#words'); W.value = this.own[site] ?? L[(this.at[site] || 0) % L.length]; W.scrollTop = 0; $('#url').textContent = site === 'instagram' ? '' : link(this.r).slice(8); $('#another').hidden = L.length < 2; $('#go2').hidden = true
    const s = $('#send'), [label, then] = this.bad ? [`Copy words, open ${NAME[site]}`, 'Then paste your words.'] : GO[this.way][site], wait = !this.png && !this.bad; s.hidden = false; s.disabled = wait; s.textContent = wait ? 'Printing…' : label; $('#keep').disabled = !this.png; this.tell(wait ? '' : then)
  }
  tell(t, done) { const h = $('#how'); h.textContent = t; h.classList.toggle('done', !!done) }
  save() { if (!this.file) return; const a = document.createElement('a'); a.href = this.src; a.download = this.file.name; document.body.append(a); a.click(); a.remove() }
  get where() { const u = encodeURIComponent(link(this.r)), t = encodeURIComponent($('#words').value.trim()); return { x: `https://x.com/intent/tweet?text=${t}&url=${u}`, linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, instagram: 'https://www.instagram.com/' }[this.site] }
  async send() {
    if (!this.png && !this.bad) return; const { site, way } = this, t = $('#words').value.trim(), copy = what => Promise.race([what, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 1500))]).then(() => true, () => false), words = () => copy(navigator.clipboard?.writeText(t) ?? Promise.reject())
    if (way === 'sheet') { words(); try { await navigator.share(site === 'instagram' ? { files: [this.file] } : { files: [this.file], text: `${t}${site === 'x' ? ' ' : '\n\n'}${link(this.r)}` }); return this.tell('Done.', true) } catch (e) { if (e.name === 'AbortError') return } }   // Instagram drops out of the list when there are words with the picture. Closed again without sharing: nothing to say
    const pic = site === 'x' && way === 'desk' && this.png && window.ClipboardItem, did = pic ? await copy(navigator.clipboard?.write([new ClipboardItem({ 'image/png': this.png })]) ?? Promise.reject()) : await words(), saved = !!this.png && (site === 'instagram' || site === 'x' && !(pic && did)); if (saved) this.save()
    this.tell(site === 'x' ? saved ? 'Picture saved. Add it to your post.' : pic ? `Picture copied. ${PASTE} adds it to your post.` : '' : !did ? 'Copy your words from the box first.' : saved ? 'Picture saved, words copied.' : way === 'desk' ? `Words copied. ${PASTE} adds them.` : 'Words copied. Paste them in.', true)
    let w = null; try { w = window.open(this.where, '_blank') } catch {} if (w) { try { w.opener = null } catch {} } else { const a = $('#go2'); a.href = this.where; a.textContent = `Open ${NAME[site]}`; a.hidden = false; $('#send').hidden = true; a.focus({ preventScroll: true }) }   // the browser wants a second click for a new tab
  }
}
