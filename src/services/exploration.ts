// Écran du plateau : la carte d'une étape, avec le groupe seul ou avec le combat qui s'y joue.
import type { Aventure } from '../modele/pack';
import type { Combat, Partie } from '../modele/partie';
import { annulerPreparation, bilanDe, enAttente, garderPlaces, pionsDuGroupe, preparerAvecCompagnons, preparerCombat, viderPlateau } from './combat';
import { carteDejaAffichee, memeCarte } from './partie';

/** Pions de la carte de cette scène : ceux du combat qui s'y joue ou s'y est terminé, sinon le groupe seul,
 * sous la forme d'un combat terminé pour servir au même plateau : ni tour, ni cible, ni portée de tir. */
export function explorationDe(av: Aventure, p: Partie, scene: string): Combat {
  if (p.combat && memeCarte(av, scene, p.combat.scene)) return { ...p.combat, scene };
  return { scene, termine: true, round: 0, actif: 0, combattants: groupe(av, p, scene) };
}

const groupe = (av: Aventure, p: Partie, scene: string) => preparerCombat(av, p, scene).combattants.filter((c) => c.camp === 'pj');

/** Le groupe d'aujourd'hui est toujours sur la carte, même s'il a changé depuis le combat qui s'y trouve.
 * Combat en cours : on ne touche pas à la liste du MJ, sauf si elle n'a aucun personnage. */
function avecLeGroupe(av: Aventure, p: Partie, c: Combat): Partie {
  const pjs = c.combattants.filter((x) => x.camp === 'pj');
  if (!c.termine && pjs.length > 0) return p;
  const actuels = groupe(av, garderPlaces(av, p, c.scene, pionsDuGroupe(c)), c.scene);
  const manquants = actuels.filter((x) => !pjs.some((k) => k.id === x.id));
  const partis = c.termine ? pjs.filter((x) => !p.personnages.some((k) => k.id === x.ref)) : [];
  if (manquants.length + partis.length === 0) return p;
  // Ajoutés en fin de liste : le tour en cours ne change pas.
  return { ...p, combat: { ...c, combattants: [...c.combattants.filter((x) => !partis.includes(x)), ...manquants] } };
}

/** Prépare l'écran du plateau : chaque personnage est à sa dernière place sur cette carte, sinon au départ de la scène.
 * Rien ne s'affiche chez les joueurs. */
export function ouvrirPlateau(av: Aventure, p: Partie, scene: string): Partie {
  // Depuis un combat, l'étape consultée peut être sur une autre carte : on revient à celle du combat.
  const r = memeCarte(av, scene, p.sceneCourante) ? p : { ...p, sceneCourante: scene };
  if (r.combat && memeCarte(av, scene, r.combat.scene)) return avecLeGroupe(av, r, r.combat);
  // Les pions d'un combat terminé ailleurs sont rangés ; ses renforts les retrouveront.
  const range = viderPlateau(av, r);
  return garderPlaces(av, range, scene, pionsDuGroupe(explorationDe(av, range, scene)));
}

/** Bouton « Village » : les joueurs quittent l'image du lieu et retrouvent la carte. Un écran noir, la région ou un combat en cours restent. */
export function revenirAuVillage(av: Aventure, p: Partie, quartier: string): Partie {
  const r = ouvrirPlateau(av, p, quartier);
  const enCombat = !!p.combat && !p.combat.termine;
  return enCombat || p.ecran.mode === 'noir' || p.ecran.mode === 'region' ? r : { ...r, ecran: { mode: 'carte', scene: r.sceneCourante, ...(carteDejaAffichee(av, p, r.sceneCourante) && p.ecran.centre && { centre: p.ecran.centre }) } };
}

/** Bouton « Ouvrir le plateau » d'une étape. Des ennemis debout y attendent : la préparation du combat s'ouvre aussitôt. Sinon, le plateau.
 * Un combat se joue déjà, à cette étape ou à une autre : on y retourne, rien ne bouge.
 * Rien ne change chez les joueurs : ni leur écran, ni ce qui est dévoilé. */
export function entrerEtape(av: Aventure, p: Partie, scene: string): Partie {
  const c = p.combat;
  if (c && !c.preparation && !c.termine) return p;
  // Préparation d'une autre étape où rien n'a été saisi : elle ne bloque pas la suite de l'exploration.
  const vierge = c?.preparation && !c.reprise && !c.renforts && !c.surprise && c.scene !== scene && c.combattants.every((x) => x.camp !== 'pj' || x.init === 0);
  const r = ouvrirPlateau(av, vierge ? annulerPreparation(av, p) : p, scene);
  if ((r.combat && !r.combat.termine) || bilanDe(r, scene)) return r;
  const range = viderPlateau(av, r);
  if (!enAttente(av, range, scene).some((e) => e.ici === scene && e.pion.camp === 'monstre')) return r;
  return { ...range, sceneCourante: scene, combat: preparerAvecCompagnons(av, range, scene) };
}

export function deplacerPion(av: Aventure, p: Partie, scene: string, id: string, x: number, y: number): Partie {
  if (p.combat && memeCarte(av, scene, p.combat.scene) && p.combat.combattants.some((c) => c.id === id)) {
    return { ...p, combat: { ...p.combat, combattants: p.combat.combattants.map((c) => (c.id === id ? { ...c, x, y } : c)) } };
  }
  const groupe = pionsDuGroupe(explorationDe(av, p, scene));
  if (!groupe[id]) return { ...p, ennemis: { ...p.ennemis, [id]: { ...p.ennemis?.[id], x, y } } };
  return garderPlaces(av, p, scene, { ...groupe, [id]: { x, y } });
}

/** Partie d'une version précédente : les places sont reprises des combats terminés, puis du dernier plateau ouvert. */
export function reprendrePositions(av: Aventure, p: Partie): Partie {
  if (p.positions) return p;
  const { plateau, ...reste } = p as Partie & { plateau?: { scene: string; pions: Record<string, { x: number; y: number }> } };
  const bilans = Object.entries(p.bilans ?? {}).flatMap(([scene, b]) => (b.plateau ? [{ scene, pions: pionsDuGroupe(b.plateau) }] : []));
  return [...bilans, ...(plateau ? [plateau] : [])].reduce((r, { scene, pions }) => garderPlaces(av, r, scene, pions), { ...reste, positions: {} } as Partie);
}
