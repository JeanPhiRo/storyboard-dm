import { describe, expect, it } from 'vitest';
import { garderLignesVides } from '../../src/composants/Md';

describe('Lignes vides des textes', () => {
  it('garde chaque ligne vide en plus de la première', () => {
    expect(garderLignesVides('a\n\nb')).toBe('a\n\nb');
    expect(garderLignesVides('a\n\n\nb')).toBe('a\n\n&nbsp;\n\nb');
    expect(garderLignesVides('a\n\n\n\nb')).toBe('a\n\n&nbsp;\n\n&nbsp;\n\nb');
    expect(garderLignesVides('a\nb')).toBe('a\nb');
  });
});
