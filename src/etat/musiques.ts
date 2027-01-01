// Bibliothèque musicale du MJ (fichiers audio sur son ordinateur, copiés dans IndexedDB) et état du lecteur.
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import type { Musique, TypeListe, TypeMusique } from '../modele/partie';
import { depotMusiques, depotReglages } from '../depots/magasins';
import { convertirMusiques, estListe, morceauSuivant, musiqueEtape } from '../services/ambiances';
import { audio, lireDuree, type EtatAudio } from '../services/audio';
import { useMagasin } from './magasin';

interface EtatBiblio {
  musiques: Musique[];
  charger(): Promise<void>;
  ajouter(fichiers: FileList, type: TypeMusique): Promise<void>;
  modifier(m: Musique): Promise<void>;
  deplacer(ids: string[], type: TypeMusique): Promise<void>;
  supprimer(ids: string[]): Promise<void>;
}

export const useMusiques = create<EtatBiblio>((set, get) => ({
  musiques: [],
  async charger() {
    const lues = await depotMusiques.toutes();
    const toutes = convertirMusiques(lues, await depotReglages.ambiances());
    for (const [i, m] of toutes.entries()) if (m !== lues[i]) await depotMusiques.ecrire(m);
    set({ musiques: toutes.sort((a, b) => a.titre.localeCompare(b.titre, 'fr')) });
    void completer();
  },
  async ajouter(fichiers, type) {
    for (const f of Array.from(fichiers)) {
      if (!f.type.startsWith('audio/') && !/\.(mp3|ogg|m4a|wav|flac|opus)$/i.test(f.name)) continue;
      await depotMusiques.ecrire({ id: crypto.randomUUID(), titre: f.name.replace(/\.[^.]+$/, ''), nomFichier: f.name, type, fichier: f });
    }
    await get().charger();
  },
  async modifier(m) { audio.actualiser(m); await depotMusiques.ecrire(m); await get().charger(); },
  async deplacer(ids, type) {
    for (const m of get().musiques.filter((x) => ids.includes(x.id) && x.type !== type)) {
      audio.actualiser({ ...m, type });
      await depotMusiques.ecrire({ ...m, type });
    }
    await get().charger();
  },
  async supprimer(ids) {
    const enCours = audio.etat().id;
    if (enCours && ids.includes(enCours)) void audio.arreter();
    await Promise.all(ids.map((id) => depotMusiques.supprimer(id)));
    await get().charger();
  },
}));

/** Nom du fichier et durée des morceaux ajoutés avant que l'application ne les note. La bibliothèque s'affiche sans attendre. */
async function completer() {
  for (const { id, fichier, ...m } of useMusiques.getState().musiques) {
    // Restauré d'une ancienne sauvegarde, le fichier n'a plus de nom : le titre, qui en venait au départ, le remplace.
    const nomFichier = m.nomFichier ?? ((fichier instanceof File && fichier.name) || m.titre);
    const duree = m.duree ?? (await lireDuree(fichier));
    if (nomFichier === m.nomFichier && duree === m.duree) continue;
    // Relu juste avant d'écrire : le MJ a pu modifier ou retirer le morceau entre-temps.
    const actuel = useMusiques.getState().musiques.find((x) => x.id === id);
    if (!actuel) continue;
    const complet = { ...actuel, nomFichier, duree };
    useMusiques.setState((s) => ({ musiques: s.musiques.map((x) => (x.id === id ? complet : x)) }));
    await depotMusiques.ecrire(complet);
  }
}

export function useLecteur(): EtatAudio {
  const [e, setE] = useState(audio.etat());
  useEffect(() => audio.ecouter(setE), []);
  return e;
}

/** Dernier morceau joué de chaque liste : relancée, elle continue au suivant au lieu de toujours repartir du premier. */
const derniers: Partial<Record<TypeListe, string>> = {};
audio.ecouter(({ id, type }) => { if (id && type && type !== 'specifique') derniers[type] = id; });
audio.surFin((id, type) => (type === 'specifique' ? undefined : morceauSuivant(useMusiques.getState().musiques, type, id)));

/** Lance une liste (par son type) ou un morceau (par son identifiant). La liste déjà chargée continue où elle en était.
 * Faux s'il n'y a rien à jouer. */
export function lancer(choix: string): boolean {
  const { musiques } = useMusiques.getState();
  if (estListe(choix) && audio.etat().type === choix) { void audio.reprendre(); return true; }
  const m = estListe(choix) ? morceauSuivant(musiques, choix, derniers[choix]) : musiques.find((x) => x.id === choix);
  if (m) void audio.jouer(m);
  return !!m;
}

/** Lance la musique par défaut d'une étape. */
export const lancerEtape = (etape: string) => lancer(musiqueEtape(useMagasin.getState().ambiances, etape, useMusiques.getState().musiques));

/** Le groupe change d'étape : la musique suit, seulement si elle joue déjà et hors combat. */
export function suivreEtape(etape: string) {
  const combat = useMagasin.getState().partie?.combat;
  if (audio.etat().enLecture && (!combat || combat.termine)) lancerEtape(etape);
}
