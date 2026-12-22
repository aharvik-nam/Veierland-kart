// Kompassrose tegnet i blekk, som på gamle kart. Brukes som knappen som viser hvor du er.
// Nordspissen er sinober; resten er blekkstrek med lys og mørk halvdel på hver spiss.

const spiss = (vinkel: number, lengde: number, bredde: number) => {
  const r = (vinkel * Math.PI) / 180;
  const ut = [Math.sin(r) * lengde, -Math.cos(r) * lengde];
  const v = [Math.sin(r - Math.PI / 2) * bredde, -Math.cos(r - Math.PI / 2) * bredde];
  const h = [-v[0], -v[1]];
  const p = (x: number[]) => `${(32 + x[0]).toFixed(2)},${(32 + x[1]).toFixed(2)}`;
  // To trekanter: den ene halvdelen fylt, den andre bare strek
  return { fylt: `32,32 ${p(ut)} ${p(v)}`, tom: `32,32 ${p(ut)} ${p(h)}` };
};

const hoved = [0, 90, 180, 270].map((v) => ({ v, ...spiss(v, 21, 5) }));
const mellom = [45, 135, 225, 315].map((v) => ({ v, ...spiss(v, 14, 3.5) }));

export default function Kompass() {
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true" className="kompass">
      <circle cx="32" cy="32" r="29" className="kompass-ring" />
      <circle cx="32" cy="32" r="26" className="kompass-ring tynn" />
      {mellom.map(({ v, fylt, tom }) => (
        <g key={v}>
          <polygon points={tom} className="kompass-lys" />
          <polygon points={fylt} className="kompass-mork" />
        </g>
      ))}
      {hoved.map(({ v, fylt, tom }) => (
        <g key={v}>
          <polygon points={tom} className={v === 0 ? 'kompass-lys nord' : 'kompass-lys'} />
          <polygon points={fylt} className={v === 0 ? 'kompass-mork nord' : 'kompass-mork'} />
        </g>
      ))}
      <circle cx="32" cy="32" r="2.6" className="kompass-midt" />
      <text x="32" y="9.4" className="kompass-n">N</text>
    </svg>
  );
}
