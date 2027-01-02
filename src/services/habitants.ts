// Où sont les PNJ, et ce que les joueurs en voient. Sur la carte d'un village, chacun est à son lieu, ceux qui ont rejoint
// le groupe avec lui : ce ne sont pas des pions de combat. À côté d'une illustration, leur portrait.
//
// `partie.pnj[].visible` : vrai = montré partout (portrait et carte), faux = caché partout. Absent : caché,
// sauf un compagnon, qui est sur la carte sans que son portrait accompagne chaque lieu.
import type { Aventure, Pnj, Point, Scene } from '../modele/pack';
import type { Partie } from '../modele/partie';
import { dansZone, initiales, placeur } from './combat';
import { explorationDe } from './exploration';
import { ecranPour, pnjConnu, quartierDe, quartierDevoile, zonesVoisines } from './partie';

export interface Habitant {
  pnj: Pnj; x: number; y: number;
  compagnon: boolean;
  /** Son lieu sur cette carte ; absent pour un compagnon venu d'ailleurs. */
  lieu?: Scene;
  /** Choix du MJ. */
  montre: boolean;
  /** Montré, mais dans un quartier encore caché : les joueurs ne le voient pas. */
  dansLOmbre: boolean;
  deplace: boolean;
}

/** Captifs, fuyards et morts ne sont pas sur la carte. */
export function habitantsDe(av: Aventure, p: Partie, sceneId: string): Habitant[] {
  const carte = av.cartes.find((c) => c.village && c.id === av.scenes.find((s) => s.id === sceneId)?.carte);
  if (!carte) return compagnonsDe(av, p, sceneId);
  const zones = zonesVoisines(av, sceneId);
  const chef = explorationDe(av, p, sceneId).combattants.find((c) => c.camp === 'pj');
  const rang = new Map<string, number>();
  let suite = 0;
  return av.pnj.flatMap((pnj): Habitant[] => {
    const e = p.pnj[pnj.id];
    const situation = e?.situation ?? 'libre';
    const compagnon = situation === 'avec-le-groupe';
    // Un PNJ présent dans plusieurs lieux habite le dernier ; il n'est à l'entrée du village qu'avec le groupe.
    const lieu = zones.filter((s) => s.pnj.includes(pnj.id)).at(-1);
    if (!compagnon && (situation !== 'libre' || !lieu)) return [];
    const pas = carte.taillecase;
    const place = e?.place?.carte === carte.id ? e.place : undefined;
    let [x, y]: Point = [0, 0];
    if (place) ({ x, y } = place);
    else if (compagnon) { [x, y] = [(chef?.x ?? carte.largeur / 2) - pas * (3 + 1.5 * suite++), chef?.y ?? carte.hauteur / 2]; }
    else {
      const k = rang.get(lieu!.id) ?? 0; rang.set(lieu!.id, k + 1);
      const [ex, ey] = lieu!.etiquette ?? lieu!.zone![0];
      [x, y] = lieu!.positionsPnj?.[pnj.id] ?? [ex + k * pas * 1.6, ey + pas * 1.7];
    }
    const montre = e?.visible ?? compagnon;
    const ici = zones.filter((s) => dansZone([x, y], s.zone as Point[]));
    const cache = !compagnon && ici.length > 0 && !ici.some((s) => quartierDevoile(av, p, s.id));
    return [{ pnj, x, y, compagnon, lieu, montre, dansLOmbre: montre && cache, deplace: !!place }];
  });
}

/** Hors du village, seuls les compagnons sont sur la carte : à côté du groupe, ou là où le MJ les a posés. Au combat, leur pion les remplace. */
function compagnonsDe(av: Aventure, p: Partie, sceneId: string): Habitant[] {
  const scene = av.scenes.find((s) => s.id === sceneId), carte = av.cartes.find((c) => c.id === scene?.carte);
  if (!carte) return [];
  const combat = explorationDe(av, p, sceneId);
  const chef = combat.combattants.find((c) => c.camp === 'pj');
  if (!chef) return [];
  const { largeur: l, hauteur: h } = carte;
  const zone = zonesVoisines(av, sceneId).find((s) => dansZone([chef.x, chef.y], s.zone as Point[]))?.zone ?? [[0, 0], [l, 0], [l, h], [0, h]] as Point[];
  const pris = combat.combattants.filter((c) => !estCompagnon(p, c)).map((c): Point => [c.x, c.y]);
  const placer = placeur(zone, carte.taillecase, pris);
  return av.pnj.flatMap((pnj): Habitant[] => {
    const e = p.pnj[pnj.id];
    if (e?.situation !== 'avec-le-groupe' || (!combat.termine && combat.combattants.some((c) => c.pnj === pnj.id))) return [];
    const place = e.place?.carte === carte.id ? e.place : undefined;
    const { x, y } = place ?? placer([chef.x, chef.y], false);
    return [{ pnj, x, y, compagnon: true, montre: e.visible ?? true, dansLOmbre: false, deplace: !!place }];
  });
}

