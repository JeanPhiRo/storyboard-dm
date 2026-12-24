// Lecteur de musique d'ambiance, joué par la fenêtre du MJ (une seule sortie son pour la table).
// Passage d'un morceau à l'autre en fondu ; les morceaux bouclent.
import type { Musique } from '../modele/partie';

type Ecouteur = (e: EtatAudio) => void;
export interface EtatAudio { id: string | null; titre: string; enLecture: boolean; volume: number; }

const FONDU_MS = 1200;
let lecteur: HTMLAudioElement | null = null;
let url: string | null = null;
let etat: EtatAudio = { id: null, titre: '', enLecture: false, volume: 0.6 };
const ecouteurs = new Set<Ecouteur>();

function publier(maj: Partial<EtatAudio>) {
  etat = { ...etat, ...maj };
  ecouteurs.forEach((f) => f(etat));
}

function fondre(el: HTMLAudioElement, de: number, a: number): Promise<void> {
  return new Promise((ok) => {
    const debut = performance.now();
    const pas = () => {
      const t = Math.min(1, (performance.now() - debut) / FONDU_MS);
      el.volume = de + (a - de) * t;
      if (t < 1) requestAnimationFrame(pas); else ok();
    };
    pas();
  });
}

export const audio = {
  etat: () => etat,
  ecouter(f: Ecouteur) { ecouteurs.add(f); f(etat); return () => { ecouteurs.delete(f); }; },

  async jouer(m: Musique) {
    if (etat.id === m.id && lecteur) { await this.reprendre(); return; }
    const ancien = lecteur;
    const ancienUrl = url;
    url = URL.createObjectURL(m.fichier);
    lecteur = new Audio(url);
    lecteur.loop = true;
    lecteur.volume = 0;
    // Pause ou reprise venue d'ailleurs (touches multimédia du clavier, par exemple) : l'état affiché suit.
    const el = lecteur;
    el.addEventListener('pause', () => { if (lecteur === el) publier({ enLecture: false }); });
    el.addEventListener('play', () => { if (lecteur === el) publier({ enLecture: true }); });
    publier({ id: m.id, titre: m.titre, enLecture: true });
    const fins: Promise<void>[] = [];
    if (ancien) fins.push(fondre(ancien, ancien.volume, 0).then(() => { ancien.pause(); if (ancienUrl) URL.revokeObjectURL(ancienUrl); }));
    try { await lecteur.play(); } catch { publier({ enLecture: false }); return; }
    fins.push(fondre(lecteur, 0, etat.volume));
    await Promise.all(fins);
  },

  async pause() {
    if (!lecteur) return;
    publier({ enLecture: false });
    const el = lecteur;
    await fondre(el, el.volume, 0);
    // Relancée pendant le fondu : on ne la coupe pas.
    if (!etat.enLecture || lecteur !== el) el.pause();
  },

  async reprendre() {
    if (!lecteur) return;
    publier({ enLecture: true });
    try { await lecteur.play(); } catch { publier({ enLecture: false }); return; }
    await fondre(lecteur, lecteur.volume, etat.volume);
  },

  async arreter() {
    await this.pause();
    if (url) URL.revokeObjectURL(url);
    lecteur = null; url = null;
    publier({ id: null, titre: '' });
  },

  volume(v: number) {
    publier({ volume: v });
    if (lecteur && etat.enLecture) lecteur.volume = v;
  },
};
