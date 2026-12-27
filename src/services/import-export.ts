// Import d'un pack d'aventure (.zip) et sauvegarde d'une partie (.sbdm).
import JSZip from 'jszip';
import { Aventure } from '../modele/pack';
import type { Ambiances, Joueur, Musique, Partie } from '../modele/partie';
import { FORMAT_PARTIE } from '../modele/partie';
import { DOSSIER_PERSO } from './ambiances';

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

/** Fichiers ajoutés par le MJ : ses images pour cette aventure (par chemin) et toute sa bibliothèque musicale. */
export interface FichiersMJ {
  images: [string, Blob][];
  musiques: Musique[];
}

/** Description des fichiers joints, dans fichiers.json. Le contenu de chacun est à côté, sous `images/` ou `musiques/`. */
interface Joints {
  images: { chemin: string; type: string }[];
  musiques: (Omit<Musique, 'fichier'> & { format: string })[];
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

export interface SauvegardeLue extends Sauvegarde { fichiers: FichiersMJ }

/** Lit une sauvegarde complète, ou une ancienne (un simple JSON, sans images ni musiques). */
export async function lireSauvegarde(fichier: Blob): Promise<SauvegardeLue> {
  const refus = new Error('Ce fichier n’est pas une sauvegarde StoryBoard DM, ou il est abîmé.');
  const octets = await fichier.arrayBuffer();
  const debut = new Uint8Array(octets, 0, Math.min(2, octets.byteLength));
  const zip = debut[0] === 0x50 && debut[1] === 0x4b ? await JSZip.loadAsync(octets).catch(() => { throw refus; }) : null;
  let s: Sauvegarde;
  try {
    s = JSON.parse(zip ? await zip.file('sauvegarde.json')!.async('string') : new TextDecoder().decode(octets)) as Sauvegarde;
  } catch { throw refus; }
  if (s?.type !== 'storyboard-dm-sauvegarde' || !s.partie) throw refus;
  if (s.format > FORMAT_PARTIE) throw new Error('Cette sauvegarde vient d’une version plus récente de l’application.');
  const fichiers: FichiersMJ = { images: [], musiques: [] };
  const joints = await zip?.file('fichiers.json')?.async('string');
  if (zip && joints) {
    const { images, musiques } = JSON.parse(joints) as Joints;
    for (const { chemin, type } of images) {
      const f = zip.file(`images/${chemin}`);
      // Seul le dossier du MJ : une sauvegarde ne remplace jamais une image du pack.
      if (f && chemin.startsWith(DOSSIER_PERSO)) fichiers.images.push([chemin, new Blob([await f.async('arraybuffer')], { type })]);
    }
    for (const { format, ...m } of musiques) {
      const f = zip.file(`musiques/${m.id}`);
      if (f) fichiers.musiques.push({ ...m, fichier: new Blob([await f.async('arraybuffer')], { type: format }) });
    }
  }
  return { ...s, fichiers };
}

export function telecharger(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
