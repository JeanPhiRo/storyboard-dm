import { describe, expect, it } from 'vitest';
import { enHtml, ligneEnHtml } from '../../src/composants/Md';
import { colorer, type Couleur } from '../../src/services/couleurs';

const sur = (texte: string, mot: string, c?: Couleur) => { const debut = texte.indexOf(mot); return colorer({ texte, debut, fin: debut + mot.length }, c).texte; };

describe('Mots en couleur', () => {
  it('affiche les couleurs prévues, avec gras et italique, et laisse le reste tel quel', () => {
    expect(enHtml('Voir {rouge:Klarg} ici')).toBe('<p>Voir <span class="mot-rouge">Klarg</span> ici</p>\n');
    expect(enHtml('{or:**clé**}')).toContain('<span class="mot-or"><strong>clé</strong></span>');
    expect(enHtml('**{or:clé}**')).toContain('<strong><span class="mot-or">clé</span></strong>');
    for (const t of ['{rose:x}', '{rouge:}', '{note}']) expect(enHtml(t)).toBe(`<p>${t}</p>\n`);
  });
  it('colore, change de couleur sans empiler, puis retire', () => {
    expect(sur('Voir Klarg', 'Klarg', 'rouge')).toBe('Voir {rouge:Klarg}');
    expect(sur('Voir {rouge:Klarg}', 'Klarg', 'vert')).toBe('Voir {vert:Klarg}');
    expect(sur('Voir {rouge:Klarg}', '{rouge:Klarg}', 'bleu')).toBe('Voir {bleu:Klarg}');
    expect(sur('Voir {rouge:Klarg}', 'Klarg')).toBe('Voir Klarg');
  });
  it('colore chaque ligne à part, sans casser les listes', () => {
    expect(sur('- a\n- b\n\nc', '- a\n- b\n\nc', 'or')).toBe('- {or:a}\n- {or:b}\n\n{or:c}');
  });
  it('une info à révéler garde sa ligne telle quelle, couleurs comprises', () => {
    expect(ligneEnHtml('- {bleu:Phandaline} : 1. au sud')).toBe('- <span class="mot-bleu">Phandaline</span> : 1. au sud');
  });
  it('sans sélection, place le curseur dans la marque', () => {
    expect(colorer({ texte: 'ab', debut: 1, fin: 1 }, 'or')).toEqual({ texte: 'a{or:}b', debut: 5, fin: 5 });
  });
});
