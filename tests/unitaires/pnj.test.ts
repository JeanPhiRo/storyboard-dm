// PNJ : statut et situation séparés, parties anciennes reprises, portraits montrés aux joueurs sans rien dévoiler.
import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { vueJoueurs } from '../../src/services/diffusion';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { changerSituationPnj, changerStatutPnj, choisirSituationPnj, creerPartie, ecranPour, passerEnCours, pnjConnu, realiserEvenement, reprendreStatutsPnj } from '../../src/services/partie';

import { basculerPortrait, deplacerHabitant, habitantsDe, montrerPresent, montrerSurCarte, nomSousPion, pnjParChapitre, portraitsVus, presentsDe, ramenerHabitant } from '../../src/services/habitants';
import { ouvrirPreparation, preparerCombat } from '../../src/services/combat';
import { explorationDe, ouvrirPlateau } from '../../src/services/exploration';
import { ecranEtape, revelerScene } from '../../src/services/partie';

const base = Aventure.parse(demo);
const meunier = 'pnj-meunier', forgeronne = 'pnj-forgeronne';
const av = { ...base, pnj: [...base.pnj, { ...base.pnj[0], id: 'pnj-3', nom: 'Trois' }, { ...base.pnj[0], id: 'pnj-4', nom: 'Quatre' }].map((p) => ({ ...p, portrait: `${p.id}.webp` })) };
const neuve = (): Partie => creerPartie(av, 'Test', 1);

describe('statut et situation', () => {
  it('range captif, en fuite et mort dans la situation, sans perdre la relation', () => {
    const p = changerStatutPnj(changerStatutPnj(neuve(), meunier, 'hostile'), meunier, 'mort');
    expect(p.pnj[meunier]).toMatchObject({ statut: 'hostile', situation: 'mort' });
    expect(changerStatutPnj(p, meunier, 'allie').pnj[meunier]).toMatchObject({ statut: 'allie', situation: 'mort' });
  });
  it('un événement « rencontré » ne fait pas redescendre un allié', () => {
    const avR = { ...av, evenements: [{ id: 'r', libelle: 'Livré', detail: '', effets: [{ type: 'statutPnj' as const, pnj: meunier, statut: 'rencontre' as const }] }] };
    expect(realiserEvenement(avR, changerStatutPnj(neuve(), meunier, 'allie'), 'r').pnj[meunier].statut).toBe('allie');
    expect(realiserEvenement(avR, changerStatutPnj(neuve(), meunier, 'inconnu'), 'r').pnj[meunier].statut).toBe('rencontre');
  });
  it('un événement peut changer les deux à la fois', () => {
    const avE = { ...av, evenements: [{ ...av.evenements[0], id: 'e', effets: [{ type: 'statutPnj' as const, pnj: meunier, statut: 'allie' as const, situation: 'libre' as const }] }] };
    const p = realiserEvenement(avE, changerSituationPnj(neuve(), meunier, 'captif'), 'e');
    expect(p.pnj[meunier]).toMatchObject({ statut: 'allie', situation: 'libre' });
  });
  it('note le changement au journal, pas un choix identique', () => {
    const p = neuve(), x = av.pnj[0];
    expect(choisirSituationPnj(p, x, 'libre', 'Libre')).toBe(p);
    expect(choisirSituationPnj(p, x, 'captif', 'Captif').journal.at(-1)?.texte).toBe('Le meunier : situation « Captif ».');
  });
  it('donne la situation de départ du pack une fois, sauf si le statut a déjà changé', () => {
    const avS = { ...av, pnj: av.pnj.map((p) => (p.id === forgeronne ? { ...p, situationInitiale: 'captif' as const } : p)) };
    const p = reprendreStatutsPnj(avS, neuve());
    expect(p.pnj[forgeronne]).toMatchObject({ statut: 'inconnu', situation: 'captif' });
    expect(pnjConnu(p, forgeronne)).toBe(false);
    const libre = changerSituationPnj(p, forgeronne, 'libre');
    expect(reprendreStatutsPnj(avS, libre)).toBe(libre);
    expect(reprendreStatutsPnj(avS, changerStatutPnj(neuve(), forgeronne, 'allie')).pnj[forgeronne]).toMatchObject({ statut: 'allie', situation: 'libre' });
  });
  it('donne sa situation de départ à un PNJ ajouté par un pack plus récent que la partie', () => {
    const avS = { ...av, pnj: av.pnj.map((p) => (p.id === forgeronne ? { ...p, situationInitiale: 'captif' as const } : p)) };
    const { [forgeronne]: _, ...autres } = neuve().pnj;
    const p = reprendreStatutsPnj(avS, { ...neuve(), pnj: autres });
    expect(p.pnj[forgeronne]).toMatchObject({ statut: 'inconnu', situation: 'captif' });
    expect(reprendreStatutsPnj(avS, p)).toBe(p);
  });
  it('reprend une partie d’avant la séparation', () => {
    const p = neuve();
    const ancienne: Partie = { ...p, pnj: { ...p.pnj, [forgeronne]: { statut: 'en-fuite', infos: { i: 5 }, notes: 'n', initial: 'inconnu' } } };
    const r = reprendreStatutsPnj(av, ancienne);
    expect(r.pnj[forgeronne]).toEqual({ statut: 'rencontre', situation: 'en-fuite', connu: true, infos: { i: 5 }, notes: 'n', initial: 'inconnu' });
    expect(reprendreStatutsPnj(av, r)).toBe(r);
  });
});

