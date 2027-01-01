import { describe, expect, it } from 'vitest';
import { cleInfos, deplacerInfo, garderInfos, groupesDuPack, groupesInfos, retirerGroupe, type GroupeInfos } from '../../src/services/revelations';
import { textesModifies, textesPropres } from '../../src/services/lecture';

const pnj = { id: 'p', nom: 'Sildar', personnalite: [], infos: [{ id: 'a', texte: 'A', groupe: 'Mine' }, { id: 'b', texte: 'B', groupe: 'Gobelins' }, { id: 'c', texte: 'C', groupe: 'Gobelins' }] };
const ids = (l: GroupeInfos[]) => l.map((g) => `${g.titre}:${g.infos.map((i) => i.id).join('')}`);

describe('Infos à révéler', () => {
  it('suit les groupes du pack, et se passe de groupe pour un ancien pack', () => {
    expect(ids(groupesDuPack(pnj))).toEqual(['Mine:a', 'Gobelins:bc']);
    expect(ids(groupesInfos({ infos: [{ id: 'a', texte: 'A' }] }, undefined))).toEqual([':a']);
    expect(ids(groupesInfos(pnj, 'illisible'))).toEqual(['Mine:a', 'Gobelins:bc']);
  });
  it('déplace dans le groupe, puis vers le groupe voisin', () => {
    const l = groupesDuPack(pnj);
    expect(ids(deplacerInfo(l, 1, 1, -1))).toEqual(['Mine:a', 'Gobelins:cb']);
    expect(ids(deplacerInfo(l, 1, 0, -1))).toEqual(['Mine:ab', 'Gobelins:c']);
    expect(ids(deplacerInfo(l, 0, 0, 1))).toEqual(['Mine:', 'Gobelins:abc']);
    expect(deplacerInfo(l, 0, 0, -1)).toBe(l);
  });
  it('retirer un groupe garde ses infos', () => {
    const l = groupesDuPack(pnj);
    expect(ids(retirerGroupe(l, 0))).toEqual(['Gobelins:abc']);
    expect(ids(retirerGroupe(l, 1))).toEqual(['Mine:abc']);
  });
  it('garde modifications, ajouts et retraits, sans les vides', () => {
    const garde = garderInfos(pnj, [{ titre: ' Gobelins ', infos: [{ id: 'c', texte: 'C' }, { id: 'b', texte: 'B2' }, { id: 'n', texte: 'N' }, { id: 'v', texte: ' ' }] }, { titre: 'Vide', infos: [] }]);
    expect(groupesInfos(pnj, garde)).toEqual([{ titre: 'Gobelins', infos: [{ id: 'c', texte: 'C' }, { id: 'b', texte: 'B2' }, { id: 'n', texte: 'N' }] }]);
    expect(garderInfos(pnj, groupesDuPack(pnj))).toBeUndefined();
    expect(groupesInfos(pnj, garderInfos(pnj, []))).toEqual([]);
  });
  it('un nouveau pack corrige les textes non modifiés et ajoute ses infos, sans rendre celles retirées', () => {
    const garde = garderInfos(pnj, [{ titre: 'Gobelins', infos: [{ id: 'c', texte: 'C' }, { id: 'b', texte: 'B2' }] }]);
    const suivant = { infos: [{ id: 'a', texte: 'A' }, { id: 'b', texte: 'Bx' }, { id: 'c', texte: 'Cx' }, { id: 'd', texte: 'D', groupe: 'Gobelins' }, { id: 'e', texte: 'E', groupe: 'Iarno' }] };
    expect(groupesInfos(suivant, garde).map((g) => [g.titre, g.infos.map((i) => i.texte)])).toEqual([['Gobelins', ['Cx', 'B2', 'D']], ['Iarno', ['E']]]);
  });
  it('part dans l’export des textes et survit au changement de pack', () => {
    const av = { introduction: [], scenes: [], pnj: [pnj] } as unknown as Parameters<typeof textesPropres>[0];
    const garde = garderInfos(pnj, retirerGroupe(groupesDuPack(pnj), 0))!;
    expect(textesModifies(av, { [cleInfos('p')]: garde })).toMatchObject([{ cle: 'pnj/p/infos', etape: 'Sildar', rubrique: 'À révéler', texte: garde }]);
    expect(textesPropres(av, { [cleInfos('p')]: garde })).toEqual({ [cleInfos('p')]: garde });
  });
});
