// Règles du suivi de combat : initiative, tours, PV, états, positions et cibles.
import type { Aventure, Monstre, Point } from '../modele/pack';
import type { Combat, Combattant, Partie } from '../modele/partie';
import { ajouterPx, journaliser, noterPxDonnes, seanceCourante } from './partie';

export const ETATS = ['À terre', 'Empoigné', 'Entravé', 'Aveuglé', 'Effrayé', 'Empoisonné', 'Inconscient', 'Neutralisé', 'Charmé', 'Paralysé'];

export function centre(zone: Point[] | undefined): Point {
  if (!zone || zone.length === 0) return [100, 100];
  const x = zone.reduce((a, p) => a + p[0], 0) / zone.length;
  const y = zone.reduce((a, p) => a + p[1], 0) / zone.length;
  return [x, y];
}

function initiales(nom: string): string {
  const mots = nom.replace(/[[\]()]/g, '').split(/\s+/).filter(Boolean);
  if (mots.length === 0) return '?';
  return mots.length === 1 ? mots[0].slice(0, 2) : (mots[0][0] + mots[1][0]).toUpperCase();
}

export function trier(c: Combattant[]): Combattant[] {
  return [...c].sort((a, b) => b.init - a.init || a.nom.localeCompare(b.nom));
}

// Prépare un combat pour une scène : les personnages présents et les créatures prévues par le pack.
export function preparerCombat(av: Aventure, p: Partie, sceneId: string, d20 = () => 1 + Math.floor(Math.random() * 20)): Combat {
  const scene = av.scenes.find((s) => s.id === sceneId);
  const carte = av.cartes.find((c) => c.id === scene?.carte);
  const pas = carte?.taillecase ?? 20;
  const [cx, cy] = centre(scene?.zone);
  const presents = seanceCourante(p).presents;
  const persos = p.personnages.filter((x) => presents.length === 0 || presents.includes(x.id));
  const liste: Combattant[] = persos.map((pj, i) => ({
    id: `c-${pj.id}`, nom: pj.nom, court: initiales(pj.nom), camp: 'pj', ref: pj.id,
    init: 0, pv: Math.min(pj.pv ?? pj.pvMax, pj.pvMax), pvMax: pj.pvMax, ca: pj.ca, etats: [], cache: false,
    x: cx + (i - (persos.length - 1) / 2) * pas, y: cy + pas * 2,
  }));
  let n = 0;
  const total = scene?.creatures.reduce((t, cr) => t + cr.nombre, 0) ?? 0;
  scene?.creatures.forEach((cr) => {
    const m = av.monstres.find((x) => x.id === cr.monstre);
    if (!m) return;
    const init = d20() + Math.floor((m.carac[1] - 10) / 2);
    for (let k = 0; k < cr.nombre; k++) {
      n++;
      const nom = cr.nombre > 1 ? `${m.nom} ${k + 1}` : m.nom;
      liste.push({
        id: `c-${m.id}-${n}`, nom, court: cr.nombre > 1 ? `${m.nom[0]}${k + 1}` : initiales(m.nom), camp: 'monstre', ref: m.id,
        init, pv: m.pv, pvMax: m.pv, ca: m.ca, etats: [], cache: false,
        x: cx + (n - (total + 1) / 2) * pas, y: cy - pas * (1 + (n % 2)),
      });
    }
  });
  scene?.pnj.forEach((id, k) => {
    const pnj = av.pnj.find((x) => x.id === id);
    if (!pnj || pnj.pv === undefined) return;
    const prof = av.monstres.find((m) => m.id === pnj.profil);
    const allie = ['allie', 'captif', 'rencontre'].includes(p.pnj[pnj.id]?.statut ?? '') || !prof;
    liste.push({
      id: `c-${pnj.id}`, nom: pnj.nom, court: initiales(pnj.nom), camp: allie && !prof ? 'pnj' : 'monstre', ref: pnj.id,
      init: prof ? d20() + Math.floor((prof.carac[1] - 10) / 2) : 0, pv: pnj.pv, pvMax: Math.max(pnj.pv, prof?.pv ?? pnj.pv), ca: prof?.ca ?? 10,
      etats: [], cache: false, x: cx + pas * (3 + k * 2), y: cy - pas * 3,
    });
  });
  return { scene: sceneId, preparation: true, round: 1, actif: 0, combattants: trier(liste) };
}

export function majCombattant(c: Combat, id: string, maj: Partial<Combattant>): Combat {
  return { ...c, combattants: c.combattants.map((x) => (x.id === id ? { ...x, ...maj } : x)) };
}

export function modifierPv(c: Combat, id: string, delta: number): Combat {
  const x = c.combattants.find((k) => k.id === id);
  if (!x) return c;
  return majCombattant(c, id, { pv: Math.max(0, Math.min(x.pvMax, x.pv + delta)) });
}

