// Les objets du pack sont « loose » : un champ inconnu de cette version de l’app est conservé à l’import,
// pour qu’une version plus récente le retrouve sans réimporter le pack.
// Format d'un pack d'aventure (aventure.json dans un .zip avec un dossier images/).
// Le contenu des aventures n'est jamais dans ce dépôt : seul le format y est décrit.
import { z } from './zod';

const point = z.tuple([z.number(), z.number()]);

// Relation avec le groupe. « captif », « en-fuite » et « mort » viennent des packs et parties d'avant la situation séparée :
// changerStatutPnj et reprendreStatutsPnj les rangent dans la situation.
export const StatutPnj = z.enum(['inconnu', 'rencontre', 'allie', 'captif', 'hostile', 'en-fuite', 'mort']);
export const SituationPnj = z.enum(['libre', 'avec-le-groupe', 'captif', 'en-fuite', 'mort']);
export const StatutQuete = z.enum(['inconnue', 'connue', 'en-cours', 'terminee', 'echouee']);

export const Effet = z.discriminatedUnion('type', [
  z.looseObject({ type: z.literal('statutPnj'), pnj: z.string(), statut: StatutPnj, situation: SituationPnj.optional() }),
  z.looseObject({ type: z.literal('statutQuete'), quete: z.string(), statut: StatutQuete }),
  z.looseObject({ type: z.literal('infoPnj'), pnj: z.string(), info: z.string() }),
  z.looseObject({ type: z.literal('px'), montant: z.number() }),
  z.looseObject({ type: z.literal('objet'), objet: z.string() }),
]);

export const Section = z.looseObject({
  id: z.string(),
  titre: z.string(),
  texte: z.string().default(''),
  lire: z.array(z.string()).default([]),
  liste: z.array(z.string()).default([]),
  objets: z.array(z.string()).default([]),
  reserveMJ: z.boolean().default(true),
  // Cadres « Réservé au MJ » affichés sous les encadrés à lire. Le texte modifié est rangé sous intro/<id>/texte.
  cadresMJ: z.array(z.looseObject({ id: z.string(), titre: z.string(), texte: z.string() })).default([]),
});

export const Chapitre = z.looseObject({
  id: z.string(),
  numero: z.number(),
  titre: z.string(),
  description: z.string().default(''),
  illustration: z.string().optional(),
  // « jalons » : les PX se donnent aux étapes de l'histoire (événements), pas par monstre vaincu.
  px: z.enum(['jalons', 'monstres']).default('monstres'),
});

