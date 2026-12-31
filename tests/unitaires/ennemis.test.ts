import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { annulerPreparation, chasseDe, commencerCombat, enAttente, lettreDe, majCombattant, modifierPv, ouvrirPreparation, ouvrirRenforts, retirerEnnemis, sortirDuCombat, terminerCombat, viderPlateau } from '../../src/services/combat';
import { vueJoueurs } from '../../src/services/diffusion';
import { coderVus, faireVenir, poserEnnemi, remettreSurLaCarte, reprendreEnnemis, retirerDeLaCarte, retires } from '../../src/services/ennemis';
import { deplacerPion, ouvrirPlateau } from '../../src/services/exploration';
import { creerPartie, revelerScene } from '../../src/services/partie';

const base = Aventure.parse(demo);
const rat = base.monstres[0].id;
// Deux zones habitées : deux rats dans l'escalier, trois dans le nid.
const av: Aventure = { ...base, scenes: base.scenes.map((s) => (s.id === 's1' ? { ...s, creatures: [{ monstre: rat, nombre: 2 }] } : s)) } as Aventure;
const T = 1_000_000;
const neuve = (): Partie => reprendreEnnemis(av, { ...creerPartie(av, 'Test', T), personnages: [
  { id: 'a', joueurId: 'j1', nom: 'Aria', classe: '', pvMax: 10, ca: 14, perception: 12, niveau: 1, objectif: '', notes: '' },
] });
const monstres = (p: Partie) => p.combat!.combattants.filter((c) => c.camp === 'monstre');
const ici = (p: Partie, zone: string) => enAttente(av, p, 's1').filter((e) => e.ici === zone).map((e) => e.pion.id);
const lancer = (p: Partie, scene: string): Partie => { const r = ouvrirPreparation(av, p, scene); return { ...r, combat: commencerCombat(r.combat!) }; };
const tuer = (p: Partie, id: string): Partie => ({ ...p, combat: modifierPv(p.combat!, id, -99) });
const montrer = (p: Partie, id: string): Partie => coderVus(av, { ...p, combat: majCombattant(p.combat!, id, { cache: false }) });
const [A, B] = [`s1/c-${rat}-1`, `s1/c-${rat}-2`];

