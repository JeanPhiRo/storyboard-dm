// Ennemis de toute une carte, hors du combat en cours : les appeler, les retirer, et leur donner un code quand les joueurs les découvrent.
import type { Aventure, Point } from '../modele/pack';
import type { Combat, Combattant, Partie } from '../modele/partie';
import { dansZone, enAttente, ennemisDeCarte, lettreDe, profilDe, remplacerListe, sansDoublon, tirerInitiatives, trier } from './combat';
import { changerSituationPnj, changerStatutPnj, pnjConnu, zoneDevoilee, zonesVoisines } from './partie';

/** Combat qui se prépare : les joueurs n'en voient encore aucun pion, sauf s'il a été rouvert. */
export const enPreparation = (c: Combat | null) => !!c?.preparation && !c.reprise && !c.renforts;

/** Pion dans une zone que les joueurs n'ont pas découverte. */
export function dansLeNoir(av: Aventure, p: Partie, sceneId: string, c: Combattant): boolean {
  const ici = zonesVoisines(av, sceneId).filter((s) => dansZone([c.x, c.y], s.zone as Point[]));
  return ici.length > 0 && !ici.some((s) => zoneDevoilee(p, s.id));
}

/** Alerte : ces ennemis entrent dans l'initiative là où ils se trouvent, cachés. Le MJ les fait avancer à leur tour. */
export function faireVenir(av: Aventure, p: Partie, ids: string[]): Partie {
  const c = p.combat;
  if (!c || c.termine) return p;
  const venus = enAttente(av, p, c.scene).map((e) => e.pion).filter((x) => ids.includes(x.id));
  if (venus.length === 0) return p;
  return { ...p, combat: remplacerListe(c, trier([...c.combattants, ...tirerInitiatives(av, sansDoublon(av, venus, c.combattants), c.combattants)])) };
}

/** Un ennemi venu d'une autre zone et posé dans celle du combat y entre aussitôt. Un ennemi sorti du combat, resté dans la zone, peut être déplacé sans y revenir. */
export function poserEnnemi(av: Aventure, p: Partie, id: string, venuDe: string): Partie {
  const c = p.combat;
  if (!c || venuDe === c.scene) return p;
  return enAttente(av, p, c.scene).some((e) => e.pion.id === id && e.ici === c.scene) ? faireVenir(av, p, [id]) : p;
}

export function retirerDeLaCarte(p: Partie, id: string): Partie {
  return { ...p, ennemis: { ...p.ennemis, [id]: { ...p.ennemis?.[id], retire: true } } };
}

/** Ennemis vivants que le MJ a retirés de cette carte. */
export function retires(av: Aventure, p: Partie, sceneId: string): string[] {
  return ennemisDeCarte(av, p, sceneId).filter(({ pion }) => p.ennemis?.[pion.id]?.retire && pion.pv > 0 && (!pion.compte || pion.calme || pion.repris)).map((e) => e.pion.id);
}

export function remettreSurLaCarte(av: Aventure, p: Partie, sceneId: string): Partie {
  return { ...p, ennemis: { ...p.ennemis, ...Object.fromEntries(retires(av, p, sceneId).map((id) => [id, { ...p.ennemis?.[id], retire: undefined }])) } };
}

/** Numérote chaque ennemi quand les joueurs le voient pour la première fois : dans chaque zone, le premier gobelin vu est G1.
 * Un numéro déjà porté par un ennemi venu d'une autre zone est sauté.
 * Le numéro ne dit donc rien de ceux qu'ils n'ont pas vus. L'ennemi garde ensuite son code, même recaché. */
