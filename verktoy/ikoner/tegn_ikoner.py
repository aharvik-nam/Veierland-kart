# Tegner appens ikoner om med samme penn som eventyrkartet: streker som varierer litt i tykkelse,
# spisse ender og en svak skjelving, i stedet for jevne SVG-streker.
#
# Leser strekene i src/ikoner.tsx (tegning-tabellen, 24×24) og skriver fylte omriss til
# src/data/ikonerTegnet.json. Kjør på nytt når et ikon endres eller legges til:
#   pip install svgpathtools numpy
#   python3 verktoy/ikoner/tegn_ikoner.py
import json, math, os, re
import numpy as np
from svgpathtools import parse_path

ROT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
KILDE = os.path.join(ROT, 'src', 'ikoner.tsx')
UT = os.path.join(ROT, 'src', 'data', 'ikonerTegnet.json')

BREDDE = 2.15        # grunnbredde, som stroke-width 2 i de gamle ikonene
TRYKK = 0.16         # hvor mye bredden varierer langs streken
SKJELV = 0.11        # hvor mye streken vandrer sidelengs
SPISS = 1.3          # hvor langt inn fra enden streken smalner
HJORNE = math.radians(38)  # knekk skarpere enn dette deler streken


def stoy(frø):
    """Jevn, gjentakbar støy langs streken: summen av noen sinuser."""
    rng = np.random.default_rng(frø)
    ledd = [(rng.uniform(0.35, 1.4), rng.uniform(0, 6.3), rng.uniform(0.4, 1.0)) for _ in range(3)]
    tot = sum(a for _, _, a in ledd)
    return lambda s: sum(a * np.sin(f * s + p) for f, p, a in ledd) / tot


def prøv(segmenter, steg=0.3):
    """Punkter med jevn avstand langs en rekke segmenter."""
    tette = []
    for seg in segmenter:
        n = max(8, int(seg.length() / 0.05))
        for t in np.linspace(0, 1, n, endpoint=False):
            z = seg.point(t)
            tette.append((z.real, z.imag))
    z = segmenter[-1].point(1)
    tette.append((z.real, z.imag))
    p = np.array(tette)
    d = np.hypot(*np.diff(p, axis=0).T)
    L = np.concatenate([[0], np.cumsum(d)])
    if L[-1] < 1e-6:
        return p[:1], L[:1]
    s = np.linspace(0, L[-1], max(2, int(L[-1] / steg) + 1))
    return np.column_stack([np.interp(s, L, p[:, 0]), np.interp(s, L, p[:, 1])]), s


def normaler(p, lukket):
    t = np.gradient(p, axis=0)
    if lukket:
        t[0] = t[-1] = p[1] - p[-2]
    t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-9)[:, None]
    return np.column_stack([-t[:, 1], t[:, 0]]), t


def bue(sentrum, r, fra, til, n=7):
    v = np.linspace(fra, til, n)
    return [(sentrum[0] + r * math.cos(a), sentrum[1] + r * math.sin(a)) for a in v]


def areal(poly):
    p = np.asarray(poly)
    return 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])


def retning(poly, positiv=True):
    return poly if (areal(poly) > 0) == positiv else poly[::-1]


def strek(p, s, s0, Ltot, apen, trykk, skjelv, lukket_ring=False):
    """Omrisset av én strek: bredde etter trykk og spiss mot de ytterste endene."""
    n, t = normaler(p, lukket_ring)
    ss = s + s0
    b = BREDDE * (1 + TRYKK * trykk(ss))
    if apen:
        spiss = np.clip(np.minimum(ss, Ltot - ss) / SPISS, 0, 1)
        b = b * (0.45 + 0.55 * spiss ** 0.7)
    q = p + n * (SKJELV * skjelv(ss))[:, None]
    venstre = q + n * (b / 2)[:, None]
    hoyre = q - n * (b / 2)[:, None]
    if lukket_ring:
        return [retning([tuple(x) for x in venstre[:-1]], True), retning([tuple(x) for x in hoyre[:-1]], False)]
    # runde ender, så stykker som møtes i et hjørne glir i hverandre
    a_slutt = math.atan2(n[-1, 1], n[-1, 0])
    a_start = math.atan2(n[0, 1], n[0, 0])
    poly = [tuple(x) for x in venstre]
    poly += bue(q[-1], b[-1] / 2, a_slutt, a_slutt - math.pi)
    poly += [tuple(x) for x in hoyre[::-1]]
    poly += bue(q[0], b[0] / 2, a_start + math.pi, a_start)
    return [retning(poly, True)]


def tegn(d, frø):
    trykk, skjelv = stoy(frø), stoy(frø + 1000)
    omriss = []
    for k, del_ in enumerate(parse_path(d).continuous_subpaths()):
        segmenter = list(del_)
        lukket = del_.isclosed()
        # del ved skarpe hjørner
        stykker, gjeldende = [], [segmenter[0]]
        for a, b in zip(segmenter, segmenter[1:]):
            ta, tb = a.unit_tangent(1), b.unit_tangent(0)
            vinkel = abs(math.atan2((ta.conjugate() * tb).imag, (ta.conjugate() * tb).real))
            if vinkel > HJORNE:
                stykker.append(gjeldende); gjeldende = [b]
            else:
                gjeldende.append(b)
        stykker.append(gjeldende)
        Ltot = sum(seg.length() for seg in segmenter)
        s0 = k * 7.3
        if lukket and len(stykker) == 1:
            p, s = prøv(stykker[0])
            omriss += strek(p, s, s0, Ltot, False, trykk, skjelv, lukket_ring=True)
            continue
        for st in stykker:
            p, s = prøv(st)
            if len(p) < 2:
                continue
            omriss += strek(p, s, s0, Ltot, not lukket, trykk, skjelv)
            s0 += s[-1]
    return ' '.join('M' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in forenkle(poly)) + 'Z' for poly in omriss)


def forenkle(poly, toleranse=0.04):
    """Douglas–Peucker: dropp punkter som nesten ligger på linja mellom naboene."""
    p = np.asarray(poly)
    if len(p) < 4:
        return [tuple(x) for x in p]
    # omrisset er lukket (første og siste punkt møtes), så del det først ved punktet lengst unna starten
    k = int(np.argmax(np.hypot(*(p - p[0]).T)))
    beholdt = np.zeros(len(p), bool); beholdt[[0, k, len(p) - 1]] = True
    stabel = [(0, k), (k, len(p) - 1)]
    while stabel:
        a, b = stabel.pop()
        if b - a < 2:
            continue
        ab = p[b] - p[a]; lengde = np.hypot(*ab) or 1e-9
        rel = p[a + 1:b] - p[a]
        avst = np.abs(ab[0] * rel[:, 1] - ab[1] * rel[:, 0]) / lengde
        i = int(np.argmax(avst))
        if avst[i] > toleranse:
            beholdt[a + 1 + i] = True
            stabel += [(a, a + 1 + i), (a + 1 + i, b)]
    return [tuple(x) for x in p[beholdt]]


kilde = open(KILDE, encoding='utf-8').read()
tabell = kilde[kilde.index('const tegning'):kilde.index('};', kilde.index('const tegning'))]
ikoner = dict(re.findall(r"^\s+(\w+): '([^']+)',", tabell, re.M))
ut = {navn: tegn(d, sum(map(ord, navn))) for navn, d in ikoner.items()}
json.dump(ut, open(UT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(ut), 'ikoner tegnet til', os.path.relpath(UT, ROT))
