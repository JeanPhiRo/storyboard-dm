import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { acheter, annulerAchat, annulerRachat, bourseMarchand, prixDeRachat, racheter } from '../../src/services/boutique';
import { aRemettre, dejaLivre, boirePotion, changerStock, donnerPotion, donnerTrousse, utiliserTrousse, utilisees, estimerObjet, ficheDe, lireValeur, noterTrouvaille, annulerPrise, dejaPris, prendreObjet, repartition, reprendreInventaire, retirerObjet } from '../../src/services/inventaire';
import { donnerPx, reprendreGains, retirerGain } from '../../src/services/gains';
import { annulerEvenement, creerPartie, realiserEvenement } from '../../src/services/partie';
import { preparerCombat, terminerCombat } from '../../src/services/combat';

const av = Aventure.parse(demo);
const T = 1_000_000;
const perso = (id: string) => ({ id, joueurId: id, nom: id, race: 'Nain', classe: 'Guerrier', pvMax: 10, ca: 14, perception: 10, niveau: 1, objectif: '', notes: '' });
const neuve = (): Partie => ({ ...creerPartie(av, 'Test', T), personnages: [perso('a'), perso('b')] });
const pile = (p: Partie) => p.inventaire[0];

describe('valeur en or', () => {
  it('lit un montant avec une virgule, refuse le reste', () => {
    expect(['50', '2,5', ' 0.055 ', '', '1.2.3', ','].map(lireValeur)).toEqual([50, 2.5, 0.06, undefined, undefined, undefined]);
  });
  it('vient du pack même dans une partie en cours, sauf si le MJ la change', () => {
    const pack = { ...av, objets: av.objets.map((o) => ({ ...o, valeurPo: 50 })) };
    const p = prendreObjet(av, neuve(), 'obj-sac', T);
    expect(ficheDe(av, pile(p)).valeurPo).toBeUndefined();
    expect(ficheDe(pack, pile(p)).valeurPo).toBe(50);
    const cher = estimerObjet(p, pile(p).id, 80);
    expect(ficheDe(pack, pile(cher)).valeurPo).toBe(80);
    expect(ficheDe(pack, pile(estimerObjet(cher, pile(p).id, undefined))).valeurPo).toBe(50);
    // Un marchand reprend une potion à moitié prix, un trésor ordinaire au plein prix.
    expect(prixDeRachat([], 'Potion de soins', pile(p), ficheDe(pack, pile(p)))).toBe(2500);
    expect(prixDeRachat([], 'x', pile(p), { categorie: 'ordinaire', effet: '', valeurPo: 40 })).toBe(4000);
    // Objet important : plein prix pour une œuvre d'art, moitié pour un objet magique.
    expect(prixDeRachat([], 'x', pile(p), { categorie: 'important', effet: '', valeurPo: 40 })).toBe(4000);
    expect(prixDeRachat([], 'x', pile(p), { categorie: 'important', effet: '+1 aux dégâts.', valeurPo: 40 })).toBe(2000);
  });
  it('d’un achat : le prix payé, repris à moitié', () => {
    const o = { id: 'a1', nom: 'Corde', note: '', achat: { boutique: 'b', article: 'c', quantite: 1, prixPc: 100 } };
    expect(ficheDe(av, o).valeurPo).toBe(1);
    expect(prixDeRachat([], 'Corde', o, ficheDe(av, o))).toBe(50);
    expect(prixDeRachat([], 'Corde', { ...o, valeurPo: 4 }, ficheDe(av, { ...o, valeurPo: 4 }))).toBe(200);
  });
});

