// Règles du suivi de combat : initiative, tours, PV, états, positions et cibles.
import type { JetDiscretion } from './des';
import type { Aventure, Monstre, Pnj, Point, Scene } from '../modele/pack';
import type { BilanCombat, Camp, Combat, Combattant, EtatEnnemi, Issue, JetsMort, Partie, Personnage, PoseDecor } from '../modele/partie';
import { habitantsDe, nomPourJoueurs, nomSousPion } from './habitants';
import { groupePresent, ajouterPx, basculerPresence, changerStatutPnj, journaliser, carteDejaAffichee, ecranPour, memeCarte, montreSaCarte, noterPxDonnes, passerEnCours, pnjConnu, revelerScene, seanceCourante, zonesVoisines } from './partie';
import { monstresGagnes, noterGain } from './gains';
import { etapeDe } from './etapes';

export const ETATS = ['À terre', 'Empoigné', 'Entravé', 'Aveuglé', 'Effrayé', 'Empoisonné', 'Inconscient', 'Neutralisé', 'Charmé', 'Paralysé', 'Étourdi', 'Pétrifié', 'Assourdi', 'Invisible'];

export function centre(zone: Point[] | undefined): Point {
  if (!zone || zone.length === 0) return [100, 100];
  const x = zone.reduce((a, p) => a + p[0], 0) / zone.length;
  const y = zone.reduce((a, p) => a + p[1], 0) / zone.length;
  return [x, y];
}

export function initiales(nom: string): string {
  const mots = nom.replace(/[[\]()]/g, '').split(/\s+/).filter(Boolean);
  if (mots.length === 0) return '?';
  return mots.length === 1 ? mots[0].slice(0, 2) : (mots[0][0] + mots[1][0]).toUpperCase();
}

