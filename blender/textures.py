"""Surface textures, signs, and packing Blender's light into web images. Plain Python: python3 blender/textures.py surfaces | light | print"""
import sys, os, json, math, base64
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); BUILD, IMG = os.path.join(ROOT, 'build'), os.path.join(ROOT, 'web/img')
rs = np.random.default_rng(11); sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def fbm(n, beta, ax=1., ay=1., lo=1, hi=None):
    """Tileable noise by shaping white noise in frequency space. ax, ay stretch it."""
    f = np.fft.fftfreq(n)*n; X, Y = np.meshgrid(f*ax, f*ay); r = np.hypot(X, Y); a = np.where(r > 0, np.maximum(r, 1e-6)**-beta, 0)*(r >= lo); a = a if hi is None else a*np.exp(-(r/hi)**4); q = np.fft.ifft2(np.fft.fft2(rs.standard_normal((n, n)))*a).real; return (q-q.mean())/q.std()
def warp(img, dx, dy):
    n = img.shape[0]; y, x = np.mgrid[0:n, 0:n]; x = (x+dx) % n; y = (y+dy) % n; i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x-i, y-j; g = lambda a, b: img[a % n, b % n]
    return (g(j, i)*(1-u)+g(j, i+1)*u)*(1-v)+(g(j+1, i)*(1-u)+g(j+1, i+1)*u)*v
def cells(n, k):
    g = rs.random((k, k, 2)); y, x = np.mgrid[0:n, 0:n]/n*k; ix, iy = np.floor(x).astype(int), np.floor(y).astype(int); d1 = np.full((n, n), 9.); d2 = d1.copy()
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            c = g[(iy+a) % k, (ix+b) % k]; d = np.hypot(ix+b+c[..., 0]-x, iy+a+c[..., 1]-y); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1)
    return d1, d2
