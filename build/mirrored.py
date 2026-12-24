# Test only: is any printed sign or picture back to front? python3 build/mirrored.py
import base64, json, os, sys
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); bad = 0; EITHER = ('pine', 'hazard', 'shield0', 'shield1', 'shield2')   # grain, stripes and heraldry look right both ways round
T = {'u16': 'u2', 'i16': 'i2', 'u8': 'u1', 'i8': 'i1', 'u32': 'u4', 'f32': 'f4'}
for n in (1, 2, 3, 4):
    d = json.load(open(f'{R}/web/data/' + (f'n{n}/' if n > 1 else '') + 'museum.json')); a = {k: np.frombuffer(base64.b64decode(v['data']), T[v['type']]).astype('f8').reshape(-1, v['size']) for k, v in d['arrays'].items()}; lo, hi = np.array(d['lo'], 'f8'), np.array(d['hi'], 'f8')
    P = lo+(hi-lo)*a['pos'][:, :3]/65535; U = a['uv']; N = a['nrm'][:, :3]; I = a['idx'].astype(int).reshape(-1, 3); m = a['mat'][:, 0].astype(int); names = d['mats']; pr = [i for i, k in enumerate(names) if (k if isinstance(k, str) else k.get('name', '')) in ('print', 'PR')]
    if '-v' in sys.argv: print(n, names, {k: (v['type'], v['size']) for k, v in d['arrays'].items()}, sorted(set(m)))
    if not pr: print(n, 'no print material found'); bad += 1; continue
    t = I[np.isin(m[I], pr).all(1)]; p = P[t]; u = U[t]; e1, e2 = p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]; d1, d2 = u[:, 1]-u[:, 0], u[:, 2]-u[:, 0]; k = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; ok = np.abs(k) > 1e-9
    s = np.einsum('ij,ij->i', np.cross(e1*d2[:, 1:2]-e2*d1[:, 1:2], e2*d1[:, :1]-e1*d2[:, :1]), N[t[:, 0]]); wrong = ok & (s < 0); f = f'{R}/blender/atlas{n}.json'; art = json.load(open(f)) if os.path.exists(f) else {}; hit = {}
    for q, w, z in zip(p, u, wrong):
        c = w.mean(0); key = next((k for k, b in art.items() if b[0]-1e-3 <= c[0] <= b[2]+1e-3 and b[1]-1e-3 <= c[1] <= b[3]+1e-3), '?'); h = hit.setdefault(key, [0, 0, []]); h[int(z)] += 1; z and h[2].append(np.round(q.mean(0), 2).tolist())
    wrongs = {k: h[2][0] for k, h in hit.items() if h[1] and k not in EITHER}; bad += len(wrongs); print('night', n, len(hit), 'pictures,', f'BACKWARDS: {wrongs}' if wrongs else 'all the right way round')
sys.exit(1 if bad else 0)
