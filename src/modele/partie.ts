// Document d'une partie : il ne recopie jamais le contenu du pack,
// il ne garde que des identifiants et des statuts.
import type { CategorieObjet, SituationPnj, StatutPnj, StatutQuete } from './pack';

export const FORMAT_PARTIE = 1;

// Une seule scène « en cours » à la fois ; l'ancienne passe à « visitée » (et non « vidée », qui révèle des repères).
export type StatutScene = 'non-visitee' | 'en-cours' | 'visitee' | 'videe';
export type TypeEntree = 'evenement' | 'combat' | 'px' | 'tresor' | 'note';
export type ModeEcran = 'noir' | 'illustration' | 'region' | 'carte';
export type Camp = 'pj' | 'monstre' | 'pnj';

export interface Joueur {
  id: string;
  nom: string;
  notes: string;
}

export interface Personnage {
  id: string;
  joueurId: string;
  nom: string;
  /** Absente des anciennes fiches, où `classe` contenait « Guerrier nain ». */
  race?: string;
  classe: string;
  /** Absentes : celles de la race et de la classe. */
  langues?: string[];
  /** Image carrée ajoutée par le MJ (chemin dans DOSSIER_PORTRAITS). */
  portrait?: string;
  pvMax: number;
  ca: number;
  perception: number;
  /** Portée sans désavantage de son arme à distance, en mètres. Vide : il ne tire pas. */
  porteeTir?: number;
  niveau: number;
  objectif: string;
  notes: string;
}

export interface Seance {
  id: string;
  numero: number;
  debut: number;
  fin?: number;
  presents: string[];
}

export interface Entree {
  id: string;
  seance: number;
  heure: number;
  type: TypeEntree;
  texte: string;
}

/** Trois réussites : stabilisé. Trois échecs : mort. */
export interface JetsMort { reussites: number; echecs: number }

export interface Combattant {
  /** Ennemi à 0 PV que l'on a choisi d'assommer : inconscient, stable. */
  assomme?: boolean;
  /** Debout, mais plus hostile : calmé ou rendu. */
  calme?: boolean;
  /** Revenu dans la partie (enfui, ou calmé redevenu hostile) alors que ses PX sont déjà donnés : une menace, mais sans nouveaux PX. */
  repris?: boolean;
  id: string;
  /** Ce que montrent la liste et la carte : le nom d'un personnage ou d'un PNJ déjà rencontré, sinon un code (G1). */
  nom: string;
  court: string;
  /** Vrai nom d'une créature, visible seulement dans sa fiche tant qu'elle porte un code. */
  nomPropre?: string;
  /** PNJ que ce combattant incarne. */
  pnj?: string;
  camp: Camp;
  ref?: string; // personnage, monstre ou PNJ
  init: number;
  pv: number;
  pvMax: number;
  ca: number;
  /** CA fixée par le MJ : un changement d'arme ne la recalcule plus. */
  caCorrigee?: boolean;
  etats: string[];
  /** Pris par surprise : son tour est sauté au premier round. */
  surpris?: boolean;
  /** Jets contre la mort d'un personnage à 0 PV. Absent : aucun jet noté. */
  jetsMort?: JetsMort;
  cache: boolean;
  /** Monstre tué ou compté lors d'une première manche : ses PX sont déjà donnés, et mort il le reste. */
  compte?: boolean;
  cible?: string;
  /** Créatures : nom de l'attaque choisie ; absent = la première de la fiche. */
  arme?: string;
  x: number;
  y: number;
}

export interface Combat {
  scene: string;
  /** Vrai tant que le MJ saisit les initiatives : aucun pion n'est montré aux joueurs, sauf ceux d'un combat rouvert. */
  preparation?: boolean;
  /** Préparation rouverte en plein combat : combattant dont c'est le tour. */
  reprise?: string;
  /** Combat terminé : les pions restent en place jusqu'au prochain combat, plus personne ne joue. */
  termine?: boolean;
  /** Combat terminé rouvert parce que de nouveaux ennemis arrivent. */
  renforts?: boolean;
  /** Jet de Discrétion des ennemis en embuscade, gardé le temps de la préparation. */
  surprise?: { de: number; bonus: number; total: number };
  round: number;
  actif: number;
  combattants: Combattant[];
  /** Objets de la carte déplacés pendant ce combat (sinon : leur place dans le pack). */
  decors?: Record<string, PoseDecor>;
}

/** Ce qu'il reste d'un combat terminé. `tues` et `monstres` manquent pour les combats d'avant cette version. */
/** Ce que deviennent les ennemis encore debout. Absent : il n'en reste aucun. */
export type Issue = 'fuite' | 'enfuis' | 'calmes';

