# Eventyrkartet over Veierland: et håndtegnet kart laget fra Kartverkets topografiske
# kart (kyst, skog, åker, myr), en høydemodell (skygge og bakkestreker) og appens veinett.
#
# Inndata i mappa KARTDATA (standard: mappa ved siden av dette skriptet):
#   t16/{x}_{y}.png  Kartverkets fargekart «topo», webmercator zoom 16, x 34648–34656, y 19329–19343
#                    (https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/16/{y}/{x}.png)
#   dom_grid.json    høydegrid over øya (ligger her)
#   font1–3.ttf      EB Garamond Medium Italic, Medium og SemiBold (SIL Open Font License, ligger her)
#
# Bruk:
#   python3 lag_eventyrkart.py                  hele kartet som bilde, med navn, ramme og kompass
#   FLISER=1 FLISER_UT=../../public/eventyrkart python3 lag_eventyrkart.py
#                                               kartbiter til appen (zoom 12–17, uten navn og symboler,
#                                               med gjennomsiktig kant; DEMP=1 bleker alt unntatt
#                                               kystlinja på zoom 12–15)
#   (FIN trenger også t17/{x}_{y}.png: Kartverkets «topo» på zoom 17, x 69296–69313, y 38658–38687)
#   ENKEL=1 FLISER_ZOOM=12-14 ...               enkel utgave til de utzoomede nivåene
#   FIN=1 FLISER_ZOOM=15-18 ...                 fin utgave til de innzoomede nivåene (4x oppløsning,
#                                               tekstur i trærne, alle hus, steiner og gresstuster)
#   LAG=1 ...                                   trær og hus (med brygger) som egne gjennomsiktige kartbiter
#                                               i FLISER_UT-traer og FLISER_UT-hus, så de kan slås av i appen
#                                               og grønn skogbunn i FLISER_UT-skog (LAGNAVN=skog,hus,... velger lag)
#   OMRISS=1 ...                                bare omrisset: papir, hav, kyst, bekker, brygger, veier og stier,
#                                               uten åser, skog, åker, myr og hus (under sol og vind i appen)
import base64, json, math, os, random, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from skimage import measure, morphology

random.seed(11)
np.random.seed(11)
HER = os.environ.get('KARTDATA', os.path.dirname(os.path.abspath(__file__))) + '/'
X0, Y0, NX, NY, Z = 34648, 19329, 9, 15, 16
N = 2 ** Z * 256
MPP = 156543.03 * math.cos(math.radians(59.15)) / 2 ** Z

BLEKK = (42, 31, 22)
SEPIA = (102, 73, 44)
SINOBER = (168, 50, 28)
INDIGO = (47, 74, 125)
GRONN = (77, 106, 35)
PAPIR = (248, 238, 212)

def px(lat, lon):
    x = (lon + 180) / 360 * N - X0 * 256
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * N - Y0 * 256
    return x, y

# ---------- Kartbitene og flatene ----------
mos = Image.new('RGB', (NX * 256, NY * 256))
for i in range(NX):
    for j in range(NY):
        mos.paste(Image.open(f'{HER}t16/{X0+i}_{Y0+j}.png').convert('RGB'), (i * 256, j * 256))
a = np.asarray(mos).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
H, W = r.shape

bla = (b - r > 18) & (b >= 220)
# Land og sjø etter farge. Grå streker (brygger, molo), strandlinja og tekst
# er usikre og får klassen til nærmeste sikre piksel, så brygger blir sjø.
lys_bla = (b >= 238) & (b - r >= 6) & (r >= 175)
grunne = (np.abs(r - 214) < 9) & (np.abs(g - 231) < 9) & (np.abs(b - 231) < 9)
hvit = (r >= 250) & (g >= 250) & (b >= 250)  # lys kant rundt tekst
gra = ((np.abs(r - g) < 14) & (np.abs(g - b) < 14) & (r < 205)) | ((np.abs(g - b) < 14) & (b - r > 8) & (b - r < 40) & (r < 205)) | hvit
strandlinje = (b - r > 40) & (r < 170)
mork_tekst = (r + g + b) < 300
usikker = gra | strandlinje | mork_tekst
sikker_sjo = (lys_bla | grunne) & ~usikker
sikker_land = ~sikker_sjo & ~usikker
klasse0 = np.full((H, W), 0, np.uint8)
klasse0[sikker_land] = 1
klasse0[sikker_sjo] = 2
_, (iy, ix) = ndi.distance_transform_edt(klasse0 == 0, return_indices=True)
land = klasse0[iy, ix] == 1
land = morphology.remove_small_holes(land, max_size=120)
# Behold bare landbiter som har ekte landfarge (berg, skog, eng, bebyggelse);
# tekst og tallmerker i sjøen har det ikke
naturlig = sikker_land & (((r - b) >= 12) | ((g - b) >= 12))
merk_, n_ = ndi.label(land)
storrelse = np.bincount(merk_.ravel(), minlength=n_ + 1)
ekte = np.bincount(merk_.ravel(), weights=naturlig.ravel(), minlength=n_ + 1)
behold = (ekte >= 40) & (ekte >= 0.3 * storrelse)
behold[0] = False
land = behold[merk_]
sjo = ~land

skog = (g - r >= 8) & (b < 172) & (g > 140)
apen = (r >= 228) & (g >= 222) & (b >= 155) & (b <= 205) & (np.abs(r - g) < 14)
myrhvit = (np.abs(r - g) < 5) & (np.abs(g - b) < 5) & (r >= 234)
myr = morphology.binary_closing(myrhvit | (bla & land), morphology.disk(3)) & land
myr = morphology.binary_opening(myr, morphology.disk(3))
myr = morphology.remove_small_objects(myr, max_size=600)
hus = (r > 110) & (r < 200) & (g < 125) & (b < 95) & (r - g > 40) & land

klasse = np.zeros((H, W), np.uint8)
klasse[skog] = 1
klasse[apen] = 2
klasse[myr] = 3
berg = (np.abs(r - g) < 6) & ((r - b) >= 10) & ((r - b) <= 26) & (r >= 225) & land
klasse[berg] = 5
klasse[sjo] = 4
_, (iy, ix) = ndi.distance_transform_edt(klasse == 0, return_indices=True)
klasse = klasse[iy, ix]
klasse[sjo] = 4
klasse[land & (klasse == 4)] = 2
for k, minst in ((1, 500), (2, 500), (3, 600)):
    m = klasse == k
    klasse[m & ~morphology.remove_small_objects(m, max_size=minst)] = 0
_, (iy, ix) = ndi.distance_transform_edt(klasse == 0, return_indices=True)
klasse = klasse[iy, ix]
for k in (1, 2, 3):
    m = ndi.gaussian_filter((klasse == k).astype(float), 3) > 0.5
    klasse[m & land] = k

# ---------- Høyde i bildets piksler ----------
gd = json.load(open(HER + 'dom_grid.json'))
grid = np.frombuffer(base64.b64decode(gd['b64Ground']), dtype='<u2').reshape(gd['rows'], gd['cols']).astype(float) / 10
yy, xx = np.mgrid[0:H, 0:W]
lon = (X0 * 256 + xx) / N * 360 - 180
lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (Y0 * 256 + yy) / N))))
col = (lon - gd['minLng']) / (gd['maxLng'] - gd['minLng']) * gd['cols'] - 0.5
row = (gd['maxLat'] - lat) / (gd['maxLat'] - gd['minLat']) * gd['rows'] - 0.5
hoyde = ndi.map_coordinates(grid, [row, col], order=1, mode='nearest')
hoyde = ndi.gaussian_filter(hoyde, 6) * land
gy, gx = np.gradient(hoyde, MPP)
helning = np.hypot(gx, gy)
# Lys fra nordvest
az, alt = math.radians(315), math.radians(40)
aspekt = np.arctan2(-gx, gy)
skygge = np.sin(alt) * np.cos(np.arctan(helning * 5)) + np.cos(alt) * np.sin(np.arctan(helning * 5)) * np.cos(az - aspekt + math.pi / 2)
skygge = np.clip(skygge, 0, 1)

# ---------- Penn: tegner i S ganger oppløsning, med håndtegnede streker ----------
# Fin utgave til de innzoomede nivåene (zoom 15–18): tegnes i 4 ganger oppløsning, så zoom 18
# blir skarp, med tekstur i trekronene, lettere bakkestreker, myke skygger, alle hus,
# steiner i strandkanten og gresstuster på de åpne flatene.
FIN = os.environ.get('FIN') == '1'
S = 4 if FIN else 3
# Enkel utgave til de utzoomede nivåene: færre og litt større trær, færre bakkestreker,
# svakere skygge, ingen stier, hus, åkerfurer eller steinprikker. Samme penn og stil.
ENKEL = os.environ.get('ENKEL') == '1'
OMRISS = os.environ.get('OMRISS') == '1'
T = 1.3 if ENKEL else 1.0  # trærnes størrelse og avstand

class Fler:
    """Tegner det samme på flere bilder samtidig: et lag tegnes på svart og hvitt bakgrunn,
    så farge og gjennomsiktighet kan regnes ut etterpå."""
    def __init__(self, *tegnere):
        self.tegnere = tegnere

    def __getattr__(self, navn):
        def kall(*a, **k):
            svar = [getattr(t, navn)(*a, **k) for t in self.tegnere]
            return svar[0]
        return kall


