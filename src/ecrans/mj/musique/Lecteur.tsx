// Mini-lecteur de l'en-tête : morceau en cours, lecture/pause, volume.
import { useEffect } from 'react';
import { audio } from '../../../services/audio';
import { useLecteur, useMusiques } from '../../../etat/musiques';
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

/** Lecture/pause et volume seuls, pour la section Musique d'une scène. */
export function CommandesLecteur() {
  const e = useLecteur();
  return (
    <span className="lecteur" style={{ padding: 0 }}>
      <button className="btn petit" disabled={!e.id} title={e.id ? `${e.enLecture ? 'Pause' : 'Lecture'} : ${e.titre}` : 'Aucun morceau chargé'} aria-label={e.enLecture ? 'Pause' : 'Lecture'}
        onClick={() => (e.enLecture ? audio.pause() : audio.reprendre())}>{e.enLecture ? '❚❚' : '▶'}</button>
      <input type="range" min={0} max={1} step={0.05} value={e.volume} aria-label="Volume" onChange={(ev) => audio.volume(Number(ev.target.value))} />
    </span>
  );
}
