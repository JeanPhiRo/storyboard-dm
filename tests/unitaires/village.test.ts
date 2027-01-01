// Village et boutiques : quartiers dévoilés un à un, prix, bourse du marchand, et ce que les joueurs ne doivent jamais recevoir.
import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { acheter, annulerAchat, annulerRachat, bourseMarchand, corrigerArticle, corrigerBourse, ecrirePoids, ecrirePrix, etatArticle, lirePrix, prixDeRachat, racheter } from '../../src/services/boutique';
import { ennemisDeCarte, ouvrirPreparation } from '../../src/services/combat';
import { vueJoueurs } from '../../src/services/diffusion';
import { cadreJoueurs } from '../../src/composants/CarteZones';
import { revenirAuVillage } from '../../src/services/exploration';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { allerEtape, basculerInfoPnj, creerPartie, ecranEtape, ecranPour, etapeAffichee, illustrationPour, quartierDevoile, retourVillage, revelerQuartier, revelerScene } from '../../src/services/partie';

const av = Aventure.parse(demo);
const forge = av.boutiques![0];
const [clou, epee] = forge.articles;
const neuve = (): Partie => ({ ...creerPartie(av, 'Test', 1), bourse: { po: 3, pa: 0, pc: 0 } });

describe('prix et poids', () => {
  it('écrit et lit les prix en po, pa et pc', () => {
    expect([125, 1000, 5, 0].map(ecrirePrix)).toEqual(['1 po 2 pa 5 pc', '10 po', '5 pc', 'Gratuit']);
    expect(['8', '12,5', '5 pa', '1 po 2 pa', '3pc', 'cher', '', '-2'].map(lirePrix)).toEqual([800, 1250, 50, 120, 3, undefined, undefined, undefined]);
  });
  it('écrit les poids en g ou en kg', () => {
    expect([0.125, 1, 2.5, undefined].map(ecrirePoids)).toEqual(['125 g', '1 kg', '2,5 kg', '']);
  });
});

describe('boutique', () => {
  it('vend au prix négocié : stock, inventaire et marchand changent, pas la bourse du groupe', () => {
    const p = acheter(corrigerArticle(neuve(), forge, epee, { prixPc: 800 }), forge, epee, 2);
    expect(etatArticle(p, forge, epee)).toEqual({ prixPc: 800, stock: 0 });
    expect(p.inventaire.map((o) => o.nom)).toEqual(['Épée courte × 2']);
    expect(bourseMarchand(p, forge)).toBe(3600);
    expect(p.bourse).toEqual({ po: 3, pa: 0, pc: 0 });
    expect(p.journal[p.journal.length - 1].texte).toContain('16 po');
    expect(acheter(p, forge, epee, 1)).toBe(p); // épuisé
  });
  it('annule un achat', () => {
    const p = acheter(neuve(), forge, epee, 1);
    const r = annulerAchat(p, forge, p.inventaire[0].id);
    expect([r.inventaire.length, bourseMarchand(r, forge), etatArticle(r, forge, epee).stock]).toEqual([0, 2000, 2]);
  });
  it('propose la moitié du prix, et la pleine valeur pour un trésor', () => {
    expect(prixDeRachat([forge], 'épée courte')).toBe(500);
    expect(prixDeRachat([forge], 'Rubis', { id: 'r', nom: 'Rubis', note: '', valeurPo: 50 })).toBe(5000);
    const deux = acheter(neuve(), forge, clou, 2).inventaire[0];
    expect(prixDeRachat([forge], deux.nom, deux)).toBe(5);
    expect(prixDeRachat([forge], 'Chaudron')).toBeUndefined();
  });
  it('rachète dans la limite de l’argent du marchand, puis annule', () => {
    const rubis = { id: 'r', nom: 'Rubis', note: 'rouge', valeurPo: 15 };
    const p = { ...neuve(), inventaire: [rubis] };
    expect(racheter(p, forge, 'Rubis', 2001, rubis)).toBe(p);
    const v = racheter(p, forge, 'Rubis', 1500, rubis);
    expect([v.inventaire.length, bourseMarchand(v, forge)]).toEqual([0, 500]);
    expect(v.bourse).toEqual(p.bourse);
    const r = annulerRachat(av, v, forge, v.boutiques![forge.id].rachats![0].id);
    expect([r.inventaire, bourseMarchand(r, forge)]).toEqual([[rubis], 2000]);
  });
  it('garde la boutique dans la sauvegarde, et refuse une boutique abîmée', async () => {
    let p = racheter(acheter(neuve(), forge, clou, 3), forge, 'Dague', 100);
    p = { ...p, ecran: { ...p.ecran, boutique: forge.id } };
    expect((await lireSauvegarde(await exporterPartie(p, [], 5, {}, {}, { images: [], musiques: [] }))).partie).toEqual(p);
    const abimee = { ...p, boutiques: { [forge.id]: { boursePc: 'x' } } } as unknown as Partie;
    await expect(lireSauvegarde(await exporterPartie(abimee, [], 5, {}, {}, { images: [], musiques: [] }))).rejects.toThrow('abîmée');
  });
});

