import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { prendreObjet } from '../../src/services/inventaire';
import { aMonterDeNiveau, allerEtape, annulerEvenement, reprendreStatutsPnj, reprendreZones, revelerScene, retenirPxGroupe, totalPx, ajouterPx, basculerPresence, creerPartie, ecranPour, niveauPourPx, realiserEvenement } from '../../src/services/partie';
import { centrerZone, ecranEtape, etapeAffichee } from '../../src/services/partie';
import { annulerPreparation, apparenceDe, chasseDe, ouvrirRenforts, propositionPx, bilanDe, viderPlateau, caAvec, changerArme, equipementDe, fixerCa, ouvrirPreparation, ajouterCreature, ajouterPersonnage, armeDe, commencerCombat, decorsDe, deplacerDecor, donnerTour, effetCache, fixerInitiative, fixerPvDepart, majCombattant, modifierPv, poserDecor, preparerCombat, reconnaitre, reporterDansFiche, retirerCombattant, rouvrirPreparation, seuilPourToucher, terminerCombat, tourSuivant } from '../../src/services/combat';
import { statutVu, vueJoueurs } from '../../src/services/diffusion';
import { visageDuPion } from '../../src/services/habitants';
import { cadreDeVue, glisser, vueDuCadre, zoomer } from '../../src/services/vueCarte';
import { ciblesNettes, effetSurJet, geneur, tirDe } from '../../src/services/tir';
import { flecheVers } from '../../src/services/fleche';
import { etendueDes, graduations, lettres } from '../../src/services/cases';
import { deplacerPion, explorationDe, ouvrirPlateau, reprendrePositions } from '../../src/services/exploration';
import { coderVus } from '../../src/services/ennemis';
import { cadreJoueurs } from '../../src/composants/CarteZones';
import type { Combat, Combattant, Partie } from '../../src/modele/partie';

const av = Aventure.parse(demo);
const T = 1_000_000;

function avecGroupe(): Partie {
  let p = creerPartie(av, 'Test', T);
  p = { ...p, personnages: [
    { id: 'a', joueurId: 'j1', nom: 'Aria', classe: '', pvMax: 10, ca: 14, perception: 12, niveau: 1, objectif: '', notes: '' },
    { id: 'b', joueurId: 'j2', nom: 'Bram', classe: '', pvMax: 12, ca: 16, perception: 10, niveau: 1, objectif: '', notes: '' },
  ] };
  return basculerPresence(basculerPresence(p, 'a'), 'b');
}

/** Zone 2 dévoilée par le MJ, carte montrée aux joueurs. */
const devoilee = (p: Partie): Partie => ({ ...revelerScene(p, 's2', true), ecran: { mode: 'carte', scene: 's2' } });

describe('PX et niveaux', () => {
  it('suit la table des niveaux', () => {
    expect(niveauPourPx(0)).toBe(1);
    expect(niveauPourPx(299)).toBe(1);
    expect(niveauPourPx(300)).toBe(2);
    expect(niveauPourPx(900)).toBe(3);
  });
  it('signale les personnages en jeu dont la fiche est sous le niveau atteint', () => {
    const noms = (p: Partie) => aMonterDeNiveau(p).map((x) => x.nom);
    const fiche = (p: Partie, id: string, niveau: number): Partie => ({ ...p, personnages: p.personnages.map((x) => (x.id === id ? { ...x, niveau } : x)) });
    // 299 PX chacun : 598 pour le groupe, mais personne ne monte.
    let p = ajouterPx(avecGroupe(), 299, 'test', T);
    expect(totalPx(p)).toBe(598);
    expect(noms(p)).toEqual([]);
    p = ajouterPx(p, 1, 'test', T);
    expect(noms(p)).toEqual(['Aria', 'Bram']);
    p = fiche(p, 'a', 2);
    expect(noms(p)).toEqual(['Bram']);
    expect(noms(basculerPresence(p, 'b'))).toEqual([]);
    expect(noms(fiche(p, 'b', 2))).toEqual([]);
    expect(aMonterDeNiveau(creerPartie(av, 'x', T))).toEqual([]);
  });
  it('note le passage de niveau au journal', () => {
    const p = ajouterPx(creerPartie(av, 'x', T), 300, 'test', T);
    expect(p.px).toBe(300);
    expect(p.journal.map((j) => j.type)).toEqual(['px', 'note']);
  });
});

describe('événements clefs', () => {
  it('applique tous les effets une seule fois', () => {
    let p = realiserEvenement(av, creerPartie(av, 'x', T), 'evt-nid', T);
    p = realiserEvenement(av, p, 'evt-nid', T + 1);
    expect(p.quetes['q-rats']).toBe('terminee');
    expect(p.pnj['pnj-meunier'].infos.i1).toBe(T);
    expect(p.px).toBe(50);
    expect(p.journal.filter((j) => j.type === 'evenement')).toHaveLength(1);
  });
  it('ajoute la monnaie d’un trésor à la bourse, une seule fois', () => {
    const p = prendreObjet(av, prendreObjet(av, creerPartie(av, 'x', T), 'obj-sac', T), 'obj-sac', T);
    expect(p.bourse).toEqual({ po: 2, pa: 5, pc: 0 });
  });
});

describe('combat', () => {
  it('reprend les présents et les créatures prévues, triés par initiative', () => {
    const c = preparerCombat(av, avecGroupe(), 's2', () => 10);
    expect(c.combattants.filter((x) => x.camp === 'pj')).toHaveLength(2);
    expect(c.combattants.filter((x) => x.camp === 'monstre')).toHaveLength(3);
    expect(c.combattants[0].camp).toBe('monstre'); // 10 + 2 > 0
  });
  it('passe les monstres à 0 PV et change de round', () => {
    let c = preparerCombat(av, avecGroupe(), 's2', () => 10);
    c = modifierPv(c, c.combattants[1].id, -99);
    c = tourSuivant(c);
    expect(c.actif).toBe(2);
    c = tourSuivant(tourSuivant(tourSuivant(c)));
    expect(c.round).toBe(2);
  });
  it('partage les PX des vaincus entre les personnages', () => {
    const p = avecGroupe();
    let c = preparerCombat(av, p, 's2', () => 10);
    c.combattants.filter((x) => x.camp === 'monstre').forEach((x) => { c = modifierPv(c, x.id, -99); });
    const fin = terminerCombat(av, { ...p, combat: c }, T);
    expect(fin.px).toBe(37); // 75 PX / 2
    expect(fin.pxGroupe).toBe(75);
    expect(terminerCombat(av, fin, T)).toBe(fin); // déjà terminé : rien n'est compté deux fois
  });
});

