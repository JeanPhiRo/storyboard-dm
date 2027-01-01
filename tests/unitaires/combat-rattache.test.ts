// Combat rattaché à une étape (la rue devant la taverne) : pas une étape, mais ouvert, joué et terminé depuis elle.
import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { bilanDe, commencerCombat, ouvrirPreparation, terminerCombat } from '../../src/services/combat';
import { vueJoueurs } from '../../src/services/diffusion';
import { combatRattache, etapesDuPack } from '../../src/services/etapes';
import { entrerEtape } from '../../src/services/exploration';
import { reprendreTextesRattaches } from '../../src/services/lecture';
import { allerEtape, creerPartie, ecranPour, ordreEtapes, reprendreCombatsRattaches, retourVillage, revenirEtape } from '../../src/services/partie';

const ancien = Aventure.parse(demo);
const av: Aventure = { ...ancien, scenes: ancien.scenes.map((s) => (s.id === 'h-bagarre' ? { ...s, combatDe: 'h-pont' } : s.id === 'h-pont' ? { ...s, illustration: 'pont.webp' } : s)) };
const neuve = (a = av): Partie => ({ ...creerPartie(a, 'Test', 1), personnages: [{ id: 'a', nom: 'Aldric', joueurId: 'j', pvMax: 10, ca: 15 } as Partie['personnages'][number]] });
const statut = (p: Partie, id: string) => p.scenes[id]?.statut;

describe('combat rattaché', () => {
  it('n’est plus une étape, et se trouve depuis la sienne', () => {
    expect(ordreEtapes(av)).not.toContain('h-bagarre');
    expect(etapesDuPack(av)).toHaveLength(ancien.scenes.length - 1);
    expect(combatRattache(av, 'h-pont')?.id).toBe('h-bagarre');
    expect(combatRattache(av, 'h-forge')).toBeUndefined();
    expect(retourVillage(av, 'h-bagarre')).toBe('h-pont');
  });

  it('s’ouvre sur sa carte sans toucher à l’écran des joueurs, et termine son étape', () => {
    const avant = { ...allerEtape(av, neuve(), 'h-pont'), ecran: ecranPour(av, neuve(), 'illustration', 'h-pont') };
    let p = entrerEtape(av, avant, 'h-bagarre');
    expect(p.combat).toMatchObject({ scene: 'h-bagarre', preparation: true });
    expect(p.ecran).toEqual(avant.ecran);
    expect(statut(p, 'h-pont')).toBe('en-cours');
    p = terminerCombat(av, { ...p, combat: commencerCombat(p.combat!) }, 2, { ids: [], parPj: 0, issue: 'enfuis' });
    expect([statut(p, 'h-pont'), statut(p, 'h-bagarre')]).toEqual(['videe', 'non-visitee']);
    expect(bilanDe(p, 'h-bagarre')).toBeDefined();
    expect(revenirEtape(av, p).sceneCourante).toBe('h-pont');
  });

  it('préparé depuis le menu Combat : l’étape est en cours, les joueurs voient son illustration', () => {
    const p = ouvrirPreparation(av, { ...neuve(), ecran: { mode: 'carte', scene: 'h-forge' } }, 'h-bagarre');
    expect([statut(p, 'h-pont'), statut(p, 'h-bagarre')]).toEqual(['en-cours', 'non-visitee']);
    expect(vueJoueurs(av, p)).toMatchObject({ mode: 'illustration', titre: 'Le pont', image: 'pont.webp' });
  });

  it('reprend une partie arrêtée dans l’ancienne étape, combat compris', () => {
    let p = ouvrirPreparation(ancien, neuve(ancien), 'h-bagarre');
    p = reprendreCombatsRattaches(av, { ...p, notes: { 'h-bagarre': 'Bram a fui', 'h-pont': 'Calme' } });
    expect([statut(p, 'h-pont'), statut(p, 'h-bagarre'), p.sceneCourante]).toEqual(['en-cours', 'non-visitee', 'h-pont']);
    expect(p.combat?.scene).toBe('h-bagarre');
    expect(p.notes).toEqual({ 'h-pont': 'Calme\n\nBram a fui' });
    expect(vueJoueurs(av, p).image).toBe(vueJoueurs(ancien, p).image);
    expect(reprendreCombatsRattaches(av, p)).toBe(p);
  });

  it('reprend une partie où ce combat est terminé', () => {
    let p = ouvrirPreparation(ancien, neuve(ancien), 'h-bagarre');
    p = terminerCombat(ancien, { ...p, combat: commencerCombat(p.combat!) }, 2, { ids: [], parPj: 5, issue: 'enfuis' });
    p = reprendreCombatsRattaches(av, allerEtape(ancien, p, 'h-forge'));
    expect([statut(p, 'h-pont'), statut(p, 'h-forge')]).toEqual(['videe', 'en-cours']);
    expect(bilanDe(p, 'h-bagarre')?.parPj).toBe(5);
  });

  it('ajoute aux Notes MJ de l’étape les textes réécrits dans l’ancienne', () => {
    const notes = av.scenes.find((s) => s.id === 'h-pont')!.notes;
    const r = reprendreTextesRattaches(av, { 'h-bagarre/notes': 'Mon texte', 'h-forge/lire': 'Autre' });
    expect(r).toEqual({ 'h-forge/lire': 'Autre', 'h-pont/notes': [notes, 'Mon texte'].filter(Boolean).join('\n----\n') });
    expect(reprendreTextesRattaches(av, r)).toBe(r);
  });
});
