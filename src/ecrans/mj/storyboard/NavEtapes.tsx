// Navigation entre étapes : précédente, en cours, suivante. Changer d'étape applique son illustration
// sur l'écran des joueurs et, si de la musique joue et que l'étape en prévoit une, change de morceau.
import { useMagasin } from '../../../etat/magasin';
import { jouerMusique } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import { allerEtape, ordreEtapes, sceneEnCours } from '../../../services/partie';
import type { Aventure } from '../../../modele/pack';

function nom(av: Aventure, id: string) {
  if (id === 'intro') return 'Introduction';
  const s = av.scenes.find((x) => x.id === id);
  return s ? `${s.numero !== undefined ? `${s.numero} · ` : ''}${s.titre}` : id;
}

export function NavEtapes() {
  const { aventure, partie, maj } = useMagasin();
  if (!aventure || !partie) return null;
  // Sans étape en cours (ex. combat terminé : l'étape est « Terminée »), on part de l'étape affichée.
  const enCoursReel = sceneEnCours(partie);
  const enCours = enCoursReel ?? partie.sceneCourante;
  const aller = (id: string) => {
    maj((av, p) => allerEtape(av, p, id));
    const morceau = partie.musiques?.[id]?.ambiance;
    if (morceau && audio.etat().enLecture) jouerMusique(morceau);
  };
  if (partie.sceneCourante !== enCours) {
    return (
      <div className="nav-etapes">
        <span />
        <button className="btn etape-centre" onClick={() => aller(enCours)} title="Revenir à l’étape en cours (illustration et musique)">
          <span className="lab">Étape en cours</span><span>{nom(aventure, enCours)} · y revenir</span>
        </button>
        <span />
      </div>
    );
  }
  const ordre = ordreEtapes(aventure);
  const i = ordre.indexOf(enCours);
  const prec = i > 0 ? ordre[i - 1] : undefined;
  const suiv = i >= 0 && i < ordre.length - 1 ? ordre[i + 1] : undefined;
  return (
    <div className="nav-etapes">
      {prec ? <button className="btn etape-cote" onClick={() => aller(prec)}><span className="lab">‹ Précédente</span><span>{nom(aventure, prec)}</span></button> : <span />}
      <div className="etape-centre actuelle" aria-current="step"><span className="lab">{enCoursReel ? 'Étape en cours' : 'Étape affichée'}</span><span>{nom(aventure, enCours)}</span></div>
      {suiv ? <button className="btn etape-cote droite" onClick={() => aller(suiv)}><span className="lab">Suivante ›</span><span>{nom(aventure, suiv)}</span></button> : <span />}
    </div>
  );
}
