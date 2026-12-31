// Bourse commune : gains et dépenses d'un montant libre, notés au journal.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { groupePresent, mouvementBourse, valeurBourse, type Piece } from '../../../services/partie';

const PIECES: [Piece, string][] = [['po', 'or'], ['pa', 'argent'], ['pc', 'cuivre']];
const nombre = (n: number) => n.toLocaleString('fr-BE', { maximumFractionDigits: 1 });

export function PanneauBourse({ ajouter }: { ajouter: () => void }) {
  const { partie, maj } = useMagasin();
  const [montant, setMontant] = useState('');
  const [piece, setPiece] = useState<Piece>('po');
  if (!partie) return null;
  const n = parseInt(montant, 10) || 0;
  const bouger = (signe: 1 | -1) => { if (n > 0) { maj((_, p) => mouvementBourse(p, piece, signe * n)); setMontant(''); } };
  const total = valeurBourse(partie.bourse);
  const taille = groupePresent(partie).length;
  return (
    <section className="carte suivi-bandeau">
      <h2 className="t">Argent</h2>
      <div className="suivi-pieces">
        {PIECES.map(([k, metal]) => <div key={k} title={`Pièces ${metal === 'or' || metal === 'argent' ? 'd’' : 'de '}${metal}`}><i className={`piece ${metal}`} /><span className="n">{partie.bourse[k]}</span><span className="doux">{k}</span></div>)}
        <span className="petit doux">Vaut {nombre(total)} po{taille > 1 && total > 0 && <>, soit {nombre(total / taille)} po chacun</>}</span>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); bouger(1); }}>
        <input className="champ" style={{ width: 92 }} inputMode="numeric" placeholder="Montant" value={montant} onChange={(e) => setMontant(e.target.value.replace(/\D/g, ''))} aria-label="Montant" />
        <select className="champ" style={{ width: 66 }} value={piece} onChange={(e) => setPiece(e.target.value as Piece)} aria-label="Type de pièces">
          {PIECES.map(([k]) => <option key={k}>{k}</option>)}
        </select>
        <button className="btn petit" type="submit" disabled={!n}>Gagner</button>
        <button className="btn petit" type="button" disabled={!n || n > partie.bourse[piece]} title={n > partie.bourse[piece] ? `Il n’y a que ${partie.bourse[piece]} ${piece} dans la bourse` : undefined} onClick={() => bouger(-1)}>Dépenser</button>
      </form>
      <button className="btn petit contour-or" onClick={ajouter}>+ Ajouter un objet</button>
    </section>
  );
}
