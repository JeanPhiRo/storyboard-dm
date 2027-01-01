// Fenêtre de confirmation ou de saisie au-dessus de l'écran (Échap ou « Annuler » pour fermer).
import { createPortal } from 'react-dom';
import { useEffect, useRef, type ReactNode } from 'react';

export function Fenetre({ titre, action, danger, bloquee, valider, fermer, children }: {
  titre: string; action: string; danger?: boolean; bloquee?: boolean;
  valider: () => void; fermer: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  // Hors de l'écran appelant : la fenêtre peut s'ouvrir depuis un formulaire sans le valider.
  return createPortal(
    <dialog ref={ref} className="fenetre" aria-label={titre} onCancel={(e) => {
      // Un choix de fichier abandonné envoie aussi « cancel », depuis son champ : il ne ferme pas la fenêtre.
      if (e.target !== e.currentTarget) return;
      e.preventDefault(); fermer();
    }}>
      <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (!bloquee) valider(); }}>
        <h2 className="t">{titre}</h2>
        {children}
        <div className="ligne fenetre-actions">
          <button type="button" className="btn" onClick={fermer}>Annuler</button>
          <button type="submit" className={`btn ${danger ? 'rouge' : 'or'}`} disabled={bloquee}>{action}</button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
