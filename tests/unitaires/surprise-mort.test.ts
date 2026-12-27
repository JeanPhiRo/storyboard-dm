import { describe, expect, it } from 'vitest';
import type { Combat, Combattant } from '../../src/modele/partie';
import { cocherJet, commencerCombat, fixerPvDepart, jetsDe, modifierPv, sortDe, tourSuivant } from '../../src/services/combat';
import { choisirStatutPnj, choisirStatutQuete, creerPartie } from '../../src/services/partie';
import brut from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';

const av = Aventure.parse(brut);
const base = (id: string, init: number, plus: Partial<Combattant> = {}): Combattant => ({ id, nom: id, court: id, camp: 'pj', init, pv: 10, pvMax: 10, ca: 12, etats: [], cache: false, x: 0, y: 0, ...plus });
const combat = (...l: Combattant[]): Combat => ({ scene: 's2', preparation: true, round: 1, actif: 0, combattants: l });
const actif = (c: Combat) => `${c.round}:${c.combattants[c.actif].id}`;
const de = (c: Combat, id: string) => c.combattants.find((x) => x.id === id)!;

describe('surprise', () => {
  it('saute les surpris au premier round seulement', () => {
    let c = commencerCombat(combat(base('a', 20, { surpris: true }), base('g', 15, { camp: 'monstre' }), base('b', 10, { surpris: true }), base('h', 5, { camp: 'monstre' })));
    const suite = [actif(c)];
    for (let i = 0; i < 5; i++) { c = tourSuivant(c); suite.push(actif(c)); }
    expect(suite).toEqual(['1:g', '1:h', '2:a', '2:g', '2:b', '2:h']);
    expect(c.combattants.some((x) => x.surpris)).toBe(false);
  });
  it('commence quand même si tout le monde est surpris', () => {
    const c = commencerCombat(combat(base('a', 20, { surpris: true }), base('b', 10, { surpris: true })));
    expect(actif(c)).toBe('1:a');
    expect(actif(tourSuivant(c))).toBe('2:a');
  });
});

describe('jets contre la mort', () => {
  const ko = () => modifierPv(commencerCombat(combat(base('a', 20), base('b', 10), base('g', 5, { camp: 'monstre' }))), 'b', -10);
  it('coche, décoche, stabilise et tue', () => {
    let c = ko();
    expect(sortDe(de(c, 'b'))).toBe('Mourant');
    expect(jetsDe(de(c, 'b'))).toEqual({ reussites: 0, echecs: 0 });
    c = cocherJet(c, 'b', 'reussites', 2);
    c = cocherJet(c, 'b', 'reussites', 2);
    expect(jetsDe(de(c, 'b')).reussites).toBe(1);
    expect(sortDe(de(cocherJet(c, 'b', 'reussites', 3), 'b'))).toBe('Stabilisé');
    expect(sortDe(de(cocherJet(c, 'b', 'echecs', 3), 'b'))).toBe('Mort');
  });
  it('garde le tour d’un mourant, saute celui d’un mort', () => {
    expect(actif(tourSuivant(ko()))).toBe('1:b');
    expect(actif(tourSuivant(cocherJet(ko(), 'b', 'echecs', 3)))).toBe('1:g');
  });
  it('compte un échec pour des dégâts à 0 PV, et un soin efface tout', () => {
    let c = modifierPv(ko(), 'b', -4);
    expect(jetsDe(de(c, 'b')).echecs).toBe(1);
    c = modifierPv(cocherJet(c, 'b', 'reussites', 3), 'b', -1);
    expect(jetsDe(de(c, 'b'))).toEqual({ reussites: 0, echecs: 2 });
    c = modifierPv(c, 'b', 1);
    expect(de(c, 'b')).toMatchObject({ pv: 1, jetsMort: undefined });
    expect(jetsDe(de(fixerPvDepart(av, creerPartie(av, 'x', 1), cocherJet(ko(), 'b', 'echecs', 3), 'b', 5), 'b')).echecs).toBe(0);
  });
  it('ne concerne pas les ennemis', () => {
    const c = modifierPv(modifierPv(ko(), 'g', -10), 'g', -5);
    expect(de(c, 'g').jetsMort).toBeUndefined();
    expect(cocherJet(c, 'g', 'echecs', 1)).toBe(c);
  });
});

describe('statuts changés à la main', () => {
  it('laissent une ligne au journal, sauf si rien ne change', () => {
    let p = creerPartie(av, 'x', 1);
    const pnj = av.pnj[0], q = av.quetes[0];
    p = choisirStatutPnj(p, pnj, 'allie', 'Allié', 2);
    p = choisirStatutQuete(p, q, 'echouee', 'Échouée', 3);
    expect(p.journal.map((e) => e.texte)).toEqual([`${pnj.nom} : statut « Allié ».`, `Quête « ${q.titre} » : échouée.`]);
    expect(choisirStatutPnj(p, pnj, 'allie', 'Allié')).toBe(p);
    expect(choisirStatutQuete(p, q, 'echouee', 'Échouée')).toBe(p);
  });
});
