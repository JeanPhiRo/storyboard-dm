// Événements clefs : ceux de l'étape en cours d'abord, puis les autres, puis ce qui est arrivé.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { Evenement } from '../../../modele/pack';
import { nomEtape } from '../../../services/etapes';
import { annulerEvenement, etapeEvenement, evenementLibre, evenementsLibres, pxEvenement, realiserEvenement, sceneEnCours } from '../../../services/partie';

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
  const autres = aFaire.filter((e) => e.scene !== etape);
  const lieu = (e: Evenement) => {
    const s = aventure.scenes.find((x) => x.id === e.scene);
    return s ? (s.numero !== undefined ? `Zone ${s.numero}` : s.titre) : '';
  };
  // Une ancienne partie n'a pas noté l'étape : on montre celle du pack, en le disant.
  const obtenu = (e: Evenement) => {
    const id = etapeEvenement(partie, e.id);
    if (id) return nomEtape(aventure, id);
    return e.scene && `Étape prévue : ${nomEtape(aventure, e.scene)}`;
  };
  const coche = (e: Evenement, avecLieu: boolean) => {
    const fait = partie.evenements[e.id];
    const px = pxEvenement(e);
    // Les PX ont leur pastille : inutile de les répéter en tête du détail.
    const detail = px ? e.detail.replace(/^\+\d+ PX( · )?/, '') : e.detail;
    const sous = (fait ? [obtenu(e), heure(fait)] : [avecLieu && lieu(e), detail]).filter(Boolean).join(' · ');
    return (
      <label key={e.id} className={`coche ${fait ? 'suivi-fait' : ''}`}>
        <input type="checkbox" checked={!!fait} onChange={() => maj((av, p) => (p.evenements[e.id] ? annulerEvenement(av, p, e.id) : realiserEvenement(av, p, e.id)))} />
        <span className="suivi-evt"><strong className="petit">{e.libelle}</strong>{sous && <span className="petit doux">{sous}</span>}</span>
        {px > 0 && <span className="pastille suivi-px-evt" title="Par personnage">+{px} PX</span>}
      </label>
    );
  };
  // Les événements du pack et ceux notés à la main, du plus récent au plus ancien.
  const arrives = [
    ...aventure.evenements.filter((e) => partie.evenements[e.id]).map((e) => ({ t: partie.evenements[e.id], el: coche(e, false) })),
    ...evenementsLibres(aventure, partie).map((e) => ({ t: e.heure, el: <div key={e.id} className="coche suivi-fait note"><span className="suivi-evt"><strong className="petit">{e.texte}</strong><span className="petit doux">{[e.scene && nomEtape(aventure, e.scene), heure(e.heure), 'noté à la main'].filter(Boolean).join(' · ')}</span></span></div> })),
  ].sort((a, b) => b.t - a.t);
  return (
    <section className="carte suivi-colonne">
      <h2 className="t">Événements clefs</h2>
      <div className="suivi-defile">
        {ici.length > 0 && <div className="suivi-groupe"><div className="lab suivi-ici">Dans cette étape</div>{ici.map((e) => coche(e, false))}</div>}
        {autres.length > 0 && <details key={etape} className="suivi-groupe" open={ici.length === 0}><summary className="lab">Autres étapes · {autres.length}</summary>{autres.map((e) => coche(e, true))}</details>}
        {arrives.length > 0 && <div className="suivi-groupe"><div className="lab">Arrivés · {arrives.length}</div>{arrives.map((a) => a.el)}</div>}
      </div>
      <form className="suivi-ajout" onSubmit={(ev) => { ev.preventDefault(); if (libre.trim()) { maj((_, p) => evenementLibre(p, libre.trim())); setLibre(''); } }}>
        <input className="champ" placeholder="Autre événement marquant" value={libre} onChange={(e) => setLibre(e.target.value)} aria-label="Autre événement marquant" />
        <button className="btn petit" type="submit" disabled={!libre.trim()}>Noter</button>
      </form>
    </section>
  );
}
