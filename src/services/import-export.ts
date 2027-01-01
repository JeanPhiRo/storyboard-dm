// Import d'un pack d'aventure (.zip) et sauvegarde d'une partie (.sbdm).
import JSZip from 'jszip';
import { Aventure } from '../modele/pack';
import type { Ambiances, Joueur, Musique, Partie, TypeMusique } from '../modele/partie';
import { FORMAT_PARTIE } from '../modele/partie';
import { ContenuSauvegarde, Joints } from '../modele/sauvegarde';
import { DOSSIER_PERSO } from './ambiances';
import type { TexteModifie } from './lecture';

export interface PackLu {
  aventure: Aventure;
  images: [string, Blob][];
}

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml' };

export async function lirePack(fichier: Blob): Promise<PackLu> {
  const zip = await JSZip.loadAsync(fichier);
  const json = zip.file('aventure.json');
  if (!json) throw new Error('Ce fichier ne contient pas de aventure.json : ce n’est pas un pack StoryBoard DM.');
  const resultat = Aventure.safeParse(JSON.parse(await json.async('string')));
  if (!resultat.success) {
    const premier = resultat.error.issues[0];
    throw new Error(`Pack invalide : ${premier.path.join('.')} — ${premier.message}`);
  }
  const aventure = resultat.data;
  const images: [string, Blob][] = [];
  const fichiers = Object.values(zip.files).filter((f) => !f.dir && f.name.startsWith('images/'));
  for (const f of fichiers) {
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    const data = await f.async('arraybuffer');
    images.push([`${aventure.id}/${f.name.slice('images/'.length)}`, new Blob([data], { type: TYPES[ext] ?? 'application/octet-stream' })]);
  }
  return { aventure, images };
}

export interface Sauvegarde {
  type: 'storyboard-dm-sauvegarde';
  format: number;
  exporteLe: number;
  partie: Partie;
  joueurs: Joueur[];
  /** Textes de l'aventure réécrits par le MJ (communs à toutes ses parties). */
  textes?: Record<string, string>;
  /** Musiques et illustrations choisies par étape. Les fichiers sont joints à part (voir FichiersMJ). */
  ambiances?: Ambiances;
}

/** Fichier léger, lisible, pour reprendre dans le pack les textes réécrits par le MJ. Ce n'est pas une sauvegarde : il ne se restaure pas. */
export function exporterTextes(av: Aventure, partie: string, textes: TexteModifie[], maintenant = Date.now()): Blob {
  const contenu = { type: TYPE_TEXTES, pack: av.id, version: av.version, partie, exporteLe: maintenant, textes };
  return new Blob([JSON.stringify(contenu, null, 1)], { type: 'application/json' });
}
const TYPE_TEXTES = 'storyboard-dm-textes';

/** Fichiers ajoutés par le MJ : ses images pour cette aventure (par chemin) et toute sa bibliothèque musicale. */
export interface FichiersMJ {
  images: [string, Blob][];
  musiques: Musique[];
}

/** Sauvegarde complète : un .zip nommé .sbdm. Images et musiques sont déjà compressées, on ne les recompresse pas. */
export async function exporterPartie(partie: Partie, joueurs: Joueur[], maintenant = Date.now(), textes: Record<string, string> = {}, ambiances: Ambiances = {}, fichiers: FichiersMJ = { images: [], musiques: [] }): Promise<Blob> {
  const s: Sauvegarde = { type: 'storyboard-dm-sauvegarde', format: FORMAT_PARTIE, exporteLe: maintenant, partie, joueurs, textes, ambiances };
  const joints: Joints = {
    images: fichiers.images.map(([chemin, b]) => ({ chemin, type: b.type })),
    musiques: fichiers.musiques.map(({ fichier, ...m }) => ({ ...m, format: fichier.type })),
  };
  const zip = new JSZip();
  zip.file('sauvegarde.json', JSON.stringify(s, null, 1), { compression: 'DEFLATE' });
  zip.file('fichiers.json', JSON.stringify(joints), { compression: 'DEFLATE' });
  for (const [chemin, b] of fichiers.images) zip.file(`images/${chemin}`, await b.arrayBuffer());
  for (const m of fichiers.musiques) zip.file(`musiques/${m.id}`, await m.fichier.arrayBuffer());
  return new Blob([await zip.generateAsync({ type: 'arraybuffer' })], { type: 'application/zip' });
}

