// Quêtes et pistes (tableau par statut) et événements clefs réalisés par les joueurs.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { StatutQuete } from '../../../modele/pack';
import { annulerEvenement, changerStatutQuete, evenementLibre, realiserEvenement } from '../../../services/partie';

const COLONNES: { statut: StatutQuete; titre: string; couleur: string }[] = [
  { statut: 'connue', titre: 'Connues', couleur: 'var(--encre-douce)' },
  { statut: 'en-cours', titre: 'En cours', couleur: 'var(--alerte)' },
  { statut: 'terminee', titre: 'Terminées', couleur: 'var(--soin)' },
  { statut: 'echouee', titre: 'Échouées', couleur: 'var(--danger)' },
];
const SUIVANT: Partial<Record<StatutQuete, [StatutQuete, string][]>> = {
  inconnue: [['connue', 'Révéler']],
  connue: [['en-cours', 'Démarrer']],
  'en-cours': [['terminee', 'Terminer'], ['echouee', 'Échouée']],
};
const PRECEDENT: Partial<Record<StatutQuete, StatutQuete>> = { connue: 'inconnue', 'en-cours': 'connue', terminee: 'en-cours', echouee: 'en-cours' };

export function EcranQuetes() {
  const { aventure, partie, maj } = useMagasin();
  const [libre, setLibre] = useState('');
  const [voirInconnues, setVoirInconnues] = useState(false);
  if (!aventure || !partie) return null;
  const statut = (id: string) => partie.quetes[id] ?? 'inconnue';
  const inconnues = aventure.quetes.filter((q) => statut(q.id) === 'inconnue');
  const carteQuete = (q: (typeof aventure.quetes)[number]) => {
    const s = statut(q.id);
    return (
      <div key={q.id} className="tuile" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <strong className="petit">{q.titre}</strong>
        {q.donneePar && <span className="petit doux">Donnée par : {q.donneePar}</span>}
        {q.recompense && <span className="petit" style={{ color: 'var(--or)' }}>{q.recompense}</span>}
        {q.description && <span className="petit doux">{q.description}</span>}
        <div className="ligne" style={{ gap: 6 }}>
          {PRECEDENT[s] && <button className="btn petit" aria-label="Revenir en arrière" onClick={() => maj((_, p) => changerStatutQuete(p, q.id, PRECEDENT[s]!))}>‹</button>}
          {SUIVANT[s]?.map(([n, l]) => <button key={n} className="btn petit" onClick={() => maj((_, p) => changerStatutQuete(p, q.id, n))}>{l}</button>)}
        </div>
      </div>
    );
  };
  return (
    <>
      <main className="principal">
        <div className="ligne fin">
          <h1 className="t" style={{ flex: 1 }}>Quêtes et pistes</h1>
          <button className="btn petit" onClick={() => setVoirInconnues(!voirInconnues)}>{inconnues.length} encore inconnues des joueurs {voirInconnues ? '▴' : '▾'}</button>
        </div>
        {voirInconnues && <div className="grille3">{inconnues.map(carteQuete)}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 12, alignItems: 'start' }}>
          {COLONNES.map((c) => {
            const qs = aventure.quetes.filter((q) => statut(q.id) === c.statut);
            return (
              <section key={c.statut} className="carte" style={{ padding: 12, gap: 8 }}>
                <div className="ligne"><span style={{ color: c.couleur }}>●</span><h2 className="t" style={{ fontSize: 17 }}>{c.titre}</h2><span className="espace" /><span className="petit doux">{qs.length}</span></div>
                {qs.map(carteQuete)}
              </section>
            );
          })}
        </div>
      </main>
      <aside className="cote">
        <h2 className="t">Événements clefs</h2>
        <span className="petit doux">Cochés pendant la séance, ils alimentent le journal et font avancer quêtes et PNJ.</span>
        {aventure.evenements.map((e) => {
          const fait = partie.evenements[e.id];
          const scene = aventure.scenes.find((s) => s.id === e.scene);
          return (
            <label key={e.id} className="coche">
              <input type="checkbox" checked={!!fait} onChange={() => maj((av, p) => (p.evenements[e.id] ? annulerEvenement(av, p, e.id) : realiserEvenement(av, p, e.id)))} />
              <span><strong className="petit">{e.libelle}</strong><br />
                <span className="petit doux">{fait ? new Date(fait).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }) : scene ? (scene.numero !== undefined ? `Zone ${scene.numero}` : scene.titre) : ''}{e.detail ? ` · ${e.detail}` : ''}</span></span>
            </label>
          );
        })}
        <div className="lab" style={{ marginTop: 8 }}>Événement libre</div>
        <form className="ligne" style={{ flexWrap: 'nowrap' }} onSubmit={(ev) => { ev.preventDefault(); if (libre.trim()) { maj((_, p) => evenementLibre(p, libre.trim())); setLibre(''); } }}>
          <input className="champ" placeholder="Ex. le roublard a volé une clé" value={libre} onChange={(e) => setLibre(e.target.value)} aria-label="Événement libre" />
          <button className="btn or" type="submit">Noter</button>
        </form>
      </aside>
    </>
  );
}
