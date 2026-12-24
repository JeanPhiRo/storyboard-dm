// Liste des combattants, triée par initiative : qui joue, contre qui, avec quelle arme.
import { useEffect, useRef } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { armeDe, majCombattant } from '../../../services/combat';
import type { Combat } from '../../../modele/partie';
import { BoutonOeil, COULEUR, couleurPv, majCombat, Oeil } from './communs';

/** `large` : sans plateau à côté, la liste montre aussi les jauges de PV et le mot « Visible » ou « Caché ». */
export function ListeCombat({ combat, large, viser }: { combat: Combat; large: boolean; viser: (id: string) => void }) {
  const { aventure, partie } = useMagasin();
  const rangActif = useRef<HTMLDivElement>(null);
  const actif = combat.combattants[combat.actif];
  useEffect(() => { rangActif.current?.scrollIntoView({ block: 'nearest' }); }, [actif?.id]);
  if (!aventure || !partie) return null;
  const vaincu = (c: { camp: string; pv: number }) => c.pv === 0 && c.camp !== 'pj';
  const vaincus = combat.combattants.filter(vaincu);
  return (
    <section className={`combat-liste ${large ? 'large' : ''}`} aria-label="Ordre d’initiative">
      <div className="combat-rang entete-liste">
        {['Init.', 'Combattant', 'PV', 'CA', 'État', 'Arme', 'Contre'].map((t) => <span key={t} className="lab">{t}</span>)}
        <span className="lab" title="Vu ou caché">{large ? 'Vu ?' : <Oeil cache={false} />}</span>
      </div>
      {combat.combattants.filter((c) => !vaincu(c)).map((c) => {
        const joue = c.id === actif?.id;
        const vise = c.id === actif?.cible;
        const arme = armeDe(aventure, partie, c);
        const contre = combat.combattants.find((x) => x.id === c.cible && !vaincu(x));
        return (
          <div key={c.id} ref={joue ? rangActif : undefined} className={`combat-rang ${joue ? 'joue' : vise ? 'vise' : 'choix'}`} onClick={() => viser(c.id)}>
            <span className="n">{c.init}</span>
            <button className="combat-nom" aria-current={joue ? 'true' : undefined} title={joue ? undefined : `Prendre ${c.nom} pour cible de ${actif?.nom}`}>
              <span style={{ color: COULEUR[c.camp] }}>●</span><span>{c.nom}</span>
              {joue && <span className="role">joue</span>}{vise && <span className="role cible">cible</span>}
            </button>
            <span className="combat-pv">
              {large && <span className="jauge"><span style={{ width: `${(c.pv / c.pvMax) * 100}%`, background: couleurPv(c) }} /></span>}
              <strong style={{ color: c.pv / c.pvMax <= 0.5 ? couleurPv(c) : undefined }}>{c.pv} / {c.pvMax}</strong>
            </span>
            <span className="n">{c.ca}</span>
            <span className="combat-etat" title={c.etats.join(', ')}>{c.etats.length > 0 ? c.etats.join(', ') : <span className="doux">–</span>}</span>
            <span>{arme ? <>{arme.nom} <span className="doux">{arme.toucher}</span></> : <span className="doux">–</span>}</span>
            <span>{contre?.nom ?? <span className="doux">–</span>}</span>
            <BoutonOeil c={c} texte={large} basculer={() => majCombat((k) => majCombattant(k, c.id, { cache: !c.cache }))} />
          </div>
        );
      })}
      {vaincus.length > 0 && (
        <div className="combat-vaincus"><span className="lab">Vaincus</span>
          {vaincus.map((c) => <button key={c.id} className="pastille doux" title="Voir sa fiche (un soin le remet dans le combat)" onClick={() => viser(c.id)}>{c.nom}</button>)}
        </div>
      )}
    </section>
  );
}
