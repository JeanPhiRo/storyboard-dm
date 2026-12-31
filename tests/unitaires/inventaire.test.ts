import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { annulerRachat, racheter } from '../../src/services/boutique';
import { boirePotion, changerStock, donnerPotion, ficheDe, noterTrouvaille, annulerPrise, prendreObjet, repartition, reprendreInventaire, retirerObjet } from '../../src/services/inventaire';
import { donnerPx, reprendreGains } from '../../src/services/gains';
import { annulerEvenement, creerPartie, realiserEvenement } from '../../src/services/partie';
import { preparerCombat, terminerCombat } from '../../src/services/combat';

const av = Aventure.parse(demo);
const T = 1_000_000;
const perso = (id: string) => ({ id, joueurId: id, nom: id, race: 'Nain', classe: 'Guerrier', pvMax: 10, ca: 14, perception: 10, niveau: 1, objectif: '', notes: '' });
const neuve = (): Partie => ({ ...creerPartie(av, 'Test', T), personnages: [perso('a'), perso('b')] });
const pile = (p: Partie) => p.inventaire[0];

describe('potions', () => {
  it('vide un coffre : pièces dans la bourse, potions en pile', () => {
    const p = prendreObjet(av, neuve(), 'obj-sac', T);
    expect(p.bourse).toEqual({ po: 2, pa: 5, pc: 0 });
    expect(p.inventaire.map((o) => [o.nom, o.quantite])).toEqual([['Potion de soins', 2]]);
    expect(ficheDe(av, pile(p))).toMatchObject({ categorie: 'potion', couleur: 'Rouge' });
    const r = annulerPrise(av, p, 'obj-sac', T);
    expect([r.inventaire, r.bourse, r.recuperes]).toEqual([[], { po: 0, pa: 0, pc: 0 }, []]);
  });
  it('empile les potions de même nom, notées à la main ou trouvées', () => {
    const main = noterTrouvaille(av, neuve(), { nom: 'potion de soins', categorie: 'potion', quantite: 1 }, T);
    const p = prendreObjet(av, main, 'obj-sac', T);
    expect([p.inventaire.length, pile(p).quantite, ficheDe(av, pile(p)).effet]).toEqual([1, 3, 'Rend 2d4 + 2 PV.']);
  });
  it('se répartissent sans dépasser le nombre, et se boivent', () => {
    let p = prendreObjet(av, neuve(), 'obj-sac', T);
    const id = pile(p).id;
    p = donnerPotion(donnerPotion(donnerPotion(p, id, 'a', 1), id, 'b', 1), id, 'b', 1);
    expect(repartition(p, pile(p))).toMatchObject({ reste: 0, parts: [{ n: 1 }, { n: 1 }] });
    expect(changerStock(p, id, -1, T)).toBe(p);
    p = boirePotion(p, id, 'a', T);
    expect([pile(p).quantite, pile(p).repartition]).toEqual([1, { a: 0, b: 1 }]);
    expect(p.journal.at(-1)?.texte).toBe('a boit : Potion de soins');
    expect(boirePotion(p, id, 'a', T)).toBe(p);
    p = boirePotion(p, id, 'b', T);
    expect(p.inventaire).toEqual([]);
    // Bues : le trésor ne se récupère pas une deuxième fois.
    expect(prendreObjet(av, p, 'obj-sac', T)).toBe(p);
  });
  it('un personnage retiré du groupe rend les siennes', () => {
    let p = prendreObjet(av, neuve(), 'obj-sac', T);
    p = donnerPotion(p, pile(p).id, 'b', 1);
    p = { ...p, personnages: p.personnages.slice(0, 1) };
    expect(repartition(p, pile(p)).reste).toBe(2);
  });
  it('se vendent une par une, et la vente s’annule', () => {
    const forge = av.boutiques![0];
    const p = prendreObjet(av, neuve(), 'obj-sac', T);
    const v = racheter(p, forge, 'Potion de soins', 100, pile(p), T);
    expect(pile(v).quantite).toBe(1);
    expect(pile(annulerRachat(av, v, forge, v.boutiques![forge.id].rachats![0].id, T)).quantite).toBe(2);
  });
});