describe('village', () => {
  // Le MJ montre la carte, qui reste ensuite à l'écran.
  const arrivee = (): Partie => { const p = allerEtape(av, neuve(), 'h-pont'); return { ...p, ecran: ecranEtape(av, p, 'h-pont') }; };
  it('ne montre que le quartier d’arrivée, puis ceux que le MJ dévoile', () => {
    const p = arrivee();
    expect(vueJoueurs(av, p).carte?.zones.map((z) => z.nom)).toEqual(['Le pont']);
    // Ouvrir un lieu ne le dévoile pas.
    const forgeOuverte = allerEtape(av, p, 'h-forge');
    expect(JSON.stringify(vueJoueurs(av, forgeOuverte))).not.toContain('La forge');
    expect(vueJoueurs(av, revelerScene(forgeOuverte, 'h-forge', true)).carte?.zones.map((z) => z.nom)).toEqual(['Le pont', 'La forge']);
  });
  it('ramène au village depuis un lieu ou depuis l’affrontement', () => {
    expect(['h-forge', 'h-bagarre', 's2'].map((id) => retourVillage(av, id))).toEqual(['h-forge', 'h-pont', undefined]);
    const p = allerEtape(av, arrivee(), 'h-bagarre');
    expect(p.ecran).toEqual({ mode: 'carte', scene: 'h-pont' });
    // Sans image à elle, l'étape propose sa carte.
    expect(ecranEtape(av, p, 'h-bagarre')).toEqual({ mode: 'carte', scene: 'h-bagarre' });
  });
  it('ne reprend jamais l’image d’un lieu du chapitre précédent, même en préparant le combat', () => {
    const illustre = { ...av, scenes: av.scenes.map((s) => (s.id === 's2' ? { ...s, illustration: 'images/grotte.jpg' } : s)) };
    const p = allerEtape(illustre, allerEtape(illustre, neuve(), 's2'), 'h-pont');
    expect(illustrationPour(illustre, p, 'h-bagarre')).toBe('intro');
    expect(ouvrirPreparation(illustre, p, 'h-bagarre').ecran).toEqual({ mode: 'carte', scene: 'h-bagarre' });
  });
  it('entrer dans un lieu laisse la carte ; le bouton montre son image, puis la carte revient au retour', () => {
    const illustre = { ...av, scenes: av.scenes.map((s) => (s.id === 'h-forge' ? { ...s, illustration: 'images/forge.jpg' } : s)) };
    const p = arrivee();
    const cachee = allerEtape(illustre, p, 'h-forge');
    expect(cachee.ecran.mode).toBe('carte');
    expect(JSON.stringify(vueJoueurs(illustre, cachee))).not.toContain('forge');
    const dedans = allerEtape(illustre, revelerScene(p, 'h-forge', true), 'h-forge');
    expect(dedans.ecran).toEqual({ mode: 'carte', scene: 'h-forge' });
    const entree = { ...dedans, ecran: ecranEtape(illustre, dedans, 'h-forge') };
    expect(vueJoueurs(illustre, entree)).toMatchObject({ mode: 'illustration', image: 'images/forge.jpg' });
    expect(revenirAuVillage(illustre, entree, 'h-forge').ecran).toEqual({ mode: 'carte', scene: 'h-forge' });
    expect(revenirAuVillage(illustre, { ...entree, ecran: { mode: 'noir' } }, 'h-forge').ecran.mode).toBe('noir');
  });
  it('une autre image du lieu remplace l’illustration à la demande, et tout autre écran la retire', () => {
    const avec = (image: string) => ({ ...av, scenes: av.scenes.map((s) => (s.id === 'h-forge' ? { ...s, illustration: 'forge.jpg', autresImages: [{ nom: 'l’intérieur', image }] } : s)) });
    const illustre = avec('plan.jpg'), q = allerEtape(illustre, arrivee(), 'h-forge');
    const principale = { ...q, ecran: ecranEtape(illustre, q, 'h-forge') };
    expect([vueJoueurs(illustre, principale).image, etapeAffichee(illustre, principale, 'h-forge')]).toEqual(['forge.jpg', true]);
    const plan = { ...q, ecran: { ...ecranPour(illustre, q, 'illustration', 'h-forge'), autre: 'plan.jpg' } };
    expect([vueJoueurs(illustre, plan).image, etapeAffichee(illustre, plan, 'h-forge')]).toEqual(['plan.jpg', false]);
    expect(vueJoueurs(illustre, { ...plan, ecran: ecranEtape(illustre, plan, 'h-forge') }).image).toBe('forge.jpg');
    // Image retirée par un nouveau pack : l'illustration principale revient.
    expect(vueJoueurs(avec('autre.jpg'), plan).image).toBe('forge.jpg');
  });
  it('dévoile et recache d’un coup deux lieux du même quartier, avec leurs deux noms', () => {
    const forge = av.scenes.find((s) => s.id === 'h-forge')!;
    const commun = { ...av, scenes: [...av.scenes, { ...forge, id: 'h-mairie', titre: 'La mairie' }] };
    const noms = (q: Partie) => vueJoueurs(commun, q).carte?.zones.map((z) => z.nom);
    const p = revelerQuartier(commun, arrivee(), 'h-mairie', true);
    expect(noms(p)).toEqual(['Le pont', 'La forge', 'La mairie']);
    expect(noms(revelerQuartier(commun, p, 'h-forge', false))).toEqual(['Le pont']);
    // Partie d'avant la réunion des deux quartiers : un seul était dévoilé.
    const ancienne = revelerScene(arrivee(), 'h-forge', true);
    expect([quartierDevoile(commun, ancienne, 'h-mairie'), noms(ancienne)]).toEqual([true, ['Le pont', 'La forge', 'La mairie']]);
  });
  it('ne pose pas les habitants en pions sur la carte du village', () => {
    const solide = { ...av, pnj: av.pnj.map((x) => ({ ...x, pv: 9 })) };
    expect(ennemisDeCarte(solide, neuve(), 'h-forge').map((e) => e.pion.pnj)).toEqual([]);
  });
  it('n’envoie aux joueurs ni l’argent du marchand, ni ses notes, ni une faction', () => {
    const p = corrigerBourse(arrivee(), forge, 98765);
    const vue = vueJoueurs(av, { ...p, ecran: { ...p.ecran, boutique: forge.id } });
    expect(vue.boutique?.articles[1]).toEqual({ id: 'epee', nom: 'Épée courte', description: '', poids: '1 kg', prix: '10 po', stock: 2 });
    for (const secret of ['98765', '987', 'Fermée la nuit', 'Guilde', 'guilde', 'cache un trésor']) expect(JSON.stringify(vue)).not.toContain(secret);
    expect(vueJoueurs(av, { ...p, ecran: ecranPour(av, p, 'illustration') }).boutique).toBeUndefined();
  });
});

