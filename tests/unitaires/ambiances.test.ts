import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import brut from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { choisir, etapesAvec, fusionner, illustrationPack, illustrer } from '../../src/services/ambiances';
import { creerPartie } from '../../src/services/partie';
import { vueJoueurs } from '../../src/services/diffusion';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { depotImages } from '../../src/depots/magasins';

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
    expect(fusionner({ [s1]: { ambiance: 'vieux', combat: 'c' }, [s2]: { ambiance: undefined } }, { [s1]: { ambiance: 'neuf' } }))
      .toEqual({ [s1]: { ambiance: 'neuf', combat: 'c' }, [s2]: { ambiance: undefined } });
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
