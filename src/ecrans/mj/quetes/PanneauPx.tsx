// Niveau du groupe et chemin restant jusqu'au suivant.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { donnerPx } from '../../../services/gains';
import { niveauPourPx, prochainSeuil, SEUILS_PX } from '../../../services/partie';

export function PanneauPx() {
  const { partie, maj } = useMagasin();
  const [px, setPx] = useState('');
  const [motif, setMotif] = useState('');
  if (!partie) return null;
  const niveau = niveauPourPx(partie.px);
  const seuil = prochainSeuil(partie.px);
  const base = SEUILS_PX[niveau - 1];
  const pct = seuil ? ((partie.px - base) / (seuil - base)) * 100 : 100;
  return (
    <section className="carte suivi-bandeau">
      <h2 className="t">Expérience</h2>
      <div className="suivi-px">
        <span className="n suivi-niveau">Niv. {niveau}</span>
        <div>
          <div className="ligne petit" style={{ gap: 8 }}>
            <span><strong>{partie.px}</strong>{seuil ? ` / ${seuil}` : ''} PX par personnage</span>
            <span className="espace" />
            <span className="doux">{seuil ? `encore ${seuil - partie.px} avant le niveau ${niveau + 1}` : 'niveau maximum'}</span>
          </div>
          <div className="jauge"><span style={{ width: `${pct}%`, background: 'var(--or)' }} /></div>
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); const n = parseInt(px, 10); if (n > 0) { maj((_, p) => donnerPx(p, n, motif)); setPx(''); setMotif(''); } }}>
        <input className="champ" style={{ width: 110 }} inputMode="numeric" placeholder="PX par perso" value={px} onChange={(e) => setPx(e.target.value.replace(/\D/g, ''))} aria-label="PX à ajouter à chaque personnage" />
        <input className="champ" style={{ width: 170 }} placeholder="Motif (facultatif)" value={motif} onChange={(e) => setMotif(e.target.value)} aria-label="Motif des PX" />
        <button className="btn petit" type="submit" disabled={!parseInt(px, 10)}>Ajouter</button>
      </form>
    </section>
  );
}
