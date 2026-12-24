# The four prize photos on the title page. Give it four pictures of the prizes, in order
import sys
from PIL import Image, ImageEnhance
CROP = [(80, 90, 640, 510), (60, 75, 660, 525), (120, 40, 600, 400), (80, 60, 660, 495)]   # out of 720 x 540
LIGHT = [1.12, 1.45, 1.15, 1.08]
for i, f in enumerate(sys.argv[1:5]):
    im = Image.open(f).convert('RGB'); k = im.width / 720
    im = im.crop(tuple(round(v * k) for v in CROP[i])).resize((336, 252), Image.LANCZOS)
    ImageEnhance.Brightness(im).enhance(LIGHT[i]).save(f'web/img/night-{i + 1}.webp', quality=84, method=6)
