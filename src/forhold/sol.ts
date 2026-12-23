// Solas posisjon (NOAA-tilnærming, rundt 0,1° nøyaktig) og når sola går ned.
// Overført fra den gamle Veierland-kart-appen (src/lib/conditions.ts).

export type Solposisjon = {
  /** Grader fra nord, med klokka */
  asimut: number;
  /** Grader over horisonten */
  hoyde: number;
};

const RAD = Math.PI / 180;

export function solposisjon(tid: Date, lat: number, lng: number): Solposisjon {
  const jd = tid.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const L0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const C =
    Math.sin(M * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * M * RAD) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const dekl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) / RAD;
  const y = Math.tan((eps / 2) * RAD) ** 2;
  const tidsjevning =
    (4 / RAD) *
    (y * Math.sin(2 * L0 * RAD) -
      2 * e * Math.sin(M * RAD) +
      4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) -
      0.5 * y * y * Math.sin(4 * L0 * RAD) -
      1.25 * e * e * Math.sin(2 * M * RAD));
  const utcMin = tid.getUTCHours() * 60 + tid.getUTCMinutes() + tid.getUTCSeconds() / 60;
  const soltid = (utcMin + tidsjevning + 4 * lng + 1440) % 1440;
  let timevinkel = soltid / 4 - 180;
  if (timevinkel < -180) timevinkel += 360;
  const cosZen =
    Math.sin(lat * RAD) * Math.sin(dekl * RAD) + Math.cos(lat * RAD) * Math.cos(dekl * RAD) * Math.cos(timevinkel * RAD);
  const zen = Math.acos(Math.min(1, Math.max(-1, cosZen))) / RAD;
  let asimut =
    Math.acos(
      Math.min(1, Math.max(-1, (Math.sin(lat * RAD) * Math.cos(zen * RAD) - Math.sin(dekl * RAD)) / (Math.cos(lat * RAD) * Math.sin(zen * RAD)))),
    ) / RAD;
  asimut = timevinkel > 0 ? (asimut + 180) % 360 : (540 - asimut) % 360;
  return { asimut, hoyde: 90 - zen };
}

/** Første gang sola går under horisonten etter «fra», innen et døgn; null ved midnattssol */
export function solnedgang(fra: Date, lat: number, lng: number): Date | null {
  let forrige = solposisjon(fra, lat, lng).hoyde;
  for (let m = 5; m <= 24 * 60; m += 5) {
    const t = new Date(fra.getTime() + m * 60000);
    const h = solposisjon(t, lat, lng).hoyde;
    if (forrige > -0.83 && h <= -0.83) return t;
    forrige = h;
  }
  return null;
}
