"""Tegner de håndtegnede rammene i appen som SVG, i samme penn som eventyrkartet:
ujevne blekkstreker med spisse ender i stedet for rette CSS-bokser.

  ark.svg   papirark med skjelvende blekkkant og en tynn følgelinje innenfor; brukes som
            border-image (9-deling, slice 30) på arkene som ligger oppå kartet
  sving.svg kalligrafisk sving under tittelen på kartet
  knapp-*.svg  håndtegnede knapper og kort med runde hjørner (64×64, border-image slice 16, vises
            som 8px): svak (lys med svak strek), lys, mork (valgt), rod (start), gul (melding),
            stiplet; fane.svg er en fane åpen nederst og linje.svg en skjelvende skillelinje

python3 verktoy/rammer/tegn_rammer.py  ->  public/ramme/*.svg
"""
import math, os, random

random.seed(7)
UT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'ramme')
BLEKK, PAPIR = '#2a1f16', '#faf3e1'


def strek(punkter, bredde, spiss=0.35):
    """Fylt omriss rundt en midtlinje: bredden svinger litt og smalner mot endene."""
    n = len(punkter)
    venstre, hoyre = [], []
    for i, (x, y) in enumerate(punkter):
        x0, y0 = punkter[max(0, i - 1)]
        x1, y1 = punkter[min(n - 1, i + 1)]
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        t = i / (n - 1)
        ende = min(1, min(t, 1 - t) / spiss) if spiss else 1
        w = bredde * (0.35 + 0.65 * ende) * (1 + 0.18 * math.sin(i * 0.7 + random.random()))
        venstre.append((x + nx * w / 2, y + ny * w / 2))
        hoyre.append((x - nx * w / 2, y - ny * w / 2))
    pts = venstre + hoyre[::-1]
    return 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in pts) + 'Z'


def skjelvende(a, b, steg=3, utslag=0.45):
    """Linje fra a til b med liten, jevn skjelving som en hånd."""
    (ax, ay), (bx, by) = a, b
    L = math.hypot(bx - ax, by - ay)
    n = max(2, int(L / steg))
    fase = random.uniform(0, 6)
    nx, ny = -(by - ay) / L, (bx - ax) / L
    ut = []
    for i in range(n + 1):
        t = i / n
        d = utslag * (math.sin(t * 7 + fase) * 0.6 + random.uniform(-0.4, 0.4)) * math.sin(math.pi * t)
        ut.append((ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d))
    return ut


def ark():
    S = 120
    o, i_ = 6.5, 15  # ytre blekkstrek og tynn følgelinje
    def ramme(k, bredde, alfa):
        hj = [(k + random.uniform(-0.6, 0.6), k + random.uniform(-0.6, 0.6)), (S - k + random.uniform(-0.6, 0.6), k + random.uniform(-0.6, 0.6)),
              (S - k + random.uniform(-0.6, 0.6), S - k + random.uniform(-0.6, 0.6)), (k + random.uniform(-0.6, 0.6), S - k + random.uniform(-0.6, 0.6))]
        ut = []
        for j in range(4):
            a, b = hj[j], hj[(j + 1) % 4]
            # strekene går litt forbi hjørnet, som når man tegner en ramme for hånd
            dx, dy = b[0] - a[0], b[1] - a[1]
            L = math.hypot(dx, dy)
            a2 = (a[0] - dx / L * 1.6, a[1] - dy / L * 1.6)
            b2 = (b[0] + dx / L * 1.2, b[1] + dy / L * 1.2)
            ut.append(f'<path d="{strek(skjelvende(a2, b2), bredde, 0.12)}" fill="{BLEKK}" fill-opacity="{alfa}"/>')
        return ut
    # papiret: litt ujevn kant innenfor blekkstreken
    kant = []
    for (a, b) in [((o, o), (S - o, o)), ((S - o, o), (S - o, S - o)), ((S - o, S - o), (o, S - o)), ((o, S - o), (o, o))]:
        kant += skjelvende(a, b, 4, 0.5)[:-1]
    papir = 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in kant) + 'Z'
    deler = [f'<path d="{papir}" fill="{PAPIR}"/>'] + ramme(o, 5.0, 0.9) + ramme(i_, 2.2, 0.5)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{S}" height="{S}">' + ''.join(deler) + '</svg>'


def sving():
    # en lang, lett bølgende strek med en liten krøll i hver ende
    pts = []
    for i in range(121):
        t = i / 120
        x = 14 + t * 192
        y = 12 + 2.2 * math.sin(t * math.pi * 2 + 0.4) * (1 - abs(2 * t - 1) * 0.6)
        pts.append((x, y))
    def krull(cx, cy, r, retning, start):
        return [(cx + retning * r * (1 - k / 40 * 0.55) * math.cos(start + retning * k / 40 * 4.2),
                 cy + r * (1 - k / 40 * 0.55) * math.sin(start + retning * k / 40 * 4.2)) for k in range(41)]
    venstre = krull(14, 8.4, 3.6, -1, math.pi / 2)
    hoyre = krull(206, 8.4, 3.6, 1, math.pi / 2)
    d = strek(pts, 2.6, 0.3) + strek(venstre, 1.3, 0.5) + strek(hoyre, 1.3, 0.5)
    # liten rombe midt på, som en prydprikk
    d += 'M110 7.2 L113.2 12 L110 16.8 L106.8 12Z'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 24" width="220" height="24"><path d="{d}" fill="{BLEKK}"/></svg>'


