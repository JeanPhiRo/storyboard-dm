// Structure d'une sauvegarde, contrôlée avant toute restauration : une partie abîmée bloquerait l'application à son ouverture.
// Les champs inconnus sont conservés, et ceux que les anciennes versions n'écrivaient pas restent facultatifs.
import { z } from './zod';
import { CategorieObjet, SituationPnj, StatutPnj, StatutQuete } from './pack';
import type { Ambiances, Combat, Joueur, Musique, Partie, TypeMusique } from './partie';

const texte = z.string();
const nombre = z.number();
const entier = z.number().int().min(0);
const dico = <T extends z.ZodType>(v: T) => z.record(z.string(), v);

const pose = z.looseObject({ x: nombre, y: nombre, angle: nombre });

const combat = z.looseObject({
  scene: texte,
  preparation: z.boolean().optional(),
  reprise: texte.optional(),
  termine: z.boolean().optional(),
  renforts: z.boolean().optional(),
  surprise: z.looseObject({ de: entier, bonus: nombre, total: nombre }).optional(),
  round: entier,
  actif: entier,
  combattants: z.array(z.looseObject({
    id: texte, nom: texte, court: texte, nomPropre: texte.optional(), pnj: texte.optional(),
    camp: z.enum(['pj', 'monstre', 'pnj']), ref: texte.optional(),
    init: nombre, pv: nombre, pvMax: nombre, ca: nombre, caCorrigee: z.boolean().optional(),
    etats: z.array(texte), surpris: z.boolean().optional(), jetsMort: z.looseObject({ reussites: entier, echecs: entier }).optional(),
    cache: z.boolean(), compte: z.boolean().optional(), assomme: z.boolean().optional(), calme: z.boolean().optional(), repris: z.boolean().optional(), cible: texte.optional(), arme: texte.optional(),
    x: nombre, y: nombre,
  })),
  decors: dico(pose).optional(),
}) satisfies z.ZodType<Combat>;

const inventaire = z.looseObject({
  id: texte, nom: texte, valeurPo: nombre.optional(), note: texte,
  quantite: entier.optional(), repartition: dico(entier).optional(), utilisees: dico(entier).optional(), porteur: texte.optional(), objet: texte.optional(),
  categorie: CategorieObjet.optional(), description: texte.optional(), effet: texte.optional(), couleur: texte.optional(), classes: z.array(texte).optional(), image: texte.optional(),
  achat: z.looseObject({ boutique: texte, article: texte, quantite: nombre, prixPc: nombre }).optional(),
});

