// Pointeur du MJ depuis sa propre carte de combat : souris sur la carte, la barre d'espace le montre ou le retire chez les joueurs.
import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { pointer, useMagasin } from '../../../etat/magasin';
import { versContenu } from '../../../services/pointeur';

/** `affichee` : les joueurs voient cette carte. `vue` : change quand le MJ zoome ou déplace la carte. */
export function usePointeurCarte(racine: RefObject<HTMLElement | null>, affichee: boolean, vue: unknown, dansCombat: boolean) {
  const { pointeurActif, activerPointeur } = useMagasin();
  const souris = useRef<[number, number] | null>(null);
  // Le combat reste en place, caché, derrière les autres écrans : il n'y écoute plus le clavier.
  const visible = useMagasin((s) => s.page === 'combat') || !dansCombat;
  const montre = pointeurActif && affichee;

  // Position en unités de la carte : juste chez les joueurs même si le MJ a zoomé. Renvoyée quand la carte bouge sous une souris immobile.
  useEffect(() => {
    if (montre && souris.current && racine.current) pointer(versContenu(racine.current, ...souris.current));
  }, [montre, vue, racine]);

  useEffect(() => {
    if (!visible) return;
    const touche = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !souris.current || document.querySelector('dialog[open], [role="dialog"]')) return;
      // Une espace tapée dans un texte reste une espace. Les champs de nombres n'en ont pas besoin.
      const champ = e.target instanceof HTMLElement ? e.target.closest('textarea, input, [contenteditable]') : null;
      if (champ && champ.getAttribute('inputmode') !== 'numeric') return;
      // Ni défilement, ni clic sur le bouton qui a le focus.
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'keydown' && !e.repeat) activerPointeur(!useMagasin.getState().pointeurActif);
    };
    window.addEventListener('keydown', touche, true);
    window.addEventListener('keyup', touche, true);
    return () => { window.removeEventListener('keydown', touche, true); window.removeEventListener('keyup', touche, true); };
  }, [activerPointeur, visible]);

  // En quittant la carte de combat, le pointeur s'éteint.
  useEffect(() => { if (visible) return () => { souris.current = null; activerPointeur(false); }; }, [activerPointeur, visible]);

  const suivre = (e: PointerEvent) => {
    souris.current = [e.clientX, e.clientY];
    if (montre && racine.current) pointer(versContenu(racine.current, e.clientX, e.clientY));
  };
  return { actif: pointeurActif, montre, suivi: { onPointerEnter: suivre, onPointerMove: suivre, onPointerLeave: () => { souris.current = null; if (montre) pointer(null); } } };
}
