import { describe, expect, it } from 'vitest';
import { enHtml, garderLignesVides } from '../../src/composants/Md';

describe('Lignes vides des textes', () => {
  it('garde chaque ligne vide en plus de la première', () => {
    expect(garderLignesVides('a\n\nb')).toBe('a\n\nb');
    expect(garderLignesVides('a\n\n\nb')).toBe('a\n\n&nbsp;\n\nb');
    expect(garderLignesVides('a\n\n\n\nb')).toBe('a\n\n&nbsp;\n\n&nbsp;\n\nb');
    expect(garderLignesVides('a\nb')).toBe('a\nb');
  });
});

describe('Trait de séparation', () => {
  const html = (t: string) => enHtml(t).replace(/\n/g, '');
  it('« ---- » seul sur une ligne devient un trait, même collé au texte', () => {
    for (const t of ['a\n----\nb', 'a\n\n----\n\nb', 'a\r\n---- \r\nb', 'a\n---\nb']) expect(html(t)).toBe('<p>a</p><hr><p>b</p>');
    expect(html('- a\n----\n- b')).toBe('<ul><li>a</li></ul><hr><ul><li>b</li></ul>');
  });
  it('des tirets dans une phrase restent du texte', () => {
    expect(html('a ---- b')).toBe('<p>a ---- b</p>');
  });
});
