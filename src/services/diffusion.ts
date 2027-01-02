// Diffusion vers la fenêtre des joueurs. Le MJ envoie une vue déjà filtrée :
// la fenêtre des joueurs ne reçoit jamais de notes MJ, de zones cachées ni de pions cachés.
import type { Aventure, Carte, Pnj, Point } from '../modele/pack';
import type { Camp, Combattant, ModeEcran, Partie } from '../modele/partie';
import type { Pointeur } from './pointeur';
import { autreImage, estRevelee, repereVisible, quartierDevoile, passagesDe, secretsConnus } from './partie';
import { nomPropre } from './essai';
import { ecrirePoids, ecrirePrix, etatArticle } from './boutique';
import { explorationDe } from './exploration';
import { estCompagnon, etiquetteDuPion, habitantsVus, nomDuPion, portraitsVus, visageDuPion } from './habitants';
import { dansLeNoir, enPreparation } from './ennemis';
import { apparenceDe, armeDe, dansZone, decorsDe, equipementDe, etatsDuPion, profilDe } from './combat';

export type StatutVu = 'indemne' | 'blesse' | 'chancelant' | 'assomme' | 'mort';

/** Ennemi révélé, tel que les joueurs le voient : jamais ses points de vie. `nom` : seulement un PNJ que les joueurs ont reconnu. */
export interface EnnemiVu { id: string; code: string; nom?: string; image?: string; arme?: string; equipement: string[]; etats: string[]; statut: StatutVu }

/** Blessé dès un quart des PV perdus, chancelant dès trois quarts, mort à 0. */
export function statutVu({ pv, pvMax }: Pick<Combattant, 'pv' | 'pvMax'>): StatutVu {
  if (pv <= 0) return 'mort';
  const perdu = 1 - pv / pvMax;
  return perdu >= 0.75 ? 'chancelant' : perdu >= 0.25 ? 'blesse' : 'indemne';
}

/** Debout d'abord, puis les assommés, puis les morts. */
const rang = (s: StatutVu) => (s === 'mort' ? 2 : s === 'assomme' ? 1 : 0);

export interface VueJoueurs {
  packId: string;
  mode: ModeEcran | 'boutique';
  /** Ce que le marchand affiche : jamais son argent ni les notes du MJ. */
  boutique?: { articles: { id: string; nom: string; description: string; poids: string; prix: string; stock: number }[] };
  surtitre: string;
  titre: string;
  image?: string;
  /** Portraits à droite de l'illustration, sans nom. */
  pnj?: { image: string }[];
  reperes: { id: string; numero: number; libelle: string; x: number; y: number }[];
  carte?: {
    largeur: number;
    hauteur: number;
    taillecase: number;
    village?: boolean;
    zones: { id: string; points: Point[]; /** Village seulement. */ nom?: string; etiquette?: Point }[];
    decor: Carte['decor'];
    legende?: Carte['legende'];
    caseMetres?: number;
    /** Lieux secrets déjà révélés, jamais les autres. */
    secrets?: ReturnType<typeof secretsConnus>;
    /** Portes secrètes et pièges montrés par le MJ, sans leur nom. */
    passages?: { id: string; image: string; x: number; y: number; largeur: number; hauteur: number }[];
  };
  decors?: { id: string; image: string; x: number; y: number; largeur: number; hauteur: number; angle: number }[];
  /** PNJ que le MJ montre : habitants du village, compagnons du groupe. */
  habitants?: ReturnType<typeof habitantsVus>;
  pions: { id: string; court: string; /** PNJ allié que les joueurs connaissent, hors du groupe. */ nom?: string; /** PNJ du groupe : ses initiales, à côté de son visage. */ etiquette?: string; camp: Camp; x: number; y: number; ko: boolean; assomme?: boolean; etats?: string[]; visage?: ReturnType<typeof visageDuPion> }[];
  /** Zone à montrer en grand : toujours une des zones envoyées. */
  centre?: string;
  /** Hors combat, ou combat terminé alors que le groupe est passé à une autre étape : la carte montre tout ce qui est dévoilé. */
  explore?: boolean;
  /** Rangés par code, les morts à la fin : l'ordre d'initiative n'est pas dévoilé. */
  ennemis?: EnnemiVu[];
}