export interface SauvegardeLue extends Sauvegarde {
  fichiers: FichiersMJ;
  /** Images et musiques annoncées mais illisibles : la partie se restaure sans elles. */
  manquants: number;
}

/** Lit une sauvegarde complète, ou une ancienne (un simple JSON, sans images ni musiques). Refuse une partie abîmée. */
export async function lireSauvegarde(fichier: Blob): Promise<SauvegardeLue> {
  const refus = new Error('Ce fichier n’est pas une sauvegarde StoryBoard DM, ou il est abîmé.');
  const octets = await fichier.arrayBuffer();
  const debut = new Uint8Array(octets, 0, Math.min(2, octets.byteLength));
  const zip = debut[0] === 0x50 && debut[1] === 0x4b ? await JSZip.loadAsync(octets).catch(() => { throw refus; }) : null;
  let brut: Partial<Sauvegarde> | null;
  try {
    brut = JSON.parse(zip ? await zip.file('sauvegarde.json')!.async('string') : new TextDecoder().decode(octets));
  } catch { throw refus; }
  if ((brut?.type as string) === TYPE_TEXTES) throw new Error('Ce fichier ne contient que tes textes modifiés. Pour restaurer une partie, choisis un fichier .sbdm.');
  if (brut?.type !== 'storyboard-dm-sauvegarde') throw refus;
  // Avant la structure : une version plus récente a le droit d'en avoir une autre.
  if (Number(brut.format) > FORMAT_PARTIE) throw new Error('Cette sauvegarde vient d’une version plus récente de l’application.');
  const contenu = ContenuSauvegarde.safeParse(brut);
  if (!contenu.success) {
    throw new Error(`Cette sauvegarde est abîmée (${contenu.error.issues[0].path.join('.')}). Rien n’a été modifié : essaie une copie plus ancienne.`);
  }
  return { ...contenu.data, ...(zip ? await lireJoints(zip) : { fichiers: { images: [], musiques: [] }, manquants: 0 }) };
}

/** Un fichier joint illisible n'empêche jamais de récupérer la partie. */
async function lireJoints(zip: JSZip): Promise<Pick<SauvegardeLue, 'fichiers' | 'manquants'>> {
  const fichiers: FichiersMJ = { images: [], musiques: [] };
  let joints: Joints;
  try {
    joints = Joints.parse(JSON.parse(await zip.file('fichiers.json')!.async('string')));
  } catch {
    return { fichiers, manquants: Object.values(zip.files).filter((f) => !f.dir && /^(images|musiques)\//.test(f.name)).length };
  }
  let manquants = 0;
  const lire = async (nom: string, type: string) => {
    const data = await zip.file(nom)?.async('arraybuffer').catch(() => undefined);
    if (!data) manquants += 1;
    return data && new Blob([data], { type });
  };
  for (const { chemin, type } of joints.images) {
    // Seul le dossier du MJ : une sauvegarde ne remplace jamais une image du pack.
    if (!chemin.startsWith(DOSSIER_PERSO)) continue;
    const image = await lire(`images/${chemin}`, type);
    if (image) fichiers.images.push([chemin, image]);
  }
  for (const { format, ...m } of joints.musiques) {
    const fichier = await lire(`musiques/${m.id}`, format);
    if (fichier) fichiers.musiques.push({ ...m, type: m.type as TypeMusique, fichier });
  }
  return { fichiers, manquants };
}

export function telecharger(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
