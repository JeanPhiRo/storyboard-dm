// Démarre ou arrête la musique de combat de la scène. Sans musique prévue, propose d'en choisir une.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { jouerMusique, useLecteur, useMusiques } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import { Fenetre } from '../../../composants/Fenetre';

export function BoutonMusique({ sceneId }: { sceneId: string }) {
  const { partie } = useMagasin();
  const musiques = useMusiques((s) => s.musiques);
  const lecteur = useLecteur();
  const [choix, setChoix] = useState(false);
  const morceau = musiques.find((m) => m.id === partie?.musiques?.[sceneId]?.combat);
  const joue = !!morceau && lecteur.id === morceau.id && lecteur.enLecture;
  const titre = !morceau ? 'Aucune musique de combat prévue pour cette scène : cliquer pour en choisir une'
    : joue ? `Arrêter « ${morceau.titre} »` : `Démarrer « ${morceau.titre} »`;
  return (
    <>
      <button type="button" className={`btn combat-musique ${joue ? 'contour-or' : ''}`} aria-pressed={joue} aria-label={titre} title={titre}
        onClick={() => { if (!morceau) setChoix(true); else if (joue) void audio.pause(); else jouerMusique(morceau.id); }}>
        <span aria-hidden="true">{joue ? '■' : '▶'}</span><span className="note" aria-hidden="true">♪</span><span className="mot">{joue ? 'Arrêter' : 'Musique'}</span>
      </button>
      {choix && <ChoixMusique sceneId={sceneId} fermer={() => setChoix(false)} />}
    </>
  );
}

function ChoixMusique({ sceneId, fermer }: { sceneId: string; fermer: () => void }) {
  const { maj, aller } = useMagasin();
  const musiques = useMusiques((s) => s.musiques).filter((m) => m.type === 'combat');
  const [id, setId] = useState(musiques[0]?.id ?? '');
  if (musiques.length === 0) {
    return (
      <Fenetre titre="Musique de combat" action="Ouvrir l’écran Musique" fermer={fermer} valider={() => { fermer(); aller('musique'); }}>
        <p>Ta bibliothèque ne contient aucune musique de combat. Ajoute d’abord un morceau dans l’écran Musique : ton combat reste en cours.</p>
      </Fenetre>
    );
  }
  return (
    <Fenetre titre="Musique de combat" action="Choisir et démarrer" bloquee={!id} fermer={fermer} valider={() => {
      maj((_, p) => ({ ...p, musiques: { ...p.musiques, [sceneId]: { ...p.musiques?.[sceneId], combat: id } } }));
      jouerMusique(id);
      fermer();
    }}>
      <label><span className="lab">Morceau</span>
        <select className="champ" value={id} onChange={(e) => setId(e.target.value)}>{musiques.map((m) => <option key={m.id} value={m.id}>{m.titre}</option>)}</select></label>
      <p className="petit doux">Ce morceau restera associé à cette scène pour les prochains combats.</p>
    </Fenetre>
  );
}