describe('objet de départ', () => {
  const pack = { ...av, objets: [...av.objets, { id: 'obj-char', nom: 'Charrette', description: '' }], introduction: [{ ...av.introduction[0], objets: ['obj-char'] }],
    evenements: [{ id: 'e', libelle: 'Livrée', detail: '', effets: [], paiement: { po: 10, objet: 'obj-char' } }] } as typeof av;
  const debut = () => creerPartie(pack, 'x', T);
  const ids = (p: Partie) => p.inventaire.map((o) => o.id);
  it('est dans l’inventaire d’une nouvelle partie, sans rien au journal', () => {
    expect([ids(debut()), debut().journal, aRemettre(pack, debut())]).toEqual([['obj-char'], [], []]);
    expect(ids(creerPartie(av, 'x', T))).toEqual([]);
  });
  it('se retire et se remet autant de fois que voulu, même après un export', async () => {
    let p = debut();
    for (let i = 0; i < 3; i++) {
      p = (await lireSauvegarde(await exporterPartie(retirerObjet(p, 'obj-char', T), []))).partie;
      expect([ids(p), aRemettre(pack, p).map((o) => o.id)]).toEqual([[], ['obj-char']]);
      p = prendreObjet(pack, p, 'obj-char', T);
      expect([ids(p), aRemettre(pack, p)]).toEqual([['obj-char'], []]);
    }
  });
  it('livré, il ne se remet plus ; la livraison décochée le rend', () => {
    const p = realiserEvenement(pack, debut(), 'e', T);
    expect([p.bourse.po, ids(p), aRemettre(pack, p), dejaLivre(pack, p, 'obj-char')]).toEqual([10, [], [], true]);
    const q = annulerEvenement(pack, p, 'e', T);
    expect([q.bourse.po, ids(q), dejaLivre(pack, q, 'obj-char')]).toEqual([0, ['obj-char'], false]);
  });
  it('livraison cochée sans lui : à remettre seulement une fois l’événement décoché', () => {
    const p = realiserEvenement(pack, retirerObjet(debut(), 'obj-char', T), 'e', T);
    expect([p.bourse.po, aRemettre(pack, p)]).toEqual([0, []]);
    expect(aRemettre(pack, annulerEvenement(pack, p, 'e', T))).toHaveLength(1);
  });
  it('vendu à un marchand, il ne se remet pas', () => {
    const p = racheter(debut(), { ...pack.boutiques![0], bourse: 500 } as never, 'Charrette', 100, debut().inventaire[0], T);
    expect([ids(p), aRemettre(pack, p)]).toEqual([[], []]);
  });
  it('partie d’avant : rien n’est ajouté d’office, mais il est proposé', () => {
    const p = reprendreInventaire(pack, { ...debut(), inventaire: [], recuperes: undefined });
    expect([ids(p), aRemettre(pack, p)]).toMatchObject([[], [{ id: 'obj-char' }]]);
  });
});

describe('paiement d’un événement', () => {
  const evt = (paiement: object) => ({ ...av, objets: [...av.objets, { id: 'obj-char', nom: 'Charrette', description: '' }], evenements: [{ id: 'e', libelle: 'Livrée', detail: '', effets: [], paiement }] }) as typeof av;
  const livraison = evt({ po: 10, parPersonnage: true, objet: 'obj-char' });
  const avec = (): Partie => { const p = prendreObjet(livraison, neuve(), 'obj-char', T); return { ...p, bourse: { po: 3, pa: 1, pc: 0 }, inventaire: p.inventaire.map((o) => ({ ...o, note: 'deux bœufs' })) }; };
  it('livraison : 10 po par personnage, l’objet quitte l’inventaire', () => {
    const p = realiserEvenement(livraison, avec(), 'e', T);
    expect([p.bourse, p.inventaire, dejaPris(p, 'obj-char')]).toEqual([{ po: 23, pa: 1, pc: 0 }, [], true]);
    expect(p.journal.slice(-2).map((j) => j.texte)).toEqual(['Livré : Charrette', 'Bourse : +20 po']);
  });
  it('sans l’objet, l’événement est coché mais rien n’est payé', () => {
    const p = realiserEvenement(livraison, neuve(), 'e', T);
    expect([p.bourse.po, p.evenements.e, p.paiements]).toEqual([0, T, undefined]);
    expect(annulerEvenement(livraison, p, 'e', T).bourse.po).toBe(0);
  });
  it('décoché, même après un export : l’or repart, l’objet revient avec sa note, et se livre à nouveau', async () => {
    const q = realiserEvenement(livraison, avec(), 'e', T);
    const { partie } = await lireSauvegarde(await exporterPartie(q, []));
    const p = annulerEvenement(livraison, partie, 'e', T);
    expect([p.bourse.po, p.inventaire]).toEqual([3, avec().inventaire]);
    expect(realiserEvenement(livraison, p, 'e', T).bourse.po).toBe(23);
  });
  it('montant fixe sans objet ; l’or déjà dépensé ne rend pas la bourse négative', () => {
    const p = realiserEvenement(evt({ po: 50 }), neuve(), 'e', T);
    expect(p.bourse.po).toBe(50);
    expect(annulerEvenement(av, { ...p, bourse: { ...p.bourse, po: 20 } }, 'e', T).bourse.po).toBe(0);
  });
});