class Penn:
    """Samme grensesnitt som ImageDraw, men koordinater i 1x og streker som ser håndtegnet ut:
    variabel tykkelse, spisse ender og en myk, ujevn bølgning."""
    def __init__(self, bilde_):
        self.d = ImageDraw.Draw(bilde_, 'RGBA')
        self.mal = {'grunn': self.d}

    def til(self, navn):
        """Bytt hvilket lag det tegnes på (bare med LAG=1; ellers tegnes alt på grunnkartet)."""
        self.d = self.mal.get(navn, self.mal['grunn'])

    @staticmethod
    def _farge(f):
        if f is None:
            return None
        return tuple(f) if len(f) == 4 else (*f, 255)

    def strek(self, pts, fill, width=1, lukket=False, ujevn=1.0, spiss=True):
        if fill is None or len(pts) < 2:
            return
        fill = self._farge(fill)
        p = np.asarray(pts, float)
        if lukket:
            p = np.vstack([p, p[:1]])
        seg = np.hypot(*np.diff(p, axis=0).T)
        L = np.concatenate([[0], np.cumsum(seg)])
        if L[-1] < 0.3:
            return
        steg = max(3.6 / S, min(12 / S, width * 0.9))
        t = np.linspace(0, L[-1], max(3, int(L[-1] / steg) + 2))
        x = np.interp(t, L, p[:, 0]); y = np.interp(t, L, p[:, 1])
        dx = np.gradient(x); dy = np.gradient(y)
        n = np.hypot(dx, dy) + 1e-9
        nx, ny = -dy / n, dx / n
        f1, f2, f3, f4 = (random.uniform(0, 6.28) for _ in range(4))
        amp = (0.25 + 0.06 * width) * ujevn
        bolge = amp * (np.sin(t / 23 + f1) * 0.7 + np.sin(t / 7.3 + f2) * 0.3)
        x = x + nx * bolge; y = y + ny * bolge
        w = width * (0.78 + 0.3 * (0.5 + 0.5 * np.sin(t / 17 + f3)) + 0.08 * np.sin(t / 4.1 + f4))
        if spiss and not lukket:
            ende = max(2.0, min(L[-1] * 0.35, 3 + width * 2.5))
            w = w * np.clip(np.minimum(t, L[-1] - t) / ende, 0.3, 1) ** 0.6
        h = w / 2 * S
        X, Y = x * S, y * S
        lx, ly = X + nx * h, Y + ny * h
        rx, ry = X - nx * h, Y - ny * h
        bit = 24
        for i in range(0, len(t) - 1, bit):
            j = min(len(t), i + bit + 1)
            poly = list(zip(lx[i:j], ly[i:j])) + list(zip(rx[i:j][::-1], ry[i:j][::-1]))
            if len(poly) >= 3:
                self.d.polygon(poly, fill=fill)
            if j < len(t):
                self.d.ellipse([X[j - 1] - h[j - 1], Y[j - 1] - h[j - 1], X[j - 1] + h[j - 1], Y[j - 1] + h[j - 1]], fill=fill)

    def line(self, xy, fill=None, width=1, joint=None):
        self.strek(list(xy), fill, width)

    def _flate(self, pts, fill):
        if fill is not None:
            self.d.polygon([(x * S, y * S) for x, y in pts], fill=self._farge(fill))

    def polygon(self, xy, fill=None, outline=None, width=None):
        pts = list(xy)
        self._flate(pts, fill)
        if outline is not None:
            self.strek(pts, outline, width or 1.6, lukket=True, ujevn=0.6)

    def _ellipsepunkter(self, bb, a0=0, a1=360, rund=True):
        x0, y0, x1, y1 = bb
        cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, abs(x1 - x0) / 2, abs(y1 - y0) / 2
        if a1 < a0:
            a1 += 360
        n = max(10, int((a1 - a0) / 360 * (8 + (rx + ry) * 1.2)))
        f = random.uniform(0, 6.28)
        v = np.radians(np.linspace(a0, a1, n))
        knudr = 1 + ((0.06 if rx + ry < 40 else 0.004) * np.sin(v * 3 + f) if rund else 0)
        return list(zip(cx + np.cos(v) * rx * knudr, cy + np.sin(v) * ry * knudr))

    def ellipse(self, xy, fill=None, outline=None, width=1):
        pts = self._ellipsepunkter(xy)
        self._flate(pts, fill)
        if outline is not None:
            self.strek(pts, outline, width, lukket=True, ujevn=0.5)

    def arc(self, xy, start, end, fill=None, width=1):
        self.strek(self._ellipsepunkter(xy, start, end, rund=False), fill, width)

    def rectangle(self, xy, fill=None, outline=None, width=1):
        x0, y0, x1, y1 = xy
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        self._flate(pts, fill)
        if outline is not None:
            self.strek(pts, outline, width, lukket=True, ujevn=0.35)

    def text(self, xy, tekst, font=None, fill=None, anchor=None, stroke_width=0, stroke_fill=None):
        self.d.text((xy[0] * S, xy[1] * S), tekst, font=font, fill=fill, anchor=anchor,
                    stroke_width=int(stroke_width * S), stroke_fill=stroke_fill)

    def textlength(self, tekst, font=None):
        return self.d.textlength(tekst, font=font) / S


# ---------- Fin utgave: bekker, brygger og bygninger fra Kartverkets kart på zoom 17 ----------
if FIN:
    mos17 = Image.new('RGB', (NX * 512, NY * 512))
    for i in range(NX * 2):
        for j in range(NY * 2):
            mos17.paste(Image.open(f'{HER}t17/{X0 * 2 + i}_{Y0 * 2 + j}.png').convert('RGB'), (i * 256, j * 256))
    a17 = np.asarray(mos17).astype(int)
    r17, g17, b17 = a17[..., 0], a17[..., 1], a17[..., 2]
    del a17, mos17
    land17 = np.repeat(np.repeat(land, 2, 0), 2, 1)
    inn17 = ndi.distance_transform_edt(land17)
    # bekker: tynne blå streker inne på land
    byggbla = (np.abs(r17 - 115) < 12) & (np.abs(g17 - 163) < 12) & (np.abs(b17 - 212) < 12)
    bla17 = ndi.binary_closing((b17 - r17 > 40) & (b17 > 150) & ~byggbla, iterations=2) & (inn17 > 10)
    lab_, n_ = ndi.label(bla17, structure=np.ones((3, 3)))
    skel17 = morphology.skeletonize(bla17)
    L_ = ndi.sum(skel17, lab_, range(1, n_ + 1)); A_ = ndi.sum(bla17, lab_, range(1, n_ + 1))
    ok_ = np.zeros(n_ + 1, bool); ok_[1:] = (L_ >= 50) & (A_ / np.maximum(L_, 1) < 7)
    bekkskjelett = skel17 & ok_[lab_]
    # brygger: grå flater ute i sjøen som når land
    gra17 = (np.abs(r17 - g17) < 8) & (np.abs(g17 - b17) < 8) & (r17 > 80) & (r17 < 190) & (inn17 < 3)
    lab_, n_ = ndi.label(gra17)
    naer_land = ndi.maximum(ndi.binary_dilation(land17, iterations=10), lab_, range(1, n_ + 1))
    A_ = ndi.sum(gra17, lab_, range(1, n_ + 1))
    ok_ = np.zeros(n_ + 1, bool); ok_[1:] = naer_land.astype(bool) & (A_ >= 14)
    brygge17 = ndi.binary_dilation(ok_[lab_]) & ~ndi.binary_erosion(land17, iterations=3)  # litt bredere, så de synes
    # bygninger: oransje, brune og blå flater
    bygg17 = (((r17 - b17 > 100) & (r17 - g17 > 30) & (r17 > 130) & (b17 < 100)) | byggbla) & land17
    bygg17 = morphology.binary_opening(bygg17, morphology.disk(1))
    del r17, g17, b17, bla17, skel17, gra17, land17

