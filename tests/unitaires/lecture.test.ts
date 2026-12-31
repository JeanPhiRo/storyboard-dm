import { describe, expect, it } from 'vitest';
import type { Scene } from '../../src/modele/pack';
import { avecTexte, poserTextes, texteALire } from '../../src/services/lecture';

const scene = (encadres: string[], titresEncadres?: string[]) => ({ id: 's', encadres, titresEncadres }) as unknown as Scene;

describe('Texte à lire aux joueurs', () => {
  it('réunit les encadrés avec un trait, et garde leurs titres', () => {
    expect(texteALire(scene(['a', 'b ']), {})).toEqual({ original: 'a\n----\nb', modifie: undefined });
    expect(texteALire(scene(['a', 'b'], ['Dehors', 'Dedans']), {}).original).toBe('**++Dehors++**\n\na\n----\n**++Dedans++**\n\nb');
    expect(texteALire(scene(['a']), {}).original).toBe('a');
    expect(texteALire(scene([]), {}).original).toBe('');
  });
  it('reprend les encadrés déjà modifiés sans perdre les autres', () => {
    expect(texteALire(scene(['a', 'b']), { 's/lire/0': 'A' }).modifie).toBe('A\n----\nb');
    expect(texteALire(scene(['a', 'b']), { 's/lire/0': 'a' }).modifie).toBeUndefined();
    expect(texteALire(scene(['a', 'b']), { 's/lire/0': 'A', 's/lire': 'tout' }).modifie).toBe('tout');
  });
  it('enregistre le texte réuni à la place des morceaux, et rend celui du livre', () => {
    const t = { 's/lire/0': 'A', 's/lire/1': 'B', 's/notes': 'n', 's2/lire/0': 'x' };
    expect(avecTexte(t, 's/lire', 'tout')).toEqual({ 's/notes': 'n', 's2/lire/0': 'x', 's/lire': 'tout' });
    expect(avecTexte(t, 's/lire', undefined)).toEqual({ 's/notes': 'n', 's2/lire/0': 'x' });
  });
  it('une sauvegarde restaurée l’emporte, ancienne ou récente', () => {
    expect(poserTextes({ 's/lire': 'poste', 's/notes': 'n' }, { 's/lire/0': 'A' })).toEqual({ 's/notes': 'n', 's/lire/0': 'A' });
    expect(poserTextes({ 's/lire/0': 'poste', 's2/lire': 'x' }, { 's/lire': 'A' })).toEqual({ 's2/lire': 'x', 's/lire': 'A' });
  });
});
