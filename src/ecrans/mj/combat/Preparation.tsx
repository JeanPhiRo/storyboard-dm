// Avant le premier tour : initiatives des joueurs, PV de départ, combattants cachés.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { armeDe, commencerCombat, majCombattant } from '../../../services/combat';
import type { Combat } from '../../../modele/partie';
import { BoutonOeil, chiffres, COULEUR, FenetreAjout, majCombat } from './communs';

export function Preparation({ combat, lieu, annuler }: { combat: Combat; lieu: string; annuler: () => void }) {
  const { aventure, partie } = useMagasin();
  const [ajout, setAjout] = useState(false);
  if (!aventure || !partie) return null;
  const pjs = combat.combattants.filter((c) => c.camp === 'pj');
  const liste = [...pjs, ...combat.combattants.filter((c) => c.camp !== 'pj')];
  const blesses = pjs.some((c) => c.pv < c.pvMax);
  return (
    <main className="principal combat">
      <form className="combat-prepa" onSubmit={(e) => { e.preventDefault(); majCombat(commencerCombat); }}>
        <div className="combat-tete">
          <div><div className="lab">{lieu}</div><h1 className="t">Préparer le combat</h1></div>
          {blesses && <button type="button" className="btn" title="Après un repos long" onClick={() => majCombat((c) => ({ ...c, combattants: c.combattants.map((x) => (x.camp === 'pj' ? { ...x, pv: x.pvMax } : x)) }))}>Soigner les personnages</button>}
          <button type="button" className="btn" onClick={() => setAjout(true)}>+ Ajouter</button>
          <button type="button" className="btn" onClick={annuler}>Annuler</button>
          <button type="submit" className="btn or grand">Commencer le combat</button>
        </div>
        <p className="doux" style={{ margin: 0 }}>{pjs.length > 0
          ? 'Demande leur initiative aux joueurs. Celle des créatures est déjà lancée, une seule fois par type.'
          : 'Aucun personnage : ajoute-les dans « Joueurs » avant de lancer le combat.'}</p>
        <section className="combat-liste prepa">
          <div className="combat-rang entete-liste">{['Initiative', 'Combattant', 'PV de départ', 'CA', 'Arme', 'Vu ?'].map((t) => <span key={t} className="lab">{t}</span>)}</div>
          {liste.map((c, i) => {
            const arme = armeDe(aventure, partie, c);
            return (
              <div key={c.id} className="combat-rang">
                <input className={`champ ${c.camp === 'pj' ? 'a-saisir' : ''}`} inputMode="numeric" aria-label={`Initiative de ${c.nom}`} autoFocus={i === 0}
                  value={c.init === 0 ? '' : c.init} placeholder="0" onFocus={(e) => e.target.select()}
                  onChange={(e) => { const init = parseInt(chiffres(e.target.value) || '0', 10); majCombat((k) => majCombattant(k, c.id, { init })); }} />
                <span className="combat-nom"><span style={{ color: COULEUR[c.camp] }}>●</span><span>{c.nom}</span></span>
                <span className="combat-pv-depart"><input className="champ" inputMode="numeric" aria-label={`PV de ${c.nom}`} value={c.pv} onFocus={(e) => e.target.select()}
                  onChange={(e) => { const pv = Math.min(c.pvMax, parseInt(chiffres(e.target.value) || '0', 10)); majCombat((k) => majCombattant(k, c.id, { pv })); }} /><span className="doux">/ {c.pvMax}</span></span>
                <span className="n">{c.ca}</span>
                <span>{arme ? <>{arme.nom} <span className="doux">{arme.toucher}</span></> : <span className="doux">–</span>}</span>
                <BoutonOeil c={c} texte basculer={() => majCombat((k) => majCombattant(k, c.id, { cache: !c.cache }))} />
              </div>
            );
          })}
        </section>
      </form>
      {ajout && <FenetreAjout fermer={() => setAjout(false)} />}
    </main>
  );
}
