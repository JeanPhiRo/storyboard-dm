// Texte à lire aux joueurs : un seul par étape. Les encadrés du pack y sont réunis, séparés par un trait en pointillé.
// Texte modifié par le MJ : « <étape>/lire ». Les anciennes modifications, encadré par encadré (« <étape>/lire/<n> »), restent reprises.
import type { Aventure, Scene } from '../modele/pack';
import { etapeDe } from './etapes';
import { cacheesDuPack, cleFaction, cleFiche, cleMonstre, dialoguesDuPack, ecrireDialogues, jouerDuPack, placesDuPack, placesMonstreDuPack, placesFaction, sectionsFaction, textesMonstre } from './fiche';
import { cleInfos, groupesDuPack, groupesInfos } from './revelations';

type Textes = Record<string, string>;
const TRAIT = '\n----\n';

const reunir = (scene: Scene, parties: string[]) => parties.map((t, i) => {
  const titre = scene.titresEncadres?.[i];
  return t.trim() && titre ? `**++${titre}++**\n\n${t.trim()}` : t.trim();
}).filter(Boolean).join(TRAIT);

export function texteALire(scene: Scene, textes: Textes): { original: string; modifie?: string } {
  // Un seul encadré : rendu tel quel, son titre compris s'il en a un.
  const original = reunir(scene, scene.encadres);
  const anciens = scene.encadres.map((t, i) => textes[`${scene.id}/lire/${i}`] ?? t);
  const repris = anciens.some((t, i) => t !== scene.encadres[i]);
  return { original, modifie: textes[`${scene.id}/lire`] ?? (repris ? reunir(scene, anciens) : undefined) };
}

/** Enregistre un texte modifié, ou l'efface (undefined). Le texte réuni d'une étape remplace ses anciens morceaux. */
export function avecTexte(textes: Textes, cle: string, v: string | undefined): Textes {
  const suite = Object.fromEntries(Object.entries(textes).filter(([k]) => k !== cle && !(cle.endsWith('/lire') && k.startsWith(`${cle}/`))));
  return v === undefined ? suite : { ...suite, [cle]: v };
}

/** Textes d'une sauvegarde posés sur ceux du poste : elle l'emporte, même si elle date d'avant la réunion des encadrés. */
export function poserTextes(poste: Textes, sauvegarde: Textes): Textes {
  const repris = new Set(Object.keys(sauvegarde).filter((k) => /\/lire(\/\d+)?$/.test(k)).map((k) => k.replace(/\/\d+$/, '')));
  const gardes = Object.entries(poste).filter(([k]) => !repris.has(k.replace(/\/lire\/\d+$/, '/lire')) || k.startsWith('intro/'));
  return { ...Object.fromEntries(gardes), ...sauvegarde };
}

/** Textes que le MJ avait réécrits dans une étape devenue un combat rattaché : ils s'ajoutent aux Notes MJ de l'étape dont il dépend. */
export function reprendreTextesRattaches(av: Aventure, textes: Textes): Textes {
  let r = textes;
  for (const s of av.scenes) {
    const etape = av.scenes.find((x) => x.id === etapeDe(av, s.id));
    if (!etape || etape === s) continue;
    const cles = Object.keys(r).filter((k) => k.startsWith(`${s.id}/`)).sort();
    if (cles.length === 0) continue;
    const notes = [r[`${etape.id}/notes`] ?? etape.notes, ...cles.map((k) => r[k])].map((t) => t.trim()).filter(Boolean).join(TRAIT);
    r = { ...Object.fromEntries(Object.entries(r).filter(([k]) => !cles.includes(k))), [`${etape.id}/notes`]: notes };
  }
  return r;
}

export interface TexteModifie { cle: string; etape: string; rubrique: string; texte: string; /** Absent : le pack n'a plus cet endroit. */ original?: string }