describe('potions', () => {
  it('vide un coffre : pièces dans la bourse, potions en pile', () => {
    const p = prendreObjet(av, neuve(), 'obj-sac', T);
    expect(p.bourse).toEqual({ po: 2, pa: 5, pc: 0 });
    expect(p.inventaire.map((o) => [o.nom, o.quantite])).toEqual([['Potion de soins', 2]]);
    expect(ficheDe(av, pile(p))).toMatchObject({ categorie: 'potion', couleur: 'Rouge' });
    const r = annulerPrise(av, p, 'obj-sac', T);
    expect([r.inventaire, r.bourse, r.recuperes]).toEqual([[], { po: 0, pa: 0, pc: 0 }, []]);
  });
  it('empile les potions de même nom, notées à la main ou trouvées', () => {
    const main = noterTrouvaille(av, neuve(), { nom: 'potion de soins', categorie: 'potion', quantite: 1 }, T);
    const p = prendreObjet(av, main, 'obj-sac', T);
    expect([p.inventaire.length, pile(p).quantite, ficheDe(av, pile(p)).effet]).toEqual([1, 3, 'Rend 2d4 + 2 PV.']);
  });
  it('se répartissent sans dépasser le nombre, et se boivent', () => {
    let p = prendreObjet(av, neuve(), 'obj-sac', T);
    const id = pile(p).id;
    p = donnerPotion(donnerPotion(donnerPotion(p, id, 'a', 1), id, 'b', 1), id, 'b', 1);
    expect(repartition(p, pile(p))).toMatchObject({ reste: 0, parts: [{ n: 1 }, { n: 1 }] });
    expect(changerStock(p, id, -1, T)).toBe(p);
    p = boirePotion(p, id, 'a', T);
    expect([pile(p).quantite, pile(p).repartition]).toEqual([1, { a: 0, b: 1 }]);
    expect(p.journal.at(-1)?.texte).toBe('a boit : Potion de soins');
    expect(boirePotion(p, id, 'a', T)).toBe(p);
    p = boirePotion(p, id, 'b', T);
    expect(p.inventaire).toEqual([]);
    // Bues : le trésor ne se récupère pas une deuxième fois.
    expect(prendreObjet(av, p, 'obj-sac', T)).toBe(p);
  });
  it('un personnage retiré du groupe rend les siennes', () => {
    let p = prendreObjet(av, neuve(), 'obj-sac', T);
    p = donnerPotion(p, pile(p).id, 'b', 1);
    p = { ...p, personnages: p.personnages.slice(0, 1) };
    expect(repartition(p, pile(p)).reste).toBe(2);
  });
  it('se vendent une par une, et la vente s’annule', () => {
    const forge = av.boutiques![0];
    const p = prendreObjet(av, neuve(), 'obj-sac', T);
    const v = racheter(p, forge, 'Potion de soins', 100, pile(p), T);
    expect(pile(v).quantite).toBe(1);
    expect(pile(annulerRachat(av, v, forge, v.boutiques![forge.id].rachats![0].id, T)).quantite).toBe(2);
  });
});

