// État de l'application côté MJ (Zustand). Toute modification de la partie passe par `maj`,
// qui sauvegarde automatiquement (regroupé) et met à jour l'écran des joueurs.
import { create } from 'zustand';
import type { Aventure } from '../modele/pack';
import type { Joueur, Partie } from '../modele/partie';
import { depotImages, depotJoueurs, depotPacks, depotParties, depotReglages } from '../depots/magasins';
import { creerPartie } from '../services/partie';
import { exporterPartie, lirePack, lireSauvegarde, telecharger } from '../services/import-export';
import { canalMJ, vueJoueurs } from '../services/diffusion';
import type { Pointeur } from '../services/pointeur';

export type Page = 'accueil' | 'storyboard' | 'pnj' | 'quetes' | 'bestiaire' | 'combat' | 'journal' | 'joueurs' | 'musique';

interface Etat {
  pret: boolean;
  erreur: string | null;
  aventures: Aventure[];
  parties: Partie[];
  joueurs: Joueur[];
  aventure: Aventure | null;
  partie: Partie | null;
  page: Page;
  apercu: boolean;
  /** Textes du pack réécrits par le MJ pour l'aventure ouverte (valables pour toutes ses parties). */
  textes: Record<string, string>;
  ecrireTexte(cle: string, v: string | undefined): void;
  /** Le pointeur n'est montré aux joueurs que si le MJ l'a activé (décoché à chaque ouverture). */
  pointeurActif: boolean;
  activerPointeur(actif: boolean): void;
  ouvrirApercu(): void;
  fermerApercu(): void;
  pnjSel?: string;
  monstreSel?: string;
  init(): Promise<void>;
  aller(page: Page, opts?: { pnj?: string; monstre?: string }): void;
  importerPack(f: File): Promise<void>;
  nouvellePartie(packId: string, nom: string): Promise<void>;
  ouvrirPartie(id: string): Promise<void>;
  fermerPartie(): void;
  supprimerPartie(id: string): Promise<void>;
  maj(f: (av: Aventure, p: Partie) => Partie): void;
  ecrireJoueur(j: Joueur): Promise<void>;
  exporter(): void;
  importerSauvegarde(f: File): Promise<void>;
  effacerErreur(): void;
}

let minuterie: ReturnType<typeof setTimeout> | undefined;
const canal = typeof BroadcastChannel !== 'undefined' ? canalMJ() : null;
let derniereVue = '';

/** Envoie le pointeur du MJ à l'écran des joueurs (au plus une fois par image affichée). */
let pointeurEnAttente: Pointeur | undefined;
export function pointer(p: Pointeur) {
  if (!canal) return;
  if (pointeurEnAttente === undefined) requestAnimationFrame(() => { canal.pointeur(pointeurEnAttente ?? null); pointeurEnAttente = undefined; });
  pointeurEnAttente = p;
}

function diffuser(av: Aventure | null, p: Partie | null) {
  if (!canal || !av || !p) return;
  const vue = vueJoueurs(av, p);
  const s = JSON.stringify(vue);
  if (s !== derniereVue) { derniereVue = s; canal.envoyer(vue); }
}