describe('reprise des anciennes parties', () => {
  it('remplace un coffre par son contenu, sans reverser les pièces', () => {
    const vieille: Partie = { ...neuve(), recuperes: undefined, bourse: { po: 1, pa: 0, pc: 0 }, inventaire: [{ id: 'obj-sac', nom: 'Sac de pièces', note: 'Pour a' }] };
    const p = reprendreInventaire(av, vieille);
    expect(p.inventaire).toMatchObject([{ id: 'obj-potion', quantite: 2, note: 'Pour a' }]);
    expect([p.bourse.po, p.recuperes]).toEqual([1, ['obj-sac']]);
    expect(reprendreInventaire(av, p)).toBe(p);
  });
  it('garde tel quel un trésor d’un pack qui ne décrit pas son contenu', () => {
    const ancien = { ...av, objets: av.objets.map(({ contient: _c, ...o }) => o) };
    const p = prendreObjet(ancien, neuve(), 'obj-sac', T);
    expect([p.inventaire[0].id, p.bourse.po]).toEqual(['obj-sac', 2]);
    expect(reprendreInventaire(ancien, p)).toBe(p);
    // Le pack mis à jour ensuite le vide.
    expect(reprendreInventaire(av, p).inventaire.map((o) => o.id)).toEqual(['obj-potion']);
  });
  it('retrouve d’où viennent les PX, sans changer le total', () => {
    const p = donnerPx(realiserEvenement(av, neuve(), 'evt-nid', T), 20, '', T + 5);
    const r = reprendreGains(av, { ...p, px: p.px + 7, gains: undefined });
    expect(r.gains?.map((g) => [g.type, g.montant, g.motif])).toEqual([['evenement', 50, undefined], ['mj', 20, undefined], ['mj', 7, 'Gains plus anciens']]);
  });
});

describe('PX gagnés', () => {
  it('suit les événements, les combats et le MJ', () => {
    let p = donnerPx(realiserEvenement(av, neuve(), 'evt-nid', T), 10, ' Bon jeu ', T);
    expect(p.gains).toMatchObject([{ type: 'evenement', ref: 'evt-nid', montant: 50 }, { type: 'mj', motif: 'Bon jeu', montant: 10 }]);
    p = annulerEvenement(av, p, 'evt-nid', T);
    expect(p.gains?.map((g) => g.type)).toEqual(['mj']);
    const c = preparerCombat(av, p, 's2', () => 10);
    p = terminerCombat(av, { ...p, combat: { ...c, preparation: undefined, combattants: c.combattants.map((x) => (x.camp === 'monstre' ? { ...x, pv: 0 } : x)) } }, T);
    const g = p.gains!.at(-1)!;
    expect(g).toMatchObject({ type: 'combat', ref: 's2', monstres: [{ nombre: 3 }] });
    expect(p.gains!.reduce((t, x) => t + x.montant, 0)).toBe(p.px);
    // Même sans la liste, le combat se reconstruit avec ses monstres.
    expect(reprendreGains(av, { ...p, gains: undefined }).gains).toContainEqual(expect.objectContaining({ type: 'combat', montant: g.montant, monstres: g.monstres }));
  });
});

it('garde l’inventaire et les PX gagnés dans la sauvegarde', async () => {
  let p = donnerPx(prendreObjet(av, neuve(), 'obj-sac', T), 10, 'Bon jeu', T);
  p = retirerObjet(donnerPotion(p, pile(p).id, 'a', 1), 'absent', T);
  const fichier = await exporterPartie(p, [], T, {}, {}, { images: [], musiques: [] });
  const lue = await lireSauvegarde(new File([fichier], 'x.sbdm'));
  expect([lue.partie.inventaire, lue.partie.gains, lue.partie.recuperes]).toEqual([p.inventaire, p.gains, p.recuperes]);
});
