// Diffusion vers la fenêtre des joueurs. Le MJ envoie une vue déjà filtrée :
// la fenêtre des joueurs ne reçoit jamais de notes MJ, de zones cachées ni de pions cachés.
import type { Aventure, Carte, Point } from '../modele/pack';
import type { Camp, Combattant, ModeEcran, Partie } from '../modele/partie';
import type { Pointeur } from './pointeur';
import { estRevelee, estTerminee } from './partie';
import { armeDe, decorsDe, profilDe } from './combat';

export type StatutVu = 'indemne' | 'blesse' | 'chancelant' | 'mort';

/** Ennemi révélé, tel que les joueurs le voient : jamais son nom ni ses points de vie. */
export interface EnnemiVu { id: string; code: string; image?: string; arme?: string; armure?: string; etats: string[]; statut: StatutVu }

/** « cuir, bouclier » (note de CA du pack) donne « Armure de cuir, bouclier ». Une armure naturelle n'est pas un équipement. */
export function armureVue(caNote: string | undefined): string | undefined {
  const pieces = (caNote ?? '').split(',').map((x) => x.trim()).filter((x) => x && !/naturelle/i.test(x))
    .map((x) => (/^(cuir|peau|écailles|plaques)/i.test(x) ? `armure ${/^[ée]/i.test(x) ? 'd’' : 'de '}${x}` : x));
  const texte = pieces.join(', ');
  return texte ? texte[0].toUpperCase() + texte.slice(1) : undefined;
}

/** Blessé dès un quart des PV perdus, chancelant dès trois quarts, mort à 0. */
export function statutVu({ pv, pvMax }: Pick<Combattant, 'pv' | 'pvMax'>): StatutVu {
  if (pv <= 0) return 'mort';
  const perdu = 1 - pv / pvMax;
  return perdu >= 0.75 ? 'chancelant' : perdu >= 0.25 ? 'blesse' : 'indemne';
}

export interface VueJoueurs {
  packId: string;
  mode: ModeEcran;
  surtitre: string;
  titre: string;
  image?: string;
  reperes: { id: string; numero: number; libelle: string; x: number; y: number }[];
  carte?: {
    largeur: number;
    hauteur: number;
    taillecase: number;
    zones: { id: string; points: Point[] }[];
    decor: Carte['decor'];
  };
  decors?: { id: string; image: string; x: number; y: number; largeur: number; hauteur: number; angle: number }[];
  pions: { id: string; court: string; camp: Camp; x: number; y: number; ko: boolean }[];
  /** Rangés par code, les morts à la fin : l'ordre d'initiative n'est pas dévoilé. */
  ennemis?: EnnemiVu[];
}

