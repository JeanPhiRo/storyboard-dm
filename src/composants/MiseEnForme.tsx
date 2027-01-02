// Barre de mise en forme d'un champ de texte : gras, italique, souligné et couleurs.
import type { KeyboardEvent, RefObject } from 'react';
import { COULEURS, colorer, type Couleur, type Selection } from '../services/couleurs';
import { marquer as poser, type Marque } from '../services/marques';

export function useMiseEnForme(zone: RefObject<HTMLTextAreaElement | null>, changer: (texte: string) => void) {
  const appliquer = (f: (s: Selection) => Selection) => {
    const el = zone.current; if (!el) return;
    const s = f({ texte: el.value, debut: el.selectionStart, fin: el.selectionEnd });
    changer(s.texte);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s.debut, s.fin); });
  };
  const marquer = (marque: Marque) => appliquer((s) => poser(s, marque));
  return {
    marquer,
    couleur: (c?: Couleur) => appliquer((s) => colorer(s, c)),
    raccourcis: (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const m = ({ b: '**', i: '*', u: '++' } as Record<string, Marque | undefined>)[e.key.toLowerCase()];
      if (m) { e.preventDefault(); marquer(m); }
    },
  };
}

export function BarreMiseEnForme({ outils, avant, inactive }: { /** Aucun champ où écrire. */ inactive?: boolean; outils: ReturnType<typeof useMiseEnForme>; /** Renvoie faux si le champ n'est pas encore ouvert. */ avant?: () => boolean }) {
  const bouton = (nom: string, titre: string, clic: () => void, contenu: React.ReactNode, classe = '') => (
    <button key={nom} type="button" className={`btn petit compact ${classe}`} title={titre} aria-label={nom} disabled={inactive}
      onMouseDown={(e) => e.preventDefault()} onClick={() => { if (!avant || avant()) clic(); }}>{contenu}</button>
  );
  return (
    <div className="mise-en-forme" role="toolbar" aria-label="Mise en forme">
      {bouton('Gras', 'Gras (Ctrl+B)', () => outils.marquer('**'), <strong>G</strong>)}
      {bouton('Italique', 'Italique (Ctrl+I)', () => outils.marquer('*'), <em>I</em>)}
      {bouton('Souligné', 'Souligné (Ctrl+U)', () => outils.marquer('++'), <u>S</u>)}
      <span className="mise-en-forme-trait" aria-hidden />
      {(Object.keys(COULEURS) as Couleur[]).map((c) => bouton(COULEURS[c], COULEURS[c], () => outils.couleur(c), <span className={`rond-couleur mot-${c}`} />, 'couleur'))}
      {bouton('Sans couleur', 'Sans couleur', () => outils.couleur(), <span className="rond-couleur aucune" />, 'couleur')}
    </div>
  );
}
