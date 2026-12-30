import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { assommer, basculerEtat, chasseDe, commencerCombat, etatsDuPion, majCombattant, modifierPv, ouvrirPreparation, ouvrirRenforts, terminerCombat, tourSuivant, viderPlateau } from '../../src/services/combat';
import { vueJoueurs } from '../../src/services/diffusion';
import { creerPartie, revelerScene } from '../../src/services/partie';

const av = Aventure.parse(demo);
const rat = av.monstres[0].id;
const zone = av.scenes.find((s) => s.creatures.some((c) => c.monstre === rat))!.id;
const T = 1_000_000;

/** Combat commencé, tous visibles, carte montrée aux joueurs. */
function enCombat(): Partie {
  let p: Partie = { ...creerPartie(av, 'Test', T), personnages: [{ id: 'a', joueurId: 'j1', nom: 'Aria', classe: '', pvMax: 10, ca: 14, perception: 12, niveau: 1, objectif: '', notes: '' }] };
  p = revelerScene(ouvrirPreparation(av, p, zone), zone, true);
  const c = commencerCombat(p.combat!);
  return { ...p, combat: { ...c, combattants: c.combattants.map((x) => ({ ...x, cache: false })) }, ecran: { mode: 'carte', scene: zone } };
}
const rats = (p: Partie) => p.combat!.combattants.filter((x) => x.camp === 'monstre');
const tomber = (p: Partie, id: string, assomme: boolean): Partie => ({ ...p, combat: assommer(modifierPv(p.combat!, id, -99), id, assomme) });
const un = (p: Partie, id: string) => p.combat!.combattants.find((x) => x.id === id)!;

describe('assommer un ennemi', () => {
  it('ne vaut que pour un ennemi à 0 PV, et le tue par défaut', () => {
    const p = enCombat(), id = rats(p)[0].id;
    expect(assommer(p.combat!, id, true)).toBe(p.combat);
    expect(assommer(p.combat!, 'c-a', true)).toBe(p.combat);
    expect(un({ ...p, combat: modifierPv(p.combat!, id, -99) }, id).assomme).toBeUndefined();
  });

  it('saute ses tours, se réveille par un soin, meurt s’il est frappé', () => {
    const p = tomber(enCombat(), rats(enCombat())[0].id, true), id = rats(p)[0].id;
    let c = p.combat!;
    for (let i = 0; i < c.combattants.length * 2; i++) { c = tourSuivant(c); expect(c.combattants[c.actif].id).not.toBe(id); }
    expect(un({ ...p, combat: modifierPv(c, id, 1) }, id)).toMatchObject({ pv: 1, assomme: undefined });
    expect(un({ ...p, combat: modifierPv(c, id, -1) }, id)).toMatchObject({ pv: 0, assomme: undefined });
  });

  it('rapporte les mêmes PX, compté à part des tués, et le reste avec des renforts', () => {
    let p = enCombat();
    const [a, b] = rats(p).map((x) => x.id);
    const nombre = rats(p).length;
    p = tomber(tomber(p, a, true), b, false);
    const px = av.monstres[0].px;
    p = terminerCombat(av, p, T);
    expect(p.bilans![zone]).toMatchObject({ tues: 1, assommes: 1, monstres: nombre, px: 2 * px });
    expect(chasseDe(av, p, rat).find((x) => x.scene.id === zone)!.tues).toBe(1);
    p = viderPlateau(av, p);
    expect(p.ennemis![a].assomme).toBe(true);
    expect(chasseDe(av, p, rat).find((x) => x.scene.id === zone)!.tues).toBe(1);
    p = ouvrirRenforts(av, p, zone);
    expect(un(p, a).assomme).toBe(true);
    // Réveillé plus tard, ses PX ne sont pas redonnés.
    expect(un({ ...p, combat: modifierPv(p.combat!, a, 1) }, a)).toMatchObject({ pv: 1, compte: true });
    expect(modifierPv(p.combat!, b, 1)).toBe(p.combat);
  });

  it('se distingue d’un mort chez les joueurs', () => {
    let p = enCombat();
    const [a, b] = rats(p).map((x) => x.id);
    p = tomber(tomber(p, a, false), b, true);
    const vue = vueJoueurs(av, p);
    expect(vue.ennemis!.slice(-2).map((e) => [e.id, e.statut])).toEqual([[b, 'assomme'], [a, 'mort']]);
    expect(vue.pions.find((x) => x.id === b)).toMatchObject({ assomme: true, etats: ['Assommé'] });
    expect(vue.pions.find((x) => x.id === a)!.etats).toEqual([]);
  });
});

describe('états sous les pions', () => {
  it('écrit tous les états, sauf « Invisible » sous un pion caché', () => {
    const p = enCombat(), id = rats(p)[0].id;
    const c = basculerEtat(basculerEtat(p.combat!, id, 'À terre'), id, 'Invisible');
    expect(etatsDuPion(un({ ...p, combat: c }, id))).toEqual(['À terre', 'Invisible']);
    const cache = { ...p, combat: majCombattant(c, id, { cache: true }) };
    expect(etatsDuPion(un(cache, id))).toEqual(['À terre']);
    expect(vueJoueurs(av, cache).pions.some((x) => x.id === id)).toBe(false);
    // Cacher un pion ne lui donne aucun état.
    expect(etatsDuPion({ ...rats(p)[1], cache: true })).toEqual([]);
  });

  it('suit un personnage à 0 PV et ne dévoile pas la surprise pendant la préparation', () => {
    const p = enCombat();
    expect(etatsDuPion(un({ ...p, combat: modifierPv(p.combat!, 'c-a', -99) }, 'c-a'))).toEqual(['Mourant']);
    const surpris = { ...p, combat: { ...majCombattant(p.combat!, 'c-a', { surpris: true }), preparation: true } };
    expect(etatsDuPion(un(surpris, 'c-a'))).toEqual(['Surpris']);
    expect(vueJoueurs(av, surpris).pions.find((x) => x.id === 'c-a')!.etats).toEqual([]);
  });
});