def save(name, a, q=90): Image.fromarray(np.clip(np.round(a*255), 0, 255).astype('u1')).save(os.path.join(IMG, name), quality=q, method=5); print(name, os.path.getsize(os.path.join(IMG, name))//1024, 'KB')
mix = lambda a, b, t: np.asarray(a)*(1-t[..., None])+np.asarray(b)*t[..., None]

def surfaces():
    n = 2048; w1, w2 = fbm(n, 1.9), fbm(n, 1.9)
    vein = lambda b, amp, w, lo=1: np.exp(-np.abs(warp(fbm(n, b, 1, 1.6, lo), w1*amp, w2*amp))/w)
    big, mid, fine = vein(2.1, 60, .045), vein(1.8, 40, .03, 3), vein(1.55, 24, .035, 6); m1, m2 = sm(-.4, 1.1, fbm(n, 1.8)), sm(-.2, 1.2, fbm(n, 1.7)); cl = fbm(n, 1.9); gr = fbm(n, .4, lo=60)
    a = mix((.915, .885, .835), (.80, .77, .725), sm(-.5, 2.2, cl)*.55); a = mix(a, (.52, .475, .42), np.clip(big*m1*.85, 0, 1)); a = mix(a, (.66, .60, .52), np.clip(mid*m2*.6, 0, 1)); a = mix(a, (.70, .665, .62), np.clip(fine*m1*.35, 0, 1)); save('marble-a.webp', a+gr[..., None]*.006, 88)
    big, mid, fine = vein(1.9, 70, .03, 2), vein(1.6, 45, .035, 4), vein(1.4, 30, .05, 9); cl = fbm(n, 1.6); m1, m2 = sm(-.6, 1.0, fbm(n, 1.7)), sm(-.6, 1.2, fbm(n, 1.6))
    b = mix((.075, .150, .130), (.150, .265, .225), sm(-.8, 2.2, cl)); b = mix(b, (.035, .085, .075), sm(.2, 1.8, fbm(n, 1.5))*.8); b = mix(b, (.50, .62, .55), np.clip(big*m1*.75, 0, 1)); b = mix(b, (.33, .47, .41), np.clip(mid*m2*.55, 0, 1)); b = mix(b, (.24, .36, .31), np.clip(fine*.30, 0, 1)); save('marble-b.webp', b+gr[..., None]*.006, 88)
    n = 1024; y, x = np.mgrid[0:n, 0:n]/n; w = fbm(n, 2.1, 1, .35); ring = np.sin((y*9+w*.42+.10*fbm(n, 1.4, 6, 1))*2*np.pi); g1, g2 = fbm(n, 1.0, 26, 1), fbm(n, .55, 40, 1, 8); pore = sm(1.35, 2.3, fbm(n, .35, 22, 1, 30))
    c = mix((.40, .245, .145), (.27, .150, .085), sm(-1, 1, ring)*.75); c = mix(c, (.47, .30, .185), sm(.3, 2.2, g1)*.5); c = mix(c, (.20, .108, .062), sm(.1, 2.0, g2)*.55); c = mix(c, (.11, .055, .03), pore*.8); c *= (1+.05*fbm(n, 1.9))[..., None]; save('wood.webp', c, 90)
    # wallpaper: an ogee lattice with cats and fish bones in it
    S = 2048; im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im)
    def cat(cx, cy, k, d):
        e = lambda x, y, a, b, f=255: d.ellipse((cx+(x-a)*k, cy+(y-b)*k, cx+(x+a)*k, cy+(y+b)*k), fill=f); e(0, 40, 46, 62); e(0, 78, 60, 34); e(0, -44, 34, 31)
        for s in (-1, 1): d.polygon([(cx+s*33*k, cy-48*k), (cx+s*30*k, cy-98*k), (cx+s*6*k, cy-70*k)], fill=255); e(s*13, -46, 6, 8, 0); e(s*21, 104, 17, 9)
        d.polygon([(cx-5*k, cy-32*k), (cx+5*k, cy-32*k), (cx, cy-26*k)], fill=0)
        for s in (-1, 1): d.line([(cx+s*(58+22*math.sin(t*3))*k, cy+(100-t*120)*k) for t in np.linspace(0, 1, 20)], fill=255, width=int(11*k), joint='curve')
    def bones(cx, cy, k, d):
        d.line([(cx, cy-70*k), (cx, cy+74*k)], fill=255, width=int(8*k)); d.polygon([(cx-26*k, cy-62*k), (cx+26*k, cy-62*k), (cx, cy-112*k)], fill=255); d.ellipse((cx+2*k, cy-84*k, cx+10*k, cy-76*k), fill=0); d.polygon([(cx, cy+64*k), (cx-32*k, cy+108*k), (cx, cy+94*k), (cx+32*k, cy+108*k)], fill=255)
        for i in range(6): w = (32-abs(i-1.6)*5)*k; y = cy+(-42+i*20)*k; d.line([(cx-w, y+10*k), (cx, y), (cx+w, y+10*k)], fill=255, width=int(6*k))
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            for i, (fx, fy) in enumerate(((.25, .25), (.75, .25), (0., .75), (.5, .75))):
                X, Y = ox+fx*S, oy+fy*S; (cat if i % 2 == (fy > .5) else bones)(X, Y, 1.62, d)
                for s in (-1, 1):
                    q = [(X+s*(S/4)*(math.cos(t*math.pi)*.5+.5)*.94, Y+t*S/2*.985) for t in np.linspace(-1, 1, 60)]; d.line(q, fill=255, width=17, joint='curve'); d.line([(X+(a-X)*.90, Y+(b-Y)*.90) for a, b in q], fill=190, width=5)
                    for t in np.linspace(-.8, .8, 9): a, b = X+s*(S/4)*(math.cos(t*math.pi)*.5+.5)*.80, Y+t*S/2*.80; d.ellipse((a-9, b-9, a+9, b+9), fill=230)
    p = np.asarray(im.resize((1024, 1024), Image.LANCZOS)).astype('f4')/255; q = np.asarray(im.filter(ImageFilter.GaussianBlur(5)).resize((1024, 1024), Image.LANCZOS)).astype('f4')/255; weave = .5+.5*np.sin(x*2*np.pi*256)*np.sin(y*2*np.pi*256)
    R = np.clip(.12+.62*p+.18*q+.035*(weave-.5)+.015*fbm(n, .3, lo=80), 0, 1); d1, d2 = cells(n, 46); f1, f2 = cells(n, 17); L = np.clip(.25+.62*sm(0, .34, d2-d1)+.10*sm(0, .3, f2-f1)+.03*fbm(n, 1.), 0, 1)
    sc = np.zeros((n, n)); I = Image.new('L', (n, n), 0); D = ImageDraw.Draw(I)
    for _ in range(420): a, b, t, l = rs.random()*n, rs.random()*n, rs.random()*6.28, rs.exponential(60); D.line([(a, b), (a+math.cos(t)*l, b+math.sin(t)*l)], fill=int(60+rs.random()*140), width=1)
    G = np.clip(.42+.13*fbm(n, 1.7)+.07*fbm(n, 1.0, lo=8)+.05*fbm(n, .4, lo=40)+.18*np.asarray(I)/255., 0, 1); save('detail.webp', np.stack([R, L, G], -1), 92)

