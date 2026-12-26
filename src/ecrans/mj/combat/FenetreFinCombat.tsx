import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { Fenetre } from '../../../composants/Fenetre';
import { propositionPx } from '../../../services/combat';

/** Fin de combat : l'app propose les PX des monstres vaincus, partagés entre les personnages ; le MJ corrige
 * les monstres comptés (un fuyard ou un prisonnier peut compter), le nombre de personnages ou le montant. */
export function FenetreFinCombat({ fermer, valider }: { fermer: () => void; valider: (choix: { comptes: number; parPj: number; groupe: number }) => void }) {
  const { aventure, partie } = useMagasin();
  const prop = propositionPx(aventure!, partie!);
  const [coches, setCoches] = useState(() => new Set(prop.monstres.filter((m) => m.vaincu).map((m) => m.id)));
  const [nbPj, setNbPj] = useState(String(prop.nbPj));
  const [force, setForce] = useState<string | null>(null);
  const total = prop.monstres.filter((m) => coches.has(m.id)).reduce((t, m) => t + m.px, 0);
  const n = Math.max(1, parseInt(nbPj, 10) || 1);
  // Combat relancé sur la même scène : on ne propose que la différence avec les PX déjà donnés.
  const calcule = prop.jalons ? 0 : Math.max(0, Math.floor(total / n) - prop.deja);
  const parPj = force !== null ? parseInt(force, 10) || 0 : calcule;
  // Total du groupe : la somme exacte des monstres, sans l'arrondi du partage, sauf montant corrigé à la main.
  const groupe = force === null && prop.deja === 0 && !prop.jalons ? total : parPj * n;
  const basculer = (id: string) => { const c = new Set(coches); if (c.has(id)) c.delete(id); else c.add(id); setCoches(c); setForce(null); };
  return (
    <Fenetre titre="Terminer le combat" action={parPj > 0 ? `Terminer et donner ${parPj} PX` : 'Terminer sans PX'} fermer={fermer}
      valider={() => valider({ comptes: coches.size, parPj, groupe })}>
      <div className="lab">Monstres comptés</div>
      <div className="fin-combat-liste">
        {prop.monstres.map((m) => (
          <label key={m.id} className="coche">
            <input type="checkbox" checked={coches.has(m.id)} onChange={() => basculer(m.id)} />
            <span>{m.nom} <span className="doux">· {m.px} PX{m.vaincu ? '' : ' · encore debout (fuite, reddition ?)'}</span></span>
          </label>
        ))}
      </div>
      <div className="fin-combat-ligne">
        <span>{total} PX à partager entre</span>
        <input className="champ" style={{ width: 64 }} inputMode="numeric" aria-label="Nombre de personnages" value={nbPj}
          onChange={(e) => { setNbPj(e.target.value.replace(/\D/g, '')); setForce(null); }} />
        <span>personnages</span>
      </div>
      <div className="fin-combat-ligne">
        <span>PX par personnage</span>
        <input className="champ" style={{ width: 80 }} inputMode="numeric" value={force ?? String(calcule)} aria-label="PX par personnage" onChange={(e) => setForce(e.target.value.replace(/\D/g, ''))} />
      </div>
      {prop.jalons && <p className="petit doux" style={{ margin: 0 }}>Ce chapitre donne les PX aux étapes de l’histoire : aucun PX proposé pour les monstres.</p>}
      {prop.deja > 0 && <p className="petit" style={{ margin: 0, color: 'var(--alerte)' }}>Déjà donnés pour ce combat : {prop.deja} PX par personnage. Ils sont déduits de la proposition.</p>}
      <p className="petit doux" style={{ margin: 0 }}>C’est définitif : ce combat ne pourra plus être préparé.</p>
    </Fenetre>
  );
}
