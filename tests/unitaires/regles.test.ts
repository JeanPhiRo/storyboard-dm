import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import { ajouterObjet, ajouterPx, basculerPresence, creerPartie, niveauPourPx, realiserEvenement } from '../../src/services/partie';
import { modifierPv, preparerCombat, terminerCombat, tourSuivant } from '../../src/services/combat';
import { vueJoueurs } from '../../src/services/diffusion';
import type { Partie } from '../../src/modele/partie';

const av = Aventure.parse(demo);
const T = 1_000_000;

function avecGroupe(): Partie {
  let p = creerPartie(av, 'Test', T);
  p = { ...p, personnages: [
    { id: 'a', joueurId: 'j1', nom: 'Aria', classe: '', pvMax: 10, ca: 14, perception: 12, niveau: 1, objectif: '', notes: '' },
    { id: 'b', joueurId: 'j2', nom: 'Bram', classe: '', pvMax: 12, ca: 16, perception: 10, niveau: 1, objectif: '', notes: '' },
  ] };
  return basculerPresence(basculerPresence(p, 'a'), 'b');
}

describe('PX et niveaux', () => {
  it('suit la table des niveaux', () => {
    expect(niveauPourPx(0)).toBe(1);
    expect(niveauPourPx(299)).toBe(1);
    expect(niveauPourPx(300)).toBe(2);
    expect(niveauPourPx(900)).toBe(3);
  });
  it('note le passage de niveau au journal', () => {
    const p = ajouterPx(creerPartie(av, 'x', T), 300, 'test', T);
    expect(p.px).toBe(300);
    expect(p.journal.map((j) => j.type)).toEqual(['px', 'note']);
  });
});

describe('événements clefs', () => {
  it('applique tous les effets une seule fois', () => {
    let p = realiserEvenement(av, creerPartie(av, 'x', T), 'evt-nid', T);
    p = realiserEvenement(av, p, 'evt-nid', T + 1);
    expect(p.quetes['q-rats']).toBe('terminee');
    expect(p.pnj['pnj-meunier'].infos.i1).toBe(T);
    expect(p.px).toBe(50);
    expect(p.journal.filter((j) => j.type === 'evenement')).toHaveLength(1);
  });
  it('ajoute la monnaie d’un trésor à la bourse, une seule fois', () => {
    let p = ajouterObjet(creerPartie(av, 'x', T), 'obj-sac', 'Sac', undefined, { po: 2, pa: 5, pc: 0 }, T);
    p = ajouterObjet(p, 'obj-sac', 'Sac', undefined, { po: 2, pa: 5, pc: 0 }, T);
    expect(p.bourse).toEqual({ po: 2, pa: 5, pc: 0 });
  });
});

describe('combat', () => {
  it('reprend les présents et les créatures prévues, triés par initiative', () => {
    const c = preparerCombat(av, avecGroupe(), 's2', () => 10);
    expect(c.combattants.filter((x) => x.camp === 'pj')).toHaveLength(2);
    expect(c.combattants.filter((x) => x.camp === 'monstre')).toHaveLength(3);
    expect(c.combattants[0].camp).toBe('monstre'); // 10 + 2 > 0
  });
  it('passe les monstres à 0 PV et change de round', () => {
    let c = preparerCombat(av, avecGroupe(), 's2', () => 10);
    c = modifierPv(c, c.combattants[1].id, -99);
    c = tourSuivant(c);
    expect(c.actif).toBe(2);
    c = tourSuivant(tourSuivant(tourSuivant(c)));
    expect(c.round).toBe(2);
  });
  it('partage les PX des vaincus entre les personnages', () => {
    const p = avecGroupe();
    let c = preparerCombat(av, p, 's2', () => 10);
    c.combattants.filter((x) => x.camp === 'monstre').forEach((x) => { c = modifierPv(c, x.id, -99); });
    const fin = terminerCombat(av, { ...p, combat: c }, T);
    expect(fin.combat).toBeNull();
    expect(fin.px).toBe(37); // 75 PX / 2
  });
});

describe('écran des joueurs', () => {
  it('ne montre que les zones révélées et jamais les pions cachés', () => {
    let p = avecGroupe();
    p = { ...p, scenes: { ...p.scenes, s1: { statut: 'en-cours', revelee: true } }, ecran: { mode: 'carte', scene: 's2' } };
    const c = preparerCombat(av, p, 's2', () => 10);
    c.combattants[0].cache = true;
    const v = vueJoueurs(av, { ...p, combat: c });
    expect(v.carte?.zones.map((z) => z.id)).toEqual(['s1']);
    expect(v.pions).toHaveLength(c.combattants.length - 1);
    expect(JSON.stringify(v)).not.toContain('meunier');
  });
});

describe('Repères de la carte de la région', () => {
  const sceneCombat = av.scenes.find((s) => s.creatures.length > 0)!;
  const avR = { ...av, carteRegion: 'region.jpg', reperesRegion: [{ id: 'r', libelle: 'Embuscade', x: 0.5, y: 0.5, apres: sceneCombat.id }] };
  const surRegion = (p: Partie): Partie => ({ ...p, ecran: { mode: 'region' } });
  it('apparaît une fois le combat terminé et disparaît si le combat est relancé', () => {
    let p = avecGroupe();
    expect(vueJoueurs(avR, surRegion(p)).reperes).toHaveLength(0);
    p = { ...p, combat: preparerCombat(avR, p, sceneCombat.id) };
    p = terminerCombat(avR, p, T);
    expect(p.scenes[sceneCombat.id].statut).toBe('videe');
    expect(vueJoueurs(avR, surRegion(p)).reperes.map((r) => r.libelle)).toEqual(['Embuscade']);
    p = { ...p, scenes: { ...p.scenes, [sceneCombat.id]: { ...p.scenes[sceneCombat.id], statut: 'en-cours' } } };
    expect(vueJoueurs(avR, surRegion(p)).reperes).toHaveLength(0);
  });
});