def avrundet(k, r, S=64, steg=1.2, utslag=0.28):
    """Punkter rundt et avrundet rektangel med kant k fra ytterkanten og hjørneradius r,
    med myk skjelving utover/innover som en hånd. Starter midt på toppen."""
    a, b = k, S - k
    deler = []
    def bue(cx, cy, v0):
        return [(cx + r * math.cos(v0 + t * math.pi / 2 / 8), cy + r * math.sin(v0 + t * math.pi / 2 / 8)) for t in range(9)]
    hj = [bue(b - r, a + r, -math.pi / 2), bue(b - r, b - r, 0), bue(a + r, b - r, math.pi / 2), bue(a + r, a + r, math.pi)]
    rett = [((S / 2, a), (b - r, a)), ((b, a + r), (b, b - r)), ((b - r, b), (a + r, b)), ((a, b - r), (a, a + r))]
    for j in range(4):
        (x0, y0), (x1, y1) = rett[j]
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / steg))
        deler += [(x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n) for t in range(n)]
        deler += hj[j]
    (x0, y0), (x1, y1) = (a + r, a), (S / 2, a)
    n = max(2, int((x1 - x0) / steg))
    deler += [(x0 + (x1 - x0) * t / n, y0) for t in range(n + 1)]
    # skjelving langs normalen
    ut, N = [], len(deler)
    fase = random.uniform(0, 6)
    for i, (x, y) in enumerate(deler):
        x0, y0 = deler[(i - 1) % N]; x1, y1 = deler[(i + 1) % N]
        L = math.hypot(x1 - x0, y1 - y0) or 1
        nx, ny = (y1 - y0) / L, -(x1 - x0) / L
        d = utslag * (math.sin(i / N * 2 * math.pi * 3 + fase) * 0.75 + math.sin(i / N * 2 * math.pi * 7 + fase * 2) * 0.25)
        ut.append((x + nx * d, y + ny * d))
    return ut


def knapp(fyll, strekfarge, alfa, bredde, stiplet=False):
    pts = avrundet(4.5, 12)
    flate = 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in pts) + 'Z'
    deler = [f'<path d="{flate}" fill="{fyll}"/>']
    if stiplet:
        n = len(pts)
        for i in range(0, n - 5, 8):
            deler.append(f'<path d="{strek(pts[i:i + 5], bredde, 0.5)}" fill="{strekfarge}" fill-opacity="{alfa}"/>')
    else:
        # streken går litt forbi startpunktet, som når man lukker en form for hånd
        lop = pts + pts[1:6]
        deler.append(f'<path d="{strek(lop, bredde, 0.04)}" fill="{strekfarge}" fill-opacity="{alfa}"/>')
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' + ''.join(deler) + '</svg>'


def fane():
    """Fane åpen nederst: sidene går rett ned til kanten, avrundet over toppen."""
    k, r = 4.5, 12
    def bue(cx, cy, v0):
        return [(cx + r * math.cos(v0 + t * math.pi / 2 / 8), cy + r * math.sin(v0 + t * math.pi / 2 / 8)) for t in range(9)]
    rekke = (skjelvende((k, 64), (k, k + r), 3, 0.3)[:-1] + bue(k + r, k + r, math.pi)
             + skjelvende((k + r, k), (64 - k - r, k), 3, 0.3)[1:-1] + bue(64 - k - r, k + r, -math.pi / 2)
             + skjelvende((64 - k, k + r), (64 - k, 64), 3, 0.3)[1:])
    flate = 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in rekke) + 'Z'
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
            f'<path d="{flate}" fill="{PAPIR}"/><path d="{strek(rekke, 3.2, 0.02)}" fill="{BLEKK}"/></svg>')


def linje():
    pts = skjelvende((2, 3), (398, 3), 4, 0.6)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 6" width="400" height="6" preserveAspectRatio="none"><path d="{strek(pts, 2.4, 0.01)}" fill="{BLEKK}"/></svg>'


os.makedirs(UT, exist_ok=True)
SINOBER, SINOBER_MORK, VARSEL, SEPIA_ = '#a8321c', '#8a2614', '#f3d9a0', '#66492c'
FILER = [('ark.svg', ark()), ('sving.svg', sving()),
         ('knapp-svak.svg', knapp(PAPIR, BLEKK, 0.34, 3.0)),
         ('knapp-lys.svg', knapp(PAPIR, BLEKK, 0.95, 3.2)),
         ('knapp-mork.svg', knapp(BLEKK, BLEKK, 1, 3.2)),
         ('knapp-rod.svg', knapp(SINOBER, SINOBER_MORK, 1, 3.2)),
         ('knapp-gul.svg', knapp(VARSEL, BLEKK, 0.95, 3.2)),
         ('knapp-stiplet.svg', knapp(PAPIR, SEPIA_, 0.9, 3.0, stiplet=True)),
         ('fane.svg', fane()), ('linje.svg', linje())]
for navn, svg in FILER:
    with open(os.path.join(UT, navn), 'w') as f:
        f.write(svg)
    print(navn, len(svg), 'byte')
