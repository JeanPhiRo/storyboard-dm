// Ouvrir la fiche d'une zone depuis le plateau : une lecture du MJ, que rien d'autre ne doit trahir.
import { expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { vueJoueurs } from '../../src/services/diffusion';
import { allerEtape, creerPartie, lireEtape } from '../../src/services/partie';

const av = Aventure.parse(demo);

it('ne change ni les statuts, ni le journal, ni ce que voient les joueurs', () => {
  const neuve = creerPartie(av, 'Test', 1);
  for (const p of [neuve, allerEtape(av, neuve, 's1')]) {
    const lue = lireEtape(p, 's2');
    expect(lue.sceneCourante).toBe('s2');
    expect([lue.scenes, lue.journal]).toEqual([p.scenes, p.journal]);
    expect(vueJoueurs(av, lue)).toEqual(vueJoueurs(av, p));
  }
});