describe('PNJ montrés aux joueurs', () => {
  it('trois au plus, le plus ancien s’en va, et chacun se retire', () => {
    let p = neuve();
    for (const id of [meunier, forgeronne, 'pnj-3', 'pnj-4']) p = basculerPortrait(av, p, id);
    expect(p.ecran.pnj).toEqual([forgeronne, 'pnj-3', 'pnj-4']);
    p = basculerPortrait(av, p, 'pnj-3');
    expect(vueJoueurs(av, p).pnj?.map((q) => q.image)).toEqual(['pnj-forgeronne.webp', 'pnj-4.webp']);
  });
  it('n’envoie ni nom, ni fiche, ni situation', () => {
    const p = changerSituationPnj(basculerPortrait(av, basculerPortrait(av, changerStatutPnj(neuve(), meunier, 'allie'), forgeronne), meunier), meunier, 'captif');
    const vue = vueJoueurs(av, p);
    expect(vue.pnj).toEqual([{ image: 'pnj-forgeronne.webp' }, { image: 'pnj-meunier.webp' }]);
    for (const secret of ['forgeronne"', 'Le meunier', 'Fléau', 'Neutre', 'captif', 'carac']) expect(JSON.stringify(vue)).not.toContain(secret);
  });
  it('quitte la carte pour l’illustration, et tout autre écran les retire', () => {
    const p = basculerPortrait(av, { ...neuve(), ecran: { mode: 'carte' } }, meunier);
    expect([p.ecran.mode, portraitsVus(av, p).some((x) => x.id === meunier)]).toEqual(['illustration', true]);
    expect(ecranPour(av, p, 'carte').pnj).toBeUndefined();
    expect(passerEnCours(av, p, 'h-forge').ecran.pnj).toEqual([meunier]);
    expect(ecranEtape(av, p, 'h-forge').pnj).toBeUndefined();
  });
  it('survit à la sauvegarde', async () => {
    const p = changerSituationPnj(basculerPortrait(av, neuve(), meunier), meunier, 'mort');
    expect((await lireSauvegarde(await exporterPartie(p, []))).partie).toEqual(p);
  });
});

