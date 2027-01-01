import 'fake-indexeddb/auto';
import JSZip from 'jszip';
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
const musique = { id: 'm1', titre: 'Grotte', type: 'specifique' as const, credit: '', fichier: new Blob([new Uint8Array([4, 5])], { type: 'audio/mpeg' }) };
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
    expect(s.fichiers.musiques[0]).toMatchObject({ id: 'm1', titre: 'Grotte', type: 'specifique' });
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

  it('refuse une partie abîmée en citant l’endroit, et conserve les champs inconnus', async () => {
    const p = creerPartie(av, 'Test', 1);
    const lire = (partie: unknown) => lireSauvegarde(new Blob([JSON.stringify({ type: 'storyboard-dm-sauvegarde', format: 1, exporteLe: 1, joueurs: [], partie })]));
    await expect(lire({ ...p, bourse: { po: 'x', pa: 0, pc: 0 } })).rejects.toThrow('abîmée (partie.bourse.po)');
    await expect(lire({ ...p, seances: [] })).rejects.toThrow('abîmée (partie.seances)');
    await expect(lire({ ...p, journal: undefined })).rejects.toThrow('abîmée (partie.journal)');
    await expect(lire(undefined)).rejects.toThrow('abîmée (partie)');
    expect((await lire({ ...p, futur: 3 })).partie).toEqual({ ...p, futur: 3 });
  });

  it('annonce une version plus récente avant de juger sa structure', async () => {
    await expect(lireSauvegarde(new Blob(['{"type":"storyboard-dm-sauvegarde","format":99}']))).rejects.toThrow('plus récente');
  });

  it('récupère la partie même si des fichiers joints manquent', async () => {
    const p = creerPartie(av, 'Test', 1);
    const abimer = async (f: (z: JSZip) => void) => {
      const zip = await JSZip.loadAsync(await (await exporterPartie(p, [], 5, {}, {}, { images: [['perso/x', image]], musiques: [musique] })).arrayBuffer());
      f(zip);
      return lireSauvegarde(new Blob([await zip.generateAsync({ type: 'arraybuffer' })]));
    };
    const sansMusique = await abimer((z) => z.remove('musiques/m1'));
    expect([sansMusique.partie.id, sansMusique.fichiers.images.length, sansMusique.manquants]).toEqual([p.id, 1, 1]);
    const sansListe = await abimer((z) => z.file('fichiers.json', '{'));
    expect([sansListe.partie.id, sansListe.fichiers.images.length, sansListe.manquants]).toEqual([p.id, 0, 2]);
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

describe('portraits des personnages', () => {
  const avec = (nom: string, portrait: string) => ({ ...creerPartie(av, nom, 1), personnages: [{ id: 'a', joueurId: 'j', nom: 'A', classe: '', langues: ['Commun'], portrait, pvMax: 8, ca: 12, perception: 10, niveau: 1, objectif: '', notes: '' }] });

  it('gardent les langues et le portrait dans la sauvegarde', async () => {
    const p = avec('Portrait', 'perso/portraits/1');
    const s = await lireSauvegarde(await exporterPartie(p, [], 5, {}, {}, { images: [['perso/portraits/1', image]], musiques: [] }));
    expect(s.partie.personnages[0]).toMatchObject({ langues: ['Commun'], portrait: 'perso/portraits/1' });
    expect(s.fichiers.images.map(([x]) => x)).toEqual(['perso/portraits/1']);
  });

  it('ne sont effacés que si aucune partie ne les utilise, et jamais les autres images du MJ', async () => {
    const chemins = ['perso/portraits/1', 'perso/portraits/2', 'perso/illustration'];
    await depotImages.ecrireTout(chemins.map((x) => [`rangement/${x}`, image]));
    useMagasin.setState({ parties: [{ ...avec('Copie', 'perso/portraits/1'), packId: 'rangement' }] });
    await useMagasin.getState().rangerPortraits('rangement');
    expect((await depotImages.chemins('rangement')).sort()).toEqual(['perso/illustration', 'perso/portraits/1']);
  });
});
