// Étapes de l'aventure rangées par partie et par section, pour la colonne du storyboard.
// Une partie ou une section n'est pas une étape : elle n'a pas de statut, elle se plie et se déplie.
import type { Aventure } from '../modele/pack';

type Scene = Aventure['scenes'][number];
export interface Bloc { nom?: string; scenes: Scene[] }

const sectionDe = (s: Scene) => s.section ?? s.groupe;
export const idSection = (chapitre: string, nom: string) => `${chapitre}/${nom}`;

/** Étape à laquelle appartient une scène : un combat rattaché renvoie à la sienne, toute autre scène à elle-même. */
export const etapeDe = (av: Aventure, id: string): string => {
  const parent = av.scenes.find((s) => s.id === id)?.combatDe;
  return parent && av.scenes.some((s) => s.id === parent) ? parent : id;
};

/** Combat rattaché à une étape, s'il y en a un. */
export const combatRattache = (av: Aventure, etape: string): Scene | undefined => av.scenes.find((s) => s.combatDe === etape && etapeDe(av, s.id) === etape);

/** Scènes qui sont des étapes : les combats rattachés n'en sont pas. */
export const etapesDuPack = (av: Aventure): Scene[] => av.scenes.filter((s) => etapeDe(av, s.id) === s.id);

export function nomEtape(av: Aventure, id: string): string {
  if (id === 'intro') return 'Introduction';
  const s = av.scenes.find((x) => x.id === id);
  return s ? `${s.numero !== undefined ? `${s.numero} - ` : ''}${s.titre}` : id;
}

/** Scènes d'un chapitre dans l'ordre de jeu, celles d'une même section réunies. Sans nom : hors section. */
export function blocsDuChapitre(av: Aventure, chapitre: string): Bloc[] {
  const blocs: Bloc[] = [];
  for (const s of etapesDuPack(av).filter((x) => x.chapitre === chapitre)) {
    const dernier = blocs[blocs.length - 1];
    if (dernier && dernier.nom === sectionDe(s)) dernier.scenes.push(s);
    else blocs.push({ nom: sectionDe(s), scenes: [s] });
  }
  return blocs;
}

/** Titres à déplier pour voir une étape : sa partie, puis sa section. L'introduction est rangée dans la première partie. */
export function cheminEtape(av: Aventure, id?: string): string[] {
  if (id === 'intro') return av.chapitres[0] ? [av.chapitres[0].id] : [];
  const s = av.scenes.find((x) => x.id === id);
  if (!s) return [];
  const nom = sectionDe(s);
  return nom ? [s.chapitre, idSection(s.chapitre, nom)] : [s.chapitre];
}
