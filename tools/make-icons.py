"""Makes the site's icons from the app icon.

    python3 tools/make-icons.py <codes repo>
"""
import sys
from pathlib import Path
from PIL import Image

public = Path(__file__).resolve().parents[1] / 'public'
icon = Image.open(Path(sys.argv[1]) / 'store-assets/icons/icon-1024.png').convert('RGB')
for size, name in ((180, 'apple-touch-icon'), (48, 'favicon-48'), (32, 'favicon-32')):
    icon.resize((size, size), Image.LANCZOS).save(public / f'assets/{name}.png')
icon.resize((48, 48), Image.LANCZOS).save(public / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
