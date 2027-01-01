// Musiques et illustrations choisies par le MJ pour chaque étape. Elles valent pour toutes les parties d'une aventure.
import type { Aventure } from '../modele/pack';
import type { Ambiances, ChoixEtape, Musique, TypeListe } from '../modele/partie';
import { etapesDuPack } from './etapes';

/** Dossier des images ajoutées par le MJ, à côté de celles du pack : une mise à jour du pack ne les efface pas. */
export const DOSSIER_PERSO = 'perso/';
/** Portraits des personnages : dans le dossier du MJ (gardés et exportés comme ses images), mais hors de la galerie des étapes. */
export const DOSSIER_PORTRAITS = `${DOSSIER_PERSO}portraits/`;

/** Fixe ou retire (`undefined`) un choix pour une ou plusieurs étapes. */
export function choisir(a: Ambiances, etapes: string[], champ: keyof ChoixEtape, valeur: string | undefined): Ambiances {
  const r = { ...a };
  for (const id of etapes) {
    const { [champ]: _, ...reste } = r[id] ?? {};
    const choix: ChoixEtape = valeur ? { ...reste, [champ]: valeur } : reste;
    if (Object.keys(choix).length) r[id] = choix; else delete r[id];
  }
  return r;
}

/** Réunit deux jeux de choix, étape par étape ; en cas de désaccord, `prioritaires` l'emporte. */
export function fusionner(base: Ambiances, prioritaires: Ambiances): Ambiances {
  const r = { ...base };
  for (const [id, c] of Object.entries(prioritaires)) {
    const definis = Object.fromEntries(Object.entries(c).filter(([, v]) => v)) as ChoixEtape;
    if (Object.keys(definis).length) r[id] = { ...r[id], ...definis };
  }
  return r;
}

export function illustrationPack(av: Aventure, etape: string): string | undefined {
  return etape === 'intro' ? av.chapitres[0]?.illustration : av.scenes.find((s) => s.id === etape)?.illustration;
}

/** L'aventure avec les illustrations du MJ. Une image absente de cet ordinateur (sauvegarde venue d'ailleurs) laisse celle du pack. */
export function illustrer(av: Aventure, a: Ambiances, images: string[]): Aventure {
  const choisie = (id: string) => { const c = a[id]?.illustration; return c && images.includes(c) ? c : undefined; };
  const intro = choisie('intro');
  return {
    ...av,
    chapitres: intro ? av.chapitres.map((c, i) => (i === 0 ? { ...c, illustration: intro } : c)) : av.chapitres,
    scenes: av.scenes.map((s) => { const i = choisie(s.id); return i ? { ...s, illustration: i } : s; }),
  };
}

/** Étapes qui utilisent un morceau ou une image. */
export function etapesAvec(av: Aventure, a: Ambiances, valeur: string): string[] {
  return ['intro', ...etapesDuPack(av).map((s) => s.id)].filter((id) => a[id]?.ambiance === valeur || a[id]?.illustration === valeur);
}

export const NOMS_TYPES: Record<TypeListe, string> = { aventure: 'Aventure', inquietante: 'Inquiétante', combat: 'Combat' };
export const estListe = (v: string): v is TypeListe => v in NOMS_TYPES;

/** Musique par défaut d'une étape : « aventure », « inquietante » ou l'identifiant d'un morceau spécifique.
 * Un morceau déplacé dans une autre liste emmène ses étapes vers cette liste. Sans choix, ou morceau supprimé : aventure. */
export function musiqueEtape(a: Ambiances, etape: string, musiques: Musique[]): string {
  const choix = a[etape]?.ambiance;
  if (choix === 'inquietante') return choix;
  const m = musiques.find((x) => x.id === choix);
  if (m?.type === 'specifique') return m.id;
  return m?.type === 'inquietante' ? 'inquietante' : 'aventure';
}

/** Ce que le MJ peut lancer depuis une étape, le choix par défaut en premier. En combat, la musique de combat passe devant. */
export function choixMusiques(a: Ambiances, etape: string, musiques: Musique[], enCombat: boolean): string[] {
  const defaut = musiqueEtape(a, etape, musiques);
  return [...new Set(enCombat ? ['combat', 'aventure', 'inquietante', defaut] : [defaut, 'aventure', 'inquietante', 'combat'])];
}

/** Morceau suivant d'une liste, en boucle. Sans précédent (ou s'il a quitté la liste) : le premier. */
export function morceauSuivant(musiques: Musique[], type: TypeListe, precedent: string | undefined): Musique | undefined {
  const liste = musiques.filter((m) => m.type === type);
  return liste[(liste.findIndex((m) => m.id === precedent) + 1) % liste.length];
}

/** Versions précédentes : un morceau « ambiance » choisi pour une étape devient spécifique, les autres vont dans l'aventure. */
export function convertirMusiques(musiques: Musique[], choix: Ambiances[]): Musique[] {
  const utilises = new Set(choix.flatMap((a) => Object.values(a).map((c) => c.ambiance)));
  return musiques.map((m) => ((m.type as string) === 'ambiance' ? { ...m, type: utilises.has(m.id) ? 'specifique' : 'aventure' } : m));
}
