import { describe, expect, it } from 'vitest';
import { joueurPour, libelleIdentite, separerClasseRace } from '../../src/services/personnages';
import type { Personnage } from '../../src/modele/partie';

const pj = (x: Partial<Personnage>): Personnage => ({ id: 'a', joueurId: 'j', nom: 'A', classe: '', pvMax: 8, ca: 12, perception: 10, niveau: 1, objectif: '', notes: '', ...x });

describe('personnages', () => {
  it('sépare la classe et la race des anciennes fiches, au féminin et avec une sous-race', () => {
    expect(separerClasseRace('Guerrier nain')).toEqual({ classe: 'Guerrier', race: 'Nain' });
    expect(separerClasseRace('Magicienne demi-elfe')).toEqual({ classe: 'Magicien', race: 'Demi-elfe' });
    expect(separerClasseRace('Nain des collines, Clerc')).toEqual({ classe: 'Clerc', race: 'Nain des collines' });
    expect(separerClasseRace('rodeur')).toEqual({ classe: 'Rôdeur', race: '' });
  });

  it('ne perd rien quand la classe n’est pas reconnue', () => {
    expect(separerClasseRace('Artificier gnome')).toEqual({ classe: 'Artificier gnome', race: '' });
    expect(separerClasseRace('')).toEqual({ classe: '', race: '' });
  });

  it('ne découpe plus une fiche qui a sa race', () => {
    expect(libelleIdentite(pj({ race: '', classe: 'Guerrier nain' }))).toBe('Guerrier nain');
    expect(libelleIdentite(pj({ classe: 'Guerrier nain' }))).toBe('Nain · Guerrier');
  });

  it('confie la fiche à un joueur connu sans renommer l’ancien', () => {
    const j = [{ id: '1', nom: 'Julien', notes: '' }, { id: '2', nom: 'Sarah', notes: '' }];
    expect(joueurPour(j, '1', 'Sarah')?.id).toBe('2');
    expect(joueurPour(j, '1', ' Jul ')).toEqual({ id: '1', nom: 'Jul', notes: '' });
    expect(joueurPour(j, '1', '')?.nom).toBe('Julien');
    expect(joueurPour(j, '', 'Emma')).toBeUndefined();
  });
});
