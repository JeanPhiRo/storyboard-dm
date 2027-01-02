// Événements clefs : ce qui est arrivé, puis l'étape en cours, puis la suite.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { Evenement } from '../../../modele/pack';
import { nomEtape } from '../../../services/etapes';
import { annulerEvenement, evenementLibre, evenementsLibres, pxEvenement, realiserEvenement, sceneEnCours } from '../../../services/partie';

export function ColonneEvenements() {
  const { aventure, partie, maj } = useMagasin();
  const [libre, setLibre] = useState('');
  if (!aventure || !partie) return null;
  // L'heure suffit pour la séance en cours ; pour les précédentes, on dit laquelle.
  const heure = (t: number) => {
    const h = new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });
    const s = [...partie.seances].reverse().find((x) => x.debut <= t);
    return s && s !== partie.seances[partie.seances.length - 1] ? `Séance ${s.numero}, ${h}` : h;
  };
  const etape = sceneEnCours(partie) ?? partie.sceneCourante;
  const aFaire = aventure.evenements.filter((e) => !partie.evenements[e.id]);
  const ici = aFaire.filter((e) => e.scene === etape);
  const passee = (e: Evenement) => ['visitee', 'videe'].includes(partie.scenes[e.scene ?? '']?.statut ?? '');
  const manques = aFaire.filter((e) => e.scene !== etape && passee(e));
  const suite = aFaire.filter((e) => e.scene !== etape && !passee(e));
  const lieu = (e: Evenement) => {
    const s = aventure.scenes.find((x) => x.id === e.scene);
    return s ? (s.numero !== undefined ? `Zone ${s.numero}` : s.titre) : '';
  };
  const coche = (e: Evenement, avecLieu: boolean) => {
    const fait = partie.evenements[e.id];
    const px = pxEvenement(e);
    // Les PX ont leur pastille : inutile de les répéter en tête du détail.
    const detail = px ? e.detail.replace(/^\+\d+ PX( · )?/, '') : e.detail;
    const sous = (fait ? [e.scene && nomEtape(aventure, e.scene), heure(fait)] : [avecLieu && lieu(e), detail]).filter(Boolean).join(' · ');
    return (
      <label key={e.id} className={`coche ${fait ? 'suivi-fait' : ''}`}>
        <input type="checkbox" checked={!!fait} onChange={() => maj((av, p) => (p.evenements[e.id] ? annulerEvenement(av, p, e.id) : realiserEvenement(av, p, e.id)))} />
        <span className="suivi-evt"><strong className="petit">{e.libelle}</strong>{sous && <span className="petit doux">{sous}</span>}</span>
        {px > 0 && <span className="pastille suivi-px-evt" title="Par personnage">+{px} PX</span>}
      </label>
    );
  };
  // Les événements du pack et ceux notés à la main, du plus ancien au plus récent.
  const arrives = [
    ...aventure.evenements.filter((e) => partie.evenements[e.id]).map((e) => ({ t: partie.evenements[e.id], el: coche(e, false) })),
    ...evenementsLibres(aventure, partie).map((e) => ({ t: e.heure, el: <div key={e.id} className="coche suivi-fait note"><span className="suivi-evt"><strong className="petit">{e.texte}</strong><span className="petit doux">{heure(e.heure)} · noté à la main</span></span></div> })),
  ].sort((a, b) => a.t - b.t);
  // « À venir » est toujours replié à l'ouverture du menu, même si l'étape n'a plus d'événement à cocher.
  // Les deux derniers suffisent en jeu : les autres se replient, pour garder l'étape en cours à l'écran.
  const anciens = arrives.slice(0, -2);
  return (
    <section className="carte suivi-colonne">
      <h2 className="t">Événements clefs</h2>
      <div className="suivi-defile">
        {arrives.length > 0 && <div className="suivi-groupe"><div className="lab">Réalisés · {arrives.length}</div>
          {anciens.length > 0 && <details className="suivi-groupe suivi-anciens"><summary className="petit doux">{anciens.length} plus ancien{anciens.length > 1 && 's'}</summary>{anciens.map((a) => a.el)}</details>}
          {arrives.slice(-2).map((a) => a.el)}</div>}
        {ici.length > 0 && <div className="suivi-groupe"><div className="lab suivi-ici">Dans cette étape</div>{ici.map((e) => coche(e, false))}</div>}
        {suite.length > 0 && <details className="suivi-groupe"><summary className="lab">À venir · {suite.length}</summary>{suite.map((e) => coche(e, true))}</details>}
        {manques.length > 0 && <details className="suivi-groupe"><summary className="lab">Pas arrivés, étapes passées · {manques.length}</summary>{manques.map((e) => coche(e, true))}</details>}
      </div>
      <form className="suivi-ajout" onSubmit={(ev) => { ev.preventDefault(); if (libre.trim()) { maj((_, p) => evenementLibre(p, libre.trim())); setLibre(''); } }}>
        <input className="champ" placeholder="Autre événement marquant" value={libre} onChange={(e) => setLibre(e.target.value)} aria-label="Autre événement marquant" />
        <button className="btn petit" type="submit" disabled={!libre.trim()}>Noter</button>
      </form>
    </section>
  );
}
