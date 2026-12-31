// Quêtes rangées par statut. Celles que les joueurs ignorent restent repliées.
import { useMagasin } from '../../../etat/magasin';
import type { Quete, StatutQuete } from '../../../modele/pack';
import { choisirStatutQuete, evenementsAVenir } from '../../../services/partie';

const LIBELLE: Record<StatutQuete, string> = { inconnue: 'Cachée', connue: 'Connue', 'en-cours': 'En cours', terminee: 'Terminée', echouee: 'Échouée' };
const COULEUR: Record<StatutQuete, string> = { inconnue: 'var(--encre-douce)', connue: 'var(--encre)', 'en-cours': 'var(--alerte)', terminee: 'var(--soin)', echouee: 'var(--danger)' };
const SUITE: Record<StatutQuete, string> = { inconnue: 'Cachée', connue: 'Connue', 'en-cours': 'Démarre', terminee: 'Terminée', echouee: 'Échoue' };

export function ColonneQuetes() {
  const { aventure, partie, maj, aller } = useMagasin();
  if (!aventure || !partie) return null;
  const statut = (q: Quete) => partie.quetes[q.id] ?? q.statutInitial;
  const de = (...s: StatutQuete[]) => aventure.quetes.filter((q) => s.includes(statut(q)));
  const cachees = de('inconnue');
  const rang = (q: Quete) => {
    const s = statut(q);
    const close = s === 'terminee' || s === 'echouee';
    const donneur = aventure.pnj.find((p) => p.nom === q.donneePar);
    return (
      <article key={q.id} className={`suivi-quete ${close ? 'close' : ''}`} style={{ borderLeftColor: COULEUR[s] }}>
        <div className="suivi-quete-texte">
          <strong>{q.titre}</strong>
          {!close && <>
            {q.description && <span className="petit">{q.description}</span>}
            {q.recompense && <span className="petit suivi-recompense">{q.recompense}</span>}
            {q.donneePar && <span className="petit doux">Par {donneur ? <button className="lien" onClick={() => aller('pnj', { pnj: donneur.id })}>{q.donneePar}</button> : q.donneePar}</span>}
            {q.suite !== undefined && <span className="petit doux">Suite au chapitre {q.suite}</span>}
            {evenementsAVenir(aventure, partie, q.id).map(({ evenement, statut: vers }) => <span key={evenement.id} className="petit doux">{SUITE[vers]} avec « {evenement.libelle} »</span>)}
          </>}
        </div>
        <select className="champ" value={s} aria-label={`Statut de la quête ${q.titre}`} style={{ color: COULEUR[s] }}
          onChange={(e) => { const v = e.target.value as StatutQuete; maj((_, p) => choisirStatutQuete(p, q, v, LIBELLE[v])); }}>
          {(Object.keys(LIBELLE) as StatutQuete[]).map((x) => <option key={x} value={x}>{LIBELLE[x]}</option>)}
        </select>
      </article>
    );
  };
  const groupes: [string, Quete[]][] = [['En cours', de('en-cours')], ['Connues, pas commencées', de('connue')], ['Terminées', de('terminee', 'echouee')]];
  return (
    <section className="carte suivi-colonne">
      <h2 className="t">Quêtes</h2>
      <div className="suivi-defile">
        {groupes.map(([titre, qs]) => qs.length > 0 && <div key={titre} className="suivi-groupe"><div className="lab">{titre} · {qs.length}</div>{qs.map(rang)}</div>)}
        {cachees.length === aventure.quetes.length && <span className="petit doux">Les joueurs ne connaissent encore aucune quête.</span>}
        {cachees.length > 0 && (
          <details className="suivi-groupe">
            <summary className="lab">Cachées aux joueurs · {cachees.length}</summary>
            {cachees.map(rang)}
          </details>
        )}
      </div>
    </section>
  );
}
