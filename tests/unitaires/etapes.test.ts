import { describe, expect, it } from 'vitest';
import brut from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { blocsDuChapitre, cheminEtape, nomEtape } from '../../src/services/etapes';
import { vueJoueurs } from '../../src/services/diffusion';
import { creerPartie } from '../../src/services/partie';

const scene = (id: string, plus = {}) => ({ id, chapitre: 'ch1', titre: `Lieu ${id}`, ...plus });
const av = Aventure.parse({
  ...brut,
  chapitres: [{ ...brut.chapitres[0], id: 'ch1' }],
  scenes: [scene('a', { section: 'Voyage' }), scene('b', { section: 'Voyage' }), scene('c', { groupe: 'Tanière', numero: 1 }), scene('d')],
});

describe('étapes', () => {
  it('range les scènes par section, sinon par groupe, sinon à part', () => {
    expect(blocsDuChapitre(av, 'ch1').map((b) => [b.nom, b.scenes.map((s) => s.id)])).toEqual([['Voyage', ['a', 'b']], ['Tanière', ['c']], [undefined, ['d']]]);
  });

  it('donne les titres à déplier pour voir une étape', () => {
    expect(cheminEtape(av, 'intro')).toEqual(['ch1']);
    expect(cheminEtape(av, 'a')).toEqual(['ch1', 'ch1/Voyage']);
    expect(cheminEtape(av, 'c')).toEqual(['ch1', 'ch1/Tanière']);
    expect(cheminEtape(av, 'd')).toEqual(['ch1']);
    expect(cheminEtape(av, undefined)).toEqual([]);
  });

  it('nomme une étape avec son numéro', () => {
    expect(nomEtape(av, 'c')).toBe('1 - Lieu c');
    expect(nomEtape(av, 'intro')).toBe('Introduction');
  });

  it('ne montre jamais la section aux joueurs', () => {
    const p = creerPartie(av, 'X', 1);
    expect(JSON.stringify(vueJoueurs(av, { ...p, ecran: { mode: 'illustration', scene: 'a' } }))).not.toContain('Voyage');
  });
});
