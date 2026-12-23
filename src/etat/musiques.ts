// Bibliothèque musicale du MJ (fichiers audio sur son ordinateur, copiés dans IndexedDB) et état du lecteur.
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import type { Musique, TypeMusique } from '../modele/partie';
import { depotMusiques } from '../depots/magasins';
import { audio, type EtatAudio } from '../services/audio';

interface EtatBiblio {
  musiques: Musique[];
  charger(): Promise<void>;
  ajouter(fichiers: FileList, type: TypeMusique): Promise<void>;
  modifier(m: Musique): Promise<void>;
  supprimer(id: string): Promise<void>;
}

export const useMusiques = create<EtatBiblio>((set, get) => ({
  musiques: [],
  async charger() {
    const toutes = await depotMusiques.toutes();
    set({ musiques: toutes.sort((a, b) => a.titre.localeCompare(b.titre, 'fr')) });
  },
  async ajouter(fichiers, type) {
    for (const f of Array.from(fichiers)) {
      if (!f.type.startsWith('audio/') && !/\.(mp3|ogg|m4a|wav|flac|opus)$/i.test(f.name)) continue;
      await depotMusiques.ecrire({ id: crypto.randomUUID(), titre: f.name.replace(/\.[^.]+$/, ''), type, credit: '', fichier: f });
    }
    await get().charger();
  },
  async modifier(m) { await depotMusiques.ecrire(m); await get().charger(); },
  async supprimer(id) {
    if (audio.etat().id === id) await audio.arreter();
    await depotMusiques.supprimer(id);
    await get().charger();
  },
}));

export function useLecteur(): EtatAudio {
  const [e, setE] = useState(audio.etat());
  useEffect(() => audio.ecouter(setE), []);
  return e;
}

/** Joue un morceau de la bibliothèque par son identifiant (sans effet s'il a été supprimé). */
export function jouerMusique(id: string | undefined) {
  const m = useMusiques.getState().musiques.find((x) => x.id === id);
  if (m) void audio.jouer(m);
}