export interface BilanCombat {
  /** Le groupe a fui : ennemis laissés debout. */
  debout?: number;
  /** Enfuis pendant ce combat (identifiants). */
  enfuis?: string[];
  calmes?: number;
  tues?: number; assommes?: number; monstres?: number; px: number; parPj: number;
  /** Les pions tels que laissés, pour faire arriver des renforts plus tard. */
  plateau?: Combat;
}

/** Ce qu'un ennemi garde hors d'un combat : ce qui a changé depuis le pack, là où il est maintenant. */
export interface EtatEnnemi extends Partial<Pick<Combattant, 'x' | 'y' | 'pv' | 'pvMax' | 'ca' | 'caCorrigee' | 'arme' | 'etats' | 'compte' | 'assomme' | 'calme' | 'repris'>> {
  /** Code que les joueurs lui connaissent (G1). */
  code?: string;
  /** Scène de son dernier combat, qui n'est pas toujours celle où le pack le place. */
  combat?: string;
  /** Pion retiré de la carte par le MJ : enfui, prisonnier… */
  retire?: boolean;
}

export interface PoseDecor { x: number; y: number; angle: number }

export interface ElementInventaire {
  id: string;
  nom: string;
  valeurPo?: number;
  note: string;
  /** Potions : nombre en tout, et combien par personnage. */
  quantite?: number;
  repartition?: Record<string, number>;
  /** Trousses : utilisations déjà prises, par personnage. « » : sur celles que personne ne porte. */
  utilisees?: Record<string, number>;
  /** Personnage qui porte l'objet. */
  porteur?: string;
  /** Fiche du pack à relire, quand ce n'est pas celle de l'identifiant. */
  objet?: string;
  /** Fiche écrite par le MJ. Absents : ceux du pack. */
  categorie?: CategorieObjet;
  description?: string;
  effet?: string;
  couleur?: string;
  classes?: string[];
  image?: string;
  /** Acheté dans une boutique du pack : de quoi annuler. `prixPc` : total payé pour `quantite`. */
  achat?: { boutique: string; article: string; quantite: number; prixPc: number };
}

export interface MonstreGagne { nom: string; nombre: number; /** PX d'un seul, pour tout le groupe. */ px: number }

/** PX gagnés en une fois. `montant` : par personnage. `groupe` : total du groupe, pour retirer exactement un don du MJ. `ref` : événement du pack ou scène du combat. */
export interface Gain { id: string; type: 'evenement' | 'combat' | 'mj'; heure: number; montant: number; groupe?: number; ref?: string; motif?: string; monstres?: MonstreGagne[] }

/** Ce que la partie a changé dans une boutique du pack. */
export interface EtatBoutique {
  /** Argent du marchand, en pièces de cuivre. */
  boursePc?: number;
  articles?: Record<string, { stock?: number; prixPc?: number }>;
  /** Objets rachetés au groupe, de quoi annuler. `objet` : ligne d'inventaire retirée, absente pour un objet qui n'y était pas. */
  rachats?: { id: string; nom: string; prixPc: number; objet?: ElementInventaire }[];
}