export const Scene = z.looseObject({
  id: z.string(),
  chapitre: z.string(),
  groupe: z.string().optional(),
  /** Section repliable de la colonne des étapes (sinon : `groupe`). Ne sert à rien d'autre, jamais montrée aux joueurs. */
  section: z.string().optional(),
  numero: z.number().optional(),
  titre: z.string(),
  /** Combat d'une autre étape, joué sur sa propre carte (la rue devant une taverne). Ce n'est pas une étape : il s'ouvre depuis la page de celle-ci. */
  combatDe: z.string().optional(),
  /** Titre montré aux joueurs quand celui du MJ en dit trop (nom d'un ennemi). */
  titreJoueurs: z.string().optional(),
  // Onglets « Réservé au MJ » placés avant la page de l'étape (contexte, chapitre), qui devient l'onglet « L'histoire ». Texte modifié : <étape>/presentation/<id>.
  presentation: z.array(z.looseObject({ id: z.string(), titre: z.string(), texte: z.string() })).optional(),
  encadres: z.array(z.string()).default([]),
  /** Titre de chaque encadré à lire, dans le même ordre. L'application les réunit en un seul texte (services/lecture.ts). */
  titresEncadres: z.array(z.string()).optional(),
  notes: z.string().default(''),
  creatures: z.array(z.looseObject({
    monstre: z.string(), nombre: z.number(), note: z.string().optional(),
    // Une position (centre d'une case, dans le repère de la carte) et une arme par créature, dans l'ordre.
    positions: z.array(point).optional(), armes: z.array(z.string()).optional(),
    // Un nom propre par créature, réservé au MJ. « pnj » : cette créature est un PNJ (nom et statut repris de lui).
    noms: z.array(z.string()).optional(), pnj: z.string().optional(),
    // États de départ, tant que le MJ n'y touche pas (ex. des gardes ivres : « Empoisonné »).
    etats: z.array(z.string()).optional(),
  })).default([]),
  // Départ des personnages (dans l'ordre) et des PNJ (par identifiant). Sans position, l'app les place elle-même.
  positionsGroupe: z.array(point).optional(),
  positionsPnj: z.record(z.string(), point).optional(),
  // Objets que le MJ déplace et tourne pendant le combat (une charrette). Position = centre ; taille dans le repère de la carte, à l'angle 0.
  decors: z.array(z.looseObject({
    id: z.string(), nom: z.string(), image: z.string(), position: point,
    largeur: z.number(), hauteur: z.number(), angle: z.number().default(0),
  })).optional(),
  pnj: z.array(z.string()).default([]),
  dialogues: z.array(z.looseObject({ pnj: z.string(), texte: z.string(), quand: z.string().optional() })).default([]),
  tresors: z.array(z.string()).default([]),
  evenements: z.array(z.string()).default([]),
  illustration: z.string().optional(),
  /** Autres images du lieu, chacune avec son bouton « Afficher <nom> » (ex. « l’intérieur »). Montrées telles quelles aux joueurs. */
  autresImages: z.array(z.looseObject({ nom: z.string(), image: z.string() })).optional(),
  carte: z.string().optional(),
  zone: z.array(point).optional(),
  etiquette: point.optional(),
  /** Étape qui se joue dans n'importe quel ordre (un lieu du village) : ni « Précédente » ni « Suivante ». */
  libre: z.boolean().optional(),
  /** Boutique ouverte à cette étape. */
  boutique: z.string().optional(),
});

export const Carte = z.looseObject({
  id: z.string(),
  titre: z.string(),
  usage: z.enum(['region', 'zones']),
  largeur: z.number(),
  hauteur: z.number(),
  // « image » se montre telle quelle aux joueurs, grille comprise ; « imageMJ » reste réservée au MJ.
  image: z.string().optional(),
  imageMJ: z.string().optional(),
  caseMetres: z.number().default(1.5),
  taillecase: z.number().default(20),
  /** Village : le nom des zones s'affiche sur la carte, et les distances ne se mesurent pas (ni cases, ni repères). */
  village: z.boolean().optional(),
  decor: z.array(z.looseObject({ type: z.enum(['riviere', 'trait']), points: z.array(point), libelle: z.string().optional() })).default([]),
  /** Centre de la rose des vents et de l'échelle, dessinées par l'application dans un coin vide. Absent : elles sont déjà dans l'image, ou il n'y en a pas. */
  legende: z.looseObject({ x: z.number(), y: z.number() }).optional(),
  /** Lieux secrets, dessinés sur la carte dès que l'info d'un PNJ est révélée (ex. un tunnel). x, y : centre de l'image.
   * Sans PNJ ni info : porte secrète ou piège que seul le MJ voit, jusqu'à ce qu'il le montre depuis son plateau. */
  secrets: z.array(z.looseObject({ id: z.string(), nom: z.string(), image: z.string(), x: z.number(), y: z.number(), largeur: z.number().positive(), hauteur: z.number().positive(),
    pnj: z.string().optional(), info: z.string().optional() })).optional(),
});

/** Chiffres et identité d'un PNJ, réservés au MJ. « propose » : champs absents des livres. */
export const FichePnj = z.looseObject({
  race: z.string(), metier: z.string(), alignement: z.string(), arme: z.string(), ca: z.number(), pv: z.number(),
  carac: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()]),
  /** Ce qu'il porte, dit comme `caNote` au bestiaire. */
  armure: z.string().optional(),
  source: z.string(), note: z.string().optional(), propose: z.array(z.enum(['alignement', 'arme', 'ca', 'pv', 'carac'])).optional(),
});

