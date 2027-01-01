// Miniature de l'illustration d'une étape, à gauche de son titre.
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { illustrationPour, montreSaCarte } from '../../../services/partie';

/** Miniature de l'illustration de l'étape (ou, à défaut, de celle que verront les joueurs). */
export function Miniature({ sceneId }: { sceneId: string }) {
  const { aventure, partie } = useMagasin();
  const source = aventure && partie ? illustrationPour(aventure, partie, sceneId) : sceneId;
  const s = aventure?.scenes.find((x) => x.id === source);
  const image = source === 'intro' ? aventure?.chapitres[0]?.illustration : s?.illustration;
  const url = useImage(aventure?.id, image);
  const reprise = source !== sceneId;
  // Les joueurs voient la carte : pas de vignette d'un autre lieu.
  if (aventure && partie && montreSaCarte(aventure, partie, sceneId)) return null;
  return (
    <div className={`miniature ${reprise ? 'reprise' : ''}`} title={reprise ? 'Pas d’illustration propre : les joueurs voient celle de l’étape précédente' : 'Illustration de l’étape'}>
      {url && <img src={url} alt="" />}
      {reprise && <span className="badge">reprise</span>}
    </div>
  );
}
