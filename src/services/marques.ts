// Gras (**), italique (*) et souligné (++) posés sur une sélection, ligne par ligne :
// une marque ne traverse pas une ligne vide, et chaque style se pose ou se retire sans toucher aux autres.
import { MARQUE_COULEUR, type Selection } from './couleurs';

export type Marque = '**' | '*' | '++';
interface Jeton { debut: number; fin: number; marques: Marque[] }
interface Zone { debut: number; fin: number }

/** Les marques d'une ligne. « * » entouré d'espaces (2 * 3) ou précédé de \ est du texte. */
function jetons(ligne: string): Jeton[] {
  const liste: Jeton[] = [];
  for (const m of ligne.matchAll(/\\.|\*+|\+\+/g)) {
    const debut = m.index, fin = debut + m[0].length;
    if (m[0][0] === '\\' || m[0].length > 3) continue;
    if (/\s|^$/.test(ligne[debut - 1] ?? '') && /\s|^$/.test(ligne[fin] ?? '')) continue;
    liste.push({ debut, fin, marques: m[0] === '++' ? ['++'] : m[0].length === 3 ? ['**', '*'] : [m[0] as Marque] });
  }
  return liste;
}

/** Les parties de la ligne déjà mises en forme ou en couleur, marques comprises. */
function zones(ligne: string): Zone[] {
  const liste: Zone[] = [];
  const ouvertes: Partial<Record<Marque, number>> = {};
  for (const j of jetons(ligne)) for (const m of j.marques) {
    const debut = ouvertes[m];
    if (debut === undefined) ouvertes[m] = j.debut;
    else { liste.push({ debut, fin: j.fin }); delete ouvertes[m]; }
  }
  for (let i = ligne.indexOf('{'); i >= 0; i = ligne.indexOf('{', i + 1)) {
    const c = MARQUE_COULEUR.exec(ligne.slice(i));
    if (c) liste.push({ debut: i, fin: i + c[0].length });
  }
  return liste;
}

/** Agrandit la sélection pour ne jamais couper une partie déjà mise en forme, ni séparer un mot de ses marques. */
function etendre(ligne: string, debut: number, fin: number): Zone {
  const parties = zones(ligne);
  const nu = (a: number, b: number) => /^(?:\*|\+\+|\{[a-z]+:|\})*$/.test(ligne.slice(a, b));
  for (let change = true; change;) {
    change = false;
    for (const z of parties) {
      if (z.debut >= debut && z.fin <= fin) continue;
      const coupe = z.debut < fin && z.fin > debut && !(z.debut <= debut && z.fin >= fin);
      const entiere = z.debut <= debut && z.fin >= fin && nu(z.debut, debut) && nu(fin, z.fin);
      if (coupe || entiere) { debut = Math.min(debut, z.debut); fin = Math.max(fin, z.fin); change = true; }
    }
  }
  return { debut, fin };
}

/** Vrai si tout le morceau porte la marque, d'un bout à l'autre. */
function porte(mots: string, marque: Marque): boolean {
  const siennes = jetons(mots).filter((j) => j.marques.includes(marque));
  const tete = /^(?:\*|\+\+)*/.exec(mots)![0].length, queue = mots.length - /(?:\*|\+\+)*$/.exec(mots)![0].length;
  return siennes.length === 2 && siennes[0].debut < tete && siennes[1].fin > queue;
}

function sans(mots: string, marque: Marque): string {
  let resultat = mots;
  for (const j of jetons(mots).reverse()) if (j.marques.includes(marque)) {
    resultat = resultat.slice(0, j.debut) + j.marques.filter((m) => m !== marque).join('') + resultat.slice(j.fin);
  }
  return resultat;
}

/** Pose la marque sur toute la sélection, ou la retire si chaque ligne la porte déjà. Sans sélection, place le curseur entre les marques. */
export function marquer({ texte, debut, fin }: Selection, marque: Marque): Selection {
  if (debut === fin) return { texte: texte.slice(0, debut) + marque + marque + texte.slice(fin), debut: debut + marque.length, fin: debut + marque.length };
  const morceaux: Zone[] = [];
  let pos = 0;
  for (const ligne of texte.split('\n')) {
    const a = Math.max(debut - pos, 0), b = Math.min(fin - pos, ligne.length);
    // Le tiret d'une liste, le # d'un titre et les lignes de séparation ne se mettent pas en forme.
    const tete = /^\s*(?:(?:[-*+]|\d+[.)]|#{1,6}|>)\s+)?/.exec(ligne)![0].length;
    if (a < b && !/^\s*-{3,}\s*$/.test(ligne)) {
      let d = Math.max(a, tete), f = b;
      while (d < f && /\s/.test(ligne[d])) d++;
      while (f > d && /\s/.test(ligne[f - 1])) f--;
      if (d < f) { const z = etendre(ligne, d, f); morceaux.push({ debut: pos + z.debut, fin: pos + z.fin }); }
    }
    pos += ligne.length + 1;
  }
  if (!morceaux.length) return { texte, debut, fin };
  const retirer = morceaux.every((z) => porte(texte.slice(z.debut, z.fin), marque));
  let resultat = texte;
  for (const z of [...morceaux].reverse()) {
    const mots = sans(texte.slice(z.debut, z.fin), marque);
    resultat = resultat.slice(0, z.debut) + (retirer ? mots : marque + mots + marque) + resultat.slice(z.fin);
  }
  const d = Math.min(debut, morceaux[0].debut), ancienneFin = Math.max(fin, morceaux[morceaux.length - 1].fin);
  return { texte: resultat, debut: d, fin: ancienneFin + resultat.length - texte.length };
}