export const Pnj = z.looseObject({
  id: z.string(),
  nom: z.string(),
  /** Nom sous lequel les joueurs le connaissent, tant que le MJ ne leur a pas dévoilé le vrai. */
  nomJoueurs: z.string().optional(),
  titre: z.string().default(''),
  identite: z.string().default(''),
  description: z.string().default(''),
  personnalite: z.array(z.string()).default([]),
  portrait: z.string().optional(),
  // Image détourée qui remplace, en combat, celle du profil ; « cadrage » : la partie montrée dans la vignette
  // (du portrait, pour un PNJ sans créature ni image détourée).
  illustration: z.string().optional(),
  // Écran des joueurs, en combat : image détourée, sans décor. Absent : illustration.
  imageJoueurs: z.string().optional(),
  cadrage: z.looseObject({ x: z.number(), y: z.number(), taille: z.number().positive() }).optional(),
  statutInitial: StatutPnj.default('inconnu'),
  situationInitiale: SituationPnj.optional(),
  /** À révéler, dans l'ordre. « groupe » : le titre sous lequel l'info est rangée. */
  infos: z.array(z.looseObject({ id: z.string(), texte: z.string(), groupe: z.string().optional() })).default([]),
  /** Dialogues par situation. Présents, ils remplacent ceux des étapes (`scenes[].dialogues`) sur sa fiche. */
  dialogues: z.array(z.looseObject({ titre: z.string().default(''), textes: z.array(z.string()) })).optional(),
  /** Place de départ des sections de sa fiche : colonne de gauche, colonne de droite. Absente : la même pour tous. */
  sections: z.array(z.array(z.string())).length(2).optional(),
  /** Sections cachées au départ sur sa fiche. */
  cachees: z.array(z.string()).optional(),
  profil: z.string().optional(),
  /** Présent : le PNJ est un pion dans les combats de ses étapes. Ses PV de référence sont dans la fiche. */
  pv: z.number().optional(),
  fiche: FichePnj.optional(),
  /** Appartenance à une faction, réservée au MJ. « rang » : celui du PNJ ; « titre » : celui qu'il offre. « secret » : les habitants l'ignorent. */
  faction: z.looseObject({ id: z.string(), recrute: z.string().default(''), titre: z.string().default(''), rang: z.string().optional(), secret: z.boolean().optional() }).optional(),
});

/** Prix en pièces de cuivre : 1 po = 100. */
export const Article = z.looseObject({ id: z.string(), nom: z.string(), prixPc: z.number().int().nonnegative(), stock: z.number().int().nonnegative(), poidsKg: z.number().nonnegative().optional(), /** Quelques mots, lus aussi par les joueurs. */ description: z.string().default(''), /** Rappel de la règle, réservé au MJ. */ regle: z.string().optional(),
  /** Colonne de l'inventaire une fois acheté. « potion » : en pile, réparti entre les personnages. */ categorie: z.lazy(() => CategorieObjet).optional(), /** Trousse : nombre d'utilisations de chacune, décomptées une à une. */ utilisations: z.number().int().positive().optional(), dessin: z.string().optional() });
export const Boutique = z.looseObject({ id: z.string(), nom: z.string(), pnj: z.string().optional(), note: z.string().default(''), /** Argent du marchand au départ, en pièces de cuivre. */ boursePc: z.number().int().nonnegative().default(0), articles: z.array(Article) });

/** Organisation décrite une seule fois, pour tous les PNJ qui en font partie. */
export const Faction = z.looseObject({
  id: z.string(),
  nom: z.string(),
  description: z.string().default(''),
  but: z.string().default(''),
  methodes: z.string().default(''),
  /** Image du dossier images/, montrée au MJ seulement. */
  ecusson: z.string().optional(),
  /** Ce que le MJ peut dire aux joueurs, à voix haute. */
  dire: z.string().default(''),
  /** Description détaillée, en Markdown. « secret » : à ne pas révéler aux joueurs. « aCote » : dans la colonne de droite. */
  sections: z.array(z.looseObject({ titre: z.string(), texte: z.string(), secret: z.boolean().optional(), aCote: z.boolean().optional() })).optional(),
  /** Rangs de l'organisation, du premier au dernier. « niveau » : niveau minimum du personnage. */
  rangs: z.array(z.looseObject({ nom: z.string(), texte: z.string().default(''), niveau: z.number().optional() })).optional(),
});