describe('Une seule scène en cours', () => {
  it('passe l’ancienne scène en cours à « visitée »', async () => {
    const { changerStatutScene, sceneEnCours } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    let p = changerStatutScene(creerPartie(av, 'x', T), a.id, 'en-cours');
    p = changerStatutScene(p, b2.id, 'en-cours');
    expect(p.scenes[a.id].statut).toBe('visitee');
    expect(sceneEnCours(p)).toBe(b2.id);
  });
  it('répare une ancienne partie avec plusieurs scènes en cours', async () => {
    const { uneSeuleEnCours } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    const p0 = creerPartie(av, 'x', T);
    const p = { ...p0, sceneCourante: b2.id, scenes: { ...p0.scenes, [a.id]: { statut: 'en-cours' as const, revelee: false }, [b2.id]: { statut: 'en-cours' as const, revelee: true } } };
    const r = uneSeuleEnCours(p);
    expect(r.scenes[b2.id].statut).toBe('en-cours');
    expect(r.scenes[a.id].statut).toBe('visitee');
  });
});

describe('Illustration montrée au passage d’une étape', () => {
  it('montre l’illustration de l’étape, sinon celle de la dernière étape terminée, une seule fois', async () => {
    const { passerEnCours, changerStatutScene } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    const avI = { ...av, scenes: av.scenes.map((s) => (s.id === a.id ? { ...s, illustration: 'a.jpg' } : { ...s, illustration: undefined })) };
    let p = creerPartie(avI, 'x', T);
    expect(p.ecran).toEqual({ mode: 'illustration', scene: 'intro' });
    p = passerEnCours(avI, p, a.id);
    expect(p.ecran.scene).toBe(a.id);
    expect(vueJoueurs(avI, p).image).toBe('a.jpg');
    p = { ...p, ecran: { mode: 'noir' } };
    expect(passerEnCours(avI, p, a.id).ecran.mode).toBe('noir'); // déjà en cours : rien ne change
    p = passerEnCours(avI, changerStatutScene(p, a.id, 'videe'), b2.id);
    expect(p.ecran.illustrationDe).toBe(a.id);
    expect(vueJoueurs(avI, p).image).toBe('a.jpg');
  });
});

describe('Précédente / Suivante', () => {
  it('une étape terminée rouverte redevient terminée en la quittant, sans cacher son repère', async () => {
    const { allerEtape, changerStatutScene, estTerminee, passerEnCours } = await import('../../src/services/partie');
    const [a, b2] = av.scenes;
    let p = changerStatutScene(passerEnCours(av, creerPartie(av, 'x', T), a.id), a.id, 'videe');
    p = allerEtape(av, p, b2.id);
    p = allerEtape(av, p, a.id); // retour en arrière
    expect(p.scenes[a.id].statut).toBe('en-cours');
    expect(estTerminee(p, a.id)).toBe(true);
    expect(p.scenes[b2.id].statut).toBe('visitee');
    p = allerEtape(av, p, b2.id);
    expect(p.scenes[a.id].statut).toBe('videe');
    // Remise manuelle sur « En cours » : n'est plus considérée comme terminée
    p = passerEnCours(av, p, a.id);
    expect(estTerminee(p, a.id)).toBe(false);
  });
});

describe('Suivante depuis l’introduction', () => {
  it('termine l’introduction, mais une scène quittée reste visitée', async () => {
    const { creerPartie, allerEtape, ordreEtapes } = await import('../../src/services/partie');
    let p = creerPartie(av, 'T');
    const [, s1, s2] = ordreEtapes(av);
    p = allerEtape(av, p, s1);
    expect(p.scenes.intro.statut).toBe('videe');
    p = allerEtape(av, p, s2);
    expect(p.scenes[s1].statut).toBe('visitee');
  });
});

describe('PX par monstres et événements', () => {
  it('un combat relancé ne redonne pas les PX déjà attribués', async () => {
    const { propositionPx } = await import('../../src/services/combat');
    const p = avecGroupe();
    let c = preparerCombat(av, p, 's2', () => 10);
    c.combattants.filter((x) => x.camp === 'monstre').forEach((x) => { c = modifierPv(c, x.id, -99); });
    let fin = terminerCombat(av, { ...p, combat: c }, T, { comptes: 2, parPj: 37 });
    expect(fin.pxDonnes?.['combat:s2']).toBe(37);
    const c2 = preparerCombat(av, fin, 's2', () => 10);
    expect(propositionPx(av, { ...fin, combat: c2 }).deja).toBe(37);
    fin = terminerCombat(av, { ...fin, combat: c2 }, T, { comptes: 0, parPj: 0 });
    expect(fin.px).toBe(37);
  });
  it('un événement donne ses PX une fois et les retire quand on le décoche', async () => {
    const { realiserEvenement, annulerEvenement } = await import('../../src/services/partie');
    const avE = { ...av, evenements: [{ id: 'e', libelle: 'Collet évité', detail: '', effets: [{ type: 'px' as const, montant: 10 }] }] };
    let p = realiserEvenement(avE, avecGroupe(), 'e', T);
    expect(p.px).toBe(10);
    p = annulerEvenement(avE, p, 'e', T);
    expect(p.px).toBe(0);
    p = realiserEvenement(avE, p, 'e', T);
    expect(p.px).toBe(10);
  });
});
