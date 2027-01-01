// Boutons de statut d'une étape (introduction comprise) : une seule étape « En cours » à la fois.
import { useMagasin } from '../../../etat/magasin';
import { suivreEtape } from '../../../etat/musiques';
import type { StatutScene } from '../../../modele/partie';
import { changerStatutScene, passerEnCours } from '../../../services/partie';

const STATUTS: [StatutScene, string][] = [['non-visitee', 'Non visitée'], ['en-cours', 'En cours'], ['visitee', 'Visitée'], ['videe', 'Terminée']];

export function StatutsEtape({ sceneId }: { sceneId: string }) {
  const { partie, maj } = useMagasin();
  const statut = partie?.scenes[sceneId]?.statut ?? 'non-visitee';
  return (
    <div className="segment" role="group" aria-label="Statut de l’étape">
      {STATUTS.map(([s, l]) => (
        <button key={s} aria-pressed={statut === s}
          onClick={() => { maj((av, p) => (s === 'en-cours' ? passerEnCours(av, p, sceneId) : changerStatutScene(p, sceneId, s))); if (s === 'en-cours' && statut !== s) suivreEtape(sceneId); }}>{l}</button>
      ))}
    </div>
  );
}
