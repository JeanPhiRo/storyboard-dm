import { describe, expect, it } from 'vitest';
import brut from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { annulerPreparation, commencerCombat, discretionDe, majCombattant, ouvrirPreparation, surprendre, terminerCombat } from '../../src/services/combat';
import { lancerDiscretion } from '../../src/services/des';
import { entrerEtape } from '../../src/services/exploration';
import { creerPartie } from '../../src/services/partie';

const av = Aventure.parse(brut);
const avecEnnemis = av.scenes.filter((s) => s.creatures.length > 0)[0].id;
const sansEnnemis = av.scenes.find((s) => s.creatures.length === 0)!.id;
const pj = (id: string, perception: number) => ({ id, joueurId: '', nomJoueur: '', nom: id, race: '', classe: '', pvMax: 10, ca: 12, perception, niveau: 1, objectif: '', notes: '' });
const partie = (): Partie => ({ ...creerPartie(av, 'Essai'), personnages: [pj('a', 15), pj('b', 14), pj('c', 13)] });
const surpris = (p: Partie) => p.combat!.combattants.filter((c) => c.surpris).map((c) => c.ref);

describe('jet de surprise', () => {
  it('surprend sous le total, pas à égalité, et ne touche pas aux ennemis', () => {
    const p = ouvrirPreparation(av, partie(), avecEnnemis);
    const combat = surprendre(p, p.combat!, lancerDiscretion(6, () => 8));
    expect(combat.surprise).toEqual({ de: 8, bonus: 6, total: 14 });
    expect(surpris({ ...p, combat })).toEqual(['c']);
    // Un nouveau jet remplace le précédent.
    expect(surpris({ ...p, combat: surprendre(p, combat, lancerDiscretion(6, () => 1)) })).toEqual([]);
    expect(commencerCombat(combat).surprise).toBeUndefined();
  });
  it('prend le bonus du moins discret des ennemis debout, sinon sa Dextérité', () => {
    const [m] = av.monstres;
    const deux: Aventure = { ...av, monstres: [{ ...m, id: 'vif', nom: 'Vif', details: 'Discrétion +6 · Perception passive 9' }, { ...m, id: 'lourd', nom: 'Lourd', details: 'Discrétion −1' }, { ...m, id: 'autre', nom: 'Autre', carac: [10, 15, 10, 10, 10, 10], details: 'Perception passive 9' }] };
    const c = ouvrirPreparation(av, partie(), avecEnnemis).combat!;
    const base = c.combattants.find((x) => x.camp === 'monstre')!;
    const avec = (...refs: string[]) => ({ ...c, combattants: refs.map((ref) => ({ ...base, id: ref, ref })) });
    expect(discretionDe(deux, avec('vif', 'lourd'))).toEqual({ nom: 'Lourd', bonus: -1 });
    expect(discretionDe(deux, majCombattant(avec('vif', 'lourd'), 'lourd', { pv: 0 }))?.bonus).toBe(6);
    expect(discretionDe(deux, avec('vif', 'autre'))?.bonus).toBe(2);
    expect(discretionDe(deux, avec())).toBeUndefined();
  });
});

describe('ouvrir le plateau depuis une étape', () => {
  it('prépare le combat si des ennemis attendent, sans rien changer chez les joueurs', () => {
    const p = partie();
    const r = entrerEtape(av, p, avecEnnemis);
    expect(r.combat).toMatchObject({ scene: avecEnnemis, preparation: true });
    expect(r.ecran).toEqual(p.ecran);
    expect(r.scenes).toEqual(p.scenes);
    expect(entrerEtape(av, p, sansEnnemis).combat).toBeNull();
  });
  it('garde une préparation commencée, abandonne une préparation vierge d’une autre étape', () => {
    const vierge = entrerEtape(av, partie(), avecEnnemis);
    expect(entrerEtape(av, vierge, avecEnnemis).combat).toEqual(vierge.combat);
    expect(entrerEtape(av, vierge, sansEnnemis).combat).toBeNull();
    const id = vierge.combat!.combattants.find((c) => c.camp === 'pj')!.id;
    const saisie = { ...vierge, combat: majCombattant(vierge.combat!, id, { init: 12 }) };
    expect(entrerEtape(av, saisie, sansEnnemis).combat?.scene).toBe(avecEnnemis);
  });
  it('laisse le combat en cours et le combat terminé tels quels', () => {
    const p = entrerEtape(av, partie(), avecEnnemis);
    const enCours = { ...p, combat: commencerCombat(p.combat!) };
    // Combat en cours : rien ne bouge, même depuis une autre étape.
    expect(entrerEtape(av, enCours, avecEnnemis)).toBe(enCours);
    expect(entrerEtape(av, enCours, sansEnnemis)).toBe(enCours);
    const fini = terminerCombat(av, enCours, 0);
    expect(entrerEtape(av, fini, avecEnnemis).combat?.preparation).toBeUndefined();
  });
  it('garde les pions déplacés pendant la préparation, une fois annulée', () => {
    const p = entrerEtape(av, partie(), avecEnnemis);
    const id = p.combat!.combattants.find((c) => c.camp === 'pj')!.id;
    const carte = av.scenes.find((s) => s.id === avecEnnemis)!.carte!;
    const r = annulerPreparation(av, { ...p, combat: majCombattant(p.combat!, id, { x: 7, y: 9 }) });
    expect(r.combat).toBeNull();
    if (carte) expect(r.positions?.[carte]?.[id]).toEqual({ x: 7, y: 9 });
  });
});
