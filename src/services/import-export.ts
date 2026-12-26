// Import d'un pack d'aventure (.zip) et sauvegarde d'une partie (.sbdm).
import JSZip from 'jszip';
import { Aventure } from '../modele/pack';
import type { Ambiances, Joueur, Partie } from '../modele/partie';
import { FORMAT_PARTIE } from '../modele/partie';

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
  /** Musiques et illustrations choisies par étape. Les fichiers eux-mêmes ne sont pas dans la sauvegarde. */
  ambiances?: Ambiances;
}

export function exporterPartie(partie: Partie, joueurs: Joueur[], maintenant = Date.now(), textes: Record<string, string> = {}, ambiances: Ambiances = {}): Blob {
  const s: Sauvegarde = { type: 'storyboard-dm-sauvegarde', format: FORMAT_PARTIE, exporteLe: maintenant, partie, joueurs, textes, ambiances };
  return new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' });
}

export async function lireSauvegarde(fichier: Blob): Promise<Sauvegarde> {
  const s = JSON.parse(await fichier.text()) as Sauvegarde;
  if (s.type !== 'storyboard-dm-sauvegarde' || !s.partie) throw new Error('Ce fichier n’est pas une sauvegarde StoryBoard DM.');
  if (s.format > FORMAT_PARTIE) throw new Error('Cette sauvegarde vient d’une version plus récente de l’application.');
  return s;
}

export function telecharger(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
