// Tall som tekst, slik de vises i appen
export const km = (meter: number) => `${(meter / 1000).toFixed(1).replace('.', ',')} km`;

export const avstandTekst = (meter: number) => (meter < 1000 ? `${Math.round(meter / 10) * 10} m` : km(meter));

export function varighet(min: number) {
  const t = Math.floor(min / 60);
  const m = min % 60;
  return t ? `${t} t ${m} min` : `${m} min`;
}