export interface Partie {
  format: number;
  id: string;
  packId: string;
  // Titre du pack, pour nommer l'aventure même quand son pack n'est plus installé. Absent dans les anciennes parties.
  packTitre?: string;
  nom: string;
  creeLe: number;
  modifieLe: number;
  personnages: Personnage[];
  seances: Seance[];
  // statut 'videe' = « Terminée ». terminee : étape terminée rouverte avec Précédente/Suivante, elle redevient Terminée en la quittant.
  // revelee : zone dévoilée aux joueurs sur une carte à zones, par le bouton du MJ (voir zoneDevoilee).
  scenes: Record<string, { statut: StatutScene; revelee: boolean; terminee?: boolean }>;
  /** Où les combats terminés ont laissé les objets de la carte, par scène. */
  decors?: Record<string, Record<string, PoseDecor>>;
  // connu : les joueurs savent qui il est, son nom remplace son code en combat.
  //   false : devenu hostile au combat sans qu'ils l'aient reconnu.
  // initial : statut de départ du pack déjà appliqué (voir reprendreStatutsPnj).
  // situation absente : ni le MJ ni le pack ne l'ont fixée, le PNJ est libre.
  pnj: Record<string, { statut: StatutPnj; situation?: SituationPnj; /** Carte d'un village : montré aux joueurs. Absent : seulement s'il a rejoint le groupe. */ visible?: boolean; /** Place donnée par le MJ sur la carte d'un village. */ place?: { carte: string; x: number; y: number }; infos: Record<string, number>; /** Répliques déjà dites, par leur texte : heure. */ dits?: Record<string, number>; notes: string; connu?: boolean; /** Les joueurs savent son vrai nom (voir `nomJoueurs` du pack). */ demasque?: boolean; initial?: StatutPnj;
    /** Mort au combat : ce qu'il était avant, à lui rendre s'il est soigné ou seulement assommé. Absent si le MJ a choisi « Mort » lui-même. */
    avantMort?: { situation?: SituationPnj; visible?: boolean; place?: { carte: string; x: number; y: number } } }>;
  /** Ennemis déplacés, blessés, tués ou retirés, par identifiant de pion. Absent des parties d'avant (voir reprendreEnnemis). */
  ennemis?: Record<string, EtatEnnemi>;
  /** Portes secrètes et pièges montrés aux joueurs, par carte. */
  secrets?: Record<string, string[]>;
  /** Dernier numéro donné par zone (scène du combat) et par lettre : les codes suivent l'ordre où les joueurs découvrent les ennemis. */
  numeros?: Record<string, Record<string, number>>;
  quetes: Record<string, StatutQuete>;
  evenements: Record<string, number>;
  journal: Entree[];
  /** PX de chaque personnage : ils fixent le niveau. */
  px: number;
  /** Total gagné par tout le groupe. Compté à chaque gain, il ne change pas quand un joueur arrive ou part. Absent des anciennes parties. */
  pxGroupe?: number;
  // PX déjà donnés par personnage, par origine (« evt:<id> », « combat:<scène> ») : évite de les compter deux fois.
  pxDonnes?: Record<string, number>;
  /** Même chose pour tout le groupe, pour retirer exactement ce qui avait été ajouté. */
  pxGroupeDonnes?: Record<string, number>;
  bourse: { po: number; pa: number; pc: number };
  inventaire: ElementInventaire[];
  /** Trésors du pack déjà récupérés, même vendus ou bus depuis. */
  recuperes?: string[];
  /** Récompenses versées, par événement : de quoi les reprendre, objet livré compris, s'il est décoché. */
  paiements?: Record<string, { po: number; objet?: ElementInventaire }>;
  /** D'où viennent les PX. Absent des anciennes parties (voir reprendreGains). */
  gains?: Gain[];
  boutiques?: Record<string, EtatBoutique>;
  notes: Record<string, string>;
  // Ancien emplacement des textes réécrits (première version) : repris dans les textes de l'aventure à l'ouverture.
  textes?: Record<string, string>;
  // Ancien emplacement des musiques choisies : reprises dans les choix de l'aventure (Ambiances) à l'ouverture.
  musiques?: Record<string, { ambiance?: string; combat?: string }>;
  combat: Combat | null;
  /** Dernière place de chaque pion du groupe, par carte (identifiant « c-<personnage> »). Absent des anciennes parties. */
  positions?: Record<string, Record<string, { x: number; y: number }>>;
  /** Combats terminés, par scène : ils ne se rejouent pas, mais des renforts peuvent arriver. */
  bilans?: Record<string, BilanCombat>;
  // illustrationDe : scène dont on montre l'illustration quand l'étape en cours n'en a pas.
  ecran: { mode: ModeEcran; scene?: string; illustrationDe?: string; /** Liste d'une boutique, à la place de l'illustration. Tout autre choix d'écran l'efface. */ boutique?: string; /** PNJ montrés à droite de l'illustration, trois au plus. Tout autre choix d'écran les retire. */ pnj?: string[]; /** Autre image du lieu (`autresImages`), à la place de la principale. Tout autre choix d'écran l'efface. */ autre?: string; /** Zone agrandie sur la carte des joueurs. Absente : tout ce qui est dévoilé. */ centre?: string };
  sceneCourante: string;
  /** Les zones se dévoilent par bouton. Absent des anciennes parties, où toute étape commencée était dévoilée. */
  zonesParBouton?: boolean;
  /** Les PNJ tués en combat ont la situation « Mort ». Absent des anciennes parties (voir reprendreMorts). */
  mortsSuivies?: boolean;
  /** Les PNJ combattus ont le statut « Hostile ». Absent des anciennes parties (voir reprendreHostiles). */
  hostilesSuivis?: boolean;
}

/** Types dont les morceaux s'enchaînent, en boucle sur toute la liste. */
export type TypeListe = 'aventure' | 'inquietante' | 'combat';
/** Un morceau spécifique, propre à un lieu, se joue seul et se répète. */
export type TypeMusique = TypeListe | 'specifique';

/** Choix du MJ pour une étape. `ambiance` : sa musique par défaut, soit un type (`aventure`, `inquietante`), soit l'identifiant
 * d'un morceau (voir `musiqueEtape`). `illustration` : chemin d'une image du pack ou ajoutée. */
export interface ChoixEtape { ambiance?: string; illustration?: string }
export type Ambiances = Record<string, ChoixEtape>;

export interface Musique {
  id: string;
  /** Nom donné par le MJ ; celui du fichier au départ. */
  titre: string;
  type: TypeMusique;
  description?: string;
  /** Nom du fichier ajouté. Absent si le morceau vient d'une sauvegarde qui ne le gardait pas. */
  nomFichier?: string;
  /** En secondes, lue dans le fichier. */
  duree?: number;
  fichier: Blob;
}