describe('déroulement du combat', () => {
  const debut = () => {
    let c = preparerCombat(av, avecGroupe(), 's2', () => 10);
    c = majCombattant(c, 'c-a', { init: 20 });
    return commencerCombat(majCombattant(c, 'c-b', { init: 5 }));
  };
  it('trie à la fin de la préparation et donne le premier tour à la plus haute initiative', () => {
    const c = debut();
    expect(c.preparation).toBeUndefined();
    expect(c.combattants.map((x) => x.init)).toEqual([20, 12, 12, 12, 5]);
    expect(c.combattants[c.actif].id).toBe('c-a');
    expect(c.combattants[0].cible).toBeUndefined();
  });
  it('ne choisit jamais de cible à la place du MJ, garde la sienne et oublie une cible vaincue', () => {
    let c = debut();
    const [, m1, m2] = c.combattants;
    c = majCombattant(c, m2.id, { cible: 'c-a' });
    c = majCombattant(c, 'c-a', { cible: m1.id });
    c = tourSuivant(c);
    expect(c.combattants[c.actif].cible).toBeUndefined();
    const tourDeA = () => { do c = tourSuivant(c); while (c.combattants[c.actif].id !== 'c-a'); };
    tourDeA();
    expect(c.combattants[c.actif].cible).toBe(m1.id);
    c = modifierPv(c, m1.id, -99);
    tourDeA();
    expect(c.combattants[c.actif].cible).toBeUndefined();
  });
  it('garde le tour en cours quand la liste change', () => {
    let c = tourSuivant(debut());
    const joue = c.combattants[c.actif].id;
    c = ajouterCreature(c, { ...av.monstres[0], id: 'autre', nom: 'Autre' }, 'renfort', () => 30);
    expect(c.combattants[0].id).toBe('renfort');
    expect(c.combattants[c.actif].id).toBe(joue);
    c = retirerCombattant(c, 'renfort');
    expect(c.combattants[c.actif].id).toBe(joue);
    c = fixerInitiative(c, 'c-b', 25);
    expect(c.combattants[c.actif].id).toBe(joue);
  });
  it('repart des PV et de la CA de la fiche, sauf si le MJ les y reporte', () => {
    const p = avecGroupe();
    const fin = terminerCombat(av, { ...p, combat: modifierPv(debut(), 'c-a', -4) }, T);
    expect(preparerCombat(av, fin, 's2').combattants.find((x) => x.id === 'c-a')).toMatchObject({ pv: 10, pvMax: 10, ca: 14 });
    let c = fixerPvDepart(av, p, preparerCombat(av, p, 's2'), 'c-a', 7);
    expect(c.combattants.find((x) => x.id === 'c-a')).toMatchObject({ pv: 7, pvMax: 10 });
    c = majCombattant(fixerPvDepart(av, p, c, 'c-a', 15), 'c-a', { ca: 17 });
    expect(c.combattants.find((x) => x.id === 'c-a')).toMatchObject({ pv: 15, pvMax: 15 });
    const r = reporterDansFiche({ ...p, combat: c }, 'c-a', 15);
    expect(r.personnages.map((x) => [x.pvMax, x.ca])).toEqual([[15, 17], [12, 16]]);
  });
  it('ouvre une partie qui contient encore les PV et l’arme d’un personnage', () => {
    const p = avecGroupe();
    const ancienne = { ...p, personnages: p.personnages.map((x) => ({ ...x, pv: 3, arme: { nom: 'Hache', toucher: '+5', degats: '1d8' } })) };
    const pj = preparerCombat(av, ancienne, 's2').combattants.find((x) => x.id === 'c-a')!;
    expect(pj.pv).toBe(10);
    expect(armeDe(av, pj)).toBeUndefined();
  });
  it('place les créatures dans la zone, cachées, chacune sur sa case', () => {
    const c = preparerCombat(av, avecGroupe(), 's2');
    expect(c.combattants.filter((x) => x.camp !== 'pj').every((x) => x.cache)).toBe(true);
    expect(c.combattants.every((x) => x.x > 100 && x.x < 200 && x.y > 0 && x.y < 120)).toBe(true);
    expect(new Set(c.combattants.map((x) => `${x.x},${x.y}`)).size).toBe(c.combattants.length);
  });
  it('montre un code aux joueurs tant que le PNJ n’est pas rencontré, et le vrai nom au MJ', () => {
    const m = av.monstres[0];
    const L = m.nom[0].toUpperCase();
    const scenes = av.scenes.map((s) => (s.id !== 's2' ? s : { ...s, creatures: [
      { monstre: m.id, nombre: 1, pnj: 'pnj-chef' }, { monstre: m.id, nombre: 2, noms: ['Un', 'Deux'] },
    ] }));
    const avN = { ...av, monstres: [{ ...m, noms: ['Un', 'Trois'] }, ...av.monstres.slice(1)], scenes,
      pnj: [...av.pnj, { ...av.pnj[0], id: 'pnj-chef', nom: 'Grand Chef' }] };
    const p = avecGroupe();
    const c = preparerCombat(avN, p, 's2', () => 10);
    const betes = (k: typeof c) => k.combattants.filter((x) => x.ref === m.id).map((x) => [x.nom, x.court, x.nomPropre]);
    expect(betes(c)).toEqual([[`${L}a`, `${L}a`, 'Grand Chef'], [`${L}b`, `${L}b`, 'Un'], [`${L}c`, `${L}c`, 'Deux']]);
    const joue = coderVus(avN, { ...devoilee(p), combat: commencerCombat({ ...c, combattants: c.combattants.map((x) => ({ ...x, cache: false })) }) }).combat!;
    const vu = JSON.stringify(vueJoueurs(avN, { ...devoilee(p), combat: joue }));
    expect(vu).toContain(`${L}1`);
    expect(vu).not.toContain('Chef');
    expect(ajouterCreature(joue, avN.monstres[0], 'r').combattants.find((x) => x.id === 'r')).toMatchObject({ nom: `${L}a`, nomPropre: 'Trois' });
    const chef = joue.combattants.find((x) => x.pnj === 'pnj-chef')!;
    const r = reconnaitre({ ...p, combat: joue }, chef.id);
    expect(r.pnj['pnj-chef'].statut).toBe('rencontre');
    expect(r.combat!.combattants.find((x) => x.id === chef.id)).toMatchObject({ nom: 'Grand Chef', court: 'GC' });
    // Sa fiche chez les joueurs porte alors son nom complet ; les autres gardent leur seul code.
    const noms = (q: Partie) => vueJoueurs(avN, { ...devoilee(q), combat: q.combat }).ennemis!.map((e) => e.nom).filter(Boolean);
    expect(noms({ ...p, combat: joue })).toEqual([]);
    expect(noms(r)).toEqual(['Grand Chef']);
    expect(betes(preparerCombat(avN, r, 's2', () => 10)).map((x) => x[0]).sort()).toEqual([`${L}b`, `${L}c`, 'Grand Chef'].sort());
  });
  it('donne le tour à n’importe qui sans toucher à l’ordre ni au round', () => {
    let c = commencerCombat(preparerCombat(av, avecGroupe(), 's2', () => 10));
    const ordre = c.combattants.map((x) => x.id);
    c = donnerTour(c, ordre[2]);
    expect([c.actif, c.round]).toEqual([2, 1]);
    expect(c.combattants.map((x) => x.id)).toEqual(ordre);
    expect(tourSuivant(c).actif).toBe(3);
    expect(donnerTour(c, 'inconnu')).toBe(c);
  });
  it('déplace un objet de la carte, aussi sur l’écran des joueurs, et le laisse là après le combat', () => {
    const avD = Aventure.parse({ ...demo, scenes: demo.scenes.map((s) => (s.id !== 's2' ? s : { ...s, decors: [
      { id: 'char', nom: 'Charrette', image: 'char.webp', position: [120, 60], largeur: 50, hauteur: 20, angle: -60 }] })) });
    const p0 = { ...avecGroupe(), ecran: { mode: 'carte' as const, scene: 's2' } };
    expect(vueJoueurs(avD, p0).decors).toBeUndefined();
    const p = { ...p0, scenes: { ...p0.scenes, s2: { ...p0.scenes.s2, revelee: true } } };
    expect(vueJoueurs(avD, p).decors).toMatchObject([{ x: 120, y: 60, angle: -60 }]);
    const combat = poserDecor(commencerCombat(preparerCombat(avD, p, 's2', () => 10)), 'char', { x: 150, y: 70, angle: 15 });
    expect(combat.combattants.some((x) => x.id === 'char')).toBe(false);
    expect(vueJoueurs(avD, { ...p, combat }).decors).toMatchObject([{ x: 150, y: 70, angle: 15 }]);
    const fini = terminerCombat(avD, { ...p, combat }, T);
    expect(decorsDe(avD, fini, 's2')).toMatchObject([{ x: 150, y: 70, angle: 15 }]);
    // Un nouveau combat repart de la place prévue par le pack.
    expect(decorsDe(avD, { ...fini, combat: preparerCombat(avD, fini, 's2', () => 10) }, 's2')).toMatchObject([{ x: 120, y: 60 }]);
  });
  it('fait entrer un nouveau personnage dans un combat en cours', () => {
    const p0 = avecGroupe();
    const combat = tourSuivant(commencerCombat(preparerCombat(av, p0, 's2', () => 10)));
    const joue = combat.combattants[combat.actif].id;
    const cleo = { ...p0.personnages[0], id: 'c', nom: 'Cléo', pvMax: 11 };
    const p = ajouterPersonnage(av, { ...p0, combat, personnages: [...p0.personnages, cleo] }, cleo, 40);
    const c = p.combat!;
    expect(c.combattants[0]).toMatchObject({ ref: 'c', camp: 'pj', pv: 11, cache: false });
    expect(c.combattants[c.actif].id).toBe(joue);
    expect(new Set(c.combattants.map((x) => `${x.x},${x.y}`)).size).toBe(c.combattants.length);
    expect(p.seances[p.seances.length - 1].presents).toContain('c');
    expect(ajouterPersonnage(av, p, cleo, 5)).toBe(p);
  });
  it('rouvre la préparation en plein combat sans perdre le round ni le tour', () => {
    let c = commencerCombat(preparerCombat(av, avecGroupe(), 's2', () => 10));
    for (let i = 0; i <= c.combattants.length; i++) c = tourSuivant(c);
    const joue = c.combattants[c.actif].id;
    const dernier = c.combattants[c.combattants.length - 1].id;
    const round = c.round;
    c = commencerCombat(majCombattant(rouvrirPreparation(c), dernier, { init: 40 }));
    expect(c.round).toBe(round);
    expect(c.combattants[0].id).toBe(dernier);
    expect(c.combattants[c.actif].id).toBe(joue);
    expect(c.reprise).toBeUndefined();
    expect(c.preparation).toBeUndefined();
  });
  it('suit les positions et les armes du pack', () => {
    const scenes = av.scenes.map((s) => (s.id !== 's2' ? s : {
      ...s, positionsGroupe: [[10, 110]] as [number, number][],
      creatures: s.creatures.map((cr) => ({ ...cr, positions: [[30, 30], [50, 30]] as [number, number][], armes: ['X', 'Y'] })),
    }));
    const c = preparerCombat({ ...av, scenes }, avecGroupe(), 's2');
    const m = c.combattants.filter((x) => x.camp === 'monstre');
    expect(m.slice(0, 2).map((x) => [x.x, x.y, x.arme])).toEqual([[30, 30, 'X'], [50, 30, 'Y']]);
    expect(c.combattants.find((x) => x.id === 'c-a')).toMatchObject({ x: 10, y: 110 });
  });
  it('calcule le résultat à faire au d20 et l’effet d’un combattant caché', () => {
    expect(seuilPourToucher('+4', 18)).toBe(14);
    expect(seuilPourToucher('5', 5)).toBe(2);
    expect(seuilPourToucher('−1', 25)).toBe(20);
    expect(seuilPourToucher('', 15)).toBeUndefined();
    const [a, b] = debut().combattants.map((x) => ({ ...x, cache: false }));
    expect(effetCache({ ...a, cache: true }, b)).toContain('Avantage');
    expect(effetCache(a, { ...b, cache: true })).toContain('Désavantage');
    expect(effetCache({ ...a, cache: true }, { ...b, cache: true })).toBeUndefined();
  });
});