def kjeder_fra_skjelett(sk):
    """Del et skjelett i linjer mellom ender og kryss."""
    ys_, xs_ = np.nonzero(sk)
    punkt = set(zip(ys_.tolist(), xs_.tolist()))
    def nab(p_):
        y_, x_ = p_
        return [(y_ + dy, x_ + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and (y_ + dy, x_ + dx) in punkt]
    grad = {p_: len(nab(p_)) for p_ in punkt}
    brukt = set(); ut_ = []
    starter = [p_ for p_ in punkt if grad[p_] != 2] + list(punkt)
    for st in starter:
        for n0 in nab(st):
            if (st, n0) in brukt:
                continue
            linje = [st, n0]; brukt.add((st, n0)); brukt.add((n0, st))
            while grad[linje[-1]] == 2:
                nest = [q for q in nab(linje[-1]) if q != linje[-2] and (linje[-1], q) not in brukt]
                if not nest:
                    break
                brukt.add((linje[-1], nest[0])); brukt.add((nest[0], linje[-1])); linje.append(nest[0])
            if len(linje) >= 6:
                ut_.append(linje)
    return ut_

# ---------- Hovedøya og naboland ----------
merk_land, _ = ndi.label(land)
# Veierland og øyene rett rundt (blant annet øyene øst for Oslebakke) tegnes fullt ut;
# store naboland som når kanten av kartbitene (Langøya, Nøtterøy, Tjøme) tegnes enkelt.
hovedoy = merk_land == merk_land[tuple(int(v) for v in px(59.155, 10.352)[::-1])]
kant_ = np.zeros((H, W), bool); kant_[0, :] = kant_[-1, :] = kant_[:, 0] = kant_[:, -1] = True
nar_kant = set(np.unique(merk_land[kant_ & land]))
x_min, _ = px(59.15, 10.326); x_max, _ = px(59.15, 10.378)
for i_, sl_ in enumerate(ndi.find_objects(merk_land), start=1):
    if sl_ is None or i_ in nar_kant:
        continue
    xc_ = (sl_[1].start + sl_[1].stop) / 2
    if x_min < xc_ < x_max:
        hovedoy |= merk_land == i_
naboland = land & ~hovedoy
klasse[naboland] = 0

# ---------- Navn: plasseres først, så holdes feltene under dem fri for streker ----------
def fontsti(f):
    return f'{HER}font{f}.ttf'
GREND, SMA = 3, 1
ETIKETTER = []  # (tekst, x, y, størrelse, font, farge, sperr, vinkel)
def etikett(tekst, x, y, s, f=SMA, farge=BLEKK, sperr=0, vinkel=0):
    ETIKETTER.append((tekst, x, y, s, f, farge, sperr, vinkel))

for t, (la, lo) in {'Vestgården': (59.1645, 10.3415), 'Alby': (59.1655, 10.3530), 'Krika': (59.1568, 10.3560),
                    'Tangen': (59.1505, 10.3460), 'Oslebakke': (59.1460, 10.3655), 'Hverven': (59.1430, 10.3445)}.items():
    etikett(t, *px(la, lo), 58, GREND)
for t, (la, lo) in {'Jutodden': (59.1703, 10.3512), 'Kjølholmen': (59.1655, 10.3640), 'Hvervodden': (59.1445, 10.3545),
                    'Kongshavn': (59.1462, 10.3345), 'Salteriodden': (59.1380, 10.3500), 'Røysodden': (59.1355, 10.3660)}.items():
    etikett(t, *px(la, lo), 42)
bx_, by_ = px(59.155731, 10.361225)
etikett('Brentås', bx_, by_ + 46, 50, GREND)
etikett('utkikkspunkt', bx_, by_ + 86, 30, farge=SEPIA)
hx_, hy_ = px(59.15981, 10.36039)
etikett('Kjølholmåsen', hx_, hy_ + 46, 50, GREND)
etikett('øyas høyeste punkt', hx_, hy_ + 86, 30, farge=SEPIA)
kx_, ky_ = px(59.162598, 10.346188)
etikett('Veierland kirke', kx_ - 10, ky_ + 38, 36, farge=SINOBER)
etikett('Myra', 1088, 1270, 36, farge=INDIGO, sperr=8, vinkel=82)
etikett('TØNSBERGFJORDEN', 360, 2020, 50, farge=INDIGO, sperr=14, vinkel=88)
etikett('TJØMEKJÆLA', 1990, 1420, 48, farge=INDIGO, sperr=14, vinkel=-88)

fritt = np.zeros((H, W), bool)
for tekst, x, y, s, f, farge, sperr, vinkel in ETIKETTER:
    fnt = ImageFont.truetype(fontsti(f), s)
    b_ = sum(fnt.getlength(c) for c in tekst) + sperr * (len(tekst) - 1)
    h_ = s * 0.8
    if abs(vinkel) > 45:
        b_, h_ = h_, b_
    x0_, x1_ = int(max(0, x - b_ / 2 - 8)), int(min(W, x + b_ / 2 + 8))
    y0_, y1_ = int(max(0, y - h_ / 2 - 8)), int(min(H, y + h_ / 2 + 34))
    fritt[y0_:y1_, x0_:x1_] = True
# Kartbiter til appen: navnene ligger som eget lag der, så ingen felt holdes fri
FLISER = os.environ.get('FLISER') == '1'
if FLISER:
    fritt[:] = False

# ---------- Papiret ----------
stoy = ndi.gaussian_filter(np.random.randn(H, W), 60) * 90 + ndi.gaussian_filter(np.random.randn(H, W), 2) * 6
flekker = np.clip(ndi.gaussian_filter(np.random.randn(H, W), 120) * 170, 0, 1)
bilde = np.ones((H, W, 3)) * np.array([243, 232, 204], float) + stoy[..., None]
bilde -= flekker[..., None] * np.array([20, 26, 36])
# Vannflekker: lyse flater med mørkere rand
for _ in range(7):
    cx_, cy_, rr = random.uniform(0, W), random.uniform(0, H), random.uniform(90, 260)
    d_ = np.hypot(xx - cx_, yy - cy_) / rr
    n_ = ndi.gaussian_filter(np.random.randn(H, W), 30)
    d_ = d_ * (1 + 0.08 * n_ / n_.std())
    rand = np.exp(-((d_ - 1) / 0.04) ** 2) * 0.22
    bilde -= rand[..., None] * np.array([40, 52, 70])

def lasur(maske, farge, alfa):
    global bilde
    m = ndi.gaussian_filter(np.asarray(maske, float), 1.5)
    m = m[..., None] * alfa if m.ndim == 2 else m
    bilde = bilde * (1 - m) + np.array(farge, float) * m

lasur(sjo, (228, 224, 204), 0.45)
lasur(hovedoy, PAPIR, 0.5)
lasur(naboland, (236, 224, 192), 0.35)
if not OMRISS:  # omrisset har bare papir, uten flatefarger og terrengskygge
    lasur((klasse == 2) & hovedoy, (234, 214, 160), 0.22)
    lasur((klasse == 1) & hovedoy, (176, 182, 128), 0.08)
    lasur((klasse == 3) & hovedoy, (196, 202, 196), 0.22)
    mork = np.clip((0.78 - skygge) * 1.7, 0, 0.5) * hovedoy * (0.6 if ENKEL else 1)
    lasur(ndi.gaussian_filter(mork, 2)[..., None], (120, 88, 56), 1)
    lys = np.clip((skygge - 0.85) * 2.0, 0, 0.25) * hovedoy
    lasur(lys[..., None], (255, 251, 236), 1)

img = Image.fromarray(np.clip(bilde, 0, 255).astype(np.uint8)).resize((W * S, H * S), Image.BICUBIC).convert('RGB' if FIN else 'RGBA')
dr = Penn(img)
# OMRISS=1: det som ikke hører til omrisset tegnes på et usynlig ark, så tilfeldighetene og
# dermed kyst, veier og stier blir nøyaktig de samme som på det vanlige kartet
if OMRISS:
    dr.mal['bort'] = ImageDraw.Draw(Image.new('RGB', (1, 1)), 'RGBA')
BORT = 'bort' if OMRISS else 'grunn'
# LAG=1: trær og hus (med brygger) tegnes som egne gjennomsiktige lag, så de kan slås av i appen
LAG = FLISER and os.environ.get('LAG') == '1'
LAGBILDER = {}
if LAG:
    for navn_ in ('traer', 'hus'):
        svart_ = Image.new('RGB', img.size, (0, 0, 0)); hvit_ = Image.new('RGB', img.size, (255, 255, 255))
        LAGBILDER[navn_] = (svart_, hvit_)
        dr.mal[navn_] = Fler(ImageDraw.Draw(svart_, 'RGBA'), ImageDraw.Draw(hvit_, 'RGBA'))

def biter(xs_, ys_, ok):
    """Del en prøvd linje i sammenhengende biter der ok er sann."""
    kant = np.flatnonzero(np.diff(np.concatenate([[0], ok.astype(int), [0]])))
    return [(xs_[a0:a1], ys_[a0:a1]) for a0, a1 in zip(kant[::2], kant[1::2])]

def skraver(maske, sl, vinkel, avstand, farge, bredde, ujevn=1.2, minst=6):
    y0_, y1_, x0_, x1_ = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
    ux, uy = math.cos(vinkel), math.sin(vinkel)
    nx_, ny_ = -uy, ux
    cx_, cy_ = (x0_ + x1_) / 2, (y0_ + y1_) / 2
    R = math.hypot(x1_ - x0_, y1_ - y0_) / 2 + 2
    tt = np.arange(-R, R, 2.0)
    for o in np.arange(-R + random.uniform(0, avstand), R, avstand):
        xs_ = cx_ + nx_ * o + ux * tt
        ys_ = cy_ + ny_ * o + uy * tt
        inne_ = (xs_ >= 0) & (xs_ < W - 1) & (ys_ >= 0) & (ys_ < H - 1)
        ok = np.zeros(len(tt), bool)
        ok[inne_] = maske[ys_[inne_].astype(int), xs_[inne_].astype(int)]
        for bx, by in biter(xs_, ys_, ok):
            if len(bx) > minst:
                dr.strek(list(zip(bx[1:-1], by[1:-1])), farge, bredde, ujevn=ujevn)

# ---------- Sjøen: korte bølgestreker langs kysten ----------
avst = ndi.distance_transform_edt(sjo)
for y in range(0, H, 7):
    x = 0
    while x < W:
        d0 = avst[y, x]
        if 2 < d0 < 46 and random.random() < 0.92 - d0 / 60 and not fritt[y, x]:
            lengde = random.randint(10, 26)
            x2 = min(W - 1, x + lengde)
            if avst[y, x2] > 2:
                alfa = int((240 if FIN else 190) * (1 - d0 / 50) ** (0.6 if FIN else 1))
                dr.line([(x, y), (x2, y)], fill=(*SEPIA, alfa), width=1.8)
            x = x2 + random.randint(3, 8)
        else:
            x += 6

# ---------- Åpent hav: spredte bølgestreker, glissere jo lenger fra øya ----------
fra_oya = ndi.distance_transform_edt(~hovedoy)
HAVPAPIR = np.array([236, 226, 200], float)
# utzoomet må strekene være lengre og bredere for å synes
HV = dict(rad=40, lengde=(40, 90), bredde=4.5, luke=(60, 170), styrke=0.8) if ENKEL else dict(rad=17, lengde=(14, 32), bredde=1.8, luke=(20, 70), styrke=0.8)
for y in range(4, H, HV['rad']):
    x = random.uniform(0, 40)
    while x < W:
        i_, j_ = int(y), int(x)
        d0, dh = avst[i_, j_], fra_oya[i_, j_]
        if d0 > 40 and not fritt[i_, j_] and random.random() < 0.55 * math.exp(-dh / 520):
            lengde = random.uniform(*HV['lengde'])
            if avst[i_, min(W - 1, int(x + lengde))] > 30:
                styrke = HV['styrke'] * (0.45 + 0.55 * math.exp(-dh / 600))
                farge = tuple(int(v) for v in np.array(SEPIA) * styrke + HAVPAPIR * (1 - styrke))
                bue = random.uniform(-1.2, 1.2)
                dr.strek([(x, y), (x + lengde / 2, y + bue * HV['bredde']), (x + lengde, y)], (*farge, 255), HV['bredde'], ujevn=0.8)
            x += lengde + random.uniform(*HV['luke'])
        else:
            x += random.uniform(18, 46)

# ---------- Naboland: bare omriss og tett, svak skravur ----------
merk_nabo, _ = ndi.label(naboland)
for sl in ndi.find_objects(merk_nabo):
    if sl is not None:
        skraver(naboland & ~fritt, sl, math.radians(-20), 7, (*SEPIA, 105), 1.1)

dr.til(BORT)
# ---------- Skog: tette klynger der det skal stå trær ----------
klynge = ndi.gaussian_filter(np.random.randn(H, W), 38)
klynge = klynge / klynge.std()
skog_m = (klasse == 1) & hovedoy
skogtett = skog_m & (ndi.gaussian_filter(skog_m.astype(float), 4) > 0.7) & (klynge > 0.0)
skogtett = morphology.binary_opening(skogtett, morphology.disk(6))
skogtett = morphology.remove_small_objects(skogtett, max_size=900)

# ---------- Åsene: streker nedover skråningen, i rader langs høydekurvene ----------
TRINN = 4.0 if ENKEL else 2.0
for niva in np.arange(TRINN, 60, TRINN):
    for c in measure.find_contours(hoyde, niva):
        if len(c) < 8:
            continue
        pts = c[:, ::-1]
        seg = np.hypot(*np.diff(pts, axis=0).T)
        L = np.concatenate([[0], np.cumsum(seg)])
        s_ = random.uniform(0, 3)
        while s_ < L[-1]:
            x = float(np.interp(s_, L, pts[:, 0])); y = float(np.interp(s_, L, pts[:, 1]))
            i_, j_ = int(y), int(x)
            if not (0 <= i_ < H and 0 <= j_ < W):
                s_ += 4; continue
            sk = skygge[i_, j_]
            s_ += (2.6 + 4.5 * sk) * (2.2 if ENKEL else 1.3 if FIN else 1)
            hel = helning[i_, j_]
            if hel < (0.08 if ENKEL else 0.045) or not hovedoy[i_, j_] or fritt[i_, j_] or klasse[i_, j_] == 3:
                continue
            ux, uy = -gx[i_, j_] / hel, -gy[i_, j_] / hel
            lengde = float(np.clip(TRINN / (hel * MPP), 3, 18))
            bredde = (1.0 + 2.0 * (1 - sk) * min(1, hel / 0.2)) * (1.4 if ENKEL else 0.7 if FIN else 1)
            alfa = int(np.clip(150 + (0.85 - sk) * 220, 140, 245))
            dr.line([(x, y), (x + ux * lengde, y + uy * lengde)], fill=(*BLEKK, alfa), width=bredde)

# ---------- Åker: små lapper med ulik retning på furene ----------
apne_m = (klasse == 2) & hovedoy & (helning < 0.1) & ~fritt & ~skogtett
frox = np.zeros((H, W), np.int32)
nr = 0
for y in range(0, H, 64):
    for x in range(0, W, 64):
        jy, jx = int(np.clip(y + random.uniform(0, 60), 0, H - 1)), int(np.clip(x + random.uniform(0, 60), 0, W - 1))
        nr += 1
        frox[jy, jx] = nr
_, (iy, ix) = ndi.distance_transform_edt(frox == 0, return_indices=True)
celle = frox[iy, ix]
grense = np.zeros((H, W), bool)
grense[:, 1:] |= celle[:, 1:] != celle[:, :-1]
grense[1:, :] |= celle[1:, :] != celle[:-1, :]
grense = ndi.binary_dilation(grense, iterations=2)
celle[~apne_m | grense] = 0
if ENKEL:
    celle[:] = 0
for k, sl in enumerate(ndi.find_objects(celle), start=1):
    if sl is None:
        continue
    m_ = celle[sl] == k
    areal = m_.sum()
    if areal < 400:
        continue
    maske = np.zeros((H, W), bool)
    maske[sl] = m_
    if random.random() < 0.72:
        v = math.radians(random.choice((0, 30, 60, 90, 120, 150)) + random.uniform(-10, 10))
        skraver(maske, sl, v, random.uniform(6, 9), (*SEPIA, 120), 1.15, ujevn=1.4)
    else:
        for _ in range(int(areal / 120)):
            y = random.randrange(sl[0].start, sl[0].stop); x = random.randrange(sl[1].start, sl[1].stop)
            if maske[y, x]:
                dr.ellipse([x - 1.1, y - 1.1, x + 1.1, y + 1.1], fill=(*SEPIA, 150))

# ---------- Berg: små steinprikker ----------
for _ in range(0 if ENKEL else int(((klasse == 5) & hovedoy).sum() / 70)):
    y = random.randrange(H); x = random.randrange(W)
    if klasse[y, x] == 5 and hovedoy[y, x] and not fritt[y, x]:
        rr = random.uniform(1.2, 2.6)
        dr.ellipse([x - rr, y - rr * 0.7, x + rr, y + rr * 0.7], outline=(*SEPIA, 170), width=1.0)

# ---------- Myr ----------
def tust(x, y):
    for v in (-40, -15, 15, 40):
        rad = math.radians(v - 90)
        dr.line([(x, y), (x + math.cos(rad) * 8, y + math.sin(rad) * 8)], fill=(*INDIGO, 190), width=1.5)
    dr.line([(x - 9, y + 1), (x + 9, y + 1)], fill=(*INDIGO, 150), width=1.5)
for y in range(0, H, 22):
    for x in range(0, W, 26):
        jx, jy = x + random.uniform(-6, 6) + (13 if (y // 22) % 2 else 0), y + random.uniform(-4, 4)
        if 0 <= int(jy) < H and 0 <= int(jx) < W and klasse[int(jy), int(jx)] == 3 and hovedoy[int(jy), int(jx)] and not fritt[int(jy), int(jx)]:
            tust(jx, jy)

dr.til('grunn')
# ---------- Bekker (fin utgave): tynn blå strek med lys kant ----------
if FIN:
    for linje in kjeder_fra_skjelett(bekkskjelett):
        pts_ = [(x_ / 2, y_ / 2) for y_, x_ in linje[::3]] + [(linje[-1][1] / 2, linje[-1][0] / 2)]
        midt = pts_[len(pts_) // 2]
        if not hovedoy[min(H - 1, int(midt[1])), min(W - 1, int(midt[0]))]:
            continue
        dr.strek(pts_, (*PAPIR, 200), 3.6, ujevn=0.6)
        dr.strek(pts_, (*INDIGO, 215), 1.5, ujevn=0.8)

# ---------- Veier og stier ----------
vn = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/data/veinett.json')))
noder = [px(la, lo) for la, lo in vn['nodes']]
# Type 3 = grusvei, 2 = gårdsvei og innkjørsel, 0 og 1 = sti (sjekket mot Kartverkets kart)
veier = [e for e in vn['edges'] if e[3] == 3]
smaveier = [e for e in vn['edges'] if e[3] == 2]
stier = [e for e in vn['edges'] if e[3] in (0, 1)]
veimaske = Image.new('L', (W, H), 0)
vd = ImageDraw.Draw(veimaske)
for e in vn['edges']:
    vd.line([noder[e[0]], noder[e[1]]], fill=255, width=24)
veimaske = np.asarray(veimaske) > 0

def kjeder(kanter):
    """Sett kanter sammen til lengre linjer, så strekene flyter."""
    nabo = {}
    for a_, b_ in kanter:
        nabo.setdefault(a_, []).append(b_); nabo.setdefault(b_, []).append(a_)
    brukt = set(); ut_ = []
    for a_, b_ in kanter:
        if (a_, b_) in brukt:
            continue
        linje = [a_, b_]; brukt.add((a_, b_)); brukt.add((b_, a_))
        for retning in (0, 1):
            while True:
                ende = linje[-1]
                if len(nabo[ende]) != 2:
                    break
                nest = [n_ for n_ in nabo[ende] if (ende, n_) not in brukt]
                if not nest:
                    break
                brukt.add((ende, nest[0])); brukt.add((nest[0], ende)); linje.append(nest[0])
            linje.reverse()
        ut_.append([noder[i] for i in linje])
    return ut_

# Lys stripe under stier og småveier, så de løfter seg fra skyggen
for linje in kjeder([(e[0], e[1]) for e in ([] if ENKEL else stier) + smaveier]):
    dr.strek(linje, (*PAPIR, 235 if FIN else 150), 7, ujevn=0.5, spiss=False)
for linje in kjeder([(e[0], e[1]) for e in ([] if ENKEL else stier)]):
    p_ = np.asarray(linje)
    seg = np.hypot(*np.diff(p_, axis=0).T)
    L = np.concatenate([[0], np.cumsum(seg)])
    for s0 in np.arange(0, L[-1], 13):
        t_ = np.linspace(s0, min(s0 + 7, L[-1]), 4)
        mx_, my_ = np.interp(t_[1], L, p_[:, 0]), np.interp(t_[1], L, p_[:, 1])
        if 0 <= int(my_) < H and 0 <= int(mx_) < W and fritt[int(my_), int(mx_)]:
            continue
        dr.strek(list(zip(np.interp(t_, L, p_[:, 0]), np.interp(t_, L, p_[:, 1]))), (*BLEKK, 245), 2.8, ujevn=0.6)
for e in smaveier:
    a_, b_ = noder[e[0]], noder[e[1]]
    m_ = ((a_[0] + b_[0]) / 2, (a_[1] + b_[1]) / 2)
    if not fritt[min(H - 1, int(m_[1])), min(W - 1, int(m_[0]))]:
        dr.strek([a_, b_], (*BLEKK, 240), 2.6, spiss=False)
vlinjer = kjeder([(e[0], e[1]) for e in veier])
for bredde, farge in ((10, (*BLEKK, 235)), (5.5, (*PAPIR, 255))):
    for linje in vlinjer:
        dr.strek(linje, farge, bredde, ujevn=0.5, spiss=False)

# ---------- Trær: overlappende kroner i klyngene, enkelttrær utenfor ----------
husnaer = ndi.binary_dilation(hus & hovedoy, iterations=9)
if FIN:
    husnaer = ndi.binary_dilation(bygg17[::2, ::2] & hovedoy, iterations=6)
LOV, BAR = (222, 220, 184, 255), (206, 208, 168, 255)
def lovtre(x, y, s):
    dr.ellipse([x - 3 * s, y - 1 * s, x + 15 * s, y + 5 * s], fill=(*SEPIA, 60 if FIN else 30))
    klumper = [(x + dx * s, y + dy * s, rr * s, random.uniform(0, 6.28)) for dx, dy, rr in ((-5, -9, 7), (5, -10, 7), (0, -16, 7.5))]
    def klump(cx, cy, rr, f, ekstra):
        v = np.linspace(0, 2 * np.pi, 22)
        rad = (rr + ekstra) * (1 + 0.07 * np.sin(v * 3 + f))
        return list(zip(cx + np.cos(v) * rad, cy + np.sin(v) * rad))
    for k_ in klumper:
        dr._flate(klump(*k_, 1.4 * T), (*BLEKK, 235))
    for k_ in klumper:
        dr._flate(klump(*k_, 0), LOV)
    if FIN:  # løvverk: små buer i kronene, tettest på skyggesiden
        for cx, cy, rr, f in klumper:
            for _ in range(5):
                v_ = random.uniform(-0.6, 2.4); d_ = rr * random.uniform(0.25, 0.7)
                bx_, by_ = cx + math.cos(v_) * d_, cy + math.sin(v_) * d_
                b_ = rr * random.uniform(0.28, 0.4)
                dr.arc([bx_ - b_, by_ - b_ * 0.8, bx_ + b_, by_ + b_ * 0.8], 20, 160, fill=(*BLEKK, 120), width=0.55)
    dr.arc([x - 9 * s, y - 23 * s, x + 2 * s, y - 12 * s], 200, 290, fill=(*BLEKK, 150), width=1.0 * T)
    for k in range(3):  # skravur på skyggesiden
        x1 = x + (2 + k * 2.6) * s
        dr.line([(x1, y - (12 - k) * s), (x1 + 1.5 * s, y - (4 + k * 0.6) * s)], fill=(*BLEKK, 170), width=1.1 * T)
    dr.line([(x, y - 3 * s), (x + 0.3, y + 4 * s)], fill=(*BLEKK, 240), width=1.8 * T)

def bartre(x, y, s):
    dr.ellipse([x - 2 * s, y - 0.5 * s, x + 12 * s, y + 4.5 * s], fill=(*SEPIA, 60 if FIN else 30))
    venstre, hoyre = [], []
    for k, (bb, hh) in enumerate(((4, -19), (6.5, -14), (8, -8), (10, -1))):
        venstre.append((x - bb * s, y + hh * s)); hoyre.append((x + bb * s, y + hh * s))
        if k < 3:
            venstre.append((x - bb * 0.45 * s, y + (hh + 2.5) * s)); hoyre.append((x + bb * 0.45 * s, y + (hh + 2.5) * s))
    pts = [(x, y - 26 * s)] + hoyre + [(x, y - 1 * s)] + venstre[::-1]
    dr.polygon(pts, fill=BAR, outline=(*BLEKK, 235), width=1.5 * T)
    if FIN:  # små grener langs stammen
        for hh in (-21, -16, -11, -5):
            for side in (-1, 1):
                dr.line([(x, y + hh * s), (x + side * 2.6 * s, y + (hh + 1.8) * s)], fill=(*BLEKK, 130), width=0.55)
    for k in range(3):
        x1 = x + (1.5 + k * 2.4) * s
        dr.line([(x1, y - (16 - k * 3) * s), (x1, y - (3 + k) * s)], fill=(*BLEKK, 160), width=1.0 * T)
    dr.line([(x, y - 1 * s), (x, y + 4 * s)], fill=(*BLEKK, 240), width=1.8 * T)

traer = []
TY, TX = (int(14 * T * 1.25), int(16 * T * 1.25)) if ENKEL else (14, 16)  # i den enkle utgaven står trærne glissere
for y in range(0, H, TY):
    for x in range(0, W, TX):
        jx = x + random.uniform(-6, 6) * T + (TX // 2 if (y // TY) % 2 else 0)
        jy = y + random.uniform(-5, 5) * T
        i_, j_ = int(jy), int(jx)
        if not (0 <= i_ < H and 0 <= j_ < W) or veimaske[i_, j_] or husnaer[i_, j_] or fritt[i_, j_]:
            continue
        if skogtett[i_, j_]:
            traer.append((jx, jy, random.uniform(1.15, 1.5) * T, klynge[i_, j_]))  # tett
        elif skog_m[i_, j_] and random.random() < 0.05:
            traer.append((jx, jy, random.uniform(1.0, 1.3) * T, klynge[i_, j_]))
traer.sort(key=lambda p: p[1])
def skyggefarge(farge, x, y):
    sk = skygge[min(H - 1, max(0, int(y - 10))), min(W - 1, max(0, int(x)))]
    f_ = 1 - 0.42 * float(np.clip((0.82 - sk) * 1.8, 0, 1))
    return (int(farge[0] * f_), int(farge[1] * f_), int(farge[2] * (f_ - 0.04)), 255)
dr.til('bort' if OMRISS else 'traer')
for x, y, s, k in traer:
    LOV, BAR = skyggefarge((222, 220, 184), x, y), skyggefarge((206, 208, 168), x, y)
    (bartre if random.random() < (0.75 if k > 0.9 else 0.3) else lovtre)(x, y, s)

dr.til('bort' if OMRISS else 'hus')
# ---------- Hus: bare ved gårdene, uten røde tak ----------
merket, _ = ndi.label(morphology.binary_opening(hus & hovedoy, morphology.disk(1)))
GRENDER = [px(59.1645, 10.3440), px(59.1634, 10.3525), px(59.1556, 10.3535), px(59.1511, 10.3460), px(59.1453, 10.3641)]
def tegn_hus(xc, yc, s_, bredde=1.0):
    k_ = s_ / 8  # strek og detaljer følger størrelsen
    w_ = s_ * bredde
    dr.rectangle([xc - w_, yc - s_ * 0.5, xc + w_, yc + s_], fill=(*PAPIR, 255), outline=(*BLEKK, 255), width=max(1.0, 1.6 * k_ ** 0.5))
    tak = [(xc - w_ - 3 * k_, yc - s_ * 0.5), (xc - w_ + 3 * k_, yc - s_ * 1.6), (xc + w_ - 3 * k_, yc - s_ * 1.6), (xc + w_ + 3 * k_, yc - s_ * 0.5)]
    dr.polygon(tak, fill=(214, 196, 160, 255), outline=(*BLEKK, 255), width=max(1.0, 1.6 * k_ ** 0.5))
    n_ = max(2, int(2 * w_ / (4.5 * k_)))
    for k in range(n_):
        x1 = xc - w_ + (k + 0.5) * 2 * w_ / n_
        dr.line([(x1 + 2 * k_, yc - s_ * 1.5), (x1, yc - s_ * 0.6)], fill=(*BLEKK, 170), width=max(0.6, 1.0 * k_ ** 0.5))
    dr.rectangle([xc - 2 * k_, yc + 2 * k_, xc + 2 * k_, yc + s_], fill=(*BLEKK, 220))

tegnet_hus = []
if FIN:
    # alle bygninger fra zoom 17, store først; størrelsen følger grunnflaten
    lab_, n_ = ndi.label(bygg17)
    A_ = ndi.sum(bygg17, lab_, range(1, n_ + 1))
    sentre = ndi.center_of_mass(bygg17, lab_, range(1, n_ + 1))
    for k in np.argsort(-A_):
        if A_[k] < 20:
            continue
        yc, xc = sentre[k][0] / 2, sentre[k][1] / 2
        if not hovedoy[int(yc), int(xc)]:
            continue
        s_ = float(np.clip(math.sqrt(A_[k]) / 2 * 0.6 + 2, 4, 11))
        if any(math.hypot(xc - hx_, yc - hy_) < (s_ + hs_) * 1.15 for hx_, hy_, hs_ in tegnet_hus):
            continue
        tegnet_hus.append((xc, yc, s_))
        tegn_hus(xc, yc + s_ * 0.2, s_, bredde=1.15 if s_ > 8 else 1.0)
for sl in ([] if ENKEL or FIN else ndi.find_objects(merket)):
    yc, xc = (sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2
    if fritt[int(yc), int(xc)] or min(math.hypot(xc - gx_, yc - gy_) for gx_, gy_ in GRENDER) > 170 or random.random() < 0.4:
        continue
    tegn_hus(xc, yc, 8)

dr.til(BORT)
if FIN:
    # ---------- Steiner i strandkanten og gresstuster på de åpne flatene ----------
    inn_ = ndi.distance_transform_edt(land)
    for _ in range(int(hovedoy.sum() / 110)):
        y = random.randrange(H); x = random.randrange(W)
        if hovedoy[y, x] and 2.5 < inn_[y, x] < 9 and not veimaske[y, x] and not husnaer[y, x]:
            for _ in range(random.randint(2, 4)):
                sx_, sy_ = x + random.uniform(-4, 4), y + random.uniform(-2.5, 2.5)
                rr = random.uniform(1.3, 2.6)
                dr.ellipse([sx_ - rr, sy_ - rr * 0.7, sx_ + rr, sy_ + rr * 0.7], fill=(222, 210, 184, 255), outline=(*BLEKK, 220), width=0.8)
                dr.arc([sx_ - rr * 0.6, sy_ - rr * 0.3, sx_ + rr * 0.9, sy_ + rr * 0.6], 10, 110, fill=(*BLEKK, 120), width=0.45)
    apen_ = (klasse == 2) & hovedoy & ~veimaske & ~husnaer
    for _ in range(int(apen_.sum() / 140)):
        y = random.randrange(H); x = random.randrange(W)
        if apen_[y, x]:
            for v in (-28, -8, 12, 30):
                rad = math.radians(v - 90 + random.uniform(-6, 6))
                l_ = random.uniform(2.2, 3.4)
                dr.line([(x, y), (x + math.cos(rad) * l_, y + math.sin(rad) * l_)], fill=(*SEPIA, 170), width=0.55)

dr.til('grunn')
# ---------- Kystlinja: kraftig strek og en tynn følgelinje ute i sjøen ----------
def hel_ring(c):
    """Nabolandet går ut av kartet, og da er kystlinja åpen. Lukkes den, blir det en rett strek tvers over landet."""
    return bool((c[0] == c[-1]).all())
glatt = ndi.gaussian_filter(land.astype(float), 2.5)
for c in measure.find_contours(glatt, 0.5):
    if len(c) < 20:
        continue
    dr.strek([(p[1], p[0]) for p in c[::2]], (*BLEKK, 255), 4.5, lukket=hel_ring(c), ujevn=0.8)
avstand_ut = ndi.gaussian_filter(ndi.distance_transform_edt(~land), 2)
for c in measure.find_contours(avstand_ut, 9):
    if len(c) < 30:
        continue
    dr.strek([(p[1], p[0]) for p in c[::2]], (*SEPIA, 150), 1.2, lukket=hel_ring(c), ujevn=1.0)
dr.til('grunn' if OMRISS else 'hus')
if FIN:
    # ---------- Brygger: trebrygger med planker, der Kartverket har dem ----------
    lab_, n_ = ndi.label(brygge17)
    for k, sl in enumerate(ndi.find_objects(lab_), start=1):
        m_ = lab_[sl] == k
        m_ = np.pad(m_, 2)
        y0_, x0_ = sl[0].start - 2, sl[1].start - 2
        ys_, xs_ = np.nonzero(m_)
        cx_, cy_ = xs_.mean(), ys_.mean()
        if len(xs_) > 2:
            ev, evec = np.linalg.eigh(np.cov(np.vstack([xs_ - cx_, ys_ - cy_])))
            ux, uy = evec[:, 1]
        else:
            ux, uy = 1.0, 0.0
        for c in measure.find_contours(ndi.gaussian_filter(m_.astype(float), 0.7), 0.45):
            if len(c) < 6:
                continue
            pts_ = [((x0_ + q[1]) / 2, (y0_ + q[0]) / 2) for q in c]
            dr._flate(pts_, (196, 166, 120, 255))
            dr.strek(pts_, (*BLEKK, 240), 0.7, lukket=True, ujevn=0.25)
        # planker på tvers av lengderetningen
        tt = np.arange(-60, 60, 0.5)
        for o in np.arange(-60, 60, 2.6):
            bx_ = cx_ + ux * o - uy * tt; by_ = cy_ + uy * o + ux * tt
            inne_ = (bx_ >= 0) & (bx_ < m_.shape[1] - 1) & (by_ >= 0) & (by_ < m_.shape[0] - 1)
            ok = np.zeros(len(tt), bool)
            ok[inne_] = ndi.binary_erosion(m_)[by_[inne_].astype(int), bx_[inne_].astype(int)]
            for px_, py_ in biter(bx_, by_, ok):
                if len(px_) >= 2:
                    dr.strek([((x0_ + px_[0]) / 2, (y0_ + py_[0]) / 2), ((x0_ + px_[-1]) / 2, (y0_ + py_[-1]) / 2)], (*BLEKK, 150), 0.5, spiss=False, ujevn=0.2)
dr.til('grunn')
# ---------- Symboler for stedene ----------
def kirke(x, y):
    s = 1.6
    dr.rectangle([x - 16 * s, y - 10 * s, x + 10 * s, y + 8 * s], fill=(244, 236, 214, 255), outline=BLEKK, width=3)
    dr.polygon([(x - 19 * s, y - 10 * s), (x - 3 * s, y - 22 * s), (x + 13 * s, y - 10 * s)], fill=(*SEPIA, 255), outline=BLEKK)
    dr.rectangle([x + 4 * s, y - 26 * s, x + 14 * s, y + 8 * s], fill=(244, 236, 214, 255), outline=BLEKK, width=3)
    dr.polygon([(x + 2 * s, y - 26 * s), (x + 9 * s, y - 42 * s), (x + 16 * s, y - 26 * s)], fill=(*SEPIA, 255), outline=BLEKK)
    dr.line([(x + 9 * s, y - 42 * s), (x + 9 * s, y - 52 * s)], fill=BLEKK, width=3)
    dr.line([(x + 5 * s, y - 48 * s), (x + 13 * s, y - 48 * s)], fill=BLEKK, width=3)
    for k in range(3):
        dr.rectangle([x - 12 * s + k * 7 * s, y - 5 * s, x - 9 * s + k * 7 * s, y + 1 * s], fill=BLEKK)
    dr.rectangle([x + 7 * s, y - 1 * s, x + 11 * s, y + 8 * s], fill=BLEKK)

def brygge(x, y, retning):
    # Brygge ut i vannet og en liten båt
    dx, dy = retning
    for k in range(5):
        x1, y1 = x + dx * k * 9, y + dy * k * 9
        dr.line([(x1 - dy * 7, y1 + dx * 7), (x1 + dy * 7, y1 - dx * 7)], fill=BLEKK, width=3)
    dr.line([(x - dy * 7, y + dx * 7), (x + dx * 40 - dy * 7, y + dy * 40 + dx * 7)], fill=BLEKK, width=2)
    dr.line([(x + dy * 7, y - dx * 7), (x + dx * 40 + dy * 7, y + dy * 40 - dx * 7)], fill=BLEKK, width=2)

def bad(x, y):
    dr.ellipse([x - 16, y - 16, x + 16, y + 16], fill=(244, 236, 214, 240), outline=BLEKK, width=2)
    for k in (-5, 3):
        dr.arc([x - 11, y + k - 4, x - 1, y + k + 4], 200, 340, fill=INDIGO, width=2)
        dr.arc([x - 1, y + k - 4, x + 9, y + k + 4], 200, 340, fill=INDIGO, width=2)
    dr.ellipse([x + 2, y - 13, x + 8, y - 7], fill=BLEKK)

def kafe(x, y):
    dr.ellipse([x - 16, y - 16, x + 16, y + 16], fill=(244, 236, 214, 240), outline=BLEKK, width=2)
    dr.rectangle([x - 8, y - 4, x + 5, y + 7], fill=(*SINOBER, 255), outline=BLEKK, width=2)
    dr.arc([x + 2, y - 2, x + 10, y + 6], 270, 90, fill=BLEKK, width=2)
    for k in (-4, 1):
        dr.arc([x + k - 2, y - 12, x + k + 2, y - 6], 90, 270, fill=SEPIA, width=1)

def telt(x, y):
    dr.polygon([(x - 16, y + 9), (x, y - 14), (x + 16, y + 9)], fill=(236, 214, 176, 255), outline=BLEKK)
    dr.line([(x - 16, y + 9), (x, y - 14), (x + 16, y + 9)], fill=BLEKK, width=3)
    dr.polygon([(x - 4, y + 9), (x, y - 2), (x + 4, y + 9)], fill=BLEKK)

def roys(x, y):
    # Gravrøys: en haug av steiner
    for dx, dy, rr in ((-9, 2, 5), (0, 3, 5), (9, 2, 5), (-4, -5, 5), (5, -5, 5), (0, -11, 4.5)):
        dr.ellipse([x + dx - rr, y + dy - rr, x + dx + rr, y + dy + rr], fill=(214, 204, 184, 255), outline=BLEKK, width=2)

def topp(x, y):
    dr.polygon([(x, y - 14), (x - 11, y + 6), (x + 11, y + 6)], fill=BLEKK)
    for v in range(0, 360, 45):
        rad = math.radians(v)
        dr.line([(x + math.cos(rad) * 16, y - 4 + math.sin(rad) * 16), (x + math.cos(rad) * 22, y - 4 + math.sin(rad) * 22)], fill=SINOBER, width=2)

ikoner = [
    (kirke, 59.162598, 10.346188), (kafe, 59.155874, 10.353078), (kafe, 59.15292, 10.35122),
    (bad, 59.145489, 10.35136), (bad, 59.168866, 10.347387), (bad, 59.14567, 10.33569), (bad, 59.164907, 10.360179),
    (telt, 59.1635, 10.3618), (roys, 59.159736, 10.360284), (roys, 59.164421, 10.348116), (roys, 59.163586, 10.349158),
    (topp, 59.155731, 10.361225),
]
if not FLISER:  # appen har egne markører for disse stedene
    for f, la, lo in ikoner:
        f(*px(la, lo))
    brygge(*px(59.1650133, 10.3434834), (-0.9, 0.2))
    brygge(*px(59.1535242, 10.3380491), (-1, 0))
    brygge(*px(59.165599, 10.356444), (0.3, -0.95))

if FLISER:
    # ---------- Kartbiter: zoom 12–17, webp, myk overgang til pergamentet mot kanten ----------
    UT = os.environ.get('FLISER_UT', HER + 'fliser')
    BAK = (242, 230, 201)
    stor = np.asarray(img.convert('RGB'))
    Hs, Ws = stor.shape[:2]
    yy_, xx_ = np.ogrid[0:Hs, 0:Ws]
    kantavst = np.minimum(np.minimum(xx_, Ws - 1 - xx_), np.minimum(yy_, Hs - 1 - yy_)) / S
    # Kanten blir gjennomsiktig, så kartet glir over i papiret bak i appen uten en synlig firkant
    fade = np.clip(kantavst / 380, 0, 1) ** 1.6
    # Rundt øya: alt blekner ut mot papiret, så Veierland ligger alene på arket
    rundt = np.clip(1 - (fra_oya - 150) / 650, 0, 1) ** 1.6
    rundt = np.asarray(Image.fromarray((ndi.gaussian_filter(rundt, 20) * 255).astype(np.uint8)).resize((Ws, Hs), Image.BILINEAR)) / 255
    fade = np.minimum(fade, rundt)
    fade8 = (fade * 255).astype(np.uint8)
    del fade, kantavst, rundt
    stor = Image.fromarray(np.dstack([stor, fade8]), 'RGBA')

    def matte(svart_, hvit_):
        """Farge og gjennomsiktighet fra samme lag tegnet på svart og på hvitt."""
        sv, hv = np.asarray(svart_), np.asarray(hvit_)
        ut_ = np.empty((Hs, Ws, 4), np.uint8)
        for y0 in range(0, Hs, 1024):
            b_ = sv[y0:y0 + 1024].astype(np.float32); h_ = hv[y0:y0 + 1024].astype(np.float32)
            a_ = np.clip(1 - (h_ - b_).mean(axis=2) / 255, 0, 1)
            ut_[y0:y0 + 1024, :, :3] = np.clip(b_ / np.maximum(a_, 1e-3)[..., None], 0, 255).astype(np.uint8)
            ut_[y0:y0 + 1024, :, 3] = (a_ * fade8[y0:y0 + 1024] + 0.5).astype(np.uint8)
        return Image.fromarray(ut_, 'RGBA')
    def skogbunn():
        """Grønn skogbunn i stedet for tegnede trær: en mild vannfarge over skogen, sterkest der den
        er tett, med papirkorn og litt mørkere kant der fargen samler seg når den tørker."""
        skogflate = skog_m & ~veimaske
        a_ = 0.30 * ndi.gaussian_filter(skogflate.astype(np.float32), 3) + 0.24 * ndi.gaussian_filter(skogtett.astype(np.float32), 4)
        korn = ndi.gaussian_filter(np.random.randn(H, W).astype(np.float32), 1.2)
        a_ *= (1 + 0.5 * korn / korn.std() * 0.36) * (1 + 0.12 * np.clip(klynge, -2, 2))
        m_ = ndi.gaussian_filter(skogflate.astype(np.float32), 2.2)
        kant = np.clip(1 - np.abs(m_ - 0.5) * 5, 0, 1) * 0.22 * (m_ > 0.05)
        a_ = a_ * (1 - ndi.gaussian_filter(veimaske.astype(np.float32), 1)) + kant
        a_ = np.clip(a_, 0, 0.62) * hovedoy
        andel = np.clip(kant / np.maximum(a_, 1e-3), 0, 1)[..., None]
        farge = np.array([122, 138, 84], np.float32) * (1 - andel) + np.array([86, 98, 58], np.float32) * andel
        lag_ = np.dstack([farge, a_[..., None] * 255]).clip(0, 255).astype(np.uint8)
        lag_ = np.asarray(Image.fromarray(lag_, 'RGBA').resize((Ws, Hs), Image.BILINEAR)).copy()
        lag_[..., 3] = (lag_[..., 3].astype(np.uint16) * fade8 // 255).astype(np.uint8)
        return Image.fromarray(lag_, 'RGBA')
    LAGUT = [('', stor)] + [('-' + n, (n, LAGBILDER[n])) for n in LAGBILDER]
    if LAG:
        LAGUT.append(('-skog', ('skog', None)))
    # LAGNAVN=skog,hus: lag bare disse kartbitene ('grunn' er grunnkartet)
    if os.environ.get('LAGNAVN'):
        velg_ = os.environ['LAGNAVN'].split(',')
        LAGUT = [l for l in LAGUT if (l[0][1:] or 'grunn') in velg_]
    # Utzoomet blir skygger, trær og streker for mange og for mørke: alt unntatt kystlinja
    # blekes mot papiret, mest på de laveste nivåene. Kystlinja står like skarp.
    DEMP = {12: 0.42, 13: 0.34, 14: 0.24, 15: 0.08} if os.environ.get('DEMP') == '1' else {}
    kyst_ = glatt > 0.5
    kystlinje_ = kyst_ ^ ndi.binary_erosion(kyst_)
    fra_kyst = ndi.distance_transform_edt(~kystlinje_)
    dempmaske = Image.fromarray((np.clip((fra_kyst - 3) / 3, 0, 1) * 255).astype(np.uint8))
    PAPIRTONE = np.array([243, 233, 206], np.float32)
    GRAA = {12: 0.9, 13: 0.85, 14: 0.7, 15: 0.35}  # hvor mye fargen tas ut av landet
    landmaske_ = Image.fromarray((ndi.gaussian_filter(land.astype(float), 3) * 255).astype(np.uint8))
    antall_ = 0
    z0_, z1_ = (int(v) for v in os.environ.get('FLISER_ZOOM', '12-17').split('-'))
    for endelse, stor in LAGUT:
        if isinstance(stor, tuple):
            stor = skogbunn() if stor[0] == 'skog' else matte(*stor[1])
        for z in range(z0_, z1_ + 1):
            f_ = 2 ** (z - 16)
            w_, h_ = round(W * f_), round(H * f_)
            bilde_z = stor.resize((w_, h_), Image.LANCZOS)
            if DEMP.get(z):
                a_ = np.asarray(bilde_z).astype(np.float32)
                m_ = np.asarray(dempmaske.resize((w_, h_), Image.BILINEAR)).astype(np.float32)[..., None] / 255 * DEMP[z]
                a_[..., :3] = a_[..., :3] * (1 - m_) + PAPIRTONE * m_
                # utzoomet er landet nesten sort-hvitt, som en gravering; fargen kommer tilbake innover
                lum_ = a_[..., :3].mean(axis=2, keepdims=True)
                l_ = np.asarray(landmaske_.resize((w_, h_), Image.BILINEAR)).astype(np.float32)[..., None] / 255
                a_[..., :3] = lum_ + (a_[..., :3] - lum_) * (1 - GRAA[z] * l_)
                bilde_z = Image.fromarray(np.clip(a_, 0, 255).astype(np.uint8), 'RGBA')
            ox, oy = X0 * 256 * f_, Y0 * 256 * f_
            tx0, ty0 = math.floor(ox / 256), math.floor(oy / 256)
            tx1, ty1 = math.ceil((ox + w_) / 256), math.ceil((oy + h_) / 256)
            lerret = Image.new('RGBA', ((tx1 - tx0) * 256, (ty1 - ty0) * 256), (*BAK, 0))
            lerret.paste(bilde_z, (round(ox - tx0 * 256), round(oy - ty0 * 256)))
            for tx in range(tx0, tx1):
                os.makedirs(f'{UT}{endelse}/{z}/{tx}', exist_ok=True)
                def lagre(ty):
                    bit = lerret.crop(((tx - tx0) * 256, (ty - ty0) * 256, (tx - tx0 + 1) * 256, (ty - ty0 + 1) * 256))
                    bit.save(f'{UT}{endelse}/{z}/{tx}/{ty}.webp', quality=80, method=6)
                with ThreadPoolExecutor() as ex:  # å pakke bildene tar lengst tid, så bruk alle kjernene
                    antall_ += len(list(ex.map(lagre, range(ty0, ty1))))
            print('zoom', z, tx0, ty0, tx1 - 1, ty1 - 1)
    print('ferdig', antall_, 'kartbiter')
    sys.exit(0)


# ---------- Navn uten lys kant ----------
def skrift(s, f=2):
    return ImageFont.truetype(fontsti(f), int(round(s * S)))
def tegn_navn(tekst, x, y, s, f, farge, sperr, vinkel, mal):
    fnt = skrift(s, f)
    ld0 = ImageDraw.Draw(Image.new('L', (1, 1)))
    bredde_ = sum(ld0.textlength(c, font=fnt) for c in tekst) + sperr * S * (len(tekst) - 1)
    lag = Image.new('RGBA', (int(bredde_) + 40 * S, int(s * 1.8 * S)), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lag)
    cx = 20 * S
    for c in tekst:
        ld.text((cx, s * 0.9 * S), c, font=fnt, fill=farge, anchor='lm')
        cx += ld.textlength(c, font=fnt) + sperr * S
    if vinkel:
        lag = lag.rotate(vinkel, expand=True, resample=Image.BICUBIC)
    mal.alpha_composite(lag, (int(x * S - lag.width / 2), int(y * S - lag.height / 2)))

for tekst, x, y, s, f, farge, sperr, vinkel in ETIKETTER:
    tegn_navn(tekst, x, y, s, f, farge, sperr, vinkel, img)

# ---------- Utsnitt ----------
X_UT, Y_UT = 110, 120
ut = img.crop((X_UT * S, Y_UT * S, 2250 * S, 3560 * S))
img = ut
Wc, Hc = 2250 - X_UT, 3560 - Y_UT
dr = Penn(ut)

# ---------- Kartramme: tynne linjer, et smalt gradert bånd og pynt i hjørnene ----------
M = 26
dr.rectangle([M, M, Wc - M, Hc - M], outline=BLEKK, width=4)
dr.rectangle([M + 9, M + 9, Wc - M - 9, Hc - M - 9], outline=BLEKK, width=1.2)
dr.rectangle([M + 17, M + 17, Wc - M - 17, Hc - M - 17], outline=BLEKK, width=1.2)
STEG = 70
for i, x in enumerate(np.arange(M + 40, Wc - M - 40, STEG)):
    if i % 2 == 0:
        for y_ in (M + 9, Hc - M - 17):
            dr._flate([(x, y_), (x + STEG, y_), (x + STEG, y_ + 8), (x, y_ + 8)], (*BLEKK, 235))
for i, y in enumerate(np.arange(M + 40, Hc - M - 40, STEG)):
    if i % 2 == 0:
        for x_ in (M + 9, Wc - M - 17):
            dr._flate([(x_, y), (x_ + 8, y), (x_ + 8, y + STEG), (x_, y + STEG)], (*BLEKK, 235))
dr.rectangle([M + 26, M + 26, Wc - M - 26, Hc - M - 26], outline=(*SINOBER, 255), width=2)
dr.rectangle([M + 32, M + 32, Wc - M - 32, Hc - M - 32], outline=BLEKK, width=1.2)
for cx, cy in ((M + 13, M + 13), (Wc - M - 13, M + 13), (M + 13, Hc - M - 13), (Wc - M - 13, Hc - M - 13)):
    dr.rectangle([cx - 22, cy - 22, cx + 22, cy + 22], fill=(*PAPIR, 255), outline=BLEKK, width=2.5)
    dr.ellipse([cx - 14, cy - 14, cx + 14, cy + 14], outline=BLEKK, width=1.4)
    dr.polygon([(cx, cy - 12), (cx + 4, cy), (cx, cy + 12), (cx - 4, cy)], fill=SINOBER)
    dr.polygon([(cx - 12, cy), (cx, cy - 4), (cx + 12, cy), (cx, cy + 4)], fill=BLEKK)

# ---------- Kartusj med tittel ----------
kx0, ky0, kx1, ky1 = 100, 100, 760, 340
ramme(kx0, ky0, kx1, ky1)
dr.text((kx0 + 50, ky0 + 150), 'V', font=skrift(190, 3), fill=SINOBER, anchor='ls')
dr.text((kx0 + 178, ky0 + 150), 'eierland', font=skrift(130, 3), fill=BLEKK, anchor='ls')
dr.line([(kx0 + 120, ky0 + 178), (kx1 - 120, ky0 + 178)], fill=(*SEPIA, 200), width=1.4)
dr.text(((kx0 + kx1) / 2, ky0 + 208), 'Ei øy i Tønsbergfjorden', font=skrift(44, 1), fill=SEPIA, anchor='mm')

# ---------- Kompassrose ----------
def kompass(cx, cy, R):
    dr.ellipse([cx - R * 1.15, cy - R * 1.15, cx + R * 1.15, cy + R * 1.15], fill=(*PAPIR, 220), outline=BLEKK, width=3)
    dr.ellipse([cx - R * 1.02, cy - R * 1.02, cx + R * 1.02, cy + R * 1.02], outline=BLEKK, width=2)
    for v in range(0, 360, 10):
        rad = math.radians(v)
        dr.line([(cx + math.sin(rad) * R * 1.02, cy - math.cos(rad) * R * 1.02), (cx + math.sin(rad) * R * 1.12, cy - math.cos(rad) * R * 1.12)], fill=BLEKK, width=2)
    for v in list(range(22, 360, 45)) + list(range(0, 360, 45)) :
        hoved = v % 90 == 0
        L = R * (0.95 if hoved else (0.62 if v % 45 == 0 else 0.45))
        bb = R * (0.16 if hoved else 0.11)
        rad = math.radians(v)
        tip = (cx + math.sin(rad) * L, cy - math.cos(rad) * L)
        lv = (cx + math.sin(rad - math.pi / 2) * bb, cy - math.cos(rad - math.pi / 2) * bb)
        hv = (cx - math.sin(rad - math.pi / 2) * bb, cy + math.cos(rad - math.pi / 2) * bb)
        farge = SINOBER if hoved else BLEKK
        dr.polygon([(cx, cy), tip, hv], fill=(*PAPIR, 255), outline=BLEKK)
        dr.polygon([(cx, cy), tip, lv], fill=farge, outline=BLEKK)
    dr.ellipse([cx - 10, cy - 10, cx + 10, cy + 10], fill=(*PAPIR, 255), outline=BLEKK, width=3)
    # Lilje over nord
    lx, ly = cx, cy - R * 1.3
    dr.polygon([(lx, ly - 40), (lx - 9, ly - 12), (lx, ly), (lx + 9, ly - 12)], fill=SINOBER, outline=BLEKK)
    dr.arc([lx - 34, ly - 32, lx - 4, ly + 2], 270, 90, fill=BLEKK, width=5)
    dr.arc([lx + 4, ly - 32, lx + 34, ly + 2], 90, 270, fill=BLEKK, width=5)
    dr.line([(lx - 14, ly + 2), (lx + 14, ly + 2)], fill=BLEKK, width=5)
    f_ = skrift(int(R * 0.34), 3)
    dr.text((cx + R * 1.38, cy), 'Ø', font=f_, fill=BLEKK, anchor='mm')
    dr.text((cx - R * 1.38, cy), 'V', font=f_, fill=BLEKK, anchor='mm')
    dr.text((cx, cy + R * 1.38), 'S', font=f_, fill=BLEKK, anchor='mm')
kompass(Wc - 310, 350, 150)

# ---------- Målestokk ----------
lang = 500 / MPP
sx, sy = 150, Hc - 230
ramme(sx - 50, sy - 100, sx + lang + 70, sy + 80)
for k in range(5):
    dr.rectangle([sx + k * lang / 5, sy, sx + (k + 1) * lang / 5, sy + 12], fill=BLEKK if k % 2 == 0 else PAPIR, outline=BLEKK, width=1.4)
dr.text((sx + lang / 2, sy - 45), 'Målestokk', font=skrift(36, 1), fill=BLEKK, anchor='mm')
dr.text((sx, sy + 42), '0', font=skrift(30), fill=BLEKK, anchor='mm')
dr.text((sx + lang, sy + 42), '500 m', font=skrift(30), fill=BLEKK, anchor='mm')

# ---------- Papiret til slutt: mørkere kanter og bretter ----------
ferdig = np.asarray(ut.convert('RGB')).astype(np.float32)
Hs, Ws = ferdig.shape[:2]
yy_, xx_ = np.ogrid[0:Hs, 0:Ws]
dx_ = np.minimum(xx_, Ws - 1 - xx_) / (Ws * 0.5)
dy_ = np.minimum(yy_, Hs - 1 - yy_) / (Hs * 0.5)
kant_ = np.clip(1 - np.minimum(dx_, dy_) / 0.12, 0, 1) ** 2
ferdig *= (1 - 0.22 * kant_)[..., None]
for bx in (Ws // 2,):
    band = np.exp(-((xx_ - bx) / (3 * S)) ** 2)[0]
    skygge_ = np.exp(-((xx_ - bx - 5 * S) / (4 * S)) ** 2)[0]
    ferdig[:, :, :] *= (1 + 0.07 * band - 0.07 * skygge_)[None, :, None]
for by in (Hs // 3, 2 * Hs // 3):
    band = np.exp(-((yy_ - by) / (3 * S)) ** 2)[:, 0]
    skygge_ = np.exp(-((yy_ - by - 5 * S) / (4 * S)) ** 2)[:, 0]
    ferdig[:, :, :] *= (1 + 0.07 * band - 0.07 * skygge_)[:, None, None]
ut = Image.fromarray(np.clip(ferdig, 0, 255).astype(np.uint8))
ut.resize((Wc * 2, Hc * 2), Image.LANCZOS).save(HER + 'eventyrkart4.png')
ut.resize((Wc // 2, Hc // 2), Image.LANCZOS).save(HER + 'eventyrkart4-liten.png')
print('ferdig', ut.size, len(traer), 'trær')
