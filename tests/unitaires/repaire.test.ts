// Ce qu'apporte le repaire : un PNJ connu sous un faux nom, des ennemis qui arrivent avec un état, des portes secrètes montrées par le MJ.
import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { basculerEtat, commencerCombat, demasquer, ouvrirPreparation, reconnaitre, viderPlateau, enAttente } from '../../src/services/combat';
import { vueJoueurs } from '../../src/services/diffusion';
import { basculerPortrait } from '../../src/services/habitants';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { changerSituationPnj, choisirStatutPnj, creerPartie, montrerPassage, passagesDe, revelerScene } from '../../src/services/partie';

const VRAI = 'Aldo Brunelle', FAUX = 'Canne de Verre';
const base = Aventure.parse(demo);
const chef = { ...base.pnj[0], id: 'pnj-chef', nom: VRAI, nomJoueurs: FAUX, statutInitial: 'inconnu' as const, infos: [] };
const porte = { id: 'porte-vers-nid', nom: 'Porte secrète du nid', image: 'porte.webp', x: 100, y: 50, largeur: 20, hauteur: 6 };
const av = { ...base, pnj: [...base.pnj, chef],
  cartes: base.cartes.map((c) => (c.id === 'cave' ? { ...c, secrets: [porte] } : c)),
  scenes: base.scenes.map((s) => (s.id === 's2' ? { ...s, pnj: ['pnj-chef'], creatures: [{ monstre: 'voyou', nombre: 1, pnj: 'pnj-chef' }, { monstre: 'rat', nombre: 2, etats: ['Empoisonné'] }] } : s)) } as Aventure;
const neuve = (): Partie => ({ ...creerPartie(av, 'Test', 1), personnages: [{ id: 'a', joueurId: 'j', nom: 'Aria', classe: '', pvMax: 10, ca: 14, perception: 12, niveau: 1, objectif: '', notes: '' }] });
const carte = (p: Partie): Partie => ({ ...p, ecran: { mode: 'carte', scene: 's2' } });
const auCombat = (): Partie => { const r = ouvrirPreparation(av, revelerScene(neuve(), 's2', true), 's2'); return carte({ ...r, combat: { ...commencerCombat(r.combat!), combattants: r.combat!.combattants.map((c) => ({ ...c, cache: false })) } }); };
const idChef = 's2/c-voyou-1';

describe('PNJ sous un faux nom', () => {
  it('le vrai nom n’arrive jamais chez les joueurs avant d’être dévoilé', () => {
    const reconnu = reconnaitre(auCombat(), idChef);
    expect(reconnu.combat!.combattants.find((c) => c.id === idChef)).toMatchObject({ nom: FAUX, court: 'CV' });
    const allie = carte(changerSituationPnj(choisirStatutPnj(revelerScene(neuve(), 's2', true), chef, 'allie', 'Allié'), chef.id, 'avec-le-groupe'));
    const portrait = basculerPortrait(av, choisirStatutPnj(neuve(), chef, 'rencontre', 'Rencontré'), chef.id);
    for (const p of [auCombat(), reconnu, allie, portrait]) for (const mot of ['Aldo', 'Brunelle', '"AB"', '"Al"']) expect(JSON.stringify(vueJoueurs(av, p))).not.toContain(mot);
    expect(vueJoueurs(av, reconnu).ennemis!.find((e) => e.id === idChef)!.nom).toBe(FAUX);
  });
  it('dévoilé, il change de nom partout, même en plein combat ; le MJ peut revenir en arrière', () => {
    const su = demasquer(reconnaitre(auCombat(), idChef), chef, true);
    expect(vueJoueurs(av, su).ennemis!.find((e) => e.id === idChef)).toMatchObject({ nom: VRAI, code: 'AB' });
    expect(vueJoueurs(av, demasquer(su, chef, false)).ennemis!.find((e) => e.id === idChef)!.nom).toBe(FAUX);
    // Pas encore reconnu sur la carte : son code reste un code.
    expect(vueJoueurs(av, demasquer(auCombat(), chef, true)).ennemis!.find((e) => e.id === idChef)!.nom).toBeUndefined();
  });
});

describe('états de départ', () => {
  const rats = (p: Partie) => p.combat!.combattants.filter((c) => c.ref === 'rat');
  it('les ennemis arrivent avec leur état, et le MJ peut l’enlever pour de bon', () => {
    const p = auCombat();
    expect(rats(p).map((c) => c.etats)).toEqual([['Empoisonné'], ['Empoisonné']]);
    const sobre = viderPlateau(av, { ...p, combat: { ...basculerEtat(p.combat!, rats(p)[0].id, 'Empoisonné'), termine: true } });
    expect(enAttente(av, sobre, 's2').filter((e) => e.pion.ref === 'rat').map((e) => e.pion.etats)).toEqual([[], ['Empoisonné']]);
  });
});

describe('portes secrètes et pièges', () => {
  it('le MJ les voit, les joueurs seulement une fois montrés, près d’une zone dévoilée, et sans leur nom', () => {
    const cave = av.cartes.find((c) => c.id === 'cave')!, p = carte(revelerScene(neuve(), 's2', true));
    expect(passagesDe(p, cave)).toMatchObject([{ nom: porte.nom, montre: false }]);
    expect(JSON.stringify(vueJoueurs(av, p))).not.toContain('porte');
    const su = montrerPassage(p, 'cave', porte.id, true);
    expect(vueJoueurs(av, su).carte!.passages).toEqual([{ id: '0', image: 'porte.webp', x: 100, y: 50, largeur: 20, hauteur: 6 }]);
    expect(JSON.stringify(vueJoueurs(av, su))).not.toContain('nid');
    expect(vueJoueurs(av, carte(montrerPassage(neuve(), 'cave', porte.id, true))).carte!.passages).toBeUndefined();
    expect(vueJoueurs(av, montrerPassage(su, 'cave', porte.id, false)).carte!.passages).toBeUndefined();
  });
  it('la sauvegarde les garde, avec le vrai nom dévoilé', async () => {
    const p = demasquer(montrerPassage(neuve(), 'cave', porte.id, true), chef, true);
    const lue = await lireSauvegarde(await exporterPartie(p, [], 5, {}));
    expect([lue.partie.secrets, lue.partie.pnj[chef.id].demasque]).toEqual([{ cave: [porte.id] }, true]);
  });
});

it('la rose des vents et l’échelle arrivent chez les joueurs avec la première zone dévoilée', () => {
  const avL = { ...av, cartes: av.cartes.map((c) => (c.id === 'cave' ? { ...c, legende: { x: 300, y: 20 } } : c)) };
  expect(vueJoueurs(avL, carte(neuve())).carte?.legende).toBeUndefined();
  expect(vueJoueurs(avL, carte(revelerScene(neuve(), 's2', true))).carte?.legende).toEqual({ x: 300, y: 20 });
});