describe('écran des joueurs', () => {
  it('ne montre que les zones révélées et jamais les pions cachés', () => {
    let p = avecGroupe();
    p = { ...p, scenes: { ...p.scenes, s1: { statut: 'en-cours', revelee: true } }, ecran: { mode: 'carte', scene: 's2' } };
    const prepa = preparerCombat(av, p, 's2', () => 10);
    expect(vueJoueurs(av, { ...p, combat: prepa }).pions.map((x) => x.camp)).toEqual(['pj', 'pj']); // le groupe seul pendant la préparation
    const c = commencerCombat(prepa);
    expect(vueJoueurs(av, { ...p, combat: c }).pions.every((x) => x.camp === 'pj')).toBe(true); // créatures cachées par défaut
    c.combattants.forEach((x) => { x.cache = false; });
    c.combattants[0].cache = true;
    c.combattants.find((x) => x.camp === 'pj')!.cache = true; // caché pour les monstres, pas pour ses joueurs
    const v = vueJoueurs(av, { ...p, combat: c });
    expect(v.carte?.zones.map((z) => z.id)).toEqual(['s1']);
    expect(v.pions.every((x) => x.camp === 'pj')).toBe(true); // visibles, mais dans la zone 2 encore noire
    expect(v.ennemis).toEqual([]);
    expect(vueJoueurs(av, { ...devoilee(p), combat: c }).pions).toHaveLength(c.combattants.length - 1);
    expect(JSON.stringify(v)).not.toContain('meunier');
  });
  it('décrit aux joueurs les ennemis révélés, sans leurs PV ni l’ordre d’initiative', () => {
    expect([12, 10, 9, 4, 3, 1, 0].map((pv) => statutVu({ pv, pvMax: 12 }))).toEqual(['indemne', 'indemne', 'blesse', 'blesse', 'chancelant', 'chancelant', 'mort']);
    const p = devoilee(avecGroupe());
    let c = preparerCombat(av, p, 's2', () => 10);
    c = commencerCombat(ajouterCreature(ajouterCreature(c, av.monstres[0], 'x'), av.monstres[0], 'y'));
    expect(vueJoueurs(av, { ...p, combat: c }).ennemis).toEqual([]);
    const cache = c.combattants.find((k) => k.id === 'y')!.court;
    c = { ...c, combattants: c.combattants.map((k) => (k.id === 'y' ? k : { ...k, cache: false })) };
    const premier = vueJoueurs(av, { ...p, combat: c }).ennemis![0];
    c = majCombattant(c, premier.id, { pv: 0, etats: ['À terre'] });
    const vus = vueJoueurs(av, { ...p, combat: c }).ennemis!;
    expect(vus.length).toBeGreaterThan(1);
    expect(vus.map((e) => e.code)).not.toContain(cache);
    expect(vus.some((e) => c.combattants.find((k) => k.id === e.id)!.camp !== 'monstre')).toBe(false);
    expect(vus.at(-1)).toMatchObject({ id: premier.id, statut: 'mort', etats: ['À terre'], arme: armeDe(av, c.combattants.find((k) => k.id === premier.id)!)?.nom });
    expect(JSON.stringify(vus)).not.toMatch(/"(pv|pvMax|ca|init|nomPropre)"/);
  });
  it('retire le bouclier et ses 2 points de CA avec une arme à deux mains', () => {
    const attaque = { toucher: '+4', degats: '5', detail: '', genre: '', portee: '' };
    const m = { ...av.monstres[0], ca: 15, caNote: 'cuir, bouclier', illustration: 'epee.webp', imagesArmes: { 'Arc court': 'arc.webp' },
      actions: ['Cimeterre', 'Arc court', 'Arbalète de poing', 'Morgenstern', 'Javeline lancée'].map((nom) => ({ nom, texte: '', attaque })) };
    expect(m.actions.map((a) => caAvec(m, a.nom))).toEqual([15, 13, 15, 15, 15]);
    expect(caAvec({ ...m, caNote: 'cuir' }, 'Arc court')).toBe(15);
    expect(caAvec({ ...m, actions: [{ nom: 'Hache', texte: '', attaque: { ...attaque, deuxMains: true } }] })).toBe(13);
    expect(equipementDe(m, 'Cimeterre')).toEqual(['Armure de cuir', 'Bouclier']);
    expect(equipementDe(m, 'Arc court')).toEqual(['Armure de cuir']);
    expect(['naturelle', '', 'écailles'].map((caNote) => equipementDe({ ...m, caNote }))).toEqual([[], [], ['Armure d’écailles']]);

    const avA = { ...av, monstres: [m, ...av.monstres.slice(1)] };
    const p = devoilee(avecGroupe());
    let c = commencerCombat(majCombattant(ajouterCreature(preparerCombat(avA, p, 's2', () => 10), m, 'x'), 'x', { cache: false }));
    const x = () => c.combattants.find((k) => k.id === 'x')!;
    const vu = () => vueJoueurs(avA, { ...p, combat: c }).ennemis!.find((e) => e.id === 'x');
    expect([x().ca, vu()?.image]).toEqual([15, 'epee.webp']);
    c = changerArme(avA, c, 'x', 'Arc court');
    expect(x().ca).toBe(13);
    expect(vu()).toMatchObject({ image: 'arc.webp', arme: 'Arc court', equipement: ['Armure de cuir'] });
    // Une CA corrigée par le MJ reste ; remettre la valeur calculée relance le calcul.
    c = changerArme(avA, fixerCa(avA, c, 'x', 17), 'x', 'Cimeterre');
    expect(x().ca).toBe(17);
    c = changerArme(avA, fixerCa(avA, c, 'x', 15), 'x', 'Arc court');
    expect(x().ca).toBe(13);
  });
});

describe('PNJ hostile dès le départ', () => {
  const chef = { ...av.pnj[0], id: 'pnj-chef', nom: 'Grand Chef', statutInitial: 'hostile' as const };
  const m = av.monstres[0];
  const avH = { ...av, pnj: [...av.pnj, chef], scenes: av.scenes.map((s) => (s.id === 's2' ? { ...s, creatures: [{ monstre: m.id, nombre: 1, pnj: chef.id }] } : s)) };
  it('garde son code en combat jusqu’à ce que les joueurs le reconnaissent, puis son nom, sans cesser d’être hostile', () => {
    const p = { ...avecGroupe(), pnj: creerPartie(avH, 'x').pnj };
    const c = preparerCombat(avH, p, 's2', () => 10);
    const x = c.combattants.find((k) => k.pnj === chef.id)!;
    expect(x.nom).not.toBe('Grand Chef');
    const r = reconnaitre({ ...p, combat: c }, x.id);
    expect(r.pnj[chef.id].statut).toBe('hostile');
    expect(p.pnj[chef.id].connu).toBeUndefined();
    expect(preparerCombat(avH, r, 's2', () => 10).combattants.find((k) => k.pnj === chef.id)!.nom).toBe('Grand Chef');
  });
  it('passe à Hostile une seule fois dans une partie commencée, sans écraser le choix du MJ', () => {
    const avec = (statut: 'inconnu' | 'mort'): Partie => ({ ...avecGroupe(), pnj: { [chef.id]: { statut, infos: {}, notes: 'n' } } });
    const r = reprendreStatutsPnj(avH, avec('inconnu'));
    expect(r.pnj[chef.id]).toMatchObject({ statut: 'hostile', notes: 'n' });
    expect(reprendreStatutsPnj(avH, r)).toBe(r);
    const remis = { ...r, pnj: { [chef.id]: { ...r.pnj[chef.id], statut: 'inconnu' as const } } };
    expect(reprendreStatutsPnj(avH, remis)).toBe(remis);
    expect(reprendreStatutsPnj(avH, avec('mort')).pnj[chef.id]).toMatchObject({ statut: 'hostile', situation: 'mort', connu: true });
  });
});

