import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useMemo } from 'react';

// Texte du pack en Markdown, nettoyé avant affichage. Un seul retour à la ligne est conservé (breaks),
// comme dans un traitement de texte.
export function Md({ texte, className }: { texte: string; className?: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(texte, { async: false, breaks: true }) as string), [texte]);
  return <div className={`md ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
