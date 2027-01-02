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
  it('affiche sans étoile visible un paragraphe en italique avec du gras souligné', () => {
    const t = 'Verrou : JET **++DEXTERITE++ (DD10)**, ou la clef\n\n**++COMBAT++** :\nvers la **porte** (zone 1).';
    const html = enHtml(tout(t, '*'));
    expect(html).not.toContain('*');
    expect(html).toContain('<em>Verrou : JET <strong><u>DEXTERITE</u> (DD10)</strong>, ou la clef</em>');
    expect(html).toContain('<em><strong><u>COMBAT</u></strong> :</em>');
  });
  it('une sélection faite à la souris, au milieu d’un mot, d’une marque ou d’un espace, ne laisse jamais d’étoile', () => {
    const t = '**++Le nothic++** : il voit, *de loin*, le **groupe**.\n- **KLARG** obéit à **GROL**, mi-chef (zone 2)\n\nFin **{rouge:rouge}**';
    const nu = (h: string) => h.replace(/<[^>]*>/g, '');
    const attendu = nu(enHtml(t));
    for (const m of ['*', '**', '++'] as Marque[]) for (let a = 0; a < t.length; a++) for (let b = a + 1; b <= t.length; b++) {
      const r = marquer({ texte: t, debut: a, fin: b }, m).texte;
      if (nu(enHtml(r)) !== attendu) throw new Error(`${m} ${a}-${b} : ${r}`);
    }
  });
  it('répare les étoiles laissées par l’ancien bouton au début et à la fin de la sélection', () => {
    for (const t of ['**Klarg** arrive\n\navec son **loup**', '- **Klarg**, chef\n- un loup', 'un\n\ndeux **trois** quatre'])
      expect(tout(`*${t}*`, '*')).toBe(tout(t, '*'));
  });
  it('lit toujours les étoiles ordinaires comme avant', () => {
    expect(enHtml('***a** b* et **a *b*** et 2 * 3, \\*non\\*')).toBe('<p><em><strong>a</strong> b</em> et <strong>a <em>b</em></strong> et 2 * 3, *non*</p>\n');
    expect(enHtml('* un\n* deux')).toContain('<li>un</li>');
  });
});
