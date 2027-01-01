// Attaques multiples d'une créature : une case par attaque de son tour, avec ce qu'elle a donné.
import { resumeEnchainement } from '../../../services/combat';

export interface AttaqueDuTour { nom: string; /** « Raté » ou « 7 dégâts ». Absent : pas encore faite. */ resultat?: string }

/** `choisir` absent : hors de son tour, on rappelle seulement combien d'attaques elle fait. */
export function AttaquesDuTour({ attaques, rang, choisir }: { attaques: AttaqueDuTour[]; rang: number; choisir?: (i: number) => void }) {
  return (
    <div className="attaques-tour" role="group" aria-label="Attaques du tour">
      <span className="attaques-nombre"><strong>{attaques.length} attaques</strong>{!choisir && <span className="petit doux"> par tour : {resumeEnchainement(attaques.map((a) => a.nom))}</span>}</span>
      {choisir && attaques.map((a, i) => (
        <button key={i} type="button" className={a.resultat ? 'faite' : ''} aria-pressed={i === rang} title={a.resultat ? 'Déjà faite : cliquer pour la refaire' : 'Passer à cette attaque'} onClick={() => choisir(i)}>
          <span className="attaques-rang">{a.resultat ? '✓' : i + 1}</span><span className="attaques-nom">{a.nom}{a.resultat && <span className="petit doux">{a.resultat}</span>}</span>
        </button>
      ))}
    </div>
  );
}
