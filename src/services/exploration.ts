// Écran du plateau : la carte d'une étape, avec le groupe seul ou avec le combat qui s'y joue.
import type { Aventure } from '../modele/pack';
import type { Combat, Partie } from '../modele/partie';
import { pionsDuGroupe, preparerCombat, viderPlateau } from './combat';
import { memeCarte } from './partie';

/** Pions de la carte de cette scène : ceux du combat qui s'y joue ou s'y est terminé, sinon le groupe seul,
 * sous la forme d'un combat terminé pour servir au même plateau : ni tour, ni cible, ni portée de tir. */
export function explorationDe(av: Aventure, p: Partie, scene: string): Combat {
  if (p.combat && memeCarte(av, scene, p.combat.scene)) return { ...p.combat, scene };
  return { scene, termine: true, round: 0, actif: 0, combattants: preparerCombat(av, p, scene).combattants.filter((c) => c.camp === 'pj') };
}

/** Prépare l'écran du plateau : le groupe est posé au départ de la scène, s'il n'est pas déjà sur cette carte. Rien ne change chez les joueurs. */
export function ouvrirPlateau(av: Aventure, p: Partie, scene: string): Partie {
  // Depuis un combat, l'étape consultée peut être sur une autre carte : on revient à celle du combat.
  const r = memeCarte(av, scene, p.sceneCourante) ? p : { ...p, sceneCourante: scene };
  if (memeCarte(av, scene, r.combat?.scene)) return r;
  // Les pions d'un combat terminé ailleurs sont rangés ; ses renforts les retrouveront.
  const range = viderPlateau(r);
  if (memeCarte(av, scene, r.plateau?.scene)) return { ...range, plateau: r.plateau };
  return { ...range, plateau: { scene, pions: pionsDuGroupe(explorationDe(av, range, scene)) } };
}

export function deplacerPion(av: Aventure, p: Partie, scene: string, id: string, x: number, y: number): Partie {
  if (p.combat && memeCarte(av, scene, p.combat.scene)) {
    return { ...p, combat: { ...p.combat, combattants: p.combat.combattants.map((c) => (c.id === id ? { ...c, x, y } : c)) } };
  }
  return { ...p, plateau: { scene, pions: { ...pionsDuGroupe(explorationDe(av, p, scene)), [id]: { x, y } } } };
}
