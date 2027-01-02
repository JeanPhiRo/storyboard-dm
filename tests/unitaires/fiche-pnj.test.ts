import { describe, expect, it } from 'vitest';
import { cleFaction, placesFaction, sectionsFaction, PLACES_DEPART, PLACES_MONSTRE, cacheesDe, capacitesMonstre, identiteMonstre, garderCachees, cleMonstre, textesMonstre, changerColonne, cleFiche, dialoguesDe, dialoguesDuPack, garderDialogues, garderPlaces, jouerDuPack, monterSection, placesDe, placesDuPack, suivreDits, suivreDitsDuPack, type Section } from '../../src/services/fiche';
import { textesModifies, textesPropres } from '../../src/services/lecture';

const pnj = { id: 'p', nom: 'Daran', description: 'Un elfe.', personnalite: ['Calme', 'Grave'], infos: [] };
const dialogues = [{ pnj: 'p', quand: 'Accueil', texte: 'A' }, { pnj: 'autre', texte: 'X' }, { pnj: 'p', quand: 'Accueil', texte: 'B' }, { pnj: 'p', texte: 'C' }];
const av = { introduction: [], scenes: [{ id: 's', titre: 'Verger', encadres: [], notes: '', dialogues }], pnj: [pnj] } as unknown as Parameters<typeof textesPropres>[0];
const lus = (garde?: string) => dialoguesDe(av, 'p', garde).map((g) => [g.titre, ...g.infos.map((i) => i.texte)]);

describe('Dialogues d’un PNJ', () => {
  it('réunit les répliques qui se suivent dans la même situation', () => {
    expect(lus()).toEqual([['Accueil', 'A', 'B'], ['', 'C']]);
    expect(lus('illisible')).toEqual(lus());
  });
  it('garde les changements du MJ, même quand il retire tout, et oublie les vides', () => {
    const garde = garderDialogues(av, 'p', [{ titre: ' Départ ', infos: [{ id: '1', texte: ' D ' }, { id: '2', texte: ' ' }] }, { titre: 'Vide', infos: [] }]);
    expect(lus(garde)).toEqual([['Départ', 'D']]);
    expect(lus(garderDialogues(av, 'p', []))).toEqual([]);
    expect(garderDialogues(av, 'p', dialoguesDuPack(av, 'p'))).toBeUndefined();
  });
});

describe('Place des sections', () => {
  const toutes = PLACES_DEPART.flat();
  it('monte, descend et change de colonne sans rien perdre', () => {
    expect(monterSection(PLACES_DEPART, 'dialogues', -1, toutes)[0]).toEqual(['dialogues', 'quetes', 'jouer', 'faction']);
    expect(monterSection(PLACES_DEPART, 'quetes', -1, toutes)).toEqual(PLACES_DEPART);
    expect(changerColonne(PLACES_DEPART, 'dialogues', toutes)).toEqual([['quetes', 'jouer', 'faction'], ['reveler', 'dialogues', 'notes']]);
    expect(changerColonne(PLACES_DEPART, 'notes', toutes)).toEqual([['quetes', 'notes', 'dialogues', 'jouer', 'faction'], ['reveler']]);
  });
  it('saute les sections absentes de la fiche', () => {
    const visibles: Section[] = ['quetes', 'jouer', 'reveler', 'notes'];
    expect(monterSection(PLACES_DEPART, 'jouer', -1, visibles)[0]).toEqual(['jouer', 'dialogues', 'quetes', 'faction']);
    expect(changerColonne(PLACES_DEPART, 'notes', ['dialogues', 'jouer', 'reveler', 'notes'])[0]).toEqual(['quetes', 'dialogues', 'notes', 'jouer', 'faction']);
  });
  it('relit les places, oublie l’inconnu et les doublons, replace ce qui manque', () => {
    expect(placesDe(JSON.stringify([['notes', 'zzz'], ['notes', 'quetes']]), PLACES_DEPART)).toEqual([['notes', 'dialogues', 'jouer', 'faction'], ['quetes', 'reveler']]);
    expect(placesDe('illisible', PLACES_DEPART)).toEqual(PLACES_DEPART);
    expect(garderPlaces(PLACES_DEPART, PLACES_DEPART)).toBeUndefined();
  });
});

