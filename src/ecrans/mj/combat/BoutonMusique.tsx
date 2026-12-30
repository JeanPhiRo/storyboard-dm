// Barre d'icônes du combat : démarre ou arrête la musique de combat de la scène, et règle le volume (le même que dans le storyboard). Sans musique prévue, propose d'en choisir une.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { jouerMusique, useLecteur, useMusiques } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import { choisir } from '../../../services/ambiances';
import { Fenetre } from '../../../composants/Fenetre';

export function BoutonMusique({ sceneId }: { sceneId: string }) {
  const ambiances = useMagasin((s) => s.ambiances);
  const musiques = useMusiques((s) => s.musiques);
  const lecteur = useLecteur();
  const [choix, setChoix] = useState(false);
  const morceau = musiques.find((m) => m.id === ambiances[sceneId]?.combat);
  const joue = !!morceau && lecteur.id === morceau.id && lecteur.enLecture;
  const titre = !morceau ? 'Aucune musique de combat prévue pour cette scène : cliquer pour en choisir une'
    : joue ? `Arrêter « ${morceau.titre} »` : `Démarrer « ${morceau.titre} »`;
  return (
    <>
      <button type="button" className={`barre-icone combat-musique ${joue ? 'joue' : ''}`} aria-pressed={joue} aria-label={titre}
        onClick={() => { if (!morceau) setChoix(true); else if (joue) void audio.pause(); else jouerMusique(morceau.id); }}>
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="13" cy="13" r="11.5" />{joue ? <rect x="9" y="9" width="8" height="8" rx="1" fill="currentColor" stroke="none" /> : <path d="M10.5 8v10l8-5z" fill="currentColor" stroke="none" />}
        </svg>
      </button>
      <input type="range" className="volume-debout" min={0} max={1} step={0.05} value={lecteur.volume} aria-label="Volume" title={`Volume : ${Math.round(lecteur.volume * 100)} %`}
        onChange={(e) => audio.volume(Number(e.target.value))} />
      {choix && <ChoixMusique sceneId={sceneId} fermer={() => setChoix(false)} />}
    </>
  );
}

function ChoixMusique({ sceneId, fermer }: { sceneId: string; fermer: () => void }) {
  const { changerAmbiances, aller } = useMagasin();
  const musiques = useMusiques((s) => s.musiques).filter((m) => m.type === 'combat');
  const [id, setId] = useState(musiques[0]?.id ?? '');
  if (musiques.length === 0) {
    return (
      <Fenetre titre="Musique de combat" action="Ouvrir l’écran Musiques" fermer={fermer} valider={() => { fermer(); aller('musique'); }}>
        <p>Ta bibliothèque ne contient aucune musique de combat. Ajoute d’abord un morceau dans l’écran Musiques et illustrations : ton combat reste en cours.</p>
      </Fenetre>
    );
  }
  return (
    <Fenetre titre="Musique de combat" action="Choisir et démarrer" bloquee={!id} fermer={fermer} valider={() => {
      changerAmbiances((a) => choisir(a, [sceneId], 'combat', id));
      jouerMusique(id);
      fermer();
    }}>
      <label><span className="lab">Morceau</span>
        <select className="champ" value={id} onChange={(e) => setId(e.target.value)}>{musiques.map((m) => <option key={m.id} value={m.id}>{m.titre}</option>)}</select></label>
      <p className="petit doux">Ce morceau restera associé à cette scène, dans toutes tes parties de cette aventure.</p>
    </Fenetre>
  );
}
