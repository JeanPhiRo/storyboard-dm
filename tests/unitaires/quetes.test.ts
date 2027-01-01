import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { attribuerQuete, creerPartie, evenementLibre, evenementsAVenir, evenementsLibres, mouvementBourse, pxEvenement, realiserEvenement, valeurBourse } from '../../src/services/partie';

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

describe('quête attribuée depuis la fiche d’un PNJ', () => {
  const quete = (id: string) => av.quetes.find((q) => q.id === id)!;
  it('coche l’événement prévu, avec ses autres effets', () => {
    const p = attribuerQuete(av, neuve(), quete('q-minerai'), T);
    expect(p.quetes['q-minerai']).toBe('en-cours');
    expect(p.evenements['evt-minerai']).toBe(T);
    expect(p.pnj['pnj-forgeronne'].statut).toBe('rencontre');
    expect(p.inventaire.map((o) => o.nom)).toContain('Carte du filon');
  });
  it('change le seul statut quand aucun événement ne donne la quête', () => {
    const p = attribuerQuete(av, neuve(), quete('q-rats'), T);
    expect(p.quetes['q-rats']).toBe('en-cours');
    expect(p.evenements).toEqual({});
    expect(p.journal.map((j) => j.texte)).toEqual(['Quête « Chasser les rats » : en cours.']);
  });
  it('ne redonne ni les objets ni une quête close', () => {
    const p = attribuerQuete(av, neuve(), quete('q-minerai'), T);
    expect(attribuerQuete(av, p, quete('q-minerai'), T + 1)).toBe(p);
    const close = { ...neuve(), quetes: { 'q-minerai': 'terminee' as const } };
    expect(attribuerQuete(av, close, quete('q-minerai'), T)).toBe(close);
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
});
