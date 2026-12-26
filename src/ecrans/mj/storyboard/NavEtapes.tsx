// Navigation entre étapes : précédente, suivante, ou retour à l'étape en cours. Changer d'étape applique son illustration
// sur l'écran des joueurs et, si de la musique joue et que l'étape en prévoit une, change de morceau.
import { useMagasin } from '../../../etat/magasin';
import { jouerMusique } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import { allerEtape, ordreEtapes, sceneEnCours } from '../../../services/partie';
import { nomEtape } from '../../../services/etapes';

export function NavEtapes() {
  const { aventure, partie, maj } = useMagasin();
  if (!aventure || !partie) return null;
  // Sans étape en cours (ex. combat terminé : l'étape est « Terminée »), on part de l'étape affichée.
  const enCours = sceneEnCours(partie) ?? partie.sceneCourante;
  const aller = (id: string) => {
    maj((av, p) => allerEtape(av, p, id));
    const morceau = partie.musiques?.[id]?.ambiance;
    if (morceau && audio.etat().enLecture) jouerMusique(morceau);
  };
  const ordre = ordreEtapes(aventure);
  const i = ordre.indexOf(enCours);
  if (partie.sceneCourante !== enCours) return <button className="btn" title={`${nomEtape(aventure, enCours)} (illustration et musique)`} onClick={() => aller(enCours)}>Revenir à l’étape en cours</button>;
  return (
    <>
      {i > 0 && <button className="btn" title={nomEtape(aventure, ordre[i - 1])} onClick={() => aller(ordre[i - 1])}>‹ Précédente</button>}
      {i < ordre.length - 1 && <button className="btn contour-or" title={nomEtape(aventure, ordre[i + 1])} onClick={() => aller(ordre[i + 1])}>Suivante ›</button>}
    </>
  );
}
