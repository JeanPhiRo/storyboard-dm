// Journal de séance. Les PX se gèrent dans « Quêtes », la bourse et les objets dans « Inventaire ».
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { TypeEntree } from '../../../modele/partie';
import { journaliser, nouvelleSeance } from '../../../services/partie';

const FILTRES: [TypeEntree | 'tout', string][] = [['tout', 'Tout'], ['evenement', 'Événements'], ['combat', 'Combats'], ['px', 'PX'], ['tresor', 'Trésors'], ['note', 'Notes']];
const COULEUR: Record<TypeEntree, string> = { evenement: 'var(--arcane)', combat: 'var(--danger)', px: 'var(--or)', tresor: 'var(--alerte)', note: 'var(--encre-douce)' };
const LIBELLE: Record<TypeEntree, string> = { evenement: 'Événement', combat: 'Combat', px: 'PX', tresor: 'Trésor', note: 'Note' };

export function EcranJournal() {
  const { partie, maj, exporter, exportEnCours } = useMagasin();
  const [filtre, setFiltre] = useState<TypeEntree | 'tout'>('tout');
  const [seanceVue, setSeanceVue] = useState<number | null>(null);
  const [note, setNote] = useState('');
  if (!partie) return null;
  const numero = seanceVue ?? partie.seances[partie.seances.length - 1].numero;
  const seance = partie.seances.find((s) => s.numero === numero)!;
  const entrees = partie.journal.filter((e) => e.seance === numero && (filtre === 'tout' || e.type === filtre)).sort((a, b) => b.heure - a.heure);

  return (
    <>
      <div style={{ flex: '0 0 220px', borderRight: '1px solid var(--bordure)', padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button className="btn or" disabled={exportEnCours} onClick={() => { void exporter(); maj((_, p) => nouvelleSeance(p)); setSeanceVue(null); }}>Clore la séance et exporter</button>
        <div className="lab" style={{ marginTop: 8 }}>Séances</div>
        {[...partie.seances].reverse().map((s) => (
          <button key={s.id} onClick={() => setSeanceVue(s.numero)} style={{ textAlign: 'left', padding: 10, borderRadius: 12, border: `1px solid ${s.numero === numero ? 'var(--or)' : 'var(--bordure)'}`, background: s.numero === numero ? 'var(--creux)' : 'transparent' }}>
            <strong className="petit">Séance {s.numero}{!s.fin ? ' · en cours' : ''}</strong><br />
            <span className="petit doux">{new Date(s.debut).toLocaleDateString('fr-BE')} · {s.presents.length} présents</span>
          </button>
        ))}
      </div>
      <main className="principal">
        <div className="ligne fin">
          <div style={{ flex: '1 1 260px' }}><div className="lab">Séance {numero} · {new Date(seance.debut).toLocaleString('fr-BE', { dateStyle: 'long', timeStyle: 'short' })}</div><h1 className="t">Journal de séance</h1></div>
          <div className="ligne" style={{ gap: 6 }}>{FILTRES.map(([f, l]) => <button key={f} className="puce" aria-pressed={filtre === f} onClick={() => setFiltre(f)}>{l}</button>)}</div>
        </div>
        <section className="carte" style={{ gap: 0 }}>
          {entrees.length === 0 && <div className="vide">Rien encore. Les événements cochés, combats, PX et trésors s’ajoutent ici tout seuls.</div>}
          {entrees.map((e) => (
            <div key={e.id} className="ligne" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', padding: '10px 0', borderBottom: '1px solid var(--bordure)', gap: 14 }}>
              <span className="n petit doux" style={{ width: 44 }}>{new Date(e.heure).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' })}</span>
              <span className="pastille" style={{ color: COULEUR[e.type], minWidth: 86, justifyContent: 'center' }}>{LIBELLE[e.type]}</span>
              <span style={{ flex: 1 }}>{e.texte}</span>
            </div>
          ))}
          <form className="ligne" style={{ flexWrap: 'nowrap', paddingTop: 12 }} onSubmit={(ev) => { ev.preventDefault(); if (note.trim()) { maj((_, p) => journaliser(p, 'note', note.trim())); setNote(''); } }}>
            <input className="champ" placeholder="Ajouter une note au journal…" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
            <button className="btn" type="submit">Ajouter</button>
          </form>
        </section>
      </main>
    </>
  );
}