/** Pion d'un PNJ qui suit désormais le groupe. */
export const estCompagnon = (p: Partie, c: { camp: string; pnj?: string }): boolean => c.camp === 'pnj' && p.pnj[c.pnj ?? '']?.situation === 'avec-le-groupe';

const changer = (p: Partie, id: string, champs: Partial<Partie['pnj'][string]>): Partie =>
  ({ ...p, pnj: { ...p.pnj, [id]: { ...(p.pnj[id] ?? { statut: 'inconnu', infos: {}, notes: '' }), ...champs } } });

export const deplacerHabitant = (p: Partie, id: string, carte: string, x: number, y: number): Partie => changer(p, id, { place: { carte, x, y } });
/** Rend sa place de départ : son lieu, ou à côté du groupe. */
export const ramenerHabitant = (p: Partie, id: string): Partie => changer(p, id, { place: undefined });

/** Portrait et visage d'un PNJ : le sien, sinon celui de sa créature. */
export function visageDe(av: Aventure, pnj: Pnj): { image?: string; cadrage?: Pnj['cadrage'] } {
  if (pnj.illustration || pnj.portrait) return { image: pnj.illustration ?? pnj.portrait, cadrage: pnj.cadrage };
  const m = av.monstres.find((k) => k.id === pnj.profil);
  return { image: m?.illustration, cadrage: m?.portrait };
}

/** Visage à mettre sur un pion : un personnage qui a son portrait, un allié, ou un ennemi que les joueurs ont reconnu. Avant, son code seul : l'image le trahirait. */
export function visageDuPion(av: Aventure, c: { camp: string; ref?: string; pnj?: string; nom: string; nomPropre?: string }, p?: Pick<Partie, 'personnages'>): { image?: string; cadrage?: Pnj['cadrage'] } | undefined {
  if (c.camp === 'pj') { const image = p?.personnages.find((x) => x.id === c.ref)?.portrait; return image ? { image } : undefined; }
  const pnj = c.camp === 'pnj' || (c.camp === 'monstre' && c.nom === c.nomPropre) ? av.pnj.find((x) => x.id === c.pnj) : undefined;
  return pnj && visageDe(av, pnj);
}

/** Nom écrit sous un pion : le prénom, sans titre. « Le meunier » reste entier. */
export const nomSousPion = (pnj: Pick<Pnj, 'nom'>): string => (/^(Le|La|Les|Un|Une) |^L’/.test(pnj.nom) ? pnj.nom : pnj.nom.replace(/^Sœur /, '').split(' ')[0]);

/** Nom à donner aux joueurs : le faux, tant que le MJ n'a pas dévoilé le vrai. */
export const nomPourJoueurs = (p: Pick<Partie, 'pnj'>, pnj: Pick<Pnj, 'id' | 'nom' | 'nomJoueurs'>): string => (pnj.nomJoueurs && !p.pnj[pnj.id]?.demasque ? pnj.nomJoueurs : pnj.nom);
const nomCourt = (p: Partie, pnj: Pnj): string => { const nom = nomPourJoueurs(p, pnj); return nom === pnj.nom ? nomSousPion(pnj) : nom; };

/** Nom que les joueurs lisent sous son pion, dès que son statut n'est plus « Inconnu ». « Hostile » donné d'office par un combat ne le dévoile pas. */
export const nomVu = (p: Partie, pnj: Pnj | undefined): string | undefined =>
  (pnj && (p.pnj[pnj.id]?.statut ?? 'inconnu') !== 'inconnu' && pnjConnu(p, pnj.id) ? nomCourt(p, pnj) : undefined);

/** Avec le groupe, un PNJ a le même pion qu'un personnage : pas de nom dessous, mais ses initiales. Aucune chez les joueurs s'ils ne le connaissent pas. */
export const etiquetteDuPion = (av: Aventure, p: Partie, c: { camp: string; pnj?: string }, mj = false): string | undefined => {
  const pnj = estCompagnon(p, c) ? av.pnj.find((x) => x.id === c.pnj) : undefined;
  return pnj && (mj || nomVu(p, pnj)) ? initiales(nomCourt(p, pnj)) : undefined;
};

/** Nom sous le pion de combat d'un PNJ allié ou neutre, hors du groupe. Un ennemi garde son code, ou ses initiales une fois reconnu. */
export const nomDuPion = (av: Aventure, p: Partie, c: { camp: string; pnj?: string }): string | undefined =>
  (c.camp === 'pnj' && !estCompagnon(p, c) ? nomVu(p, av.pnj.find((x) => x.id === c.pnj)) : undefined);

