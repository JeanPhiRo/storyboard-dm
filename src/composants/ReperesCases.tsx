// Repères des cases autour d'une carte : lettres de haut en bas, nombres de gauche à droite.
// Ils partent du coin de la carte entière : une case garde son nom quel que soit le cadrage, chez le MJ comme chez les joueurs.
import { graduations, lettres } from '../services/cases';

interface Props {
  carte: { largeur: number; hauteur: number; taillecase: number };
  cadre?: [number, number, number, number];
  /** Taille de la zone de la carte à l'écran, en pixels. */
  taille: [number, number];
  /** Écran des joueurs : plus gros, et collés à la carte. Chez le MJ ils restent au bord du plateau, hors des boutons. */
  grand?: boolean;
}

export function ReperesCases({ carte, cadre, taille, grand = false }: Props) {
  const { colonnes, lignes, ...bord } = graduations(carte, cadre, taille, grand ? 24 : 17);
  const { gauche, haut } = grand ? bord : { gauche: 0, haut: 0 };
  const cote = grand ? 28 : 20;
  return (
    <div className={`reperes-cases ${grand ? 'grand' : ''}`} aria-hidden="true">
      {colonnes.map(({ rang, position }) => <span key={`c${rang}`} style={{ left: position, top: haut - cote / 2 }}>{rang + 1}</span>)}
      {lignes.map(({ rang, position }) => <span key={`l${rang}`} style={{ left: gauche - cote / 2, top: position }}>{lettres(rang)}</span>)}
    </div>
  );
}
