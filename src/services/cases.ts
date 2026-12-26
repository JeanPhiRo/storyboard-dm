// Nom des cases d'une carte : lettres pour les lignes, nombres pour les colonnes.

/** 0 donne A, 25 donne Z, puis AA, AB… */
export function lettres(rang: number): string {
  return (rang >= 26 ? lettres(Math.floor(rang / 26) - 1) : '') + String.fromCharCode(65 + (rang % 26));
}

export interface Graduation { rang: number; position: number }

/** Rectangle de cases entières, en unités de la carte : [gauche, haut, droite, bas]. */
export type Etendue = [number, number, number, number];

/** Les cases qui contiennent tous ces points, sans sortir de la carte. */
export function etendueDes(points: [number, number][], carte: { largeur: number; hauteur: number; taillecase: number }): Etendue {
  const pas = carte.taillecase;
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return [Math.max(0, Math.floor(Math.min(...xs) / pas) * pas), Math.max(0, Math.floor(Math.min(...ys) / pas) * pas),
    Math.min(carte.largeur, Math.ceil(Math.max(...xs) / pas) * pas), Math.min(carte.hauteur, Math.ceil(Math.max(...ys) / pas) * pas)];
}

/** Où écrire les repères, en pixels depuis le coin de la zone d'affichage. Seules les cases dont le milieu est visible en ont un.
 * `bord` : côtés de la carte à l'écran, ou de la zone si la carte en déborde. `mini` : écart minimal entre deux repères.
 * `etendue` : partie de la carte à graduer, toute la carte par défaut. */
export function graduations(carte: { largeur: number; hauteur: number; taillecase: number }, cadre: [number, number, number, number] | undefined,
  [large, haut]: [number, number], mini: number, etendue: Etendue = [0, 0, carte.largeur, carte.hauteur]) {
  const [x, y, w, h] = cadre ?? [0, 0, carte.largeur, carte.hauteur];
  // Même calcul que l'affichage de la carte : entière dans la zone, et centrée.
  const echelle = Math.min(large / w, haut / h);
  const x0 = (large - w * echelle) / 2 - x * echelle, y0 = (haut - h * echelle) / 2 - y * echelle;
  const pas = carte.taillecase;
  const saut = Math.max(1, Math.ceil(mini / (pas * echelle)));
  const axe = (origine: number, debut: number, fin: number, limite: number): Graduation[] =>
    Array.from({ length: Math.ceil(fin / pas) }, (_, rang) => ({ rang, milieu: (rang + 0.5) * pas, position: origine + (rang + 0.5) * pas * echelle }))
      .filter((g) => g.rang % saut === 0 && g.position >= 0 && g.position <= limite && g.milieu >= debut && g.milieu <= fin)
      .map(({ rang, position }) => ({ rang, position }));
  const [gauche, dessus, droite, dessous] = etendue;
  return {
    colonnes: axe(x0, gauche, droite, large), lignes: axe(y0, dessus, dessous, haut),
    bord: { gauche: Math.max(0, x0 + gauche * echelle), droite: Math.min(large, x0 + droite * echelle), haut: Math.max(0, y0 + dessus * echelle), bas: Math.min(haut, y0 + dessous * echelle) },
  };
}
