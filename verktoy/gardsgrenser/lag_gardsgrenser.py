"""De gamle gårdsgrensene på kartet, lest av kartet «Gårdsgrenser» i boken
Veierlandsminner (Veierland vel, Nøtterøy 1998; 138 Alby, 139 Oslebakke,
140 Krika, 141 Tangen og 142 Vestgården).

Kysten på det gamle kartet legges over kysten i Kartverkets kart, først med én forskyvning og
dreining for hele øya og så med små, myke rettelser. Da følger grensene med på rett plass: kystene
ligger som regel 3–4 m fra hverandre. Appen tegner grensene selv (src/gardsgrenser.ts).

  src/data/gardsgrenser.json  grensene i piksler på zoom 16, og gårdsnavnene

Bruk: python3 verktoy/gardsgrenser/lag_gardsgrenser.py <bilde> <mappe>
Bildet er kartet i 832 × 1105 piksler (det ligger ikke her). Mappa har Kartverkets «topo» på
zoom 16 i t16/{x}_{y}.png, som til verktoy/eventyrkart.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
from skimage import graph, measure, morphology

ROT = Path(__file__).parents[2]
X0, Y0, NX, NY = 34648, 19329, 9, 15
METER = 156543.03 * math.cos(math.radians(59.15)) / 2 ** 16

# Punkter langs hver grense på det gamle kartet. Skriptet følger den stiplede streken mellom dem
GRENSER = [
    [(372, 186), (412, 195), (427, 300), (445, 352)],  # Vestgården – Alby
    [(445, 352), (461, 425), (420, 433), (372, 523)],  # Vestgården – Krika
    [(445, 352), (483, 337), (513, 405), (494, 603)],  # Krika – Alby
    [(262, 467), (325, 495), (372, 523)],  # Vestgården – Tangen
    [(372, 523), (404, 558), (425, 553), (472, 657)],  # Tangen – Krika
    [(636, 436), (612, 436), (620, 480), (590, 520), (606, 640), (603, 780), (519, 803)],  # Alby – Oslebakke
]
# Der gårdsnavnene står på kartet i appen: inne på gården, men klar av ikonene når man ser hele øya
GARDER = [
    {'navn': 'Vestgården', 'lat': 59.1576, 'lng': 10.344},
    {'navn': 'Alby', 'lat': 59.1665, 'lng': 10.3534},
    {'navn': 'Krika', 'lat': 59.1512, 'lng': 10.3524},
    {'navn': 'Tangen', 'lat': 59.1496, 'lng': 10.3448},
    {'navn': 'Oslebakke', 'lat': 59.1415, 'lng': 10.3592},
]
SKRIFT = [(320, 20, 545, 50), (325, 340, 430, 405), (405, 475, 475, 535), (290, 580, 385, 645), (530, 298, 590, 362), (518, 810, 645, 870)]


def storst(maske):
    biter, _ = ndi.label(maske)
    antall = np.bincount(biter.ravel())
    antall[0] = 0
    return biter == antall.argmax()


def omriss(maske, steg):
    """Kysten som punkter med jevn avstand, og retningen ut mot sjøen i hvert punkt."""
    c = max(measure.find_contours(np.pad(maske, 2).astype(float), 0.5), key=len)[:, ::-1] - 2
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    s = np.arange(0, d[-1], steg)
    p = np.c_[np.interp(s, d, c[:, 0]), np.interp(s, d, c[:, 1])]
    r = np.roll(p, -3, 0) - np.roll(p, 3, 0)
    return p, np.c_[-r[:, 1], r[:, 0]] / (np.hypot(*r.T)[:, None] + 1e-9)


# Øya i dag, med samme regler for land og sjø som eventyrkartet
kode = (ROT / 'verktoy/eventyrkart/lag_eventyrkart.py').read_text()
HER = sys.argv[2].rstrip('/') + '/'
exec(kode[kode.index("mos = Image.new"):kode.index("skog = (g - r >= 8)")])
oya = ndi.binary_fill_holes(storst(land))  # noqa: F821 (fra koden over)

# Øya på det gamle kartet: den største sammenhengende streken er kysten, med noen små hull
gra_ = np.asarray(Image.open(sys.argv[1]).convert('L')).astype(int)
kyst, _ = ndi.label(gra_ < 150, np.ones((3, 3)))
antall = np.bincount(kyst.ravel())
antall[0] = 0
kyst = kyst == antall.argmax()
tett = ndi.binary_dilation(kyst, morphology.disk(1))
gammel = ndi.binary_dilation(storst(ndi.binary_fill_holes(tett) & ~tett), morphology.disk(2))

A, _ = omriss(gammel, 2)
B, ut_b = omriss(oya, 4)
tre = cKDTree(B)


def naermest(q, maks):
    """Punktet på dagens kyst nærmest hvert punkt, der kysten vender samme vei."""
    r = np.roll(q, -3, 0) - np.roll(q, 3, 0)
    ut = np.c_[-r[:, 1], r[:, 0]] / (np.hypot(*r.T)[:, None] + 1e-9)
    d, i = tre.query(q, k=40)
    d = np.where((ut[:, None] * ut_b[i]).sum(2) > 0.5, d, 1e9)
    j = d.argmin(1)
    d, i = d[np.arange(len(q)), j], i[np.arange(len(q)), j]
    return d < maks, B[i]


skala = math.sqrt(oya.sum() / gammel.sum())
form = np.r_[np.eye(2) * skala, [np.array(ndi.center_of_mass(oya))[::-1] - skala * np.array(ndi.center_of_mass(gammel))[::-1]]]
flytt = lambda p: np.c_[p, np.ones(len(p))] @ form
for k in range(80):
    ok, mal = naermest(flytt(A), max(60, 250 - 6 * k))
    form = np.linalg.lstsq(np.c_[A[ok], np.ones(ok.sum())], mal[ok], rcond=None)[0]
Q = R = flytt(A)
for stivhet, maks in ((30, 90), (10, 70), (3, 60), (1, 50), (1, 40)):
    ok, mal = naermest(R, maks)
    v = np.flatnonzero(ok)[::6]
    myk = RBFInterpolator(Q[v] / 500, mal[v] - Q[v], smoothing=stivhet, kernel='thin_plate_spline')
    R = Q + myk(Q / 500)
avvik = tre.query(R)[0] * METER
print(f'kystene ligger {np.median(avvik):.1f} m fra hverandre (median), 90 % innen {np.percentile(avvik, 90):.0f} m')


def til_kart(p):
    q = flytt(np.asarray(p, float))
    return q + myk(q / 500)


# Følg den stiplede streken: billig der det er blekk, dyrere jo lenger unna
blekk = (gra_ < 165) & ~kyst
for x0, y0, x1, y1 in SKRIFT:
    blekk[y0:y1, x0:x1] = False
kost = 1 + np.minimum(ndi.distance_transform_edt(~blekk), 12) * 2.5
kost[blekk] = 0.3
sjo_naer = ndi.distance_transform_edt(oya, return_indices=True)
linjer = []
for punkter in GRENSER:
    sti = []
    for a, b in zip(punkter, punkter[1:]):
        sti += graph.route_through_array(kost, a[::-1], b[::-1])[0][1 if sti else 0:]
    p = np.array(sti)[:, ::-1].astype(float)
    glatt_ = ndi.gaussian_filter1d(p, 2, axis=0, mode='nearest')
    glatt_[[0, -1]] = p[[0, -1]]
    q = til_kart(measure.approximate_polygon(glatt_, 0.6))
    # Grensen går helt ut i sjøkanten
    for ende in (0, -1):
        x, y = q[ende].astype(int)
        if sjo_naer[0][y, x] < 50:
            iy, ix = sjo_naer[1][:, y, x]
            q = np.insert(q, 0 if ende == 0 else len(q), (ix, iy), axis=0)
    linjer.append([int(v) for v in np.round(q).ravel()])

ut = {'x0': X0 * 256, 'y0': Y0 * 256, 'linjer': linjer, 'garder': GARDER}
fil = ROT / 'src/data/gardsgrenser.json'
fil.write_text(json.dumps(ut, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(linjer), 'grenser,', fil.stat().st_size, 'byte')
