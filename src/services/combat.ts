// Règles du suivi de combat : initiative, tours, PV, états, positions et cibles.
import type { Aventure, Point } from '../modele/pack';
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
    init: 0, pv: pj.pvMax, pvMax: pj.pvMax, ca: pj.ca, etats: [], cache: false,
    x: cx + (i - (persos.length - 1) / 2) * pas, y: cy + pas * 2,
  }));
  let n = 0;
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
        x: cx + (k - (cr.nombre - 1) / 2) * pas, y: cy - pas * (1 + (n % 2)),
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
  return { scene: sceneId, round: 1, actif: 0, combattants: trier(liste) };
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
  const actifId = c.combattants[c.actif]?.id;
  const combattants = trier(c.combattants.map((x) => (x.id === id ? { ...x, init } : x)));
  return { ...c, combattants, actif: Math.max(0, combattants.findIndex((x) => x.id === actifId)) };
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
  return { ...c, actif, round };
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
  let r: Partie = { ...p, combat: null, scenes: { ...p.scenes, [c.scene]: { revelee: p.scenes[c.scene]?.revelee ?? false, statut: 'videe' } } };
  r = journaliser(r, 'combat', `Combat terminé (${scene?.titre ?? c.scene}) en ${c.round} rounds : ${comptes} ennemi${comptes > 1 ? 's' : ''} vaincu${comptes > 1 ? 's' : ''}, ${parPj} PX par personnage.`, maintenant);
  if (parPj > 0) r = noterPxDonnes(ajouterPx(r, parPj, `combat ${scene?.titre ?? ''}`.trim(), maintenant), `combat:${c.scene}`, parPj);
  return r;
}