describe('ennemis de toute la carte', () => {
  it('montre ceux de chaque zone, avec des codes distincts et sans numéro, jamais aux joueurs', () => {
    const p = ouvrirPlateau(av, neuve(), 's1');
    expect(ici(p, 's1')).toHaveLength(2);
    expect(ici(p, 's2')).toHaveLength(3);
    const codes = enAttente(av, p, 's2').map((e) => e.pion.court);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.join('')).not.toMatch(/\d/);
    const vue = vueJoueurs(av, { ...revelerScene(revelerScene(p, 's1', true), 's2', true), ecran: { mode: 'carte', scene: 's1' } });
    expect(vue.pions.every((x) => x.camp === 'pj')).toBe(true);
  });
  it('un ennemi déplacé avant le combat se bat dans la zone où il se trouve', () => {
    const p = deplacerPion(av, neuve(), 's1', A, 150, 90);
    expect(ici(p, 's1')).toEqual([B]);
    expect(monstres(ouvrirPreparation(av, p, 's2')).map((c) => c.id)).toContain(A);
    expect(monstres(ouvrirPreparation(av, p, 's1')).map((c) => c.id)).toEqual([B]);
  });
  it('« Faire venir » ajoute à l’initiative là où il est, caché, sans changer le tour', () => {
    const p = lancer(neuve(), 's2');
    const avant = enAttente(av, p, 's2').find((e) => e.pion.id === A)!.pion;
    const r = faireVenir(av, p, [A]);
    const venu = r.combat!.combattants.find((c) => c.id === A)!;
    expect(venu).toMatchObject({ x: avant.x, y: avant.y, cache: true });
    expect(venu.init).toBe(monstres(p)[0].init);
    expect(r.combat!.combattants[r.combat!.actif].id).toBe(p.combat!.combattants[p.combat!.actif].id);
    expect(enAttente(av, r, 's2').map((e) => e.pion.id)).toEqual([B]);
    expect(faireVenir(av, r, [A])).toBe(r);
  });
  it('posé dans la zone du combat, il y entre ; ailleurs, il attend', () => {
    const p = lancer(neuve(), 's2');
    const loin = deplacerPion(av, p, 's2', A, 30, 90);
    expect(poserEnnemi(av, loin, A, 's1')).toBe(loin);
    const r = poserEnnemi(av, deplacerPion(av, p, 's2', A, 150, 90), A, 's1');
    expect(r.combat!.combattants.find((c) => c.id === A)).toMatchObject({ x: 150, y: 90, cache: true });
    expect(r.combat!.combattants[r.combat!.actif].id).toBe(p.combat!.combattants[p.combat!.actif].id);
    // Sorti du combat par le MJ : le déplacer dans la zone ne l'y ramène pas.
    const sorti = deplacerPion(av, sortirDuCombat(r, A), 's2', A, 170, 90);
    expect(poserEnnemi(av, sorti, A, 's2')).toBe(sorti);
  });
  it('annuler la préparation laisse chacun à sa place', () => {
    const p = neuve();
    const r = annulerPreparation(av, faireVenir(av, ouvrirPreparation(av, p, 's2'), [A]));
    expect(enAttente(av, r, 's1')).toEqual(enAttente(av, p, 's1'));
  });
  it('un mort ne revient pas dans sa zone, un blessé garde ses PV, et chacun n’est compté qu’une fois', () => {
    let p = faireVenir(av, lancer(neuve(), 's2'), [A, B]);
    p = tuer({ ...p, combat: modifierPv(p.combat!, B, -1) }, A);
    p = viderPlateau(av, terminerCombat(av, p, T));
    expect(ici(p, 's1')).toEqual([B]);
    const pv = av.monstres[0].pv;
    expect(monstres(ouvrirPreparation(av, p, 's1'))).toMatchObject([{ id: B, pv: pv - 1 }]);
    expect(chasseDe(av, p, rat)).toMatchObject([{ scene: { id: 's2' }, prevus: 5, tues: 1 }]);
    expect(chasseDe(av, p, rat).reduce((n, c) => n + c.prevus, 0)).toBe(5);
  });
  it('les renforts d’un combat terminé n’y ramènent pas un survivant tué ailleurs', () => {
    let p = terminerCombat(av, lancer(neuve(), 's1'), T); // personne n'est mort
    p = tuer(faireVenir(av, lancer(p, 's2'), [A]), A);
    p = viderPlateau(av, terminerCombat(av, p, T));
    const r = ouvrirRenforts(av, p, 's1');
    expect(monstres(r).map((c) => c.id)).toEqual([B]);
    expect(monstres(annulerPreparation(av, r)).map((c) => c.id)).toEqual([B]);
  });
  it('les renforts comprennent les ennemis amenés depuis dans la zone', () => {
    let p = viderPlateau(av, terminerCombat(av, lancer(neuve(), 's1'), T));
    p = deplacerPion(av, p, 's1', `s2/c-${rat}-1`, 30, 90);
    expect(monstres(ouvrirRenforts(av, p, 's1')).map((c) => c.id).sort()).toEqual([A, B, `s2/c-${rat}-1`].sort());
  });
  it('retire et remet un ennemi, ou tous ceux d’un combat terminé', () => {
    let p = retirerDeLaCarte(neuve(), A);
    expect(ici(p, 's1')).toEqual([B]);
    p = remettreSurLaCarte(av, p, 's1');
    expect(ici(p, 's1')).toEqual([A, B]);
    p = retirerEnnemis(av, terminerCombat(av, lancer(p, 's1'), T));
    expect(ici(p, 's1')).toEqual([]);
    expect(retires(av, p, 's1')).toEqual([A, B]);
    expect(ici(p, 's2')).toHaveLength(3);
  });
  it('sorti du combat, il attend sur la carte avec ses blessures', () => {
    const p = lancer(neuve(), 's1');
    const r = sortirDuCombat({ ...p, combat: modifierPv(p.combat!, A, -1) }, A);
    expect(enAttente(av, r, 's1').find((e) => e.pion.id === A)!.pion.pv).toBe(av.monstres[0].pv - 1);
  });
});

