import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import brut from '../../exemples/pack-demo/aventure.json';
import { depotImages, depotMusiques, depotReglages } from '../../src/depots/magasins';
import { useMagasin } from '../../src/etat/magasin';
import { Aventure } from '../../src/modele/pack';
import { copieAncienne } from '../../src/services/accueil';
import { exporterPartie, lireSauvegarde, type Sauvegarde } from '../../src/services/import-export';
import { creerPartie } from '../../src/services/partie';

const av = Aventure.parse(brut);
const JOUR = 86_400_000;
const image = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
const musique = { id: 'm1', titre: 'Grotte', type: 'ambiance' as const, credit: '', fichier: new Blob([new Uint8Array([4, 5])], { type: 'audio/mpeg' }) };
const octets = async (b: Blob) => [...new Uint8Array(await b.arrayBuffer())];

describe('sauvegarde complète', () => {
  it('contient les images et les musiques du MJ', async () => {
    const p = creerPartie(av, 'Test', 1);
    const s = await lireSauvegarde(await exporterPartie(p, [], 5, { a: 'b' }, {}, { images: [['perso/x', image]], musiques: [musique] }));
    expect(s.partie).toEqual(p);
    expect(s.textes).toEqual({ a: 'b' });
    expect(s.fichiers.images[0][0]).toBe('perso/x');
    expect(s.fichiers.images[0][1].type).toBe('image/png');
    expect(await octets(s.fichiers.images[0][1])).toEqual([1, 2, 3]);
    expect(s.fichiers.musiques[0]).toMatchObject({ id: 'm1', titre: 'Grotte', type: 'ambiance' });
    expect(s.fichiers.musiques[0].fichier.type).toBe('audio/mpeg');
    expect(await octets(s.fichiers.musiques[0].fichier)).toEqual([4, 5]);
  });

  it('ignore une image qui remplacerait celle du pack', async () => {
    const s = await lireSauvegarde(await exporterPartie(creerPartie(av, 'Test', 1), [], 5, {}, {}, { images: [['carte.jpg', image]], musiques: [] }));
    expect(s.fichiers.images).toEqual([]);
  });

  it('lit encore une ancienne sauvegarde et refuse un autre fichier', async () => {
    const ancienne: Sauvegarde = { type: 'storyboard-dm-sauvegarde', format: 1, exporteLe: 1, partie: creerPartie(av, 'Test', 1), joueurs: [] };
    expect((await lireSauvegarde(new Blob([JSON.stringify(ancienne)]))).fichiers).toEqual({ images: [], musiques: [] });
    for (const x of ['bonjour', 'null', '', 'PK abîmé']) await expect(lireSauvegarde(new Blob([x]))).rejects.toThrow('n’est pas une sauvegarde');
  });

  it('remet les fichiers à la restauration, sans toucher à ceux déjà présents', async () => {
    await depotMusiques.ecrire({ ...musique, titre: 'Renommée' });
    const p = creerPartie(av, 'Restaurée', 1);
    const s = await lireSauvegarde(await exporterPartie(p, [], 7, {}, {}, { images: [['perso/x', image]], musiques: [musique, { ...musique, id: 'm2' }] }));
    await useMagasin.getState().restaurer(s, 'Restaurée');
    expect(await octets((await depotImages.lire(`${av.id}/perso/x`))!)).toEqual([1, 2, 3]);
    expect((await depotMusiques.toutes()).map((m) => m.titre).sort()).toEqual(['Grotte', 'Renommée']);
    expect(await depotReglages.lire('copies')).toEqual({ [p.id]: 7 });
  });
});

describe('rappel d’export', () => {
  it('seulement si la partie a changé et que la copie a plus de 7 jours', () => {
    const p = { creeLe: 0, modifieLe: 2 * JOUR };
    expect(copieAncienne(p, undefined, 6 * JOUR)).toBe(false);
    expect(copieAncienne(p, undefined, 8 * JOUR)).toBe(true);
    expect(copieAncienne(p, JOUR, 7 * JOUR)).toBe(false);
    expect(copieAncienne(p, JOUR, 9 * JOUR)).toBe(true);
    expect(copieAncienne(p, 3 * JOUR, 30 * JOUR)).toBe(false);
  });
});