describe('image propre à un PNJ', () => {
  it('remplace celle du profil pour le combattant qui l’incarne, chez le MJ et chez les joueurs', () => {
    const m = { ...av.monstres[0], illustration: 'loup.webp', imagesArmes: { [av.monstres[0].actions[0]?.nom ?? 'Morsure']: 'loup-arme.webp' } };
    const pnj = { ...av.pnj[0], id: 'pnj-bete', illustration: 'bete.webp', cadrage: { x: 0.7, y: 0.4, taille: 0.3 } };
    const avB = { ...av, monstres: [m, ...av.monstres.slice(1)], pnj: [...av.pnj, pnj, { ...av.pnj[0], id: 'pnj-nu', illustration: undefined }] };
    const p = devoilee(avecGroupe());
    let c = ajouterCreature(preparerCombat(avB, p, 's2', () => 10), m, 'x');
    c = commencerCombat(majCombattant(ajouterCreature(c, m, 'y'), 'x', { cache: false, pnj: 'pnj-bete' }));
    const de = (id: string) => c.combattants.find((k) => k.id === id)!;
    expect(apparenceDe(avB, de('x'))).toMatchObject({ illustration: 'bete.webp', portrait: pnj.cadrage, pv: m.pv });
    expect(apparenceDe(avB, de('y'))?.illustration).toBe('loup.webp');
    expect(apparenceDe(avB, { ...de('y'), pnj: 'pnj-nu' })?.illustration).toBe('loup.webp');
    // Chez les joueurs, rien ne le trahit tant qu'ils ne l'ont pas reconnu : ni la liste, ni son pion.
    const vu = (combat: typeof c) => { const v = vueJoueurs(avB, { ...p, combat }); return { liste: v.ennemis!.find((e) => e.id === 'x')?.image, pion: v.pions.find((k) => k.id === 'x')?.visage, tout: JSON.stringify(v) }; };
    const inconnu = vu(majCombattant(c, 'x', { nomPropre: 'La Bête' }));
    expect(inconnu.liste).toBe('loup.webp');
    expect(inconnu.pion).toBeUndefined();
    expect(inconnu.tout).not.toContain('bete.webp');
    const reconnue = majCombattant(c, 'x', { nomPropre: 'La Bête', nom: 'La Bête', court: 'LB' });
    expect(vu(reconnue)).toMatchObject({ liste: 'bete.webp', pion: { image: 'bete.webp', cadrage: pnj.cadrage } });
    // Reconnu puis caché : plus rien n'est envoyé.
    expect(vu(majCombattant(reconnue, 'x', { cache: true })).tout).not.toContain('bete.webp');
    // Une créature ordinaire garde son code.
    expect(visageDuPion(avB, de('y'))).toBeUndefined();
  });
  it('laisse place, chez les joueurs seulement, à l’image détourée', () => {
    const m = { ...av.monstres[0], illustration: 'loup.jpg', imageJoueurs: 'loup-detoure.webp', imagesArmes: undefined };
    const pnj = { ...av.pnj[0], id: 'pnj-bete', illustration: 'bete.jpg', imageJoueurs: 'bete-detouree.webp' };
    const avB = { ...av, monstres: [m, ...av.monstres.slice(1)], pnj: [...av.pnj, pnj, { ...pnj, id: 'pnj-decor', imageJoueurs: undefined }] };
    const p = devoilee(avecGroupe());
    let c = commencerCombat(['x', 'y', 'z'].reduce((q, id) => ajouterCreature(q, m, id), preparerCombat(avB, p, 's2', () => 10)));
    const connu = { cache: false, nom: 'La Bête', nomPropre: 'La Bête' };
    c = majCombattant(c, 'x', { ...connu, pnj: 'pnj-bete' });
    c = majCombattant(c, 'y', { cache: false });
    c = majCombattant(c, 'z', { ...connu, pnj: 'pnj-decor' });
    const image = (id: string) => vueJoueurs(avB, { ...p, combat: c }).ennemis!.find((e) => e.id === id)?.image;
    // Un PNJ sans image détourée garde la sienne : jamais celle, détourée, de sa créature.
    expect([image('x'), image('y'), image('z')]).toEqual(['bete-detouree.webp', 'loup-detoure.webp', 'bete.jpg']);
    expect(apparenceDe(avB, c.combattants.find((k) => k.id === 'x')!)?.illustration).toBe('bete.jpg');
  });
});

describe('carte en image', () => {
  it('n’envoie l’image aux joueurs qu’une fois la scène révélée', () => {
    const avI = { ...av, cartes: [...av.cartes, { ...av.cartes[0], id: 'route', image: 'route.jpg', imageMJ: 'secret.jpg' }],
      scenes: av.scenes.map((s) => (s.id === 's2' ? { ...s, carte: 'route', zone: undefined } : s)) };
    const p: Partie = { ...avecGroupe(), ecran: { mode: 'carte', scene: 's2' } };
    expect(vueJoueurs(avI, p).image).toBeUndefined();
    const v = vueJoueurs(avI, { ...p, scenes: { ...p.scenes, s2: { statut: 'en-cours', revelee: true } } });
    expect(v.image).toBe('route.jpg');
    expect(JSON.stringify(v)).not.toContain('secret');
  });
});

describe('Repères de la carte de la région', () => {
  const sceneCombat = av.scenes.find((s) => s.creatures.length > 0)!;
  const avR = { ...av, carteRegion: 'region.jpg', reperesRegion: [{ id: 'r', libelle: 'Embuscade', x: 0.5, y: 0.5, apres: sceneCombat.id }] };
  const surRegion = (p: Partie): Partie => ({ ...p, ecran: { mode: 'region' } });
  it('apparaît une fois le combat terminé et disparaît si le combat est relancé', () => {
    let p = avecGroupe();
    expect(vueJoueurs(avR, surRegion(p)).reperes).toHaveLength(0);
    p = { ...p, combat: preparerCombat(avR, p, sceneCombat.id) };
    p = terminerCombat(avR, p, T);
    expect(p.scenes[sceneCombat.id].statut).toBe('videe');
    expect(vueJoueurs(avR, surRegion(p)).reperes.map((r) => r.libelle)).toEqual(['Embuscade']);
    p = { ...p, scenes: { ...p.scenes, [sceneCombat.id]: { ...p.scenes[sceneCombat.id], statut: 'en-cours' } } };
    expect(vueJoueurs(avR, surRegion(p)).reperes).toHaveLength(0);
  });
  it('avec desEnCours, apparaît dès que l’étape est en cours, le reste ensuite et garde son numéro', () => {
    const avT = { ...avR, reperesRegion: [{ ...avR.reperesRegion[0], apres: 'autre' }, { id: 't', libelle: 'Tanière', x: 0.4, y: 0.4, apres: 's2', desEnCours: true }] };
    const avec = (statut: 'non-visitee' | 'en-cours' | 'visitee' | 'videe'): Partie => { const p = avecGroupe(); return surRegion({ ...p, scenes: { ...p.scenes, s2: { statut, revelee: false } } }); };
    expect(vueJoueurs(avT, avec('non-visitee')).reperes).toHaveLength(0);
    for (const s of ['en-cours', 'visitee', 'videe'] as const) expect(vueJoueurs(avT, avec(s)).reperes).toEqual([{ id: 't', numero: 2, libelle: 'Tanière', x: 0.4, y: 0.4 }]);
  });
  it('avec une quête, apparaît à son attribution et reste une fois la quête close', () => {
    const avQ = { ...avR, reperesRegion: [avR.reperesRegion[0], { id: 'q', libelle: 'Arbrefoudre', x: 0.4, y: 0.4, quete: 'q-minerai' }] };
    const avec = (statut: 'inconnue' | 'connue' | 'en-cours' | 'terminee' | 'echouee'): Partie => { const p = avecGroupe(); return surRegion({ ...p, quetes: { ...p.quetes, 'q-minerai': statut } }); };
    for (const s of ['inconnue', 'connue'] as const) expect(vueJoueurs(avQ, avec(s)).reperes).toHaveLength(0);
    for (const s of ['en-cours', 'terminee', 'echouee'] as const) expect(vueJoueurs(avQ, avec(s)).reperes).toEqual([{ id: 'q', numero: 2, libelle: 'Arbrefoudre', x: 0.4, y: 0.4 }]);
  });
});

describe('Titre d’une étape sur l’écran des joueurs', () => {
  it('prend titreJoueurs s’il existe, sinon le titre du MJ', () => {
    const sceneCombat = av.scenes[0];
    const p: Partie = { ...creerPartie(av, 'x', T), sceneCourante: sceneCombat.id, ecran: { mode: 'illustration' } };
    expect(vueJoueurs(av, p).titre).toBe(sceneCombat.titre);
    const avT = { ...av, scenes: av.scenes.map((s) => (s.id === sceneCombat.id ? { ...s, titreJoueurs: 'La grotte' } : s)) };
    expect(vueJoueurs(avT, p).titre).toBe('La grotte');
  });
});

describe('Une seule scène en cours', () => {
  it('passe l’ancienne scène en cours à « visitée »', async () => {
    const { changerStatutScene, sceneEnCours } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    let p = changerStatutScene(creerPartie(av, 'x', T), a.id, 'en-cours');
    p = changerStatutScene(p, b2.id, 'en-cours');
    expect(p.scenes[a.id].statut).toBe('visitee');
    expect(sceneEnCours(p)).toBe(b2.id);
  });
  it('répare une ancienne partie avec plusieurs scènes en cours', async () => {
    const { uneSeuleEnCours } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    const p0 = creerPartie(av, 'x', T);
    const p = { ...p0, sceneCourante: b2.id, scenes: { ...p0.scenes, [a.id]: { statut: 'en-cours' as const, revelee: false }, [b2.id]: { statut: 'en-cours' as const, revelee: true } } };
    const r = uneSeuleEnCours(p);
    expect(r.scenes[b2.id].statut).toBe('en-cours');
    expect(r.scenes[a.id].statut).toBe('visitee');
  });
});

describe('Illustration montrée par son bouton', () => {
  it('changer d’étape ne touche pas à l’écran des joueurs ; le bouton montre l’image de l’étape, sinon la dernière du chapitre', () => {
    const [a, b2] = av.scenes;
    const avI = { ...av, scenes: av.scenes.map((s) => (s.id === a.id ? { ...s, illustration: 'a.jpg' } : { ...s, illustration: undefined, ...(s.id === b2.id && { carte: undefined, zone: undefined }) })) };
    const montrer = (q: Partie, id: string): Partie => ({ ...q, ecran: ecranEtape(avI, q, id) });
    let p = allerEtape(avI, creerPartie(avI, 'x', T), a.id);
    expect([p.sceneCourante, p.ecran, etapeAffichee(avI, p, a.id)]).toEqual([a.id, { mode: 'illustration', scene: 'intro' }, false]);
    p = montrer(p, a.id);
    expect([vueJoueurs(avI, p).image, etapeAffichee(avI, p, a.id)]).toEqual(['a.jpg', true]);
    p = allerEtape(avI, p, b2.id);
    expect([p.ecran.scene, etapeAffichee(avI, p, b2.id)]).toEqual([a.id, false]);
    p = montrer(p, b2.id);
    expect([p.ecran.illustrationDe, vueJoueurs(avI, p).image, etapeAffichee(avI, p, b2.id)]).toEqual([a.id, 'a.jpg', true]);
    expect(allerEtape(avI, { ...p, ecran: { mode: 'noir' } }, a.id).ecran.mode).toBe('noir');
  });
  it('un écran qui ne nomme pas son étape reste sur celle que les joueurs voyaient', () => {
    const [a, b2] = av.scenes;
    const p = { ...allerEtape(av, creerPartie(av, 'x', T), a.id), ecran: { mode: 'illustration' as const } };
    expect(allerEtape(av, p, b2.id).ecran).toEqual({ mode: 'illustration', scene: a.id });
  });
});