describe('lieu secret', () => {
  const pnj = av.pnj[0], village = av.cartes.find((c) => c.village)!;
  const tunnel = { id: 'tunnel', nom: 'Tunnel secret', image: 'tunnel.webp', x: 10, y: 20, largeur: 8, hauteur: 6, pnj: pnj.id, info: 'i-tunnel' };
  const avec: Aventure = { ...av, cartes: av.cartes.map((c) => (c === village ? { ...c, secrets: [tunnel] } : c)) };
  const quartier = av.scenes.find((s) => s.carte === village.id && s.zone)!.id;
  const montree = (p: Partie): Partie => ({ ...revelerQuartier(avec, p, quartier, true), ecran: { mode: 'carte', scene: quartier } });
  it('n’arrive chez les joueurs qu’une fois l’info révélée, et repart si on la décoche', () => {
    const p = montree(neuve());
    expect(JSON.stringify(vueJoueurs(avec, p))).not.toContain('tunnel');
    const su = basculerInfoPnj(p, pnj.id, 'i-tunnel');
    const { pnj: _p, info: _i, ...vu } = tunnel;
    expect(vueJoueurs(avec, su).carte?.secrets).toEqual([vu]);
    expect(vueJoueurs(avec, basculerInfoPnj(su, pnj.id, 'i-tunnel')).carte?.secrets).toBeUndefined();
  });
  it('reste dans le cadre même hors des quartiers dévoilés', () => {
    const vue = vueJoueurs(avec, basculerInfoPnj(montree(neuve()), pnj.id, 'i-tunnel'));
    const loin = { ...vue, carte: { ...vue.carte!, secrets: [{ ...vue.carte!.secrets![0], x: 5000 }] } };
    const [x, , l] = cadreJoueurs(loin, 1.6)!;
    expect(x + l).toBeGreaterThan(5000);
  });
});