export const Attaque = z.looseObject({
  toucher: z.string(),
  degats: z.string(),
  detail: z.string().default(''),
  genre: z.string().default(''),
  portee: z.string().default(''),
  // Arme à deux mains : elle exclut le bouclier. Absent : déduit du nom de l'attaque.
  deuxMains: z.boolean().optional(),
});

export const Monstre = z.looseObject({
  id: z.string(),
  nom: z.string(),
  type: z.string(),
  ca: z.number(),
  caNote: z.string().default(''),
  pv: z.number(),
  pvDes: z.string().default(''),
  vitesse: z.string(),
  carac: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()]),
  details: z.string().default(''),
  fp: z.string(),
  px: z.number(),
  traits: z.array(z.looseObject({ nom: z.string(), texte: z.string(), etiquette: z.string().optional() })).default([]),
  // « attaque » : valeurs séparées, affichées en ligne ; sans elle, on affiche « texte ».
  actions: z.array(z.looseObject({ nom: z.string(), texte: z.string(), attaque: Attaque.optional() })).default([]),
  description: z.string().default(''),
  illustration: z.string().optional(),
  // Attaques multiples : ce que la créature enchaîne à son tour, dans l'ordre, par nom d'attaque. Absent : une seule attaque.
  attaquesParTour: z.array(z.looseObject({ nom: z.string(), nombre: z.number().int().positive().default(1) })).optional(),
  // Champs ajoutés après la première version : ils restent facultatifs (sans « default »), car un pack
  // déjà installé est relu tel quel, sans repasser par ce schéma.
  detouree: z.boolean().optional(),
  // Écran des joueurs, en combat : image détourée, sans décor. Absent : illustration.
  imageJoueurs: z.string().optional(),
  // De même, selon l'arme tenue, par nom d'attaque (« Arc court »). Sinon : imageJoueurs.
  imagesArmes: z.record(z.string(), z.string()).optional(),
  portrait: z.looseObject({ x: z.number(), y: z.number(), taille: z.number().positive() }).optional(),
  tactique: z.array(z.string()).optional(),
  competences: z.array(z.looseObject({ nom: z.string(), valeur: z.string() })).optional(),
  savoirPlus: z.string().optional(),
  /** Place de départ des sections de sa fiche, et sections cachées au départ : comme pour un PNJ. */
  sections: z.array(z.array(z.string())).length(2).optional(),
  cachees: z.array(z.string()).optional(),
  // Réserve de noms propres pour les créatures ajoutées en plein combat.
  noms: z.array(z.string()).optional(),
});

export const Quete = z.looseObject({
  id: z.string(),
  titre: z.string(),
  donneePar: z.string().default(''),
  recompense: z.string().default(''),
  /** Numéro du chapitre où la quête se poursuit, quand elle ne finit pas dans le sien. */
  suite: z.number().optional(),
  description: z.string().default(''),
  statutInitial: StatutQuete.default('inconnue'),
});

export const Evenement = z.looseObject({
  id: z.string(),
  libelle: z.string(),
  scene: z.string().optional(),
  detail: z.string().default(''),
  effets: z.array(Effet).default([]),
  /** Récompense versée dans la bourse. Avec `objet`, c'est une livraison : sans lui dans l'inventaire, rien n'est payé. Hors des effets, pour qu'une app plus ancienne lise encore le pack. */
  paiement: z.looseObject({ po: z.number().int().positive(), parPersonnage: z.boolean().optional(), objet: z.string().optional() }).optional(),
});

export const CategorieObjet = z.enum(['potion', 'parchemin', 'important', 'ordinaire']);

