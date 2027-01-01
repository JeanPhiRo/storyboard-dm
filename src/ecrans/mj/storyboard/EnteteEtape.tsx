// En-tête d'une étape : image, titre, musique, statut, et le bouton qui montre l'illustration aux joueurs.
import type { ReactNode } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { ecranEtape, etapeAffichee, montreSaCarte } from '../../../services/partie';
import { MusiqueEtape } from '../musique/CommandesMusique';
import { Miniature } from './Miniature';
import { StatutsEtape } from './StatutsEtape';

/** Seul geste du storyboard qui change l'image des joueurs : passer d'une étape à l'autre n'y touche pas. */
function BoutonIllustration({ sceneId }: { sceneId: string }) {
  const { aventure, partie, maj } = useMagasin();
  if (!aventure || !partie) return null;
  const carte = montreSaCarte(aventure, partie, sceneId), affichee = etapeAffichee(aventure, partie, sceneId);
  return (
    <button className={`btn petit ${affichee ? 'montree' : 'contour-or'}`} disabled={affichee}
      title={affichee ? 'Les joueurs la voient en ce moment' : carte ? 'Cette étape n’a pas d’illustration : les joueurs verront sa carte' : 'La montrer sur l’écran des joueurs'}
      onClick={() => maj((av, p) => ({ ...p, ecran: ecranEtape(av, p, sceneId) }))}>
      {carte ? (affichee ? '✓ Carte affichée' : 'Afficher la carte') : affichee ? '✓ Illustration affichée' : 'Afficher l’illustration'}
    </button>
  );
}

export function EnteteEtape({ sceneId, surtitre, titre }: { sceneId: string; surtitre?: string; titre: ReactNode }) {
  return (
    <div className="haut-etape">
      <div className="haut-etape-titre">
        <Miniature sceneId={sceneId} />
        <div><div className="lab">{surtitre}</div><h1 className="t">{titre}</h1></div>
      </div>
      <div className="haut-etape-commandes">
        <MusiqueEtape key={sceneId} sceneId={sceneId} />
        <StatutsEtape sceneId={sceneId} />
        <BoutonIllustration sceneId={sceneId} />
      </div>
    </div>
  );
}
