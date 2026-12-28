"""Lager artsbildene i appen av fotoene i bilder.json.

Bruk: python3 verktoy/arter/lag_bilder.py <mappe for nedlastede foto>

Fotoene er delt i Artsobservasjoner (Artsdatabanken) og iNaturalist, og funnet via GBIF. Lisensen
gjelder ett og ett bilde, så sjekk den før du legger til et nytt: bare CC BY og CC0 kan brukes.
Fotograf, lisens og kilde skrives i src/data/artsbilder.json.

bilder.json, alt som andeler av fotoet (0–1):
  utsnitt  venstre, topp og bredde for bildet på kortet, i formatet 3:2
  sirkel   midten (x, y) og bredden for det runde bildet i lista
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

ROT = Path(__file__).parents[2]
KORT, LITEN = (720, 480), 144  # Det runde bildet er 48 px, på skjermer med tre ganger så tette punkter


def hent(url: str, fil: Path) -> Image.Image:
    if not fil.exists():
        svar = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'veierland-tur/1.0'}), timeout=60)
        fil.write_bytes(svar.read())
    return ImageOps.exif_transpose(Image.open(fil)).convert('RGB')


def rute(foto: Image.Image, x: float, y: float, b: float, h: float) -> tuple[float, float, float, float]:
    """Ruten i punkter, flyttet innenfor fotoet hvis den stikker utenfor"""
    if b > foto.width + 1 or h > foto.height + 1:
        raise ValueError(f'utsnittet er større enn fotoet ({b:.0f} × {h:.0f})')
    x, y = max(0, min(x, foto.width - b)), max(0, min(y, foto.height - h))
    return x, y, min(foto.width, x + b), min(foto.height, y + h)


if __name__ == '__main__':
    mappe, ut = Path(sys.argv[1]), ROT / 'public' / 'arter'
    mappe.mkdir(parents=True, exist_ok=True)
    (ut / 'smaa').mkdir(parents=True, exist_ok=True)
    for latin, b in json.loads((Path(__file__).parent / 'bilder.json').read_text()).items():
        navn = re.sub('[ ×]+', '-', latin.lower())  # Samme regel som bildefil i src/natur.ts
        foto = hent(b['url'], mappe / f'{navn}.jpg')
        (x, y, bredde), (mx, my, side) = b['utsnitt'], b['sirkel']
        try:
            px = bredde * foto.width
            foto.crop(tuple(map(round, rute(foto, x * foto.width, y * foto.height, px, px * 2 / 3)))).resize(KORT, Image.LANCZOS).save(ut / f'{navn}.webp', quality=78, method=6)
            s = side * foto.width
            foto.crop(tuple(map(round, rute(foto, mx * foto.width - s / 2, my * foto.height - s / 2, s, s)))).resize((LITEN, LITEN), Image.LANCZOS).save(ut / 'smaa' / f'{navn}.webp', quality=78, method=6)
        except ValueError as feil:
            sys.exit(f'{latin}: {feil}')
