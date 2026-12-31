import type { Joueur, Personnage } from '../modele/partie';

// Races et classes proposées à la création d'un personnage, et reprise des anciennes fiches « Classe et race ».
export const RACES = ['Demi-elfe', 'Demi-orc', 'Drakéide', 'Elfe', 'Gnome', 'Halfelin', 'Humain', 'Nain', 'Tieffelin'];
export const CLASSES = ['Barbare', 'Barde', 'Clerc', 'Druide', 'Ensorceleur', 'Guerrier', 'Magicien', 'Moine', 'Occultiste', 'Paladin', 'Rôdeur', 'Roublard'];

const simple = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// Formes au féminin comprises : « Magicienne », « Rôdeuse », « Humaine ».
const FEMININS: Record<string, string> = { ensorceleuse: 'Ensorceleur', guerriere: 'Guerrier', magicienne: 'Magicien', rodeuse: 'Rôdeur', roublarde: 'Roublard', druidesse: 'Druide', paladine: 'Paladin', humaine: 'Humain', naine: 'Nain', halfeline: 'Halfelin', tieffeline: 'Tieffelin' };
const reconnaitre = (mot: string, liste: string[]) => liste.find((x) => simple(x) === simple(mot)) ?? liste.find((x) => x === FEMININS[simple(mot)]);

/** « Guerrier nain » devient Guerrier + Nain. Si la classe n'est pas reconnue, le texte reste tel quel dans la classe. */
export function separerClasseRace(texte: string): { classe: string; race: string } {
  const mots = texte.split(/[\s,/]+/).filter(Boolean);
  const i = mots.findIndex((m) => reconnaitre(m, CLASSES));
  if (i < 0) return { classe: texte.trim(), race: '' };
  const reste = mots.filter((_, k) => k !== i).join(' ');
  return { classe: reconnaitre(mots[i], CLASSES)!, race: reconnaitre(reste, RACES) ?? reste.charAt(0).toUpperCase() + reste.slice(1) };
}

/** Race et classe d'une fiche, anciennes fiches comprises. */
export function identite(pj: Personnage): { classe: string; race: string } {
  return pj.race === undefined ? separerClasseRace(pj.classe) : { classe: pj.classe, race: pj.race };
}

/** « Nain · Guerrier », vide si rien n'est renseigné. */
export function libelleIdentite(pj: Personnage): string {
  const { race, classe } = identite(pj);
  return [race, classe].filter(Boolean).join(' · ');
}

/** Joueur d'une fiche : celui qui porte déjà ce nom, sinon celui de la fiche (renommé), sinon `undefined` (à créer). */
export function joueurPour(joueurs: Joueur[], joueurId: string, saisi: string): Joueur | undefined {
  const nom = saisi.trim();
  const actuel = joueurs.find((j) => j.id === joueurId);
  if (!nom || actuel?.nom === nom) return actuel;
  return joueurs.find((j) => j.nom === nom) ?? (actuel && { ...actuel, nom });
}

// Langues du Manuel des joueurs. Le livret écrit « elfe » pour l'elfique.
export const LANGUES: [string, string[]][] = [
  ['Courantes', ['Commun', 'Elfique', 'Géant', 'Gnome', 'Gobelin', 'Halfelin', 'Nain', 'Orc']],
  ['Rares', ['Abyssal', 'Céleste', 'Commun des profondeurs', 'Draconique', 'Infernal', 'Primordial', 'Profond', 'Sylvestre']],
  ['Secrètes', ['Argot des voleurs', 'Druidique']],
];
const PAR_RACE: Record<string, string[]> = {
  'Demi-elfe': ['Commun', 'Elfique'], 'Demi-orc': ['Commun', 'Orc'], Drakéide: ['Commun', 'Draconique'], Elfe: ['Commun', 'Elfique'], Gnome: ['Commun', 'Gnome'],
  Halfelin: ['Commun', 'Halfelin'], Humain: ['Commun'], Nain: ['Commun', 'Nain'], Tieffelin: ['Commun', 'Infernal'],
};
const PAR_CLASSE: Record<string, string[]> = { Druide: ['Druidique'], Roublard: ['Argot des voleurs'] };

/** Langues que donnent la race et la classe, sans celles que le joueur choisit. Une race libre reconnue par son premier mot (« Nain des collines »). */
export function languesDOffice(race: string, classe: string): string[] {
  const r = reconnaitre(race, RACES) ?? reconnaitre(race.split(/\s+/)[0] ?? '', RACES);
  return [...(r ? PAR_RACE[r] : []), ...(PAR_CLASSE[classe] ?? [])];
}

export function languesDe(pj: Personnage): string[] {
  const { race, classe } = identite(pj);
  return pj.langues ?? languesDOffice(race, classe);
}

/** Change de race ou de classe : les langues d'office suivent, celles ajoutées à la main restent. */
export function suivreIdentite(langues: string[], avant: string[], apres: string[]): string[] {
  return [...new Set([...apres, ...langues.filter((l) => !avant.includes(l))])];
}

/** Qui parle quoi : les langues les plus partagées d'abord. */
export function languesDuGroupe(groupe: Personnage[]): { langue: string; qui: Personnage[] }[] {
  const toutes = [...new Set(groupe.flatMap(languesDe))];
  return toutes.map((langue) => ({ langue, qui: groupe.filter((pj) => languesDe(pj).includes(langue)) }))
    .sort((a, b) => b.qui.length - a.qui.length || a.langue.localeCompare(b.langue, 'fr'));
}