describe('codes vus par les joueurs', () => {
  it('numérote dans l’ordre de découverte, et repart de 1 dans chaque zone', () => {
    let p = revelerScene(lancer(neuve(), 's2'), 's2', true);
    const [x, y] = monstres(p).slice(-2).map((c) => c.id);
    p = montrer(p, y);
    expect(p.combat!.combattants.find((c) => c.id === y)).toMatchObject({ nom: 'R1', court: 'R1' });
    p = montrer(p, x);
    expect(p.combat!.combattants.find((c) => c.id === x)!.court).toBe('R2');
    // Recaché puis revu : même code.
    p = montrer({ ...p, combat: majCombattant(p.combat!, y, { cache: true }) }, y);
    expect(p.combat!.combattants.find((c) => c.id === y)!.court).toBe('R1');
    // Dans la zone suivante, on repart de 1 en sautant le code du survivant venu de l'autre zone, qui garde le sien.
    p = revelerScene(lancer(terminerCombat(av, p, T), 's1'), 's1', true);
    p = montrer(faireVenir(av, p, [y]), A);
    expect(p.combat!.combattants.find((c) => c.id === y)!.court).toBe('R1');
    expect(p.combat!.combattants.find((c) => c.id === A)!.court).toBe('R2');
  });
  it('la zone suivante commence à 1, et un arrivant dont le code est pris reçoit le numéro libre suivant', () => {
    const code = (p: Partie, id: string) => p.combat!.combattants.find((c) => c.id === id)!.court;
    let p = revelerScene(lancer(neuve(), 's2'), 's2', true);
    const venu = monstres(p)[0].id;
    p = montrer(p, venu);
    expect(code(p, venu)).toBe('R1');
    p = revelerScene(lancer(viderPlateau(av, terminerCombat(av, p, T)), 's1'), 's1', true);
    p = montrer(p, A);
    expect(code(p, A)).toBe('R1');
    p = faireVenir(av, p, [venu]);
    expect(code(p, venu)).toMatch(/^R[a-z]+$/);
    p = montrer(p, venu);
    expect(code(p, venu)).toBe('R2');
    p = montrer(p, B);
    expect(code(p, B)).toBe('R3');
    // De retour dans sa zone d'origine, chacun y a encore un code différent.
    p = ouvrirRenforts(av, viderPlateau(av, terminerCombat(av, p, T)), 's2');
    const codes = monstres(p).map((c) => c.court);
    expect(new Set(codes).size).toBe(codes.length);
  });
  it('attend que la zone soit dévoilée', () => {
    let p = lancer(neuve(), 's2');
    const { id } = monstres(p)[0];
    p = montrer(revelerScene(p, 's2', false), id);
    expect(p.combat!.combattants.find((c) => c.id === id)!.court).not.toMatch(/\d/);
    p = coderVus(av, revelerScene(p, 's2', true));
    expect(p.combat!.combattants.find((c) => c.id === id)!.court).toBe('R1');
  });
  it('un renfort montré puis annulé garde son numéro', () => {
    const renfort = `s2/c-${rat}-1`;
    let p = revelerScene(lancer(neuve(), 's1'), 's1', true);
    p = viderPlateau(av, terminerCombat(av, montrer(montrer(p, A), B), T));
    p = deplacerPion(av, p, 's1', renfort, 30, 90);
    p = annulerPreparation(av, montrer(ouvrirRenforts(av, p, 's1'), renfort));
    p = montrer(ouvrirRenforts(av, p, 's1'), renfort);
    expect(p.combat!.combattants.find((c) => c.id === renfort)!.court).toBe('R3');
  });
  it('n’envoie jamais un code provisoire aux joueurs', () => {
    let p: Partie = { ...revelerScene(lancer(neuve(), 's2'), 's2', true), ecran: { mode: 'carte', scene: 's2' } };
    p = coderVus(av, { ...p, combat: { ...p.combat!, combattants: p.combat!.combattants.map((c) => ({ ...c, cache: false })) } });
    expect(vueJoueurs(av, p).ennemis!.map((e) => e.code)).toEqual(['R1', 'R2', 'R3']);
  });
  it('donne une autre lettre à un type dont l’initiale est prise', () => {
    const m = av.monstres[0];
    const a = { ...av, monstres: [{ ...m, id: 'g', nom: 'Gobelin' }, { ...m, id: 'o', nom: 'Gobelours' }, { ...m, id: 'l', nom: 'Loup' }] };
    expect(a.monstres.map((x) => lettreDe(a, x))).toEqual(['G', 'O', 'L']);
  });
});

describe('partie d’une version précédente', () => {
  it('garde le combat en cours, les codes connus et les combats finis', () => {
    // Même partie, telle que l'ancienne version l'écrivait : identifiants sans zone et codes numérotés d'avance.
    let p = lancer(terminerCombat(av, tuer(lancer(neuve(), 's1'), A), T), 's2');
    const vieux = (c: NonNullable<Partie['combat']>) => ({ ...c, combattants: c.combattants.map((x, i) => (x.camp === 'pj' ? x : { ...x, id: x.id.split('/')[1], nom: `R${i + 1}`, court: `R${i + 1}` })) });
    const { ennemis: _e, numeros: _n, ...reste } = p;
    const bilan = p.bilans!.s1;
    const ancienne = { ...reste, combat: vieux(p.combat!), bilans: { s1: { ...bilan, plateau: vieux(bilan.plateau!) } } } as Partie;
    p = reprendreEnnemis(av, ancienne);
    expect(monstres(p).map((c) => c.id).sort()).toEqual([1, 2, 3].map((n) => `s2/c-${rat}-${n}`));
    expect(enAttente(av, p, 's2')).toEqual([]);
    expect(retires(av, p, 's1')).toEqual([B]);
    expect(reprendreEnnemis(av, p)).toBe(p);
    expect(Math.max(...monstres(p).map((c) => Number(c.court.slice(1))))).toBe(p.numeros!.s2.R);
  });
  it('un combat fini dont on n’a plus les pions ne fait pas revenir ses ennemis', () => {
    const p = reprendreEnnemis(av, { ...neuve(), ennemis: undefined, bilans: { s1: { px: 50, parPj: 50 } } });
    expect(ici(p, 's1')).toEqual([]);
    expect(ici(p, 's2')).toHaveLength(3);
  });
});