it('le pack peut donner à un PNJ ses dialogues et l’ordre de départ de ses sections', () => {
  const sien = { ...pnj, dialogues: [{ titre: 'Seul', textes: ['D', 'E'] }], sections: [['dialogues'], ['quetes', 'inconnue']] };
  const a = { ...av, pnj: [sien] } as unknown as typeof av;
  expect(dialoguesDuPack(a, 'p').map((g) => [g.titre, ...g.infos.map((i) => i.texte)])).toEqual([['Seul', 'D', 'E']]);
  const depart = placesDuPack(sien);
  expect(depart).toEqual([['dialogues', 'jouer', 'faction'], ['quetes', 'reveler', 'notes']]);
  expect(placesDe(undefined, depart)).toEqual(depart);
  expect(garderPlaces(depart, depart)).toBeUndefined();
  // Revenir à l'ordre commun est un choix du MJ, à garder.
  expect(placesDe(garderPlaces(PLACES_DEPART, depart), depart)).toEqual(PLACES_DEPART);
  expect(textesPropres(a, { [cleFiche('p', 'sections')]: JSON.stringify(depart), [cleFiche('p', 'dialogues')]: garderDialogues(av, 'p', dialoguesDuPack(a, 'p'))! })).toEqual({});
});

it('les changements de la fiche partent dans l’export et survivent à un nouveau pack', () => {
  const textes = {
    [cleFiche('p', 'description')]: 'Un demi-elfe.', [cleFiche('p', 'jouer')]: '- Joyeux',
    [cleFiche('p', 'dialogues')]: garderDialogues(av, 'p', [])!, [cleFiche('p', 'sections')]: garderPlaces(changerColonne(PLACES_DEPART, 'notes', PLACES_DEPART.flat()), PLACES_DEPART)!,
  };
  expect(textesModifies(av, textes).map((t) => `${t.etape}, ${t.rubrique}`)).toEqual(['Daran, Description', 'Daran, Comment le jouer', 'Daran, Dialogues', 'Daran, Place des sections']);
  expect(textesPropres(av, textes)).toEqual(textes);
  expect(textesPropres(av, { [cleFiche('p', 'jouer')]: jouerDuPack(pnj) })).toEqual({});
});

it('Une réplique dite reste cochée si elle est corrigée ou déplacée, pas si elle est retirée', () => {
  const avant = dialoguesDuPack(av, 'p'); // A et B à l'accueil, puis C
  const [a, b, c] = avant.flatMap((g) => g.infos);
  const dits = { A: 1, C: 3 };
  expect(suivreDits(dits, avant, [{ titre: 'x', infos: [b, { ...a, texte: ' A corrigée ' }, { id: 'neuf', texte: 'D' }] }])).toEqual({ 'A corrigée': 1 });
  expect(suivreDits(dits, avant, [{ titre: 'x', infos: [c, b, { id: 'livre-0-0', texte: 'A' }] }])).toEqual({ A: 1, C: 3 });
});

it('Une réplique corrigée par un nouveau pack reste cochée ; des dialogues remaniés gardent leurs coches par le texte', () => {
  const partie = { pnj: { p: { dits: { A: 1, C: 3 } }, autre: { infos: {} } } } as unknown as Parameters<typeof suivreDitsDuPack>[0];
  const avant = () => dialoguesDuPack(av, 'p');
  const corrige = avant().map((g) => ({ ...g, infos: g.infos.map((i) => ({ ...i, texte: i.texte === 'A' ? 'A corrigée' : i.texte })) }));
  expect(suivreDitsDuPack(partie, avant, () => corrige).pnj.p.dits).toEqual({ 'A corrigée': 1, C: 3 });
  expect(suivreDitsDuPack(partie, avant, () => corrige.slice(1))).toBe(partie);
  expect(suivreDitsDuPack(partie, avant, avant)).toBe(partie);
});

it('garde les sections cachées, et oublie la liste quand tout est affiché', () => {
  expect(cacheesDe(garderCachees(['notes', 'faction']))).toEqual(['faction', 'notes']);
  expect(garderCachees([])).toBeUndefined();
  expect(cacheesDe(undefined)).toEqual([]);
  expect(cacheesDe('illisible')).toEqual([]);
  // Cachée au départ par le pack : réaffichée par le MJ, elle le reste.
  expect(cacheesDe(undefined, ['reveler'])).toEqual(['reveler']);
  expect(garderCachees(['reveler'], ['reveler'])).toBeUndefined();
  expect(cacheesDe(garderCachees([], ['reveler']), ['reveler'])).toEqual([]);
});

