import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Combat, Partie } from '../../src/modele/partie';
import { assommer, commencerCombat, etatsDuPion, fixerPvDepart, majCombattant, modifierPv, ouvrirPreparation, ouvrirRenforts, reconnaitre, rendreHostile, rouvrirPreparation, surLaCarte, terminerCombat, viderPlateau } from '../../src/services/combat';
import { vueJoueurs } from '../../src/services/diffusion';
import { faireVenir, reprendreHostiles, reprendreMorts, suivreHostiles, suivreMorts } from '../../src/services/ennemis';
import { deplacerPion } from '../../src/services/exploration';
import { visageDuPion } from '../../src/services/habitants';
import { changerSituationPnj, changerStatutPnj, creerPartie, pnjConnu, revelerScene } from '../../src/services/partie';

// Deux zones d'une même carte : un chef que les joueurs peuvent reconnaître, et un allié.
const base = Aventure.parse(demo);
const m = base.monstres[0];
const carre = (x: number): [number, number][] => [[x, 0], [x + 200, 0], [x + 200, 200], [x, 200]];
const [s1, s2] = base.scenes;
const carte = { ...base.cartes[0], id: 'k', largeur: 400, hauteur: 200, taillecase: 20, village: undefined };
const pnj = { ...base.pnj[0], portrait: undefined, cadrage: undefined, profil: undefined, pv: undefined };
const av: Aventure = { ...base, cartes: [carte],
  pnj: [{ ...pnj, id: 'chef', nom: 'Klorg', profil: m.id, illustration: 'klorg.jpg', statutInitial: 'inconnu' }, { ...pnj, id: 'ami', nom: 'Sildur', illustration: 'sildur.jpg', pv: 5, statutInitial: 'allie', situationInitiale: 'avec-le-groupe' }],
  scenes: [{ ...s1, id: 'z1', carte: 'k', zone: carre(0), pnj: ['chef', 'ami'], creatures: [{ monstre: m.id, nombre: 1, pnj: 'chef', positions: [[50, 50]] }] }, { ...s2, id: 'z2', carte: 'k', zone: carre(200), pnj: [], creatures: [{ monstre: m.id, nombre: 1, positions: [[250, 50]] }] }] as Aventure['scenes'] };
const CHEF = `z1/c-${m.id}-1`, AMI = 'z1/c-ami';
const jouer = (p: Partie, f: (c: Combat) => Combat): Partie => suivreMorts(p, { ...p, combat: f(p.combat!) });
const depart = (): Partie => ({ ...creerPartie(av, 'T', 1), personnages: [{ id: 'a', joueurId: 'j', nom: 'Aria', classe: '', pvMax: 10, ca: 14, perception: 12, niveau: 1, objectif: '', notes: '' }] });
const combattre = (p: Partie, z: string): Partie => { const r = revelerScene(ouvrirPreparation(av, p, z), z, true); return jouer({ ...r, ecran: { mode: 'carte', scene: z } }, (c) => { const k = commencerCombat(c); return { ...k, combattants: k.combattants.map((x) => ({ ...x, cache: false })) }; }); };
const tuer = (p: Partie, id: string) => jouer(p, (c) => modifierPv(c, id, -99));
const de = (p: Partie, id: string) => p.combat!.combattants.find((x) => x.id === id)!;

