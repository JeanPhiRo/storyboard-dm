import { describe, expect, it } from 'vitest';
import type { Scene } from '../../src/modele/pack';
import { avecTexte, poserTextes, texteALire, textesModifies, textesPropres } from '../../src/services/lecture';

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
  it('n’exporte que les textes différents du pack, dans l’ordre de l’aventure', () => {
    const av = {
      introduction: [{ id: 'i', titre: 'Contexte', texte: 't', lire: ['l'], cadresMJ: [{ id: 'c', titre: 'Cadre', texte: 'c' }] }],
      scenes: [{ ...scene(['a', 'b']), titre: 'Pont', numero: 4, groupe: 'Tanière', notes: 'n', presentation: [{ id: 'f', titre: 'Fiche', texte: 'f' }] }],
    } as unknown as Parameters<typeof textesModifies>[0];
    expect(textesModifies(av, { 'intro/i/texte': 't', 's/lire': 'a\n----\nb', 's/notes': 'n' })).toEqual([]);
    expect(textesModifies(av, { 'vieux/notes': 'v', 's/notes': '', 's/lire/0': 'A', 's/presentation/f': 'F', 'intro/c/texte': 'C', 'intro/i/lire/0': 'L' })).toEqual([
      { cle: 'intro/i/lire/0', etape: 'Introduction', rubrique: 'Contexte, à lire aux joueurs', texte: 'L', original: 'l' },
      { cle: 'intro/c/texte', etape: 'Introduction', rubrique: 'Cadre', texte: 'C', original: 'c' },
      { cle: 's/presentation/f', etape: 'Tanière, 4. Pont', rubrique: 'Fiche', texte: 'F', original: 'f' },
      { cle: 's/lire', etape: 'Tanière, 4. Pont', rubrique: 'À lire aux joueurs', texte: 'A\n----\nb', original: 'a\n----\nb' },
      { cle: 's/notes', etape: 'Tanière, 4. Pont', rubrique: 'Notes MJ', texte: '', original: 'n' },
      { cle: 'vieux/notes', etape: 'Absente du pack', rubrique: '', texte: 'v' },
    ]);
  });
  it('au changement de pack, oublie les textes devenus ceux du pack et garde les autres', () => {
    const av = { introduction: [], scenes: [{ ...scene(['a', 'b']), titre: 'Pont', notes: 'n' }, { ...scene(['c']), id: 's2', titre: 'Mare', notes: 'm' }] } as unknown as Parameters<typeof textesPropres>[0];
    expect(textesPropres(av, { 's/lire/0': 'a', 's/lire': 'a\n----\nb', 's/notes': 'n', 's2/lire/0': 'C', 's2/notes': 'M', 'vieux/notes': 'v' }))
      .toEqual({ 's2/lire': 'C', 's2/notes': 'M', 'vieux/notes': 'v' });
  });
});
