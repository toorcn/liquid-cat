# Liquid Cat

Cats are liquid. This one robs museums. Play it at https://liquidcat.hong.build

- `web/` is the game: plain JavaScript and three.js, no build step. `web/js/nights/` has one file per night, plus the bigger contraptions.
- `blender/` has the scripts that build the museum and the cat.
- `build/` has the test tools. Blender's working files land here too and are not in git.
- `pictures/` has clips and pictures to share.

Run it on this computer with `node serve.mjs`, then open http://localhost:5290.

Put a new version online with `npx wrangler deploy`.

## Nights

Four nights, one museum. Each night's room is a level file (`level.json`, `level2.json` and so on) plus `blender/nights.py`. After changing nights 2 to 4, run `./build/night.sh 3` (the number is the night). It takes about ten minutes on an M4 and runs without a window.

`python3 build/moon.py` paints the moon of the last night.

## Sharing

The morning paper has buttons for X, Instagram and LinkedIn. `web/js/post.js` draws the front page and writes the jokes.

- A shared link looks like `liquidcat.hong.build/2?t=47`. It opens Night 2 with 0:47 to beat. `node build/links.mjs` writes those pages.
- `node build/previews.mjs <film folder>` makes the pictures that show up with those links.
- `node build/brag.mjs /tmp/a /tmp/ph` tries every button, with stand-ins for the clipboard and new tabs. It needs a photo from each night, which `heist.mjs /tmp/ph1` and `nights.mjs 2 /tmp/ph2` leave behind.

## Sound

Every noise is a real recording, and each night has one old jazz record whose speed follows the cat: he melts, it melts. `web/js/sound.js` plays them. [CREDITS.md](CREDITS.md) says where each came from.

- `python3 build/sounds.py get` downloads the recordings and makes the files in `web/snd`. `build/noises.json` says what is cut from where.
- `node build/ears.mjs fit` sets how loud each one is. `node build/ears.mjs` shows the numbers.

## Trailer

`node build/reel.mjs 1 /tmp/film` films one night frame by frame (do all four), then `node build/trailer.mjs /tmp/film trailer.mp4` cuts it together. The shots are in `build/shots.mjs`, the cuts and captions at the top of `build/trailer.js`. Its sound is in `build/score.js`. To put new sound on a finished trailer: `node build/trailer.mjs - new.mp4 '{"dub":"pictures/trailer.mp4"}'`.

## Checks

With the game running on this computer:

- `node build/heist.mjs /tmp/a` plays Night 1 in real time. `node build/nights.mjs 3 /tmp/a` plays another night. Put `REC=/tmp/film` in front to film it with sound.
- `node build/monkey.mjs 3` mashes the keys on one night and reports anything odd.
- `node build/fit.mjs /tmp/a` looks for overlaps on the title page at many window shapes.
- `node build/memory.mjs` goes through every night twice and reports anything a night leaves behind.
- `python3 build/mirrored.py` looks for signs that came out back to front.