LM, LK, PM, PK = 3., 40., 80., 30.
enc = lambda a, M, K: np.log2(1+np.clip(a, 0, M)*K)/np.log2(1+M*K)
def light():
    N = int(os.environ.get('NIGHT', '1')); SUB = '' if N == 1 else f'n{N}/'; BUILD, IMG = f'{ROOT}/build/{SUB}'.rstrip('/'), f'{ROOT}/web/img/{SUB}'.rstrip('/'); L = json.load(open(f'{ROOT}/level{N if N > 1 else ""}.json')); g = L.get('probes')
    for n in ('arch', 'props'):
        a, c = np.load(f'{BUILD}/light_{n}.npy').astype('f4'), np.load(f'{BUILD}/clean_{n}.npy').astype('f4'); cov = a[..., 3] > 0
        # thin charts keep their raw texels, broad ones take the denoised version; then fill the gaps so edges never go dark
        k = cov.astype('f4')
        for ax in (0, 1): k = sum(np.roll(k, s, ax) for s in range(-3, 4))/7
        t = sm(.55, .95, k)[..., None]; o = a[..., :3]*(1-t)+c*t; m = cov.copy()
        for _ in range(6):
            s, w = np.zeros_like(o), np.zeros(m.shape)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): q = np.roll(m, (dy, dx), (0, 1)); s += np.roll(o, (dy, dx), (0, 1))*q[..., None]; w += q
            f = ~m & (w > 0); o[f] = s[f]/w[f][:, None]; m |= f
        v = enc(o, LM, LK)+(rs.random(o.shape)-.5)/255*.8; save(f'{SUB}light-{n}.webp', v, 93)
    if not os.path.exists(f'{BUILD}/probes.npz'): return
    Z = np.load(f'{BUILD}/probes.npz')
    for n in ('west', 'east'):
        P = Z[n].astype('f4'); H, W = P.shape[:2]; out = np.zeros((1024, 1024, 3), 'f4'); out[:512] = P; y0 = 512; mips = [P]
        while mips[-1].shape[0] > 32: p = mips[-1]; mips.append((p[::2, ::2]+p[1::2, ::2]+p[::2, 1::2]+p[1::2, 1::2])/4)
        def look(p, D):
            h, w = p.shape[:2]; u = (.5-np.arctan2(D[..., 1], D[..., 0])/(2*np.pi))*w-.5; v = np.clip((.5+np.arcsin(np.clip(D[..., 2], -1, 1))/np.pi)*h-.5, 0, h-1); i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = (u-i)[..., None], (v-j)[..., None]; J = np.minimum(j+1, h-1)
            return (p[j, i % w]*(1-a)+p[j, (i+1) % w]*a)*(1-b)+(p[J, i % w]*(1-a)+p[J, (i+1) % w]*a)*b
        for lv, r in enumerate((.12, .25, .45, .70, 1.0)):
            h = 256 >> lv; w = h*2; src = mips[min(lv, len(mips)-1)]; v, u = np.meshgrid((np.arange(h)+.5)/h, (np.arange(w)+.5)/w, indexing='ij'); el, az = (v-.5)*np.pi, np.pi*(1-2*u); N = np.stack([np.cos(el)*np.cos(az), np.cos(el)*np.sin(az), np.sin(el)], -1); T = np.stack([-np.sin(az), np.cos(az), 0*az], -1); B = np.cross(N, T); s, tot = 0, 0; M = 96; al = r*r
            for q in range(M):
                a, b = (q+.5)/M, ((q*.61803398875) % 1)*2*np.pi; ct = math.sqrt((1-a)/(1+(al*al-1)*a)); st = math.sqrt(1-ct*ct); h_ = T*(st*math.cos(b))+B*(st*math.sin(b))+N*ct; l = 2*ct*h_-N; nl = max(2*ct*ct-1, 0); s = s+np.minimum(look(src, l), 24)*nl; tot += nl
            out[y0:y0+h, :w] = s/tot; y0 += h
        Image.fromarray(np.clip(np.round(enc(out, PM, PK)*255), 0, 255).astype('u1')).save(f'{IMG}/room-{n}.webp', quality=95, method=5); print('room', n, os.path.getsize(f'{IMG}/room-{n}.webp')//1024, 'KB')
    A = Z['at']; json.dump(dict(at=[[round(a, 3), round(c, 3), round(-b, 3)] for a, b, c in A.tolist()], sh=np.round(Z['sh'], 5).tolist(), light=[LM, LK], room=[PM, PK], **({'grid': [len(np.arange(g['x'][0], g['x'][1]+.01, g['x'][2])), 3, 2]} if g else {})), open(f'{ROOT}/web/data/{SUB}light.json', 'w'), separators=(',', ':'))

F = '/System/Library/Fonts/Supplemental/'
def font(n, s, i=0):
    for p in (F+n, '/System/Library/Fonts/'+n):
        if os.path.exists(p): return ImageFont.truetype(p, s, index=i)
    raise SystemExit('missing font '+n)
def prints():
    S = 2048; im = Image.new('RGB', (S, S), (60, 48, 34)); R = {2: (0, 0, 1024, 683), 3: (1024, 0, 1024, 683), 0: (0, 683, 525, 683), 4: (525, 683, 525, 683), 1: (1050, 683, 975, 683), 5: (0, 1366, 975, 682)}
    for k, (x, y, w, h) in R.items():
        p = f'{BUILD}/art{k}.png'
        if os.path.exists(p): im.paste(oil(Image.open(p).convert('RGB').resize((w*2, h*2), Image.LANCZOS), 4), (x, y))
    # the sign
    x, y, w, h = 975, 1366, 517, 682; k = 3; s = Image.new('RGB', (w*k, h*k), (238, 231, 214)); d = ImageDraw.Draw(s); ink = (18, 52, 47); red = (186, 34, 28); W, H = w*k, h*k; d.rectangle((24, 24, W-24, H-24), outline=ink, width=9); d.rectangle((45, 45, W-45, H-45), outline=ink, width=3)
    c, r = (W//2, 560), 330; d.ellipse((c[0]-r, c[1]-r, c[0]+r, c[1]+r), fill=(250, 246, 236), outline=red, width=56)
    gx, gy = c[0], c[1]+20; d.polygon([(gx-118, gy-190), (gx+118, gy-190), (gx+88, gy+180), (gx-88, gy+180)], outline=ink, width=20); d.polygon([(gx-104, gy-60), (gx+104, gy-60), (gx+84, gy+166), (gx-84, gy+166)], fill=(226, 116, 34)); d.ellipse((gx-62, gy-128, gx+62, gy-14), fill=(226, 116, 34))
    for q in (-1, 1): d.polygon([(gx+q*60, gy-76), (gx+q*56, gy-160), (gx+q*10, gy-118)], fill=(226, 116, 34)); d.ellipse((gx+q*24-11, gy-86, gx+q*24+11, gy-58), fill=ink)
    a = math.radians(-45); d.line([(c[0]+math.cos(a)*(r-30), c[1]+math.sin(a)*(r-30)), (c[0]-math.cos(a)*(r-30), c[1]-math.sin(a)*(r-30))], fill=red, width=50); T = lambda t, yy, f, fill=ink: d.text((W/2, yy), t, font=f, fill=fill, anchor='mm')
    T('NO LIQUIDS', 1085, font('Copperplate.ttc', 196, 1), red); T('beyond this point', 1262, font('Baskerville.ttc', 142)); d.line([(W/2-170, 1385), (W/2+170, 1385)], fill=ink, width=5); T('This includes the cat.', 1505, font('Baskerville.ttc', 104, 2)); T('The Management', 1720, font('Baskerville.ttc', 74)); im.paste(s.resize((w, h), Image.LANCZOS), (x, y))
    # exit, with a running cat
    x, y, w, h = 1492, 1366, 556, 226; s = Image.new('RGB', (w*k, h*k), (6, 96, 58)); d = ImageDraw.Draw(s); wt = (232, 255, 242); d.text((1105, h*k/2+6), 'EXIT', font=font('Futura.ttc', 400, 2), fill=wt, anchor='mm'); X, Y = 330, 330; e = lambda a, b, p, q: d.ellipse((X+a-p, Y+b-q, X+a+p, Y+b+q), fill=wt); e(0, 0, 165, 62); e(-120, 10, 78, 70); e(195, -70, 66, 58)
    for q in (165, 215): d.polygon([(X+q, Y-100), (X+q+20, Y-175), (X+q+45, Y-100)], fill=wt)
    for p in ([(110, 20), (230, 90), (290, 80)], [(90, 30), (150, 130), (215, 150)], [(-150, 30), (-250, 110), (-300, 95)], [(-110, 40), (-150, 140), (-215, 165)], [(-180, -10), (-270, -90), (-250, -190)]): d.line([(X+a, Y+b) for a, b in p], fill=wt, width=36, joint='curve'); a, b = p[-1]; e(a, b, 18, 18)
    im.paste(s.resize((w, h), Image.LANCZOS), (x, y))
    L = [('Portrait of a Gentleman', 'Oil on canvas, c. 1640', 'Denies everything.'), ('Still Life with Evidence', 'Dutch school, c. 1655', 'The cat was never found.'), ('Wanderer Above the Fog', 'Oil on canvas, 1818', 'He has since knocked it over.'), ('Liquid Assets', 'Oil on canvas, 1889', 'Please do not pour.'), ('Cat with a Pearl Earring', 'c. 1665', 'Ate the pearl.'), ('Arrangement in Grey\nand Ginger', '1871', 'Would not sit still.')]
    for i, (a, b, c) in enumerate(L):
        x, y, w, h = 1492+278*(i % 2), 1592+152*(i//2), 278, 152; s = Image.new('RGB', (w*k, h*k), (240, 234, 220)); d = ImageDraw.Draw(s); two = '\n' in a; z = 78
        while d.multiline_textbbox((0, 0), a, font=font('Baskerville.ttc', z, 4))[2] > w*k-90: z -= 2
        d.multiline_text((48, 40), a, font=font('Baskerville.ttc', min(z, 70 if two else 78), 4), fill=(24, 24, 24), spacing=4); q = 150 if not two else 208; d.text((48, q), b, font=font('Baskerville.ttc', 56), fill=(90, 84, 74)); d.text((48, q+(110 if not two else 88)), c, font=font('Baskerville.ttc', 66, 2), fill=(24, 24, 24)); im.paste(s.resize((w, h), Image.LANCZOS), (x, y))
    im.save(f'{IMG}/print.webp', quality=92, method=5); im.save(f'{BUILD}/print.png'); print('print', os.path.getsize(f'{IMG}/print.webp')//1024, 'KB')
def matte(w=1536, h=1024):
    """The fog behind the wanderer: ridges and mist, painted back to front."""
    rng = np.random.default_rng(11)
    def cloud(b, sx=1., sy=1., seed=0):
        r = np.random.default_rng(seed); fy, fx = np.fft.fftfreq(h)[:, None]*h*sy, np.fft.rfftfreq(w)[None]*w*sx/1.5; k = np.hypot(fx, fy); k[0, 0] = 1; a = np.fft.irfft2(np.fft.rfft2(r.normal(size=(h, w)))*k**-b, s=(h, w)); return (a-a.mean())/a.std()
    def ridge(b, seed): r = np.random.default_rng(seed); k = np.fft.rfftfreq(w)*w; k[0] = 1; a = np.fft.irfft(np.fft.rfft(r.normal(size=w))*k**-b, n=w); return ((a-a.mean())/np.abs(a).max())[None]
    y, x = np.mgrid[0:h, 0:w]/np.array((h, w))[:, None, None]; m = lambda a, b, t: a+(b-a)*np.clip(t, 0, 1)[..., None]; C = lambda *c: np.array(c)
    c = m(C(.34, .47, .62), C(.90, .82, .74), sm(0, .44, y)); c = m(c, C(.93, .90, .87), sm(-.2, 1.7, cloud(1.5, .7, 2.4, 1))*sm(.50, .12, y)*.75)
    L = [(.395, .085, 1.5, C(.56, .64, .73), 3, .55), (.445, .075, 1.35, C(.44, .53, .62), 5, .6), (.52, .110, 1.25, C(.28, .35, .41), 9, .75), (.64, .150, 1.15, C(.145, .165, .175), 14, .85), (.80, .160, 1.1, C(.085, .085, .080), 23, .9)]
    for i, (b, a, p, k, seed, op) in enumerate(L):
        r = b-a*ridge(p, seed)-(.13*np.exp(-((x-.20)/.10)**2)+.10*np.exp(-((x-.83)/.08)**2) if i == 0 else 0); t = sm(0, .0035, y-r); tex = 1+.20*cloud(1.2, .8, .5, seed+40)*min(1, .3+i*.25); c = m(c, k*np.clip(tex, .4, 1.8)[..., None], t*op)
        rs = np.convolve(np.pad(r[0] if r.shape[0] == 1 else r.min(0), 60, 'edge'), np.hanning(121)/np.hanning(121).sum(), 'valid')[None]; f = sm(.0, .055+.02*i, y-rs)*sm(-1.5, .9, cloud(1.45, 1.9, .62, seed+80)); c = m(c, C(.86, .87, .88)*(1-.03*i), f*(.98-.06*i))
    c = c*(1+.03*cloud(.8, 1, 1, 77))[..., None]; Image.fromarray(np.clip(c*255, 0, 255).astype('u1')).save(f'{BUILD}/matte.png'); print('matte')
def oil(im, r=4):
    """Kuwahara brushwork at twice the size, then canvas weave, varnish and fine cracks."""
    a = np.asarray(im).astype('f4')/255; h, w = a.shape[:2]; p = np.pad(a, ((r+1, r), (r+1, r), (0, 0)), 'edge'); L = p@np.array((.3, .59, .11), 'f4'); I = lambda x: np.cumsum(np.cumsum(x.astype('f8'), 0), 1); C, S1, S2 = I(p), I(L), I(L*L); Y, X = np.mgrid[0:h, 0:w]+r+1; best = np.full((h, w), 9.); o = a.copy(); n = (r+1)**2
    for dy in (0, 1):
        for dx in (0, 1): y0, x0 = Y-r*(1-dy)-1, X-r*(1-dx)-1; y1, x1 = y0+r+1, x0+r+1; g = lambda q: np.clip(q, 0, None); y1, x1 = np.minimum(y1, p.shape[0]-1), np.minimum(x1, p.shape[1]-1); B = lambda Q: Q[y1, x1]-Q[y0, x1]-Q[y1, x0]+Q[y0, x0]; m, v = B(S1)/n, B(S2)/n; v = v-m*m; k = v < best; best = np.where(k, v, best); o[k] = (B(C)/n)[k]
    o = np.asarray(Image.fromarray(np.clip(o*255, 0, 255).astype('u1')).resize((w//2, h//2), Image.LANCZOS)).astype('f4')/255; h, w = o.shape[:2]
    y, x = np.mgrid[0:h, 0:w]; wv = np.sin(x*2.1)*.5+np.sin(y*2.1)*.5; N = 1024; f = fbm(N, .9, 5, 1, 6)[:h, :w] if h <= N and w <= N else 0; o = o*(1+.018*wv+.035*f)[..., None]; d1, d2 = cells(N, 40); ck = (sm(.035, .0, d2-d1)*sm(-.2, 1.2, fbm(N, 1.8)))[:h, :w]; o = o*(1-.30*ck)[..., None]
    v = 1-.35*np.clip(np.hypot((x/w-.5)*1.5, (y/h-.5)*1.5)-.35, 0, 1); o = o*v[..., None]*np.array((1.04, .985, .86)); return Image.fromarray(np.clip(o*255, 0, 255).astype('u1'))
def vases():
    W, H = 2048, 512; out = Image.new('RGB', (W, H*3)); k = 2
    def cat(d, x, y, s, f, m=1, up=.8):   # a prowling cat in silhouette
        P = lambda pts: [(x+a*s*m, y+b*s) for a, b in pts]; e = lambda a, b, p, q: d.ellipse((x+a*s*m-p*s, y+b*s-q*s, x+a*s*m+p*s, y+b*s+q*s), fill=f)
        e(0, 0, 62, 26); e(-42, -2, 34, 30); e(44, -6, 28, 26); e(78, -34, 24, 21); d.polygon(P([(40, -20), (66, -48), (84, -20), (60, 6)]), fill=f)
        for a in (64, 86): d.polygon(P([(a-9, -46), (a+1, -72), (a+10, -44)]), fill=f)
        for a, b in (((-52, 10), (-70, 62)), ((-34, 10), (-22, 62)), ((40, 8), (28, 62)), ((56, 8), (78, 58))): d.line(P([a, b]), fill=f, width=int(15*s)); e(b[0]+4, b[1], 10, 6)
        t = [(-70-26*math.sin(q*2.6), -8-q*78*up) for q in np.linspace(0, 1, 16)]; d.line(P(t), fill=f, width=int(11*s), joint='curve'); e(*t[-1], 6, 6)
    def fish(d, x, y, s, f, m=1, eye=None):
        d.ellipse((x-40*s, y-17*s, x+40*s, y+17*s), fill=f); d.polygon([(x-34*s*m, y), (x-66*s*m, y-20*s), (x-56*s*m, y), (x-66*s*m, y+20*s)], fill=f); d.polygon([(x-8*s, y-14*s), (x+10*s, y-28*s), (x+18*s, y-12*s)], fill=f)
        if eye: d.ellipse((x+22*s*m-4*s, y-7*s, x+22*s*m+4*s, y+1*s), fill=eye)
    def new(c): im = Image.new('RGB', (W*k, H*k), c); return im, ImageDraw.Draw(im)
    # blue and white: cats after fish, over waves
    im, d = new((232, 236, 238)); B, B2 = (22, 48, 138), (92, 124, 190); L = lambda y, w, c=B: d.rectangle((0, y*k, W*k, (y+w)*k), fill=c)
    for y, w in ((16, 5), (26, 2), (112, 3), (120, 6), (372, 6), (384, 2), (470, 4), (480, 8)): L(y, w)
    for i in range(16): x = (i+.5)*W/16*k; d.polygon([(x-54*k, 372*k), (x, 296*k), (x+54*k, 372*k)], fill=B2) if 0 else [d.arc((x-r*k, (372-r)*k, x+r*k, (372+r)*k), 180, 360, fill=B if r % 24 else B2, width=5*k) for r in (12, 24, 36, 48, 60)]
    for i in range(32): x = (i+.5)*W/32*k; d.polygon([(x-26*k, 470*k), (x, 392*k), (x+26*k, 470*k)], outline=B, width=4*k); d.polygon([(x-10*k, 466*k), (x, 424*k), (x+10*k, 466*k)], fill=B2)
    for i in range(4): x = (i+.5)*W/4*k; cat(d, x-100*k, 228*k, 1.12*k, B); fish(d, x+118*k, 208*k, .95*k, B, 1, (232, 236, 238))
    for i in range(24): x = (i+.5)*W/24*k; fish(d, x, 70*k, .42*k, B if i % 2 else B2)
    out.paste(im.filter(ImageFilter.GaussianBlur(2.2)).resize((W, H), Image.LANCZOS), (0, 0))
    # black-figure pottery
    T, K = (196, 98, 48), (24, 18, 15); im, d = new(T); L(0, 20, K); L(112, 4, K); L(398, 5, K); L(410, 110, K); L(22, 4, K)
    n = 32
    for i in range(n): x, u = i*W/n*k, W/n*k/8; y = 124*k; d.line([(x, y+6*u), (x, y), (x+6*u, y), (x+6*u, y+4.4*u), (x+3*u, y+4.4*u), (x+3*u, y+2.4*u)], fill=K, width=int(1.05*u)); d.line([(x, y+6*u), (x+8*u, y+6*u)], fill=K, width=int(1.05*u))
    for i in range(20): x = (i+.5)*W/20*k; d.polygon([(x-30*k, 104*k), (x, 36*k), (x+30*k, 104*k)], fill=K); d.polygon([(x-12*k, 100*k), (x, 62*k), (x+12*k, 100*k)], fill=T)
    for i in range(5): x = (i+.5)*W/5*k; cat(d, x, 298*k, 1.30*k, K, 1 if i % 2 else -1); d.ellipse((x+(84 if i % 2 else -84)*1.30*k-5*k, 250*k, x+(84 if i % 2 else -84)*1.30*k+5*k, 260*k), fill=T)
    out.paste(im.filter(ImageFilter.GaussianBlur(1.6)).resize((W, H), Image.LANCZOS), (0, H))
    # celadon with a gold crackle
    d1, d2 = cells(1024, 22); g = np.tile(sm(.055, .015, d2-d1), (1, 2))[:512*1, :2048]; f1, f2 = cells(1024, 60); h = np.tile(sm(.09, .02, f2-f1), (1, 2))[:512, :2048]; y = np.linspace(0, 1, H)[:, None]; b = np.array((.50, .70, .62))*(1-.18*y)[..., None]*np.ones((H, W, 1)); b = b*(1-.10*h[..., None]); b = b*(1-g[..., None])+np.array((.80, .56, .20))*g[..., None]
    out.paste(Image.fromarray(np.clip(b*255, 0, 255).astype('u1')), (0, 2*H)); out.save(f'{IMG}/vase.webp', quality=90, method=5); print('vase', os.path.getsize(f'{IMG}/vase.webp')//1024, 'KB')
if __name__ == '__main__': {'surfaces': surfaces, 'light': light, 'print': prints, 'vases': vases, 'matte': matte}[sys.argv[1]]()