it('les changements d’une créature partent dans l’export et survivent à un nouveau pack', () => {
  const gobelin = { id: 'g', nom: 'Gobelin', description: 'Petit.\n\nIl vit en bande.', tactique: ['Ruse'], savoirPlus: 'Du manuel.' };
  const a = { ...av, monstres: [gobelin] } as unknown as typeof av;
  const o = textesMonstre(gobelin);
  expect(o).toEqual({ description: 'Petit.', jouer: '- Ruse', savoir: 'Il vit en bande.\n\nDu manuel.' });
  const textes = {
    [cleMonstre('g', 'description')]: 'Grand.', [cleMonstre('g', 'jouer')]: '', [cleMonstre('g', 'savoir')]: 'Rien.',
    [cleMonstre('g', 'sections')]: garderPlaces(changerColonne(PLACES_MONSTRE, 'savoir', PLACES_MONSTRE.flat()), PLACES_MONSTRE)!, [cleMonstre('g', 'cachees')]: '["savoir"]',
  };
  expect(textesModifies(a, textes).map((t) => `${t.etape}, ${t.rubrique}`)).toEqual(['Description', 'Comment le jouer', 'En savoir plus', 'Place des sections', 'Sections cachées'].map((r) => `Gobelin, ${r}`));
  expect(textesPropres(a, textes)).toEqual(textes);
  expect(textesPropres(a, { [cleMonstre('g', 'savoir')]: o.savoir, [cleMonstre('g', 'cachees')]: '[]' })).toEqual({});
});

it('le tableau d’une créature reprend son identité, le reste va dans ses capacités', () => {
  const competences = [{ nom: 'Discrétion', valeur: '+6' }, { nom: 'Perception passive', valeur: '9' }];
  expect(identiteMonstre({ type: 'Humanoïde (gobelinoïde) de taille Petite · Neutre Mauvais', competences })).toEqual({ type: 'Humanoïde (gobelinoïde)', taille: 'Petite', alignement: 'Neutre Mauvais', passive: '9' });
  expect(identiteMonstre({ type: 'Bête de taille Moyenne · non alignée' })).toMatchObject({ type: 'Bête', alignement: 'Non alignée' });
  expect(identiteMonstre({ type: 'Petite bête' })).toMatchObject({ type: 'Petite bête', taille: '', alignement: '' });
  expect(capacitesMonstre({ competences }).map((c) => c.nom)).toEqual(['Discrétion']);
});

it('les changements d’une faction partent dans l’export et survivent à un nouveau pack', () => {
  const guilde = { id: 'f', nom: 'Guilde', description: 'Des artisans.', but: 'B', methodes: 'M', dire: 'D', sections: [{ titre: 'Secret', texte: 'S', secret: true }, { titre: 'Questions', texte: 'Q', aCote: true }], rangs: [{ nom: 'Apprenti', texte: 'Il débute.' }, { nom: 'Maître', texte: 'Il dirige.', niveau: 5 }] };
  const a = { ...av, factions: [guilde] } as unknown as typeof av;
  const depart = placesFaction(guilde);
  expect(depart).toEqual([['dire', 'but', 'methodes', 'texte:Secret'], ['membres', 'texte:Questions', 'rangs']]);
  expect(sectionsFaction(guilde)[1][2].texte).toBe('1. **Apprenti** : Il débute.\n2. **Maître** (niveau 5 minimum) : Il dirige.');
  const textes = {
    [cleFaction('f', 'description')]: 'Des voleurs.', [cleFaction('f', 'texte:Secret')]: 'Rien.',
    [cleFaction('f', 'sections')]: garderPlaces(changerColonne(depart, 'rangs', depart.flat()), depart)!, [cleFaction('f', 'cachees')]: '["but"]',
  };
  expect(textesModifies(a, textes).map((t) => `${t.etape}, ${t.rubrique}`)).toEqual(['Description', 'Secret', 'Place des sections', 'Sections cachées'].map((r) => `Guilde, ${r}`));
  expect(textesPropres(a, textes)).toEqual(textes);
  expect(textesPropres(a, { [cleFaction('f', 'dire')]: 'D', [cleFaction('f', 'cachees')]: '[]' })).toEqual({});
});
