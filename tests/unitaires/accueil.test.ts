import { describe, expect, it } from 'vitest';
import brut from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { comparerVersions, erreurNom, etapeEnCours, libelleVersion, nombreJoueurs, nomFichierExport, nomLibre, nomsUniques } from '../../src/services/accueil';
import { changerStatutScene, creerPartie } from '../../src/services/partie';


const av = Aventure.parse(brut);
const lames = creerPartie(av, 'Les Lames', 1);

describe('accueil', () => {
  it('refuse un nom vide ou déjà pris, sans tenir compte des accents, de la casse et de la ponctuation', () => {
    expect(erreurNom([lames], '  ')).toMatch(/Donne un nom/);
    expect(erreurNom([lames], ' les lamés ! ')).toMatch(/déjà ce nom/);
    expect(erreurNom([lames], 'Les Lames 2')).toBeNull();
    expect(erreurNom([lames], 'Les Lames', lames.id)).toBeNull();
    expect(nomLibre([lames], 'Les Lames')).toBe('Les Lames (2)');
  });

  it('distingue les anciennes parties de même nom ; la plus ancienne garde le sien', () => {
    const b = creerPartie(av, 'Les Lames', 2);
    const c = creerPartie(av, 'Les Lames (2)', 3);
    const d = creerPartie(av, 'Les Lames', 4);
    expect(nomsUniques([d, b, c, lames]).map((p) => p.nom)).toEqual(['Les Lames (4)', 'Les Lames (3)', 'Les Lames (2)', 'Les Lames']);
  });

  it('nomme le fichier avec le nom de l’aventure et la date locale', () => {
    expect(nomFichierExport('Les Lames d’Été (2)', new Date(2026, 0, 5, 0, 30))).toBe('Les-Lames-d-Été-2_2026-01-05.sbdm');
  });

  it('lit un pack sans version et compare les numéros', () => {
    const { version: _, ...sans } = brut;
    expect(libelleVersion(Aventure.parse(sans))).toBe('sans version');
    expect(comparerVersions('1.10', '1.9')).toBeGreaterThan(0);
    expect(comparerVersions('1.0', undefined)).toBeGreaterThan(0);
    expect(comparerVersions(undefined, undefined)).toBe(0);
  });

  it('donne l’étape en cours et compte les joueurs une seule fois', () => {
    expect(etapeEnCours(av, lames)).toEqual({ titre: 'Introduction', detail: 'Pas encore commencée' });
    const s = av.scenes[0];
    expect(etapeEnCours(av, changerStatutScene(lames, s.id, 'en-cours')).titre).toContain(s.titre);
    const perso = { id: 'a', joueurId: 'j1', nom: '', classe: '', pvMax: 1, ca: 1, perception: 1, niveau: 1, objectif: '', notes: '' };
    expect(nombreJoueurs({ ...lames, personnages: [perso, { ...perso, id: 'b' }, { ...perso, id: 'c', joueurId: 'j2' }] })).toBe(2);
  });
});
