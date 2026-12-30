// Mini-lecteur de l'en-tête : morceau en cours, lecture/pause, volume.
import { useEffect } from 'react';
import { audio } from '../../../services/audio';
import { jouerMusique, useLecteur, useMusiques } from '../../../etat/musiques';
import { useMagasin } from '../../../etat/magasin';

export function Lecteur() {
  const e = useLecteur();
  const aller = useMagasin((s) => s.aller);
  const charger = useMusiques((s) => s.charger);
  useEffect(() => { void charger(); }, [charger]);
  return (
    <div className="lecteur" role="group" aria-label="Musique d’ambiance">
      <button className="btn petit" disabled={!e.id} title={e.enLecture ? 'Pause' : 'Lecture'} aria-label={e.enLecture ? 'Pause' : 'Lecture'}
        onClick={() => (e.enLecture ? audio.pause() : audio.reprendre())}>{e.enLecture ? '❚❚' : '▶'}</button>
      <button className="lecteur-titre petit" onClick={() => aller('musique')} title="Ouvrir la bibliothèque musicale">
        {e.id ? e.titre : 'Musique'}
      </button>
      <input type="range" min={0} max={1} step={0.05} value={e.volume} aria-label="Volume" onChange={(ev) => audio.volume(Number(ev.target.value))} />
    </div>
  );
}

/** Lecture/pause et volume, dans l'en-tête d'une étape. Lecture lance l'ambiance choisie pour l'étape, sinon reprend le dernier morceau. */
export function CommandesLecteur({ sceneId }: { sceneId: string }) {
  const e = useLecteur();
  const choix = useMagasin((s) => s.ambiances[sceneId]?.ambiance);
  const ambiance = useMusiques((s) => s.musiques.find((m) => m.id === choix));
  const titre = e.enLecture ? e.titre : ambiance?.titre ?? e.titre;
  const pret = e.enLecture || !!ambiance || !!e.id;
  return (
    <span className="lecteur" role="group" aria-label="Musique">
      <button className="btn petit" disabled={!pret} aria-label={e.enLecture ? 'Pause' : 'Lecture'}
        title={pret ? `${e.enLecture ? 'Pause' : 'Lecture'} : ${titre}` : 'Pas de musique pour cette étape : choisis-la dans « Musiques et illustrations »'}
        onClick={() => { if (e.enLecture) void audio.pause(); else if (ambiance) jouerMusique(ambiance.id); else void audio.reprendre(); }}>{e.enLecture ? '❚❚' : '▶'}</button>
      <input type="range" min={0} max={1} step={0.05} value={e.volume} aria-label="Volume" title="Volume" onChange={(ev) => audio.volume(Number(ev.target.value))} />
    </span>
  );
}
