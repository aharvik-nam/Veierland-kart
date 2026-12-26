"""Høydekurvene på kartet: linjer for hver 5. meter, med tall på de hele tierne.

Leses av høydemodellen appen alt har (public/terreng/hoyde.bin, bakken fra Kartverket i
15 m ruter). Appen tegner kurvene selv (src/hoydekurver.ts), skarpt på alle zoomnivåer.

  public/hoydekurver.json  kurver og tall i piksler på zoom 16

Bruk: python3 verktoy/hoydekurver/lag_hoydekurver.py
"""
import json
import math
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from skimage import measure

ROT = Path(__file__).parents[2]
# Samme ramme som TERRENG_RAMME i src/forhold/terreng.ts
VEST, SOR, OST, NORD, KOL, RADER = 10.31, 59.12, 10.40, 59.21, 342, 668
# Bare Veierland og holmene rundt, ikke nabolandet (VEIERLAND i src/Kart.tsx)
OYA = (59.133, 10.335, 59.17, 10.368)
STEG, TETTERE = 5, 4  # meter mellom kurvene, og hvor mye rutenettet fines opp før kurvene leses

bakke = np.fromfile(ROT / 'public/terreng/hoyde.bin', '<u2')[KOL * RADER:].reshape(RADER, KOL) / 10


def rute(lat, lng):
    return (NORD - lat) / (NORD - SOR) * RADER - 0.5, (lng - VEST) / (OST - VEST) * KOL - 0.5


def piksel(rad, kol):
    """Fra rute i høydemodellen til piksel på zoom 16."""
    n = 2 ** 16 * 256
    lat = NORD - (rad + 0.5) / RADER * (NORD - SOR)
    lng = VEST + (kol + 0.5) / KOL * (OST - VEST)
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return (lng + 180) / 360 * n, y


# Øya er landet som henger sammen midt i rammen, og holmene som ligger helt innenfor den
land, _ = ndi.label(bakke > 0.3)
r1, k0 = rute(OYA[0], OYA[1])
r0, k1 = rute(OYA[2], OYA[3])
midt = land[tuple(int(v) for v in rute(59.155, 10.352))]
med = np.zeros(land.max() + 1, bool)
for i, bit in enumerate(ndi.find_objects(land), start=1):
    med[i] = i == midt or (bit[0].start >= r0 and bit[0].stop <= r1 and bit[1].start >= k0 and bit[1].stop <= k1)
hoyde = np.where(med[land], bakke, 0)
toppen = np.unravel_index(hoyde.argmax(), hoyde.shape)
print('høyeste rute', hoyde.max(), 'm ved', round(NORD - (toppen[0] + .5) / RADER * (NORD - SOR), 4), round(VEST + (toppen[1] + .5) / KOL * (OST - VEST), 4))

# Litt glattet, så kurvene blir rolige som i et tegnet kart
fin = ndi.zoom(ndi.gaussian_filter(hoyde, 0.9), TETTERE, order=3, grid_mode=True, mode='nearest')
x0, y0 = (int(v) for v in piksel(0, 0))
kurver, steder = [], []
for niva in range(STEG, int(hoyde.max()) + 1, STEG):
    for c in measure.find_contours(fin, niva):
        p = np.array([piksel((r + 0.5) / TETTERE - 0.5, (k + 0.5) / TETTERE - 0.5) for r, k in c]) - (x0, y0)
        lengde = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        if lengde[-1] < 70:  # prikker sier ingenting
            continue
        kurver.append([niva] + [round(v) for q in measure.approximate_polygon(p, 0.7) for v in q])
        if niva % 10 or lengde[-1] < 160:
            continue
        for s in np.arange(30, lengde[-1] - 30, 12):
            a, m, b = (np.array([np.interp(t, lengde, p[:, 0]), np.interp(t, lengde, p[:, 1])]) for t in (s - 18, s, s + 18))
            v = b - a
            steder.append((float(np.hypot(*v)), niva, m, math.degrees(math.atan2(v[1], v[0]))))

# Tallene står der kurvene er rettest, og så langt fra hverandre at kartet er rolig. Noen få vises
# fra zoom 15; helt innzoomet ser man et lite stykke av øya, og da kommer det flere
steder.sort(key=lambda t: -t[0])
tall = []
for fra_zoom, avstand in ((15, 420), (17, 130)):
    for _, niva, m, vinkel in steder:
        if all(math.hypot(m[0] - t[1], m[1] - t[2]) > avstand * (1 if t[0] == niva else 0.35) for t in tall):
            tall.append([niva, round(m[0]), round(m[1]), round((vinkel + 90) % 180 - 90), fra_zoom])

(ROT / 'public/hoydekurver.json').write_text(json.dumps({'x0': x0, 'y0': y0, 'kurver': kurver, 'tall': tall}, separators=(',', ':')))
print(len(kurver), 'kurver', [sum(t[4] == z for t in tall) for z in (15, 17)], 'tall', (ROT / 'public/hoydekurver.json').stat().st_size // 1024, 'KB')