describe('Précédente / Suivante', () => {
  it('une étape terminée rouverte redevient terminée en la quittant, sans cacher son repère', async () => {
    const { allerEtape, changerStatutScene, estTerminee, passerEnCours } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    let p = changerStatutScene(passerEnCours(av, creerPartie(av, 'x', T), a.id), a.id, 'videe');
    p = allerEtape(av, p, b2.id);
    p = allerEtape(av, p, a.id); // retour en arrière
    expect(p.scenes[a.id].statut).toBe('en-cours');
    expect(estTerminee(p, a.id)).toBe(true);
    expect(p.scenes[b2.id].statut).toBe('visitee');
    p = allerEtape(av, p, b2.id);
    expect(p.scenes[a.id].statut).toBe('videe');
    // Remise manuelle sur « En cours » : n'est plus considérée comme terminée
    p = passerEnCours(av, p, a.id);
    expect(estTerminee(p, a.id)).toBe(false);
  });
});

describe('Suivante depuis l’introduction', () => {
  it('termine l’introduction, mais une scène quittée reste visitée', async () => {
    const { creerPartie, allerEtape, ordreEtapes } = await import('../../src/services/partie');
    let p = creerPartie(av, 'T');
    const [, s1, s2] = ordreEtapes(av);
    p = allerEtape(av, p, s1);
    expect(p.scenes.intro.statut).toBe('videe');
    p = allerEtape(av, p, s2);
    expect(p.scenes[s1].statut).toBe('visitee');
  });
});

describe('après le combat', () => {
  const fini = () => {
    const p = avecGroupe();
    let c = commencerCombat(preparerCombat(av, p, 's2', () => 10));
    c = { ...c, combattants: c.combattants.map((x) => ({ ...x, cache: false, cible: c.combattants[0].id })) };
    c = modifierPv(c, c.combattants.find((x) => x.camp === 'monstre')!.id, -99);
    return { c, p: devoilee(terminerCombat(av, { ...p, combat: c }, T)) };
  };
  it('laisse les pions en place, morts compris, chez le MJ et chez les joueurs', () => {
    const { c, p } = fini();
    expect(p.combat?.termine).toBe(true);
    expect(p.combat!.combattants.map((x) => [x.id, x.x, x.y, x.pv])).toEqual(c.combattants.map((x) => [x.id, x.x, x.y, x.pv]));
    expect(p.combat!.combattants.some((x) => x.cible)).toBe(false);
    const v = vueJoueurs(av, p);
    expect(v.pions).toHaveLength(c.combattants.length);
    expect(v.pions.some((x) => x.ko)).toBe(true);
    expect(v.ennemis ?? []).toHaveLength(0);
  });
  it('garde un bilan et ne se prépare plus, même une fois le plateau vidé', () => {
    const { p } = fini();
    expect(bilanDe(p, 's2')).toMatchObject({ tues: 1, monstres: 3 });
    expect(bilanDe(p, 's2')!.px).toBe(p.pxGroupe);
    const vide = viderPlateau(av, p);
    expect(ouvrirPreparation(av, vide, 's2')).toBe(vide);
    // Combat terminé avant les bilans : reconnu à ses PX.
    expect(bilanDe({ ...vide, bilans: undefined, pxGroupeDonnes: undefined, pxDonnes: { 'combat:s2': 30 } }, 's2')).toEqual({ parPj: 30, px: 60 });
    expect(bilanDe(avecGroupe(), 's2')).toBeUndefined();
  });
  it('le compte des créatures suit les renforts et les morts, plateau vidé ou non', () => {
    const { p } = fini();
    const m = av.scenes.find((x) => x.id === 's2')!.creatures[0].monstre;
    const compte = (q: Partie) => chasseDe(av, q, m).filter((x) => x.scene.id === 's2').map((x) => [x.prevus, x.tues]);
    const [[n, tues]] = compte(p);
    expect(compte(avecGroupe())).toEqual([[n, 0]]);
    expect(tues).toBe(1);
    const vide = viderPlateau(av, p);
    expect(compte(vide)).toEqual([[n, 1]]);
    const r = ouvrirRenforts(av, vide, 's2');
    const plus = { ...r, combat: ajouterCreature(r.combat!, av.monstres.find((x) => x.id === m)!, 'n1') };
    expect(compte(plus)).toEqual([[n + 1, 1]]);
    expect(compte(annulerPreparation(av, plus))).toEqual([[n, 1]]);
  });
  it('le tableau de chasse compte les morts par étape, pendant et après le combat', () => {
    const { p } = fini();
    const m = av.scenes.find((x) => x.id === 's2')!.creatures[0].monstre;
    const ici = (q: Partie, a = av) => chasseDe(a, q, m).find((c) => c.scene.id === 's2');
    const n = ici(avecGroupe())!.prevus;
    expect(ici(avecGroupe())).toMatchObject({ tues: 0 });
    expect(ici(p)).toMatchObject({ prevus: n, tues: 1 });
    expect(ici(viderPlateau(av, p))).toMatchObject({ prevus: n, tues: 1 });
    // Un ennemi compté vaincu mais encore debout (en fuite) n'est pas tué.
    const fuite = { ...p, combat: { ...p.combat!, combattants: p.combat!.combattants.map((x) => (x.camp === 'monstre' ? { ...x, pv: 1, compte: true } : x)) } };
    expect(ici(fuite)).toMatchObject({ tues: 0 });
    // Combat d'avant les plateaux gardés : on dit qu'on ne sait pas.
    expect(ici({ ...avecGroupe(), bilans: { s2: { px: 30, parPj: 15 } } })).toMatchObject({ perdu: true });
    // Un PNJ qui a ce profil compte avec les autres.
    const chef = { ...av, pnj: [...av.pnj, { ...av.pnj[0], id: 'chef', profil: m, pv: 9 }], scenes: av.scenes.map((s) => (s.id === 's2' ? { ...s, pnj: [...s.pnj, 'chef'] } : s)) };
    expect(ici(avecGroupe(), chef)).toMatchObject({ prevus: n + 1 });
  });
  it('les retire au combat suivant, ou quand le MJ vide le plateau', () => {
    const { p } = fini();
    expect(viderPlateau(av, p).combat).toBeNull();
    const autre = { ...av, scenes: [...av.scenes, { ...av.scenes.find((s) => s.id === 's2')!, id: 's9' }] };
    expect(ouvrirPreparation(autre, p, 's9').combat).toMatchObject({ scene: 's9', preparation: true });
    expect(ouvrirPreparation(autre, p, 's9').combat?.termine).toBeUndefined();
  });
});

describe('PX par monstres et événements', () => {
  it('garde un total de groupe juste quand le nombre de personnages change', () => {
    const evt = { ...av, evenements: [{ id: 'e', libelle: 'Collet évité', detail: '', effets: [{ type: 'px' as const, montant: 10 }] }] };
    let p = realiserEvenement(evt, avecGroupe(), 'e', T);
    expect([p.px, totalPx(p)]).toEqual([10, 20]);
    p = { ...p, personnages: [...p.personnages, { ...p.personnages[0], id: 'nouveau' }] };
    expect(totalPx(p)).toBe(20);
    p = annulerEvenement(evt, p, 'e', T);
    expect([p.px, totalPx(p)]).toEqual([0, 0]);
    // Ancienne partie : estimation, puis retenue.
    const ancienne = retenirPxGroupe({ ...avecGroupe(), px: 50, pxGroupe: undefined });
    expect(totalPx({ ...ancienne, personnages: [] })).toBe(100);
  });
  it('des renforts rouvrent un combat terminé : morts et PX déjà donnés ne recomptent pas', () => {
    const p = avecGroupe();
    let c = commencerCombat(preparerCombat(av, p, 's2', () => 10));
    const [m1, m2, m3] = c.combattants.filter((x) => x.camp === 'monstre').map((x) => x.id);
    c = modifierPv(modifierPv(c, m1, -99), 'c-a', -4);
    // m2 a fui, le MJ le compte quand même.
    let r = terminerCombat(av, { ...p, combat: c }, T, { ids: [m1, m2], parPj: 25, groupe: 50 });
    r = ouvrirRenforts(av, viderPlateau(av, r), 's2');
    expect(r.combat).toMatchObject({ preparation: true, renforts: true, round: 1 });
    expect(r.combat!.termine).toBeUndefined();
    expect(modifierPv(r.combat!, m1, 5).combattants.find((x) => x.id === m1)!.pv).toBe(0);
    expect(r.combat!.combattants.find((x) => x.id === 'c-a')).toMatchObject({ pv: 6, init: 0 });
    expect(propositionPx(av, r).monstres.map((m) => m.id)).toEqual([m3]);
    // Une carte déjà montrée aux joueurs le reste, avec ses pions visibles.
    const montree = ouvrirRenforts(av, { ...annulerPreparation(av, r), ecran: { mode: 'carte', scene: 's2' } }, 's2');
    expect(vueJoueurs(av, montree).pions.some((x) => x.id === 'c-a')).toBe(true);
    // Annuler rend le plateau terminé.
    expect(annulerPreparation(av, r).combat).toMatchObject({ termine: true });
    let k = ajouterCreature(ajouterCreature(r.combat!, av.monstres[0], 'n1', undefined, 10), av.monstres[0], 'n2', undefined, 10);
    expect(new Set(k.combattants.map((x) => `${x.x},${x.y}`)).size).toBe(k.combattants.length);
    k = modifierPv(commencerCombat(k), 'n1', -99);
    const px = av.monstres[0].px;
    r = terminerCombat(av, { ...r, combat: k }, T);
    expect(bilanDe(r, 's2')).toMatchObject({ tues: 2, monstres: 5, px: 50 + px, parPj: 25 + Math.floor(px / 2) });
    expect(r.pxGroupe).toBe(50 + px);
  });
  it('un événement donne ses PX une fois et les retire quand on le décoche', async () => {
    const avE = { ...av, evenements: [{ id: 'e', libelle: 'Collet évité', detail: '', effets: [{ type: 'px' as const, montant: 10 }] }] };
    let p = realiserEvenement(avE, avecGroupe(), 'e', T);
    expect(p.px).toBe(10);
    p = annulerEvenement(avE, p, 'e', T);
    expect(p.px).toBe(0);
    p = realiserEvenement(avE, p, 'e', T);
    expect(p.px).toBe(10);
  });
});

