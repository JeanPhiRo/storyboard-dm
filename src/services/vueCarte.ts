// Zoom et déplacement de la carte du MJ. Vue = point de la carte au centre de l'écran, et nombre de pixels par unité de carte.
export interface VueCarte { x: number; y: number; echelle: number }
export type CadreCarte = [number, number, number, number];
type Taille = [number, number];
interface Repere { largeur: number; hauteur: number; taillecase: number }

const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Vue qui montre un cadre en entier (toute la carte sans cadre). */
export function vueDuCadre(cadre: CadreCarte | undefined, carte: Repere, [large, haut]: Taille): VueCarte {
  const [x, y, w, h] = cadre ?? [0, 0, carte.largeur, carte.hauteur];
  return { x: x + w / 2, y: y + h / 2, echelle: Math.min(large / w, haut / h) };
}

export function cadreDeVue(v: VueCarte, [large, haut]: Taille): CadreCarte {
  const w = large / v.echelle, h = haut / v.echelle;
  return [v.x - w / 2, v.y - h / 2, w, h];
}

/** Le centre de l'écran reste toujours sur la carte : impossible de la perdre. */
function garder(v: VueCarte, carte: Repere): VueCarte {
  return { ...v, x: entre(v.x, 0, carte.largeur), y: entre(v.y, 0, carte.hauteur) };
}

/** Zoome en gardant sous le curseur le même point de la carte. `ex`, `ey` : curseur, en pixels depuis le coin du plateau.
 * On va de la carte entière (ou du cadrage de départ s'il est plus large) à une case d'au plus 200 pixels. */
export function zoomer(v: VueCarte, facteur: number, [ex, ey]: Taille, taille: Taille, carte: Repere, depart: VueCarte): VueCarte {
  const min = Math.min(vueDuCadre(undefined, carte, taille).echelle, depart.echelle);
  const echelle = entre(v.echelle * facteur, min, Math.max(200 / carte.taillecase, depart.echelle));
  const dx = ex - taille[0] / 2, dy = ey - taille[1] / 2;
  return garder({ x: v.x + dx / v.echelle - dx / echelle, y: v.y + dy / v.echelle - dy / echelle, echelle }, carte);
}

/** Fait glisser la carte de `dx`, `dy` pixels. */
export function glisser(v: VueCarte, dx: number, dy: number, carte: Repere): VueCarte {
  return garder({ ...v, x: v.x - dx / v.echelle, y: v.y - dy / v.echelle }, carte);
}
