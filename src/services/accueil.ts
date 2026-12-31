// Règles de l'écran d'accueil : noms d'aventure uniques, fichiers d'export, versions de pack, étape en cours.
import type { Aventure } from '../modele/pack';
import type { Partie } from '../modele/partie';
import { sceneEnCours } from './partie';

/** Forme comparable d'un nom : « Les Lames ! » et « les lames » donneraient le même fichier, donc le même nom. */
export function cleNom(nom: string): string {
  return nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

/** Vrai si une autre partie porte déjà ce nom. `saufId` : la partie que l'on remplace. */
export function nomPris(parties: Partie[], nom: string, saufId?: string): boolean {
  const cle = cleNom(nom);
  return parties.some((p) => p.id !== saufId && cleNom(p.nom) === cle);
}

/** Message à afficher sous le champ, ou `null` si le nom convient. */
export function erreurNom(parties: Partie[], nom: string, saufId?: string): string | null {
  if (!cleNom(nom)) return 'Donne un nom à l’aventure.';
  if (nomPris(parties, nom, saufId)) return 'Une aventure porte déjà ce nom. Choisis-en un autre.';
  return null;
}

/** Premier nom libre : « Nom », puis « Nom (2) », « Nom (3) »… */
export function nomLibre(parties: Partie[], nom: string, saufId?: string): string {
  let libre = nom;
  for (let n = 2; nomPris(parties, libre, saufId); n++) libre = `${nom} (${n})`;
  return libre;
}

export function nomsUniques(parties: Partie[]): Partie[] {
  const renommees = new Map<string, Partie>();
  const vues: Partie[] = [];
  // Un nom proposé doit aussi éviter ceux des parties pas encore parcourues.
  for (const p of [...parties].sort((a, b) => a.creeLe - b.creeLe)) {
    const r = nomPris(vues, p.nom) ? { ...p, nom: nomLibre([...parties, ...vues], p.nom) } : p;
    vues.push(r);
    renommees.set(p.id, r);
  }
  return parties.map((p) => renommees.get(p.id) ?? p);
}

/** « Les-Lames-de-Neverwinter_2026-12-24.sbdm », à la date locale du MJ. */
export function nomFichierExport(nom: string, d = new Date(), fin = '.sbdm'): string {
  const deux = (n: number) => String(n).padStart(2, '0');
  const base = nom.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'partie';
  return `${base}_${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}${fin}`;
}

const JOUR = 86_400_000;
export const JOURS_AVANT_RAPPEL = 7;

/** Vrai si la partie a changé depuis sa dernière copie et que cette copie (ou, sans copie, la création) date de plus de 7 jours. */
export function copieAncienne(p: Pick<Partie, 'creeLe' | 'modifieLe'>, copie: number | undefined, maintenant = Date.now()): boolean {
  const depuis = copie ?? p.creeLe;
  return p.modifieLe > depuis && maintenant - depuis > JOURS_AVANT_RAPPEL * JOUR;
}

export function libelleVersion(av: Aventure): string {
  return av.version ? `version ${av.version}` : 'sans version';
}

/** Négatif si `a` est plus ancienne que `b`. Un pack sans version est le plus ancien ; « 1.10 » suit « 1.9 ». */
export function comparerVersions(a: string | undefined, b: string | undefined): number {
  if (!a || !b) return (a ? 1 : 0) - (b ? 1 : 0);
  return a.localeCompare(b, 'fr', { numeric: true });
}

/** Un joueur qui mène deux personnages ne compte qu'une fois. */
export function nombreJoueurs(p: Partie): number {
  return new Set(p.personnages.map((x) => x.joueurId || x.id)).size;
}

export function etapeEnCours(av: Aventure, p: Partie): { titre: string; detail: string } {
  const id = sceneEnCours(p) ?? p.sceneCourante;
  const scene = av.scenes.find((s) => s.id === id);
  if (!scene) {
    // L'introduction est « en cours » dès la création : elle ne compte pas comme un début de partie.
    const commencee = Object.entries(p.scenes).some(([k, s]) => k !== 'intro' && s.statut !== 'non-visitee');
    return { titre: 'Introduction', detail: commencee ? '' : 'Pas encore commencée' };
  }
  return {
    titre: scene.numero ? `${scene.numero}. ${scene.titre}` : scene.titre,
    detail: scene.groupe ?? av.chapitres.find((c) => c.id === scene.chapitre)?.titre ?? '',
  };
}