const partie = z.looseObject({
  format: nombre, id: texte.min(1), packId: texte.min(1), packTitre: texte.optional(), nom: texte,
  creeLe: nombre, modifieLe: nombre,
  personnages: z.array(z.looseObject({
    id: texte, joueurId: texte, nom: texte, race: texte.optional(), classe: texte, langues: z.array(texte).optional(), portrait: texte.optional(),
    pvMax: nombre, ca: nombre, perception: nombre, porteeTir: nombre.optional(), niveau: nombre, objectif: texte, notes: texte,
  })),
  // Une partie a toujours une séance ouverte : le journal et le groupe présent en dépendent.
  seances: z.array(z.looseObject({ id: texte, numero: nombre, debut: nombre, fin: nombre.optional(), presents: z.array(texte) })).min(1),
  scenes: dico(z.looseObject({ statut: z.enum(['non-visitee', 'en-cours', 'visitee', 'videe']), revelee: z.boolean(), terminee: z.boolean().optional() })),
  decors: dico(dico(pose)).optional(),
  pnj: dico(z.looseObject({ statut: StatutPnj, situation: SituationPnj.optional(), visible: z.boolean().optional(), place: z.looseObject({ carte: texte, x: nombre, y: nombre }).optional(), infos: dico(nombre), dits: dico(nombre).optional(), notes: texte, connu: z.boolean().optional(), demasque: z.boolean().optional(), initial: StatutPnj.optional(),
    avantMort: z.looseObject({ situation: SituationPnj.optional(), visible: z.boolean().optional(), place: z.looseObject({ carte: texte, x: nombre, y: nombre }).optional() }).optional() })),
  ennemis: dico(z.looseObject({
    x: nombre.optional(), y: nombre.optional(), pv: nombre.optional(), pvMax: nombre.optional(), ca: nombre.optional(), caCorrigee: z.boolean().optional(),
    arme: texte.optional(), etats: z.array(texte).optional(), compte: z.boolean().optional(), assomme: z.boolean().optional(), calme: z.boolean().optional(), repris: z.boolean().optional(), code: texte.optional(), combat: texte.optional(), retire: z.boolean().optional(),
  })).optional(),
  numeros: dico(dico(entier)).optional(),
  secrets: dico(z.array(texte)).optional(),
  quetes: dico(StatutQuete),
  evenements: dico(nombre),
  journal: z.array(z.looseObject({ id: texte, seance: nombre, heure: nombre, type: z.enum(['evenement', 'combat', 'px', 'tresor', 'note']), texte })),
  px: nombre, pxGroupe: nombre.optional(), pxDonnes: dico(nombre).optional(), pxGroupeDonnes: dico(nombre).optional(),
  bourse: z.looseObject({ po: nombre, pa: nombre, pc: nombre }),
  inventaire: z.array(inventaire),
  recuperes: z.array(texte).optional(),
  paiements: dico(z.looseObject({ po: nombre, objet: inventaire.optional() })).optional(),
  gains: z.array(z.looseObject({ id: texte, type: z.enum(['evenement', 'combat', 'mj']), heure: nombre, montant: nombre, groupe: nombre.optional(), ref: texte.optional(), motif: texte.optional(), monstres: z.array(z.looseObject({ nom: texte, nombre: entier, px: nombre })).optional() })).optional(),
  boutiques: dico(z.looseObject({
    boursePc: entier.optional(), articles: dico(z.looseObject({ stock: entier.optional(), prixPc: entier.optional() })).optional(),
    rachats: z.array(z.looseObject({ id: texte, nom: texte, prixPc: entier, objet: inventaire.optional() })).optional(),
  })).optional(),
  notes: dico(texte),
  textes: dico(texte).optional(),
  musiques: dico(z.looseObject({ ambiance: texte.optional(), combat: texte.optional() })).optional(),
  combat: combat.nullable(),
  positions: dico(dico(z.looseObject({ x: nombre, y: nombre }))).optional(),
  bilans: dico(z.looseObject({ tues: nombre.optional(), assommes: nombre.optional(), monstres: nombre.optional(), debout: nombre.optional(), enfuis: z.array(texte).optional(), calmes: nombre.optional(), px: nombre, parPj: nombre, plateau: combat.optional() })).optional(),
  ecran: z.looseObject({ mode: z.enum(['noir', 'illustration', 'region', 'carte']), scene: texte.optional(), illustrationDe: texte.optional(), boutique: texte.optional(), pnj: z.array(texte).optional(), centre: texte.optional(), autre: texte.optional() }),
  sceneCourante: texte,
  zonesParBouton: z.boolean().optional(),
}) satisfies z.ZodType<Partie>;

export const ContenuSauvegarde = z.looseObject({
  type: z.literal('storyboard-dm-sauvegarde'),
  format: nombre,
  exporteLe: nombre,
  partie,
  joueurs: z.array(z.looseObject({ id: texte, nom: texte, notes: texte }) satisfies z.ZodType<Joueur>),
  textes: dico(texte).optional(),
  ambiances: (dico(z.looseObject({ ambiance: texte.optional(), illustration: texte.optional() })) satisfies z.ZodType<Ambiances>).optional(),
});

/** Description des fichiers joints, dans fichiers.json. Le contenu de chacun est à côté, sous `images/` ou `musiques/`.
 * Le type `ambiance` vient des versions précédentes : il est converti au chargement de la bibliothèque (`convertirMusiques`). */
export const Joints = z.object({
  images: z.array(z.object({ chemin: texte, type: texte })),
  musiques: z.array(z.object({ id: texte, titre: texte, type: z.enum(['aventure', 'inquietante', 'combat', 'specifique', 'ambiance']), format: texte, description: texte.optional(), nomFichier: texte.optional(), duree: nombre.optional() })),
});
export type Joints = { images: { chemin: string; type: string }[]; musiques: (Omit<Musique, 'fichier' | 'type'> & { type: TypeMusique | 'ambiance'; format: string })[] };