describe('zoom de la carte du MJ', () => {
  const carte = { largeur: 1000, hauteur: 600, taillecase: 25 };
  const taille: [number, number] = [800, 600];
  const depart = vueDuCadre(undefined, carte, taille);
  const sous = (v: typeof depart, x: number, y: number) => { const c = cadreDeVue(v, taille); return [c[0] + x / v.echelle, c[1] + y / v.echelle]; };

  it('garde sous le curseur le même point de la carte', () => {
    const avant = sous(depart, 200, 350);
    const apres = sous(zoomer(depart, 2, [200, 350], taille, carte, depart), 200, 350);
    expect(apres[0]).toBeCloseTo(avant[0]); expect(apres[1]).toBeCloseTo(avant[1]);
  });
  it('va de la carte entière à une case de 200 pixels', () => {
    expect(zoomer(depart, 0.01, [0, 0], taille, carte, depart).echelle).toBeCloseTo(0.8);
    expect(zoomer(depart, 1000, [400, 300], taille, carte, depart).echelle * carte.taillecase).toBeCloseTo(200);
  });
  it('glisse avec la souris sans jamais perdre la carte', () => {
    expect(glisser(depart, 80, 0, carte).x).toBeCloseTo(400);
    expect(glisser(depart, 99999, -99999, carte)).toMatchObject({ x: 0, y: 600 });
  });
});

describe("retirer le plateau de l'écran des joueurs", () => {
  it("revient à l'illustration de la scène du combat", () => {
    const p = { ...avecGroupe(), ecran: { mode: 'carte' as const, scene: av.scenes[0].id } };
    const e = ecranPour(av, p, 'illustration', av.scenes[0].id);
    expect(e).toMatchObject({ mode: 'illustration', scene: av.scenes[0].id });
  });
});

describe('tir à distance', () => {
  const carte = { taillecase: 25, caseMetres: 1.5 };
  const arc = { nom: 'Arc court', texte: '', attaque: { toucher: '+4', degats: '5', detail: '', genre: 'À distance', portee: '24 / 96 m' } };
  const epee = { nom: 'Épée', texte: '', attaque: { toucher: '+4', degats: '5', detail: '', genre: 'Corps à corps', portee: '1,50 m' } };
  const avTir = { ...av, monstres: [{ ...av.monstres[0], id: 'tireur', actions: [epee, arc] }] };
  const pion = (id: string, camp: Combattant['camp'], cases: number, plus: Partial<Combattant> = {}): Combattant =>
    ({ id, nom: id, court: id, camp, ref: 'tireur', init: 1, pv: 5, pvMax: 5, ca: 12, etats: [], cache: false, x: cases * 25, y: 0, ...plus } as Combattant);
  const T1 = pion('T1', 'monstre', 0, { arme: 'Arc court' });
  const combat = (...l: Combattant[]) => ({ scene: 's', round: 1, actif: 0, combattants: l } as unknown as Combat);

  it("ne concerne que l'arme à distance choisie", () => {
    expect(tirDe(avTir, [], T1)).toEqual({ arme: 'Arc court', normale: 24, longue: 96 });
    expect(tirDe(avTir, [], { ...T1, arme: 'Épée' })).toBeUndefined();
  });
  it('retient les ennemis debout dans la portée normale, 24 m étant 16 cases', () => {
    const c = combat(T1, pion('pres', 'pj', 16), pion('loin', 'pj', 17), pion('ko', 'pj', 5, { pv: 0 }), pion('allie', 'monstre', 5), pion('cache', 'pj', 5, { cache: true }));
    expect(ciblesNettes(c, T1, tirDe(avTir, [], T1)!, carte)).toEqual(['pres']);
    expect(effetSurJet(avTir, [], c, T1, c.combattants[1], carte)).toBeUndefined();
    expect(effetSurJet(avTir, [], c, T1, c.combattants[2], carte)).toContain('Désavantage');
    expect(effetSurJet(avTir, [], c, T1, pion('x', 'pj', 65), carte)).toContain('Hors de portée');
  });
  it('un ennemi au contact gêne tous les tirs, sauf caché ou incapable d’agir', () => {
    const proche = pion('proche', 'pj', 1, { y: 25 });
    const c = combat(T1, proche, pion('pres', 'pj', 10));
    expect(ciblesNettes(c, T1, tirDe(avTir, [], T1)!, carte)).toEqual([]);
    expect(effetSurJet(avTir, [], c, T1, c.combattants[2], carte)).toContain('contact');
    expect(geneur(combat(T1, { ...proche, etats: ['Paralysé'] }), T1, carte)).toBeUndefined();
    expect(geneur(c, { ...T1, cache: true }, carte)).toBeUndefined();
  });
  it('un personnage tire à la portée de sa fiche, et se bat au corps à corps contre un voisin', () => {
    const fiches = [{ ...avecGroupe().personnages[0], porteeTir: 9 }, avecGroupe().personnages[1]];
    const aria = pion('Aria', 'pj', 0, { ref: 'a' });
    const c = combat(aria, pion('voisin', 'monstre', 1), pion('loin', 'monstre', 7));
    expect(tirDe(avTir, fiches, aria)).toEqual({ arme: 'Tir', normale: 9 });
    expect(tirDe(avTir, fiches, { ...aria, ref: 'b' })).toBeUndefined();
    expect(effetSurJet(avTir, fiches, c, aria, c.combattants[1], carte)).toBeUndefined();
    expect(effetSurJet(avTir, fiches, c, aria, c.combattants[2], carte)).toContain('contact');
    expect(effetSurJet(avTir, fiches, combat(aria, c.combattants[2]), aria, c.combattants[2], carte)).toContain('au-delà de 9 m');
  });
  it('avantage du tireur caché et désavantage de la distance s’annulent', () => {
    const c = combat({ ...T1, cache: true }, pion('loin', 'pj', 20));
    expect(effetSurJet(avTir, [], c, c.combattants[0], c.combattants[1], carte)).toContain('Jet normal');
  });
});

describe('Carte des joueurs : une étape se révèle quand le groupe y entre', () => {
  it('révèle l’étape en cours et la garde ensuite, « Non visitée » la cache', async () => {
    const { allerEtape, changerStatutScene, estRevelee } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    let p = creerPartie(av, 'x', T);
    expect(estRevelee(p, a.id)).toBe(false);
    p = allerEtape(av, p, a.id);
    expect(estRevelee(p, a.id)).toBe(true);
    expect(estRevelee(p, b2.id)).toBe(false);
    p = allerEtape(av, p, b2.id);
    expect(estRevelee(p, a.id)).toBe(true);
    expect(estRevelee(changerStatutScene(p, b2.id, 'non-visitee'), b2.id)).toBe(false);
    // Partie commencée avant cette règle : l'étape en cours n'avait pas été révélée à la main.
    expect(estRevelee({ ...p, scenes: { ...p.scenes, [a.id]: { statut: 'en-cours', revelee: false } } }, a.id)).toBe(true);
  });
});

describe("préparer un combat n'affiche pas le plateau aux joueurs", () => {
  const id = av.scenes.find((s) => s.carte)!.id;
  it("garde l'écran choisi par le MJ, jusque dans le combat", () => {
    let p = ouvrirPreparation(av, avecGroupe(), id);
    expect(p.ecran.mode).toBe('illustration');
    p = ouvrirPreparation(av, { ...p, ecran: { mode: 'noir', scene: id }, combat: null }, id);
    expect(p.ecran.mode).toBe('noir');
    p = { ...p, combat: commencerCombat(p.combat!) };
    expect(vueJoueurs(av, p).pions).toEqual([]);
  });
  it("garde la carte à zones déjà montrée, avec le groupe seul", () => {
    const p = ouvrirPreparation(av, devoilee(avecGroupe()), id);
    expect(p.ecran).toEqual({ mode: 'carte', scene: id });
    expect(vueJoueurs(av, p).pions.every((x) => x.camp === 'pj')).toBe(true);
  });
  it("garde aussi une carte sans zones, mais remplace celle d'une autre étape", () => {
    const sans = { ...av, scenes: av.scenes.map((s) => ({ ...s, zone: undefined })) };
    const p = ouvrirPreparation(sans, { ...avecGroupe(), ecran: { mode: 'carte', scene: id } }, id);
    expect(p.ecran.mode).toBe('carte');
    expect(vueJoueurs(sans, p).pions.every((x) => x.camp === 'pj')).toBe(true);
    const autre = { ...av, scenes: av.scenes.map((s) => (s.id === 's2' ? { ...s, zone: undefined, carte: undefined } : s)) };
    expect(ouvrirPreparation(autre, { ...avecGroupe(), ecran: { mode: 'carte', scene: 's1' } }, 's2').ecran.mode).toBe('illustration');
  });
});

