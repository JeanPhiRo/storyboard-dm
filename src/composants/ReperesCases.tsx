// Repères des cases sur les quatre côtés d'une carte : lettres à gauche et à droite, nombres au-dessus et en dessous.
// Ils partent du coin de la carte entière : une case garde son nom quel que soit le cadrage, chez le MJ comme chez les joueurs.
import { graduations, lettres, type Etendue } from '../services/cases';

interface Props {
  carte: { largeur: number; hauteur: number; taillecase: number };
  cadre?: [number, number, number, number];
  /** Taille de la zone de la carte à l'écran, en pixels. */
  taille: [number, number];
  /** Écran des joueurs : plus gros. */
  grand?: boolean;
  /** Partie de la carte à graduer, toute la carte par défaut. */
  etendue?: Etendue;
}

export function ReperesCases({ carte, cadre, taille, grand = false, etendue }: Props) {
  const { colonnes, lignes, bord } = graduations(carte, cadre, taille, grand ? 24 : 17, etendue);
  const ecart = grand ? 14 : 10;
  return (
    <div className={`reperes-cases ${grand ? 'grand' : ''}`} aria-hidden="true">
      {[bord.haut - ecart, bord.bas + ecart].map((top, cote) => colonnes.map(({ rang, position }) => <span key={`c${cote}-${rang}`} style={{ left: position, top }}>{rang + 1}</span>))}
      {[bord.gauche - ecart, bord.droite + ecart].map((left, cote) => lignes.map(({ rang, position }) => <span key={`l${cote}-${rang}`} style={{ left, top: position }}>{lettres(rang)}</span>))}
    </div>
  );
}
