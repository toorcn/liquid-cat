"""Cuts the cat out of the two pictures build/drape.mjs takes. python3 build/cutout.py <folder> <out.webp> [width]"""
import sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 0
k, g, k0, g0 = [np.asarray(Image.open(f'{D}/{f}.png').convert('RGB')).astype('f4')/255 for f in ('black', 'grey', 'black0', 'grey0')]
a = np.clip(1-((g-k).sum(2)/np.maximum((g0-k0).sum(2), .05)), 0, 1); a = np.where(a < .03, 0, np.where(a > .985, 1, a)); c = np.where(a[..., None] > .03, (k-k0*(1-a[..., None]))/np.maximum(a[..., None], .03), 0)
im = Image.fromarray((np.dstack([np.clip(c, 0, 1), a])*255+.5).astype('u1'), 'RGBA'); im = im.crop(im.getbbox())
if W: im = im.resize((W, round(im.height*W/im.width)), Image.LANCZOS)
im.save(OUT, quality=88, alpha_quality=92, method=6); print(OUT, im.size)
bg = Image.new('RGBA', im.size, (230, 223, 207, 255)); bg.alpha_composite(im); bg.convert('RGB').save(f'{D}/on.jpg', quality=90)
