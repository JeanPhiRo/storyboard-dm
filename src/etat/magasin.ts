// État de l'application côté MJ (Zustand). Toute modification de la partie passe par `maj`,
// qui sauvegarde automatiquement (regroupé) et met à jour l'écran des joueurs.
import { create } from 'zustand';
import type { Aventure } from '../modele/pack';
import type { Ambiances, Joueur, Partie } from '../modele/partie';
import { depotImages, depotJoueurs, depotMusiques, depotPacks, depotParties, depotReglages } from '../depots/magasins';
import { cleFiche, dialoguesDe, suivreDitsDuPack } from '../services/fiche';
import { avecTexte, poserTextes, reprendreTextesRattaches, textesModifies, textesPropres } from '../services/lecture';
import { creerPartie, reprendreCombatsRattaches, reprendreStatutsPnj, reprendreZones, retenirPxGroupe, revenirEtape, uneSeuleEnCours } from '../services/partie';
import { reprendrePositions } from '../services/exploration';
import { coderVus, reprendreEnnemis, reprendreHostiles, reprendreMorts, suivreHostiles, suivreMorts } from '../services/ennemis';
import { reprendreInventaire } from '../services/inventaire';
import { reprendreGains } from '../services/gains';
import { exporterPartie, exporterTextes, lirePack, lireSauvegarde, telecharger, type PackLu, type SauvegardeLue } from '../services/import-export';
import { copieAncienne, nomFichierExport, nomPris, nomsUniques } from '../services/accueil';
import { DOSSIER_PERSO, DOSSIER_PORTRAITS, choisir, fusionner, illustrer } from '../services/ambiances';
import { oublierImages } from './images';
import { canalMJ, vueJoueurs } from '../services/diffusion';
import type { Pointeur } from '../services/pointeur';

export type Page = 'accueil' | 'storyboard' | 'pnj' | 'quetes' | 'inventaire' | 'bestiaire' | 'combat' | 'journal' | 'joueurs' | 'musique' | 'plateau';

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
  /** Musiques et illustrations choisies par étape (valables pour toutes les parties). `aventure` porte déjà les illustrations choisies. */
  ambiances: Ambiances;
  changerAmbiances(f: (a: Ambiances) => Ambiances): void;
  /** Chemins des images disponibles pour l'aventure ouverte, pack et MJ. */
  images: string[];
  /** Ajoute une image de l'ordinateur et rend son chemin, ou null si ce n'est pas une image lisible. */
  ajouterImage(f: File): Promise<string | null>;
  /** Range un portrait déjà recadré et rend son chemin. */
  ajouterPortrait(b: Blob): Promise<string | null>;
  /** Efface les portraits qu'aucune partie de cette aventure n'utilise plus. */
  rangerPortraits(packId: string): Promise<void>;
  supprimerImage(chemin: string): Promise<void>;
  /** Le pointeur n'est montré aux joueurs que si le MJ l'a activé (décoché à chaque ouverture). */
  pointeurActif: boolean;
  activerPointeur(actif: boolean): void;
  /** Largeur sur hauteur de la carte chez les joueurs. Absente tant que leur fenêtre n'a pas montré de carte. */
  formeJoueurs?: number;
  ouvrirApercu(): void;
  fermerApercu(): void;
  pnjSel?: string;
  monstreSel?: string;
  init(): Promise<void>;
  aller(page: Page, opts?: { pnj?: string; monstre?: string }): void;
  /** Lit un fichier sans rien installer : l'accueil demande confirmation si le pack est déjà là. */
  lireFichierPack(f: File): Promise<PackLu | null>;
  installerPack(lu: PackLu): Promise<void>;
  supprimerPack(id: string): Promise<void>;
  nouvellePartie(packId: string, nom: string): Promise<void>;
  ouvrirPartie(id: string): Promise<void>;
  fermerPartie(): void;
  supprimerPartie(id: string): Promise<void>;
  maj(f: (av: Aventure, p: Partie) => Partie): void;
  ecrireJoueur(j: Joueur): Promise<void>;
  exporter(): Promise<void>;
  /** Une copie se prépare : avec les musiques, elle peut prendre quelques secondes. */
  exportEnCours: boolean;
  /** Date de la dernière copie de chaque partie. */
  copies: Record<string, number>;
  /** Décidé à l'ouverture de la partie, pour ne pas surgir en pleine séance. */
  rappelExport: boolean;
  reporterExport(): void;
  /** Exporte une partie sans l'ouvrir, avec le même contenu que depuis la partie ouverte. */
  exporterDepuisAccueil(id: string): Promise<void>;
  /** Télécharge seulement les textes réécrits qui diffèrent du pack. Ne compte pas comme une copie de la partie. */
  exporterMesTextes(id: string): Promise<void>;
  lireFichierSauvegarde(f: File): Promise<SauvegardeLue | null>;
  restaurer(s: SauvegardeLue, nom: string): Promise<void>;
  effacerErreur(): void;
}

