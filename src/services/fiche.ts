// Fiches des PNJ et des créatures : textes réécrits par le MJ, place des sections et sections cachées, propres à chaque fiche.
// Tout est gardé avec les textes du MJ, sous « pnj/<id>/… » et « monstre/<id>/… » : cela vaut pour toutes les parties de l'aventure.
import { z } from 'zod';
import type { Aventure, Faction, Monstre, Pnj } from '../modele/pack';
import type { Partie } from '../modele/partie';
import { echanger, type GroupeInfos } from './revelations';

export const cleFiche = (pnjId: string, quoi: 'description' | 'jouer' | 'dialogues' | 'sections' | 'cachees') => `pnj/${pnjId}/${quoi}`;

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
export type Places<S extends string = Section> = [S[], S[]];
export const PLACES_DEPART: Places = [['quetes', 'dialogues', 'jouer', 'faction'], ['reveler', 'notes']];

/** Une section inconnue est oubliée, une section manquante rejoint la fin de sa colonne de départ. */
function completer<S extends string>(lu: string[][], depart: Places<S>): Places<S> {
  const connues: string[] = depart.flat(), vues = new Set<string>();
  const propres = lu.map((c) => c.filter((s): s is S => connues.includes(s) && !vues.has(s) && !!vues.add(s)));
  return depart.map((c, n) => [...propres[n], ...c.filter((s) => !vues.has(s))]) as Places<S>;
}
/** Ordre de départ de ce PNJ : celui du pack, sinon le même pour tous. */
export const placesDuPack = (pnj: Pick<Pnj, 'sections'>): Places => (pnj.sections ? completer(pnj.sections, PLACES_DEPART) : PLACES_DEPART);
/** Places choisies par le MJ, sinon celles de départ. */
export function placesDe<S extends string>(garde: string | undefined, depart: Places<S>): Places<S> {
  try { return completer(z.array(z.array(z.string())).length(2).parse(JSON.parse(garde ?? '')), depart); } catch { return depart; }
}
export const garderPlaces = <S extends string>(p: Places<S>, depart: Places<S>) => (JSON.stringify(p) === JSON.stringify(depart) ? undefined : JSON.stringify(p));

/** Échange une section avec sa voisine visible : les sections absentes de la fiche ne comptent pas comme un rang. */
export function monterSection<S extends string>(p: Places<S>, s: S, sens: 1 | -1, visibles: S[]): Places<S> {
  return p.map((c) => {
    const vues = c.filter((x) => visibles.includes(x)), voisine = vues[vues.indexOf(s) + sens];
    return c.includes(s) && voisine ? echanger(c, c.indexOf(s), c.indexOf(voisine)) : c;
  }) as Places<S>;
}
/** L'autre colonne, à la même hauteur parmi les sections visibles. */
export function changerColonne<S extends string>(p: Places<S>, s: S, visibles: S[]): Places<S> {
  const vues = (c: S[]) => c.filter((x) => visibles.includes(x));
  const rang = Math.max(...p.map((c) => vues(c).indexOf(s)));
  return p.map((c) => {
    if (c.includes(s)) return c.filter((x) => x !== s);
    const suivante = vues(c)[rang], n = suivante ? c.indexOf(suivante) : c.length;
    return [...c.slice(0, n), s, ...c.slice(n)];
  }) as Places<S>;
}

// ——— Sections cachées : absentes de la fiche, réaffichées depuis « Déplacer les sections » ———
const ecrireCachees = (l: string[]) => JSON.stringify([...l].sort());
export const cacheesDuPack = (x: { cachees?: string[] }): string => ecrireCachees(x.cachees ?? []);
/** Sections cachées par le MJ, sinon celles que le pack cache au départ. */
export function cacheesDe(garde: string | undefined, duPack: string[] = []): string[] {
  try { return z.array(z.string()).parse(JSON.parse(garde ?? '')); } catch { return duPack; }
}
/** undefined si c'est le choix du pack. */
export const garderCachees = (l: string[], duPack: string[] = []) => (ecrireCachees(l) === ecrireCachees(duPack) ? undefined : ecrireCachees(l));

