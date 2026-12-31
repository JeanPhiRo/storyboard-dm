// Liste des combattants, triée par initiative. L'arme et la cible se lisent dans les fiches, en dessous.
import { useEffect, useRef } from 'react';
import { donnerTour, majCombattant, rendreHostile, sortDe } from '../../../services/combat';
import { useMagasin } from '../../../etat/magasin';
import type { Combat } from '../../../modele/partie';
import { BoutonOeil, COULEUR, couleurPv, HOSTILE, majCombat, Oeil } from './communs';

/** `large` : sans plateau à côté, la liste montre aussi les jauges de PV et le mot « Visible » ou « Caché ». */
export function ListeCombat({ combat, large, choisi, voir }: { combat: Combat; large: boolean; choisi?: string; voir: (id: string) => void }) {
  const { maj } = useMagasin();
  const rangActif = useRef<HTMLDivElement>(null);
  const fini = combat.termine;
  const actif = fini ? undefined : combat.combattants[combat.actif];
  useEffect(() => { rangActif.current?.scrollIntoView({ block: 'nearest' }); }, [actif?.id]);
  const cible = combat.combattants.find((x) => x.id === choisi)?.cible;
  const vaincu = (c: { camp: string; pv: number }) => c.pv === 0 && c.camp !== 'pj';
  const vaincus = combat.combattants.filter((c) => vaincu(c) && !c.assomme);
  // Hors du jeu pendant un combat rouvert ; une fois terminé, ils sont dans la liste.
  const calmes = fini ? [] : combat.combattants.filter((c) => c.calme && c.pv > 0);
  const assommes = combat.combattants.filter((c) => vaincu(c) && c.assomme);
  return (
    <section className={`combat-liste ${large ? 'large' : ''}`} aria-label={fini ? 'Combattants du combat terminé' : 'Ordre d’initiative'}>
      <div className="combat-rang entete-liste">
        {['Init.', 'Combattant', 'PV', 'CA', 'État', fini ? '' : 'Tour'].map((t) => <span key={t} className="lab">{t}</span>)}
        <span className="lab" title="Vu ou caché">{large ? 'Vu ?' : <Oeil cache={false} />}</span>
      </div>
      {combat.combattants.filter((c) => !vaincu(c) && !(c.calme && !fini)).map((c) => {
        const joue = c.id === actif?.id;
        const vise = c.id === cible;
        const etats = c.calme ? 'Calmé' : [sortDe(c) ?? (c.surpris && 'Surpris'), ...c.etats].filter(Boolean).join(', ');
        return (
          <div key={c.id} ref={joue ? rangActif : undefined} className={`combat-rang rang-choix ${joue ? 'joue' : vise ? 'vise' : ''} ${c.id === choisi && !joue ? 'vu' : ''}`} onClick={() => voir(c.id)}>
            <span className="n">{c.init}</span>
            <button className="combat-nom" aria-current={joue ? 'true' : undefined} title={fini ? `Montrer ${c.nom} sur la carte` : `Voir la fiche de ${c.nom}`}>
              <span style={{ color: COULEUR[c.camp] }}>●</span><span>{c.nom}</span>
              {vise && <span className="role cible">cible</span>}
            </button>
            <span className="combat-pv">
              {large && <span className="jauge"><span style={{ width: `${(c.pv / c.pvMax) * 100}%`, background: couleurPv(c) }} /></span>}
              <strong style={{ color: c.pv / c.pvMax <= 0.5 ? couleurPv(c) : undefined }}>{c.pv} / {c.pvMax}</strong>
            </span>
            <span className="n">{c.ca}</span>
            <span className="combat-etat" title={etats}>{etats || <span className="doux">–</span>}</span>
            {fini ? (c.calme ? <button type="button" className="donner-tour" aria-label={`${c.nom} redevient hostile`} title={HOSTILE} onClick={(e) => { e.stopPropagation(); maj((_, p) => rendreHostile(p, c.id)); }}>Hostile</button> : <span />) : joue ? <span><span className="role">joue</span></span>
              : <button type="button" className="donner-tour" aria-label={`Donner le tour à ${c.nom}`} title="L’ordre d’initiative et le round ne changent pas : la suite reprend à partir de lui"
                  onClick={(e) => { e.stopPropagation(); majCombat((k) => donnerTour(k, c.id)); }}>{large ? 'Donner le tour' : 'Donner'}</button>}
            <BoutonOeil c={c} texte={large} basculer={() => majCombat((k) => majCombattant(k, c.id, { cache: !c.cache }))} />
          </div>
        );
      })}
      {calmes.length > 0 && (
        <div className="combat-vaincus calmes"><span className="lab">Calmés</span>
          {calmes.map((c) => <button key={c.id} className="pastille" title="Voir sa fiche, pour le rendre hostile" onClick={() => voir(c.id)}>{c.nom}</button>)}
        </div>
      )}
      {assommes.length > 0 && (
        <div className="combat-vaincus assommes"><span className="lab">{assommes.some((c) => c.camp === 'pnj') ? 'Inconscients' : 'Assommés'}</span>
          {assommes.map((c) => <button key={c.id} className="pastille" title={fini ? 'Le montrer sur la carte' : 'Voir sa fiche, pour le réveiller'} onClick={() => voir(c.id)}>{c.nom}</button>)}
        </div>
      )}
      {vaincus.length > 0 && (
        <div className="combat-vaincus"><span className="lab">Tués</span>
          {vaincus.map((c) => <button key={c.id} className="pastille doux" title={fini ? 'Le montrer sur la carte' : 'Voir sa fiche (un soin le remet dans le combat)'} onClick={() => voir(c.id)}>{c.nom}</button>)}
        </div>
      )}
    </section>
  );
}