export function basculerEtat(c: Combat, id: string, etat: string): Combat {
  const x = c.combattants.find((k) => k.id === id);
  if (!x) return c;
  const etats = x.etats.includes(etat) ? x.etats.filter((e) => e !== etat) : [...x.etats, etat];
  return majCombattant(c, id, { etats });
}

export function fixerInitiative(c: Combat, id: string, init: number): Combat {
  return remplacerListe(c, trier(c.combattants.map((x) => (x.id === id ? { ...x, init } : x))));
}

// Passe au prochain combattant encore debout ; un nouveau round commence après le dernier.
export function tourSuivant(c: Combat): Combat {
  const n = c.combattants.length;
  if (n === 0) return c;
  let actif = c.actif;
  let round = c.round;
  for (let i = 0; i < n; i++) {
    actif++;
    if (actif >= n) { actif = 0; round++; }
    const x = c.combattants[actif];
    if (x.pv > 0 || x.camp === 'pj') break;
  }
  return viser({ ...c, actif, round });
}

/** Les monstres d'un côté, les personnages et leurs alliés de l'autre. */
export function adversaires(a: Combattant, b: Combattant): boolean {
  return (a.camp === 'monstre') !== (b.camp === 'monstre');
}

/** Au début d'un tour : garde la cible précédente si elle est debout, sinon vise un adversaire qui l'attaque, ou le dernier debout. */
function viser(c: Combat): Combat {
  const moi = c.combattants[c.actif];
  if (!moi) return c;
  const debout = c.combattants.filter((x) => x.pv > 0 && adversaires(moi, x));
  if (debout.some((x) => x.id === moi.cible)) return c;
  const cible = debout.find((x) => x.cible === moi.id) ?? (debout.length === 1 ? debout[0] : undefined);
  return majCombattant(c, moi.id, { cible: cible?.id });
}

/** Fin de la préparation : tri par initiative et premier tour. */
export function commencerCombat(c: Combat): Combat {
  const { preparation: _p, ...reste } = c;
  const combattants = trier(c.combattants);
  // Le premier à jouer est le premier encore debout (un personnage à 0 PV garde son tour).
  const actif = Math.max(0, combattants.findIndex((x) => x.pv > 0 || x.camp === 'pj'));
  return viser({ ...reste, combattants, round: 1, actif });
}

/** Change la liste sans changer celui dont c'est le tour. */
function remplacerListe(c: Combat, combattants: Combattant[]): Combat {
  const i = combattants.findIndex((x) => x.id === c.combattants[c.actif]?.id);
  return { ...c, combattants, actif: i >= 0 ? i : combattants.length ? c.actif % combattants.length : 0 };
}

export function retirerCombattant(c: Combat, id: string): Combat {
  const reste = c.combattants.filter((x) => x.id !== id).map((x) => (x.cible === id ? { ...x, cible: undefined } : x));
  const actifRetire = c.combattants[c.actif]?.id === id;
  const r = remplacerListe(c, reste);
  return actifRetire ? viser(r) : r;
}

/** Renfort : même initiative que les créatures du même type déjà présentes, sinon un nouveau jet. */
export function ajouterCreature(c: Combat, m: Monstre, id: string, d20 = () => 1 + Math.floor(Math.random() * 20)): Combat {
  const memes = c.combattants.filter((x) => x.ref === m.id);
  const numero = Math.max(memes.length, ...memes.map((x) => parseInt(/(\d+)$/.exec(x.nom)?.[1] ?? '0', 10))) + 1;
  const repere = c.combattants[0];
  const x: Combattant = {
    id, nom: `${m.nom} ${numero}`, court: `${m.nom[0]}${numero}`, camp: 'monstre', ref: m.id,
    init: memes[0]?.init ?? d20() + Math.floor((m.carac[1] - 10) / 2), pv: m.pv, pvMax: m.pv, ca: m.ca, etats: [], cache: false,
    x: (repere?.x ?? 100) + 20, y: (repere?.y ?? 100) - 40,
  };
  return remplacerListe(c, trier([...c.combattants, x]));
}

export interface AttaqueCombat { nom: string; toucher: string; degats: string; detail: string; portee: string }

/** Profil de créature d'un combattant : le sien, ou celui de son PNJ. */
export function profilDe(av: Aventure, c: Combattant): Monstre | undefined {
  const ref = av.pnj.find((x) => x.id === c.ref)?.profil ?? c.ref;
  return c.camp === 'pj' ? undefined : av.monstres.find((m) => m.id === ref);
}

