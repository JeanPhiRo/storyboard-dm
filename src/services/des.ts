// Dés des créatures, lancés par le MJ : jet pour toucher (avantage, désavantage) et jet de dégâts (critique).
export type ModeJet = 'desavantage' | 'normal' | 'avantage';
export type De = (faces: number) => number;

const auHasard: De = (faces) => 1 + Math.floor(Math.random() * faces);
const entier = (s: string) => parseInt(s.replace(/[−–]/g, '-').replace(/\s/g, ''), 10);

export interface JetToucher { des: number[]; /** Rang du dé retenu. */ retenu: number; bonus: number; total: number; critique: boolean; echec: boolean; touche: boolean }

/** Un 1 rate toujours, un 20 touche toujours et fait un critique. */
export function lancerToucher(toucher: string, ca: number, mode: ModeJet, de: De = auHasard): JetToucher {
  const bonus = entier(toucher) || 0;
  const des = mode === 'normal' ? [de(20)] : [de(20), de(20)];
  const retenu = des.indexOf(mode === 'desavantage' ? Math.min(...des) : Math.max(...des));
  const d = des[retenu];
  return { des, retenu, bonus, total: d + bonus, critique: d === 20, echec: d === 1, touche: d === 20 || (d !== 1 && d + bonus >= ca) };
}

export interface JetDiscretion { de: number; bonus: number; total: number }

/** Un seul dé pour tout le groupe d'ennemis. */
export function lancerDiscretion(bonus: number, de: De = auHasard): JetDiscretion {
  const d = de(20);
  return { de: d, bonus, total: d + bonus };
}

export interface Formule { nombre: number; faces: number; bonus: number }

/** « (2d8+2) perforants » : 2 dés à 8 faces, +2. Rien si l'attaque n'a pas de dés. */
export function formuleDe(detail: string): Formule | undefined {
  const m = /(\d+)\s*d\s*(\d+)\s*([+\-−–]\s*\d+)?/i.exec(detail);
  return m ? { nombre: +m[1], faces: +m[2], bonus: m[3] ? entier(m[3]) : 0 } : undefined;
}

/** Au critique, on double les dés, jamais le bonus. */
export const enCritique = (f: Formule): Formule => ({ ...f, nombre: f.nombre * 2 });

export const signe = (n: number) => (n === 0 ? '' : n > 0 ? `+${n}` : `−${-n}`);
export const ecrire = (f: Formule) => `${f.nombre}d${f.faces}${signe(f.bonus)}`;

export interface JetDegats { des: number[]; formule: Formule; total: number }

export function lancerDegats(formule: Formule, de: De = auHasard): JetDegats {
  const des = Array.from({ length: formule.nombre }, () => de(formule.faces));
  return { des, formule, total: Math.max(0, des.reduce((a, b) => a + b, 0) + formule.bonus) };
}

/** Ce que l'app sait de la situation (« Avantage : G1 est caché ») donne le mode proposé. */
export function modeSelon(effet: string | undefined): ModeJet {
  return effet?.startsWith('Avantage') ? 'avantage' : effet?.startsWith('Désavantage') ? 'desavantage' : 'normal';
}