export function coderVus(av: Aventure, p: Partie): Partie {
  const c = p.combat;
  if (!c || enPreparation(c)) return p;
  const provisoire = (x: Combattant) => x.camp !== 'pj' && x.nom === x.court && x.nom !== x.nomPropre && /^[A-Z][a-z]+$/.test(x.court);
  const vus = c.combattants.filter((x) => provisoire(x) && !x.cache && !dansLeNoir(av, p, c.scene, x));
  if (vus.length === 0) return p;
  const pris = new Set(c.combattants.map((x) => x.court));
  const numeros = { ...p.numeros?.[c.scene] };
  const codes = new Map(vus.map((x) => {
    const lettre = lettreDe(av, profilDe(av, x));
    do numeros[lettre] = (numeros[lettre] ?? 0) + 1; while (pris.has(`${lettre}${numeros[lettre]}`));
    return [x.id, `${lettre}${numeros[lettre]}`];
  }));
  const combattants = c.combattants.map((x) => { const code = codes.get(x.id); return code ? { ...x, nom: code, court: code } : x; });
  return { ...p, numeros: { ...p.numeros, [c.scene]: numeros }, combat: { ...c, combattants } };
}

const estMort = (x: Pick<Combattant, 'pv' | 'assomme'>) => x.pv === 0 && !x.assomme;

/** Un PNJ tué en combat passe à « Mort » dès 0 PV. Soigné, assommé ou relevé ensuite, il redevient ce qu'il était,
 * sauf si le MJ a choisi sa situation lui-même entre-temps. */
export function suivreMorts(avant: Partie, p: Partie): Partie {
  const c = p.combat;
  if (!c || c === avant.combat || enPreparation(c)) return p;
  return c.combattants.reduce((r, x) => {
    const y = avant.combat?.combattants.find((k) => k.id === x.id);
    if (!x.pnj || !y) return r;
    const mort = estMort(x), e = r.pnj[x.pnj];
    if (mort === (estMort(y) && !enPreparation(avant.combat))) return r;
    if (mort) return e?.situation === 'mort' ? r : tuer(r, x.pnj);
    if (e?.situation !== 'mort' || !e.avantMort) return r;
    const { avantMort, ...reste } = e;
    return { ...r, pnj: { ...r.pnj, [x.pnj]: { ...reste, situation: avantMort.situation, visible: avantMort.visible, place: avantMort.place } } };
  }, p);
}

function tuer(p: Partie, pnj: string): Partie {
  const e = p.pnj[pnj], r = changerSituationPnj(p, pnj, 'mort');
  return { ...r, pnj: { ...r.pnj, [pnj]: { ...r.pnj[pnj], avantMort: { situation: e?.situation, visible: e?.visible, place: e?.place } } } };
}

/** PNJ dans le camp ennemi d'un combat commencé. Une préparation rouverte en plein combat ne l'interrompt pas. */
const seBat = (c: Combat | null, x: Combattant | undefined): boolean => !!c && !c.termine && (!c.preparation || !!c.reprise) && !!x?.pnj && x.camp === 'monstre' && !x.calme;

/** Un PNJ que le groupe combat devient hostile : au début du combat, ou quand il y entre. Le MJ peut ensuite changer son statut. */
export function suivreHostiles(avant: Partie, p: Partie): Partie {
  const c = p.combat;
  if (!c || c === avant.combat) return p;
  return c.combattants.filter((x) => x.pv > 0 && seBat(c, x) && !seBat(avant.combat, avant.combat?.combattants.find((k) => k.id === x.id)))
    .reduce((r, x) => rendrePnjHostile(r, x.pnj!), p);
}

/** Son nom n'est pas dévoilé pour autant : les joueurs peuvent se battre contre un inconnu. */
function rendrePnjHostile(p: Partie, pnj: string): Partie {
  const e = p.pnj[pnj];
  if (e?.statut === 'hostile' || e?.situation === 'avec-le-groupe') return p;
  const connu = pnjConnu(p, pnj), r = changerStatutPnj(p, pnj, 'hostile');
  return { ...r, pnj: { ...r.pnj, [pnj]: { ...r.pnj[pnj], connu } } };
}

