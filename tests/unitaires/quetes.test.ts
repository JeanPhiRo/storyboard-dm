import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { ajouterObjet, annulerEvenement, changerStatutScene, creerPartie, evenementLibre, evenementsAVenir, evenementsLibres, etapeEvenement, mouvementBourse, noterObjet, pxEvenement, realiserEvenement, retirerObjet, valeurBourse } from '../../src/services/partie';

const av = Aventure.parse(demo);
const T = 1_000_000;
const neuve = () => creerPartie(av, 'Test', T);

describe('bourse commune', () => {
  it('ajoute et retire un montant, avec une trace au journal', () => {
    const p = mouvementBourse(mouvementBourse(neuve(), 'pa', 15, T), 'pa', -10, T);
    expect(p.bourse).toEqual({ po: 0, pa: 5, pc: 0 });
    expect(p.journal.map((j) => j.texte)).toEqual(['Bourse : +15 pa', 'Bourse : −10 pa']);
  });
  it('refuse une dépense plus grande que le contenu', () => {
    const p = mouvementBourse(neuve(), 'po', 3, T);
    expect(mouvementBourse(p, 'po', -4, T)).toBe(p);
  });
  it('convertit en pièces d’or', () => {
    expect(valeurBourse({ po: 3, pa: 115, pc: 600 })).toBeCloseTo(20.5);
  });
});

describe('inventaire', () => {
  it('garde une note par objet et note son retrait', () => {
    let p = noterObjet(ajouterObjet(neuve(), 'corde', 'Corde', undefined, undefined, T), 'corde', 'Portée par Aria');
    expect(p.inventaire[0].note).toBe('Portée par Aria');
    p = retirerObjet(p, 'corde', T);
    expect(p.inventaire).toEqual([]);
    expect(p.journal.at(-1)?.texte).toBe('Sorti de l’inventaire : Corde');
    expect(retirerObjet(p, 'corde', T)).toBe(p);
  });
});

describe('quêtes et événements', () => {
  it('annonce l’événement qui fera avancer une quête, tant qu’il n’est pas arrivé', () => {
    const p = neuve();
    expect(evenementsAVenir(av, p, 'q-rats').map((x) => [x.evenement.id, x.statut])).toEqual([['evt-nid', 'terminee']]);
    expect(evenementsAVenir(av, realiserEvenement(av, p, 'evt-nid', T), 'q-rats')).toEqual([]);
    expect(evenementsAVenir(av, { ...p, quetes: { 'q-rats': 'echouee' } }, 'q-rats')).toEqual([]);
  });
  it('donne les PX d’un événement', () => {
    expect(pxEvenement(av.evenements[0])).toBe(50);
  });
  it('distingue les événements notés à la main de ceux du pack, même renommés', () => {
    const p = evenementLibre(realiserEvenement(av, neuve(), 'evt-nid', T), 'Un loup apprivoisé', T + 1);
    expect(evenementsLibres(av, p).map((e) => e.texte)).toEqual(['Un loup apprivoisé']);
    const renomme = { ...av, evenements: av.evenements.map((e) => ({ ...e, libelle: 'Autre libellé' })) };
    expect(evenementsLibres(renomme, p).map((e) => e.texte)).toEqual(['Un loup apprivoisé']);
  });
  it('retient l’étape en cours quand l’événement arrive, pas celle du pack', () => {
    const enS1 = changerStatutScene(neuve(), 's1', 'en-cours');
    let p = evenementLibre(realiserEvenement(av, enS1, 'evt-nid', T), 'Un loup apprivoisé', T + 1);
    p = changerStatutScene(p, 's2', 'en-cours');
    expect(etapeEvenement(p, 'evt-nid')).toBe('s1');
    expect(evenementsLibres(av, p)[0].scene).toBe('s1');
    p = realiserEvenement(av, annulerEvenement(av, p, 'evt-nid', T + 2), 'evt-nid', T + 3);
    expect(etapeEvenement(p, 'evt-nid')).toBe('s2');
  });
  it('ne devine pas l’étape d’une ancienne partie', () => {
    const p = realiserEvenement(av, neuve(), 'evt-nid', T);
    expect(etapeEvenement({ ...p, journal: p.journal.map(({ scene: _, ...j }) => j) }, 'evt-nid')).toBeUndefined();
  });
});
