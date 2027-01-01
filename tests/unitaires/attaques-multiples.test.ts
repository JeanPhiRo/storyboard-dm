import { describe, expect, it } from 'vitest';
import type { Aventure } from '../../src/modele/pack';
import type { Combattant } from '../../src/modele/partie';
import { enchainementDe, resumeEnchainement } from '../../src/services/combat';

const attaque = { toucher: '+4', degats: '5', detail: '(1d6+2)', genre: '', portee: '' };
const aventure = (attaquesParTour?: { nom: string; nombre?: number }[]) => ({
  pnj: [], monstres: [{ id: 'm', nom: 'M', traits: [], actions: [{ nom: 'Morsure', texte: '', attaque }, { nom: 'Griffes', texte: '', attaque }, { nom: 'Regard', texte: '' }], attaquesParTour }],
}) as unknown as Aventure;
const c = { id: 'a', ref: 'm', camp: 'monstre' } as Combattant;

describe('Attaques multiples', () => {
  it('donne une entrée par attaque, dans l’ordre du pack', () => {
    expect(enchainementDe(aventure([{ nom: 'Morsure', nombre: 1 }, { nom: 'Griffes', nombre: 2 }]), c)).toEqual(['Morsure', 'Griffes', 'Griffes']);
    expect(enchainementDe(aventure([{ nom: 'Morsure' }, { nom: 'Griffes' }]), c)).toEqual(['Morsure', 'Griffes']);
  });
  it('reste vide avec une seule attaque, un pack plus ancien ou un personnage', () => {
    expect(enchainementDe(aventure(), c)).toEqual([]);
    expect(enchainementDe(aventure([{ nom: 'Morsure', nombre: 1 }]), c)).toEqual([]);
    expect(enchainementDe(aventure([{ nom: 'Morsure', nombre: 2 }]), { ...c, camp: 'pj' })).toEqual([]);
  });
  it('ignore un nom qui n’est pas une attaque de la fiche', () => {
    expect(enchainementDe(aventure([{ nom: 'Regard', nombre: 2 }, { nom: 'Griffes', nombre: 2 }]), c)).toEqual(['Griffes', 'Griffes']);
  });
  it('se résume en une ligne', () => {
    expect(resumeEnchainement(['Morsure', 'Griffes', 'Griffes'])).toBe('Morsure, Griffes ×2');
  });
});
