# Lager filene 3D-visningen trenger (public/tred), av det tegnede kartet appen alt har:
#   grunn.webp, grunn-liten.webp  bakken uten trær og hus (bryggene ligger flatt på den)
#   traer.webp, hus.webp          enkelttrær og hus klippet ut av tegningen, på hvert sitt ark
#   scene.json                    hvor på øya hvert tre og hus står, og hvor det ligger på arket
# Høydene leses av appen selv fra public/terreng/hoyde.bin (se src/tred/terreng.ts).
# Kjør fra prosjektmappen etter at kartbitene er laget på nytt:  python3 verktoy/tred/lag_tred.py
# Trenger numpy, scipy og Pillow.
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROT = Path(__file__).resolve().parents[2]
P = ROT / 'public'
UT = P / 'tred'
# Samme utsnitt som RAMME i src/tred/terreng.ts
VEST, OST, SOR, NORD = 10.3272, 10.3765, 59.1309, 59.1731
Z = 17
SIDE = 256 * 2**Z
METER = 2 * math.pi * 6378137 * math.cos(math.radians((SOR + NORD) / 2)) / SIDE  # per piksel
BLEKK = (43, 33, 24)
TRESTORRELSE = 0.85  # litt mindre enn på kartet, så veiene synes mellom dem
VEIBREDDE = 11  # meter fra veien det ikke står trær

rng = np.random.default_rng(4)


def px(lat, lng):
    return (lng + 180) / 360 * SIDE, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * SIDE


X0, Y0 = px(NORD, VEST)
X1, Y1 = px(SOR, OST)


def les_kart(mappe, modus):
    """Setter kartbitene på zoom 17 sammen til ett bilde av utsnittet"""
    tx0, ty0, tx1, ty1 = int(X0 // 256), int(Y0 // 256), int(X1 // 256), int(Y1 // 256)
    bakgrunn = (0, 0, 0, 0) if modus == 'RGBA' else (242, 230, 201)
    ut = Image.new(modus, ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256), bakgrunn)
    for fil in (P / mappe / str(Z)).glob('*/*.webp'):
        tx, ty = int(fil.parent.name), int(fil.stem)
        if tx0 <= tx <= tx1 and ty0 <= ty <= ty1:
            ut.paste(Image.open(fil).convert(modus).resize((256, 256), Image.LANCZOS), ((tx - tx0) * 256, (ty - ty0) * 256))
    x, y = round(X0 - tx0 * 256), round(Y0 - ty0 * 256)
    return ut.crop((x, y, x + round(X1 - X0), y + round(Y1 - Y0)))


def biter(bilde):
    """Delene av tegningen som henger sammen"""
    a = np.asarray(bilde)
    merket, _ = ndi.label(a[..., 3] > 90, np.ones((3, 3)))
    for i, utsnitt in enumerate(ndi.find_objects(merket)):
        yield a, utsnitt, merket[utsnitt] == i + 1


def lag_ark(utklipp, navn, bredde=2048):
    """Legger utklippene på et ark, og gir plassen til hvert av dem: x, y, bredde, høyde i piksler"""
    x = y = rad = 0
    plass = []
    for _, _, maske in utklipp:
        h, b = maske.shape
        if x + b + 6 > bredde:
            x, y, rad = 0, y + rad + 6, 0
        plass.append([x + 2, y + 2, b, h])
        x, rad = x + b + 6, max(rad, h)
    hoyde = 2 ** math.ceil(math.log2(y + rad + 6))
    ark = np.zeros((hoyde, bredde, 4), 'uint8')
    ark[..., :3] = BLEKK
    for (a, utsnitt, maske), (x, y, b, h) in zip(utklipp, plass):
        bit = a[utsnitt].copy()
        bit[~maske] = (*BLEKK, 0)
        ark[y : y + h, x : x + b] = bit
    Image.fromarray(ark).save(UT / f'{navn}.webp', quality=88, exact=True, method=6)
    return {'bredde': bredde, 'hoyde': hoyde, 'plass': plass}


grunn, traer, hus = les_kart('eventyrkart', 'RGB'), les_kart('eventyrkart-traer', 'RGBA'), les_kart('eventyrkart-hus', 'RGBA')
B, H = grunn.size
UT.mkdir(exist_ok=True)

