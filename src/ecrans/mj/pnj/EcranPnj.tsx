// Fiches PNJ : statut, description, ce que les joueurs savent, dialogues et notes.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { ImagePack } from '../../../composants/ImagePack';
import { Md } from '../../../composants/Md';
import type { StatutPnj } from '../../../modele/pack';
import { basculerInfoPnj, changerStatutPnj } from '../../../services/partie';

export const LIBELLE_PNJ: Record<StatutPnj, string> = {
  inconnu: 'Inconnu', rencontre: 'Rencontré', allie: 'Allié', captif: 'Captif', hostile: 'Hostile', 'en-fuite': 'En fuite', mort: 'Mort',
};
const COULEUR_PNJ: Partial<Record<StatutPnj, string>> = { allie: 'var(--soin)', hostile: 'var(--danger)', captif: 'var(--alerte)', mort: 'var(--danger)' };

function initiales(nom: string) { return nom.split(/\s+/).slice(0, 2).map((m) => m[0]).join('').toUpperCase(); }

export function EcranPnj() {
  const { aventure, partie, maj, pnjSel, aller } = useMagasin();
  const [filtre, setFiltre] = useState('');
  if (!aventure || !partie) return null;
  const liste = aventure.pnj.filter((p) => `${p.nom} ${p.titre}`.toLowerCase().includes(filtre.toLowerCase()));
  const pnj = aventure.pnj.find((p) => p.id === pnjSel) ?? aventure.pnj[0];
  if (!pnj) return <main className="principal"><div className="vide">Aucun PNJ dans ce pack.</div></main>;
  const ep = partie.pnj[pnj.id] ?? { statut: pnj.statutInitial, infos: {}, notes: '' };
  const scenes = aventure.scenes.filter((s) => s.pnj.includes(pnj.id));
  const dialogues = aventure.scenes.flatMap((s) => s.dialogues.filter((d) => d.pnj === pnj.id).map((d) => ({ ...d, scene: s })));
  const heure = (t: number) => `Séance ${partie.journal.find((j) => Math.abs(j.heure - t) < 1000)?.seance ?? partie.seances.length} · ${new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' })}`;

  return (
    <>
      <div style={{ flex: '0 0 260px', borderRight: '1px solid var(--bordure)', padding: 16, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
        <h1 className="t" style={{ fontSize: 24 }}>PNJ</h1>
        <input className="champ" placeholder="Rechercher…" value={filtre} onChange={(e) => setFiltre(e.target.value)} aria-label="Rechercher un PNJ" />
        {liste.map((p) => {
          const st = partie.pnj[p.id]?.statut ?? p.statutInitial;
          const sel = p.id === pnj.id;
          return (
            <button key={p.id} onClick={() => aller('pnj', { pnj: p.id })} className="ligne"
              style={{ gap: 10, padding: 8, borderRadius: 12, border: `1px solid ${sel ? 'var(--or)' : 'transparent'}`, background: sel ? 'var(--creux)' : 'transparent', textAlign: 'left', flexWrap: 'nowrap' }}>
              <span style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--creux)', border: '1px solid var(--bordure-ctrl)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, flex: '0 0 36px' }}>{initiales(p.nom)}</span>
              <span style={{ display: 'flex', flexDirection: 'column' }}><strong className="petit">{p.nom}</strong><span className="petit" style={{ color: COULEUR_PNJ[st] ?? 'var(--encre-douce)' }}>{LIBELLE_PNJ[st]}</span></span>
            </button>
          );
        })}
      </div>
      <main className="principal">
        <div className="ligne" style={{ alignItems: 'flex-start', gap: 20, flexWrap: 'nowrap' }}>
          {/* « auto 3 / 4 » : le portrait garde ses proportions (jamais rogné), le cadre vide reste en 3:4. */}
          <ImagePack packId={aventure.id} chemin={pnj.portrait} alt={`Portrait de ${pnj.nom}`} vide="Pas de portrait" style={{ width: 180, aspectRatio: 'auto 3 / 4', flex: '0 0 180px' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pnj.identite && <div className="lab">{pnj.identite}</div>}
            <h1 className="t" style={{ margin: 0 }}>{pnj.nom}</h1>
            {pnj.titre && <span className="doux">{pnj.titre}</span>}
            <div className="lab">Statut</div>
            <div className="ligne" style={{ gap: 8 }}>
              {(Object.keys(LIBELLE_PNJ) as StatutPnj[]).map((s) => (
                <button key={s} className="puce" aria-pressed={ep.statut === s} onClick={() => maj((_, p) => changerStatutPnj(p, pnj.id, s))}>{LIBELLE_PNJ[s]}</button>
              ))}
            </div>
            {scenes.length > 0 && <span className="petit doux">Apparaît : {scenes.map((s) => s.numero !== undefined ? `zone ${s.numero}` : s.titre).join(', ')}</span>}
          </div>
        </div>
        <div className="grille2">
          <section className="carte">
            <h2 className="t">Description</h2>
            {pnj.description ? <Md texte={pnj.description} /> : <span className="doux">—</span>}
            {pnj.personnalite.length > 0 && <><h3 className="t">Personnalité et objectifs</h3><ul style={{ margin: 0, paddingLeft: 20 }}>{pnj.personnalite.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
          </section>
          <section className="carte">
            <h2 className="t">Ce que les joueurs savent</h2>
            {pnj.infos.length === 0 && <span className="doux">Rien à révéler.</span>}
            {pnj.infos.map((inf) => (
              <label key={inf.id} className="coche">
                <input type="checkbox" checked={!!ep.infos[inf.id]} onChange={() => maj((_, p) => basculerInfoPnj(p, pnj.id, inf.id))} />
                <span><span className="petit">{inf.texte}</span><br /><span className="petit doux">{ep.infos[inf.id] ? heure(ep.infos[inf.id]) : 'Pas encore révélé'}</span></span>
              </label>
            ))}
          </section>
        </div>
        {dialogues.length > 0 && (
          <section className="carte">
            <h2 className="t">Dialogues clefs</h2>
            <div className="grille2">
              {dialogues.map((d, i) => <div key={i} className="tuile"><span className="t" style={{ fontSize: 16 }}>« {d.texte} »</span><div className="petit doux">{d.quand ?? d.scene.titre}</div></div>)}
            </div>
          </section>
        )}
        <section className="carte">
          <h2 className="t">Notes MJ</h2>
          <textarea className="champ" value={ep.notes} placeholder="Ce que ce PNJ pense du groupe, promesses faites…"
            onChange={(e) => { const v = e.target.value; maj((_, p) => ({ ...p, pnj: { ...p.pnj, [pnj.id]: { ...(p.pnj[pnj.id] ?? ep), notes: v } } })); }} />
        </section>
      </main>
    </>
  );
}