/** Ce que les joueurs voient sur la carte : des visages, et le nom de ceux qu'ils connaissent. */
export const habitantsVus = (av: Aventure, p: Partie, sceneId: string) => habitantsDe(av, p, sceneId).filter((h) => h.montre && !h.dansLOmbre)
  .map(({ pnj, x, y, compagnon }) => ({ x, y, compagnon, nom: compagnon ? undefined : nomVu(p, pnj), etiquette: etiquetteDuPion(av, p, { camp: 'pnj', pnj: pnj.id }), ...visageDe(av, pnj) }));

/** PNJ présents et vivants dans une étape, compagnons du groupe compris. Au village, un PNJ déplacé est là où le MJ l'a posé. */
export function presentsDe(av: Aventure, p: Partie, sceneId: string): Pnj[] {
  const scene = av.scenes.find((s) => s.id === sceneId);
  if (!scene) return [];
  const situation = (x: Pnj) => p.pnj[x.id]?.situation;
  const village = av.cartes.find((c) => c.id === scene.carte)?.village;
  const compagnons = av.pnj.filter((x) => situation(x) === 'avec-le-groupe');
  const ici = village ? habitantsDe(av, p, sceneId).filter((h) => {
    if (h.compagnon) return false;
    const memeQuartier = (id: string) => quartierDe(av, id).some((s) => dansZone([h.x, h.y], s.zone as Point[]));
    return h.deplace && !memeQuartier(h.lieu!.id) ? memeQuartier(sceneId) : h.lieu!.id === sceneId;
  }).map((h) => h.pnj) : av.pnj.filter((x) => scene.pnj.includes(x.id) && !['mort', 'en-fuite', 'avec-le-groupe'].includes(situation(x) ?? ''));
  return [...ici, ...compagnons];
}

export const PORTRAITS_MAX = 3;

/** PNJ dont le portrait accompagne l'illustration : ceux du lieu que le MJ montre, et ceux qu'il a ajoutés depuis leur fiche. */
export function portraitsVus(av: Aventure, p: Partie): Pnj[] {
  if (p.ecran.mode !== 'illustration' || p.ecran.boutique) return [];
  const ajoutes = p.ecran.pnj ?? [];
  const duLieu = presentsDe(av, p, p.ecran.scene ?? p.sceneCourante).map((x) => x.id).filter((id) => p.pnj[id]?.visible && !ajoutes.includes(id));
  return [...duLieu, ...ajoutes].slice(-PORTRAITS_MAX).flatMap((id) => av.pnj.find((x) => x.id === id) ?? []);
}

/** Bouton d'un lieu : portrait à côté de l'illustration et visage sur la carte. Un compagnon que l'on ne montre plus reste sur la carte. */
export const montrerPresent = (p: Partie, id: string, montrer: boolean): Partie => ({ ...changer(p, id, { visible: montrer || undefined }),
  ecran: montrer ? p.ecran : { ...p.ecran, pnj: p.ecran.pnj?.filter((x) => x !== id) } });

/** Bouton de la carte. */
export const montrerSurCarte = (p: Partie, h: Habitant, montrer: boolean): Partie =>
  changer(p, h.pnj.id, { visible: h.compagnon ? (montrer ? undefined : false) : montrer || undefined });

/** Bouton de la fiche : montre le portrait tout de suite, quel que soit l'écran affiché. */
export function basculerPortrait(av: Aventure, p: Partie, id: string): Partie {
  if (portraitsVus(av, p).some((x) => x.id === id)) return montrerPresent(p, id, false);
  const r = p.ecran.mode === 'illustration' && !p.ecran.boutique ? p : { ...p, ecran: ecranPour(av, p, 'illustration') };
  const present = presentsDe(av, r, r.ecran.scene ?? r.sceneCourante).some((x) => x.id === id);
  if (present && !r.pnj[id]?.visible) return montrerPresent(r, id, true);
  return { ...r, ecran: { ...r.ecran, pnj: [...(r.ecran.pnj ?? []).filter((x) => x !== id), id].slice(-PORTRAITS_MAX) } };
}

/** PNJ rangés par chapitre de première rencontre : celui de la première étape où ils sont. Connu dès le départ sans être dans une étape
 *  (vu dans l'introduction) : premier chapitre. Les autres sans étape : à part, en fin de liste. */
export function pnjParChapitre(av: Aventure, liste: Pnj[]): [string, Pnj[]][] {
  const chapitres = [...av.chapitres].sort((a, b) => a.numero - b.numero);
  const rencontre = (p: Pnj) => chapitres.find((c) => av.scenes.some((s) => s.chapitre === c.id && s.pnj.includes(p.id)))
    ?? (p.statutInitial !== 'inconnu' ? chapitres[0] : undefined);
  return [...chapitres.map((c): [string, Pnj[]] => [`Chapitre ${c.numero} · ${c.titre}`, liste.filter((p) => rencontre(p) === c)]),
    ['Sans étape', liste.filter((p) => !rencontre(p))]];
}
