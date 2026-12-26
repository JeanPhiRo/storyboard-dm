import { describe, expect, it } from 'vitest';
import { ecrire, enCritique, formuleDe, lancerDegats, lancerToucher, modeSelon } from '../../src/services/des';

/** Dés truqués : les valeurs sortent dans l'ordre donné. */
const truque = (...valeurs: number[]) => () => valeurs.shift() ?? 1;

describe('Jet pour toucher', () => {
  it('compare le total à la CA', () => {
    expect(lancerToucher('+4', 18, 'normal', truque(14))).toMatchObject({ des: [14], total: 18, touche: true, critique: false });
    expect(lancerToucher('+4', 18, 'normal', truque(13))).toMatchObject({ total: 17, touche: false, echec: false });
    expect(lancerToucher('−1', 10, 'normal', truque(11))).toMatchObject({ bonus: -1, total: 10, touche: true });
  });
  it('garde le meilleur dé avec un avantage, le moins bon avec un désavantage', () => {
    expect(lancerToucher('+4', 15, 'avantage', truque(3, 17))).toMatchObject({ des: [3, 17], retenu: 1, total: 21 });
    expect(lancerToucher('+4', 15, 'desavantage', truque(3, 17))).toMatchObject({ retenu: 0, total: 7, touche: false });
    expect(lancerToucher('+4', 15, 'desavantage', truque(20, 12))).toMatchObject({ critique: false, touche: true });
    expect(lancerToucher('+4', 15, 'avantage', truque(1, 12))).toMatchObject({ echec: false });
  });
  it('rate toujours sur 1 et touche toujours sur 20', () => {
    expect(lancerToucher('+9', 5, 'normal', truque(1))).toMatchObject({ echec: true, touche: false });
    expect(lancerToucher('+0', 30, 'normal', truque(20))).toMatchObject({ critique: true, touche: true });
  });
  it('reprend ce que l’app sait de la situation', () => {
    expect(modeSelon('Avantage : G1 est caché')).toBe('avantage');
    expect(modeSelon('Désavantage : au-delà de 24 m')).toBe('desavantage');
    expect(modeSelon('Jet normal : l’avantage et le désavantage s’annulent')).toBe('normal');
    expect(modeSelon(undefined)).toBe('normal');
  });
});

describe('Jet de dégâts', () => {
  it('lit les dés de l’arme', () => {
    expect(formuleDe('(2d8+2) perforants')).toEqual({ nombre: 2, faces: 8, bonus: 2 });
    expect(formuleDe('(1d6 − 1) perforants')).toEqual({ nombre: 1, faces: 6, bonus: -1 });
    expect(formuleDe('(2d4+2) perforants · Force DD 11 ou à terre')).toEqual({ nombre: 2, faces: 4, bonus: 2 });
    expect(formuleDe('perforant')).toBeUndefined();
  });
  it('double les dés au critique, pas le bonus', () => {
    const f = enCritique({ nombre: 2, faces: 8, bonus: 2 });
    expect(ecrire(f)).toBe('4d8+2');
    expect(lancerDegats(f, truque(1, 2, 3, 4))).toMatchObject({ des: [1, 2, 3, 4], total: 12 });
  });
  it('ne descend jamais sous zéro et reste dans les bornes du dé', () => {
    expect(lancerDegats({ nombre: 1, faces: 4, bonus: -3 }, truque(1)).total).toBe(0);
    for (let i = 0; i < 300; i++) expect(lancerDegats({ nombre: 1, faces: 6, bonus: 0 }).total).toSatisfy((n: number) => n >= 1 && n <= 6);
  });
});