export const useMagasin = create<Etat>((set, get) => ({
  pret: false,
  apercu: false,
  textes: {},
  ecrireTexte(cle, v) {
    const av = get().aventure; if (!av) return;
    const textes = { ...get().textes };
    if (v === undefined) delete textes[cle]; else textes[cle] = v;
    set({ textes });
    void depotReglages.ecrire(`textes:${av.id}`, textes);
  },
  pointeurActif: false,
  activerPointeur: (actif) => { if (!actif) pointer(null); set({ pointeurActif: actif }); },
  ouvrirApercu: () => set({ apercu: true }),
  fermerApercu: () => { pointer(null); set({ apercu: false }); },
  erreur: null,
  aventures: [],
  parties: [],
  joueurs: [],
  aventure: null,
  partie: null,
  page: 'accueil',

  async init() {
    try {
      const [aventures, parties, joueurs, derniere] = await Promise.all([
        depotPacks.tous(), depotParties.toutes(), depotJoueurs.tous(), depotReglages.lire<string>('derniere-partie'),
      ]);
      set({ aventures, parties, joueurs, pret: true });
      if (derniere && parties.some((p) => p.id === derniere)) await get().ouvrirPartie(derniere);
    } catch (e) {
      set({ pret: true, erreur: `Stockage du navigateur indisponible : ${(e as Error).message}` });
    }
  },

  aller(page, opts) { set({ page, pnjSel: opts?.pnj ?? get().pnjSel, monstreSel: opts?.monstre ?? get().monstreSel }); },

  async importerPack(f) {
    try {
      const { aventure, images } = await lirePack(f);
      await depotImages.supprimerPack(aventure.id);
      await depotImages.ecrireTout(images);
      await depotPacks.ecrire(aventure);
      const aventures = [...get().aventures.filter((a) => a.id !== aventure.id), aventure];
      set({ aventures, aventure: get().aventure?.id === aventure.id ? aventure : get().aventure });
    } catch (e) {
      set({ erreur: (e as Error).message });
    }
  },

  async nouvellePartie(packId, nom) {
    const av = get().aventures.find((a) => a.id === packId);
    if (!av) return;
    const p = creerPartie(av, nom || 'Nouvelle partie');
    await depotParties.ecrire(p);
    set({ parties: [...get().parties, p] });
    await get().ouvrirPartie(p.id);
  },

  async ouvrirPartie(id) {
    const p = await depotParties.lire(id);
    if (!p) return;
    const av = get().aventures.find((a) => a.id === p.packId) ?? null;
    if (!av) { set({ erreur: 'Le pack d’aventure de cette partie n’est pas installé. Importe-le d’abord.' }); return; }
    await depotReglages.ecrire('derniere-partie', id);
    // Textes modifiés : rangés par aventure. Ceux saisis dans une partie (première version) y sont repris une fois.
    let textes = (await depotReglages.lire<Record<string, string>>(`textes:${av.id}`)) ?? {};
    let partie = p;
    if (p.textes && Object.keys(p.textes).length) {
      textes = { ...textes, ...p.textes };
      await depotReglages.ecrire(`textes:${av.id}`, textes);
      partie = { ...p, textes: undefined };
      await depotParties.ecrire(partie);
    }
    set({ partie, aventure: av, textes, page: 'storyboard' });
    diffuser(av, partie);
  },

  fermerPartie() { set({ partie: null, aventure: null, page: 'accueil' }); void depotReglages.ecrire('derniere-partie', null); },

  async supprimerPartie(id) {
    await depotParties.supprimer(id);
    set({ parties: get().parties.filter((p) => p.id !== id) });
  },

  maj(f) {
    const { aventure, partie } = get();
    if (!aventure || !partie) return;
    const p = { ...f(aventure, partie), modifieLe: Date.now() };
    set({ partie: p, parties: get().parties.map((x) => (x.id === p.id ? p : x)) });
    diffuser(aventure, p);
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { void depotParties.ecrire(get().partie as Partie); }, 400);
  },

  async ecrireJoueur(j) {
    await depotJoueurs.ecrire(j);
    set({ joueurs: [...get().joueurs.filter((x) => x.id !== j.id), j] });
  },

  exporter() {
    const { partie, joueurs, textes } = get();
    if (!partie) return;
    const date = new Date().toISOString().slice(0, 10);
    telecharger(exporterPartie(partie, joueurs, Date.now(), textes), `${partie.nom.replace(/[^\p{L}\p{N}]+/gu, '-')}-${date}.sbdm`);
    void depotReglages.ecrire('dernier-export', Date.now());
  },

  async importerSauvegarde(f) {
    try {
      const s = await lireSauvegarde(f);
      if (s.textes && Object.keys(s.textes).length) {
        const cle = `textes:${s.partie.packId}`;
        await depotReglages.ecrire(cle, { ...((await depotReglages.lire<Record<string, string>>(cle)) ?? {}), ...s.textes });
      }
      for (const j of s.joueurs) await depotJoueurs.ecrire(j);
      await depotParties.ecrire(s.partie);
      const joueurs = [...get().joueurs.filter((x) => !s.joueurs.some((j) => j.id === x.id)), ...s.joueurs];
      set({ joueurs, parties: [...get().parties.filter((p) => p.id !== s.partie.id), s.partie] });
      await get().ouvrirPartie(s.partie.id);
    } catch (e) {
      set({ erreur: (e as Error).message });
    }
  },

  effacerErreur() { set({ erreur: null }); },
}));

// Sauvegarde immédiate si la fenêtre se ferme pendant le délai de regroupement.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    const p = useMagasin.getState().partie;
    if (p) void depotParties.ecrire(p);
  });
}
