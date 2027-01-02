// Touche « ² » (sous Échap sur un clavier AZERTY) : tour suivant, seulement pendant un combat en cours.
import { useEffect } from 'react';
import { tourSuivant } from '../../../services/combat';
import { majCombat } from './communs';

/** `active` : combat en cours, et affiché. */
export function useToucheTour(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const touche = (e: KeyboardEvent) => {
      // Le caractère, ou la place de la touche si le clavier est réglé autrement.
      if (e.key !== '²' && e.code !== 'Backquote') return;
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || document.querySelector('dialog[open], [role="dialog"]')) return;
      const champ = e.target instanceof HTMLElement ? e.target.closest<HTMLInputElement>('textarea, input') : null;
      e.preventDefault();
      // Un montant saisi mais pas encore appliqué serait perdu : le tour ne passe pas. Touche maintenue : un seul tour.
      if (e.repeat || champ?.value) return;
      majCombat(tourSuivant);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [active]);
}
