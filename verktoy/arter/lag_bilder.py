"""Lager de runde artsbildene i appen av plansjene i «Bilder ur Nordens Flora».

Bruk: python3 verktoy/arter/lag_bilder.py <mappe med plansjer>

Plansjene ligger på Wikimedia Commons og er fri til bruk (C. A. M. Lindman, 1917–1926).
Legg plansjen i mappa som <latinsk navn med bindestrek>.jpg, 500 px bred, og et utsnitt under.
"""
import sys
from pathlib import Path

from PIL import Image, ImageFilter

# Kvadratisk utsnitt i plansjen: venstre, topp, side. Blomsten skal stå midt i sirkelen.
UTSNITT = {
    'hepatica-nobilis': (100, 85, 330),
    'gagea-lutea': (0, 20, 288),
    'anemone-nemorosa': (0, -30, 330),
}
SIDE = 312  # 104 px i appen, på skjermer med tre ganger så tette punkter


def lag(plansje: Path, ut: Path, venstre: int, topp: int, side: int) -> None:
    bilde = Image.open(plansje).convert('RGB')
    # Papiret i plansjen blir hvitt, så appens eget papir skinner gjennom
    lyst = [sorted(k.tobytes())[int(50 * 80 * 0.6)] for k in bilde.resize((50, 80)).split()]
    kurver = [min(255, round(v * 255 / (lyst[k] - 6))) for k in range(3) for v in range(256)]
    hvitt = bilde.point(kurver)
    flate = Image.new('RGB', (side, side), 'white')
    flate.paste(hvitt, (-venstre, -topp))
    liten = flate.resize((SIDE, SIDE), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 40, 2))
    liten.save(ut, quality=82, method=6)


if __name__ == '__main__':
    kilde, mal = Path(sys.argv[1]), Path(__file__).parents[2] / 'public' / 'arter'
    for navn, utsnitt in UTSNITT.items():
        if (kilde / f'{navn}.jpg').exists():
            lag(kilde / f'{navn}.jpg', mal / f'{navn}.webp', *utsnitt)
