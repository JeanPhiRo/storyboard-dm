// Quêtes que ce PNJ propose, avec un bouton pour les confier au groupe. Ce que le bouton entraîne est écrit avant le clic.
import type { Aventure, Evenement, Quete, StatutQuete } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import { evenementQuiDonne, pxEvenement } from '../../../services/partie';

const LIBELLE: Record<StatutQuete, string> = { inconnue: 'Cachée', connue: 'Connue', 'en-cours': 'En cours', terminee: 'Terminée', echouee: 'Échouée' };
const COULEUR: Partial<Record<StatutQuete, string>> = { 'en-cours': 'var(--alerte)', terminee: 'var(--soin)', echouee: 'var(--danger)' };

/** « +20 PX, 3 × Potion de soins dans l’inventaire, 2 infos révélées » */
function entraine(av: Aventure, p: Partie, e: Evenement, queteId: string): string {
  const px = pxEvenement(e);
  const objets = e.effets.flatMap((ef) => (ef.type === 'objet' ? av.objets.filter((o) => o.id === ef.objet) : []));
  const infos = e.effets.filter((ef) => ef.type === 'infoPnj' && !p.pnj[ef.pnj]?.infos[ef.info]).length;
  const lieux = (av.reperesRegion ?? []).filter((r) => r.quete === queteId).map((r) => `« ${r.libelle} »`);
  return [
    px > 0 && !p.pxDonnes?.[`evt:${e.id}`] && `+${px} PX`,
    objets.length > 0 && `${objets.map((o) => (o.quantite && o.quantite > 1 ? `${o.quantite} × ${o.nom}` : o.nom)).join(' et ')} dans l’inventaire`,
    infos > 0 && `${infos} info${infos > 1 ? 's' : ''} révélée${infos > 1 ? 's' : ''}`,
    lieux.length > 0 && `${lieux.join(' et ')} sur la carte de la région`,
  ].filter(Boolean).join(', ');
}

export function SesQuetes({ aventure, partie, quetes, attribuer, ouvrir }: { aventure: Aventure; partie: Partie; quetes: Quete[]; attribuer: (q: Quete) => void; ouvrir: () => void }) {
  if (!quetes.length) return null;
  return (
    <section className="carte">
      <h2 className="t">Ses quêtes</h2>
      {quetes.map((q) => {
        const s = partie.quetes[q.id] ?? q.statutInitial;
        const aDonner = s === 'inconnue' || s === 'connue';
        const evt = aDonner ? evenementQuiDonne(aventure, partie, q.id) : undefined;
        const suites = evt && entraine(aventure, partie, evt, q.id);
        return (
          <div key={q.id} className="pnj-quete">
            <span className="pnj-quete-texte">
              <strong>{q.titre}</strong>
              {q.recompense && <span className="petit suivi-recompense">{q.recompense}</span>}
              {evt && <span className="petit doux">Coche « {evt.libelle} »{suites && ` : ${suites}`}</span>}
            </span>
            {aDonner ? <button className="btn petit or" aria-label={`Attribuer la quête ${q.titre}`} onClick={() => attribuer(q)}>Attribuer</button>
              : <button className="puce" title="Ouvrir les quêtes" style={{ color: COULEUR[s], borderColor: COULEUR[s] }} onClick={ouvrir}>{LIBELLE[s]}</button>}
          </div>
        );
      })}
    </section>
  );
}
