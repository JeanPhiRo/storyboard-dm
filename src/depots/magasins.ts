// Couche Données : lecture et écriture dans IndexedDB (une base par magasin).
import { createStore, del, entries, get, keys, set, delMany, setMany } from 'idb-keyval';
import { Aventure } from '../modele/pack';
import { nomPropre } from '../services/essai';
import { DOSSIER_PERSO } from '../services/ambiances';
import type { Ambiances, Joueur, Musique, Partie } from '../modele/partie';

const packs = createStore(nomPropre('sbdm-packs'), 'packs');
const images = createStore(nomPropre('sbdm-images'), 'images');
const joueurs = createStore(nomPropre('sbdm-joueurs'), 'joueurs');
const parties = createStore(nomPropre('sbdm-parties'), 'parties');
const reglages = createStore(nomPropre('sbdm-reglages'), 'reglages');
const musiques = createStore(nomPropre('sbdm-musiques'), 'musiques');

/** Un pack enregistré par une version précédente de l'application est complété avec les valeurs par défaut
 * des champs ajoutés depuis (ex. repères de la carte de la région), sans le réimporter. */
function aJour(v: Aventure): Aventure {
  const r = Aventure.safeParse(v);
  return r.success ? r.data : v;
}

export const depotPacks = {
  lire: async (id: string) => { const v = await get<Aventure>(id, packs); return v && aJour(v); },
  ecrire: (av: Aventure) => set(av.id, av, packs),
  tous: async () => (await entries<string, Aventure>(packs)).map(([, v]) => aJour(v)),
  supprimer: (id: string) => del(id, packs),
};

export const depotImages = {
  lire: (cle: string) => get<Blob>(cle, images),
  ecrireTout: (liste: [string, Blob][]) => setMany(liste, images),
  /** Chemins des images d'une aventure, celles du MJ comprises. */
  chemins: async (packId: string) => (await keys<string>(images)).filter((x) => x.startsWith(`${packId}/`)).map((x) => x.slice(packId.length + 1)),
  ecrire: (cle: string, image: Blob) => set(cle, image, images),
  supprimer: (cle: string) => del(cle, images),
  /** Retire les images du pack ; celles que le MJ a ajoutées restent. */
  supprimerPack: async (packId: string) => {
    const k = (await keys<string>(images)).filter((x) => x.startsWith(`${packId}/`) && !x.startsWith(`${packId}/${DOSSIER_PERSO}`));
    await delMany(k, images);
  },
};

export const depotJoueurs = {
  tous: async () => (await entries<string, Joueur>(joueurs)).map(([, v]) => v),
  ecrire: (j: Joueur) => set(j.id, j, joueurs),
  supprimer: (id: string) => del(id, joueurs),
};

export const depotParties = {
  lire: (id: string) => get<Partie>(id, parties),
  ecrire: (p: Partie) => set(p.id, p, parties),
  toutes: async () => (await entries<string, Partie>(parties)).map(([, v]) => v),
  supprimer: (id: string) => del(id, parties),
};

export const depotReglages = {
  lire: <T>(cle: string) => get<T>(cle, reglages),
  ecrire: (cle: string, v: unknown) => set(cle, v, reglages),
  /** Musiques et illustrations choisies, pour toutes les aventures. */
  ambiances: async () => (await entries<string, Ambiances>(reglages)).filter(([k]) => k.startsWith('ambiances:')).map(([, v]) => v),
};

// Bibliothèque musicale du MJ : fichiers audio ajoutés depuis son ordinateur, jamais dans un pack.
export const depotMusiques = {
  toutes: async () => (await entries<string, Musique>(musiques)).map(([, v]) => v),
  ecrire: (m: Musique) => set(m.id, m, musiques),
  supprimer: (id: string) => del(id, musiques),
};
