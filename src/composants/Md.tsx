import DOMPurify from 'dompurify';
import { Marked, type TokenizerAndRendererExtension } from 'marked';
import { useMemo } from 'react';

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

const md = new Marked({ breaks: true, extensions: [souligne] });

/** Chaque ligne vide en plus de la première reste visible (le Markdown les fusionne d'habitude). */
export function garderLignesVides(texte: string): string {
  return texte.replace(/\r\n/g, '\n').replace(/\n(?:[ \t]*\n){2,}/g, (bloc) => {
    const vides = bloc.split('\n').length - 2; // nombre de lignes vides saisies
    return '\n\n' + '&nbsp;\n\n'.repeat(vides - 1);
  });
}

// Texte du pack en Markdown, nettoyé avant affichage. Un seul retour à la ligne est conservé (breaks),
// comme dans un traitement de texte.
export function Md({ texte, className }: { texte: string; className?: string }) {
  const html = useMemo(() => DOMPurify.sanitize(md.parse(garderLignesVides(texte), { async: false }) as string), [texte]);
  return <div className={`md ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