// ——— Fiche d'une créature du bestiaire, gardée sous « monstre/<id>/… » ———
export const cleMonstre = (id: string, quoi: 'description' | 'jouer' | 'savoir' | 'sections' | 'cachees') => `monstre/${id}/${quoi}`;
export const SECTIONS_MONSTRE = { tour: 'À son tour', jouer: 'Comment le jouer', chasse: 'Tableau de chasse', carac: 'Capacités spéciales', savoir: 'En savoir plus' };
export type SectionMonstre = keyof typeof SECTIONS_MONSTRE;
export const PLACES_MONSTRE: Places<SectionMonstre> = [['tour', 'jouer', 'savoir'], ['chasse', 'carac']];
/** Ordre de départ de cette créature : celui du pack, sinon le même pour toutes. */
export const placesMonstreDuPack = (m: Pick<Monstre, 'sections'>): Places<SectionMonstre> => (m.sections ? completer(m.sections, PLACES_MONSTRE) : PLACES_MONSTRE);
const PASSIVE = 'Perception passive';
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** « Humanoïde (gobelinoïde) de taille Petite · Neutre Mauvais » en trois valeurs. Écrit autrement : tout reste dans « type ». */
export function identiteMonstre(m: Pick<Monstre, 'type' | 'competences'>) {
  const [, type = m.type, taille = '', alignement = ''] = /^(.+?) de taille (\S+) · (.+)$/.exec(m.type) ?? [];
  return { type, taille, alignement: majuscule(alignement), passive: m.competences?.find((c) => c.nom === PASSIVE)?.valeur };
}
/** Ce que le tableau de la fiche ne montre pas : compétences, sens, langues, résistances. */
export const capacitesMonstre = (m: Pick<Monstre, 'competences'>) => (m.competences ?? []).filter((c) => c.nom !== PASSIVE);
/** Le premier paragraphe du pack sert à jouer ; la suite rejoint « En savoir plus », avec le texte du manuel. */
export function textesMonstre(m: Pick<Monstre, 'description' | 'tactique' | 'savoirPlus'>) {
  const [description, ...suite] = m.description.split(/\n\s*\n/);
  return { description, jouer: (m.tactique ?? []).map((t) => `- ${t}`).join('\n'), savoir: [...suite, m.savoirPlus].filter(Boolean).join('\n\n') };
}

// ——— Page d'une faction, gardée sous « faction/<id>/… » ———
/** « quoi » : description, sections, cachees, ou l'identifiant d'une de ses sections. */
export const cleFaction = (id: string, quoi: string) => `faction/${id}/${quoi}`;
/** « texte » absent : section que le MJ ne réécrit pas ici. */
export interface SectionFaction { id: string; titre: string; texte?: string; secret?: boolean }
/** Sections d'une faction, sur ses deux colonnes de départ. Celles que le pack ajoute librement sont connues par leur titre. */
export function sectionsFaction(f: Faction): [SectionFaction[], SectionFaction[]] {
  const libres = (aCote: boolean) => (f.sections ?? []).filter((s) => !!s.aCote === aCote).map((s) => ({ id: `texte:${s.titre}`, titre: s.titre, texte: s.texte, secret: s.secret }));
  const rangs = (f.rangs ?? []).map((r, n) => `${n + 1}. **${r.nom}**${r.niveau ? ` (niveau ${r.niveau} minimum)` : ''} : ${r.texte}`).join('\n');
  return [
    [{ id: 'dire', titre: 'À dire', texte: f.dire }, { id: 'but', titre: 'Ce qu’elle veut', texte: f.but }, { id: 'methodes', titre: 'Comment elle agit', texte: f.methodes }, ...libres(false)],
    [{ id: 'membres', titre: 'Son membre' }, ...libres(true), ...(rangs ? [{ id: 'rangs', titre: 'Ses rangs', texte: rangs }] : [])],
  ];
}
export const placesFaction = (f: Faction) => sectionsFaction(f).map((c) => c.map((s) => s.id)) as Places<string>;
