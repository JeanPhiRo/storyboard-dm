// En-tête d'une étape : image, titre, statut, et le bouton qui montre l'illustration aux joueurs.
import type { ReactNode } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { autreImage, ecranEtape, ecranPour, etapeAffichee, montreSaCarte } from '../../../services/partie';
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

/** Autres images du lieu : un bouton chacune, à côté de celui de l'illustration. */
function BoutonsAutresImages({ sceneId }: { sceneId: string }) {
  const { aventure, partie, maj } = useMagasin();
  if (!aventure || !partie) return null;
  const vue = (partie.ecran.scene ?? partie.sceneCourante) === sceneId ? autreImage(aventure, partie) : undefined;
  return aventure.scenes.find((s) => s.id === sceneId)?.autresImages?.map(({ nom, image }) => (
    <button key={image} className={`btn petit ${vue === image ? 'montree' : 'contour-or'}`} disabled={vue === image}
      title={vue === image ? 'Les joueurs la voient en ce moment' : 'Montrer cette image sur l’écran des joueurs'}
      onClick={() => maj((av, p) => ({ ...p, ecran: { ...ecranPour(av, p, 'illustration', sceneId), autre: image } }))}>
      {vue === image ? `✓ ${nom[0].toUpperCase()}${nom.slice(1)}` : `Afficher ${nom}`}
    </button>
  ));
}

export function EnteteEtape({ sceneId, surtitre, titre }: { sceneId: string; surtitre?: string; titre: ReactNode }) {
  return (
    <div className="haut-etape">
      <div className="haut-etape-titre">
        <Miniature sceneId={sceneId} />
        <div><div className="lab">{surtitre}</div><h1 className="t">{titre}</h1></div>
      </div>
      <div className="haut-etape-commandes">
        <StatutsEtape sceneId={sceneId} />
        <BoutonIllustration sceneId={sceneId} />
        <BoutonsAutresImages sceneId={sceneId} />
      </div>
    </div>
  );
}