export function vueJoueurs(av: Aventure, p: Partie): VueJoueurs {
  const sceneId = p.ecran.scene ?? p.sceneCourante;
  const scene = av.scenes.find((s) => s.id === sceneId);
  const chapitre = av.chapitres.find((c) => c.id === scene?.chapitre) ?? av.chapitres[0];
  const surtitre = scene ? chapitre?.titre ?? '' : av.titre;
  const vue: VueJoueurs = { packId: av.id, mode: p.ecran.mode, surtitre, titre: scene?.groupe ?? scene?.titre ?? av.titre, pions: [], reperes: [] };
  if (p.ecran.mode === 'illustration') {
    vue.titre = scene?.titre ?? av.titre;
    if (!scene && av.titresIntro && (p.ecran.illustrationDe ?? sceneId) === 'intro') { vue.surtitre = av.titresIntro.surtitre; vue.titre = av.titresIntro.titre; }
    const source = p.ecran.illustrationDe ?? sceneId;
    vue.image = source === 'intro' ? chapitre?.illustration : av.scenes.find((s) => s.id === source)?.illustration;
  }
  if (p.ecran.mode === 'region') {
    vue.titre = 'La région';
    vue.surtitre = av.titre;
    vue.image = av.carteRegion;
    // Numéro fixe = rang du repère dans le pack, pour qu'il ne change pas quand d'autres lieux se révèlent.
    vue.reperes = (av.reperesRegion ?? [])
      .map(({ id, libelle, x, y, apres }, i) => ({ id, numero: i + 1, libelle, x, y, apres }))
      .filter((r) => !r.apres || estTerminee(p, r.apres))
      .map(({ apres: _apres, ...r }) => r);
  }
  if (p.ecran.mode === 'carte') {
    const carte = av.cartes.find((c) => c.id === scene?.carte) ?? av.cartes.find((c) => c.usage === 'zones');
    if (carte) {
      const zones = av.scenes
        .filter((s) => s.carte === carte.id && s.zone && estRevelee(p, s.id))
        .map((s) => ({ id: s.id, points: s.zone as Point[] }));
      vue.carte = { largeur: carte.largeur, hauteur: carte.hauteur, taillecase: carte.taillecase, zones, decor: carte.decor };
      // Image montrable : la scène doit être révélée ; si la carte a des zones, seules les zones révélées y sont dessinées.
      const aZones = av.scenes.some((s) => s.carte === carte.id && s.zone);
      if (carte.image && (aZones ? zones.length > 0 : scene?.carte === carte.id && estRevelee(p, scene.id))) vue.image = carte.image;
      if (scene?.carte === carte.id && estRevelee(p, scene.id)) {
        vue.decors = decorsDe(av, p, scene.id).map(({ nom: _nom, ...d }) => d);
      }
      if (p.combat && !(p.combat.preparation && !p.combat.reprise) && av.scenes.find((s) => s.id === p.combat?.scene)?.carte === carte.id) {
        // Un personnage caché l'est pour les monstres : ses joueurs, eux, voient toujours son pion.
        vue.pions = p.combat.combattants.filter((c) => !c.cache || c.camp === 'pj').map((c) => ({ id: c.id, court: c.court, camp: c.camp, x: c.x, y: c.y, ko: c.pv === 0 }));
        vue.ennemis = p.combat.combattants.filter((c) => c.camp === 'monstre' && !c.cache)
          .map((c) => ({ id: c.id, code: c.court, image: profilDe(av, c)?.illustration, arme: armeDe(av, c)?.nom, armure: armureVue(profilDe(av, c)?.caNote), etats: c.etats, statut: statutVu(c) }))
          .sort((a, b) => Number(a.statut === 'mort') - Number(b.statut === 'mort') || a.code.localeCompare(b.code, 'fr', { numeric: true }));
      }
    }
  }
  return vue;
}

const CANAL = 'storyboard-dm-joueurs';

export function canalMJ() {
  const canal = new BroadcastChannel(CANAL);
  let derniere: VueJoueurs | null = null;
  canal.onmessage = (e) => { if (e.data?.type === 'bonjour' && derniere) canal.postMessage({ type: 'vue', vue: derniere }); };
  return {
    envoyer(vue: VueJoueurs) { derniere = vue; canal.postMessage({ type: 'vue', vue }); },
    /** Les images d'un pack ont changé : la fenêtre des joueurs doit les relire. */
    images(packId: string) { canal.postMessage({ type: 'images', packId }); },
    pointeur(p: Pointeur) { canal.postMessage({ type: 'pointeur', p }); },
    fermer() { canal.close(); },
  };
}

export function canalJoueurs(recevoir: (v: VueJoueurs) => void, pointer?: (p: Pointeur) => void, imagesChangees?: (packId: string) => void) {
  const canal = new BroadcastChannel(CANAL);
  canal.onmessage = (e) => {
    if (e.data?.type === 'vue') recevoir(e.data.vue);
    if (e.data?.type === 'images') imagesChangees?.(e.data.packId);
    if (e.data?.type === 'pointeur') pointer?.(e.data.p ?? null);
  };
  canal.postMessage({ type: 'bonjour' });
  return () => canal.close();
}
