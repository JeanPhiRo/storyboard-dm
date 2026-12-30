// Embuscade : un seul jet de Discrétion pour tous les ennemis, comparé à la Perception passive de chaque personnage. Le MJ seul le voit.
import { useEffect, useRef, useState } from 'react';
import { discretionDe, surprendre } from '../../../services/combat';
import { lancerDiscretion, signe, type JetDiscretion } from '../../../services/des';
import type { Aventure } from '../../../modele/pack';
import type { Combat, Partie } from '../../../modele/partie';
import { majCombat } from './communs';
import { De } from './De';

const DUREE = 900;

export function JetSurprise({ aventure, partie, combat }: { aventure: Aventure; partie: Partie; combat: Combat }) {
  const [enVol, setEnVol] = useState<JetDiscretion>();
  const roule = !!enVol;
  const jet = enVol ?? combat.surprise;
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);
  const discretion = discretionDe(aventure, combat);
  const pjs = combat.combattants.filter((c) => c.camp === 'pj');
  if (!discretion || pjs.length === 0) return null;
  // Les cases ne se cochent qu'une fois le dé posé.
  const lancer = () => {
    const j = lancerDiscretion(discretion.bonus);
    const immobile = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setEnVol(j);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => { setEnVol(undefined); majCombat((k) => surprendre(partie, k, j)); }, immobile ? 0 : DUREE);
  };
  const surpris = pjs.filter((c) => c.surpris).map((c) => c.nom);
  return (
    <div className="combat-jet jet-surprise">
      {jet && <span className="des"><De faces={20} valeur={jet.de} roule={roule} /></span>}
      <span className="jet-texte" role="status">
        {!jet ? <><strong>Embuscade ?</strong><span className="petit doux">Discrétion {signe(discretion.bonus) || '+0'} ({discretion.nom}) contre la Perception passive de chacun</span></>
          : !roule && <><strong>{surpris.length === 0 ? 'Personne n’est surpris' : surpris.length === pjs.length ? 'Tout le groupe est surpris' : `Surpris : ${surpris.join(', ')}`}</strong>
            <span className="petit doux">Discrétion : {jet.de} {signe(jet.bonus)} = {jet.total}. Surpris si la Perception passive est inférieure.</span></>}
      </span>
      {!jet ? <button type="button" className="btn or" onClick={lancer}>Lancer la surprise</button>
        : !roule && <button type="button" className="btn" title="Relancer la surprise" aria-label="Relancer la surprise" onClick={lancer}>↻</button>}
    </div>
  );
}