describe('trousse de soins', () => {
  const forge = av.boutiques![0], trousse = forge.articles.find((a) => a.id === 'trousse')!;
  const avec = (n: number) => acheter(neuve(), forge, trousse, n, T);
  const user = (p: Partie, qui: string, n: number) => Array.from({ length: n }).reduce<Partie>((r) => utiliserTrousse(r, pile(r).id, qui, 10, 1, T), p);
  const donner = (p: Partie, qui: string, d: 1 | -1) => donnerTrousse(p, pile(p).id, qui, d, 10);
  /** Utilisations restantes en tout. */
  const total = (p: Partie) => (pile(p).quantite ?? 1) * 10 - utilisees(p, pile(p)) - utilisees(p, pile(p), 'a') - utilisees(p, pile(p), 'b');
  it('achetée, se range en pile avec les potions et garde sa règle', () => {
    const p = acheter(avec(2), forge, trousse, 1, T);
    expect(p.inventaire).toMatchObject([{ nom: 'Trousse de soins', quantite: 3, achat: { quantite: 3, prixPc: 300 } }]);
    expect(ficheDe(av, pile(p))).toMatchObject({ categorie: 'potion', utilisations: 10, valeurPo: 1, effet: trousse.regle });
    const r = annulerAchat(p, forge, pile(p).id, T);
    expect([r.inventaire, bourseMarchand(r, forge)]).toEqual([[], forge.boursePc]);
  });
  it('se décompte par personnage, et disparaît à la dernière utilisation', () => {
    let p = user(donner(donner(avec(2), 'a', 1), 'b', 1), 'a', 9);
    expect([pile(p).quantite, utilisees(p, pile(p), 'a'), utilisees(p, pile(p), 'b')]).toEqual([2, 9, 0]);
    expect(p.journal.at(-1)?.texte).toBe('a utilise : Trousse de soins (reste 1)');
    p = utiliserTrousse(utiliserTrousse(p, pile(p).id, 'a', 10, -1, T), pile(p).id, 'a', 10, 1, T);
    p = user(p, 'a', 1);
    expect([pile(p).quantite, pile(p).repartition, pile(p).achat]).toMatchObject([1, { a: 0, b: 1 }, { quantite: 1, prixPc: 100 }]);
    expect(user(p, 'a', 1)).toBe(p);
    expect(utiliserTrousse(p, pile(p).id, 'b', 10, -1, T)).toBe(p);
    expect(user(p, 'b', 10).inventaire).toEqual([]);
  });
  it('entamée, change de main sans perdre ni gagner d’utilisation', () => {
    let p = user(donner(donner(avec(2), 'a', 1), 'b', 1), 'a', 6);
    p = donner(p, 'a', -1);
    expect([utilisees(p, pile(p)), utilisees(p, pile(p), 'a'), total(p)]).toEqual([6, 0, 14]);
    p = donner(user(p, 'b', 7), 'b', 1); // 6 + 7 prises : une trousse vide, l'autre en a 7
    expect([pile(p).quantite, pile(p).repartition, utilisees(p, pile(p), 'b'), total(p)]).toEqual([1, { a: 0, b: 1 }, 3, 7]);
  });
  it('vendue entamée puis reprise, garde ses utilisations et son achat', () => {
    const p = donner(user(donner(avec(1), 'a', 1), 'a', 4), 'a', -1);
    const v = racheter(p, forge, 'Trousse de soins', 50, pile(p), T);
    expect(v.inventaire).toEqual([]);
    const r = annulerRachat(av, v, forge, v.boutiques![forge.id].rachats![0].id, T);
    expect([total(r), pile(r).achat]).toMatchObject([6, { quantite: 1, prixPc: 100 }]);
    const deux = avec(2), w = racheter(deux, forge, 'Trousse de soins', 50, pile(deux), T);
    expect(pile(w).achat).toMatchObject({ quantite: 1, prixPc: 100 });
    expect(pile(annulerRachat(av, w, forge, w.boutiques![forge.id].rachats![0].id, T)).achat).toMatchObject({ quantite: 2, prixPc: 200 });
  });
  it('un personnage retiré du groupe rend la sienne', () => {
    const p = user(donner(avec(1), 'b', 1), 'b', 4);
    const seul = { ...p, personnages: p.personnages.slice(0, 1) };
    expect(utilisees(donner(seul, 'a', 1), pile(donner(seul, 'a', 1)), 'a')).toBe(4);
  });
  it('achetée avant ce changement, rejoint la pile', async () => {
    const vieille: Partie = { ...neuve(), inventaire: [{ id: 'achat-1', nom: 'Trousse de soins × 2', note: '', achat: { boutique: 'b-forge', article: 'trousse', quantite: 2, prixPc: 200 } }] };
    const p = reprendreInventaire(av, vieille);
    expect(p.inventaire).toMatchObject([{ id: 'achat-1', nom: 'Trousse de soins', quantite: 2 }]);
    expect(reprendreInventaire(av, p)).toBe(p);
    const q = user(donner(p, 'a', 1), 'a', 3);
    expect((await lireSauvegarde(await exporterPartie(q, []))).partie.inventaire).toEqual(q.inventaire);
  });
});

