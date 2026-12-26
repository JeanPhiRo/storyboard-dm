// Journal de séance, PX, bourse commune et inventaire du groupe.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { TypeEntree } from '../../../modele/partie';
import { ajouterPx, journaliser, niveauPourPx, nouvelId, nouvelleSeance, prochainSeuil, SEUILS_PX, totalPx } from '../../../services/partie';

const FILTRES: [TypeEntree | 'tout', string][] = [['tout', 'Tout'], ['evenement', 'Événements'], ['combat', 'Combats'], ['px', 'PX'], ['tresor', 'Trésors'], ['note', 'Notes']];
const COULEUR: Record<TypeEntree, string> = { evenement: 'var(--arcane)', combat: 'var(--danger)', px: 'var(--or)', tresor: 'var(--alerte)', note: 'var(--encre-douce)' };
const LIBELLE: Record<TypeEntree, string> = { evenement: 'Événement', combat: 'Combat', px: 'PX', tresor: 'Trésor', note: 'Note' };

export function EcranJournal() {
  const { partie, maj, exporter } = useMagasin();
  const [filtre, setFiltre] = useState<TypeEntree | 'tout'>('tout');
  const [seanceVue, setSeanceVue] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [px, setPx] = useState('');
  const [objet, setObjet] = useState('');
  if (!partie) return null;
  const numero = seanceVue ?? partie.seances[partie.seances.length - 1].numero;
  const seance = partie.seances.find((s) => s.numero === numero)!;
  const entrees = partie.journal.filter((e) => e.seance === numero && (filtre === 'tout' || e.type === filtre)).sort((a, b) => b.heure - a.heure);
  const seuil = prochainSeuil(partie.px);
  const base = SEUILS_PX[niveauPourPx(partie.px) - 1];
  const pct = seuil ? ((partie.px - base) / (seuil - base)) * 100 : 100;
  const monnaie = (k: 'po' | 'pa' | 'pc', d: number) => maj((_, p) => ({ ...p, bourse: { ...p.bourse, [k]: Math.max(0, p.bourse[k] + d) } }));

  return (
    <>
      <div style={{ flex: '0 0 220px', borderRight: '1px solid var(--bordure)', padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="lab">Séances</div>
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
      <aside className="cote">
        <h2 className="t">Expérience du groupe</h2>
        <div><span className="n" style={{ fontSize: 26 }}>{partie.px}</span> <span className="doux">PX par personnage · niveau {niveauPourPx(partie.px)}</span></div>
        <span className="petit doux">Total du groupe : {totalPx(partie)} PX</span>
        <div className="jauge"><span style={{ width: `${pct}%`, background: 'var(--or)' }} /></div>
        {seuil && <span className="petit doux">Niveau {niveauPourPx(partie.px) + 1} à {seuil} PX · encore {seuil - partie.px}</span>}
        <form className="ligne" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); const n = parseInt(px, 10); if (n > 0) { maj((_, p) => ajouterPx(p, n, 'attribution du MJ')); setPx(''); } }}>
          <input className="champ" inputMode="numeric" placeholder="PX par personnage" value={px} onChange={(e) => setPx(e.target.value.replace(/\D/g, ''))} aria-label="PX à ajouter" />
          <button className="btn" type="submit">+ PX</button>
        </form>
        <h2 className="t">Bourse commune</h2>
        <div className="grille3">
          {(['po', 'pa', 'pc'] as const).map((k) => (
            <div key={k} className="tuile" style={{ textAlign: 'center' }}>
              <div className="lab">{k}</div><div className="n" style={{ fontSize: 22 }}>{partie.bourse[k]}</div>
              <div className="ligne" style={{ justifyContent: 'center', gap: 4 }}><button className="btn petit" onClick={() => monnaie(k, -1)} aria-label={`Retirer 1 ${k}`}>−</button><button className="btn petit" onClick={() => monnaie(k, 1)} aria-label={`Ajouter 1 ${k}`}>+</button></div>
            </div>
          ))}
        </div>
        <h2 className="t">Inventaire du groupe</h2>
        {partie.inventaire.length === 0 && <span className="petit doux">Vide.</span>}
        {partie.inventaire.map((o) => (
          <div key={o.id} className="tuile ligne" style={{ flexWrap: 'nowrap' }}>
            <span className="petit" style={{ flex: 1 }}>{o.nom}</span>
            {o.valeurPo !== undefined && <span className="petit doux">{o.valeurPo} po</span>}
            <button className="btn petit" aria-label={`Retirer ${o.nom}`} onClick={() => maj((_, p) => ({ ...p, inventaire: p.inventaire.filter((x) => x.id !== o.id) }))}>×</button>
          </div>
        ))}
        <form className="ligne" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); if (objet.trim()) { const nom = objet.trim(); maj((_, p) => journaliser({ ...p, inventaire: [...p.inventaire, { id: nouvelId('obj'), nom, note: '' }] }, 'tresor', nom)); setObjet(''); } }}>
          <input className="champ" placeholder="Objet trouvé" value={objet} onChange={(e) => setObjet(e.target.value)} aria-label="Objet" />
          <button className="btn" type="submit">Ajouter</button>
        </form>
        <span className="espace" />
        <button className="btn or grand" onClick={() => { exporter(); maj((_, p) => nouvelleSeance(p)); setSeanceVue(null); }}>Clore la séance et exporter</button>
      </aside>
    </>
  );
}
