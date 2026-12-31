// Musiques et illustrations choisies par le MJ pour chaque étape. Elles valent pour toutes les parties d'une aventure.
import type { Aventure } from '../modele/pack';
import type { Ambiances, ChoixEtape } from '../modele/partie';

/** Dossier des images ajoutées par le MJ, à côté de celles du pack : une mise à jour du pack ne les efface pas. */
export const DOSSIER_PERSO = 'perso/';
/** Portraits des personnages : dans le dossier du MJ (gardés et exportés comme ses images), mais hors de la galerie des étapes. */
export const DOSSIER_PORTRAITS = `${DOSSIER_PERSO}portraits/`;

/** Fixe ou retire (`undefined`) un choix pour une ou plusieurs étapes. */
export function choisir(a: Ambiances, etapes: string[], champ: keyof ChoixEtape, valeur: string | undefined): Ambiances {
  const r = { ...a };
  for (const id of etapes) {
    const { [champ]: _, ...reste } = r[id] ?? {};
    const choix: ChoixEtape = valeur ? { ...reste, [champ]: valeur } : reste;
    if (Object.keys(choix).length) r[id] = choix; else delete r[id];
  }
  return r;
}

/** Réunit deux jeux de choix, étape par étape ; en cas de désaccord, `prioritaires` l'emporte. */
export function fusionner(base: Ambiances, prioritaires: Ambiances): Ambiances {
  const r = { ...base };
  for (const [id, c] of Object.entries(prioritaires)) {
    const definis = Object.fromEntries(Object.entries(c).filter(([, v]) => v)) as ChoixEtape;
    if (Object.keys(definis).length) r[id] = { ...r[id], ...definis };
  }
  return r;
}

export function illustrationPack(av: Aventure, etape: string): string | undefined {
  return etape === 'intro' ? av.chapitres[0]?.illustration : av.scenes.find((s) => s.id === etape)?.illustration;
}

/** L'aventure avec les illustrations du MJ. Une image absente de cet ordinateur (sauvegarde venue d'ailleurs) laisse celle du pack. */
export function illustrer(av: Aventure, a: Ambiances, images: string[]): Aventure {
  const choisie = (id: string) => { const c = a[id]?.illustration; return c && images.includes(c) ? c : undefined; };
  const intro = choisie('intro');
  return {
    ...av,
    chapitres: intro ? av.chapitres.map((c, i) => (i === 0 ? { ...c, illustration: intro } : c)) : av.chapitres,
    scenes: av.scenes.map((s) => { const i = choisie(s.id); return i ? { ...s, illustration: i } : s; }),
  };
}

/** Étapes qui utilisent un morceau ou une image. */
export function etapesAvec(av: Aventure, a: Ambiances, valeur: string): string[] {
  return ['intro', ...av.scenes.map((s) => s.id)].filter((id) => Object.values(a[id] ?? {}).includes(valeur));
}
