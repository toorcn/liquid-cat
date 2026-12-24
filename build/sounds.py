# Makes every sound file in web/snd from real recordings. python3 build/sounds.py [get]
# "get" first downloads what is missing into build/recordings (about 35 MB, one file at a time). What is cut from where is in build/noises.json
import json, os, subprocess, sys, time, urllib.error, urllib.request
import numpy as np
B = os.path.dirname(os.path.abspath(__file__)) + '/'; REC = B + 'recordings/'; OUT = B + '../web/snd/'; SR = 48000; J = json.load(open(B + 'noises.json')); os.makedirs(OUT, exist_ok=True)
files = {**{REC + 'noises/' + v['file']: v['url'] for v in J['noises'].values()}, **{REC + 'tunes/' + t[0] + '.mp3': t[1] for t in J['tunes'].values()}}
if 'get' in sys.argv:
    for p, u in files.items():
        if os.path.exists(p): continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        for _ in range(5):
            try:
                with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'audio-library-research/1.0'}), timeout=120) as r: b = r.read()
                open(p, 'wb').write(b); print(os.path.basename(p), len(b)); break
            except urllib.error.HTTPError as e: time.sleep(int(e.headers.get('Retry-After') or 45) + 3)
        time.sleep(10)
miss = [p for p in files if not os.path.exists(p)]
if miss: sys.exit('Missing: ' + ', '.join(map(os.path.basename, miss)) + '\nRun: python3 build/sounds.py get')
had = {}
def whole(f):
    if f not in had: had[f] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', REC + 'noises/' + f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    return had[f]
# how loud the ear finds the loudest tenth of a second (BS.1770 weighting)
def heard(x):
    n = 1 << int(np.ceil(np.log2(len(x) + SR // 2))); z = np.exp(-2j * np.pi * np.arange(n // 2 + 1) / n); H = 1
    for b0, b1, b2, a1, a2 in [(1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), (1, -2, 1, -1.99004745483398, .99007225036621)]: H = H * (b0 + b1 * z + b2 * z * z) / (1 + a1 * z + a2 * z * z)
    return np.fft.irfft(np.fft.rfft(x, n) * H, n)[:len(x)]
def loud(x): e = np.concatenate([[0], np.cumsum(heard(x).astype(np.float64) ** 2)]); W = min(len(x), SR // 10); return float(np.sqrt(np.max(e[W:] - e[:-W]) / (SR // 10)))
def take(f, at, length, on=None):
    d = whole(f)[max(0, int(at * SR)):int((at + length) * SR)].copy()
    if on is None: on = np.argmax(np.abs(d) > np.abs(d).max() * .12) / SR
    d = d[max(0, int((on - .005) * SR)):]; fo = min(len(d) // 2, 1900); d[:96] *= np.arange(96) / 96; d[-fo:] *= np.arange(fo)[::-1] / fo; return d
def loop(f, at, length, x):   # the end is mixed into the start, so it goes round without a seam
    X = int(x * SR); d = whole(f)[int(at * SR):int((at + length + x) * SR)].copy(); n = len(d) - X; k = np.arange(X) / X; o = d[:n].copy(); o[:X] = o[:X] * np.sqrt(k) + d[n:] * np.sqrt(1 - k); return o
# one long file: a click to line up by, then every noise with a little silence after it
parts, index, at = [np.zeros(SR // 2, np.float32)], {'t': {}, 'l': {}}, .5; parts[0][int(.1 * SR):int(.1 * SR) + 24] = .9
def add(d, gap):
    global at; top = float(np.abs(d).max()); k = .85 / top; s = np.concatenate([d * k, np.zeros(int(gap * SR), np.float32)]); a = round(at, 5); parts.append(s.astype(np.float32)); at += len(s) / SR; return a, round(len(d) / SR, 4), round(1 / (loud(d) * k), 3)
for k, v in J['noises'].items(): index['t'][k] = [add(take(v['file'], *t), .05) if t else 0 for t in v['takes']]
for k, (src, a, n, x) in J['loops'].items():
    d = loop(J['noises'][src]['file'], a, n, x); h = int(.05 * SR); s, _, g = add(np.concatenate([d[-h:], d, d[:h]]), .03); index['l'][k] = [round(s + .05, 5), round(len(d) / SR, 5), g]   # a little of the other end on both sides
raw = np.concatenate(parts); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', OUT + 'noises.mp3'], input=raw.tobytes(), check=True)
# the records: the last two minutes of each, exactly as they are, without the picture
index['r'] = {}
for n, (f, _, a, tail) in J['tunes'].items():
    src = REC + 'tunes/' + f + '.mp3'; o = OUT + n + '.mp3'; full = float(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-i', src, '-t', f'{full - a - tail + 2.2:.2f}', '-map', '0:a', '-c', 'copy', '-map_metadata', '-1', '-id3v2_version', '0', o], check=True)
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', o, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32); index['r'][n] = [round(len(x) / SR - 2.2 - 3.3, 2), round(float(1 / np.sqrt(np.mean(heard(x) ** 2))), 3)]   # where the last bars start, and how much to turn it up
json.dump(index, open(OUT + 'noises.json', 'w'), separators=(',', ':'))
print(f'{len(raw) / SR:.0f} s of noises'); [print(f, os.path.getsize(OUT + f) // 1000, 'KB') for f in sorted(os.listdir(OUT))]; print(index['r'])