let minuterie: ReturnType<typeof setTimeout> | undefined;
const canal = typeof BroadcastChannel !== 'undefined' ? canalMJ((formeJoueurs) => { if (formeJoueurs !== useMagasin.getState().formeJoueurs) useMagasin.setState({ formeJoueurs }); }) : null;
let derniereVue = '';

/** Envoie le pointeur du MJ à l'écran des joueurs (message très léger : envoyé à chaque mouvement). */
export function pointer(p: Pointeur) { canal?.pointeur(p); }

function diffuser(av: Aventure | null, p: Partie | null) {
  if (!canal || !av || !p) return;
  const vue = vueJoueurs(av, p);
  const s = JSON.stringify(vue);
  if (s !== derniereVue) { derniereVue = s; canal.envoyer(vue); }
}

/** Télécharge la copie complète d'une partie et retient sa date. */
async function copier(partie: Partie, textes: Record<string, string>, ambiances?: Ambiances) {
  const { joueurs, exportEnCours } = useMagasin.getState();
  if (exportEnCours) return;
  useMagasin.setState({ exportEnCours: true });
  try {
    // Les portraits des autres parties ne regardent pas celle-ci.
    const siens = partie.personnages.map((x) => x.portrait);
    const chemins = (await depotImages.chemins(partie.packId)).filter((x) => x.startsWith(DOSSIER_PERSO) && (!x.startsWith(DOSSIER_PORTRAITS) || siens.includes(x)));
    const images = await Promise.all(chemins.map(async (x) => [x, await depotImages.lire(`${partie.packId}/${x}`)] as const));
    const fichiers = { images: images.filter((x): x is [string, Blob] => !!x[1]), musiques: await depotMusiques.toutes() };
    telecharger(await exporterPartie(partie, joueurs, Date.now(), textes, ambiances, fichiers), nomFichierExport(partie.nom));
    await noterCopie(partie.id, Date.now());
  } catch (e) {
    useMagasin.setState({ erreur: `Partie non exportée : ${(e as Error).message}` });
  } finally {
    useMagasin.setState({ exportEnCours: false });
  }
}

async function noterCopie(id: string, le: number) {
  const { copies, partie, rappelExport } = useMagasin.getState();
  const suite = { ...copies, [id]: le };
  useMagasin.setState({ copies: suite, rappelExport: rappelExport && partie?.id !== id });
  await depotReglages.ecrire('copies', suite);
}

