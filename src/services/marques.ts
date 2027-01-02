// Gras (**), italique (*) et souligné (++) posés sur une sélection, ligne par ligne :
// une marque ne traverse pas une ligne vide, et chaque style se pose ou se retire sans toucher aux autres.
import { MARQUE_COULEUR, type Selection } from './couleurs';

export type Marque = '**' | '*' | '++';
interface Jeton { debut: number; fin: number; marques: Marque[] }
interface Zone { debut: number; fin: number }
/** `marque` : vide pour une couleur. */
interface Partie extends Zone { marque?: Marque }

/** Les marques d'une ligne. « * » entouré d'espaces (2 * 3) ou précédé de \ est du texte. */
export function jetons(ligne: string): Jeton[] {
  const liste: Jeton[] = [];
  for (const m of ligne.matchAll(/\\.|\*+|\+\+/g)) {
    const debut = m.index, fin = debut + m[0].length;
    if (m[0][0] === '\\' || m[0].length > 3) continue;
    if (/\s|^$/.test(ligne[debut - 1] ?? '') && /\s|^$/.test(ligne[fin] ?? '')) continue;
    liste.push({ debut, fin, marques: m[0] === '++' ? ['++'] : m[0].length === 3 ? ['**', '*'] : [m[0] as Marque] });
  }
  return liste;
}

/** Les parties de la ligne déjà mises en forme ou en couleur, marques comprises. Une marque restée seule compte pour une partie. */
function zones(ligne: string): Partie[] {
  const liste: Partie[] = [];
  const ouvertes: Partial<Record<Marque, Jeton>> = {};
  for (const j of jetons(ligne)) for (const m of j.marques) {
    const ouverte = ouvertes[m];
    if (!ouverte) ouvertes[m] = j;
    else { liste.push({ debut: ouverte.debut, fin: j.fin, marque: m }); delete ouvertes[m]; }
  }
  for (const [m, j] of Object.entries(ouvertes)) liste.push({ debut: j.debut, fin: j.fin, marque: m as Marque });
  for (let i = ligne.indexOf('{'); i >= 0; i = ligne.indexOf('{', i + 1)) {
    const c = MARQUE_COULEUR.exec(ligne.slice(i));
    if (c) liste.push({ debut: i, fin: i + c[0].length });
  }
  return liste;
}

/** Rentre les bords de la sélection dans le texte : les marques qui l'entourent sont reprises ensuite par `etendre`, entières. */
function rogner(ligne: string, debut: number, fin: number): Zone {
  const signes: Zone[] = [...jetons(ligne)];
  for (let i = ligne.indexOf('{'); i >= 0; i = ligne.indexOf('{', i + 1)) {
    const c = MARQUE_COULEUR.exec(ligne.slice(i));
    if (c) signes.push({ debut: i, fin: i + c[1].length + 2 }, { debut: i + c[0].length - 1, fin: i + c[0].length });
  }
  for (let avant = -1; avant !== fin - debut && debut < fin;) {
    avant = fin - debut;
    for (const s of signes) {
      if (s.debut <= debut && s.fin > debut) debut = s.fin;
      if (s.debut < fin && s.fin >= fin) fin = s.debut;
    }
    while (debut < fin && /\s/.test(ligne[debut])) debut++;
    while (fin > debut && /\s/.test(ligne[fin - 1])) fin--;
  }
  return { debut, fin };
}

/** Agrandit la sélection pour ne jamais couper une partie déjà mise en forme, ni séparer un mot de ses marques.
 * Une partie qui porte déjà la marque est prise en entier, et deux groupes d'étoiles ne se touchent jamais : ils seraient lus ensemble. */
function etendre(ligne: string, debut: number, fin: number, marque: Marque): Zone {
  const parties = zones(ligne);
  const nu = (a: number, b: number) => /^(?:\*|\+\+|\{[a-z]+:|\})*$/.test(ligne.slice(a, b));
  for (let change = true; change;) {
    change = false;
    for (const z of parties) {
      if (z.debut >= debut && z.fin <= fin) continue;
      const coupe = z.debut < fin && z.fin > debut && !(z.debut <= debut && z.fin >= fin);
      const entiere = z.debut <= debut && z.fin >= fin && nu(z.debut, debut) && nu(fin, z.fin);
      const meme = z.marque === marque && z.debut <= debut && z.fin >= fin;
      const collee = marque !== '++' && (z.marque === '*' || z.marque === '**') && (z.fin === debut || z.debut === fin);
      if (coupe || entiere || meme || collee) { debut = Math.min(debut, z.debut); fin = Math.max(fin, z.fin); change = true; }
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
  const morceaux: (Zone & { vide?: boolean })[] = [];
  let pos = 0;
  for (const ligne of texte.split('\n')) {
    const a = Math.max(debut - pos, 0), b = Math.min(fin - pos, ligne.length);
    // Le tiret d'une liste, le # d'un titre et les lignes de séparation ne se mettent pas en forme.
    // Une étoile oubliée devant le tiret (*- mot) n'a pas de sens : elle est retirée au passage.
    const perdue = marque === '*' && a === 0 && b > 1 && /^\*(?=(?:[-+]|\d+[.)])\s)/.test(ligne) ? 1 : 0;
    if (perdue) morceaux.push({ debut: pos, fin: pos + 1, vide: true });
    const tete = perdue + /^\s*(?:(?:[-*+]|\d+[.)]|#{1,6}|>)\s+)?/.exec(ligne.slice(perdue))![0].length;
    if (a < b && !/^\s*-{3,}\s*$/.test(ligne)) {
      const r = rogner(ligne, Math.max(a, tete), b);
      if (r.debut < r.fin) { const z = etendre(ligne, r.debut, r.fin, marque); morceaux.push({ debut: pos + z.debut, fin: pos + z.fin }); }
    }
    pos += ligne.length + 1;
  }
  if (!morceaux.some((z) => !z.vide)) return { texte, debut, fin };
  const retirer = morceaux.every((z) => !z.vide && porte(texte.slice(z.debut, z.fin), marque));
  let resultat = texte;
  for (const z of [...morceaux].reverse()) {
    const mots = sans(texte.slice(z.debut, z.fin), marque);
    resultat = resultat.slice(0, z.debut) + (z.vide ? '' : retirer ? mots : marque + mots + marque) + resultat.slice(z.fin);
  }
  const d = Math.min(debut, morceaux[0].debut), ancienneFin = Math.max(fin, morceaux[morceaux.length - 1].fin);
  return { texte: resultat, debut: d, fin: ancienneFin + resultat.length - texte.length };
}
