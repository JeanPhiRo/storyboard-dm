import DOMPurify from 'dompurify';
import { Marked, type TokenizerAndRendererExtension } from 'marked';
import { useMemo } from 'react';
import { MARQUE_COULEUR } from '../services/couleurs';
import { jetons } from '../services/marques';

// Souligné : ++texte++ (le Markdown n'en a pas). On produit nous-mêmes la balise <u> ;
// le HTML final passe toujours par DOMPurify, donc un pack importé ne peut pas injecter de HTML libre.
const souligne: TokenizerAndRendererExtension = {
  name: 'souligne',
  level: 'inline',
  start: (src) => src.indexOf('++'),
  tokenizer(src) {
    const m = /^\+\+(?=\S)([\s\S]*?\S)\+\+/.exec(src);
    if (m) return { type: 'souligne', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) };
    return undefined;
  },
  renderer(token) { return `<u>${this.parser.parseInline(token.tokens ?? [])}</u>`; },
};

// Mot en couleur : {rouge:texte}. Seuls les noms prévus sont reconnus, le reste s'affiche tel quel.
const colore: TokenizerAndRendererExtension = {
  name: 'colore',
  level: 'inline',
  start: (src) => src.indexOf('{'),
  tokenizer(src) {
    const m = MARQUE_COULEUR.exec(src);
    if (m) return { type: 'colore', raw: m[0], couleur: m[1], tokens: this.lexer.inlineTokens(m[2]) };
    return undefined;
  },
  renderer(token) { return `<span class="mot-${token.couleur}">${this.parser.parseInline(token.tokens ?? [])}</span>`; },
};

/**
 * Gras et italique avec des étoiles. Les règles du Markdown refusent des cas courants ici (*Jet de **++FORCE++ (DD10)** réussi*,
 * une étoile collée à une virgule) : on lit les étoiles comme la barre de mise en forme les pose (services/marques.ts).
 */
function etoiles(src: string): { type: 'em' | 'strong'; raw: string; dedans: string } | undefined {
  const suite = jetons(src).filter((j) => !j.marques.includes('++'));
  const premier = suite[0];
  if (premier?.debut !== 0 || /\s|^$/.test(src[premier.fin] ?? '')) return undefined;
  const ouvertes = new Set(premier.marques);
  for (const j of suite.slice(1)) {
    for (const m of j.marques) if (!ouvertes.delete(m)) ouvertes.add(m);
    // La marque extérieure est celle qui se ferme en dernier.
    const fermees = premier.marques.filter((m) => !ouvertes.has(m));
    if (fermees.length < premier.marques.length) continue;
    const dehors = premier.marques.length === 1 ? premier.marques[0] : j.marques.length === 1 ? j.marques[0] : '*';
    return { type: dehors === '*' ? 'em' : 'strong', raw: src.slice(0, j.fin), dedans: src.slice(dehors.length, j.fin - dehors.length) };
  }
  return undefined;
}

const md = new Marked({
  breaks: true,
  extensions: [souligne, colore],
  tokenizer: {
    emStrong(src) {
      if (!src.startsWith('*')) return false;
      const e = etoiles(src);
      return e && { type: e.type, raw: e.raw, text: e.dedans, tokens: this.lexer.inlineTokens(e.dedans) };
    },
  },
});

/** Chaque ligne vide en plus de la première reste visible (le Markdown les fusionne d'habitude). */
export function garderLignesVides(texte: string): string {
  return texte.replace(/\r\n/g, '\n').replace(/\n(?:[ \t]*\n){2,}/g, (bloc) => {
    const vides = bloc.split('\n').length - 2; // nombre de lignes vides saisies
    return '\n\n' + '&nbsp;\n\n'.repeat(vides - 1);
  });
}

/**
 * Une ligne faite seulement de tirets (3 ou plus) devient un trait de séparation. On l'isole par des lignes vides :
 * collée sous un texte, le Markdown en ferait un titre.
 */
export function isolerSeparations(texte: string): string {
  return texte.replace(/^ {0,3}-{3,}[ \t]*$/gm, '\n----\n');
}

// Texte du pack en Markdown, nettoyé avant affichage. Un seul retour à la ligne est conservé (breaks),
// comme dans un traitement de texte.
/** Affichage HTML d'un texte, avant nettoyage. */
export const enHtml = (texte: string) => md.parse(isolerSeparations(garderLignesVides(texte)), { async: false }) as string;

export function Md({ texte, className }: { texte: string; className?: string }) {
  const html = useMemo(() => DOMPurify.sanitize(enHtml(texte)), [texte]);
  return <div className={`md ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Texte d'une seule ligne : gras, italique, souligné et couleurs, sans listes ni titres. */
export const ligneEnHtml = (texte: string) => md.parseInline(texte, { async: false }) as string;

export function MdLigne({ texte }: { texte: string }) {
  const html = useMemo(() => DOMPurify.sanitize(ligneEnHtml(texte)), [texte]);
  return <span className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}
