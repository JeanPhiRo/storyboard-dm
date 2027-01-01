// Fiche d'un PNJ : textes réécrits par le MJ et place des sections, propres à chaque PNJ.
// Tout est gardé avec les textes du MJ, sous « pnj/<id>/… » : cela vaut pour toutes les parties de l'aventure.
import { z } from 'zod';
import type { Aventure, Pnj } from '../modele/pack';
import type { Partie } from '../modele/partie';
import { echanger, type GroupeInfos } from './revelations';

export const cleFiche = (pnjId: string, quoi: 'description' | 'jouer' | 'dialogues' | 'sections') => `pnj/${pnjId}/${quoi}`;

/** « Comment le jouer » en un seul texte : une puce par conseil. */
export const jouerDuPack = (pnj: Pick<Pnj, 'personnalite'>) => pnj.personnalite.map((t) => `- ${t}`).join('\n');

// ——— Dialogues : des répliques rangées par situation ———
const Dialogues = z.array(z.object({ titre: z.string(), textes: z.array(z.string()) }));
const avecIds = (l: z.infer<typeof Dialogues>): GroupeInfos[] => l.map((g, n) => ({ titre: g.titre, infos: g.textes.map((texte, i) => ({ id: `${n}-${i}`, texte })) }));
/** Forme gardée : les situations sans réplique disparaissent. */
export const ecrireDialogues = (l: GroupeInfos[]) => JSON.stringify(l.map((g) => ({ titre: g.titre.trim(), textes: g.infos.map((i) => i.texte.trim()).filter(Boolean) })).filter((g) => g.textes.length));

type AvecDialogues = Pick<Aventure, 'scenes'> & Partial<Pick<Aventure, 'pnj'>>;

export function dialoguesDuPack(av: AvecDialogues, pnjId: string): GroupeInfos[] {
  const siens = av.pnj?.find((p) => p.id === pnjId)?.dialogues;
  if (siens) return avecIds(siens);
  const l: z.infer<typeof Dialogues> = [];
  for (const d of av.scenes.flatMap((s) => s.dialogues.filter((x) => x.pnj === pnjId))) {
    const dernier = l.at(-1), titre = d.quand ?? '';
    if (dernier?.titre === titre) dernier.textes.push(d.texte); else l.push({ titre, textes: [d.texte] });
  }
  return avecIds(l);
}
export function dialoguesDe(av: AvecDialogues, pnjId: string, garde: string | undefined): GroupeInfos[] {
  try { return avecIds(Dialogues.parse(JSON.parse(garde ?? ''))); } catch { return dialoguesDuPack(av, pnjId); }
}
/** undefined si les dialogues reviennent à ceux du pack. */
export function garderDialogues(av: AvecDialogues, pnjId: string, groupes: GroupeInfos[]): string | undefined {
  const propres = ecrireDialogues(groupes);
  return propres === ecrireDialogues(dialoguesDuPack(av, pnjId)) ? undefined : propres;
}

/** Répliques dites après une modification : une réplique corrigée ou déplacée reste cochée, une réplique retirée est oubliée. */
export function suivreDits(dits: Record<string, number>, avant: GroupeInfos[], apres: GroupeInfos[]): Record<string, number> {
  const anciens = new Map(avant.flatMap((g) => g.infos).map((i) => [i.id, i.texte]));
  return Object.fromEntries(apres.flatMap((g) => g.infos).flatMap((i) => {
    const texte = i.texte.trim(), heure = dits[texte] ?? dits[anciens.get(i.id) ?? ''];
    return texte && heure ? [[texte, heure]] : [];
  }));
}

/** Un nouveau pack corrige des répliques : les coches d'une partie suivent, PNJ par PNJ, si les dialogues gardent la même forme. */
export function suivreDitsDuPack(p: Partie, avant: (pnjId: string) => GroupeInfos[], apres: (pnjId: string) => GroupeInfos[]): Partie {
  const forme = (l: GroupeInfos[]) => l.map((g) => g.infos.length).join();
  let change = false;
  const pnj = Object.fromEntries(Object.entries(p.pnj).map(([id, e]) => {
    if (!e.dits || Object.keys(e.dits).length === 0) return [id, e];
    const a = avant(id), b = apres(id);
    if (forme(a) !== forme(b) || ecrireDialogues(a) === ecrireDialogues(b)) return [id, e];
    change = true;
    return [id, { ...e, dits: suivreDits(e.dits, a, b) }];
  }));
  return change ? { ...p, pnj } : p;
}

// ——— Place des sections, sur deux colonnes ———
export const SECTIONS = { quetes: 'Ses quêtes', dialogues: 'Dialogues', jouer: 'Comment le jouer', faction: 'Sa faction', reveler: 'À révéler', notes: 'Notes MJ' };
export type Section = keyof typeof SECTIONS;
export type Places = [Section[], Section[]];
export const PLACES_DEPART: Places = [['quetes', 'dialogues', 'jouer', 'faction'], ['reveler', 'notes']];

/** Une section inconnue est oubliée, une section manquante rejoint la fin de sa colonne de départ. */
function completer(lu: string[][], depart: Places): Places {
  const vues = new Set<string>();
  const propres = lu.map((c) => c.filter((s): s is Section => s in SECTIONS && !vues.has(s) && !!vues.add(s)));
  return depart.map((c, n) => [...propres[n], ...c.filter((s) => !vues.has(s))]) as Places;
}
/** Ordre de départ de ce PNJ : celui du pack, sinon le même pour tous. */
export const placesDuPack = (pnj: Pick<Pnj, 'sections'>): Places => (pnj.sections ? completer(pnj.sections, PLACES_DEPART) : PLACES_DEPART);
/** Places choisies par le MJ, sinon celles de départ. */
export function placesDe(garde: string | undefined, depart = PLACES_DEPART): Places {
  try { return completer(z.array(z.array(z.string())).length(2).parse(JSON.parse(garde ?? '')), depart); } catch { return depart; }
}
export const garderPlaces = (p: Places, depart = PLACES_DEPART) => (JSON.stringify(p) === JSON.stringify(depart) ? undefined : JSON.stringify(p));

/** Échange une section avec sa voisine visible : les sections absentes de la fiche ne comptent pas comme un rang. */
export function monterSection(p: Places, s: Section, sens: 1 | -1, visibles: Section[]): Places {
  return p.map((c) => {
    const vues = c.filter((x) => visibles.includes(x)), voisine = vues[vues.indexOf(s) + sens];
    return c.includes(s) && voisine ? echanger(c, c.indexOf(s), c.indexOf(voisine)) : c;
  }) as Places;
}
/** L'autre colonne, à la même hauteur parmi les sections visibles. */
export function changerColonne(p: Places, s: Section, visibles: Section[]): Places {
  const vues = (c: Section[]) => c.filter((x) => visibles.includes(x));
  const rang = Math.max(...p.map((c) => vues(c).indexOf(s)));
  return p.map((c) => {
    if (c.includes(s)) return c.filter((x) => x !== s);
    const suivante = vues(c)[rang], n = suivante ? c.indexOf(suivante) : c.length;
    return [...c.slice(0, n), s, ...c.slice(n)];
  }) as Places;
}
