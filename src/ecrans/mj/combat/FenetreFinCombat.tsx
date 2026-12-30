import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { Fenetre } from '../../../composants/Fenetre';
import { propositionPx } from '../../../services/combat';
import type { Issue } from '../../../modele/partie';

const issues = (un: boolean): [Issue, string][] => [['fuite', 'Le groupe a fui'], ['enfuis', un ? 'Il s’est enfui' : 'Ils se sont enfuis'], ['calmes', un ? 'Calmé ou rendu' : 'Calmés ou rendus']];
const suite = (un: boolean): Record<Issue, string> => ({
  fuite: `${un ? 'L’ennemi reste où il est, avec ses' : 'Les ennemis restent où ils sont, avec leurs'} PV. L’étape reste « Visitée » et tu pourras reprendre ce combat.`,
  enfuis: `${un ? 'Il quitte la carte et compte comme vaincu' : 'Ils quittent la carte et comptent comme vaincus'}. L’étape est terminée.`,
  calmes: `${un ? 'Il reste sur la carte sans être une menace, et compte comme vaincu' : 'Ils restent sur la carte sans être une menace, et comptent comme vaincus'}. L’étape est terminée.`,
});

/** Fin de combat : l'app propose les PX des monstres vaincus, partagés entre les personnages ; le MJ corrige
 * les monstres comptés (un fuyard ou un prisonnier peut compter), le nombre de personnages ou le montant. */
export function FenetreFinCombat({ fermer, valider }: { fermer: () => void; valider: (choix: { ids: string[]; parPj: number; groupe: number; issue?: Issue }) => void }) {
  const { aventure, partie } = useMagasin();
  const prop = propositionPx(aventure!, partie!);
  const [coches, setCoches] = useState(() => new Set(prop.monstres.filter((m) => m.vaincu).map((m) => m.id)));
  const { debout } = prop;
  const [issue, setIssue] = useState<Issue>();
  const choisir = (i: Issue) => { setIssue(i); setForce(null); setCoches(new Set((i === 'fuite' ? prop.monstres.filter((m) => m.vaincu) : prop.monstres).map((m) => m.id))); };
  // Le groupe a fui : seuls les vaincus peuvent rapporter des PX.
  const listes = issue === 'fuite' ? prop.monstres.filter((m) => m.vaincu) : prop.monstres;
  const attend = debout.length > 0 && !issue;
  const [nbPj, setNbPj] = useState(String(prop.nbPj));
  const [force, setForce] = useState<string | null>(null);
  const total = prop.monstres.filter((m) => coches.has(m.id)).reduce((t, m) => t + m.px, 0);
  const n = Math.max(1, parseInt(nbPj, 10) || 1);
  const calcule = prop.jalons ? 0 : Math.floor(total / n);
  const parPj = force !== null ? parseInt(force, 10) || 0 : calcule;
  // Total du groupe : la somme exacte des monstres, sans l'arrondi du partage, sauf montant corrigé à la main.
  const groupe = force === null && !prop.jalons ? total : parPj * n;
  const basculer = (id: string) => { const c = new Set(coches); if (c.has(id)) c.delete(id); else c.add(id); setCoches(c); setForce(null); };
  return (
    <Fenetre titre="Terminer le combat" bloquee={attend} action={attend ? 'Terminer' : parPj > 0 ? `Terminer et donner ${groupe} PX` : 'Terminer sans PX'} fermer={fermer}
      valider={() => valider({ ids: [...coches], parPj, groupe, issue })}>
      {debout.length > 0 && <>
        <p>{debout.length > 1 ? <><strong>{debout.length} ennemis sont encore debout.</strong> Que s’est-il passé ?</> : <><strong>{debout[0]} est encore debout.</strong> Que s’est-il passé ?</>}</p>
        <div className="segment-plein"><div className="segment" role="group" aria-label="Issue du combat">
          {issues(debout.length === 1).map(([i, texte]) => <button key={i} type="button" aria-pressed={issue === i} onClick={() => choisir(i)}>{texte}</button>)}
        </div></div>
        {issue && <p className="petit doux">{suite(debout.length === 1)[issue]}</p>}
      </>}
      {!attend && listes.length > 0 && <>
      <div className="lab">Monstres comptés</div>
      <div className="fin-combat-liste">
        {listes.map((m) => (
          <label key={m.id} className="coche">
            <input type="checkbox" checked={coches.has(m.id)} onChange={() => basculer(m.id)} />
            <span>{m.nom} <span className="doux">· {m.px} PX{m.assomme ? ' · assommé' : m.vaincu ? '' : ' · encore debout'}</span></span>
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
      </>}
      {prop.jalons && <p className="petit doux" style={{ margin: 0 }}>Ce chapitre donne les PX aux étapes de l’histoire : aucun PX proposé pour les monstres.</p>}
      {debout.length === 0 && <p className="petit doux">Les monstres tués le restent, les assommés restent sur place. Tu pourras seulement faire arriver des renforts.</p>}
    </Fenetre>
  );
}