export const useMagasin = create<Etat>((set, get) => ({
  pret: false,
  exportEnCours: false,
  copies: {},
  rappelExport: false,
  apercu: false,
  textes: {},
  ecrireTexte(cle, v) {
    const av = get().aventure; if (!av) return;
    const textes = avecTexte(get().textes, cle, v);
    set({ textes });
    void depotReglages.ecrire(`textes:${av.id}`, textes);
  },
  ambiances: {},
  images: [],
  changerAmbiances(f) {
    const { aventure, partie, aventures, images } = get();
    if (!aventure) return;
    const ambiances = f(get().ambiances);
    const av = illustrer(aventures.find((a) => a.id === aventure.id) ?? aventure, ambiances, images);
    set({ ambiances, aventure: av });
    diffuser(av, partie);
    void depotReglages.ecrire(`ambiances:${av.id}`, ambiances);
  },
  async ajouterImage(f) {
    const av = get().aventure; if (!av) return null;
    try {
      (await createImageBitmap(f)).close();
    } catch {
      set({ erreur: `« ${f.name} » n’est pas une image lisible. Choisis un fichier JPG, PNG ou WebP.` });
      return null;
    }
    try {
      const chemin = `${DOSSIER_PERSO}${crypto.randomUUID()}`;
      await depotImages.ecrire(`${av.id}/${chemin}`, f);
      set({ images: [...get().images, chemin] });
      return chemin;
    } catch (e) {
      set({ erreur: `Image non enregistrée : ${(e as Error).message}` });
      return null;
    }
  },
  async ajouterPortrait(b) {
    const av = get().aventure; if (!av) return null;
    try {
      const chemin = `${DOSSIER_PORTRAITS}${crypto.randomUUID()}`;
      await depotImages.ecrire(`${av.id}/${chemin}`, b);
      set({ images: [...get().images, chemin] });
      return chemin;
    } catch (e) {
      set({ erreur: `Portrait non enregistré : ${(e as Error).message}` });
      return null;
    }
  },
  async rangerPortraits(packId) {
    const utiles = new Set(get().parties.filter((p) => p.packId === packId).flatMap((p) => p.personnages.map((x) => x.portrait)));
    const perdus = (await depotImages.chemins(packId)).filter((x) => x.startsWith(DOSSIER_PORTRAITS) && !utiles.has(x));
    for (const x of perdus) await depotImages.supprimer(`${packId}/${x}`);
    if (perdus.length && get().aventure?.id === packId) set({ images: get().images.filter((x) => !perdus.includes(x)) });
  },
  async supprimerImage(chemin) {
    const av = get().aventure; if (!av || !chemin.startsWith(DOSSIER_PERSO)) return;
    set({ images: get().images.filter((x) => x !== chemin) });
    get().changerAmbiances((a) => choisir(a, Object.keys(a).filter((id) => a[id].illustration === chemin), 'illustration', undefined));
    await depotImages.supprimer(`${av.id}/${chemin}`);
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
    // Le navigateur ne doit pas effacer les parties pour gagner de la place. S'il refuse, l'app marche quand même.
    void navigator.storage?.persist?.().catch(() => false);
    try {
      const [aventures, lues, joueurs, derniere, copies] = await Promise.all([
        depotPacks.tous(), depotParties.toutes(), depotJoueurs.tous(), depotReglages.lire<string>('derniere-partie'), depotReglages.lire<Record<string, number>>('copies'),
      ]);
      // Les anciennes parties pouvaient porter le même nom : la plus ancienne le garde, les autres reçoivent « (2) »…
      const parties = nomsUniques(lues);
      for (const p of parties) if (!lues.includes(p)) await depotParties.ecrire(p);
      set({ aventures, parties, joueurs, copies: copies ?? {}, pret: true });
      if (derniere && parties.some((p) => p.id === derniere)) await get().ouvrirPartie(derniere);
    } catch (e) {
      set({ pret: true, erreur: `Stockage du navigateur indisponible : ${(e as Error).message}` });
    }
  },

  aller(page, opts) {
    const { aventure, partie } = get();
    if (aventure && partie && page !== 'plateau' && page !== 'combat' && revenirEtape(aventure, partie) !== partie) get().maj(revenirEtape);
    set({ page, pnjSel: opts?.pnj ?? get().pnjSel, monstreSel: opts?.monstre ?? get().monstreSel });
  },

  async lireFichierPack(f) {
    try {
      return await lirePack(f);
    } catch (e) {
      set({ erreur: (e as Error).message });
      return null;
    }
  },

  async installerPack({ aventure, images }) {
    try {
      const ancien = get().aventures.find((a) => a.id === aventure.id);
      await depotImages.supprimerPack(aventure.id);
      await depotImages.ecrireTout(images);
      await depotPacks.ecrire(aventure);
      oublierImages(aventure.id);
      canal?.images(aventure.id);
      const aventures = [...get().aventures.filter((a) => a.id !== aventure.id), aventure];
      set({ aventures });
      if (ancien) {
        // Un texte identique à celui de l'ancien pack ou du nouveau n'est plus une modification : il suit le pack.
        const cle = `textes:${aventure.id}`;
        const avant = (await depotReglages.lire<Record<string, string>>(cle)) ?? {};
        const textes = textesPropres(aventure, textesPropres(ancien, avant));
        await depotReglages.ecrire(cle, textes);
        const suivre = (p: Partie) => (p.packId !== aventure.id ? p
          : suivreDitsDuPack(p, (id) => dialoguesDe(ancien, id, avant[cleFiche(id, 'dialogues')]), (id) => dialoguesDe(aventure, id, textes[cleFiche(id, 'dialogues')])));
        const parties = get().parties.map(suivre);
        for (const [i, p] of parties.entries()) if (p !== get().parties[i]) await depotParties.ecrire(p);
        set({ parties, partie: get().partie && suivre(get().partie as Partie) });
        if (get().aventure?.id === aventure.id) set({ textes });
      }
      if (get().aventure?.id === aventure.id) {
        set({ images: await depotImages.chemins(aventure.id) });
        get().changerAmbiances((a) => a);
      }
    } catch (e) {
      set({ erreur: (e as Error).message });
    }
  },

  async supprimerPack(id) {
    try {
      const av = get().aventures.find((a) => a.id === id);
      // Les parties restent : elles se rouvrent si le pack est réinstallé. On y note son titre pour pouvoir le citer.
      const parties = get().parties.map((p) => (av && p.packId === id ? { ...p, packTitre: av.titre } : p));
      for (const p of parties) if (p.packId === id) await depotParties.ecrire(p);
      await depotPacks.supprimer(id);
      await depotImages.supprimerPack(id);
      oublierImages(id);
      set({ parties, aventures: get().aventures.filter((a) => a.id !== id) });
    } catch (e) {
      set({ erreur: (e as Error).message });
    }
  },

  async nouvellePartie(packId, nom) {
    const av = get().aventures.find((a) => a.id === packId);
    if (!av || nomPris(get().parties, nom)) return;
    const p = creerPartie(av, nom.trim());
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
    let partie = reprendreCombatsRattaches(av, reprendreGains(av, reprendreInventaire(av, reprendreHostiles(reprendreMorts(reprendreStatutsPnj(av, reprendreEnnemis(av, reprendrePositions(av, retenirPxGroupe(uneSeuleEnCours(reprendreZones(p)))))))))));
    if (partie !== p) await depotParties.ecrire(partie);
    if (partie.textes && Object.keys(partie.textes).length) {
      textes = { ...textes, ...partie.textes };
      await depotReglages.ecrire(`textes:${av.id}`, textes);
      partie = { ...partie, textes: undefined };
      await depotParties.ecrire(partie);
    }
    const repris = reprendreTextesRattaches(av, textes);
    if (repris !== textes) await depotReglages.ecrire(`textes:${av.id}`, textes = repris);
    // Musiques choisies partie par partie (versions précédentes) : elles complètent les choix de l'aventure, sans les remplacer.
    let ambiances = (await depotReglages.lire<Ambiances>(`ambiances:${av.id}`)) ?? {};
    if (partie.musiques) {
      ambiances = fusionner(partie.musiques, ambiances);
      await depotReglages.ecrire(`ambiances:${av.id}`, ambiances);
      partie = { ...partie, musiques: undefined };
      await depotParties.ecrire(partie);
    }
    const images = await depotImages.chemins(av.id);
    const aventure = illustrer(av, ambiances, images);
    set({ partie, aventure, textes, ambiances, images, page: 'storyboard', rappelExport: copieAncienne(p, get().copies[id]) });
    diffuser(aventure, partie);
  },

  fermerPartie() {
    // Une modification peut encore attendre son enregistrement regroupé : on l'écrit avant de quitter la partie.
    const ouverte = get().partie;
    clearTimeout(minuterie);
    if (ouverte) void depotParties.ecrire(ouverte);
    set({ partie: null, aventure: null, page: 'accueil' });
    void depotReglages.ecrire('derniere-partie', null);
  },

  async supprimerPartie(id) {
    const packId = get().parties.find((p) => p.id === id)?.packId;
    await depotParties.supprimer(id);
    set({ parties: get().parties.filter((p) => p.id !== id) });
    if (packId) await get().rangerPortraits(packId);
  },

  maj(f) {
    const { aventure, partie } = get();
    if (!aventure || !partie) return;
    const p = { ...suivreHostiles(partie, suivreMorts(partie, coderVus(aventure, f(aventure, partie)))), modifieLe: Date.now() };
    set({ partie: p, parties: get().parties.map((x) => (x.id === p.id ? p : x)) });
    diffuser(aventure, p);
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { void depotParties.ecrire(get().partie as Partie); }, 400);
  },

  async ecrireJoueur(j) {
    await depotJoueurs.ecrire(j);
    set({ joueurs: [...get().joueurs.filter((x) => x.id !== j.id), j] });
  },

  async exporter() {
    const { partie, textes, ambiances } = get();
    if (partie) await copier(partie, textes, ambiances);
  },

  async exporterDepuisAccueil(id) {
    const partie = get().parties.find((p) => p.id === id);
    if (!partie) return;
    const textes = { ...(await depotReglages.lire<Record<string, string>>(`textes:${partie.packId}`)), ...partie.textes };
    await copier(partie, textes, await depotReglages.lire<Ambiances>(`ambiances:${partie.packId}`));
  },

  async exporterMesTextes(id) {
    const partie = get().parties.find((p) => p.id === id);
    const av = get().aventures.find((a) => a.id === partie?.packId);
    if (!partie || !av) return;
    try {
      const textes = textesModifies(av, { ...(await depotReglages.lire<Record<string, string>>(`textes:${av.id}`)), ...partie.textes });
      if (textes.length === 0) { set({ erreur: 'Aucun texte à exporter : ils sont tous identiques à ceux du pack.' }); return; }
      telecharger(exporterTextes(av, partie.nom, textes), nomFichierExport(partie.nom, new Date(), '_textes.json'));
    } catch (e) {
      set({ erreur: `Textes non exportés : ${(e as Error).message}` });
    }
  },

  reporterExport() { set({ rappelExport: false }); },

  async lireFichierSauvegarde(f) {
    try {
      return await lireSauvegarde(f);
    } catch (e) {
      set({ erreur: (e as Error).message });
      return null;
    }
  },

  async restaurer(s, nom) {
    if (nomPris(get().parties, nom, s.partie.id)) return;
    try {
      const partie = { ...s.partie, nom: nom.trim() };
      if (s.textes && Object.keys(s.textes).length) {
        const cle = `textes:${s.partie.packId}`;
        await depotReglages.ecrire(cle, poserTextes((await depotReglages.lire<Record<string, string>>(cle)) ?? {}, s.textes));
      }
      if (s.ambiances && Object.keys(s.ambiances).length) {
        const cle = `ambiances:${s.partie.packId}`;
        await depotReglages.ecrire(cle, fusionner((await depotReglages.lire<Ambiances>(cle)) ?? {}, s.ambiances));
      }
      // Une musique ou une image déjà là reste telle quelle : le MJ a pu la renommer depuis.
      const connues = new Set((await depotMusiques.toutes()).map((m) => m.id));
      for (const m of s.fichiers.musiques) if (!connues.has(m.id)) await depotMusiques.ecrire(m);
      const presentes = new Set(await depotImages.chemins(s.partie.packId));
      await depotImages.ecrireTout(s.fichiers.images.filter(([x]) => !presentes.has(x)).map(([x, b]) => [`${s.partie.packId}/${x}`, b]));
      for (const j of s.joueurs) await depotJoueurs.ecrire(j);
      await depotParties.ecrire(partie);
      const joueurs = [...get().joueurs.filter((x) => !s.joueurs.some((j) => j.id === x.id)), ...s.joueurs];
      set({ joueurs, parties: [...get().parties.filter((p) => p.id !== partie.id), partie] });
      await noterCopie(partie.id, s.exporteLe);
      await get().ouvrirPartie(partie.id);
      if (s.manquants > 0) set({ erreur: `Partie restaurée, mais ${s.manquants} image(s) ou musique(s) de la sauvegarde sont illisibles.` });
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
