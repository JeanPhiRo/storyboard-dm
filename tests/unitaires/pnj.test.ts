// PNJ : statut et situation séparés, parties anciennes reprises, portraits montrés aux joueurs sans rien dévoiler.
import { describe, expect, it } from 'vitest';
import demo from '../../exemples/pack-demo/aventure.json';
import { Aventure } from '../../src/modele/pack';
import type { Partie } from '../../src/modele/partie';
import { vueJoueurs } from '../../src/services/diffusion';
import { exporterPartie, lireSauvegarde } from '../../src/services/import-export';
import { basculerPnjEcran, changerSituationPnj, changerStatutPnj, choisirSituationPnj, creerPartie, ecranPour, passerEnCours, pnjConnu, pnjMontre, realiserEvenement, reprendreStatutsPnj } from '../../src/services/partie';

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
    for (const id of [meunier, forgeronne, 'pnj-3', 'pnj-4']) p = basculerPnjEcran(av, p, id);
    expect(p.ecran.pnj).toEqual([forgeronne, 'pnj-3', 'pnj-4']);
    p = basculerPnjEcran(av, p, 'pnj-3');
    expect(vueJoueurs(av, p).pnj?.map((q) => q.image)).toEqual(['pnj-forgeronne.webp', 'pnj-4.webp']);
  });
  it('cache le nom d’un inconnu, et n’envoie jamais la fiche ni la situation', () => {
    const p = changerSituationPnj(basculerPnjEcran(av, basculerPnjEcran(av, neuve(), forgeronne), meunier), meunier, 'captif');
    const vue = vueJoueurs(av, p);
    expect(vue.pnj).toEqual([{ nom: undefined, image: 'pnj-forgeronne.webp' }, { nom: 'Le meunier', image: 'pnj-meunier.webp' }]);
    for (const secret of ['forgeronne"', 'Fléau', 'Neutre', 'captif', 'carac']) expect(JSON.stringify(vue)).not.toContain(secret);
    expect(vueJoueurs(av, changerStatutPnj(p, forgeronne, 'rencontre')).pnj?.[0].nom).toBe('La forgeronne');
  });
  it('quitte la carte pour l’illustration, et tout autre écran ou lieu retire les PNJ', () => {
    const p = basculerPnjEcran(av, { ...neuve(), ecran: { mode: 'carte' } }, meunier);
    expect([p.ecran.mode, pnjMontre(p, meunier)]).toEqual(['illustration', true]);
    expect(ecranPour(av, p, 'carte').pnj).toBeUndefined();
    expect(passerEnCours(av, p, 'h-forge').ecran.pnj).toBeUndefined();
  });
  it('survit à la sauvegarde', async () => {
    const p = changerSituationPnj(basculerPnjEcran(av, neuve(), meunier), meunier, 'mort');
    expect((await lireSauvegarde(await exporterPartie(p, []))).partie).toEqual(p);
  });
});