describe('mort d’un PNJ', () => {
  it('passe à « Mort » dès 0 PV, et le reste une fois le combat rangé', () => {
    let p = tuer(combattre(depart(), 'z1'), CHEF);
    expect(p.pnj.chef.situation).toBe('mort');
    p = viderPlateau(av, terminerCombat(av, p, 2));
    expect(p.pnj.chef.situation).toBe('mort');
  });
  it('redevient ce qu’il était s’il est assommé ou soigné', () => {
    const p = tuer(combattre(depart(), 'z1'), CHEF);
    const avant = depart().pnj.chef.situation;
    const assomme = jouer(p, (c) => assommer(c, CHEF, true));
    expect(assomme.pnj.chef.situation).toBe(avant);
    expect(jouer(assomme, (c) => modifierPv(c, CHEF, 1)).pnj.chef.situation).toBe(avant);
    expect(jouer(assomme, (c) => assommer(c, CHEF, false)).pnj.chef.situation).toBe('mort');
    expect(jouer(p, (c) => modifierPv(c, CHEF, 3)).pnj.chef.situation).toBe(avant);
  });
  it('respecte le choix du MJ', () => {
    const p = tuer(combattre(depart(), 'z1'), CHEF);
    const captif = changerSituationPnj(p, 'chef', 'captif');
    expect(jouer(captif, (c) => modifierPv(c, CHEF, 3)).pnj.chef.situation).toBe('captif');
    // « Mort » annoncé par un événement ou choisi sur la fiche : un soin ne l'efface pas.
    for (const r of [changerStatutPnj(p, 'chef', 'mort'), changerSituationPnj(p, 'chef', 'mort')]) expect(jouer(r, (c) => modifierPv(c, CHEF, 3)).pnj.chef.situation).toBe('mort');
  });
  it('ne dévoile pas un inconnu que les joueurs ont tué', () => {
    const p = tuer(combattre(depart(), 'z1'), CHEF);
    expect(pnjConnu(p, 'chef')).toBe(false);
    expect(JSON.stringify(vueJoueurs(av, p))).not.toMatch(/klorg/i);
  });
  it('laisse un allié à 0 PV inconscient : le MJ seul le déclare mort', () => {
    let p = tuer(combattre(depart(), 'z1'), AMI);
    expect(p.pnj.ami.situation).toBe('avec-le-groupe');
    expect(etatsDuPion(de(p, AMI))).toEqual(['Inconscient']);
    p = tuer(p, AMI);
    expect(p.pnj.ami.situation).toBe('avec-le-groupe');
    p = jouer(p, (c) => assommer(c, AMI, false));
    expect(p.pnj.ami.situation).toBe('mort');
    p = jouer(p, (c) => modifierPv(c, AMI, 2));
    expect(p.pnj.ami.situation).toBe('avec-le-groupe');
    expect(de(p, AMI).assomme).toBeUndefined();
  });
  it('oublie un 0 saisi pendant la préparation', () => {
    const p = ouvrirPreparation(av, depart(), 'z1');
    expect(jouer(p, (c) => fixerPvDepart(av, p, c, CHEF, 0)).pnj.chef.situation).not.toBe('mort');
  });
  it('rattrape une fois les morts d’une ancienne partie', () => {
    const p = combattre(depart(), 'z1');
    const tue = { ...p, combat: modifierPv(p.combat!, CHEF, -99) };
    for (const r of [tue, viderPlateau(av, terminerCombat(av, tue, 2))]) expect(reprendreMorts(r).pnj.chef.situation).toBe('mort');
    const repris = changerSituationPnj(reprendreMorts(tue), 'chef', 'libre');
    expect(reprendreMorts(repris)).toBe(repris);
    expect(reprendreMorts({ ...p, combat: assommer(modifierPv(p.combat!, CHEF, -99), CHEF, true) }).pnj.chef.situation).not.toBe('mort');
  });
});

describe('visage d’un PNJ reconnu qui change de zone', () => {
  const connu = () => { const p = combattre(depart(), 'z1'); return viderPlateau(av, terminerCombat(av, reconnaitre(p, CHEF), 2, { ids: [], parPj: 0, issue: 'fuite' })); };
  const vu = (x: ReturnType<typeof de>) => { expect(x).toMatchObject({ nom: 'Klorg', court: 'Kl' }); expect(visageDuPion(av, x)?.image).toBe('klorg.jpg'); };
  it('le garde hors combat, pendant un autre combat et quand il y vient', () => {
    let p = deplacerPion(av, connu(), 'z1', CHEF, 350, 150);
    vu(surLaCarte(av, p, 'z1').find((e) => e.pion.id === CHEF)!.pion);
    p = deplacerPion(av, p, 'z1', CHEF, 50, 150);
    p = combattre(p, 'z2');
    vu(surLaCarte(av, p, 'z2').find((e) => e.pion.id === CHEF)!.pion);
    p = faireVenir(av, p, [CHEF]);
    vu(de(p, CHEF));
    expect(vueJoueurs(av, p).pions.find((x) => x.id === CHEF)).toBeUndefined();
    p = { ...p, combat: majCombattant(p.combat!, CHEF, { cache: false }) };
    expect(vueJoueurs(av, p).pions.find((x) => x.id === CHEF)).toMatchObject({ court: 'Kl', visage: { image: 'klorg.jpg' } });
  });
  it('le garde après une fuite et une reprise', () => { vu(de(ouvrirRenforts(av, connu(), 'z1'), CHEF)); });
  it('l’a aussi quand il a été reconnu dans une autre zone que celle de son premier combat', () => {
    let p = viderPlateau(av, terminerCombat(av, combattre(depart(), 'z1'), 2, { ids: [], parPj: 0, issue: 'fuite' }));
    p = combattre(deplacerPion(av, p, 'z1', CHEF, 350, 150), 'z2');
    p = viderPlateau(av, terminerCombat(av, reconnaitre(p, CHEF), 3, { ids: [], parPj: 0, issue: 'fuite' }));
    p = deplacerPion(av, p, 'z1', CHEF, 50, 50);
    vu(de(ouvrirRenforts(av, p, 'z1'), CHEF));
  });
});

