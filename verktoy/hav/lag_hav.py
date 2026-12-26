"""Havet utenfor eventyrkartet: bølgestreker og nabokyster som blekner ut i papiret.

Eventyrkartet (verktoy/eventyrkart) er bare så vidt bredere enn øya, så strekene ville sluttet
brått ved kanten. Her fortsetter de utover, glissere og svakere, til de er borte. Resultatet er
to små filer som appen tegner under kartbitene (src/hav.ts), skarpt på alle zoomnivåer:

  public/hav/streker.json  streker og kystlinjer i piksler på zoom 16
  public/hav/tone.webp     sjøens papirtone, sterkest inne ved øya

Bruk: python3 verktoy/hav/lag_hav.py <mappe>
Mappa har Kartverkets «topo» på zoom 16 som {x}_{y}.png, x 34643–34661 og y 19325–19347
(https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/16/{y}/{x}.png).
"""
import json
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage import measure, morphology

random.seed(7)
ROT = Path(__file__).parents[2]
X0, Y0, NX, NY = 34643, 19325, 19, 23
GX0, GY0, GNX, GNY = 34648, 19329, 9, 15  # eventyrkartets egne kartbiter
W, H = NX * 256, NY * 256
# Havet er helt dekket ut til FRA piksler fra øya (1,2 m per piksel) og borte ved TIL
FRA, TIL = 420, 1560


def px(lat, lon):
    n = 2 ** 16 * 256
    x = (lon + 180) / 360 * n - X0 * 256
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n - Y0 * 256
    return int(x), int(y)


def les_land(mappe):
    """Land og sjø etter fargen på Kartverkets kart, med samme regler som i eventyrkartet."""
    mos = Image.new('RGB', (W, H))
    for i in range(NX):
        for j in range(NY):
            mos.paste(Image.open(mappe / f'{X0 + i}_{Y0 + j}.png').convert('RGB'), (i * 256, j * 256))
    r, g, b = np.moveaxis(np.asarray(mos).astype(np.int16), 2, 0)
    lys_bla = (b >= 238) & (b - r >= 6) & (r >= 175)
    grunne = (np.abs(r - 214) < 9) & (np.abs(g - 231) < 9) & (np.abs(b - 231) < 9)
    hvit = (r >= 250) & (g >= 250) & (b >= 250)
    gra = ((np.abs(r - g) < 14) & (np.abs(g - b) < 14) & (r < 205)) | ((np.abs(g - b) < 14) & (b - r > 8) & (b - r < 40) & (r < 205)) | hvit
    usikker = gra | ((b - r > 40) & (r < 170)) | ((r + g + b) < 300)
    sikker_sjo = (lys_bla | grunne) & ~usikker
    sikker_land = ~sikker_sjo & ~usikker
    klasse = np.zeros((H, W), np.uint8)
    klasse[sikker_land] = 1
    klasse[sikker_sjo] = 2
    iy, ix = ndi.distance_transform_edt(klasse == 0, return_distances=False, return_indices=True)
    land = morphology.remove_small_holes(klasse[iy, ix] == 1, max_size=120)
    merk, n = ndi.label(land)
    storrelse = np.bincount(merk.ravel(), minlength=n + 1)
    naturlig = sikker_land & (((r - b) >= 12) | ((g - b) >= 12))
    ekte = np.bincount(merk.ravel(), weights=naturlig.ravel(), minlength=n + 1)
    behold = (ekte >= 40) & (ekte >= 0.3 * storrelse)
    behold[0] = False
    return behold[merk]


def les_eventyrkart():
    """Eventyrkartet på zoom 16, og hvor tett det dekker. Der det er tett, trengs ingen nye streker."""
    kart = np.zeros((H, W, 4), np.uint8)
    for i in range(GNX):
        for j in range(GNY):
            y, x = (GY0 - Y0 + j) * 256, (GX0 - X0 + i) * 256
            bit = Image.open(ROT / f'public/eventyrkart/16/{GX0 + i}/{GY0 + j}.webp').convert('RGBA')
            kart[y:y + 256, x:x + 256] = np.asarray(bit)
    return kart


