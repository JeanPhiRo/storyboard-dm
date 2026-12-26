// Flèche d'un combattant vers sa cible, d'un bord de pion à l'autre.
type P = [number, number];
export interface Fleche { debut: P; fin: P; pointe: P[] }

/** `r` : rayon des pions. `anneau` : place laissée autour, pour ne pas couvrir les contours. `double` : les deux se visent,
 * chaque flèche se décale sur sa droite et les deux sens restent lisibles. `autres` : pions sur lesquels la pointe ne doit pas tomber, on croirait
 * qu'ils sont visés. Rien si les pions sont superposés. */
export function flecheVers(a: { x: number; y: number }, b: { x: number; y: number }, r: number, anneau: number, double: boolean, autres: { x: number; y: number }[] = []): Fleche | null {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < r) return null;
  const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
  const cote = double ? r * 0.42 : 0;
  // Point à `l` de l'attaquant vers la cible, et `t` sur le côté.
  const en = (l: number, t = 0): P => [a.x + ux * l - uy * (cote + t), a.y + uy * l + ux * (cote + t)];
  const bord = (rayon: number) => Math.sqrt(rayon * rayon - cote * cote);
  const milieu = en(d - bord(r + anneau) - r * 0.31);
  // Au contact, ou si un autre pion est collé devant la cible, il n'y a pas la place entre les anneaux : une pointe plus petite, à cheval sur les deux bords, évite les codes.
  const serre = d - 2 * bord(r + anneau) < r * 0.62 || autres.some((p) => Math.hypot(p.x - milieu[0], p.y - milieu[1]) < r * 1.3);
  const longueur = r * (serre ? 0.46 : 0.62), demi = r * (serre ? 0.28 : 0.34);
  const bout = d - bord(serre ? r * 0.74 : r + anneau);
  const base = bout - longueur;
  return { debut: en(Math.min(base, bord(r))), fin: en(base), pointe: [en(bout), en(base, demi), en(base, -demi)] };
}