export const Objet = z.looseObject({
  id: z.string(),
  nom: z.string(),
  valeurPo: z.number().optional(),
  monnaie: z.looseObject({ po: z.number().default(0), pa: z.number().default(0), pc: z.number().default(0) }).optional(),
  description: z.string().default(''),
  /** Colonne de l'inventaire. Absente : objet ordinaire. */
  categorie: CategorieObjet.optional(),
  effet: z.string().optional(),
  /** Potions : nombre trouvé et couleur (Rouge, Bleu, Vert, Jaune, Violet, Incolore), qui teinte le flacon. */
  quantite: z.number().int().positive().optional(),
  couleur: z.string().optional(),
  /** Parchemins : classes qui peuvent lire le sort. */
  classes: z.array(z.string()).optional(),
  /** Image du dossier images/, sinon un dessin de l'app (voir DessinObjet). */
  image: z.string().optional(),
  dessin: z.string().optional(),
  /** Coffre ou bourse : objets rangés dans l'inventaire à sa place. Une liste vide : il n'y a que des pièces. */
  contient: z.array(z.string()).optional(),
});

/** Lieu marqué sur la carte de la région, montré aux joueurs une fois la scène `apres` vidée (ex. combat terminé),
 * ou dès qu'elle est « En cours » avec `desEnCours` (ex. lieu atteint). Avec `quete`, c'est l'attribution de la quête qui le montre. */
export const RepereRegion = z.looseObject({
  id: z.string(),
  libelle: z.string(),
  x: z.number().min(0).max(1), // fraction de la largeur de l'image
  y: z.number().min(0).max(1), // fraction de la hauteur
  apres: z.string().optional(), // identifiant de scène ; absent = toujours visible
  desEnCours: z.boolean().optional(), // visible dès que la scène `apres` est commencée, et le reste ensuite
  quete: z.string().optional(), // identifiant de quête : visible dès qu'elle est attribuée, et le reste une fois finie ou échouée
});
export type RepereRegion = z.infer<typeof RepereRegion>;

export const Aventure = z.looseObject({
  format: z.literal(1),
  id: z.string(),
  titre: z.string(),
  sousTitre: z.string().default(''),
  // Numéro affiché à l'accueil (ex. « 1.2 »). Absent dans les packs fabriqués avant son ajout.
  version: z.string().optional(),
  couverture: z.string().optional(), // image du dossier images/, montrée à l'accueil
  introduction: z.array(Section).default([]),
  carteRegion: z.string().optional(),
  reperesRegion: z.array(RepereRegion).default([]),
  // Les deux lignes affichées sur l'illustration d'ouverture, côté joueurs (sinon le titre de l'aventure).
  titresIntro: z.looseObject({ surtitre: z.string(), titre: z.string() }).optional(),
  chapitres: z.array(Chapitre),
  scenes: z.array(Scene),
  cartes: z.array(Carte).default([]),
  pnj: z.array(Pnj).default([]),
  monstres: z.array(Monstre).default([]),
  quetes: z.array(Quete).default([]),
  evenements: z.array(Evenement).default([]),
  objets: z.array(Objet).default([]),
  // Facultatif, sans « default » : un pack déjà installé est relu sans repasser par ce schéma.
  factions: z.array(Faction).optional(),
  boutiques: z.array(Boutique).optional(),
});

export type Aventure = z.infer<typeof Aventure>;
export type Scene = z.infer<typeof Scene>;
export type Carte = z.infer<typeof Carte>;
export type Pnj = z.infer<typeof Pnj>;
export type Monstre = z.infer<typeof Monstre>;
export type Quete = z.infer<typeof Quete>;
export type Evenement = z.infer<typeof Evenement>;
export type Effet = z.infer<typeof Effet>;
export type Article = z.infer<typeof Article>;
export type Boutique = z.infer<typeof Boutique>;
export type Faction = z.infer<typeof Faction>;
export type CategorieObjet = z.infer<typeof CategorieObjet>;
export type Objet = z.infer<typeof Objet>;
export type Section = z.infer<typeof Section>;
export type StatutPnj = z.infer<typeof StatutPnj>;
export type SituationPnj = z.infer<typeof SituationPnj>;
export type FichePnj = z.infer<typeof FichePnj>;
export type StatutQuete = z.infer<typeof StatutQuete>;
export type Point = [number, number];
