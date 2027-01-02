import { describe, expect, it } from 'vitest';
import { enHtml } from '../../src/composants/Md';
import { marquer, type Marque } from '../../src/services/marques';

const sur = (texte: string, mot: string, m: Marque) => { const debut = texte.indexOf(mot); return marquer({ texte, debut, fin: debut + mot.length }, m).texte; };
const tout = (texte: string, m: Marque) => sur(texte, texte, m);

describe('Gras, italique et souligné sur une sélection', () => {
  const texte = 'Le **gobelin** rit.\n\n**Klarg** arrive\navec son **loup**\n\n----\n\n- **un**\n- deux et {rouge:**trois**}';

  it('met plusieurs paragraphes en italique en gardant gras, couleurs, listes et séparations', () => {
    const r = tout(texte, '*');
    expect(r).toBe('*Le **gobelin** rit.*\n\n***Klarg** arrive*\n*avec son **loup***\n\n----\n\n- ***un***\n- *deux et {rouge:**trois**}*');
    const html = enHtml(r);
    expect(html.replace(/<[^>]*>/g, '')).not.toContain('*');
    expect(html).toContain('<em>Le <strong>gobelin</strong> rit.</em>');
    expect(html).toContain('<em><strong>Klarg</strong> arrive</em>');
    expect(html).toContain('<em>avec son <strong>loup</strong></em>');
  });
  it('un deuxième clic revient au texte de départ, pour chaque style', () => {
    for (const m of ['*', '++'] as Marque[]) expect(tout(tout(texte, m), m)).toBe(texte);
    expect(tout(tout('a\n\nb *c*', '**'), '**')).toBe('a\n\nb *c*');
  });
  it('le gras ne perd plus ses étoiles', () => {
    expect(tout('**Klarg**', '*')).toBe('***Klarg***');
    expect(sur('Voir **Klarg** ici', 'Klarg', '*')).toBe('Voir ***Klarg*** ici');
    expect(sur('Voir ***Klarg*** ici', 'Klarg', '*')).toBe('Voir **Klarg** ici');
    expect(sur('Voir ***Klarg*** ici', 'Klarg', '**')).toBe('Voir *Klarg* ici');
  });
  it('complète un texte en partie en italique, sans empiler', () => {
    expect(tout('un *deux* trois\n\n*quatre*', '*')).toBe('*un deux trois*\n\n*quatre*');
    expect(tout('*un* et *deux*', '*')).toBe('*un et deux*');
  });
  it('une sélection qui coupe un mot en gras ou en couleur le prend en entier', () => {
    expect(sur('Il **voit un** loup', 'un** loup', '*')).toBe('Il ***voit un** loup*');
    expect(sur('Il {rouge:voit un} loup', 'un} loup', '*')).toBe('Il *{rouge:voit un} loup*');
  });
  it('laisse les étoiles qui sont du texte', () => {
    expect(tout('2 * 3', '*')).toBe('*2 * 3*');
    expect(tout('   \n\n', '*')).toBe('   \n\n');
  });
  it('garde la sélection sur le texte marqué ; sans sélection, place le curseur', () => {
    expect(marquer({ texte: 'a b c', debut: 2, fin: 3 }, '*')).toEqual({ texte: 'a *b* c', debut: 2, fin: 5 });
    expect(marquer({ texte: 'ab', debut: 1, fin: 1 }, '**')).toEqual({ texte: 'a****b', debut: 3, fin: 3 });
  });
});