export function trier(c: Combattant[]): Combattant[] {
  return [...c].sort((a, b) => b.init - a.init || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
}

export function dansZone([x, y]: Point, zone: Point[]): boolean {
  let dedans = false;
  for (let i = 0, j = zone.length - 1; i < zone.length; j = i++) {
    const [xi, yi] = zone[i], [xj, yj] = zone[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

/** Une position du pack est prise telle quelle, sauf si un personnage s'y trouve déjà ; une position calculée va sur la case libre la plus proche dans la zone. */
export function placeur(zone: Point[] | undefined, pas: number, occupees: Point[] = []) {
  const cases: Point[] = [];
  // Par distance : la même case, écrite dans le pack ou calculée ici, diffère d'un arrondi.
  const prises: Point[] = [...occupees];
  const occupee = (c: Point) => prises.some((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) < pas / 2);
  if (zone && zone.length > 2) {
    const xs = zone.map((q) => q[0]), ys = zone.map((q) => q[1]);
    for (let i = Math.floor(Math.min(...xs) / pas); i <= Math.max(...xs) / pas; i++) {
      for (let j = Math.floor(Math.min(...ys) / pas); j <= Math.max(...ys) / pas; j++) {
        const c: Point = [(i + 0.5) * pas, (j + 0.5) * pas];
        if (dansZone(c, zone)) cases.push(c);
      }
    }
  }
  return (voulue: Point, duPack: boolean): { x: number; y: number } => {
    let choix = voulue;
    if (!duPack || occupee(voulue)) {
      const d = (c: Point) => Math.hypot(c[0] - voulue[0], c[1] - voulue[1]);
      const libres = cases.filter((c) => !occupee(c));
      if (libres.length > 0) choix = libres.reduce((a, b) => (d(b) < d(a) ? b : a));
    }
    prises.push(choix);
    return { x: choix[0], y: choix[1] };
  };
}

/** Lettre du code d'une créature. Deux types ne partagent jamais la même : un gobelours (O) ne passe pas pour un gobelin (G). */
export function lettreDe(av: Aventure, m: Monstre | undefined): string {
  const prises = new Set<string>();
  for (const x of av.monstres) {
    const lettres = [...x.nom.normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '')];
    const lettre = lettres.find((l) => !prises.has(l)) ?? lettres[0] ?? 'X';
    if (x.id === m?.id) return lettre;
    prises.add(lettre);
  }
  return 'P';
}

/** Code d'un ennemi que les joueurs n'ont pas encore vu (Ga, Gb… puis Gaa), pour le MJ seul. Il reçoit un numéro quand ils le découvrent : voir coderVus. */
function codeProvisoire(pris: Set<string>, lettre: string): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  for (let i = 0; ; i++) {
    const code = lettre + (i < 26 ? '' : alphabet[Math.floor(i / 26) - 1]) + alphabet[i % 26];
    if (!pris.has(code)) { pris.add(code); return code; }
  }
}

/** Ennemis qui entrent dans un combat. Chaque zone compte à partir de 1 : si le code de l'un d'eux y est déjà pris (deux G1),
 * il reprend un code provisoire et recevra le numéro libre suivant quand les joueurs le verront. */
export function sansDoublon(av: Aventure, venus: Combattant[], presents: Combattant[]): Combattant[] {
  const pris = new Set([...presents, ...venus].map((x) => x.court));
  const numeros = new Set(presents.map((x) => x.court));
  return venus.map((x) => {
    if (!/^[A-Z]\d+$/.test(x.court)) return x;
    if (!numeros.has(x.court)) { numeros.add(x.court); return x; }
    const code = codeProvisoire(pris, lettreDe(av, profilDe(av, x)));
    return { ...x, nom: code, court: code };
  });
}

/** Un allié porte les initiales de son prénom, comme un personnage ; un ennemi, celles de son nom entier. */
const codeNomme = (camp: Camp | undefined, nom: string) => initiales(camp === 'pnj' ? nomSousPion({ nom }) : nom.replace(/ (de|du|des) /g, ' '));

/** Le code ne dévoile rien aux joueurs ; un PNJ déjà rencontré garde son nom. */
function identite(p: Partie, pris: Set<string>, lettre: string, connu: string | undefined, nomPropre?: string, pnj?: string, camp?: Camp): Pick<Combattant, 'nom' | 'court' | 'nomPropre' | 'pnj'> {
  // Réservé même s'il ne sert pas : le code des autres ne change pas quand celui-ci est vu ou reconnu.
  const provisoire = codeProvisoire(pris, lettre);
  if (nomPropre && pnjConnu(p, pnj)) return { nom: nomPropre, court: codeNomme(camp, nomPropre), nomPropre, pnj };
  const code = connu ?? provisoire;
  return { nom: code, court: code, nomPropre, pnj };
}

/** « G1 (Grikk) » : pour les écrans du MJ où le code seul ne suffit pas. */
export function libelle(c: Combattant): string {
  return c.nomPropre && c.nomPropre !== c.nom ? `${c.nom} (${c.nomPropre})` : c.nom;
}

/** Les joueurs découvrent qui est ce PNJ : son nom remplace son code. « Inconnu » devient « Rencontré », un autre statut reste. */
export function reconnaitre(p: Partie, id: string): Partie {
  const x = p.combat?.combattants.find((c) => c.id === id);
  if (!p.combat || !x?.pnj || !x.nomPropre) return p;
  const statut = p.pnj[x.pnj]?.statut ?? 'inconnu';
  const r = changerStatutPnj(p, x.pnj, statut === 'inconnu' ? 'rencontre' : statut);
  r.pnj[x.pnj].connu = true;
  return { ...r, combat: majCombattant(p.combat, id, { nom: x.nomPropre, court: codeNomme(x.camp, x.nomPropre) }) };
}

/** Les joueurs apprennent le vrai nom d'un PNJ, ou le MJ le recache. Son pion change de nom, s'il est dans un combat. */
export function demasquer(p: Partie, pnj: Pick<Pnj, 'id' | 'nom' | 'nomJoueurs'>, oui: boolean): Partie {
  const avant = nomPourJoueurs(p, pnj), e = p.pnj[pnj.id] ?? { statut: 'inconnu', infos: {}, notes: '' };
  const r: Partie = { ...p, pnj: { ...p.pnj, [pnj.id]: { ...e, demasque: oui || undefined } } };
  const nom = nomPourJoueurs(r, pnj);
  const renommer = (c: Combat): Combat => ({ ...c, combattants: c.combattants.map((x) => (x.pnj !== pnj.id ? x : { ...x, nomPropre: nom, ...(x.nom === avant && { nom, court: codeNomme(x.camp, nom) }) })) });
  return { ...r, combat: r.combat && renommer(r.combat),
    ...(r.bilans && { bilans: Object.fromEntries(Object.entries(r.bilans).map(([id, b]) => [id, b.plateau ? { ...b, plateau: renommer(b.plateau) } : b])) }) };
}

/** Où sont déjà les pions du groupe, si on les a placés sur la carte de cette scène. */
export function placesDuGroupe(av: Aventure, p: Partie, sceneId: string): Record<string, { x: number; y: number }> | undefined {
  const ici = p.positions?.[av.scenes.find((s) => s.id === sceneId)?.carte ?? ''];
  return ici && Object.keys(ici).length > 0 ? ici : undefined;
}

export interface EnnemiCarte { pion: Combattant; /** Scène où le pack le place. */ origine: string; /** Scène où il se trouve maintenant. */ ici: string }

/** Tous les ennemis de la carte d'une scène, zones voisines comprises, dans leur état d'aujourd'hui : morts et retirés aussi. */
export function ennemisDeCarte(av: Aventure, p: Partie, sceneId: string): EnnemiCarte[] {
  const zones = zonesVoisines(av, sceneId);
  const pris = new Set<string>();
  return (zones.length > 0 ? zones : av.scenes.filter((s) => s.id === sceneId)).flatMap((scene) => {
    const pas = av.cartes.find((c) => c.id === scene.carte)?.taillecase ?? 20;
    const [cx, cy] = centre(scene.zone);
    const placer = placeur(scene.zone, pas);
    const liste: EnnemiCarte[] = [];
    // Un compagnon du groupe n'a pas à se cacher des joueurs, sauf choix du MJ.
    const visible = (id: string | undefined) => !!id && p.pnj[id]?.situation === 'avec-le-groupe' && p.pnj[id].visible !== false;
    const ajouter = (rang: string, nouveau: Omit<Combattant, 'id' | 'init' | 'etats' | 'cache' | 'nom' | 'court' | 'x' | 'y'> & { etats?: string[] }, lettre: string, voulue: Point, duPack: boolean) => {
      const id = `${scene.id}/${rang}`;
      const { code, combat: _c, retire: _r, ...etat }: EtatEnnemi = p.ennemis?.[id] ?? {};
      const place = placer(voulue, duPack);
      const pion: Combattant = { id, init: 0, etats: [], cache: !visible(nouveau.pnj), ...nouveau, ...identite(p, pris, lettre, code, nouveau.nomPropre, nouveau.pnj, nouveau.camp), ...place, ...etat };
      // Un pion jamais déplacé est dans sa zone d'origine, même si le pack le pose sur le bord.
      const ici = etat.x === undefined ? undefined : zones.find((s) => dansZone([pion.x, pion.y], s.zone as Point[]));
      liste.push({ pion, origine: scene.id, ici: ici?.id ?? scene.id });
    };
    let n = 0;
    const total = scene.creatures.reduce((t, cr) => t + cr.nombre, 0);
    for (const cr of scene.creatures) {
      const m = av.monstres.find((x) => x.id === cr.monstre);
      if (!m) continue;
      for (let k = 0; k < cr.nombre; k++) {
        n++;
        const incarne = k === 0 ? av.pnj.find((x) => x.id === cr.pnj) : undefined;
        ajouter(`c-${m.id}-${n}`, { nomPropre: incarne ? nomPourJoueurs(p, incarne) : cr.noms?.[k], pnj: incarne?.id, ...(cr.etats && { etats: cr.etats }), camp: 'monstre', ref: m.id, pv: m.pv, pvMax: m.pv, ca: caAvec(m, cr.armes?.[k]), arme: cr.armes?.[k] },
          lettreDe(av, m), cr.positions?.[k] ?? [cx + (n - (total + 1) / 2) * pas, cy - pas * (1 + (n % 2))], !!cr.positions?.[k]);
      }
    }
    // Au village, les habitants ne sont pas des pions : leur lieu suffit.
    if (av.cartes.find((c) => c.id === scene.carte)?.village) return liste;
    scene.pnj.forEach((id, k) => {
      const pnj = av.pnj.find((x) => x.id === id);
      if (!pnj || pnj.pv === undefined) return;
      const prof = av.monstres.find((m) => m.id === pnj.profil);
      ajouter(`c-${pnj.id}`, { nomPropre: nomPourJoueurs(p, pnj), pnj: pnj.id, camp: prof ? 'monstre' : 'pnj', ref: pnj.id, pv: pnj.pv, pvMax: Math.max(pnj.pv, prof?.pv ?? pnj.pv), ca: prof ? caAvec(prof) : 10 },
        lettreDe(av, prof), scene.positionsPnj?.[id] ?? [cx + pas * (3 + k * 2), cy - pas * 3], !!scene.positionsPnj?.[id]);
    });
    return liste;
  });
}

/** Combat terminé avant que l'app garde ses pions : on ne sait plus qui y est mort. */
const pionsPerdus = (p: Partie, sceneId: string) => !!bilanDe(p, sceneId) && !p.bilans?.[sceneId]?.plateau && p.combat?.scene !== sceneId;

/** Un ennemi debout et hostile. Ceux dont les PX sont donnés ne le sont plus, sauf s'ils sont revenus à la charge. */
export const menace = (x: Combattant) => x.camp !== 'pj' && x.pv > 0 && !x.calme && (!x.compte || !!x.repris);

/** Ennemis encore à craindre sur cette carte, hors du combat en cours : ni morts, ni vaincus, ni calmés, ni retirés. */
export const enAttente = (av: Aventure, p: Partie, sceneId: string): EnnemiCarte[] => surLaCarte(av, p, sceneId).filter((e) => menace(e.pion));

/** Combat terminé, mais des ennemis hostiles sont encore dans sa zone : le groupe a fui, ou un calmé ne l'est plus. */
export const aReprendre = (av: Aventure, p: Partie, sceneId: string): boolean =>
  !!bilanDe(p, sceneId) && enAttente(av, viderPlateau(av, p), sceneId).some((e) => e.ici === sceneId && e.pion.camp === 'monstre');

/** Pions à montrer hors du combat en cours : les ennemis à craindre, et ceux qui sont calmés. */
export function surLaCarte(av: Aventure, p: Partie, sceneId: string): EnnemiCarte[] {
  const pris = new Set(p.combat?.combattants.map((c) => c.id));
  return ennemisDeCarte(av, p, sceneId).filter(({ pion, origine }) =>
    (menace(pion) || (pion.calme && pion.pv > 0)) && !pris.has(pion.id) && !p.ennemis?.[pion.id]?.retire && !pionsPerdus(p, origine));
}

/** Même initiative pour toutes les créatures d'un type : celle déjà tirée dans ce combat, sinon un nouveau jet. */
export function tirerInitiatives(av: Aventure, nouveaux: Combattant[], presents: Combattant[], d20 = () => 1 + Math.floor(Math.random() * 20)): Combattant[] {
  const inits = new Map(presents.filter((c) => c.camp !== 'pj').map((c) => [c.ref, c.init]));
  return nouveaux.map((c) => {
    const m = profilDe(av, c);
    if (!inits.has(c.ref)) inits.set(c.ref, m ? d20() + Math.floor((m.carac[1] - 10) / 2) : 0);
    return { ...c, init: inits.get(c.ref) ?? 0 };
  });
}

// Prépare un combat pour une scène : les personnages présents et les ennemis qui se trouvent dans la zone, prévus par le pack ou venus d'ailleurs.
// Tout est prêt sans saisie côté créatures : initiative tirée, arme choisie, placées sur la carte et cachées aux joueurs.
export function preparerCombat(av: Aventure, p: Partie, sceneId: string, d20 = () => 1 + Math.floor(Math.random() * 20)): Combat {
  const scene = av.scenes.find((s) => s.id === sceneId);
  const carte = av.cartes.find((c) => c.id === scene?.carte);
  const pas = carte?.taillecase ?? 20;
  const [cx, cy] = centre(scene?.zone);
  const persos = groupePresent(p);
  const groupe = scene?.positionsGroupe ?? [];
  const departPj = (i: number): Point => {
    if (groupe[i]) return groupe[i];
    const dernier = groupe[groupe.length - 1];
    return dernier ? [dernier[0] + (i - groupe.length + 1) * pas, dernier[1]] : [cx + (i - (persos.length - 1) / 2) * pas, cy + pas * 2];
  };
  // Pions déjà sur la carte : ils y restent. Un personnage arrivé depuis se place à côté des autres.
  const places = Object.fromEntries(Object.entries(placesDuGroupe(av, p, sceneId) ?? {}).filter(([id]) => persos.some((x) => id === `c-${x.id}`)));
  const surCarte = Object.values(places);
  if (surCarte.length > 0) for (const pj of persos.filter((x) => !places[`c-${x.id}`])) {
    // La case libre la plus proche, dans la même zone (ou sur la carte si elle n'en a pas).
    const { x, y } = surCarte[surCarte.length - 1];
    const [l, h] = [carte?.largeur ?? 0, carte?.hauteur ?? 0];
    const zone = zonesVoisines(av, sceneId).find((s) => dansZone([x, y], s.zone as Point[]))?.zone ?? [[0, 0], [l, 0], [l, h], [0, h]];
    surCarte.push(places[`c-${pj.id}`] = placeur(zone, pas, surCarte.map((k): Point => [k.x, k.y]))([x, y], false));
  }
  const placer = placeur(scene?.zone, pas, surCarte.map((k): Point => [k.x, k.y]));
  const liste: Combattant[] = persos.map((pj, i) => ({
    id: `c-${pj.id}`, nom: pj.nom, court: initiales(pj.nom), camp: 'pj', ref: pj.id,
    init: 0, pv: pj.pvMax, pvMax: pj.pvMax, ca: pj.ca, etats: [], cache: false,
    ...(places[`c-${pj.id}`] ?? placer(departPj(i), !!groupe[i])),
  }));
  // Un ennemi reste où il est, sauf si un personnage occupe sa case.
  // Ceux de la zone d'abord : en cas de code en double, c'est l'ennemi venu d'ailleurs qui en change.
  const ici = enAttente(av, { ...p, combat: null }, sceneId).filter((e) => e.ici === sceneId);
  const presents = [...ici.filter((e) => e.origine === sceneId), ...ici.filter((e) => e.origine !== sceneId)].map(({ pion }) => ({ ...pion, ...placer([pion.x, pion.y], true) }));
  liste.push(...tirerInitiatives(av, sansDoublon(av, presents, []), [], d20));
  const decors = p.decors?.[sceneId];
  return { scene: sceneId, preparation: true, round: 1, actif: 0, combattants: trier(liste), ...(decors ? { decors } : {}) };
}

export function majCombattant(c: Combat, id: string, maj: Partial<Combattant>): Combat {
  return { ...c, combattants: c.combattants.map((x) => (x.id === id ? { ...x, ...maj } : x)) };
}

export function modifierPv(c: Combat, id: string, delta: number): Combat {
  const x = c.combattants.find((k) => k.id === id);
  if (!x || (x.compte && x.pv === 0 && !x.assomme && !x.repris)) return c;
  const pv = Math.max(0, Math.min(x.pvMax, x.pv + delta));
  // Un personnage déjà à 0 PV qui prend des dégâts rate un jet contre la mort. Dès qu'il a des PV, ses jets sont oubliés.
  const jets = jetsDe(x);
  const jetsMort = pv > 0 || x.pv > 0 ? undefined
    : delta < 0 && x.camp === 'pj' ? { reussites: jets.reussites >= 3 ? 0 : jets.reussites, echecs: Math.min(3, jets.echecs + 1) } : x.jetsMort;
  // Frappé, un ennemi calmé ne l'est plus.
  const reveil = x.calme && delta < 0 ? hostile(x) : {};
  // Un allié qui tombe est inconscient, à stabiliser : seul le MJ le déclare mort.
  const sort = x.camp === 'pnj' ? (pv > 0 ? { assomme: undefined } : x.pv > 0 ? { assomme: true } : {}) : pv > 0 || delta < 0 ? { assomme: undefined } : {};
  return majCombattant(c, id, { pv, jetsMort, ...reveil, ...sort });
}

const hostile = (x: { compte?: boolean }) => ({ calme: undefined, repris: x.compte || undefined });

/** Un ennemi calmé redevient hostile, dans le combat ou sur la carte. Ses PX, s'ils sont donnés, ne le seront pas une deuxième fois. */
export function rendreHostile(p: Partie, id: string): Partie {
  const x = p.combat?.combattants.find((k) => k.id === id);
  if (p.combat && x) return x.calme ? { ...p, combat: majCombattant(p.combat, id, hostile(x)) } : p;
  const e = p.ennemis?.[id];
  return e?.calme ? { ...p, ennemis: { ...p.ennemis, [id]: { ...e, ...hostile(e) } } } : p;
}

/** À 0 PV, un ennemi est tué d'office, ou assommé au choix de celui qui l'a frappé au corps à corps. Un allié est inconscient d'office, ou mort. */
export function assommer(c: Combat, id: string, oui: boolean): Combat {
  const x = c.combattants.find((k) => k.id === id);
  return x && x.camp !== 'pj' && x.pv === 0 ? majCombattant(c, id, { assomme: oui || undefined }) : c;
}

export const jetsDe = (x: Combattant): JetsMort => x.jetsMort ?? { reussites: 0, echecs: 0 };

/** Coche un jet contre la mort. Cliquer le dernier coché le retire. */
export function cocherJet(c: Combat, id: string, sorte: keyof JetsMort, rang: number): Combat {
  const x = c.combattants.find((k) => k.id === id);
  if (!x || x.camp !== 'pj' || x.pv > 0) return c;
  const jets = jetsDe(x);
  return majCombattant(c, id, { jetsMort: { ...jets, [sorte]: jets[sorte] === rang ? rang - 1 : rang } });
}

/** Où en est un personnage à 0 PV. */
export function sortDe(x: Combattant): 'Mourant' | 'Stabilisé' | 'Mort' | undefined {
  if (x.camp !== 'pj' || x.pv > 0) return undefined;
  const { reussites, echecs } = jetsDe(x);
  return echecs >= 3 ? 'Mort' : reussites >= 3 ? 'Stabilisé' : 'Mourant';
}

/** États à écrire sous un pion. Un mort n'en a pas besoin : son pion est barré. « Invisible » (sort, potion) ne s'écrit pas sous un pion caché, pour ne pas confondre les deux. */
export function etatsDuPion(x: Combattant): string[] {
  if (x.camp !== 'pj' && x.pv === 0) return x.assomme ? [x.camp === 'pnj' ? 'Inconscient' : 'Assommé'] : [];
  if (x.calme) return ['Calmé'];
  const sort = sortDe(x);
  return sort === 'Mort' ? [] : [...(sort ? [sort] : []), ...(x.surpris ? ['Surpris'] : []), ...x.etats.filter((e) => e !== 'Invisible' || !x.cache)];
}

/** Un personnage à 0 PV garde son tour, pour son jet contre la mort, tant qu'il n'est pas mort. Un ennemi calmé ne joue pas. */
const peutJouer = (x: Combattant) => (x.pv > 0 && !x.calme) || (x.camp === 'pj' && sortDe(x) !== 'Mort');

export function basculerEtat(c: Combat, id: string, etat: string): Combat {
  const x = c.combattants.find((k) => k.id === id);
  if (!x) return c;
  const etats = x.etats.includes(etat) ? x.etats.filter((e) => e !== etat) : [...x.etats, etat];
  return majCombattant(c, id, { etats });
}

export function fixerInitiative(c: Combat, id: string, init: number): Combat {
  return remplacerListe(c, trier(c.combattants.map((x) => (x.id === id ? { ...x, init } : x))));
}

// Passe au prochain combattant encore debout ; un nouveau round commence après le dernier. Au premier round, les surpris passent leur tour.
export function tourSuivant(c: Combat): Combat {
  const n = c.combattants.length;
  if (n === 0) return c;
  let actif = c.actif;
  let round = c.round;
  for (let i = 0; i < n; i++) {
    actif++;
    if (actif >= n) { actif = 0; round++; }
    const x = c.combattants[actif];
    if (peutJouer(x) && !(round === 1 && x.surpris)) break;
  }
  // La surprise ne dure qu'un round.
  const combattants = round > 1 && c.combattants.some((x) => x.surpris) ? c.combattants.map((x) => (x.surpris ? { ...x, surpris: undefined } : x)) : c.combattants;
  return oublierCible({ ...c, combattants, actif, round });
}

/** Donne le tour à un combattant : l'ordre d'initiative et le round ne changent pas, la suite reprend à partir de lui. */
export function donnerTour(c: Combat, id: string): Combat {
  const actif = c.combattants.findIndex((x) => x.id === id);
  return actif < 0 || actif === c.actif ? c : oublierCible({ ...c, actif });
}

/** Objets déplaçables d'une scène, là où ils se trouvent maintenant. */
export function decorsDe(av: Aventure, p: Partie, sceneId: string | undefined) {
  const poses = p.combat && p.combat.scene === sceneId ? p.combat.decors : p.decors?.[sceneId ?? ''];
  return (av.scenes.find((s) => s.id === sceneId)?.decors ?? []).map((d) => ({
    id: d.id, nom: d.nom, image: d.image, largeur: d.largeur, hauteur: d.hauteur,
    ...(poses?.[d.id] ?? { x: d.position[0], y: d.position[1], angle: d.angle }),
  }));
}

/** Déplace un objet de la carte : dans le combat de cette scène s'il y en a un, sinon pour l'exploration. */
export function deplacerDecor(p: Partie, sceneId: string, id: string, pose: PoseDecor): Partie {
  if (p.combat?.scene === sceneId) return { ...p, combat: poserDecor(p.combat, id, pose) };
  return { ...p, decors: { ...p.decors, [sceneId]: { ...p.decors?.[sceneId], [id]: pose } } };
}

export function poserDecor(c: Combat, id: string, pose: PoseDecor): Combat {
  return { ...c, decors: { ...c.decors, [id]: pose } };
}

/** Les monstres d'un côté, les personnages et leurs alliés de l'autre. */
export function adversaires(a: Combattant, b: Combattant): boolean {
  return (a.camp === 'monstre') !== (b.camp === 'monstre');
}

/** Au début d'un tour, une cible à terre est oubliée. La suivante est toujours choisie par le MJ. */
function oublierCible(c: Combat): Combat {
  const moi = c.combattants[c.actif];
  const cible = c.combattants.find((x) => x.id === moi?.cible);
  return moi?.cible && !(cible && cible.pv > 0) ? majCombattant(c, moi.id, { cible: undefined }) : c;
}

/** PV saisis à la préparation : au-dessus du maximum habituel, ils deviennent le maximum de ce combat. */
export function fixerPvDepart(av: Aventure, p: Partie, c: Combat, id: string, pv: number): Combat {
  const x = c.combattants.find((k) => k.id === id);
  if (!x) return c;
  const habituel = x.camp === 'pj' ? p.personnages.find((k) => k.id === x.ref)?.pvMax
    : Math.max(profilDe(av, x)?.pv ?? 0, av.pnj.find((k) => k.id === x.ref)?.pv ?? 0);
  return majCombattant(c, id, { pv, pvMax: Math.max(habituel ?? 0, pv, 1), ...(pv > 0 ? { jetsMort: undefined, assomme: undefined } : x.camp === 'pnj' ? { assomme: true } : {}) });
}

/** Reporte dans la fiche du personnage les PV et la CA de ce combat : ils deviennent ses valeurs par défaut. */
export function reporterDansFiche(p: Partie, id: string, pvMax: number): Partie {
  const x = p.combat?.combattants.find((k) => k.id === id && k.camp === 'pj');
  if (!p.combat || !x || pvMax < 1) return p;
  return {
    ...p,
    personnages: p.personnages.map((pj) => (pj.id === x.ref ? { ...pj, pvMax, ca: x.ca } : pj)),
    combat: majCombattant(p.combat, id, { pvMax, pv: Math.min(x.pv, pvMax) }),
  };
}

/** Une carte sans zones devient montrable avec son combat. Une zone, elle, ne se dévoile que par le bouton du MJ. */
export function devoilerCarte(av: Aventure, p: Partie, sceneId: string): Partie {
  return zonesVoisines(av, sceneId).length > 0 ? p : revelerScene(p, sceneId, true);
}

/** Combat prêt à être préparé, où un compagnon entre là où il est, à côté du groupe, et non là où le pack l'avait placé. */
export function preparerAvecCompagnons(av: Aventure, p: Partie, sceneId: string): Combat {
  const combat = preparerCombat(av, p, sceneId);
  const amis = habitantsDe(av, p, sceneId).filter((h) => h.compagnon);
  return { ...combat, combattants: combat.combattants.map((c) => { const h = amis.find((x) => c.camp === 'pnj' && x.pnj.id === c.pnj); return h ? { ...c, x: h.x, y: h.y } : c; }) };
}

/** Ouvre la préparation du combat d'une scène. Le plateau n'est jamais montré d'office aux joueurs : le MJ l'affiche lui-même.
 * S'ils voyaient déjà une carte, elle laisse place à l'illustration, sauf si c'est celle du combat : elle reste, avec les seuls pions du groupe.
 * Exception : une étape sans aucune image à montrer affiche sa carte (rue du village). */
export function ouvrirPreparation(av: Aventure, p: Partie, sceneId: string): Partie {
  if (bilanDe(p, sceneId)) return p; // terminé : il ne se rejoue pas, voir ouvrirRenforts
  const r = passerEnCours(av, devoilerCarte(av, viderPlateau(av, p), sceneId), sceneId);
  const ecran: Partie['ecran'] = montreSaCarte(av, r, sceneId) || carteDejaAffichee(av, p, sceneId) ? { mode: 'carte', scene: sceneId, ...(carteDejaAffichee(av, p, sceneId) && p.ecran.centre && { centre: p.ecran.centre }) }
    : r.ecran.mode === 'carte' ? ecranPour(av, r, 'illustration', sceneId) : r.ecran;
  return { ...r, sceneCourante: sceneId, combat: preparerAvecCompagnons(av, r, sceneId), ecran };
}

/** Discrétion des ennemis debout : celle du moins discret, car c'est lui qui trahit l'embuscade. Sans compétence notée, le modificateur de Dextérité. */
export function discretionDe(av: Aventure, c: Combat): { bonus: number; nom: string } | undefined {
  const tous = c.combattants.filter((x) => x.camp === 'monstre' && menace(x)).flatMap((x) => {
    const m = profilDe(av, x);
    if (!m) return [];
    const notee = /Discrétion\s*([+\-−–]?)\s*(\d+)/.exec(m.details ?? '');
    return [{ nom: m.nom, bonus: notee ? (notee[1] === '' || notee[1] === '+' ? 1 : -1) * +notee[2] : Math.floor(((m.carac[1] ?? 10) - 10) / 2) }];
  });
  return tous.length > 0 ? tous.reduce((a, b) => (b.bonus < a.bonus ? b : a)) : undefined;
}

/** Surprend chaque personnage dont la Perception passive est inférieure au jet ; à égalité, il a vu venir. Les autres combattants ne changent pas. */
export function surprendre(p: Partie, c: Combat, surprise: JetDiscretion): Combat {
  return { ...c, surprise, combattants: c.combattants.map((x) => {
    const pj = x.camp === 'pj' ? p.personnages.find((k) => k.id === x.ref) : undefined;
    return pj ? { ...x, surpris: pj.perception < surprise.total || undefined } : x;
  }) };
}

/** Fin de la préparation : tri par initiative et premier tour. */
export function commencerCombat(c: Combat): Combat {
  const { preparation: _p, reprise, renforts: _r, surprise: _s, ...reste } = c;
  const combattants = trier(c.combattants);
  // Préparation rouverte en plein combat : le round et le tour reprennent où ils en étaient.
  if (reprise) return oublierCible({ ...reste, combattants, actif: Math.max(0, combattants.findIndex((x) => x.id === reprise)) });
  // Le premier à jouer est le premier encore debout et pas surpris.
  const pret = combattants.findIndex((x) => peutJouer(x) && !x.surpris);
  const actif = Math.max(0, pret >= 0 ? pret : combattants.findIndex(peutJouer));
  return oublierCible({ ...reste, combattants, round: 1, actif });
}

/** Rouvre la préparation sans perdre le round, le tour ni les cibles. */
export function rouvrirPreparation(c: Combat): Combat {
  return { ...c, preparation: true, reprise: c.combattants[c.actif]?.id };
}

/** Change la liste sans changer celui dont c'est le tour. */
export function remplacerListe(c: Combat, combattants: Combattant[]): Combat {
  const i = combattants.findIndex((x) => x.id === c.combattants[c.actif]?.id);
  return { ...c, combattants, actif: i >= 0 ? i : combattants.length ? c.actif % combattants.length : 0 };
}

export function retirerCombattant(c: Combat, id: string): Combat {
  const reste = c.combattants.filter((x) => x.id !== id).map((x) => (x.cible === id ? { ...x, cible: undefined } : x));
  const actifRetire = c.combattants[c.actif]?.id === id;
  const r = remplacerListe(c, reste);
  return actifRetire ? oublierCible(r) : r;
}

/** Un personnage rejoint le combat en cours : placé à côté du groupe, et noté présent à la séance. */
export function ajouterPersonnage(av: Aventure, p: Partie, pj: Personnage, init: number): Partie {
  const c = p.combat;
  if (!c || c.combattants.some((x) => x.camp === 'pj' && x.ref === pj.id)) return p;
  const carte = av.cartes.find((k) => k.id === av.scenes.find((s) => s.id === c.scene)?.carte);
  const pas = carte?.taillecase ?? 20;
  const groupe = c.combattants.filter((x) => x.camp === 'pj');
  const repere = groupe[groupe.length - 1] ?? c.combattants[0];
  let x = (repere?.x ?? 100) + pas;
  const y = repere?.y ?? 100;
  while (c.combattants.some((k) => Math.abs(k.x - x) < pas && Math.abs(k.y - y) < pas)) x += pas;
  const nouveau: Combattant = {
    id: `c-${pj.id}`, nom: pj.nom, court: initiales(pj.nom), camp: 'pj', ref: pj.id,
    init, pv: pj.pvMax, pvMax: pj.pvMax, ca: pj.ca, etats: [], cache: false, x, y,
  };
  const { presents } = seanceCourante(p);
  const r = presents.length === 0 || presents.includes(pj.id) ? p : basculerPresence(p, pj.id);
  return { ...r, combat: remplacerListe(c, trier([...c.combattants, nouveau])) };
}

/** Renfort : même initiative que les créatures du même type déjà présentes, sinon un nouveau jet. */
export function ajouterCreature(c: Combat, m: Monstre, id: string, d20 = () => 1 + Math.floor(Math.random() * 20), pas = 20, lettre = m.nom[0].toUpperCase(), pris: string[] = []): Combat {
  const memes = c.combattants.filter((x) => x.ref === m.id);
  const code = codeProvisoire(new Set([...c.combattants.map((x) => x.court), ...pris]), lettre);
  const nomPropre = m.noms?.find((n) => !c.combattants.some((x) => x.nomPropre === n));
  const repere = memes[0] ?? c.combattants[0];
  // La case libre la plus proche de ses semblables : plusieurs renforts de suite ne se superposent pas.
  const [ox, oy] = [repere?.x ?? 100, repere?.y ?? 100];
  const libres: Point[] = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const q: Point = [ox + i * pas, oy + j * pas];
    if (q[0] > 0 && q[1] > 0 && !c.combattants.some((k) => Math.hypot(k.x - q[0], k.y - q[1]) < pas * 0.9)) libres.push(q);
  }
  const loin = (q: Point) => Math.hypot(q[0] - ox, q[1] - oy);
  const place = libres.reduce<Point>((a, b) => (loin(b) < loin(a) ? b : a), libres[0] ?? [ox + pas, oy]);
  const x: Combattant = {
    id, nom: code, court: code, nomPropre, camp: 'monstre', ref: m.id,
    init: memes[0]?.init ?? d20() + Math.floor((m.carac[1] - 10) / 2), pv: m.pv, pvMax: m.pv, ca: caAvec(m), etats: [], cache: true,
    x: place[0], y: place[1],
  };
  return remplacerListe(c, trier([...c.combattants, x]));
}

export interface AttaqueCombat { nom: string; toucher: string; degats: string; detail: string; genre: string; portee: string }

/** Profil de créature d'un combattant : le sien, ou celui de son PNJ. */
export function profilDe(av: Aventure, c: Combattant): Monstre | undefined {
  const ref = av.pnj.find((x) => x.id === c.ref)?.profil ?? c.ref;
  return c.camp === 'pj' ? undefined : av.monstres.find((m) => m.id === ref);
}

/** Créatures du bestiaire présentes dans le combat. Aucune s'il n'y en a pas en cours. */
export function creaturesDuCombat(av: Aventure, combat?: Combat): string[] {
  return combat && !combat.termine ? [...new Set(combat.combattants.flatMap((c) => profilDe(av, c)?.id ?? []))] : [];
}

/** Profil d'un combattant, avec l'image propre au PNJ qu'il incarne, s'il en a une. */
export function apparenceDe(av: Aventure, c: Combattant): Monstre | undefined {
  const profil = profilDe(av, c);
  const pnj = av.pnj.find((x) => x.id === (c.pnj ?? c.ref));
  return profil && pnj?.illustration ? { ...profil, illustration: pnj.illustration, imageJoueurs: pnj.imageJoueurs, portrait: pnj.cadrage, imagesArmes: undefined } : profil;
}

/** Attaques d'une créature. Les joueurs gèrent les leurs : l'app n'en sait rien. */
export function attaquesDe(av: Aventure, c: Combattant): AttaqueCombat[] {
  return (profilDe(av, c)?.actions ?? []).flatMap((a) => (a.attaque ? [{ nom: a.nom, toucher: a.attaque.toucher, degats: a.attaque.degats, detail: a.attaque.detail, genre: a.attaque.genre ?? '', portee: a.attaque.portee }] : []));
}

/** Attaques multiples : une entrée par attaque du tour, dans l'ordre. Vide si la créature n'en fait qu'une. */
export function enchainementDe(av: Aventure, c: Combattant): string[] {
  const connues = attaquesDe(av, c).map((a) => a.nom);
  const noms = (profilDe(av, c)?.attaquesParTour ?? []).filter((a) => connues.includes(a.nom)).flatMap((a) => Array<string>(a.nombre ?? 1).fill(a.nom));
  return noms.length > 1 ? noms : [];
}

/** « Bec, Griffes ×2 ». */
export const resumeEnchainement = (noms: string[]) => [...new Set(noms)].map((n) => { const k = noms.filter((x) => x === n).length; return k > 1 ? `${n} ×${k}` : n; }).join(', ');

export function armeDe(av: Aventure, c: Combattant): AttaqueCombat | undefined {
  const l = attaquesDe(av, c);
  return l.find((a) => a.nom === c.arme) ?? l[0];
}

const BOUCLIER = /bouclier/i;
const DEUX_MAINS = /\barc\b|arbalète(?! de poing)|deux mains|hallebarde|coutille|\bpique\b|maillet/i;

/** L'arme tenue (à défaut, la première de la fiche) laisse-t-elle une main pour le bouclier ? */
function mainLibre(m: Monstre, arme?: string): boolean {
  const attaques = m.actions.filter((a) => a.attaque);
  const a = attaques.find((x) => x.nom === arme) ?? attaques[0];
  return !a || !(a.attaque?.deuxMains ?? DEUX_MAINS.test(a.nom));
}

/** CA de la fiche, moins 2 quand une arme à deux mains empêche de porter le bouclier. */
export function caAvec(m: Monstre, arme?: string): number {
  return BOUCLIER.test(m.caNote) && !mainLibre(m, arme) ? m.ca - 2 : m.ca;
}

/** Ce qu'une créature porte, un élément par entrée. « cuir, bouclier » donne « Armure de cuir » et « Bouclier ».
 * Une armure naturelle n'est pas un équipement ; le bouclier est absent avec une arme à deux mains. */
export function equipementDe(m: Monstre, arme?: string): string[] {
  return m.caNote.split(',').map((x) => x.trim()).filter((x) => x && !/naturelle/i.test(x) && (!BOUCLIER.test(x) || mainLibre(m, arme)))
    .map((x) => (/^(cuir|peau|écailles|plaques)/i.test(x) ? `armure ${/^[ée]/i.test(x) ? 'd’' : 'de '}${x}` : x))
    .map((x) => x[0].toUpperCase() + x.slice(1));
}

/** Change d'arme : la CA suit le bouclier, sauf si le MJ l'a corrigée. */
export function changerArme(av: Aventure, c: Combat, id: string, arme: string): Combat {
  const x = c.combattants.find((k) => k.id === id);
  const m = x && profilDe(av, x);
  return majCombattant(c, id, { arme, ...(m && !x.caCorrigee ? { ca: caAvec(m, arme) } : {}) });
}

/** CA saisie par le MJ. Remettre la valeur calculée rend la main à l'app. */
export function fixerCa(av: Aventure, c: Combat, id: string, ca: number): Combat {
  const x = c.combattants.find((k) => k.id === id);
  const m = x && profilDe(av, x);
  return majCombattant(c, id, { ca, ...(m ? { caCorrigee: ca !== caAvec(m, x.arme) } : {}) });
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
  return vaincus(c).filter((x) => !x.compte).reduce((s, x) => s + (profilDe(av, x)?.px ?? 0), 0);
}

/** Ce que l'app propose en fin de combat : les monstres (vaincus cochés), le nombre de personnages présents,
 * et si le chapitre donne les PX par jalons. */
export function propositionPx(av: Aventure, p: Partie) {
  const c = p.combat;
  const scene = av.scenes.find((s) => s.id === c?.scene);
  const monstres = (c?.combattants ?? []).filter((x) => x.camp === 'monstre' && !x.compte && !x.calme)
    .map((x) => ({ id: x.id, nom: libelle(x), px: profilDe(av, x)?.px ?? 0, vaincu: x.pv === 0, assomme: !!x.assomme }));
  return {
    monstres,
    // Ceux dont il faut dire ce qu'ils deviennent, même si leurs PX sont déjà donnés.
    debout: (c?.combattants ?? []).filter((x) => x.camp === 'monstre' && menace(x)).map(libelle),
    nbPj: Math.max(1, (c?.combattants ?? []).filter((x) => x.camp === 'pj').length),
    jalons: av.chapitres.find((ch) => ch.id === scene?.chapitre)?.px === 'jalons',
  };
}

// Termine le combat : une ligne au journal et les PX choisis par le MJ (par défaut : vaincus partagés). Les pions restent en place, morts compris.
export function terminerCombat(av: Aventure, p: Partie, maintenant = Date.now(), choix?: { ids: string[]; parPj: number; groupe?: number; issue?: Issue }): Partie {
  const c = p.combat;
  if (!c || c.termine) return p;
  const scene = av.scenes.find((s) => s.id === c.scene);
  const prop = propositionPx(av, p);
  const total = pxDuCombat(av, c);
  const ids = choix?.ids ?? prop.monstres.filter((m) => m.vaincu).map((m) => m.id);
  const comptes = ids.length;
  const parPj = choix ? Math.max(0, Math.round(choix.parPj)) : prop.jalons ? 0 : Math.floor(total / prop.nbPj);
  const groupe = choix ? choix.groupe ?? parPj * prop.nbPj : total;
  const { preparation: _p, reprise: _r, renforts: _n, ...reste } = c;
  const issue = choix?.issue;
  const debout = (x: Combattant) => x.camp === 'monstre' && menace(x);
  const enfuis = issue === 'enfuis' ? c.combattants.filter(debout) : [];
  const fini: Combat = { ...reste, termine: true, combattants: c.combattants.filter((x) => !enfuis.includes(x)).map((x) => ({ ...x, ...(issue === 'calmes' && debout(x) ? { calme: true, repris: undefined } : {}), cible: undefined, surpris: undefined, compte: x.compte || ids.includes(x.id) || (x.camp === 'monstre' && x.pv === 0) || undefined })) };
  // La scène du combat passe à « vidée » (le MJ peut la remettre « en cours » si le combat a été terminé par erreur).
  const etape = etapeDe(av, c.scene);
  let r: Partie = { ...p, combat: fini, scenes: { ...p.scenes, [etape]: { revelee: p.scenes[etape]?.revelee ?? false, statut: issue === 'fuite' ? 'visitee' : 'videe' } } };
  // Partis de la carte, avec leurs blessures. S'ils reviennent, ceux dont les PX sont donnés n'en rapportent plus.
  if (enfuis.length > 0) r = { ...r, ennemis: { ...r.ennemis, ...Object.fromEntries(enfuis.map((x) => {
    const compte = x.compte || ids.includes(x.id) || undefined;
    return [x.id, { ...etatDe({ ...x, compte, repris: compte }), combat: c.scene, retire: true }];
  })) } };
  const fin = issue === 'fuite' ? 'Combat interrompu, le groupe a fui' : 'Combat terminé';
  r = journaliser(r, 'combat', `${fin} (${scene?.titre ?? c.scene}) en ${c.round} rounds : ${comptes} ennemi${comptes > 1 ? 's' : ''} vaincu${comptes > 1 ? 's' : ''}, ${parPj} PX par personnage.`, maintenant);
  if (parPj > 0) r = noterGain(noterPxDonnes(ajouterPx(r, parPj, `combat ${scene?.titre ?? ''}`.trim(), maintenant, groupe), `combat:${c.scene}`, parPj, r), { type: 'combat', ref: c.scene, montant: parPj, heure: maintenant, monstres: monstresGagnes(av, c.combattants.filter((x) => ids.includes(x.id))) });
  // Avec des renforts, le bilan s'ajoute à celui de la première manche, dont les morts sont encore sur le plateau.
  const avant = bilanDe(p, c.scene);
  const compter = !avant || avant.tues !== undefined;
  const partis = [...(avant?.enfuis ?? []).filter((id) => !c.combattants.some((x) => x.id === id)), ...enfuis.map((x) => x.id)];
  const calmes = fini.combattants.filter((x) => x.calme && x.pv > 0).length;
  const bilan: BilanCombat = {
    ...(issue === 'fuite' ? { debout: c.combattants.filter(debout).length } : {}), ...(partis.length > 0 ? { enfuis: partis } : {}), ...(calmes > 0 ? { calmes } : {}),
    ...(compter ? { tues: vaincus(c).filter((x) => !x.assomme).length, assommes: vaincus(c).filter((x) => x.assomme).length, monstres: fini.combattants.filter((x) => x.camp === 'monstre').length + partis.length } : {}),
    px: (avant?.px ?? 0) + (parPj > 0 ? groupe : 0), parPj: (avant?.parPj ?? 0) + parPj,
  };
  r = { ...r, bilans: { ...r.bilans, [c.scene]: bilan } };
  return r;
}

/** Bilan du combat d'une scène, s'il est terminé. Avant les bilans, seuls les PX donnés en gardaient la trace. */
export function bilanDe(p: Partie, sceneId: string): BilanCombat | undefined {
  const cle = `combat:${sceneId}`, parPj = p.pxDonnes?.[cle];
  return p.bilans?.[sceneId] ?? (parPj ? { parPj, px: p.pxGroupeDonnes?.[cle] ?? parPj * Math.max(1, p.personnages.length) } : undefined);
}

const combatDe = (p: Partie, sceneId: string) => (p.combat?.scene === sceneId ? p.combat : p.bilans?.[sceneId]?.plateau);

/** Ennemis à compter dans une scène. Chacun n'est compté qu'une fois : là où il s'est battu en dernier, sinon là où le pack le place. */
function combattantsDe(av: Aventure, p: Partie, sceneId: string): Combattant[] {
  const lieu = (id: string) => (p.combat?.combattants.some((x) => x.id === id) ? p.combat.scene : p.ennemis?.[id]?.combat);
  const battus = (combatDe(p, sceneId)?.combattants ?? []).filter((x) => x.camp !== 'pj' && (lieu(x.id) ?? sceneId) === sceneId);
  const autres = ennemisDeCarte(av, p, sceneId).filter((e) => e.origine === sceneId && (lieu(e.pion.id) ?? sceneId) === sceneId && !battus.some((x) => x.id === e.pion.id));
  return [...battus, ...autres.map((e) => e.pion)];
}

export interface Chasse { scene: Scene; prevus: number; tues: number; note?: string;
  /** Combat terminé avant que l'app garde ses pions : on ne sait plus qui y est mort. */
  perdu?: boolean }

/** Où se trouve un type de créature et combien y sont mortes. Les PNJ qui en ont le profil comptent aussi (Klarg est un gobelours). */
export function chasseDe(av: Aventure, p: Partie, monstre: string): Chasse[] {
  return av.scenes.flatMap((scene) => {
    const groupes = scene.creatures.filter((c) => c.monstre === monstre);
    const note = groupes.map((c) => c.note).filter(Boolean).join(', ') || undefined;
    const memes = combattantsDe(av, p, scene.id).filter((x) => x.camp === 'monstre' && profilDe(av, x)?.id === monstre);
    return memes.length ? [{ scene, prevus: memes.length, tues: memes.filter((x) => x.pv === 0 && !x.assomme).length, note, ...(pionsPerdus(p, scene.id) ? { perdu: true } : {}) }] : [];
  });
}

/** Retient la place du groupe sur la carte de cette scène. Les autres cartes gardent la leur. */
export function garderPlaces(av: Aventure, p: Partie, sceneId: string, places: Record<string, { x: number; y: number }>): Partie {
  const carte = av.scenes.find((s) => s.id === sceneId)?.carte;
  return carte ? { ...p, positions: { ...p.positions, [carte]: { ...p.positions?.[carte], ...places } } } : p;
}

export function pionsDuGroupe(c: Combat): Record<string, { x: number; y: number }> {
  return Object.fromEntries(c.combattants.filter((x) => x.camp === 'pj').map(({ id, x, y }) => [id, { x, y }]));
}

/** Un code numéroté est connu des joueurs ; un code provisoire ou le nom d'un PNJ reconnu n'est pas à retenir. */
const etatDe = (c: Combattant): EtatEnnemi => ({
  x: c.x, y: c.y, pv: c.pv, pvMax: c.pvMax, ca: c.ca, caCorrigee: c.caCorrigee, arme: c.arme, etats: c.etats, compte: c.compte, assomme: c.assomme, calme: c.calme, repris: c.repris,
  code: /^[A-Z]\d+$/.test(c.court) ? c.court : undefined,
});

/** Range les pions d'un combat terminé, en retenant leur place pour d'éventuels renforts. Le groupe et les survivants restent sur la carte. Les objets de la carte gardent la leur. */
export function viderPlateau(av: Aventure, p: Partie): Partie {
  const c = p.combat;
  if (!c?.termine) return p;
  return {
    ...garderPlaces(av, p, c.scene, pionsDuGroupe(c)), combat: null,
    ennemis: { ...p.ennemis, ...Object.fromEntries(c.combattants.filter((x) => x.camp !== 'pj').map((x) => [x.id, { ...etatDe(x), combat: c.scene }])) },
    decors: c.decors ? { ...p.decors, [c.scene]: c.decors } : p.decors,
    bilans: { ...p.bilans, [c.scene]: { ...(bilanDe(p, c.scene) ?? { px: 0, parPj: 0 }), plateau: c } },
  };
}

/** Bouton « Retirer les ennemis » : les survivants du combat terminé quittent aussi la carte. */
export function retirerEnnemis(av: Aventure, p: Partie): Partie {
  const partis = p.combat?.termine ? p.combat.combattants.filter((x) => x.camp === 'monstre') : [];
  const r = viderPlateau(av, p);
  return { ...r, ennemis: { ...r.ennemis, ...Object.fromEntries(partis.map((x) => [x.id, { ...r.ennemis?.[x.id], retire: true }])) } };
}

/** Un ennemi sorti d'un combat reprend sa place sur la carte, avec ses blessures. */
export function sortirDuCombat(p: Partie, id: string): Partie {
  const x = p.combat?.combattants.find((k) => k.id === id);
  if (!p.combat || !x) return p;
  return { ...p, combat: retirerCombattant(p.combat, id), ennemis: x.camp === 'pj' ? p.ennemis : { ...p.ennemis, [id]: { ...p.ennemis?.[id], ...etatDe(x), retire: undefined } } };
}

/** Pions d'un ancien combat, tels qu'ils sont aujourd'hui : un survivant a pu bouger, être blessé ou mourir dans une autre zone. */
function revenants(av: Aventure, p: Partie, sceneId: string, anciens: Combattant[]): Combattant[] {
  // Reconnu depuis dans une autre zone, il a maintenant son nom.
  const nommer = (x: Combattant) => (x.nomPropre && x.nom !== x.nomPropre && pnjConnu(p, x.pnj) ? { ...x, nom: x.nomPropre, court: codeNomme(x.camp, x.nomPropre) } : x);
  const revenus = anciens.filter((x) => x.camp !== 'pj').flatMap((x) => {
    const e = p.ennemis?.[x.id];
    if (!e || x.pv === 0 || (x.compte && !x.calme && !x.repris)) return [x];
    if (e.combat !== sceneId && (e.pv === 0 || (e.compte && !e.calme && !e.repris))) return [];
    const { code, combat: _c, retire: _r, ...etat } = e;
    return [{ ...x, ...etat, ...(code ? { nom: code, court: code } : {}) }];
  }).map(nommer);
  // Celui qui a changé de code dans une autre zone passe après ceux qui ont gardé le leur ici.
  const change = (x: Combattant) => !anciens.some((k) => k.id === x.id && k.court === x.court);
  const gardes = revenus.filter((x) => !change(x));
  const codes = new Map(sansDoublon(av, revenus.filter(change), gardes).map((x) => [x.id, x]));
  return revenus.map((x) => codes.get(x.id) ?? x);
}

/** De nouveaux ennemis arrivent dans un combat terminé : il se rouvre tel qu'il a été laissé. Les morts restent morts,
 * les survivants gardent leurs PV, et chaque personnage redonne son initiative. Le MJ ajoute ensuite les renforts. */
export function ouvrirRenforts(av: Aventure, p: Partie, sceneId: string): Partie {
  const range = viderPlateau(av, p);
  const bilan = bilanDe(range, sceneId);
  if (!bilan || range.combat) return p;
  const neuf = preparerCombat(av, range, sceneId);
  const { termine: _t, ...avant } = bilan.plateau ?? { ...neuf, combattants: [] };
  // Groupe présent aujourd'hui, à la place et dans l'état où chacun était.
  const pjs = neuf.combattants.filter((x) => x.camp === 'pj').map((x) => {
    const ancien = avant.combattants.find((k) => k.id === x.id);
    return ancien ? { ...ancien, init: 0, ...placesDuGroupe(av, range, sceneId)?.[x.id] } : x;
  });
  // Ceux que le MJ a amenés dans cette zone depuis sont déjà là.
  const anciens = revenants(av, range, sceneId, avant.combattants);
  const venus = tirerInitiatives(av, sansDoublon(av, neuf.combattants.filter((x) => x.camp !== 'pj' && !anciens.some((k) => k.id === x.id)), anciens), anciens);
  const decors = range.decors?.[sceneId] ?? avant.decors;
  const combat: Combat = { ...avant, ...(decors ? { decors } : {}), preparation: true, renforts: true, round: 1, actif: 0, combattants: [...pjs, ...anciens, ...venus] };
  const r = passerEnCours(av, devoilerCarte(av, range, sceneId), sceneId);
  // La carte déjà montrée aux joueurs le reste : les renforts arrivent cachés.
  return { ...r, sceneCourante: sceneId, combat, ecran: p.ecran.mode === 'carte' ? p.ecran : r.ecran };
}

/** Abandonne la préparation. Pour des renforts, le plateau du combat terminé revient, et l'étape reste terminée (ou visitée, si le groupe avait fui). */
export function annulerPreparation(av: Aventure, p: Partie): Partie {
  const c = p.combat;
  // Les pions déplacés pendant la préparation restent où ils sont, si le groupe était déjà sur la carte.
  if (!c?.renforts) return { ...(c && placesDuGroupe(av, p, c.scene) ? garderPlaces(av, p, c.scene, pionsDuGroupe(c)) : p), combat: null };
  const etape = etapeDe(av, c.scene);
  const scenes = { ...p.scenes, [etape]: { revelee: p.scenes[etape]?.revelee ?? false, statut: p.bilans?.[c.scene]?.debout ? 'visitee' as const : 'videe' as const } };
  const avant = p.bilans?.[c.scene]?.plateau;
  // Le groupe a pu bouger depuis ce combat : il reste où il était en dernier.
  const places = placesDuGroupe(av, p, c.scene);
  // Un renfort déjà montré aux joueurs garde son code : son numéro ne sera pas sauté.
  const codes = Object.fromEntries(c.combattants.filter((x) => x.camp !== 'pj' && etatDe(x).code).map((x) => [x.id, { ...p.ennemis?.[x.id], code: x.court }]));
  return { ...p, scenes, ennemis: { ...p.ennemis, ...codes }, combat: avant ? { ...avant, combattants: [...avant.combattants.filter((x) => x.camp === 'pj').map((x) => ({ ...x, ...places?.[x.id] })), ...revenants(av, p, c.scene, avant.combattants)] } : null };
}
