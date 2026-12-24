<div align="center">

# Liquid Cat

**Cats are liquid. This one robs museums.**

<a href="https://liquidcat.hong.build"><img src="pictures/readme/liquid.webp" width="800" alt="A ginger cat drops into a glass beaker and melts to fit it, then pours out of an air vent and runs off with a golden fish."></a>

### [▶ Play it free in your browser](https://liquidcat.hong.build)

Nothing to install. Works with a keyboard, a touchscreen or a gamepad.

</div>

## Four nights, one museum

| | |
|:---:|:---:|
| <img src="pictures/readme/night-1.jpg" alt="The cat trots past a laser gate with a golden fish in his mouth."> | <img src="pictures/readme/night-2.jpg" alt="The cat, poured into a picture frame, poses as a portrait."> |
| **[Night 1: The Golden Sardine](https://liquidcat.hong.build/1)**<br>Lasers only stop solid things. | **[Night 2: The Director’s Lunch](https://liquidcat.hong.build/2)**<br>The guard counts the pictures. Be one. |
| <img src="pictures/readme/night-3.jpg" alt="The cat stretches thin as he squeezes through the neck of a giant hourglass."> | <img src="pictures/readme/night-4.jpg" alt="The cat flies past the full moon in a cardboard box marked Empty."> |
| **[Night 3: The Clockwork Mouse](https://liquidcat.hong.build/3)**<br>The hourglass is out of sand. | **[Night 4: The Box](https://liquidcat.hong.build/4)**<br>If he fits, he sits. |

He also borrows a hand, gets vacuumed, and leaves by the royal plumbing.

<p align="center">
<img src="pictures/readme/hand.jpg" width="32%" alt="The cat fills a hand-shaped mould to fool a palm scanner. The screen says: Welcome back, Director.">
<img src="pictures/readme/vacuum.jpg" width="32%" alt="The cat swirls inside the clear tank of a big red vacuum cleaner called Dragon.">
<img src="pictures/readme/throne.jpg" width="32%" alt="The cat swirls down a solid gold toilet.">
</p>

[Download the trailer](https://github.com/toorcn/liquid-cat/raw/main/pictures/trailer.mp4) (37 seconds, 47 MB, with sound).

## Controls

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| **Move** | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrow keys | Drag on the left | Left stick |
| **Look** | Mouse | Drag on the right | Right stick |
| **Jump** | <kbd>Space</kbd> | Jump | A |
| **Melt** (hold) | <kbd>Shift</kbd>, <kbd>E</kbd>, <kbd>C</kbd> or mouse button | Melt | X, RB or RT |
| **Pause** | <kbd>Esc</kbd> or <kbd>P</kbd> | Pause button | |
| **Sound** | <kbd>M</kbd> | Speaker button | |

There are five treats to find each night. In the morning, the paper reports your time, the damage and how often you were caught. You can post the front page and dare someone to beat you.

<p align="center"><img src="pictures/readme/front-pages.webp" width="800" alt="Three front pages of The Nightly Mews. The headlines: Cat zapped or vacuumed 3 times, wins anyway. Eight hours pass in four seconds. Cat in box leaves museum by air."></p>

## How the cat melts

<p align="center"><img src="pictures/readme/melt.webp" width="800" alt="The cat walks up to a laser gate, melts into a striped puddle, slides under the beams and stands up again on the other side."></p>

- **The liquid** is about 1,950 droplets that push apart when crowded and cling together when stretched. The method is [double density relaxation](https://doi.org/10.1145/1073368.1073400) (Clavet, Beaudoin and Poulin, 2005). See [`goo.js`](web/js/goo.js).
- **The skin** is one smooth surface over all the droplets. Each pixel follows its line of sight until it meets him, so his face, body and puddle are always one piece. See [`liquid.js`](web/js/liquid.js).
- **The solid cat** has bones, a walk and strands of fur. See [`cat.js`](web/js/cat.js).
- **The museum** is built by Python scripts in Blender. Its light is worked out there and saved as pictures, which keeps the game fast.
- **The sound** is all real recordings. Each night has an old jazz record that slows down as he melts.

## Run it on your computer

You need [Node.js](https://nodejs.org). There is nothing else to install and no build step.

```bash
git clone --depth 1 https://github.com/toorcn/liquid-cat.git
cd liquid-cat
node serve.mjs
```

Then open http://localhost:5290.

| Folder | What is in it |
|---|---|
| `web/` | The game: plain JavaScript and three.js. `web/js/nights/` has one file per night, plus the bigger contraptions. |
| `blender/` | The scripts that build the museum and the cat. |
| `build/` | The test and film tools. Blender’s working files land here too and are not in git. |
| `pictures/` | Clips and pictures to share. |

<details>
<summary><b>Changing the game: rooms, sound, sharing, trailer and tests</b></summary>

### What the tools need

These were made on a Mac. The game itself needs none of them.

- Rooms: Blender 5.3, and Python with `numpy` and `Pillow`.
- Sound and trailer: `ffmpeg`.
- Tests and films: Playwright’s Chromium. `build/chrome.mjs` says which build it looks for, and where.

### Nights

Each night’s room is a level file (`level.json`, `level2.json` and so on) plus `blender/nights.py`. After changing nights 2 to 4, run `./build/night.sh 3` (the number is the night). It takes about ten minutes on an M4 and runs without a window.

`python3 build/moon.py` paints the moon of the last night.

### Sound

`web/js/sound.js` plays the recordings.

- `python3 build/sounds.py get` downloads them and makes the files in `web/snd`. `build/noises.json` says what is cut from where.
- `node build/ears.mjs fit` sets how loud each one is. `node build/ears.mjs` shows the numbers.

### Sharing

The morning paper has buttons for X, Instagram and LinkedIn. `web/js/post.js` draws the front page and writes the jokes.

- A shared link looks like `liquidcat.hong.build/2?t=47`. It opens Night 2 with 0:47 to beat. `node build/links.mjs` writes those pages.
- `node build/previews.mjs <film folder>` makes the pictures that show up with those links.
- `node build/brag.mjs /tmp/a /tmp/ph` tries every button, with stand-ins for the clipboard and new tabs. It needs a photo from each night, which `heist.mjs /tmp/ph1` and `nights.mjs 2 /tmp/ph2` leave behind.

### Trailer

`node build/reel.mjs 1 /tmp/film` films one night frame by frame (do all four), then `node build/trailer.mjs /tmp/film trailer.mp4` cuts it together. The shots are in `build/shots.mjs`, the cuts and captions at the top of `build/trailer.js`, and the sound in `build/score.js`. To put new sound on a finished trailer:

```bash
node build/trailer.mjs - new.mp4 '{"dub":"pictures/trailer.mp4"}'
```

### Tests

With the game running on this computer:

- `node build/heist.mjs /tmp/a` plays Night 1 in real time. `node build/nights.mjs 3 /tmp/a` plays another night. Put `REC=/tmp/film` in front to film it with sound.
- `node build/monkey.mjs 3` mashes the keys on one night and reports anything odd.
- `node build/fit.mjs /tmp/a` looks for overlaps on the title page at many window shapes.
- `node build/memory.mjs` goes through every night twice and reports anything a night leaves behind.
- `python3 build/mirrored.py` looks for signs that came out back to front.

### Putting it online

`npx wrangler deploy` puts `web/` on Cloudflare. The address is in `wrangler.jsonc`.

</details>

## Credits

- Music by the Dixie Players of the United States Air Force Heritage of America Band, who have nothing to do with this game and do not endorse it.
- [CREDITS.md](CREDITS.md) lists every recording and where it came from.
- Drawn with [three.js](https://threejs.org) (MIT licence).

This project has no licence. Please ask before reusing the code or the art.
