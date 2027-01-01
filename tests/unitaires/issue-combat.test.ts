import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Issue, Partie } from '../../src/modele/partie';
import { annulerPreparation, aReprendre, chasseDe, commencerCombat, enAttente, modifierPv, ouvrirPreparation, ouvrirRenforts, propositionPx, rendreHostile, surLaCarte, terminerCombat, tourSuivant, viderPlateau } from '../../src/services/combat';
import { remettreSurLaCarte, retires } from '../../src/services/ennemis';
import { entrerEtape } from '../../src/services/exploration';
import { creerPartie } from '../../src/services/partie';

const av = Aventure.parse(demo);
const rat = av.monstres[0].id, px = av.monstres[0].px;
const zone = av.scenes.find((s) => s.creatures.some((c) => c.monstre === rat))!.id;
const T = 1_000_000;

const lancer = (p: Partie): Partie => ({ ...p, combat: commencerCombat(p.combat!) });
const debut = (): Partie => lancer(ouvrirPreparation(av, { ...creerPartie(av, 'Test', T), personnages: [{ id: 'a', joueurId: 'j1', nom: 'Aria', classe: '', pvMax: 10, ca: 14, perception: 12, niveau: 1, objectif: '', notes: '' }] }, zone));
const rats = (p: Partie) => p.combat!.combattants.filter((x) => x.camp === 'monstre');
const un = (p: Partie, id: string) => p.combat!.combattants.find((x) => x.id === id)!;
const frapper = (p: Partie, id: string, n = 99): Partie => ({ ...p, combat: modifierPv(p.combat!, id, -n) });
/** Ce que fait la fenêtre de fin : les vaincus seuls si le groupe fuit, tous sinon. */
const finir = (p: Partie, issue: Issue): Partie => {
  const ids = propositionPx(av, p).monstres.filter((m) => issue !== 'fuite' || m.vaincu).map((m) => m.id);
  return terminerCombat(av, p, T, { ids, parPj: ids.length * px, groupe: ids.length * px, issue });
};
const ennemis = (p: Partie) => enAttente(av, viderPlateau(av, p), zone).filter((e) => e.ici === zone).map((e) => e.pion.id);

describe('issue d’un combat', () => {
  it('le groupe fuit : PV gardés, étape visitée, reprise, PX donnés une seule fois', () => {
    let p = debut();
    const [a, b, c] = rats(p).map((x) => x.id);
    p = finir(frapper(frapper(p, a), b, 1), 'fuite');
    expect(p.scenes[zone].statut).toBe('visitee');
    expect(p.bilans![zone]).toMatchObject({ tues: 1, debout: 2, monstres: 3, px });
    expect(aReprendre(av, p, zone)).toBe(true);
    // « Ouvrir le plateau » ne prépare rien tout seul.
    expect(entrerEtape(av, viderPlateau(av, p), zone).combat).toBeNull();
    p = ouvrirRenforts(av, p, zone);
    expect(un(p, a).pv).toBe(0);
    expect(un(p, b).pv).toBe(un(p, b).pvMax - 1);
    expect(annulerPreparation(av, p).scenes[zone].statut).toBe('visitee');
    p = terminerCombat(av, frapper(frapper(lancer(p), b), c), T);
    expect(p.bilans![zone]).toMatchObject({ tues: 3, monstres: 3, px: 3 * px });
    expect(p.bilans![zone].debout).toBeUndefined();
    expect(p.scenes[zone].statut).toBe('videe');
  });

  it('enfuis : hors de la carte, comptés, et sans nouveaux PX s’ils reviennent', () => {
    let p = debut();
    const [a, b, c] = rats(p).map((x) => x.id);
    p = finir(frapper(p, a), 'enfuis');
    expect(rats(p).map((x) => x.id)).toEqual([a]);
    expect(p.bilans![zone]).toMatchObject({ tues: 1, monstres: 3, enfuis: [b, c], px: 3 * px });
    expect(p.scenes[zone].statut).toBe('videe');
    expect(ennemis(p)).toEqual([]);
    expect(chasseDe(av, p, rat).find((x) => x.scene.id === zone)).toMatchObject({ prevus: 3, tues: 1 });
    p = viderPlateau(av, p);
    expect(retires(av, p, zone)).toEqual([b, c]);
    p = remettreSurLaCarte(av, p, zone);
    expect(ennemis(p)).toEqual([b, c]);
    p = lancer(ouvrirRenforts(av, p, zone));
    expect(propositionPx(av, p)).toMatchObject({ monstres: [], debout: [expect.any(String), expect.any(String)] });
    p = terminerCombat(av, frapper(frapper(p, b), c), T);
    expect(p.bilans![zone]).toMatchObject({ tues: 3, monstres: 3, px: 3 * px });
    expect(p.bilans![zone].enfuis).toBeUndefined();
  });

  it('calmés : sur la carte sans être une menace, même après rangement', () => {
    let p = debut();
    const ids = rats(p).map((x) => x.id);
    p = finir(p, 'calmes');
    expect(p.bilans![zone]).toMatchObject({ tues: 0, calmes: 3, px: 3 * px });
    expect(aReprendre(av, p, zone)).toBe(false);
    p = viderPlateau(av, p);
    expect(ennemis(p)).toEqual([]);
    expect(surLaCarte(av, p, zone).filter((e) => e.pion.calme).map((e) => e.pion.id)).toEqual(ids);
    expect(entrerEtape(av, p, zone).combat).toBeNull();
    // Combat rouvert : ils n'y jouent pas.
    let c = lancer(ouvrirRenforts(av, p, zone)).combat!;
    for (let i = 0; i < 8; i++) { c = tourSuivant(c); expect(c.combattants[c.actif].id).toBe('c-a'); }
  });

  it('un calmé redevient hostile, par le MJ ou s’il est frappé, sans nouveaux PX', () => {
    let p = debut();
    const [a, b] = rats(p).map((x) => x.id);
    p = rendreHostile(viderPlateau(av, finir(p, 'calmes')), a);
    expect(ennemis(p)).toEqual([a]);
    expect(aReprendre(av, p, zone)).toBe(true);
    p = lancer(ouvrirRenforts(av, p, zone));
    expect(un(p, a).calme).toBeUndefined();
    expect(un(frapper(p, b, 1), b)).toMatchObject({ calme: undefined, repris: true });
    p = terminerCombat(av, frapper(p, a), T);
    expect(p.bilans![zone]).toMatchObject({ tues: 1, calmes: 2, px: 3 * px });
  });

  it('un calmé dont les PX n’ont pas été donnés peut encore en rapporter', () => {
    let p = debut();
    const [a] = rats(p).map((x) => x.id);
    p = terminerCombat(av, p, T, { ids: [], parPj: 0, groupe: 0, issue: 'calmes' });
    p = frapper(rendreHostile(lancer(ouvrirRenforts(av, p, zone)), a), a);
    expect(propositionPx(av, p).monstres.map((m) => [m.id, m.vaincu])).toEqual([[a, true]]);
  });
});
