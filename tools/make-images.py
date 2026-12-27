"""Turns the PNGs of tools/capture-app.mjs into the pictures in public/assets/img, and the app icon into the site's icons.

    python3 tools/make-images.py <captured folder> <codes repo>
"""
import sys
from pathlib import Path
from PIL import Image

shots, codes = Path(sys.argv[1]), Path(sys.argv[2])
public = Path(__file__).resolve().parents[1] / 'public'
img = public / 'assets/img'

def webp(name, box=None, quality=82):
    im = Image.open(shots / f'{name}.png').convert('RGB')
    if box:
        im = im.crop(box)
    im.save(img / f'{name}.webp', 'WEBP', quality=quality, method=6)
    print(name, im.size)

webp('app-campaign', (0, 24, 780, 1600))        # without the empty strips above and below
webp('app-customers', (0, 160, 780, 1200))
webp('app-redeem', (0, 40, 780, 720))
for name in ('coffee', 'jazz', 'gift', 'workshop', 'salon', 'kids'):
    webp(f'voucher-{name}', quality=88)

icon = Image.open(codes / 'store-assets/icons/icon-1024.png').convert('RGB')
for size, name in ((180, 'apple-touch-icon'), (48, 'favicon-48'), (32, 'favicon-32')):
    icon.resize((size, size), Image.LANCZOS).save(public / f'assets/{name}.png')
icon.resize((48, 48), Image.LANCZOS).save(public / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