# ---------- Husene: bitene med lyse vegger. Resten av laget er brygger ----------
husbiter, brygger = [], np.array(hus)
for a, utsnitt, maske in biter(hus):
    h, b = maske.shape
    lyst = (maske & (a[utsnitt][..., :3].min(-1) > 205)).sum() / maske.sum()
    if h >= 16 and b >= 16 and lyst > 0.14:
        husbiter.append((a, utsnitt, maske))
        brygger[utsnitt][maske] = 0
bakke = grunn.convert('RGBA')
bakke.alpha_composite(Image.fromarray(brygger))
bakke = bakke.convert('RGB')
bakke.save(UT / 'grunn.webp', quality=84, method=6)
bakke.resize((round(B * 2 / 3), round(H * 2 / 3)), Image.LANCZOS).save(UT / 'grunn-liten.webp', quality=84, method=6)

# ---------- Trærne: de som står alene i tegningen, er forbildene ----------
alene = []
for a, utsnitt, maske in biter(traer):
    h, b = maske.shape
    if 50 < h < 76 and 30 < b < 72 and maske.mean() > 0.45 and a[utsnitt][..., 3][maske].max() > 250:
        alene.append((a, utsnitt, maske))
smal = lambda t: t[2].shape[1] / t[2].shape[0] < 0.74
nal, lov = [t for t in alene if smal(t)], [t for t in alene if not smal(t)]

# Veiene, så trærne ikke skjuler dem
nett = json.loads((ROT / 'src/data/veinett.json').read_text())
punkter = [px(lat, lng) for lat, lng in nett['nodes']]
vei = np.ones((H, B), bool)
for fra, til, *_ in nett['edges']:
    (ax, ay), (bx, by) = punkter[fra], punkter[til]
    n = max(2, int(math.hypot(bx - ax, by - ay)))
    xs, ys = (np.linspace(ax, bx, n) - X0).astype(int), (np.linspace(ay, by, n) - Y0).astype(int)
    ok = (xs >= 0) & (xs < B) & (ys >= 0) & (ys < H)
    vei[ys[ok], xs[ok]] = False
til_vei = ndi.distance_transform_edt(vei) * METER

# Trærne settes der tegningen har skog, omtrent like tett som i den
skog = ndi.uniform_filter((np.asarray(traer)[..., 3] > 120).astype('f4'), 25)
tre = []
for y0 in range(20, H - 10, 28):
    for x0 in range(10, B - 10, 32):
        x, y = x0 + rng.uniform(-11, 11), y0 + rng.uniform(-9, 9)
        tett = skog[max(0, int(y) - 14), min(B - 1, int(x))]
        if tett < 0.45 or rng.random() > tett * 1.1 or til_vei[min(H - 1, int(y)), min(B - 1, int(x))] < VEIBREDDE:
            continue
        # Mest nåletrær inne i skogen, mest løvtrær i kanten
        naletre = rng.random() < (0.7 if tett > 0.93 else 0.3)
        nr = int(rng.integers(len(nal))) if naletre else len(nal) + int(rng.integers(len(lov)))
        tre.append([x, y, nr, rng.uniform(0.85, 1.15)])


def meter(x, y):
    """Fra piksler i utsnittet til meter fra midten av det, mot øst og sør"""
    return round((x - B / 2) * METER), round((y - H / 2) * METER)


scene = {
    'meterPerPiksel': round(METER, 5),
    # Øst, sør, nummer på arket og størrelse i prosent
    'traer': {**lag_ark(nal + lov, 'traer'), 'star': [[*meter(x, y), nr, round(s * TRESTORRELSE * 100)] for x, y, nr, s in tre]},
    'hus': {
        **lag_ark(husbiter, 'hus'),
        'star': [[*meter((u[1].start + u[1].stop) / 2, u[0].stop), nr, 100] for nr, (_, u, _) in enumerate(husbiter)],
    },
}
(UT / 'scene.json').write_text(json.dumps(scene, separators=(',', ':')))
print(f'{len(tre)} trær ({len(nal)} nåletrær og {len(lov)} løvtrær som forbilder), {len(husbiter)} hus')