describe('exploration du plateau', () => {
  const carte = (p: Partie, scene = 's1'): Partie => ({ ...p, ecran: { mode: 'carte', scene } });
  const zones = (p: Partie) => vueJoueurs(av, p).carte?.zones.map((z) => z.id);
  const place = (c: Combat | null | undefined, id: string) => { const x = c?.combattants.find((k) => k.id === id); return x && [x.x, x.y]; };
  const depart = () => ouvrirPlateau(av, allerEtape(av, avecGroupe(), 's1'), 's1');

  it('dévoile seule la première zone, puis uniquement par le bouton', () => {
    let p = carte(depart());
    expect(zones(p)).toEqual(['s1']);
    p = allerEtape(av, p, 's2');
    expect(zones(p)).toEqual(['s1']);
    expect(p.ecran).toEqual({ mode: 'carte', scene: 's2' }); // la carte reste à l'écran
    p = ouvrirPreparation(av, p, 's2');
    expect(zones(p)).toEqual(['s1']);
    p = revelerScene(p, 's2', true);
    expect(zones(p)).toEqual(['s1', 's2']);
    expect(zones(revelerScene(p, 's2', false))).toEqual(['s1']);
    // Recachée à la main, la première zone ne revient pas toute seule.
    expect(zones(allerEtape(av, revelerScene(p, 's1', false), 's1'))).toEqual(['s2']);
  });
  it('montre le groupe seul, même dans une zone noire', () => {
    const p = deplacerPion(av, carte(depart()), 's1', 'c-a', 150, 50);
    const v = vueJoueurs(av, p);
    expect(v.pions.map((x) => [x.id, x.camp])).toEqual([['c-a', 'pj'], ['c-b', 'pj']]);
    expect(v.pions[0]).toMatchObject({ x: 150, y: 50 });
    expect(v.ennemis).toBeUndefined();
    expect(zones(p)).toEqual(['s1']);
  });
  it('garde les pions en place au début et à la fin du combat, sans poser un ennemi dessus', () => {
    const libre = preparerCombat(av, avecGroupe(), 's2', () => 10).combattants.find((x) => x.camp === 'monstre')!;
    let p = deplacerPion(av, depart(), 's1', 'c-a', libre.x, libre.y);
    p = ouvrirPreparation(av, p, 's2');
    expect(place(p.combat, 'c-a')).toEqual([libre.x, libre.y]);
    expect(p.combat!.combattants.filter((x) => x.x === libre.x && x.y === libre.y)).toHaveLength(1);
    expect(place(annulerPreparation(av, p).combat, 'c-a')).toBeUndefined();
    p = terminerCombat(av, { ...p, combat: majCombattant(commencerCombat(p.combat!), 'c-a', { x: 130, y: 70 }) }, T);
    p = deplacerPion(av, ouvrirPlateau(av, p, 's1'), 's1', 'c-b', 50, 50);
    expect(place(explorationDe(av, p, 's1'), 'c-a')).toEqual([130, 70]);
    p = viderPlateau(av, p);
    expect(explorationDe(av, p, 's1').combattants.map((x) => [x.id, x.x, x.y])).toEqual([['c-a', 130, 70], ['c-b', 50, 50]]);
    // Renforts, puis annulation : le groupe reste là où il est arrivé entre-temps.
    p = ouvrirRenforts(av, deplacerPion(av, p, 's1', 'c-a', 30, 30), 's2');
    expect(place(p.combat, 'c-a')).toEqual([30, 30]);
    expect(place(annulerPreparation(av, p).combat, 'c-a')).toEqual([30, 30]);
  });
  it('ouvre le plateau en plein combat et y revient sans rien perdre', () => {
    let p = ouvrirPreparation(av, depart(), 's2');
    p = { ...p, combat: { ...tourSuivant(commencerCombat(p.combat!)), round: 3 }, sceneCourante: 's1' };
    const ouvert = ouvrirPlateau(av, p, 's2');
    expect(ouvert).toBe(p);
    const bouge = deplacerPion(av, revelerScene(ouvert, 's2', true), 's1', 'c-a', 50, 50);
    expect(bouge.combat).toMatchObject({ round: 3, actif: p.combat!.actif });
    expect(bouge.combat!.combattants.map((x) => x.id)).toEqual(p.combat!.combattants.map((x) => x.id));
    expect(place(bouge.combat, 'c-a')).toEqual([50, 50]);
    expect(vueJoueurs(av, carte(bouge)).pions.every((x) => x.camp === 'pj')).toBe(true); // ennemis toujours cachés
  });
  it('montre toujours tout le groupe, à sa dernière place sur chaque carte', () => {
    const deux = { ...av, cartes: [...av.cartes, { ...av.cartes[0], id: 'bois' }], scenes: [...av.scenes, { ...av.scenes[1], id: 'b', carte: 'bois', zone: undefined }] };
    const ids = (p: Partie, s: string) => explorationDe(deux, p, s).combattants.filter((x) => x.camp === 'pj').map((x) => x.id).sort();
    const nouveau = (p: Partie, id: string): Partie => ({ ...p, personnages: [...p.personnages, { ...p.personnages[0], id }] });
    let p = deplacerPion(deux, depart(), 's1', 'c-a', 30, 30);
    // Combat sur l'autre carte, puis retour : chaque carte a gardé ses places.
    p = ouvrirPreparation(deux, p, 'b');
    p = terminerCombat(deux, { ...p, combat: majCombattant(commencerCombat(p.combat!), 'c-a', { x: 170, y: 90 }) }, T);
    p = ouvrirPlateau(deux, p, 's1');
    expect(place(explorationDe(deux, p, 's1'), 'c-a')).toEqual([30, 30]);
    p = ouvrirPlateau(deux, p, 'b');
    expect(place(explorationDe(deux, p, 'b'), 'c-a')).toEqual([170, 90]);
    // Personnage créé après un combat terminé, resté sur la carte.
    p = terminerCombat(deux, { ...p, combat: commencerCombat(preparerCombat(deux, p, 's2')) }, T);
    p = basculerPresence(nouveau(p, 'n'), 'n');
    expect(ids(p, 's2')).toEqual(['c-a', 'c-b']);
    p = ouvrirPlateau(deux, p, 's2');
    expect(ids(p, 's2')).toEqual(['c-a', 'c-b', 'c-n']);
    const c = explorationDe(deux, p, 's2').combattants;
    expect(new Set(c.map((x) => `${x.x},${x.y}`)).size).toBe(c.length);
    // Les présents notés ont tous été retirés de la partie : les personnages restants sont là quand même.
    const seul: Partie = { ...avecGroupe(), personnages: [{ ...avecGroupe().personnages[0], id: 'z' }] };
    expect(ids(ouvrirPlateau(deux, seul, 's1'), 's1')).toEqual(['c-z']);
    // Combat en cours lancé sans aucun personnage : le tour ne change pas.
    const vide = commencerCombat(preparerCombat(deux, { ...avecGroupe(), personnages: [] }, 's2'));
    const ouvert = ouvrirPlateau(deux, { ...avecGroupe(), combat: vide }, 's2');
    expect(ids(ouvert, 's2')).toEqual(['c-a', 'c-b']);
    expect(ouvert.combat!.combattants[ouvert.combat!.actif].id).toBe(vide.combattants[vide.actif].id);
  });
  it('reprend les places d’une ancienne partie', () => {
    const c = majCombattant(commencerCombat(preparerCombat(av, avecGroupe(), 's2')), 'c-a', { x: 130, y: 70 });
    const base = { ...avecGroupe(), bilans: { s2: { px: 0, parPj: 0, plateau: { ...c, termine: true } } } };
    expect(place(explorationDe(av, reprendrePositions(av, base), 's1'), 'c-a')).toEqual([130, 70]);
    const p37 = { ...base, plateau: { scene: 's1', pions: { 'c-a': { x: 50, y: 50 } } } } as Partie;
    expect(place(explorationDe(av, reprendrePositions(av, p37), 's1'), 'c-a')).toEqual([50, 50]);
  });
  it('sert aussi une carte sans zones, avec ses objets déplacés', () => {
    const decor = { id: 'd', nom: 'Charrette', image: 'c.webp', position: [50, 50] as [number, number], largeur: 20, hauteur: 10, angle: 0 };
    const sans = { ...av, scenes: av.scenes.map((s) => ({ ...s, zone: undefined, decors: [decor] })) };
    let p = ouvrirPlateau(sans, allerEtape(sans, avecGroupe(), 's2'), 's2');
    p = deplacerPion(sans, deplacerDecor(p, 's2', 'd', { x: 90, y: 90, angle: 15 }), 's2', 'c-a', 30, 30);
    expect(p.ecran.mode).toBe('illustration'); // rien ne s'affiche tout seul
    expect(vueJoueurs(sans, { ...p, ecran: { mode: 'carte', scene: 's2' } })).toMatchObject({ pions: [{ x: 30, y: 30 }, {}], decors: [{ x: 90, y: 90 }] });
    p = ouvrirPreparation(sans, p, 's2');
    expect(place(p.combat, 'c-a')).toEqual([30, 30]);
    expect(decorsDe(sans, p, 's2')[0]).toMatchObject({ x: 90, y: 90, angle: 15 });
  });
  it('place un personnage arrivé en cours de route à côté des autres', () => {
    let p = depart();
    p = { ...p, positions: { cave: { 'c-a': { x: 50, y: 50 } } } };
    expect(place(explorationDe(av, p, 's1'), 'c-b')).toEqual([30, 50]);
  });
  it('donne une case à chacun au premier placement, même avec plus de personnages que de places prévues', () => {
    // 8.5 × 52.7 et 447.95 : la même case, à un arrondi près.
    const pas = 52.7, positions = [[447.95, 447.95], [500.65, 447.95]] as [number, number][];
    const serre = { ...av, cartes: av.cartes.map((c) => ({ ...c, taillecase: pas })),
      scenes: av.scenes.map((s) => (s.id === 's1' ? { ...s, zone: [[422, 422], [580, 422], [580, 527], [422, 527]] as [number, number][], positionsGroupe: positions } : s)) };
    const base = avecGroupe();
    const p = { ...base, personnages: [1, 2, 3, 4, 5, 6].map((n) => ({ ...base.personnages[0], id: `p${n}` })), seances: base.seances.map((s) => ({ ...s, presents: [] })) };
    const c = explorationDe(serre, p, 's1').combattants;
    expect(c).toHaveLength(6);
    expect(new Set(c.map((x) => `${Math.floor(x.x / pas)},${Math.floor(x.y / pas)}`)).size).toBe(6);
  });
  it('reprend une ancienne partie sans rien recacher', () => {
    const { zonesParBouton: _z, ...p } = carte(avecGroupe());
    const ancienne: Partie = { ...p, scenes: { ...p.scenes, s1: { statut: 'en-cours', revelee: false } } };
    expect(zones(reprendreZones(ancienne))).toEqual(['s1']);
    const neuve = revelerScene(allerEtape(av, avecGroupe(), 's1'), 's1', false);
    expect(reprendreZones(neuve)).toBe(neuve);
  });
});

