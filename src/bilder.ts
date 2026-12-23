// Bilder av steder og fortellinger. Filene ligger i public/bilder/, og hvert bilde
// har fotograf og lisens, som vises under bildet.

export type Bilde = {
  /** Filnavn i public/bilder/, f.eks. «veierland-kirke.jpg» */
  fil: string;
  /** Hvem som tok bildet */
  fotograf: string;
  /** Lisensen, f.eks. «CC BY-SA 4.0». Tom for egne bilder */
  lisens?: string;
  /** Hvor bildet er hentet fra, f.eks. siden på Wikimedia Commons */
  kilde?: string;
};

/** Bildene vises som blekktegninger i kartets stil, laget fra fotoet med
 * verktoy/tegninger/tegn_bilder.py og lagt i public/bilder/tegnet/ */
export const bildeUrl = (b: Bilde) => `${import.meta.env.BASE_URL}bilder/tegnet/${b.fil.replace(/\.\w+$/, '.webp')}`;

/** «Tegnet etter foto av Ola Nordmann · CC BY-SA 4.0». Tegningen er en bearbeidelse av fotoet. */
export const kreditt = (b: Bilde) => `Tegnet etter foto av ${b.fotograf}${b.lisens ? ` · ${b.lisens}` : ''}`;