/** Pions des combats commencés, terminés ou non, dans leur état le plus récent. */
function pionsCombattus(p: Partie): Combattant[] {
  const pions = new Map<string, Combattant>();
  for (const x of Object.values(p.bilans ?? {}).flatMap((b) => b.plateau?.combattants ?? [])) {
    // Son état le plus récent : il a pu mourir ou être soigné dans une autre zone.
    const e = p.ennemis?.[x.id] ?? x;
    pions.set(x.id, { ...x, pv: e.pv ?? x.pv, assomme: e.assomme });
  }
  for (const x of p.combat && !enPreparation(p.combat) ? p.combat.combattants : []) pions.set(x.id, x);
  return [...pions.values()];
}

/** Partie d'une version précédente : les PNJ déjà combattus passent à « Hostile », une seule fois.
 * Seulement si le MJ n'a pas choisi leur statut : encore inconnus, ou reconnus au combat puis tués. */
export function reprendreHostiles(p: Partie): Partie {
  if (p.hostilesSuivis) return p;
  return pionsCombattus(p).filter((x) => {
    const e = x.pnj && x.camp === 'monstre' && !x.calme ? p.pnj[x.pnj] : undefined;
    return e?.statut === 'inconnu' || (e?.statut === 'rencontre' && e.initial === 'inconnu' && !!e.connu && estMort(x));
  }).reduce<Partie>((r, x) => rendrePnjHostile(r, x.pnj!), { ...p, hostilesSuivis: true });
}

/** Partie d'une version précédente : les PNJ ennemis déjà tués passent à « Mort », une seule fois. */
export function reprendreMorts(p: Partie): Partie {
  if (p.mortsSuivies) return p;
  const morts = pionsCombattus(p).filter((x) => x.pnj && x.camp === 'monstre' && estMort(x) && p.pnj[x.pnj]?.situation !== 'mort');
  return morts.reduce<Partie>((r, x) => tuer(r, x.pnj!), { ...p, mortsSuivies: true });
}

/** Partie d'une version précédente : les pions des combats reçoivent l'identifiant de leur zone, gardent leur code,
 * et la numérotation reprend après eux. Les survivants d'un combat rangé avaient quitté la carte : ils y restent absents, mais peuvent être remis. */
export function reprendreEnnemis(av: Aventure, p: Partie): Partie {
  if (p.ennemis) return p;
  const numeros: Record<string, Record<string, number>> = {};
  const ennemis: NonNullable<Partie['ennemis']> = {};
  const reprendre = (c: Combat): Combat => {
    const pjs = new Set(c.combattants.filter((x) => x.camp === 'pj').map((x) => x.id));
    const id = <T extends string | undefined>(x: T) => (x && !pjs.has(x) ? `${c.scene}/${x}` : x) as T;
    const n = (numeros[c.scene] ??= {});
    for (const x of c.combattants) {
      const code = x.camp === 'pj' ? null : /^([A-Z])(\d+)$/.exec(x.court);
      if (code) n[code[1]] = Math.max(n[code[1]] ?? 0, Number(code[2]));
    }
    return { ...c, ...(c.reprise ? { reprise: id(c.reprise) } : {}), combattants: c.combattants.map((x) => ({ ...x, id: id(x.id), ...(x.cible ? { cible: id(x.cible) } : {}) })) };
  };
  const bilans = p.bilans && Object.fromEntries(Object.entries(p.bilans).map(([scene, b]) => {
    if (!b.plateau) return [scene, b];
    const plateau = reprendre(b.plateau);
    for (const x of plateau.combattants) if (x.camp !== 'pj') ennemis[x.id] = { x: x.x, y: x.y, pv: x.pv, compte: x.compte, code: /^[A-Z]\d+$/.test(x.court) ? x.court : undefined, combat: scene, retire: x.pv > 0 || undefined };
    return [scene, { ...b, plateau }];
  }));
  return { ...p, combat: p.combat && reprendre(p.combat), ...(bilans ? { bilans } : {}), ennemis, numeros };
}
