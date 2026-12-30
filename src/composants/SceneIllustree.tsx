// Illustration du lieu et, à sa droite, les PNJ montrés : même mise en page chez les joueurs et dans l'aperçu du MJ.
// Les tailles suivent le cadre (cqw, cqh), pas la fenêtre.
import { useImages } from '../etat/images';
import type { VueJoueurs } from '../services/diffusion';

export function SceneIllustree({ packId, url, pnj = [], lecture }: { packId?: string; url?: string; pnj?: VueJoueurs['pnj']; lecture?: number }) {
  const images = useImages(packId, pnj.map((q) => q.image), lecture);
  return (
    <div className={`scene-illustree ${pnj.length ? 'avec-pnj' : ''} ${url ? '' : 'sans-lieu'}`}>
      {/* L'illustration entière est toujours visible ; le fond reprend la même image floutée pour éviter les bandes noires. */}
      {url && <><img className="scene-fond" src={url} alt="" aria-hidden /><img className="scene-lieu" data-pointeur src={url} alt="" /></>}
      {pnj.length > 0 && (
        <div className={`scene-pnj n${pnj.length}`}>
          {pnj.map((q) => <figure key={q.image}>{images[q.image] && <img src={images[q.image]} alt={q.nom ?? 'Personnage inconnu'} />}{q.nom && <figcaption>{q.nom}</figcaption>}</figure>)}
        </div>
      )}
    </div>
  );
}
