// Exploration : les pions du groupe sur une carte à zones, sans combat.
import type { Aventure } from '../modele/pack';
import type { Combat, Partie } from '../modele/partie';
import { pionsDuGroupe, preparerCombat, viderPlateau } from './combat';
import { zonesVoisines } from './partie';

const surLaCarte = (av: Aventure, zone: string, scene: string | undefined) => zonesVoisines(av, zone).some((s) => s.id === scene);

/** Pions de la carte à zones de cette scène : ceux du combat qui s'y est terminé, sinon le groupe seul.
 * Sous la forme d'un combat terminé, pour servir au même plateau : ni tour, ni cible, ni portée de tir. */
export function explorationDe(av: Aventure, p: Partie, scene: string): Combat {
  if (p.combat?.termine && surLaCarte(av, scene, p.combat.scene)) return { ...p.combat, scene };
  return { scene, termine: true, round: 0, actif: 0, combattants: preparerCombat(av, p, scene).combattants.filter((c) => c.camp === 'pj') };
}

/** Pose le groupe à l'entrée de la zone, s'il n'est pas déjà sur cette carte. */
export function ouvrirPlateau(av: Aventure, p: Partie, scene: string): Partie {
  if (surLaCarte(av, scene, p.combat ? p.combat.scene : p.plateau?.scene)) return p;
  // Les pions d'un combat terminé ailleurs sont rangés ; ses renforts les retrouveront.
  const range = viderPlateau(p);
  return { ...range, plateau: { scene, pions: pionsDuGroupe(explorationDe(av, range, scene)) } };
}

export function deplacerPion(av: Aventure, p: Partie, scene: string, id: string, x: number, y: number): Partie {
  if (p.combat?.termine && surLaCarte(av, scene, p.combat.scene)) {
    return { ...p, combat: { ...p.combat, combattants: p.combat.combattants.map((c) => (c.id === id ? { ...c, x, y } : c)) } };
  }
  return { ...p, plateau: { scene, pions: { ...pionsDuGroupe(explorationDe(av, p, scene)), [id]: { x, y } } } };
}