export function attaquesDe(av: Aventure, p: Partie, c: Combattant): AttaqueCombat[] {
  if (c.camp === 'pj') {
    const arme = p.personnages.find((x) => x.id === c.ref)?.arme;
    return arme?.nom ? [{ nom: arme.nom, toucher: arme.toucher, degats: arme.degats, detail: '', portee: '' }] : [];
  }
  return (profilDe(av, c)?.actions ?? []).flatMap((a) => (a.attaque ? [{ nom: a.nom, toucher: a.attaque.toucher, degats: a.attaque.degats, detail: a.attaque.detail, portee: a.attaque.portee }] : []));
}

export function armeDe(av: Aventure, p: Partie, c: Combattant): AttaqueCombat | undefined {
  const l = attaquesDe(av, p, c);
  return l.find((a) => a.nom === c.arme) ?? l[0];
}

/** Résultat à faire au d20 pour toucher : un 1 rate toujours, un 20 touche toujours. */
export function seuilPourToucher(toucher: string, ca: number): number | undefined {
  const bonus = parseInt(toucher.replace(/[−–]/g, '-').replace(/\s/g, ''), 10);
  return Number.isNaN(bonus) ? undefined : Math.min(20, Math.max(2, ca - bonus));
}

/** Attaquant caché : avantage. Cible cachée : désavantage. Les deux s'annulent. */
export function effetCache(attaquant: Combattant, cible: Combattant): string | undefined {
  if (attaquant.cache === cible.cache) return undefined;
  return attaquant.cache ? `Avantage : ${attaquant.nom} est caché` : `Désavantage : ${cible.nom} est caché`;
}

export function vaincus(c: Combat) {
  return c.combattants.filter((x) => x.camp === 'monstre' && x.pv === 0);
}

export function pxDuCombat(av: Aventure, c: Combat): number {
  return vaincus(c).reduce((s, x) => s + (av.monstres.find((m) => m.id === x.ref)?.px ?? 0), 0);
}

/** Ce que l'app propose en fin de combat : les monstres (vaincus cochés), le nombre de personnages présents,
 * les PX déjà donnés pour cette scène (combat relancé) et si le chapitre donne les PX par jalons. */
export function propositionPx(av: Aventure, p: Partie) {
  const c = p.combat;
  const scene = av.scenes.find((s) => s.id === c?.scene);
  const monstres = (c?.combattants ?? []).filter((x) => x.camp === 'monstre')
    .map((x) => ({ id: x.id, nom: x.nom, px: av.monstres.find((m) => m.id === x.ref)?.px ?? 0, vaincu: x.pv === 0 }));
  return {
    monstres,
    nbPj: Math.max(1, (c?.combattants ?? []).filter((x) => x.camp === 'pj').length),
    deja: c ? p.pxDonnes?.[`combat:${c.scene}`] ?? 0 : 0,
    jalons: av.chapitres.find((ch) => ch.id === scene?.chapitre)?.px === 'jalons',
  };
}

// Termine le combat : une ligne au journal et les PX par personnage choisis par le MJ (par défaut : vaincus partagés).
export function terminerCombat(av: Aventure, p: Partie, maintenant = Date.now(), choix?: { comptes: number; parPj: number }): Partie {
  const c = p.combat;
  if (!c) return p;
  const scene = av.scenes.find((s) => s.id === c.scene);
  const prop = propositionPx(av, p);
  const total = pxDuCombat(av, c);
  const comptes = choix?.comptes ?? vaincus(c).length;
  const parPj = choix ? Math.max(0, Math.round(choix.parPj)) : prop.jalons ? 0 : Math.floor(total / prop.nbPj);
  // La scène du combat passe à « vidée » (le MJ peut la remettre « en cours » si le combat a été terminé par erreur).
  // Les personnages gardent leurs PV pour le combat suivant (rien à noter s'ils sont au maximum).
  const personnages = p.personnages.map((pj) => {
    const x = c.combattants.find((k) => k.camp === 'pj' && k.ref === pj.id);
    return x ? { ...pj, pv: x.pv < pj.pvMax ? x.pv : undefined } : pj;
  });
  let r: Partie = { ...p, personnages, combat: null, scenes: { ...p.scenes, [c.scene]: { revelee: p.scenes[c.scene]?.revelee ?? false, statut: 'videe' } } };
  r = journaliser(r, 'combat', `Combat terminé (${scene?.titre ?? c.scene}) en ${c.round} rounds : ${comptes} ennemi${comptes > 1 ? 's' : ''} vaincu${comptes > 1 ? 's' : ''}, ${parPj} PX par personnage.`, maintenant);
  if (parPj > 0) r = noterPxDonnes(ajouterPx(r, parPj, `combat ${scene?.titre ?? ''}`.trim(), maintenant), `combat:${c.scene}`, parPj);
  return r;
}