/** Portrait d'un PNJ en grand : le sien, sinon l'image de sa créature. */
export const imagePnj = (av: Aventure, pnj: Pnj): string | undefined => pnj.portrait ?? pnj.illustration ?? av.monstres.find((m) => m.id === pnj.profil)?.illustration;

export function vueJoueurs(av: Aventure, p: Partie): VueJoueurs {
  const sceneId = p.ecran.scene ?? p.sceneCourante;
  const scene = av.scenes.find((s) => s.id === sceneId);
  const chapitre = av.chapitres.find((c) => c.id === scene?.chapitre) ?? av.chapitres[0];
  const surtitre = scene ? chapitre?.titre ?? '' : av.titre;
  const vue: VueJoueurs = { packId: av.id, mode: p.ecran.mode, surtitre, titre: scene?.groupe ?? scene?.titreJoueurs ?? scene?.titre ?? av.titre, pions: [], reperes: [] };
  const boutique = p.ecran.boutique && av.boutiques?.find((b) => b.id === p.ecran.boutique);
  if (boutique) {
    return { ...vue, mode: 'boutique', titre: boutique.nom, boutique: {
      articles: boutique.articles.map((a) => { const { prixPc, stock } = etatArticle(p, boutique, a); return { id: a.id, nom: a.nom, description: a.description, poids: ecrirePoids(a.poidsKg), prix: ecrirePrix(prixPc), stock }; }),
    } };
  }
  if (p.ecran.mode === 'illustration') {
    vue.titre = scene?.titreJoueurs ?? scene?.titre ?? av.titre;
    if (!scene && av.titresIntro && (p.ecran.illustrationDe ?? sceneId) === 'intro') { vue.surtitre = av.titresIntro.surtitre; vue.titre = av.titresIntro.titre; }
    const source = p.ecran.illustrationDe ?? sceneId;
    vue.image = autreImage(av, p) ?? (source === 'intro' ? chapitre?.illustration : av.scenes.find((s) => s.id === source)?.illustration);
    vue.pnj = portraitsVus(av, p).flatMap((q) => { const image = imagePnj(av, q); return image ? [{ image }] : []; });
  }
  if (p.ecran.mode === 'region') {
    vue.titre = 'La région';
    vue.surtitre = av.titre;
    vue.image = av.carteRegion;
    // Numéro fixe = rang du repère dans le pack, pour qu'il ne change pas quand d'autres lieux se révèlent.
    vue.reperes = (av.reperesRegion ?? [])
      .map((r, i) => ({ r, numero: i + 1 }))
      .filter(({ r }) => repereVisible(p, r))
      .map(({ r, numero }) => ({ id: r.id, numero, libelle: r.libelle, x: r.x, y: r.y }));
  }
  if (p.ecran.mode === 'carte') {
    const carte = av.cartes.find((c) => c.id === scene?.carte) ?? av.cartes.find((c) => c.usage === 'zones');
    if (carte) {
      vue.titre = carte.titre;
      const toutes = av.scenes.filter((s) => s.carte === carte.id && s.zone);
      const zones = toutes
        .filter((s) => quartierDevoile(av, p, s.id))
        .map((s) => ({ id: s.id, points: s.zone as Point[], ...(carte.village && { nom: s.titreJoueurs ?? s.titre, etiquette: s.etiquette }) }));
      vue.carte = { largeur: carte.largeur, hauteur: carte.hauteur, taillecase: carte.taillecase, village: carte.village, zones, decor: carte.decor };
      if (carte.legende && zones.length) { vue.carte.legende = carte.legende; vue.carte.caseMetres = carte.caseMetres; }
      const secrets = secretsConnus(p, carte);
      if (secrets.length && zones.length) vue.carte.secrets = secrets;
      // Une porte est dans un mur : il suffit que la zone d'un de ses côtés soit dévoilée.
      const d = carte.taillecase * 0.7;
      const passages = passagesDe(p, carte).filter((s) => s.montre && ([[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]] as Point[]).some(([i, j]) => zones.some((z) => dansZone([s.x + i, s.y + j], z.points))));
      if (passages.length) vue.carte.passages = passages.map(({ nom: _nom, montre: _montre, ...s }, i) => ({ ...s, id: String(i) }));
      if (zones.some((z) => z.id === p.ecran.centre)) vue.centre = p.ecran.centre;
      // Image montrable : la scène doit être révélée ; si la carte a des zones, seules les zones révélées y sont dessinées.
      const aZones = toutes.length > 0;
      if (carte.image && (aZones ? zones.length > 0 : scene?.carte === carte.id && estRevelee(p, scene.id))) vue.image = carte.image;
      if (scene?.carte === carte.id && estRevelee(p, scene.id)) {
        vue.decors = decorsDe(av, p, scene.id).map(({ nom: _nom, ...d }) => d);
      }
      const surCarte = (id: string | undefined) => av.scenes.find((s) => s.id === id)?.carte === carte.id;
      const combatIci = surCarte(p.combat?.scene);
      // Une créature dans une zone encore cachée n'est jamais envoyée, même si le MJ l'a rendue visible.
      const masque = (c: Combattant) => c.cache || dansLeNoir(av, p, p.combat?.scene ?? sceneId, c);
      const pion = (c: Combattant) => ({ id: c.id, court: c.court, nom: nomDuPion(av, p, c), etiquette: etiquetteDuPion(av, p, c), camp: c.camp, x: c.x, y: c.y, ko: c.pv === 0, assomme: c.pv === 0 && c.assomme, etats: etatsDuPion(c), visage: visageDuPion(av, c, p) });
      if ((aZones || (scene && surCarte(scene.id) && estRevelee(p, scene.id))) && (combatIci ? enPreparation(p.combat) : !!p.positions?.[carte.id])) {
        // Exploration, ou combat qui se prépare : le groupe seul, sans dire qui sera surpris.
        const { combattants } = combatIci && p.combat ? p.combat : explorationDe(av, p, (surCarte(sceneId) ? sceneId : av.scenes.find((s) => s.carte === carte.id)?.id) ?? '');
        vue.pions = combattants.filter((c) => c.camp === 'pj' || (enPreparation(p.combat) && estCompagnon(p, c) && !c.cache)).map((c) => ({ ...pion(c), ko: false, etats: c.etats }));
        vue.explore = true;
      }
      if (p.combat && !enPreparation(p.combat) && combatIci) {
        // Un personnage caché l'est pour les monstres : ses joueurs, eux, voient toujours son pion.
        vue.pions = p.combat.combattants.filter((c) => c.camp === 'pj' || (!masque(c) && !(p.combat?.termine && estCompagnon(p, c)))).map(pion);
        if (p.combat.termine) { if (aZones || sceneId !== p.combat.scene) vue.explore = true; }
        else vue.ennemis = p.combat.combattants.filter((c) => c.camp === 'monstre' && !masque(c))
          .map((c) => {
            // Pas encore reconnu : l'image ordinaire de sa créature, son portrait le trahirait.
            const reconnu = !c.pnj || c.nom === c.nomPropre, m = reconnu ? apparenceDe(av, c) : profilDe(av, c), arme = armeDe(av, c)?.nom;
            return { id: c.id, code: c.court, nom: c.pnj && c.nom === c.nomPropre ? c.nom : undefined, image: m?.imagesArmes?.[arme ?? ''] ?? m?.imageJoueurs ?? m?.illustration, arme, equipement: m ? equipementDe(m, arme) : [], etats: c.calme ? ['Calmé'] : c.etats, statut: c.pv === 0 && c.assomme ? 'assomme' as const : statutVu(c) };
          })
          .sort((a, b) => rang(a.statut) - rang(b.statut) || a.code.localeCompare(b.code, 'fr', { numeric: true }));
      }
      // Hors du village, un compagnon n'apparaît qu'avec le groupe.
      if (scene && surCarte(scene.id) && (carte.village || vue.pions.some((x) => x.camp === 'pj'))) vue.habitants = habitantsVus(av, p, scene.id);
    }
  }
  return vue;
}

const CANAL = nomPropre('storyboard-dm-joueurs');

/** `forme` : largeur sur hauteur de la carte à l'écran des joueurs, pour savoir ce qu'ils voient d'une zone agrandie. */
export function canalMJ(forme?: (ratio: number) => void) {
  const canal = new BroadcastChannel(CANAL);
  let derniere: VueJoueurs | null = null;
  canal.onmessage = (e) => {
    if (e.data?.type === 'bonjour' && derniere) canal.postMessage({ type: 'vue', vue: derniere });
    if (e.data?.type === 'forme' && e.data.ratio > 0) forme?.(e.data.ratio);
  };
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
  return { forme(ratio: number) { canal.postMessage({ type: 'forme', ratio }); }, fermer() { canal.close(); } };
}
