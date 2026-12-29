// Dans l'en-tête : étape précédente ou suivante, à partir de celle en cours, puis retour au storyboard. Changer d'étape applique son illustration
// sur l'écran des joueurs et, si de la musique joue et que l'étape en prévoit une, change de morceau.
import { useMagasin } from '../../../etat/magasin';
import { jouerMusique } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import { allerEtape, memeCarte, ordreEtapes, retourVillage, sceneEnCours } from '../../../services/partie';
import { revenirAuVillage } from '../../../services/exploration';
import { nomEtape } from '../../../services/etapes';

export function NavEtapes() {
  const { aventure, partie, page, ambiances, maj, aller: ouvrir } = useMagasin();
  if (!aventure || !partie) return null;
  // Sans étape en cours (ex. combat terminé : l'étape est « Terminée »), on part de l'étape affichée.
  const enCours = sceneEnCours(partie) ?? partie.sceneCourante;
  const aller = (id: string) => {
    maj((av, p) => allerEtape(av, p, id));
    // Sur le plateau, on y reste tant que l'étape est sur la même carte.
    if (page !== 'plateau' || !memeCarte(aventure, id, partie.sceneCourante)) ouvrir('storyboard');
    const morceau = ambiances[id]?.ambiance;
    if (morceau && audio.etat().enLecture) jouerMusique(morceau);
  };
  const quartier = retourVillage(aventure, enCours);
  if (quartier && aventure.scenes.find((s) => s.id === enCours)?.libre) return (
    <div className="entete-nav" role="group" aria-label="Changer d’étape">
      <button className="btn petit contour-or" disabled={page === 'plateau' && memeCarte(aventure, quartier, partie.sceneCourante)} title="Revenir à la carte du village" onClick={() => { maj((av, p) => revenirAuVillage(av, p, quartier)); ouvrir('plateau'); }}>Village</button>
    </div>
  );
  const ordre = ordreEtapes(aventure);
  const i = ordre.indexOf(enCours);
  // Les deux boutons restent toujours en place (grisés au bout) : on peut cliquer plusieurs fois sans viser.
  const bouton = (libelle: string, id: string | undefined, classe = '') => (
    <button className={`btn petit ${classe}`} disabled={!id} title={id && nomEtape(aventure, id)} onClick={() => id && aller(id)}>{libelle}</button>
  );
  return (
    <div className="entete-nav" role="group" aria-label="Changer d’étape">
      {bouton('‹ Précédente', ordre[i - 1])}
      {bouton('Suivante ›', ordre[i + 1], 'contour-or')}
    </div>
  );
}
