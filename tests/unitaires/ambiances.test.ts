import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import brut from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { choisir, etapesAvec, fusionner, choixMusiques, convertirMusiques, illustrationPack, illustrer, morceauSuivant, musiqueEtape } from '../../src/services/ambiances';
import { creerPartie } from '../../src/services/partie';
import { vueJoueurs } from '../../src/services/diffusion';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { depotImages } from '../../src/depots/magasins';

import type { Musique, TypeMusique } from '../../src/modele/partie';

const av = Aventure.parse(brut);
const [s1, s2] = av.scenes.map((s) => s.id);

describe('musiques et illustrations par étape', () => {
  it('fixe un choix pour plusieurs étapes et oublie les étapes sans choix', () => {
    const a = choisir({}, [s1, s2], 'ambiance', 'm1');
    expect(a).toEqual({ [s1]: { ambiance: 'm1' }, [s2]: { ambiance: 'm1' } });
    expect(choisir(a, [s1], 'ambiance', undefined)).toEqual({ [s2]: { ambiance: 'm1' } });
    expect(etapesAvec(av, a, 'm1')).toEqual([s1, s2]);
  });

  it('complète les choix de l’aventure par ceux d’une ancienne partie, sans les remplacer', () => {
    expect(fusionner({ [s1]: { ambiance: 'vieux', illustration: 'c' }, [s2]: { ambiance: undefined } }, { [s1]: { ambiance: 'neuf' } }))
      .toEqual({ [s1]: { ambiance: 'neuf', illustration: 'c' }, [s2]: { ambiance: undefined } });
  });

  it('montre l’image choisie aux joueurs, ou celle du pack si le fichier manque', () => {
    const a = { intro: { illustration: 'perso/a' }, [s1]: { illustration: 'perso/a' } };
    const avec = illustrer(av, a, ['perso/a']);
    const p = creerPartie(av, 'Test', 1);
    expect(vueJoueurs(avec, p).image).toBe('perso/a');
    expect(illustrationPack(avec, s1)).toBe('perso/a');
    expect(illustrer(av, a, [])).toEqual(av);
  });

  it('garde les choix dans la sauvegarde', async () => {
    const a = { [s1]: { ambiance: 'm1', illustration: 'perso/a' } };
    expect((await lireSauvegarde(await exporterPartie(creerPartie(av, 'Test', 1), [], 1, {}, a))).ambiances).toEqual(a);
  });

  it('garde les images du MJ quand le pack est remplacé', async () => {
    await depotImages.ecrireTout([['p/a.jpg', new Blob(['x'])], ['p/perso/1', new Blob(['y'])], ['q/a.jpg', new Blob(['z'])]]);
    await depotImages.supprimerPack('p');
    expect(await depotImages.chemins('p')).toEqual(['perso/1']);
    expect(await depotImages.chemins('q')).toEqual(['a.jpg']);
  });
});

describe('quatre types de musique', () => {
  const m = (id: string, type: TypeMusique): Musique => ({ id, titre: id, type, credit: '', fichier: new Blob() });
  const biblio = [m('a1', 'aventure'), m('a2', 'aventure'), m('i1', 'inquietante'), m('c1', 'combat'), m('feu', 'specifique')];

  it('donne la musique par défaut d’une étape, aventure sans choix ou si le morceau n’existe plus', () => {
    const a = { [s1]: { ambiance: 'feu' }, [s2]: { ambiance: 'inquietante' }, intro: { ambiance: 'perdu' } };
    expect([s1, s2, 'intro', 'x'].map((id) => musiqueEtape(a, id, biblio))).toEqual(['feu', 'inquietante', 'aventure', 'aventure']);
    // Un morceau déplacé dans une liste emmène ses étapes.
    expect(musiqueEtape({ [s1]: { ambiance: 'i1' } }, s1, biblio)).toBe('inquietante');
  });

  it('propose le défaut d’abord, et le combat d’abord pendant un combat', () => {
    const a = { [s1]: { ambiance: 'feu' }, [s2]: { ambiance: 'inquietante' } };
    expect(choixMusiques(a, s1, biblio, false)).toEqual(['feu', 'aventure', 'inquietante', 'combat']);
    expect(choixMusiques(a, s2, biblio, false)).toEqual(['inquietante', 'aventure', 'combat']);
    expect(choixMusiques(a, s1, biblio, true)).toEqual(['combat', 'aventure', 'inquietante', 'feu']);
    expect(choixMusiques(a, s2, biblio, true)).toEqual(['combat', 'aventure', 'inquietante']);
  });

  it('enchaîne les morceaux d’une liste et revient au premier', () => {
    const suite = (p?: string) => morceauSuivant(biblio, 'aventure', p)?.id;
    expect([suite(), suite('a1'), suite('a2'), suite('supprimé')]).toEqual(['a1', 'a2', 'a1', 'a1']);
    expect(morceauSuivant(biblio, 'combat', 'c1')?.id).toBe('c1');
    expect(morceauSuivant([], 'combat', undefined)).toBeUndefined();
  });

  it('convertit les morceaux d’ambiance des versions précédentes', () => {
    const vieux = [m('x', 'ambiance' as TypeMusique), m('y', 'ambiance' as TypeMusique), m('c', 'combat')];
    expect(convertirMusiques(vieux, [{ [s1]: { ambiance: 'x' } }]).map((v) => v.type)).toEqual(['specifique', 'aventure', 'combat']);
  });
});
