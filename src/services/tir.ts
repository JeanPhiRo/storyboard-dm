// Tir à distance : jusqu'où un combattant tire sans désavantage, et sur qui. L'app ne connaît ni les murs ni les abris.
import type { Aventure, Carte } from '../modele/pack';
import type { Combat, Combattant, Personnage } from '../modele/partie';
import { adversaires, armeDe, effetCache } from './combat';

export interface Tir { arme: string; normale: number; /** Inconnue pour un personnage : sa fiche ne donne que la portée normale. */ longue?: number }

const HORS_COMBAT = ['Inconscient', 'Neutralisé', 'Paralysé', 'Étourdi', 'Pétrifié'];
const nombres = (portee: string) => (portee.match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => parseFloat(x.replace(',', '.')));

/** Personnage : la portée notée dans sa fiche. Créature : l'arme choisie, si elle tire (« 24 / 96 m » : normale puis longue). */
export function tirDe(av: Aventure, personnages: Personnage[], c: Combattant): Tir | undefined {
  if (c.camp === 'pj') {
    const normale = personnages.find((x) => x.id === c.ref)?.porteeTir;
    return normale ? { arme: 'Tir', normale } : undefined;
  }
  const arme = armeDe(av, c);
  if (!arme || !/distance/i.test(arme.genre)) return undefined;
  const [normale, longue = normale] = nombres(arme.portee);
  return normale ? { arme: arme.nom, normale, longue } : undefined;
}

type Repere = Pick<Carte, 'taillecase' | 'caseMetres'>;
const metresParUnite = (carte: Repere) => (carte.caseMetres ?? 1.5) / carte.taillecase;

/** Rayon d'une distance en mètres, dans le repère de la carte. */
export const rayon = (metres: number, carte: Repere) => metres / metresParUnite(carte);

const distance = (a: Combattant, b: Combattant, carte: Repere) => Math.hypot(a.x - b.x, a.y - b.y) * metresParUnite(carte);
// Cases voisines, en diagonale aussi. La marge absorbe les arrondis de position.
const auContact = (a: Combattant, b: Combattant, carte: Repere) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= carte.taillecase * 1.05;

/** Un ennemi au contact qui voit le tireur et peut agir : tous ses tirs ont un désavantage. */
export function geneur(c: Combat, tireur: Combattant, carte: Repere): Combattant | undefined {
  if (tireur.cache) return undefined;
  return c.combattants.find((x) => adversaires(tireur, x) && x.pv > 0 && !x.etats.some((e) => e === 'Aveuglé' || HORS_COMBAT.includes(e)) && auContact(tireur, x, carte));
}

/** Ennemis encore debout que le tireur peut viser sans désavantage. Un ennemi caché en donne un, sauf si le tireur l'est aussi. */
export function ciblesNettes(c: Combat, tireur: Combattant, tir: Tir, carte: Repere): string[] {
  if (geneur(c, tireur, carte)) return [];
  return c.combattants.filter((x) => adversaires(tireur, x) && x.pv > 0 && (!x.cache || tireur.cache) && distance(tireur, x, carte) <= tir.normale + 0.01).map((x) => x.id);
}

/** Ce qui change le jet d'attaque : caché ou non, et pour un tir la distance et le contact. Avantage et désavantage s'annulent. */
export function effetSurJet(av: Aventure, personnages: Personnage[], c: Combat, attaquant: Combattant, cible: Combattant, carte?: Repere): string | undefined {
  const cache = effetCache(attaquant, cible);
  const tir = tirDe(av, personnages, attaquant);
  if (!tir || !carte) return cache;
  // L'app ne sait pas avec quoi un personnage attaque : contre un voisin, on suppose le corps à corps.
  if (attaquant.camp === 'pj' && auContact(attaquant, cible, carte)) return cache;
  const d = distance(attaquant, cible, carte);
  if (tir.longue !== undefined && d > tir.longue + 0.01) return `Hors de portée : ${tir.arme} tire à ${tir.longue} m au plus`;
  const proche = geneur(c, attaquant, carte);
  const gene = proche ? `${proche.nom} est au contact` : d > tir.normale + 0.01 ? `au-delà de ${tir.normale} m` : undefined;
  if (!gene) return cache;
  if (cache?.startsWith('Avantage')) return `Jet normal : l’avantage (caché) et le désavantage (${gene}) s’annulent`;
  // Les deux cachés : avantage et désavantage s'annulent déjà, un désavantage de plus n'y change rien.
  if (attaquant.cache && cible.cache) return undefined;
  return `Désavantage : ${gene}`;
}