describe('reprise des anciennes parties', () => {
  it('remplace un coffre par son contenu, sans reverser les pièces', () => {
    const vieille: Partie = { ...neuve(), recuperes: undefined, bourse: { po: 1, pa: 0, pc: 0 }, inventaire: [{ id: 'obj-sac', nom: 'Sac de pièces', note: 'Pour a' }] };
    const p = reprendreInventaire(av, vieille);
    expect(p.inventaire).toMatchObject([{ id: 'obj-potion', quantite: 2, note: 'Pour a' }]);
    expect([p.bourse.po, p.recuperes]).toEqual([1, ['obj-sac']]);
    expect(reprendreInventaire(av, p)).toBe(p);
  });
  it('garde tel quel un trésor d’un pack qui ne décrit pas son contenu', () => {
    const ancien = { ...av, objets: av.objets.map(({ contient: _c, ...o }) => o) };
    const p = prendreObjet(ancien, neuve(), 'obj-sac', T);
    expect([p.inventaire[0].id, p.bourse.po]).toEqual(['obj-sac', 2]);
    expect(reprendreInventaire(ancien, p)).toBe(p);
    // Le pack mis à jour ensuite le vide.
    expect(reprendreInventaire(av, p).inventaire.map((o) => o.id)).toEqual(['obj-potion']);
  });
  it('retrouve d’où viennent les PX, sans changer le total', () => {
    const p = donnerPx(realiserEvenement(av, neuve(), 'evt-nid', T), 20, '', T + 5);
    const r = reprendreGains(av, { ...p, px: p.px + 7, gains: undefined });
    expect(r.gains?.map((g) => [g.type, g.montant, g.motif])).toEqual([['evenement', 50, undefined], ['mj', 20, undefined], ['mj', 7, 'Gains plus anciens']]);
  });
});

describe('PX gagnés', () => {
  it('suit les événements, les combats et le MJ', () => {
    let p = donnerPx(realiserEvenement(av, neuve(), 'evt-nid', T), 10, ' Bon jeu ', T);
    expect(p.gains).toMatchObject([{ type: 'evenement', ref: 'evt-nid', montant: 50 }, { type: 'mj', motif: 'Bon jeu', montant: 10 }]);
    p = annulerEvenement(av, p, 'evt-nid', T);
    expect(p.gains?.map((g) => g.type)).toEqual(['mj']);
    const c = preparerCombat(av, p, 's2', () => 10);
    p = terminerCombat(av, { ...p, combat: { ...c, preparation: undefined, combattants: c.combattants.map((x) => (x.camp === 'monstre' ? { ...x, pv: 0 } : x)) } }, T);
    const g = p.gains!.at(-1)!;
    expect(g).toMatchObject({ type: 'combat', ref: 's2', monstres: [{ nombre: 3 }] });
    expect(p.gains!.reduce((t, x) => t + x.montant, 0)).toBe(p.px);
    // Même sans la liste, le combat se reconstruit avec ses monstres.
    expect(reprendreGains(av, { ...p, gains: undefined }).gains).toContainEqual(expect.objectContaining({ type: 'combat', montant: g.montant, monstres: g.monstres }));
  });
});

describe('PX donnés par erreur', () => {
  const ligne = (p: Partie, type: string) => p.gains!.find((g) => g.type === type)!;
  it('retire exactement ce que le MJ avait donné, même si un joueur est parti depuis', () => {
    const avant = realiserEvenement(av, neuve(), 'evt-nid', T);
    let p = donnerPx(avant, 300, 'Trésor', T + 5);
    p = retirerGain({ ...p, personnages: [perso('a')] }, ligne(p, 'mj').id, T + 9);
    expect([p.px, p.pxGroupe, p.gains]).toEqual([avant.px, avant.pxGroupe, avant.gains]);
    expect(p.journal.slice(-2).map((j) => j.texte)).toEqual(['−300 PX par personnage : correction (Trésor)', 'Le groupe revient au niveau 1.']);
    expect(retirerGain(p, 'gain-absent')).toBe(p);
  });
  it('ne touche ni aux événements, ni aux gains plus anciens', () => {
    const p = realiserEvenement(av, neuve(), 'evt-nid', T + 5);
    expect(retirerGain(p, ligne(p, 'evenement').id)).toBe(p);
    const ancienne = reprendreGains(av, { ...p, px: p.px + 7, gains: undefined });
    expect(retirerGain(ancienne, ligne(ancienne, 'mj').id)).toBe(ancienne);
  });
});

it('garde l’inventaire et les PX gagnés dans la sauvegarde', async () => {
  let p = donnerPx(prendreObjet(av, neuve(), 'obj-sac', T), 10, 'Bon jeu', T);
  p = retirerObjet(donnerPotion(p, pile(p).id, 'a', 1), 'absent', T);
  const fichier = await exporterPartie(p, [], T, {}, {}, { images: [], musiques: [] });
  const lue = await lireSauvegarde(new File([fichier], 'x.sbdm'));
  expect([lue.partie.inventaire, lue.partie.gains, lue.partie.recuperes]).toEqual([p.inventaire, p.gains, p.recuperes]);
});