describe('centrer une zone chez les joueurs', () => {
  const deux = () => centrerZone(devoilee(revelerScene(allerEtape(av, avecGroupe(), 's1'), 's1', true)), 's1');
  it('ne désigne jamais une zone cachée', () => {
    expect(vueJoueurs(av, deux()).centre).toBe('s1');
    const p = centrerZone(revelerScene(devoilee(avecGroupe()), 's1', false), 's1');
    expect(vueJoueurs(av, p).centre).toBeUndefined();
    expect(JSON.stringify(vueJoueurs(av, p))).not.toContain('"s1"');
  });
  it('un second appui, ou recacher la zone, rend toute la carte', () => {
    expect(vueJoueurs(av, centrerZone(deux(), undefined)).centre).toBeUndefined();
    const p = revelerScene(revelerScene(deux(), 's1', false), 's1', true);
    expect(vueJoueurs(av, p).centre).toBeUndefined();
    expect(revelerScene(deux(), 's2', false).ecran.centre).toBe('s1'); // une autre zone : rien ne bouge
  });
  it('reste en changeant d’étape, en préparant et en terminant un combat', () => {
    let p = allerEtape(av, deux(), 's2');
    expect(p.ecran).toEqual({ mode: 'carte', scene: 's2', centre: 's1' });
    p = ouvrirPreparation(av, p, 's2');
    expect(p.ecran.centre).toBe('s1');
    p = terminerCombat(av, { ...p, combat: commencerCombat(p.combat!) }, T);
    expect(p.ecran.centre).toBe('s1');
  });
  it('s’efface avec tout autre choix d’écran', () => {
    expect(ecranPour(av, deux(), 'illustration').centre).toBeUndefined();
    expect(ecranPour(av, deux(), 'carte').centre).toBeUndefined();
  });
});

describe('repères des cases', () => {
  const carte = { largeur: 600, hauteur: 400, taillecase: 25 };
  it('nomme les lignes de A à Z, puis AA', () => {
    expect([0, 25, 26, 27, 52].map(lettres)).toEqual(['A', 'Z', 'AA', 'AB', 'BA']);
  });
  it('gradue toute la carte, au milieu des cases', () => {
    const g = graduations(carte, undefined, [1200, 800], 10);
    expect(g.colonnes).toHaveLength(24); expect(g.lignes).toHaveLength(16);
    expect(g.colonnes[0]).toEqual({ rang: 0, position: 25 });
  });
  it("garde le même nom de case dans un cadrage partiel, et suit le bord de la carte s'il est visible", () => {
    const g = graduations(carte, [100, 50, 200, 100], [800, 400], 10);
    expect(g.colonnes[0]).toEqual({ rang: 4, position: 50 });
    expect(g.lignes[0].rang).toBe(2);
    expect(g.bord).toEqual({ gauche: 0, droite: 800, haut: 0, bas: 400 });
    expect(graduations(carte, undefined, [1000, 400], 10).bord).toEqual({ gauche: 200, droite: 800, haut: 0, bas: 400 });
  });
  it('ne gradue que la partie montrée, sans renommer les cases', () => {
    const etendue = etendueDes([[110, 60], [190, 140]], carte);
    expect(etendue).toEqual([100, 50, 200, 150]);
    const g = graduations(carte, undefined, [600, 400], 10, etendue);
    expect(g.colonnes.map((c) => c.rang)).toEqual([4, 5, 6, 7]);
    expect(g.bord).toEqual({ gauche: 100, droite: 200, haut: 50, bas: 150 });
  });
  it('espace les repères quand les cases sont trop petites', () => {
    expect(graduations(carte, undefined, [300, 200], 17).colonnes.map((c) => c.rang).slice(0, 3)).toEqual([0, 2, 4]);
  });
});

describe('flèche vers la cible', () => {
  const a = { x: 0, y: 0 }, b = { x: 100, y: 0 };
  it('va du bord de l’attaquant au bord de la cible, sans couvrir son contour', () => {
    const f = flecheVers(a, b, 10, 5, false)!;
    expect(f.debut).toEqual([10, 0]);
    expect(f.pointe[0]).toEqual([85, 0]);
  });
  it('sépare les deux sens quand ils se visent', () => {
    const aller = flecheVers(a, b, 10, 5, true)!, retour = flecheVers(b, a, 10, 5, true)!;
    expect(aller.pointe[0][1]).toBeCloseTo(4.2);
    expect(retour.pointe[0][1]).toBeCloseTo(-4.2);
    expect(aller.pointe[0][0]).toBeGreaterThan(retour.pointe[0][0]);
  });
  it('ne pose pas sa pointe sur un autre pion collé devant la cible', () => {
    const f = flecheVers(a, b, 10, 5, false, [{ x: 79, y: 0 }])!;
    expect(f.pointe[0][0]).toBeCloseTo(92.6);
  });
  it('touche la cible au contact, et disparaît si les pions sont superposés', () => {
    const f = flecheVers(a, { x: 21, y: 0 }, 10, 5, false)!;
    expect(f.pointe[0][0]).toBeCloseTo(13.6);
    expect(flecheVers(a, { x: 2, y: 0 }, 10, 5, false)).toBeNull();
  });
});

describe("cadre de l'écran des joueurs", () => {
  const zone = (x: number) => ({ id: `z${x}`, points: [[x, 0], [x + 100, 0], [x + 100, 100], [x, 100]] as [number, number][] });
  const carte = { zones: [zone(0), zone(100)], taillecase: 10 };
  const vue = (image?: string) => ({ image, carte, pions: [{ x: 50, y: 50 }] }) as unknown as Parameters<typeof cadreJoueurs>[0];
  it('montre en combat toutes les zones dévoilées, même sans pion visible dedans', () => {
    const [x, , l] = cadreJoueurs(vue('carte.jpg'), 0.1)!;
    expect(x).toBeLessThanOrEqual(0);
    expect(x + l).toBeGreaterThanOrEqual(200);
  });
  it('agrandit la zone centrée, et elle seule', () => {
    expect(cadreJoueurs({ ...vue('carte.jpg'), centre: 'z100' }, 1)).toEqual([90, -10, 120, 120]);
    expect(cadreJoueurs({ ...vue('carte.jpg'), centre: 'inconnue' }, 1)).toEqual(cadreJoueurs(vue('carte.jpg'), 1));
  });
  it('reste autour des pions en combat sur une carte sans illustration', () => {
    expect(cadreJoueurs(vue(), 1)).toEqual([-10, -10, 120, 120]);
  });
});

describe("titre de l'écran des joueurs", () => {
  it('est le nom de la carte affichée, pas celui du groupe de zones du MJ', () => {
    const renommee = { ...av, cartes: av.cartes.map((c) => ({ ...c, titre: 'La grotte' })) };
    const p = avecGroupe();
    expect(vueJoueurs(renommee, { ...p, ecran: { mode: 'carte', scene: 's1' } }).titre).toBe('La grotte');
    expect(vueJoueurs(renommee, { ...p, ecran: { mode: 'illustration', scene: 's1' } }).titre).toBe('L’escalier');
  });
});