land = les_land(Path(sys.argv[1]))
kart = les_eventyrkart()
dekker = kart[..., 3] / 255
sjo = ~land
avst = ndi.distance_transform_edt(sjo)
merk, _ = ndi.label(land)
x, y = px(59.155, 10.352)
fra_oya = ndi.distance_transform_edt(merk != merk[y, x])
# Myk overgang uten synlig start eller slutt
t = np.clip((fra_oya - FRA) / (TIL - FRA), 0, 1)
ute = 1 - t * t * (3 - 2 * t)
print('land', round(land.mean(), 3), 'havet når kanten av området:', round(max(ute[0].max(), ute[-1].max(), ute[:, 0].max(), ute[:, -1].max()), 3))


def streker(rad, lengde, luke):
    """Spredte bølgestreker på åpent hav: x, y, lengde og styrke (0–99)."""
    ut = []
    for y in range(4, H, rad):
        x = random.uniform(0, 40)
        while x < W - 1:
            styrke = ute[y, int(x)] * (1 - dekker[y, int(x)])
            if avst[y, int(x)] > 14 and styrke > 0.03 and random.random() < 0.55 * math.exp(-fra_oya[y, int(x)] / 1100):
                l = random.uniform(*lengde)
                if avst[y, min(W - 1, int(x + l))] > 12:
                    ut += [round(x), y, round(l), round(99 * styrke * (0.45 + 0.4 * math.exp(-fra_oya[y, int(x)] / 900)))]
                x += l + random.uniform(*luke)
            else:
                x += random.uniform(18, 46)
    return ut


def kyster():
    """Kystlinjene, med styrken først. Svake, for øya skal ligge alene på arket. En linje deles bare
    der styrken går over til et nytt trinn, så det blir få skjøter."""
    ut = []
    for c in measure.find_contours(ndi.gaussian_filter(land.astype(np.float32), 2.5), 0.5):
        if len(c) < 20:
            continue
        c = measure.approximate_polygon(c, 0.9)
        trinn = []
        for y, x in c.astype(int):
            styrke = 40 * ute[y, x] ** 1.5 if dekker[y, x] < 0.6 else 0
            trinn.append(4 * round(styrke / 4))
        fra = 0
        for i in range(1, len(c)):
            if trinn[i] != trinn[fra] or i == len(c) - 1:
                if trinn[fra]:
                    ut.append([trinn[fra]] + [round(v) for p in c[fra:i + 1] for v in (p[1], p[0])])
                fra = i
    return ut


# Sjøens tone i eventyrkartet mot papiret bak. Den legges som en svak, mørkere hinne,
# så papirstrukturen fortsatt synes gjennom
apent = (avst > 60) & (dekker > 0.98)
sjotone = np.percentile(kart[..., :3][apent], 60, axis=0)
papir = np.median(np.asarray(Image.open(ROT / 'public/papir.webp').convert('RGB')).reshape(-1, 3), axis=0)
HINNE = 0.3
farge = np.clip(papir + (sjotone - papir) / HINNE, 0, 255)
print('sjøtone', sjotone, 'papir', papir, 'hinne', farge.round())
alfa = Image.fromarray((ute * ndi.gaussian_filter(sjo.astype(np.float32), 3) * 255 * HINNE).astype(np.uint8)).resize((W // 8, H // 8), Image.BOX)
tone = Image.new('RGBA', alfa.size, tuple(int(v) for v in farge))
tone.putalpha(alfa)

ut = ROT / 'public/hav'
ut.mkdir(exist_ok=True)
tone.save(ut / 'tone.webp', quality=80, method=6)
data = {
    'x0': X0 * 256, 'y0': Y0 * 256, 'b': W, 'h': H,
    'fine': streker(17, (14, 32), (20, 70)), 'grove': streker(40, (40, 90), (60, 170)),
    'kyst': kyster(),
}
(ut / 'streker.json').write_text(json.dumps(data, separators=(',', ':')))
print({k: len(v) for k, v in data.items() if isinstance(v, list)}, (ut / 'streker.json').stat().st_size // 1024, 'KB', (ut / 'tone.webp').stat().st_size // 1024, 'KB')