/** Textes du MJ qui diffèrent du pack, dans l'ordre de l'aventure. Un texte déjà repris dans le pack n'y est plus. */
export function textesModifies(av: Pick<Aventure, 'introduction' | 'scenes'> & Partial<Pick<Aventure, 'pnj' | 'monstres' | 'factions'>>, textes: Textes): TexteModifie[] {
  const liste: TexteModifie[] = [];
  const vues = new Set<string>();
  const noter = (cle: string, etape: string, rubrique: string, original: string, texte: string | undefined = textes[cle]) => {
    vues.add(cle);
    if (texte !== undefined && texte !== original) liste.push({ cle, etape, rubrique, texte, original });
  };
  for (const s of av.introduction) {
    noter(`intro/${s.id}/texte`, 'Introduction', s.titre, s.texte);
    s.lire.forEach((t, i) => noter(`intro/${s.id}/lire/${i}`, 'Introduction', `${s.titre}, à lire aux joueurs`, t));
    for (const c of s.cadresMJ) noter(`intro/${c.id}/texte`, 'Introduction', c.titre, c.texte);
  }
  for (const s of av.scenes) {
    const etape = [s.groupe, s.numero === undefined ? s.titre : `${s.numero}. ${s.titre}`].filter(Boolean).join(', ');
    for (const f of s.presentation ?? []) noter(`${s.id}/presentation/${f.id}`, etape, f.titre, f.texte);
    const lire = texteALire(s, textes);
    noter(`${s.id}/lire`, etape, 'À lire aux joueurs', lire.original, lire.modifie);
    s.encadres.forEach((_, i) => vues.add(`${s.id}/lire/${i}`)); // déjà réunis dans le texte ci-dessus
    noter(`${s.id}/notes`, etape, 'Notes MJ', s.notes);
  }
  for (const p of av.pnj ?? []) {
    noter(cleFiche(p.id, 'description'), p.nom, 'Description', p.description ?? '');
    noter(cleFiche(p.id, 'jouer'), p.nom, 'Comment le jouer', jouerDuPack(p));
    noter(cleFiche(p.id, 'dialogues'), p.nom, 'Dialogues', ecrireDialogues(dialoguesDuPack(av, p.id)));
    noter(cleFiche(p.id, 'sections'), p.nom, 'Place des sections', JSON.stringify(placesDuPack(p)));
    noter(cleFiche(p.id, 'cachees'), p.nom, 'Sections cachées', cacheesDuPack(p));
    const cle = cleInfos(p.id), original = JSON.stringify(groupesDuPack(p));
    vues.add(cle);
    if (textes[cle] !== undefined && JSON.stringify(groupesInfos(p, textes[cle])) !== original) liste.push({ cle, etape: p.nom, rubrique: 'À révéler', texte: textes[cle], original });
  }
  for (const m of av.monstres ?? []) {
    const original = textesMonstre(m);
    noter(cleMonstre(m.id, 'description'), m.nom, 'Description', original.description);
    noter(cleMonstre(m.id, 'jouer'), m.nom, 'Comment le jouer', original.jouer);
    noter(cleMonstre(m.id, 'savoir'), m.nom, 'En savoir plus', original.savoir);
    noter(cleMonstre(m.id, 'sections'), m.nom, 'Place des sections', JSON.stringify(placesMonstreDuPack(m)));
    noter(cleMonstre(m.id, 'cachees'), m.nom, 'Sections cachées', cacheesDuPack(m));
  }
  for (const f of av.factions ?? []) {
    noter(cleFaction(f.id, 'description'), f.nom, 'Description', f.description);
    for (const x of sectionsFaction(f).flat()) if (x.texte !== undefined) noter(cleFaction(f.id, x.id), f.nom, x.titre, x.texte);
    noter(cleFaction(f.id, 'sections'), f.nom, 'Place des sections', JSON.stringify(placesFaction(f)));
    noter(cleFaction(f.id, 'cachees'), f.nom, 'Sections cachées', '[]');
  }
  for (const [cle, texte] of Object.entries(textes)) if (!vues.has(cle)) liste.push({ cle, etape: 'Absente du pack', rubrique: '', texte });
  return liste;
}

/** Les seuls textes qui diffèrent encore de ceux du pack. */
export const textesPropres = (av: Aventure, textes: Textes): Textes =>
  Object.fromEntries(textesModifies(av, textes).map((t) => [t.cle, t.texte]));
