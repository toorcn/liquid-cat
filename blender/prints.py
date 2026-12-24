"""Pictures, signs and labels for the later nights. python3 blender/prints.py <night>   ->  web/img/n<night>/print.webp, and where each one sits in blender/atlas<night>.json"""
import sys, os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textures import oil, font, fbm, sm, ROOT, BUILD
INK, RED, CREAM, WHITE = (18, 40, 52), (186, 34, 28), (240, 234, 220), (250, 246, 236); K = 3
B, BI, CP, FU = (lambda s: font('Baskerville.ttc', s)), (lambda s: font('Baskerville.ttc', s, 2)), (lambda s: font('Copperplate.ttc', s, 1)), (lambda s: font('Futura.ttc', s, 2))

class Atlas:
    def __init__(s, n): s.n, s.im, s.at = n, Image.new('RGB', (2048, 2048), (60, 48, 34)), {}
    def put(s, k, x, y, im): s.im.paste(im, (x, y)); s.at[k] = (x, y, *im.size); assert x+im.width <= 2048 and y+im.height <= 2048, k
    def save(s):
        d = f'{ROOT}/web/img/n{s.n}'; os.makedirs(d, exist_ok=True); os.makedirs(f'{BUILD}/n{s.n}', exist_ok=True); s.im.save(f'{d}/print.webp', quality=88, method=5); s.im.save(f'{BUILD}/n{s.n}/print.png')
        R = list(s.at.items())
        for i, (a, p) in enumerate(R):
            for b, q in R[i+1:]: assert p[0]+p[2] <= q[0] or q[0]+q[2] <= p[0] or p[1]+p[3] <= q[1] or q[1]+q[3] <= p[1], (a, b)
        e = .5; json.dump({k: ((x+e)/2048, 1-(y+h-e)/2048, (x+w-e)/2048, 1-(y+e)/2048) for k, (x, y, w, h) in s.at.items()}, open(f'{ROOT}/blender/atlas{s.n}.json', 'w')); print('print', s.n, os.path.getsize(f'{d}/print.webp')//1024, 'KB')

def paper(w, h, bg): im = Image.new('RGB', (w*K, h*K), bg); return im, ImageDraw.Draw(im)
def done(im, w, h): return im.resize((w, h), Image.LANCZOS)
def fit(d, t, f, w, z):   # the biggest size of this font that fits
    while d.multiline_textbbox((0, 0), t, font=f(z))[2] > w: z -= 2
    return f(z)
def label(a, b, c, w=278, h=152):
    s, d = paper(w, h, CREAM); two = '\n' in a; d.multiline_text((48, 40), a, font=fit(d, a, lambda z: font('Baskerville.ttc', z, 4), w*K-90, 70 if two else 78), fill=(24, 24, 24), spacing=4); q = 208 if two else 150
    d.text((48, q), b, font=fit(d, b, B, w*K-90, 56), fill=(90, 84, 74)); d.text((48, q+(88 if two else 110)), c, font=fit(d, c, BI, w*K-90, 66), fill=(24, 24, 24)); return done(s, w, h)
def painting(path, w, h, r=4): return oil(ImageOps.fit(Image.open(path).convert('RGB'), (w*2, h*2), Image.LANCZOS), r)
def plate(t, w, h, bg=(30, 26, 20), fg=(222, 190, 120), f=CP, line=True):   # engraved brass
    s, d = paper(w, h, bg); line and d.rectangle((10, 10, w*K-10, h*K-10), outline=fg, width=5); d.multiline_text((w*K/2, h*K/2), t, font=fit(d, t, f, w*K*.86, int(h*K*(.52 if '\n' not in t else .34))), fill=fg, anchor='mm', align='center'); return done(s, w, h)
def notice(w, h, head, icon, lines, sign='The Management', ink=INK):   # the museum's own house style
    s, d = paper(w, h, (238, 231, 214)); W, H = w*K, h*K; d.rectangle((24, 24, W-24, H-24), outline=ink, width=9); d.rectangle((45, 45, W-45, H-45), outline=ink, width=3); icon(d, W, H, ink)
    d.multiline_text((W/2, H*.565), head, font=fit(d, head, CP, W*.86, 200), fill=RED, anchor='mm', align='center', spacing=0); y = H*.70
    for t, f, z in lines: d.text((W/2, y), t, font=fit(d, t, f, W*.84, z), fill=ink, anchor='mm'); y += z*1.22
    d.line([(W/2-170, H*.905), (W/2+170, H*.905)], fill=ink, width=5); d.text((W/2, H*.94), sign, font=B(66), fill=ink, anchor='mm'); return done(s, w, h)
def cross(d, x, y, r, c=RED, w=34):
    for q in (-1, 1): d.line([(x-r, y-q*r), (x+r, y+q*r)], fill=c, width=w)
def cathead(d, x, y, s, f, eye):   # a small face, ears and all
    d.ellipse((x-46*s, y-38*s, x+46*s, y+40*s), fill=f)
    for q in (-1, 1): d.polygon([(x+q*44*s, y-8*s), (x+q*40*s, y-66*s), (x+q*6*s, y-34*s)], fill=f); d.ellipse((x+q*19*s-7*s, y-12*s, x+q*19*s+7*s, y+6*s), fill=eye)
def screen(im, t, w=320, h=232, sig=True):   # what the guards see
    rng = np.random.default_rng(len(t)+w)
    if im is not None:
        a = np.asarray(ImageOps.fit(Image.open(im).convert('RGB'), (w, h), Image.LANCZOS)).astype('f4')/255; g = a@np.array((.35, .5, .15), 'f4'); g = np.clip((g-.02)*1.75, 0, 1)**.72; c = g[..., None]*np.array((.74, 1.0, .86))+(a-g[..., None])*.30
    else: g = rng.random((h, w)); c = g[..., None]*np.array((.55, .6, .62))*.6
    y, x = np.mgrid[0:h, 0:w]; c = c*(.86+.14*np.sin(y*math.pi))[..., None]*(1-.55*np.hypot((x/w-.5)*1.25, (y/h-.5)*1.25)**2)[..., None]+(rng.random((h, w, 1))-.5)*.05; o = Image.fromarray(np.clip(c*255, 0, 255).astype('u1')).resize((w*2, h*2), Image.BICUBIC); d = ImageDraw.Draw(o)
    if sig: d.text((22, 14), t, font=font('Courier New Bold.ttf', 34), fill=(224, 255, 236)); d.ellipse((w*2-104, 23, w*2-86, 41), fill=(255, 60, 48)); d.text((w*2-78, 14), 'REC', font=font('Courier New Bold.ttf', 30), fill=(224, 255, 236))
    else: d.rectangle((w-190, h-40, w+190, h+40), fill=(12, 16, 30)); d.text((w, h), t, font=font('Courier New Bold.ttf', 46), fill=(235, 240, 255), anchor='mm')
    return o.resize((w, h), Image.LANCZOS)
def exit_sign(w, h):
    from PIL import Image as I; im = I.open(f'{BUILD}/print.png'); return im.crop((1492, 1366, 2048, 1592)).resize((w, h), Image.LANCZOS)
def wanted(w, h):
    s, d = paper(w, h, (214, 190, 146)); W, H = w*K, h*K; g = fbm(1024, 1.1)[:H//2, :W//2] if H//2 <= 1024 else 0; t = np.asarray(s).astype('f4'); t *= (1+.045*np.asarray(Image.fromarray(g.astype('f4')).resize((W, H), Image.BICUBIC)))[..., None]; s = Image.fromarray(np.clip(t, 0, 255).astype('u1')); d = ImageDraw.Draw(s); ink = (46, 28, 16)
    d.rectangle((26, 26, W-26, H-26), outline=ink, width=8); d.text((W/2, 176), 'WANTED', font=fit(d, 'WANTED', CP, W*.84, 300), fill=ink, anchor='mm')
    a = Image.open(f'{BUILD}/cams/5.jpg').convert('L'); a = ImageOps.autocontrast(a.crop((int(a.width*.30), int(a.height*.20), int(a.width*.76), int(a.height*.72))), cutoff=1); q = (int(W*.74), int(H*.42)); a = ImageOps.fit(a, q, Image.LANCZOS); a = np.asarray(a).astype('f4')/255; yy, xx = np.mgrid[0:q[1], 0:q[0]]; p = 9; r = (np.sin((xx+yy)*math.pi/p)*np.sin((xx-yy)*math.pi/p))*.5+.5; m = sm(-.10, .10, a**.72-r*.86+.02); c = np.array(ink)*(1-m[..., None])+np.array((214, 190, 146))*m[..., None]
    s.paste(Image.fromarray(c.astype('u1')), (int(W*.13), 330)); d.rectangle((int(W*.13), 330, int(W*.13)+q[0], 330+q[1]), outline=ink, width=8); y = 330+q[1]+100
    for t, f, z in (('One cat. Orange.', B, 118), ('May be a liquid.', BI, 118), ('REWARD: ONE SARDINE', CP, 96)): d.text((W/2, y), t, font=fit(d, t, f, W*.80, z), fill=ink, anchor='mm'); y += z*1.32
    return done(s, w, h)
def wetcat(w, h):
    s, d = paper(w, h, (246, 190, 20)); W, H = w*K, h*K; k = (22, 18, 12); d.rounded_rectangle((30, 30, W-30, H-30), 50, outline=k, width=14); d.text((W/2, H*.115), 'CAUTION', font=fit(d, 'CAUTION', FU, W*.74, 190), fill=k, anchor='mm')
    a, b, c = (W/2, H*.205), (W*.10, H*.70), (W*.90, H*.70); d.polygon([a, b, c], fill=k); m = np.mean([a, b, c], 0); d.polygon([tuple(m+(np.array(p)-m)*.86) for p in (a, b, c)], fill=(246, 190, 20)); y = H*.635
    d.ellipse((W*.24, y-64, W*.76, y+44), fill=k); d.ellipse((W*.30, y-96, W*.52, y+10), fill=k); cathead(d, W*.5, y-150, 2.25, k, (246, 190, 20)); d.line([(W*.70, y-20), (W*.76, y-120), (W*.71, y-200)], fill=k, width=34, joint='curve'); d.ellipse((W*.71-17, y-217, W*.71+17, y-183), fill=k)
    d.text((W/2, H*.79), 'WET', font=fit(d, 'WET', FU, W*.7, 210), fill=k, anchor='mm'); d.text((W/2, H*.905), 'CAT', font=fit(d, 'CAT', FU, W*.7, 210), fill=k, anchor='mm'); return done(s, w, h)
def four(w, h):   # pop art: one sitter, four moods
    a = Image.open(f'{BUILD}/art4.png').convert('RGB').crop((0, 60, 525, 683)); g = np.asarray(ImageOps.autocontrast(a.convert('L').filter(ImageFilter.MedianFilter(7)), cutoff=1).resize((w, h), Image.LANCZOS)).astype('f4')/255; o = np.zeros((h, w, 3)); P = [((240, 74, 128), (40, 20, 70), (250, 214, 40), (255, 246, 200)), ((22, 160, 190), (200, 30, 50), (246, 150, 30), (255, 238, 170)), ((250, 196, 20), (20, 60, 150), (240, 90, 60), (255, 210, 200)), ((120, 200, 80), (90, 20, 110), (240, 110, 180), (235, 255, 190))]
    H, W = h//2, w//2; q = np.asarray(Image.fromarray((g*255).astype('u1')).resize((W, H), Image.LANCZOS)).astype('f4')/255
    for i, (bg, dk, md, lt) in enumerate(P):
        c = np.ones((H, W, 3))*bg; s = np.pad(q, ((3, 0), (0, 4)), 'edge')[:H, 4:]
        for t, k, src in ((.115, md, s), (.52, lt, s)): c = c*(1-sm(t-.02, t+.02, src))[..., None]+np.array(k)*sm(t-.02, t+.02, src)[..., None]
        line = sm(.10, .16, q)*sm(.36, .26, q); c = c*(1-line)[..., None]+np.array(dk)*line[..., None]; o[(i//2)*H:(i//2)*H+H, (i % 2)*W:(i % 2)*W+W] = c
    o *= 1+.05*fbm(1024, .7)[:h, :w, None]; return Image.fromarray(np.clip(o, 0, 255).astype('u1'))
def shred(w, h):   # a cat, and a fish on a string. The lower half has been through the frame
    s, d = paper(w, h, (232, 228, 218)); W, H = w*K, h*K; k = (20, 19, 20); r = (196, 22, 26); x, y = W*.40, H*.72; e = lambda a, b, p, q, f=k: d.ellipse((a-p, b-q, a+p, b+q), fill=f)
    d.polygon([(x-120, y+260), (x-150, y+20), (x-70, y-180), (x+60, y-190), (x+110, y-20), (x+100, y+260)], fill=k); e(x-20, y+140, 165, 190); e(x+10, y-120, 100, 150); cathead(d, x+30, y-330, 2.7, k, (232, 228, 218))
    d.line([(x+70, y-120), (x+230, y-260), (x+330, y-420)], fill=k, width=62, joint='curve'); e(x+334, y-430, 42, 42); d.line([(x-150, y+220), (x-330, y+250), (x-390, y+120), (x-340, y+20)], fill=k, width=44, joint='curve'); e(x-338, y+18, 23, 23)
    for q in (-1, 1): e(x+q*88-10, y+318, 74, 40)
    fx, fy = W*.70, H*.20; p = [(x+334+60*math.sin(t*3)+(fx-x-334)*t, y-440+(fy+130-y+440)*t) for t in np.linspace(.12, 1, 30)]; d.line(p, fill=k, width=8, joint='curve'); e(fx, fy, 205, 120, r); d.polygon([(fx-180, fy), (fx-330, fy-110), (fx-285, fy), (fx-330, fy+110)], fill=r); e(fx+105, fy-30, 20, 20, (240, 236, 226)); d.polygon([(fx-20, fy+110), (fx+24, fy+110), (fx+2, fy+150)], fill=r)
    a = np.asarray(s.filter(ImageFilter.GaussianBlur(5))).astype('f4'); n = fbm(1024, .55); n = np.asarray(Image.fromarray(n.astype('f4')).resize((max(W, H),)*2, Image.BICUBIC))[:H, :W]; b = np.asarray(s).astype('f4'); lum = a.mean(-1)/230; m = sm(.40, .60, lum+n*.085)[..., None]; o = b*(1-m)+np.array((230, 226, 215))*m*(1+.02*n[..., None])+0; o = np.where(lum[..., None] < .985, b*(1-m)+np.array((230, 226, 215))*m, np.array((230, 226, 215))*(1+.018*n[..., None])); return done(Image.fromarray(np.clip(o, 0, 255).astype('u1')), w, h)

def night2():
    A = Atlas(2); A.put('fog', 0, 0, painting(f'{BUILD}/art2.png', 1024, 683)); A.put('four', 1024, 0, four(512, 666)); A.put('boss', 1536, 0, painting(f'{BUILD}/art6.png', 512, 666) if os.path.exists(f'{BUILD}/art6.png') else Image.new('RGB', (512, 666), (90, 60, 40))); A.put('shred', 0, 683, shred(512, 666))
    def gone(d, W, H, ink):   # the ways he came last time, all shut
        for i, x in enumerate((W*.22, W*.5, W*.78)):
            y, r = H*.25, W*.115; d.ellipse((x-r, y-r, x+r, y+r), fill=WHITE, outline=ink, width=12)
            if i == 0: [d.line([(x-r*.62, y+q*r*.30), (x+r*.62, y+q*r*.30)], fill=ink, width=22) for q in (-1.4, -.5, .5, 1.4)]
            elif i == 1: [d.line([(x+q*r*.30, y-r*.62*math.sqrt(1-(q*.42)**2)), (x+q*r*.30, y+r*.62*math.sqrt(1-(q*.42)**2))], fill=ink, width=20) for q in (-1.5, -.5, .5, 1.5)]
            else: d.pieslice((x-r*.5, y-r*.45, x+r*.5, y+r*.55), 180, 360, fill=ink); d.rectangle((x-r*.5, y, x+r*.5, y+r*.5), fill=ink)
            cross(d, x, y, r*.86, RED, 30)
        d.text((W/2, H*.40), 'VENT      DRAIN      HOLE', font=fit(d, 'VENT      DRAIN      HOLE', CP, W*.80, 70), fill=ink, anchor='mm')
    A.put('gaps', 512, 683, notice(505, 666, 'NOW\nWATERTIGHT', gone, [('All gaps have been sealed.', B, 116), ('Nice try.', BI, 120)])); A.put('wanted', 1017, 683, wanted(420, 600)); A.put('wet', 1437, 683, wetcat(300, 600)); A.put('memo', 1737, 683, notice(311, 410, 'TONIGHT', lambda d, W, H, ink: [d.text((W/2, H*.20), 'MEMO', font=fit(d, 'MEMO', CP, W*.6, 190), fill=ink, anchor='mm'), d.line([(W*.2, H*.32), (W*.8, H*.32)], fill=ink, width=6)], [('Hands open the vault.', B, 78), ('Paws do not.', BI, 82)], 'The Director'))
    for i in range(6): A.put(f'screen{i}', 320*(i % 3), 1352+232*(i//3), screen(f'{BUILD}/cams/{i+1}.jpg' if i < 5 else None, f'CAM {i+1}  0{3 if i else 2}:{(17*i+12) % 60:02d}' if i < 5 else 'NO SIGNAL', sig=i < 5))
    L = dict(four=('Four Cats', 'Silkscreen, 1962', 'All the same cat.'), shred=('Cat with Balloon', 'Spray paint, 2018', 'It came like this.'), boss=('Study for a Lunch', 'Oil on board, 1907', 'On loan from the Director.'), fog=('Wanderer Above the Fog', 'Oil on canvas, 1818', 'He has since knocked it over.'), frame=('Portrait of a Cat', 'STOLEN. Gate stays shut', 'until it is back in its frame.'), hand=('Left Hand of a Giant', 'Marble, about 120 AD', 'The rest did not fit.'))
    for i, (k, v) in enumerate(L.items()): A.put('label_'+k, 962+278*(i % 2), 1352+152*(i//2), label(*v))
    A.put('label_vase', 1770, 1352, label('Please do not push', 'This means you.', 'You know who you are.')); A.put('exit', 1520, 1510, exit_sign(500, 203)); A.put('watertight', 0, 1820, plate('WATERTIGHT', 760, 130, (52, 58, 62), (228, 226, 214), lambda z: font('DIN Condensed Bold.ttf', z), False)); A.put('director', 762, 1820, plate('THE DIRECTOR ONLY', 500, 110)); A.put('scan', 1264, 1820, plate('PLACE HAND HERE', 500, 110, (14, 20, 24), (120, 236, 220), FU)); A.put('reception', 1766, 1820, plate('RECEPTION', 280, 80))
    s, d = paper(170, 116, (250, 248, 240)); d.text((255, 178), 'MINE', font=fit(d, 'MINE', FU, 430, 200), fill=RED, anchor='mm'); A.put('mine', 1766, 1902, done(s, 170, 116)); s, d = paper(108, 116, (250, 250, 250)); cathead(d, 162, 190, 2.0, (232, 122, 34), INK); d.ellipse((14, 26, 310, 322), outline=RED, width=26); d.line([(60, 72), (264, 276)], fill=RED, width=26); A.put('nocat', 1938, 1902, done(s, 108, 116)); A.put('back', 762, 1932, label('Back in five minutes', 'Reception, since Tuesday', 'Ring the bell. Nobody will come.', 230, 114)); A.put('hazard', 994, 1932, Image.fromarray(np.where((((np.mgrid[0:114, 0:768][1]+np.mgrid[0:114, 0:768][0]) // 48) % 2)[..., None] > 0, np.array((226, 164, 14)), np.array((22, 21, 20))).astype('u1')))
    A.put('misc', 1737, 1098, plate('MISC.', 200, 100, (240, 234, 220), (24, 24, 24), CP, False))
    A.save()

# ---------------------------------------------------------------- night 3: the time gallery
def dial(n, style):   # a clock face, without its hands
    s, d = paper(n, n, dict(roman=(238, 230, 208), cat=(246, 240, 224), office=(246, 246, 242), moon=(16, 26, 62), gold=(20, 18, 17), cuckoo=(232, 216, 178))[style]); W = n*K; c = W/2; R = W*.5; ink = dict(roman=(28, 24, 20), cat=(30, 28, 30), office=(18, 18, 20), moon=(226, 190, 110), gold=(224, 184, 104), cuckoo=(48, 24, 12))[style]
    P = lambda a, r: (c+math.sin(a)*R*r, c-math.cos(a)*R*r); ring = lambda r, w, f=ink: d.ellipse((c-R*r, c-R*r, c+R*r, c+R*r), outline=f, width=w)
    if style == 'moon':
        rs = np.random.default_rng(6)
        for _ in range(90): a, r = rs.random()*6.283, math.sqrt(rs.random())*.60; x, y = P(a, r); z = 2+rs.random()*7; d.ellipse((x-z, y-z, x+z, y+z), fill=(236, 214, 150))
        x, y, q = c, c+R*.05, R*.30; d.ellipse((x-q, y-q, x+q, y+q), fill=(236, 214, 150)); cathead(d, x, y+q*.06, q/62, (250, 238, 200), (60, 46, 30)); d.arc((x-q*.16, y+q*.16, x, y+q*.34), 0, 180, fill=(60, 46, 30), width=8); d.arc((x, y+q*.16, x+q*.16, y+q*.34), 0, 180, fill=(60, 46, 30), width=8)
    elif style in ('roman', 'gold'):
        ring(.44, 4); ring(.42, 2)
        for i in range(24): a, b = i/24*6.2832, (i+1)/24*6.2832; m = (a+b)/2; d.line([P(a, .42), P(m, .20), P(b, .42)], fill=ink, width=3)
    ring(.965, 5); ring(.915, 3)
    for i in range(60): a = i/60*6.2832; d.line([P(a, .915), P(a, .965)], fill=ink, width=9 if i % 5 == 0 else 3)
    T = {'roman': 'XII I II III IV V VI VII VIII IX X XI', 'gold': 'XII I II III IV V VI VII VIII IX X XI', 'moon': 'XII I II III IV V VI VII VIII IX X XI', 'cuckoo': 'XII I II III IV V VI VII VIII IX X XI', 'office': '12 1 2 3 4 5 6 7 8 9 10 11', 'cat': 'NAP NAP NAP NAP NAP DINNER NAP NAP NAP NAP NAP NAP'}[style].split()
    for i, t in enumerate(T):
        a = i/12*6.2832; f = {'office': font('Futura.ttc', int(R*.215), 0), 'cat': font('Futura.ttc', int(R*(.150 if t == 'NAP' else .185)), 2)}.get(style) or font('Didot.ttc', int(R*.235), 2)
        x, y = P(a, .745 if style != 'cat' or t == 'NAP' else .66)
        if style in ('office', 'cat'): d.text((x, y), t, font=f, fill=RED if t == 'DINNER' else ink, anchor='mm')
        else:
            q = Image.new('L', (int(R*.6),)*2, 0); ImageDraw.Draw(q).text((q.width/2, q.height/2), t, font=f, fill=255, anchor='mm'); q = q.resize((int(q.width*.80), int(q.height*1.12))).rotate(-math.degrees(a) if not math.pi/2+.1 < a < math.pi*1.5-.1 else 180-math.degrees(a), Image.BICUBIC, expand=True); s.paste(Image.new('RGB', q.size, ink), (int(x-q.width/2), int(y-q.height/2)), q)
    if style == 'cat': cathead(d, c, c+R*.02, R/330, (232, 122, 34), (30, 28, 30))
    if style == 'office': d.text((c, c-R*.36), 'MUSEUM TIME', font=font('Futura.ttc', int(R*.085), 0), fill=ink, anchor='mm')
    v = np.asarray(s).astype('f4'); y, x = np.mgrid[0:W, 0:W]; v = v*(1-.16*np.clip(np.hypot(x-c, y-c)/R, 0, 1)**4)[..., None]; return done(Image.fromarray(v.astype('u1')), n, n)
def hourglass(d, x, y, h, ink, w=16):
    for q in (-1, 1): d.rounded_rectangle((x-h*.36, y+q*h*.5-h*.045, x+h*.36, y+q*h*.5+h*.045), 14, fill=ink)
    p = [(math.cos(t), math.sin(t)) for t in np.linspace(0, math.pi, 24)]; b = lambda q: [(x+q*h*.29, y-h*.44)]+[(x+q*h*(.29-.265*(math.sin(t*math.pi/2)**1.6)), y-h*.44+h*.44*t) for t in np.linspace(.35, 1, 16)]+[(x+q*h*(.025+.265*(1-math.cos(t*math.pi/2))**.8), y+h*.44*t) for t in np.linspace(0, .75, 16)]+[(x+q*h*.29, y+h*.44)]
    for q in (-1, 1): d.line(b(q), fill=ink, width=w, joint='curve')
def cuke(d, x, y, l, r, a, f=(66, 128, 48)):   # a cucumber, flat on a sign
    c, s_ = math.cos(a), math.sin(a); d.line([(x-c*l/2, y-s_*l/2), (x+c*l/2, y+s_*l/2)], fill=f, width=int(r*2)); [d.ellipse((x+q*c*l/2-r, y+q*s_*l/2-r, x+q*c*l/2+r, y+q*s_*l/2+r), fill=f) for q in (-1, 1)]
    for i in range(9): t = (i/8-.5)*l*.94; k = (-1)**i*r*.42; e = r*.10; X, Y_ = x+c*t-s_*k, y+s_*t+c*k; d.ellipse((X-e, Y_-e, X+e, Y_+e), fill=(140, 190, 96))
def leap(d, W, H, ink):   # exactly what happens
    y = H*.405; cuke(d, W*.50, y, W*.30, W*.036, .05); x, h = W*.5, H*.215; d.ellipse((x-150, h-62, x+160, h+66), fill=ink); cathead(d, x+168, h-62, 1.75, ink, (238, 231, 214))
    for (a, b, c, e) in ((-120, 40, -196, 118), (-70, 52, -110, 150), (96, 52, 132, 152), (140, 36, 214, 108)): d.line([(x+a, h+b), (x+c, h+e)], fill=ink, width=40); d.ellipse((x+c-20, h+e-20, x+c+20, h+e+20), fill=ink)
    d.line([(x-140, h-10), (x-214, h-70), (x-196, h-168)], fill=ink, width=40, joint='curve'); [d.line([(x-205+math.cos(t)*22, h-120+math.sin(t)*60), (x-205+math.cos(t)*52, h-120+math.sin(t)*86)], fill=ink, width=9) for t in np.linspace(0, 6.283, 13)[:-1]]
    for q in (-1.15, -.4, .4, 1.15): d.line([(x+q*130, y-66), (x+q*138, y-140)], fill=RED, width=13)
def crown(d, W, H, ink):
    x, y, w, h = W/2, H*.27, W*.30, H*.115; au = (196, 146, 40); d.polygon([(x-w, y+h), (x-w*1.12, y-h*.7), (x-w*.52, y+h*.18), (x, y-h*1.15), (x+w*.52, y+h*.18), (x+w*1.12, y-h*.7), (x+w, y+h)], fill=au); d.rectangle((x-w, y+h*.86, x+w, y+h*1.25), fill=au)
    for a, b in ((-1.12, -.7), (0, -1.15), (1.12, -.7)): d.ellipse((x+a*w-24, y+b*h-34, x+a*w+24, y+b*h+14), fill=RED)
    for a in (-.66, 0, .66): d.ellipse((x+a*w-19, y+h*1.055-19, x+a*w+19, y+h*1.055+19), fill=RED)
def day(w, h):   # how he spends it
    s, d = paper(w, h, (240, 232, 212)); W, H = w*K, h*K; ink = (34, 40, 58); d.text((W/2, H*.085), "A CAT'S DAY", font=fit(d, "A CAT'S DAY", FU, W*.84, 200), fill=ink, anchor='mm'); x, y, r = W/2, H*.525, W*.385; a = -90; Q = [('SLEEP', 17, (62, 88, 124), CREAM), ('STARE\nAT WALL', 3, (222, 164, 58), ink), ('SCREAM', 1, (140, 176, 160), ink), ('LUNCH', 1, (232, 208, 160), ink), ('CRIME', 2, RED, CREAM)]
    for t, n, f, g in Q:
        b = a+n*15; m = math.radians((a+b)/2); o = r*.16 if t == 'CRIME' else 0; X, Y_ = x+math.cos(m)*o, y+math.sin(m)*o; d.pieslice((X-r, Y_-r, X+r, Y_+r), a, b, fill=f, outline=(240, 232, 212), width=9)
        if t in ('SCREAM', 'LUNCH'): p = (x+math.cos(m)*r*1.02, y+math.sin(m)*r*1.02); q = (x+math.cos(m)*r*1.17, y+math.sin(m)*r*1.17); d.line([p, q], fill=ink, width=7); d.text((q[0]-10, q[1]-6), t, font=FU(50), fill=ink, anchor='rm')
        elif t == 'CRIME': d.text((X+math.cos(m)*r*.70, Y_+math.sin(m)*r*.70), t, font=FU(66), fill=g, anchor='mm')
        else: d.multiline_text((X+math.cos(m)*r*(.50 if n > 9 else .58), Y_+math.sin(m)*r*(.50 if n > 9 else .58)), t, font=FU(150 if n > 9 else 56), fill=g, anchor='mm', align='center')
        a = b
    d.text((W/2, H*.93), 'Source: one cat.', font=BI(88), fill=ink, anchor='mm'); return done(s, w, h)
def lives(w, h):
    s, d = paper(w, h, (30, 32, 44)); W, H = w*K, h*K; d.text((W/2, H*.085), 'NINE LIVES', font=fit(d, 'NINE LIVES', FU, W*.84, 200), fill=(244, 236, 214), anchor='mm'); Q = ['balcony', 'balcony', 'toaster', 'balcony', 'curiosity', '', '', '', '']
    for i, t in enumerate(Q):
        x, y = W*(.20+.30*(i % 3)), H*(.265+.265*(i//3)); used = bool(t); cathead(d, x, y, 2.55, (92, 94, 104) if used else (236, 128, 38), (30, 32, 44))
        if used: cross(d, x, y-10, 118, (206, 44, 34), 26); d.text((x, y+158), t, font=BI(76), fill=(190, 188, 184), anchor='mm')
    return done(s, w, h)
def pine(w, h):   # packing-case planks, grain along the width
    n = fbm(1024, 1.25, 11, 1); m = fbm(1024, .8, 26, 1); R_ = lambda a: np.asarray(Image.fromarray(a.astype('f4')).resize((w, h), Image.BICUBIC)); n, m = R_(n[:h*1024//w]), R_(m[:h*1024//w]); y, x = np.mgrid[0:h, 0:w]; v = .5+.5*np.sin(y*.20+n*4.2); c = np.array((206, 164, 106))*(1+.10*n+.07*m)[..., None]; c = c*(1-.20*(v**6))[..., None]*np.array((1, .985, .95)); rs = np.random.default_rng(5)
    for _ in range(9): X, Y_ = rs.random()*w, rs.random()*h; q = np.hypot((x-X)*.55, y-Y_)/(3+rs.random()*3); c *= (1-.62*np.exp(-q**2*.7)-.16*np.exp(-(q-2.2)**2*2))[..., None]
    return Image.fromarray(np.clip(c, 0, 255).astype('u1'))
def night3():
    MK = lambda z: font('MarkerFelt.ttc', z, 1); A = Atlas(3); A.put('dali', 0, 0, painting(f'{BUILD}/art7.png', 1024, 683)); A.put('day', 1024, 0, day(512, 666)); A.put('lives', 1536, 0, lives(512, 666))
    A.put('cucumber', 0, 683, notice(505, 666, 'CUCUMBERS\nIN USE', leap, [('Cats hate them.', B, 116), ('We looked it up.', BI, 112)]))
    A.put('glass', 505, 683, notice(420, 560, 'THE GREAT\nHOURGLASS', lambda d, W, H, ink: hourglass(d, W/2, H*.265, H*.29, ink, 20), [('The gate opens when', B, 88), ('the sand has run out.', B, 88), ('(Sand is on order.)', BI, 88)], 'The Timekeeper'))
    A.put('throne', 925, 683, notice(420, 560, 'THE THRONE', crown, [('Solid gold, 2016.', B, 100), ('It works.', B, 100), ('Please do not use.', BI, 100)]))
    A.put('pine', 1345, 683, pine(703, 320))
    s, d = paper(440, 300, (236, 226, 200)); d.rectangle((22, 22, 1298, 878), outline=RED, width=16); d.text((660, 170), 'FRAGILE', font=fit(d, 'FRAGILE', FU, 1100, 230), fill=RED, anchor='mm'); d.line([(80, 310), (1240, 310)], fill=RED, width=10); d.text((90, 420), 'To: the Time Gallery', font=MK(96), fill=(30, 34, 60), anchor='lm'); d.text((90, 570), 'Contents: 1 vase', font=MK(104), fill=(30, 34, 60), anchor='lm'); d.text((90, 730), 'NOT A CAT', font=MK(150), fill=(30, 34, 60), anchor='lm'); A.put('crate', 1345, 1003, done(s, 440, 300))
    s, d = paper(263, 300, (206, 166, 110)); [(d.polygon([(x, 130), (x-120, 330), (x-50, 330), (x-50, 660), (x+50, 660), (x+50, 330), (x+120, 330)], fill=(44, 26, 14))) for x in (250, 540)]; d.rectangle((110, 720, 680, 770), fill=(44, 26, 14)); A.put('up', 1785, 1003, done(s, 263, 300))
    for i, k in enumerate(('roman', 'cat', 'office', 'moon', 'gold', 'cuckoo')): A.put('dial_'+k, 341*i, 1350, dial(340, k))
    L = dict(dali=('The Persistence of Cat', 'Oil on canvas, 1931', 'He would not move.'), day=('Twenty-Four Hours', 'Chart, undated', 'Checked by nobody.'), lives=('Nine Lives', 'Screenprint, 1983', 'Five used so far.'), mouse=('Clockwork Mouse', 'Gold, 1761', 'Please do not chase.'), vase=('Please do not push', 'This means you.', 'You know who you are.'))
    for i, (k, v) in enumerate(L.items()): A.put('label_'+k, 278*i, 1692, label(*v))
    A.put('exit', 1392, 1692, exit_sign(500, 203)); [A.put('city%d' % i, 214*i, 1846, plate(t, 212, 84)) for i, t in enumerate(('LONDON', 'NEW YORK', 'CAT'))]; A.put('gallery', 0, 1932, plate('THE TIME GALLERY', 640, 110)); A.put('clocks', 642, 1846, plate('PLEASE DO NOT\nWIND THE CLOCKS', 420, 150)); A.put('empty', 1064, 1846, label('Out for cleaning', 'since 1974', '', 300, 150))
    A.save()

# ---------------------------------------------------------------- night 4: the armoury
def cloth(im, seed=4):   # linen, and stitches that do not quite line up
    a = np.asarray(im).astype('f4'); H, W = a.shape[:2]; n = fbm(1024, .5, 60, seed); R_ = lambda q: np.asarray(Image.fromarray(q.astype('f4')).resize((W, H), Image.BICUBIC)); u, v = R_(n[:512]), R_(n[512:]); y, x = np.mgrid[0:H, 0:W]
    X, Y_ = np.clip(x+u*2.6+1.5*np.sin(y*1.9), 0, W-1).astype('i4'), np.clip(y+v*2.6, 0, H-1).astype('i4'); a = a[Y_, X]; d = np.abs(a-np.array((224, 208, 174), 'f4')).sum(-1) > 60; t = np.where(d, .84+.24*(.5+.5*np.sin(y*.95+x*.16+u*3)), .93+.05*np.sin(x*1.5)*np.sin(y*1.5)+.02*np.sin(x*.7)); return Image.fromarray(np.clip(a*t[..., None]*(1+.05*v[..., None]), 0, 255).astype('u1'))
def bayeux(w, h):   # what happened, in wool
    s, d = paper(w, h, (224, 208, 174)); W, H = w*K, h*K; RU, OC, TE, NA, OL, OR = (150, 52, 36), (200, 146, 62), (52, 104, 100), (40, 52, 84), (110, 110, 58), (222, 120, 40); e = lambda x, y, a, b, f: d.ellipse((x-a, y-b, x+a, y+b), fill=f); ln = lambda p, f, k: d.line(p, fill=f, width=k, joint='curve')
    for y0, y1 in ((0, 118), (H-118, H)):
        d.line([(0, y1 if y0 == 0 else y0), (W, y1 if y0 == 0 else y0)], fill=RU, width=9); n = 34
        for i in range(n):
            x = (i+.5)*W/n; c = (RU, TE, OC, OL)[i % 4]; m = (y0+y1)/2; ln([(x-W/n/2+10, y1-12), (x-W/n/2+44, y0+12)], NA, 8)
            if i % 3 == 0: cathead(d, x+18, m+10, .78, c, (224, 208, 174))
            elif i % 3 == 1: e(x+18, m, 40, 21, c); d.polygon([(x-14, m), (x-44, m-22), (x-44, m+22)], fill=c)
            else: e(x+16, m+8, 34, 20, c); e(x+46, m+2, 15, 13, c); ln([(x-16, m+10), (x-44, m-14)], c, 6)
    def man(x, y, c, arm):   # everyone in 1077 stood like this
        e(x, y-250, 34, 42, OC); d.polygon([(x-34, y-262), (x+34, y-262), (x+20, y-300), (x-26, y-296)], fill=RU); d.polygon([(x-44, y-206), (x+44, y-206), (x+72, y-60), (x-72, y-60)], fill=c); ln([(x-28, y-60), (x-40, y+34), (x-8, y+34)], NA, 24); ln([(x+28, y-60), (x+40, y+34), (x+72, y+34)], NA, 24); ln([(x+arm*30, y-186), (x+arm*92, y-150), (x+arm*150, y-196)], c, 28); e(x+arm*158, y-202, 15, 15, OC)
    Y0 = H-160; top = s; s = Image.new('RGB', (W, H), (224, 208, 174)); d = ImageDraw.Draw(s)   # each scene is sewn small, and then let out
    # he sleeps
    x = 700; d.rectangle((x-190, Y0-70, x+190, Y0-46), fill=RU); [d.rectangle((x+q*170-16, Y0-60, x+q*170+16, Y0+34), fill=RU) for q in (-1, 1)]; d.rectangle((x-206, Y0-230, x-176, Y0+34), fill=RU); e(x, Y0-128, 150, 62, OR); e(x+104, Y0-150, 64, 54, OR); cathead(d, x+112, Y0-150, 1.25, OR, OR); ln([(x+82, Y0-152), (x+100, Y0-144)], NA, 7); ln([(x+124, Y0-144), (x+142, Y0-152)], NA, 7); ln([(x-140, Y0-110), (x-60, Y0-74), (x+60, Y0-78)], OR, 34); [ln([(x+q, Y0-184), (x+q-14, Y0-128)], RU, 10) for q in (-80, -40, 0, 40)]; man(x+350, Y0, TE, -1)
    # it comes
    x = 1780; e(x, Y0-120, 118, 112, RU); d.rectangle((x-118, Y0-120, x+118, Y0-30), fill=RU); d.rectangle((x-128, Y0-132, x+128, Y0-104), fill=OC); e(x-84, Y0+2, 42, 42, NA); e(x+84, Y0+2, 42, 42, NA); [e(x+q*84, Y0+2, 16, 16, OC) for q in (-1, 1)]; ln([(x+60, Y0-214), (x+130, Y0-350), (x+270, Y0-330), (x+318, Y0-190), (x+330, Y0-60)], NA, 44); [ln([(x+130+i*22, Y0-376+abs(i-3)*5), (x+130+i*22, Y0-318+abs(i-3)*4)], OC, 7) for i in range(7)]; d.polygon([(x+296, Y0-76), (x+364, Y0-76), (x+420, Y0+24), (x+240, Y0+24)], fill=TE); [d.polygon([(x+250+i*28, Y0+24), (x+278+i*28, Y0+24), (x+264+i*28, Y0+50)], fill=(240, 236, 220)) for i in range(6)]; e(x+306, Y0-40, 13, 17, OC); e(x+352, Y0-40, 13, 17, OC); man(x-250, Y0, OL, 1)
    # he leaves
    x = 2960; e(x, Y0-140, 170, 56, OR); e(x+176, Y0-190, 62, 54, OR); cathead(d, x+186, Y0-192, 1.3, OR, NA); [ln(p, OR, 32) for p in ([(x+110, Y0-120), (x+210, Y0-70), (x+286, Y0-86)], [(x+90, Y0-110), (x+150, Y0-20), (x+230, Y0-10)], [(x-120, Y0-120), (x-200, Y0-50), (x-290, Y0-40)], [(x-100, Y0-110), (x-150, Y0-10), (x-230, Y0+16)])]; ln([(x-160, Y0-160), (x-240, Y0-240), (x-330, Y0-250)], OR, 32); [ln([(x+q, Y0-188), (x+q-12, Y0-140)], RU, 10) for q in (-100, -56, -12, 32, 76)]; [ln([(x-330-i*14, Y0-170+i*50), (x-400-i*10, Y0-170+i*50)], TE, 9) for i in range(3)]
    # he is water
    x = 3800; d.pieslice((x-170, Y0-260, x+170, Y0+30), 0, 180, fill=NA); d.rectangle((x-170, Y0-140, x+170, Y0-112), fill=NA); d.rectangle((x-196, Y0-146, x+196, Y0-118), fill=OC); e(x, Y0-140, 158, 34, OR); cathead(d, x, Y0-176, 1.55, OR, NA); [ln([(x+q*150, Y0-120), (x+q*182, Y0-60), (x+q*176, Y0-10)], OR, 24) for q in (-1, 1)]; [ln([(x+q*110, Y0-10), (x+q*140, Y0+40)], NA, 22) for q in (-1, 1)]; ln([(x+128, Y0-160), (x+206, Y0-230), (x+160, Y0-300)], OR, 26)
    k = 1.30; d = ImageDraw.Draw(top)
    for t, c, x, a, b in (('HIC FELIS DORMIT', .118, 700, -215, 520), ('HIC VACVVM VENIT', .374, 1780, -425, 430), ('HIC FELIS FVGIT', .636, 2960, -430, 300), ('HIC FELIS EST AQVA', .866, 3800, -225, 235)):
        q = s.crop((x+a, Y0-400, x+b, Y0+56)); q = q.resize((int(q.width*k), int(q.height*k)), Image.LANCZOS); m = np.abs(np.asarray(q).astype('f4')-np.array((224, 208, 174))).sum(-1) > 40; top.paste(q, (int(W*c-q.width/2), H-124-q.height), Image.fromarray((m*255).astype('u1')))
        f = font('Copperplate.ttc', 100, 1); d.text((W*c, 180), t, font=f, fill=NA, anchor='mm')
    s = top
    return done(cloth(s), w, h)
def loaf(w, h):   # the ideal proportions
    s, d = paper(w, h, (226, 206, 164)); W, H = w*K, h*K; I_ = (86, 52, 28); x, y, r = W/2, H*.515, W*.415; ln = lambda p, k=7: d.line(p, fill=I_, width=k, joint='curve'); q = r*.86; d.ellipse((x-r, y-r, x+r, y+r), outline=I_, width=7); d.rectangle((x-q, y+r-2*q, x+q, y+r), outline=I_, width=7)
    b = y+r; d.rounded_rectangle((x-q*.96, b-q*1.10, x+q*.96, b-6), 150, outline=I_, width=9); d.ellipse((x-150, b-q*1.56, x+150, b-q*.92), fill=(226, 206, 164), outline=I_, width=9)   # as a loaf he fills the square
    for k in (-1, 1): d.polygon([(x+k*146, b-q*1.30), (x+k*150, b-q*1.76), (x+k*36, b-q*1.545)], fill=(226, 206, 164)); ln([(x+k*146, b-q*1.30), (x+k*150, b-q*1.76), (x+k*36, b-q*1.552)], 9); d.ellipse((x+k*62-24, b-q*1.32, x+k*62+24, b-q*1.20), outline=I_, width=7); d.ellipse((x+k*62-7, b-q*1.31, x+k*62+7, b-q*1.21), fill=I_); [ln([(x+k*70, b-q*(1.12+i*.035)), (x+k*230, b-q*(1.10+i*.075))], 4) for i in (-1, 0, 1)]; d.arc((x+k*120-70, b-96, x+k*120+70, b+40), 180, 360, fill=I_, width=7); d.arc((x+(k-1)*22, b-q*1.13, x+(k+1)*22, b-q*1.03), 0, 180, fill=I_, width=6)
    d.polygon([(x-18, b-q*1.16), (x+18, b-q*1.16), (x, b-q*1.10)], fill=I_); [ln([(x+k, b-q*1.60), (x+k, b-q*1.46)], 6) for k in (-34, 0, 34)]
    for a in (28, 58, 122, 152, 208, 238, 302, 332):   # stretched, he fills the circle
        m = math.radians(a); o = .60 if a < 180 else .46; p = [(x+math.cos(m)*r*t, y+math.sin(m)*r*t) for t in (o, .97)]; k = (-math.sin(m)*24, math.cos(m)*24)
        for z in (-1, 1): d.line([(p[0][0]+z*k[0]*1.4, p[0][1]+z*k[1]*1.4), (p[1][0]+z*k[0], p[1][1]+z*k[1])], fill=(150, 108, 66), width=4)
        d.arc((p[1][0]-26, p[1][1]-26, p[1][0]+26, p[1][1]+26), a-90, a+90, fill=(150, 108, 66), width=5)
    [d.line([(x+z*q, b-q*.55), (x+z*(q-34), b-q*.55)], fill=I_, width=5) for z in (-1, 1)]; rs = np.random.default_rng(3)
    for y0, n in ((H*.055, 3), (H*.90, 3)):   # notes, in mirror writing, by a left hand in a hurry
        for i in range(n):
            X = W*.10
            while X < W*.88: l = 30+rs.random()*90; t = np.linspace(0, 1, 14); f = rs.random()*3+2; d.line([(X+u*l, y0+i*62+math.sin(u*l*.21*f*.4+rs.random()*.4)*13*(1 if (j*7+i) % 5 else 2.1)) for j, u in enumerate(t)], fill=I_, width=5, joint='curve'); X += l+22
    a = np.asarray(s).astype('f4'); n = fbm(1024, 1.0, 1, 9); n = np.asarray(Image.fromarray(n.astype('f4')).resize((max(W, H),)*2, Image.BICUBIC))[:H, :W]; yy, xx = np.mgrid[0:H, 0:W]; g = np.clip(np.hypot((xx/W-.5)*1.7, (yy/H-.5)*1.7), 0, 1.3)**5; return done(Image.fromarray(np.clip(a*(1+.055*n-.20*g)[..., None]*np.array((1, .985, .95)), 0, 255).astype('u1')), w, h)
def suit(d, W, H, ink):   # somebody is in there
    x, y = W/2, H*.30; bg = (238, 231, 214); st = (120, 128, 138); e = lambda a, b, p, q, f: d.ellipse((a-p, b-q, a+p, b+q), fill=f)
    for k in (-1, 1): d.rounded_rectangle((x+k*52-34, y+90, x+k*52+34, y+262), 24, fill=st); d.rounded_rectangle((x+k*66-52, y+246, x+k*66+52, y+282), 16, fill=st); d.line([(x+k*110, y-70), (x+k*178, y+30), (x+k*150, y+120)], fill=st, width=48, joint='curve'); e(x+k*112, y-76, 52, 44, st); e(x+k*178, y+30, 32, 32, ink); e(x+k*52, y+170, 34, 30, ink)
    d.polygon([(x-104, y-100), (x+104, y-100), (x+70, y+60), (x+100, y+128), (x-100, y+128), (x-70, y+60)], fill=st); d.line([(x, y-96), (x, y+58)], fill=ink, width=8); d.ellipse((x-52, y-124, x+52, y-84), fill=ink); cathead(d, x, y-146, .92, (232, 122, 34), ink); cross(d, x, y+40, W*.235, RED, 34)
def asleep(d, W, H, ink):
    x, y = W*.44, H*.32; e = lambda a, b, p, q, f: d.ellipse((a-p, b-q, a+p, b+q), fill=f); e(x, y, 170, 150, ink); d.rectangle((x-170, y, x+170, y+110), fill=ink); [e(x+k*112, y+128, 46, 46, RED) for k in (-1, 1)]; d.line([(x+110, y-110), (x+230, y-230), (x+350, y-120), (x+340, y+90)], fill=ink, width=52, joint='curve'); d.polygon([(x+300, y+70), (x+380, y+70), (x+440, y+160), (x+240, y+160)], fill=RED)
    for k in (-1, 1): d.arc((x+k*66-44, y-50, x+k*66+44, y+26), 20, 160, fill=(238, 231, 214), width=14)
    for i, z in enumerate((90, 130, 180)): d.text((x-150-i*62, y-170-i*70), 'Z', font=FU(z), fill=ink, anchor='mm')
def bang(d, W, H, ink):
    x, y = W*.30, H*.335; a = -math.radians(50); z_ = .80; c, s_ = math.cos(a)*z_, math.sin(a)*z_; P_ = lambda u, v: (x+u*c-v*s_, y+u*s_+v*c); d.polygon([P_(-150, -92), P_(150, -104), P_(150, 104), P_(-150, 92)], fill=ink); d.ellipse((*[q-74 for q in P_(-150, 0)], *[q+74 for q in P_(-150, 0)]), fill=ink); d.polygon([P_(140, -124), P_(186, -124), P_(186, 124), P_(140, 124)], fill=ink); d.polygon([(x-176, y+168), (x+152, y+168), (x+88, y+32), (x-96, y+32)], fill=(126, 82, 40)); [d.ellipse((x+k-42, y+136, x+k+42, y+220), fill=ink) for k in (-104, 88)]
    for i in range(4): p = P_(270+i*78, 22*i+7*i*i); r = 17-i*2; d.ellipse((p[0]-r, p[1]-r, p[0]+r, p[1]+r), fill=RED)
    p = (W*.76, H*.17); d.rectangle((p[0]-62, p[1]-50, p[0]+62, p[1]+60), fill=(190, 142, 84)); cathead(d, p[0], p[1]-64, .95, (232, 122, 34), ink)
def tall(w, h):
    s, d = paper(w, h, (244, 236, 214)); W, H = w*K, h*K; d.rectangle((14, 14, W-14, H-14), outline=INK, width=10)
    for i in range(1, 30): y = H-i*H/30; d.line([(18, y), (18+(120 if i % 5 == 0 else 62), y)], fill=INK, width=9 if i % 5 == 0 else 5)
    d.polygon([(W*.5, 60), (W*.86, 300), (W*.14, 300)], fill=RED); y = 420
    for t, f, z, c in (('YOU', CP, 190, INK), ('MUST BE', CP, 190, INK), ('THIS', CP, 230, RED), ('TALL', CP, 230, RED), ('to see the', BI, 110, INK), ('good stuff', BI, 110, INK)): q = fit(d, t, f, W*.68, z); d.text((W*.58, y), t, font=q, fill=c, anchor='mm'); y += q.size*1.10
    d.line([(W*.58, y+20), (W*.58, H-820)], fill=RED, width=26); b = H-330; d.ellipse((W*.30, b-40, W*.86, b+180), fill=(232, 122, 34)); cathead(d, W*.60, b-60, 2.1, (232, 122, 34), INK); [d.ellipse((W*(.60+k*.13)-40, b+130, W*(.60+k*.13)+40, b+190), fill=(232, 122, 34)) for k in (-1, 1)]; cross(d, W*.58, b+30, 190, RED, 36); d.text((W*.58, b-330), 'Not you', font=fit(d, 'Not you', BI, W*.6, 130), fill=INK, anchor='mm'); return done(s, w, h)
def shield(k, w, h):
    AU, bg = (206, 158, 58), ((120, 18, 24), (24, 40, 98), (26, 24, 26))[k]; s, d = paper(w, h, bg); W, H = w*K, h*K; e = lambda a, b, p, q, f: d.ellipse((a-p, b-q, a+p, b+q), fill=f); x, y = W/2, H*.42
    if k == 0: d.polygon([(0, 0), (W/2, 0), (W/2, H), (0, H)], fill=AU); e(x+20, y, 270, 130, (240, 232, 210)); d.polygon([(x-190, y), (x-370, y-140), (x-320, y), (x-370, y+140)], fill=(240, 232, 210)); e(x+170, y-26, 22, 22, INK); d.arc((x+40, y-110, x+160, y+110), 90, 270, fill=INK, width=12); [d.arc((x-150+i*62, y-70, x-70+i*62, y+70), 90, 270, fill=(150, 140, 120), width=8) for i in range(3)]
    elif k == 1: d.polygon([(0, H*.10), (W, H*.62), (W, H*.90), (0, H*.38)], fill=(238, 230, 208)); e(x, y+90, 150, 124, AU); [e(x+a, y+b, 58, 76, AU) for a, b in ((-172, -44), (-66, -132), (66, -132), (172, -44))]
    else: e(x, y+10, 220, 220, AU); [d.arc((x-220+i*26, y-210, x+220-i*26, y+230), 20+i*17, 200+i*17, fill=(120, 74, 20), width=13) for i in range(7)]; [d.arc((x-210, y-200+i*30, x+210, y+220-i*30), 110+i*9, 290+i*9, fill=(160, 106, 34), width=11) for i in range(5)]; d.line([(x+170, y+150), (x+280, y+260), (x+120, y+330), (x-90, y+300), (x-200, y+400)], fill=AU, width=20, joint='curve')
    a = np.asarray(s).astype('f4'); n = fbm(1024, .8, 24, k+2); n = np.asarray(Image.fromarray(n.astype('f4')).resize((max(W, H),)*2, Image.BICUBIC))[:H, :W]; m = sm(1.5, 1.9, n)[..., None]*.7; return done(Image.fromarray(np.clip(a*(1+.07*n[..., None])*(1-m)+np.array((112, 108, 100))*m, 0, 255).astype('u1')), w, h)
def staff(m, gone, w=200, h=250):
    s, d = paper(w, h, (246, 242, 230)); W, H = w*K, h*K; d.text((W/2, 58), 'EMPLOYEE OF THE MONTH', font=fit(d, 'EMPLOYEE OF THE MONTH', CP, W*.90, 70), fill=INK, anchor='mm'); q = (46, 104, W-46, H-150); d.rectangle(q, fill=(96, 118, 140)); x, y = W/2, (q[1]+q[3])/2+20; e = lambda a, b, p, r, f: d.ellipse((a-p, b-r, a+p, b+r), fill=f)
    if gone: d.text((x, y-10), '?', font=FU(300), fill=(226, 232, 238), anchor='mm')
    else: e(x, y+60, 196, 92, (30, 30, 34)); e(x, y+34, 196, 88, (222, 222, 218)); e(x, y+20, 60, 27, (28, 28, 32)); e(x, y+18, 46, 19, (90, 210, 235)); d.rounded_rectangle((x-66, y+94, x+66, y+118), 10, fill=(20, 20, 24)); [e(x+k*34, y+105, 10, 9, (120, 230, 255)) for k in (-1, 1)]; d.polygon([(x-74, y-50), (x+74, y-50), (x+92, y-10), (x-92, y-10)], fill=(28, 42, 78)); d.ellipse((x-98, y-28, x+98, y+6), fill=(18, 24, 44))
    d.text((W/2, H-96), m, font=fit(d, m, B, W*.84, 76), fill=INK, anchor='mm'); d.text((W/2, H-38), 'Vacant' if gone else 'Vacuum', font=BI(62), fill=RED if gone else (90, 84, 74), anchor='mm'); return done(s, w, h)
def night4():
    A = Atlas(4); A.put('bayeux', 0, 0, bayeux(1536, 300)); A.put('loaf', 1536, 0, loaf(512, 666)); T = 'The Management'
    A.put('climb', 0, 300, notice(505, 666, 'PLEASE DO NOT\nCLIMB INSIDE', suit, [('The armour is empty.', B, 116), ('(We checked.)', BI, 112)])); A.put('wake', 505, 300, notice(420, 560, 'DO NOT WAKE\nTHE VACUUM', asleep, [('It has not eaten', B, 92), ('since Tuesday.', BI, 92)])); A.put('mortar', 925, 300, notice(420, 560, 'THE GREAT\nMORTAR', bang, [('Bronze, 1453.', B, 92), ('Not loaded.', B, 92), ('(We think.)', BI, 92)], 'The Armourer'))
    A.put('tall', 1345, 300, tall(190, 900)); [A.put('shield%d' % k, 300*k, 966, shield(k, 300, 360)) for k in range(3)]
    for i, (m, x, y) in enumerate((('September', 905, 966), ('October', 1105, 966), ('November', 1536, 666), ('December', 1736, 666))): A.put('staff%d' % i, x, y, staff(m, i == 3))
    A.put('exit', 1536, 920, exit_sign(500, 203))
    Q = dict(suit0=('Suit of Armour', 'Milan, about 1450', 'Empty. We checked.'), suit1=('Suit of Armour', 'Nuremberg, about 1480', 'Also empty.'), suit2=('Suit of Armour', 'Augsburg, about 1520', 'Do not wave at it.'), suit3=('Suit of Armour', 'Leeds, 1994', 'Fancy dress.'), armour=('Suit of Armour', 'Made for a very big man', 'He was very brave.'), bayeux=('The Bayeux Cat', 'Wool on linen, 1077', 'Mostly true.'), loaf=('Vitruvian Loaf', 'Ink on paper, 1490', 'If he fits, he sits.'),
             tower=('Cat Tower', 'Velvet and gold, $24,000', 'Never used.'), bed=('Silk Bed', 'Handmade, $9,000', 'Never used.'), stolen0=('The Golden Sardine', 'STOLEN', 'by a cat'), stolen1=("The Director's Lunch", 'STOLEN', 'by the same cat'), stolen2=('The Clockwork Mouse', 'STOLEN', 'guess'), box=('The Box They Came In', 'Cardboard', 'Priceless.'), vase=('Please do not push', 'This means you.', 'You know who you are.'))
    for i, (k, v) in enumerate(Q.items()): A.put('label_'+k, 278*(i % 7), 1330+152*(i//7), label(*v))
    A.put('armoury', 0, 1636, plate('THE ARMOURY', 640, 110)); A.put('gifts', 640, 1636, plate('GIFTS FOR A CAT', 640, 110)); A.put('thebox', 1280, 1636, plate('THE BOX THEY CAME IN', 760, 120)); A.put('sprinkler', 0, 1760, plate('SPRINKLER\nTESTED DAILY', 300, 110, (150, 22, 18), (250, 244, 230))); A.put('hazard', 300, 1760, Image.fromarray(np.where((((np.mgrid[0:64, 0:768][1]+np.mgrid[0:64, 0:768][0]) // 32) % 2)[..., None] > 0, np.array((226, 164, 14)), np.array((22, 21, 20))).astype('u1')))
    A.save()

if __name__ == '__main__': {'2': night2, '3': night3, '4': night4}[sys.argv[1]]()
