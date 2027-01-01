// Lecteur de musique, joué par la fenêtre du MJ (une seule sortie son pour la table).
// Un morceau spécifique se répète. Les autres s'enchaînent : le suivant commence en fondu avant la fin du précédent.
import type { Musique, TypeMusique } from '../modele/partie';

type Ecouteur = (e: EtatAudio) => void;
export interface EtatAudio { id: string | null; titre: string; type: TypeMusique | null; enLecture: boolean; volume: number; }

const FONDU_MS = 1200;
/** Recouvrement entre deux morceaux d'une liste. */
const ENCHAINEMENT_MS = 3000;
let lecteur: HTMLAudioElement | null = null;
let url: string | null = null;
let etat: EtatAudio = { id: null, titre: '', type: null, enLecture: false, volume: 0.6 };
let trouverSuivant: (id: string, type: TypeMusique) => Musique | undefined = () => undefined;
const ecouteurs = new Set<Ecouteur>();
const fondus = new WeakMap<HTMLAudioElement, () => void>();

function publier(maj: Partial<EtatAudio>) {
  etat = { ...etat, ...maj };
  ecouteurs.forEach((f) => f(etat));
}

/** Un nouveau fondu remplace celui en cours sur le même morceau. Minuterie et non image par image : la fenêtre du MJ peut être cachée. */
function fondre(el: HTMLAudioElement, cible: () => number, duree = FONDU_MS): Promise<void> {
  fondus.get(el)?.();
  return new Promise((ok) => {
    const debut = performance.now(), de = el.volume;
    const pas = () => {
      const t = duree > 0 ? Math.min(1, (performance.now() - debut) / duree) : 1;
      el.volume = de + (cible() - de) * t;
      if (t === 1) fin();
    };
    const minuterie = setInterval(pas, 40);
    const fin = () => { clearInterval(minuterie); if (fondus.get(el) === fin) fondus.delete(el); ok(); };
    fondus.set(el, fin);
    pas();
  });
}

async function demarrer(m: Musique, duree = FONDU_MS) {
  const ancien = lecteur, ancienUrl = url;
  const el = new Audio(url = URL.createObjectURL(m.fichier));
  lecteur = el;
  el.loop = m.type === 'specifique';
  el.volume = 0;
  // Pause ou reprise venue d'ailleurs (touches multimédia du clavier, par exemple) : l'état affiché suit.
  el.addEventListener('pause', () => { if (lecteur === el && !el.ended) publier({ enLecture: false }); });
  el.addEventListener('play', () => { if (lecteur === el) publier({ enLecture: true }); });
  const enchainer = () => {
    if (lecteur !== el || el.loop || !etat.enLecture || !etat.id || !etat.type) return;
    const suivant = trouverSuivant(etat.id, etat.type);
    if (suivant) void demarrer(suivant, el.ended ? 0 : Math.max(0, (el.duration - el.currentTime) * 1000));
    else if (el.ended) publier({ enLecture: false });
  };
  el.addEventListener('timeupdate', () => {
    // Morceau très court : le fondu n'en prend jamais plus du quart.
    if (el.duration - el.currentTime <= Math.min(ENCHAINEMENT_MS / 1000, el.duration / 4)) enchainer();
  });
  el.addEventListener('ended', enchainer);
  publier({ id: m.id, titre: m.titre, type: m.type, enLecture: true });
  if (ancien) void fondre(ancien, () => 0, duree).then(() => { ancien.pause(); if (ancienUrl) URL.revokeObjectURL(ancienUrl); });
  try { await el.play(); } catch { if (lecteur === el) publier({ enLecture: false }); return; }
  if (lecteur === el && etat.enLecture) await fondre(el, () => etat.volume, duree);
}

/** Durée d'un fichier en secondes, ou rien s'il est illisible. */
export function lireDuree(fichier: Blob): Promise<number | undefined> {
  return new Promise((ok) => {
    const adresse = URL.createObjectURL(fichier), el = new Audio();
    const fin = (d?: number) => { URL.revokeObjectURL(adresse); ok(d && Number.isFinite(d) ? d : undefined); };
    el.addEventListener('loadedmetadata', () => fin(el.duration));
    el.addEventListener('error', () => fin());
    el.preload = 'metadata';
    el.src = adresse;
  });
}

export const audio = {
  etat: () => etat,
  ecouter(f: Ecouteur) { ecouteurs.add(f); f(etat); return () => { ecouteurs.delete(f); }; },
  /** Dit quel morceau vient après celui qui se termine. */
  surFin(f: typeof trouverSuivant) { trouverSuivant = f; },

  async jouer(m: Musique) {
    if (etat.id === m.id && lecteur) await this.reprendre(); else await demarrer(m);
  },

  async pause() {
    const el = lecteur;
    if (!el) return;
    publier({ enLecture: false });
    await fondre(el, () => 0);
    // Relancée pendant le fondu, ou remplacée par un autre morceau : on ne la coupe pas.
    if (!etat.enLecture && lecteur === el) el.pause();
  },

  async reprendre() {
    const el = lecteur;
    if (!el) return;
    publier({ enLecture: true });
    try { await el.play(); } catch { publier({ enLecture: false }); return; }
    if (lecteur === el && etat.enLecture) await fondre(el, () => etat.volume);
  },

  async arreter() {
    const el = lecteur, ancienUrl = url;
    if (!el) return;
    lecteur = null; url = null;
    publier({ id: null, titre: '', type: null, enLecture: false });
    await fondre(el, () => 0);
    el.pause();
    if (ancienUrl) URL.revokeObjectURL(ancienUrl);
  },

  /** Titre ou type changé pendant la lecture. */
  actualiser(m: Musique) {
    if (etat.id !== m.id || !lecteur) return;
    lecteur.loop = m.type === 'specifique';
    publier({ titre: m.titre, type: m.type });
  },

  volume(v: number) {
    publier({ volume: v });
    if (lecteur && etat.enLecture && !fondus.has(lecteur)) lecteur.volume = v;
  },
};
