// Nom des cases d'une carte : lettres pour les lignes, nombres pour les colonnes.

/** 0 donne A, 25 donne Z, puis AA, AB… */
export function lettres(rang: number): string {
  return (rang >= 26 ? lettres(Math.floor(rang / 26) - 1) : '') + String.fromCharCode(65 + (rang % 26));
}

export interface Graduation { rang: number; position: number }

/** Où écrire les repères, en pixels depuis le coin de la zone d'affichage. Seules les cases dont le milieu est visible en ont un.
 * `gauche` et `haut` : bord de la carte à l'écran, ou de la zone si la carte en déborde. `mini` : écart minimal entre deux repères. */
export function graduations(carte: { largeur: number; hauteur: number; taillecase: number }, cadre: [number, number, number, number] | undefined,
  [large, haut]: [number, number], mini: number): { colonnes: Graduation[]; lignes: Graduation[]; gauche: number; haut: number } {
  const [x, y, w, h] = cadre ?? [0, 0, carte.largeur, carte.hauteur];
  // Même calcul que l'affichage de la carte : entière dans la zone, et centrée.
  const echelle = Math.min(large / w, haut / h);
  const x0 = (large - w * echelle) / 2 - x * echelle, y0 = (haut - h * echelle) / 2 - y * echelle;
  const pas = carte.taillecase * echelle;
  const saut = Math.max(1, Math.ceil(mini / pas));
  const axe = (origine: number, longueur: number, limite: number): Graduation[] =>
    Array.from({ length: Math.ceil(longueur / carte.taillecase - 0.05) }, (_, rang) => ({ rang, position: origine + (rang + 0.5) * pas }))
      .filter((g) => g.rang % saut === 0 && g.position >= 0 && g.position <= limite && (g.rang + 0.5) * carte.taillecase <= longueur);
  return { colonnes: axe(x0, carte.largeur, large), lignes: axe(y0, carte.hauteur, haut), gauche: Math.max(0, x0), haut: Math.max(0, y0) };
}