describe('PNJ combattu', () => {
  const maj = (p: Partie, f: (p: Partie) => Partie): Partie => suivreHostiles(p, f(p));
  const prepare = (p = depart(), z = 'z1') => maj(p, (q) => ouvrirPreparation(av, q, z));
  const commence = (p: Partie) => maj(p, (q) => ({ ...q, combat: commencerCombat(q.combat!) }));
  it('devient hostile au début du combat, pas pendant la préparation ; un allié garde son statut', () => {
    expect(prepare().pnj.chef.statut).toBe('inconnu');
    const p = commence(prepare());
    expect(p.pnj.chef.statut).toBe('hostile');
    expect(p.pnj.ami.statut).toBe('allie');
  });
  it('reste inconnu des joueurs, puis hostile une fois reconnu', () => {
    let p = commence(prepare());
    expect(pnjConnu(p, 'chef')).toBe(false);
    const fuite = viderPlateau(av, terminerCombat(av, p, 2, { ids: [], parPj: 0, issue: 'fuite' }));
    expect(de(ouvrirRenforts(av, fuite, 'z1'), CHEF).nom).not.toBe('Klorg');
    p = maj(p, (q) => reconnaitre(q, CHEF));
    expect(p.pnj.chef.statut).toBe('hostile');
    expect(pnjConnu(p, 'chef')).toBe(true);
    // Un statut choisi par le MJ le fait connaître, comme avant.
    expect(pnjConnu(changerStatutPnj(commence(prepare()), 'chef', 'rencontre'), 'chef')).toBe(true);
  });
  it('garde son nom s’il était déjà connu', () => {
    const p = commence(prepare(changerStatutPnj(depart(), 'chef', 'rencontre')));
    expect(p.pnj.chef.statut).toBe('hostile');
    expect(pnjConnu(p, 'chef')).toBe(true);
  });
  it('le devient aussi en entrant dans un combat, ou s’il n’est plus calmé', () => {
    let p = commence(prepare(depart(), 'z2'));
    expect(p.pnj.chef.statut).toBe('inconnu');
    p = maj(p, (q) => faireVenir(av, q, [CHEF]));
    expect(p.pnj.chef.statut).toBe('hostile');
    const calme = { ...changerStatutPnj(p, 'chef', 'rencontre'), combat: majCombattant(p.combat!, CHEF, { calme: true }) };
    expect(maj(calme, (q) => rendreHostile(q, CHEF)).pnj.chef.statut).toBe('hostile');
  });
  it('garde le statut choisi ensuite par le MJ', () => {
    let p = changerStatutPnj(commence(prepare()), 'chef', 'allie');
    p = maj(p, (q) => ({ ...q, combat: modifierPv(q.combat!, CHEF, -99) }));
    p = maj(p, (q) => ({ ...q, combat: modifierPv(q.combat!, CHEF, 3) }));
    p = commence(maj(p, (q) => ({ ...q, combat: rouvrirPreparation(q.combat!) })));
    expect(p.pnj.chef.statut).toBe('allie');
  });
  it('rattrape une fois une ancienne partie, sans toucher aux choix du MJ', () => {
    const p = commencerSansSuivi();
    expect(reprendreHostiles(p).pnj.chef.statut).toBe('hostile');
    expect(pnjConnu(reprendreHostiles(p), 'chef')).toBe(false);
    expect(reprendreHostiles(changerStatutPnj(p, 'chef', 'rencontre')).pnj.chef.statut).toBe('rencontre');
    expect(reprendreHostiles(prepare()).pnj.chef.statut).toBe('inconnu');
    const change = changerStatutPnj(reprendreHostiles(p), 'chef', 'inconnu');
    expect(reprendreHostiles(change)).toBe(change);
  });
  const commencerSansSuivi = () => { const p = prepare(); return { ...p, combat: commencerCombat(p.combat!) }; };
});
