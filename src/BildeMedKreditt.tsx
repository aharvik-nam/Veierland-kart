import { bildeUrl, kreditt, type Bilde } from './bilder';

/** Bilde med fotograf og lisens under */
export default function BildeMedKreditt({ bilde, alt }: { bilde: Bilde; alt: string }) {
  return (
    <figure className="bilde">
      <img src={bildeUrl(bilde)} alt={alt} loading="lazy" />
      <figcaption>
        {bilde.kilde ? (
          <a href={bilde.kilde} target="_blank" rel="noreferrer">
            {kreditt(bilde)}
          </a>
        ) : (
          kreditt(bilde)
        )}
      </figcaption>
    </figure>
  );
}
