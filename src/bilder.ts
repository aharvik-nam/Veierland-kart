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

export const bildeUrl = (b: Bilde) => `${import.meta.env.BASE_URL}bilder/${b.fil}`;

/** «Foto: Ola Nordmann · CC BY-SA 4.0» */
export const kreditt = (b: Bilde) => `Foto: ${b.fotograf}${b.lisens ? ` · ${b.lisens}` : ''}`;

const vask = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Bildet med kreditt, som HTML for kortene i kartet */
export function bildeHtml(b: Bilde, alt: string) {
  const tekst = vask(kreditt(b));
  return (
    `<figure class="bilde"><img src="${vask(bildeUrl(b))}" alt="${vask(alt)}" loading="lazy">` +
    `<figcaption>${b.kilde ? `<a href="${vask(b.kilde)}" target="_blank" rel="noreferrer">${tekst}</a>` : tekst}</figcaption></figure>`
  );
}
