// Mots en couleur dans les textes du MJ : {rouge:Klarg}. Le nom est gardé, pas la teinte : elle vient du style (jetons.css).
export const COULEURS = { or: 'Or', rouge: 'Rouge', vert: 'Vert', bleu: 'Bleu', violet: 'Violet' } as const;
export type Couleur = keyof typeof COULEURS;

const noms = Object.keys(COULEURS).join('|');
/** Une marque de couleur au début du texte. */
export const MARQUE_COULEUR = new RegExp(`^\\{(${noms}):([^{}]*[^{}\\s][^{}]*)\\}`);
const ouvrante = new RegExp(`\\{(?:${noms}):$`);
const marques = new RegExp(`\\{(?:${noms}):([^{}]*)\\}`, 'g');

export interface Selection { texte: string; debut: number; fin: number }

/** Met la sélection dans une couleur, ou la lui retire (sans `couleur`). Ligne par ligne, pour garder listes et paragraphes. */
export function colorer({ texte, debut, fin }: Selection, couleur?: Couleur): Selection {
  // Un double-clic sur un mot déjà coloré ne prend que le mot : sa marque fait partie du remplacement.
  const avantMarque = texte.slice(0, debut).match(ouvrante);
  if (avantMarque && texte[fin] === '}') { debut -= avantMarque[0].length; fin += 1; }
  const choisi = texte.slice(debut, fin).replace(marques, '$1');
  const ouvre = couleur ? `{${couleur}:` : '';
  const nouveau = !couleur ? choisi : !choisi ? `${ouvre}}`
    : choisi.replace(/^(\s*(?:[-*] |\d+\. )?)(.*?)([ \t\r]*)$/gm, (ligne, tete: string, mots: string, queue: string) => (mots ? `${tete}${ouvre}${mots}}${queue}` : ligne));
  const resultat = texte.slice(0, debut) + nouveau + texte.slice(fin);
  if (!choisi) return { texte: resultat, debut: debut + ouvre.length, fin: debut + ouvre.length };
  return { texte: resultat, debut, fin: debut + nouveau.length };
}