describe('PNJ présents dans un lieu et sur la carte du village', () => {
  const ouvert = (p: Partie): Partie => passerEnCours(av, p, 'h-forge');
  const present = (p: Partie, scene: string) => presentsDe(av, p, scene).map((x) => x.id);
  const surCarte = (p: Partie, id = forgeronne) => habitantsDe(av, p, 'h-pont').find((h) => h.pnj.id === id);
  const illustre = (p: Partie, scene: string): Partie => ({ ...p, ecran: { mode: 'illustration', scene } });
  const carte = (p: Partie): Partie => ({ ...p, ecran: { mode: 'carte', scene: 'h-forge' } });

  it('un habitant est caché, puis montré à côté de l’illustration et sur la carte d’un même geste', () => {
    let p = ouvert(neuve());
    expect(surCarte(p)).toMatchObject({ montre: false, compagnon: false });
    expect(vueJoueurs(av, carte(p)).habitants).toEqual([]);
    p = montrerPresent(p, forgeronne, true);
    expect(vueJoueurs(av, illustre(p, 'h-forge')).pnj).toEqual([{ image: 'pnj-forgeronne.webp' }]);
    expect(vueJoueurs(av, illustre(p, 'h-pont')).pnj).toEqual([]);
    const vus = vueJoueurs(av, carte(p)).habitants!;
    expect(vus).toHaveLength(1);
    expect(JSON.stringify(vus)).not.toMatch(/forgeronne"|La forgeronne/);
    // Connu : son nom sous le pion, toujours pas à côté de l'illustration.
    const connue = changerStatutPnj(p, forgeronne, 'rencontre');
    expect(vueJoueurs(av, carte(connue)).habitants![0].nom).toBe('La forgeronne');
    expect(JSON.stringify(vueJoueurs(av, illustre(connue, 'h-forge')).pnj)).not.toContain('La forgeronne');
    expect(vueJoueurs(av, carte(changerStatutPnj(connue, forgeronne, 'inconnu'))).habitants![0].nom).toBeUndefined();
    p = montrerPresent(p, forgeronne, false);
    expect([vueJoueurs(av, carte(p)).habitants, vueJoueurs(av, illustre(p, 'h-forge')).pnj]).toEqual([[], []]);
  });
  it('montré dans un quartier encore caché, il n’est pas envoyé', () => {
    const p = montrerPresent(neuve(), forgeronne, true);
    expect(surCarte(p)).toMatchObject({ montre: true, dansLOmbre: true });
    expect(vueJoueurs(av, { ...p, ecran: { mode: 'carte', scene: 'h-pont' } }).habitants).toEqual([]);
  });
  it('un compagnon est sur la carte et présent partout ; son portrait reste au choix, et on peut l’isoler', () => {
    let p = changerSituationPnj(ouvert(neuve()), meunier, 'avec-le-groupe');
    expect([present(p, 's1'), present(p, 'h-pont'), present(p, 'h-forge')]).toEqual([[meunier], [meunier], [forgeronne, meunier]]);
    expect(vueJoueurs(av, carte(p)).habitants).toHaveLength(1);
    expect(vueJoueurs(av, illustre(p, 'h-pont')).pnj).toEqual([]);
    p = montrerPresent(p, meunier, true);
    expect(vueJoueurs(av, illustre(p, 'h-pont')).pnj).toHaveLength(1);
    p = montrerSurCarte(p, surCarte(p, meunier)!, false);
    expect([vueJoueurs(av, carte(p)).habitants, vueJoueurs(av, illustre(p, 'h-pont')).pnj]).toEqual([[], []]);
    p = montrerSurCarte(p, surCarte(p, meunier)!, true);
    expect(vueJoueurs(av, carte(p)).habitants).toHaveLength(1);
  });
  it('mort, captif ou en fuite : plus au village', () => {
    for (const s of ['mort', 'captif', 'en-fuite'] as const) {
      const p = changerSituationPnj(montrerPresent(ouvert(neuve()), forgeronne, true), forgeronne, s);
      expect([present(p, 'h-forge'), surCarte(p), vueJoueurs(av, illustre(p, 'h-forge')).pnj]).toEqual([[], undefined, []]);
    }
    expect(present(changerSituationPnj(neuve(), meunier, 'captif'), 's2')).toEqual([meunier]);
    expect(present(changerSituationPnj(neuve(), meunier, 'mort'), 's2')).toEqual([]);
  });
  it('déplacé dans un autre quartier, il y est présent ; ramené, il rentre chez lui', () => {
    const p = deplacerHabitant(ouvert(neuve()), forgeronne, 'hameau', 50, 100);
    expect([present(p, 'h-pont'), present(p, 'h-forge')]).toEqual([[forgeronne], []]);
    const r = ramenerHabitant(p, forgeronne);
    expect([present(r, 'h-pont'), present(r, 'h-forge')]).toEqual([[], [forgeronne]]);
  });
  it('trois portraits au plus, et la fiche retire aussi celui montré depuis le lieu', () => {
    let p = montrerPresent(illustre(ouvert(neuve()), 'h-forge'), forgeronne, true);
    for (const id of [meunier, 'pnj-3', 'pnj-4']) p = basculerPortrait(av, p, id);
    expect(vueJoueurs(av, p).pnj).toHaveLength(3);
    p = basculerPortrait(av, montrerPresent(illustre(ouvert(neuve()), 'h-forge'), forgeronne, true), forgeronne);
    expect(portraitsVus(av, p)).toEqual([]);
    expect(p.pnj[forgeronne].visible).toBeUndefined();
  });
  it('place et choix du MJ survivent à la sauvegarde', async () => {
    const p = deplacerHabitant(montrerPresent(neuve(), forgeronne, true), forgeronne, 'hameau', 50, 100);
    expect((await lireSauvegarde(await exporterPartie(p, []))).partie.pnj[forgeronne]).toMatchObject({ visible: true, place: { carte: 'hameau', x: 50, y: 100 } });
  });
});

describe('compagnon sur une carte à cases', () => {
  const pj = { id: 'a', nom: 'Aria' } as Partie['personnages'][number];
  const avC = { ...av, pnj: av.pnj.map((x) => (x.id === meunier ? { ...x, pv: 4 } : x)) };
  const depart = (): Partie => {
    const n = creerPartie(avC, 'Test', 1);
    const p = { ...n, personnages: [{ ...pj, pvMax: 10, ca: 12 } as typeof pj], seances: n.seances.map((s) => ({ ...s, presents: ['a'] })) };
    return ouvrirPlateau(avC, passerEnCours(avC, p, 's1'), 's1');
  };
  const chezJoueurs = (p: Partie) => vueJoueurs(avC, { ...revelerScene(p, 's1', true), ecran: { mode: 'carte', scene: 's1' } });

  it('libéré, il est à côté du groupe, avec ses initiales s’il est connu, et se cache d’un geste', () => {
    expect(habitantsDe(avC, depart(), 's1')).toEqual([]);
    const p = changerSituationPnj(depart(), meunier, 'avec-le-groupe');
    const [h] = habitantsDe(avC, p, 's1'), groupe = explorationDe(avC, p, 's1').combattants[0];
    expect(h).toMatchObject({ compagnon: true, montre: true });
    expect(Math.hypot(h.x - groupe.x, h.y - groupe.y)).toBeGreaterThan(5);
    expect(Math.hypot(h.x - groupe.x, h.y - groupe.y)).toBeLessThan(45);
    expect(chezJoueurs(p).habitants).toEqual([expect.objectContaining({ image: 'pnj-meunier.webp' })]);
    expect(chezJoueurs(p).habitants![0]).toMatchObject({ nom: undefined, etiquette: 'LM' });
    expect(chezJoueurs(changerStatutPnj(p, meunier, 'inconnu')).habitants![0].etiquette).toBeUndefined();
    // Hostile d'office après un combat : les joueurs ne l'ont pas reconnu.
    expect(chezJoueurs({ ...p, pnj: { ...p.pnj, [meunier]: { ...p.pnj[meunier], statut: 'hostile', connu: false } } }).habitants![0].etiquette).toBeUndefined();
    expect(chezJoueurs(montrerSurCarte(p, h, false)).habitants).toEqual([]);
  });
  it('au combat, son pion porte son visage et n’est pas doublé ; après, il revient au groupe', () => {
    const p = changerSituationPnj(depart(), meunier, 'avec-le-groupe');
    const combat = { ...preparerCombat(avC, p, 's2'), termine: false };
    expect(combat.combattants.find((c) => c.pnj === meunier)).toMatchObject({ camp: 'pnj', cache: false });
    const enCours = { ...revelerScene(p, 's2', true), combat };
    expect(habitantsDe(avC, enCours, 's2')).toEqual([]);
    const vue = vueJoueurs(avC, { ...enCours, ecran: { mode: 'carte', scene: 's2' } });
    expect(vue.pions.find((x) => x.camp === 'pnj')?.visage?.image).toBe('pnj-meunier.webp');
    expect(vue.pions.filter((x) => x.camp === 'pnj').map((x) => [x.nom, x.etiquette])).toEqual([[undefined, 'LM']]);
    // Libre, il n'est plus du groupe : son nom revient sous son pion.
    expect(vueJoueurs(avC, { ...changerSituationPnj({ ...enCours, combat: { ...combat, preparation: undefined } }, meunier, 'libre'), ecran: { mode: 'carte', scene: 's2' } }).pions.find((x) => x.camp === 'pnj')).toMatchObject({ nom: 'Le meunier', etiquette: undefined });
    const fini = { ...enCours, combat: { ...combat, preparation: undefined, termine: true } };
    expect(habitantsDe(avC, fini, 's2')).toHaveLength(1);
    expect(vueJoueurs(avC, { ...fini, ecran: { mode: 'carte', scene: 's2' } }).pions.filter((x) => x.camp === 'pnj')).toEqual([]);
  });
  it('entre au combat à sa place auprès du groupe', () => {
    const p = changerSituationPnj(depart(), meunier, 'avec-le-groupe');
    const [h] = habitantsDe(avC, p, 's2');
    expect(ouvrirPreparation(avC, p, 's2').combat?.combattants.find((c) => c.pnj === meunier)).toMatchObject({ x: h.x, y: h.y });
  });
  it('prisonnier, son pion reste caché aux joueurs', () => {
    const p = changerSituationPnj(depart(), meunier, 'captif');
    expect(preparerCombat(avC, p, 's2').combattants.find((c) => c.pnj === meunier)?.cache).toBe(true);
  });
});

describe('tri par chapitre', () => {
  const [un] = av.scenes, modele = av.pnj[0];
  const pnj = (id: string, statutInitial: 'inconnu' | 'rencontre' = 'inconnu') => ({ ...modele, id, statutInitial });
  const avC = { ...av, chapitres: [{ ...av.chapitres[0], id: 'c2', numero: 2, titre: 'B' }, { ...av.chapitres[0], id: 'c1', numero: 1, titre: 'A' }],
    scenes: [{ ...un, id: 's2', chapitre: 'c2', pnj: ['deux', 'les-deux'] }, { ...un, id: 's1', chapitre: 'c1', pnj: ['les-deux'] }],
    pnj: [pnj('deux'), pnj('les-deux'), pnj('intro', 'rencontre'), pnj('nulle-part')] };
  it('classe chacun une seule fois, au chapitre de sa première rencontre', () => {
    expect(pnjParChapitre(avC, avC.pnj).map(([t, l]) => [t, l.map((p) => p.id)])).toEqual([
      ['Chapitre 1 · A', ['les-deux', 'intro']], ['Chapitre 2 · B', ['deux']], ['Sans étape', ['nulle-part']]]);
  });
});

describe('nom sous le pion', () => {
  it('garde le prénom, sans titre', () => {
    expect(['Sœur Garaèle', 'Elmar Barthen', 'Le meunier', 'Grista'].map((nom) => nomSousPion({ ...av.pnj[0], nom }))).toEqual(['Garaèle', 'Elmar', 'Le meunier', 'Grista']);
  });
});
