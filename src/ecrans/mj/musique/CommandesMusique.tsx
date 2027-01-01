// Lecture, choix de la musique et volume : dans l'en-tête d'une étape, et dans la barre d'icônes pendant un combat.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { lancer, useLecteur, useMusiques } from '../../../etat/musiques';
import { NOMS_TYPES, choixMusiques, estListe } from '../../../services/ambiances';
import { audio } from '../../../services/audio';

/** Le choix affiché est ce qui joue ; en pause, c'est ce que Lecture lancera (d'abord la musique par défaut). */
function useCommandes(sceneId: string, enCombat: boolean) {
  const lecteur = useLecteur();
  const ambiances = useMagasin((s) => s.ambiances);
  const musiques = useMusiques((s) => s.musiques);
  const [voulu, setVoulu] = useState<string>();
  const choix = choixMusiques(ambiances, sceneId, musiques, enCombat);
  const joue = lecteur.enLecture ? (lecteur.type === 'specifique' ? lecteur.id : lecteur.type) : null;
  const valeur = joue ?? (voulu && choix.includes(voulu) ? voulu : choix[0]);
  const nom = (v: string) => (estListe(v) ? NOMS_TYPES[v] : musiques.find((m) => m.id === v)?.titre ?? lecteur.titre);
  const vide = (v: string) => estListe(v) && !musiques.some((m) => m.type === v);
  return {
    lecteur, valeur, nom, pret: lecteur.enLecture || !vide(valeur),
    titre: lecteur.enLecture ? `Pause : ${lecteur.titre}` : vide(valeur) ? `Aucun morceau dans « ${nom(valeur)} » : ajoute-le dans « Musiques et illustrations »` : `Lecture : ${nom(valeur)}`,
    basculer: () => { if (lecteur.enLecture) { setVoulu(joue ?? undefined); void audio.pause(); } else lancer(valeur); },
    liste: (
      <select value={valeur} aria-label="Choisir la musique" title="Choisir la musique" onChange={(e) => { setVoulu(e.target.value); lancer(e.target.value); }}>
        {joue && !choix.includes(joue) && <option value={joue}>{nom(joue)}</option>}
        {choix.map((v, i) => <option key={v} value={v} disabled={vide(v)}>{nom(v)}{vide(v) ? ' (aucun morceau)' : i === 0 ? ' (par défaut)' : ''}</option>)}
      </select>
    ),
  };
}

export function MusiqueEtape({ sceneId }: { sceneId: string }) {
  const { lecteur, pret, titre, basculer, liste } = useCommandes(sceneId, false);
  return (
    <span className="lecteur" role="group" aria-label="Musique">
      <button className="btn petit" disabled={!pret} aria-label={lecteur.enLecture ? 'Pause' : 'Lecture'} title={titre} onClick={basculer}>{lecteur.enLecture ? '❚❚' : '▶'}</button>
      {liste}
      <input type="range" min={0} max={1} step={0.05} value={lecteur.volume} aria-label="Volume" title="Volume" onChange={(ev) => audio.volume(Number(ev.target.value))} />
    </span>
  );
}

export function MusiqueCombat({ sceneId }: { sceneId: string }) {
  const { lecteur, valeur, nom, pret, titre, basculer, liste } = useCommandes(sceneId, true);
  return (
    <>
      <button type="button" className={`barre-icone combat-musique ${lecteur.enLecture ? 'joue' : ''}`} disabled={!pret} aria-pressed={lecteur.enLecture} aria-label={titre} onClick={basculer}>
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="13" cy="13" r="11.5" />{lecteur.enLecture ? <rect x="9" y="9" width="8" height="8" rx="1" fill="currentColor" stroke="none" /> : <path d="M10.5 8v10l8-5z" fill="currentColor" stroke="none" />}
        </svg>
      </button>
      {/* Barre étroite : le nom du choix, avec la vraie liste posée par-dessus, invisible. */}
      <span className="combat-choix"><span>{estListe(valeur) ? nom(valeur) : 'Du lieu'}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>{liste}</span>
      <input type="range" className="volume-debout" min={0} max={1} step={0.05} value={lecteur.volume} aria-label="Volume" title={`Volume : ${Math.round(lecteur.volume * 100)} %`}
        onChange={(e) => audio.volume(Number(e.target.value))} />
    </>
  );
}
