// « À révéler » d'un PNJ : des infos rangées par groupe, dans l'ordre où les donner.
// Le classement du MJ est gardé avec ses textes, sous « pnj/<id>/infos » : il vaut pour toutes les parties de l'aventure.
import { z } from 'zod';
import type { Pnj } from '../modele/pack';

export interface Info { id: string; texte: string }
export interface GroupeInfos { titre: string; infos: Info[] }
type AvecInfos = Pick<Pnj, 'infos'>;

/** texte absent : celui du pack, qui peut donc encore être corrigé. connues : infos du pack au moment du classement ; les autres sont nouvelles. */
const Classement = z.object({
  groupes: z.array(z.object({ titre: z.string(), infos: z.array(z.object({ id: z.string(), texte: z.string().optional() })) })),
  connues: z.array(z.string()),
});

export const cleInfos = (pnjId: string) => `pnj/${pnjId}/infos`;

function ranger(groupes: GroupeInfos[], infos: Pnj['infos']): GroupeInfos[] {
  const suite = groupes.map((g) => ({ ...g, infos: [...g.infos] }));
  for (const { id, texte, groupe = '' } of infos) {
    let g = suite.find((x) => x.titre === groupe);
    if (!g) suite.push(g = { titre: groupe, infos: [] });
    g.infos.push({ id, texte });
  }
  return suite;
}

export const groupesDuPack = (pnj: AvecInfos): GroupeInfos[] => ranger([], pnj.infos);

/** La liste à montrer : le classement du MJ, complété par les infos arrivées depuis avec un nouveau pack. */
export function groupesInfos(pnj: AvecInfos, garde: string | undefined): GroupeInfos[] {
  let c: z.infer<typeof Classement>;
  try { c = Classement.parse(JSON.parse(garde ?? '')); } catch { return groupesDuPack(pnj); }
  const duPack = new Map(pnj.infos.map((i) => [i.id, i.texte]));
  const places = new Set(c.groupes.flatMap((g) => g.infos.map((i) => i.id)));
  const groupes = c.groupes.map((g) => ({ titre: g.titre, infos: g.infos.flatMap(({ id, texte = duPack.get(id) }) => (texte === undefined ? [] : [{ id, texte }])) }));
  return ranger(groupes, pnj.infos.filter((i) => !c.connues.includes(i.id) && !places.has(i.id))).filter((g) => g.infos.length);
}

/** Ce qu'il faut garder du classement ; undefined s'il revient à celui du pack. Les infos et les groupes vides disparaissent. */
export function garderInfos(pnj: AvecInfos, groupes: GroupeInfos[]): string | undefined {
  const propres = groupes.map((g) => ({ titre: g.titre.trim(), infos: g.infos.map((i) => ({ id: i.id, texte: i.texte.trim() })).filter((i) => i.texte) })).filter((g) => g.infos.length);
  if (JSON.stringify(propres) === JSON.stringify(groupesDuPack(pnj))) return undefined;
  const duPack = new Map(pnj.infos.map((i) => [i.id, i.texte]));
  return JSON.stringify({
    groupes: propres.map((g) => ({ ...g, infos: g.infos.map((i) => (duPack.get(i.id) === i.texte ? { id: i.id } : i)) })),
    connues: pnj.infos.map((i) => i.id),
  });
}

export const echanger = <T,>(l: T[], a: number, b: number) => l.map((x, i) => (i === a ? l[b] : i === b ? l[a] : x));

/** Une info monte (-1) ou descend (1) d'un rang ; au bord de son groupe, elle passe dans le groupe voisin. */
export function deplacerInfo(groupes: GroupeInfos[], g: number, i: number, sens: 1 | -1): GroupeInfos[] {
  const infos = groupes[g].infos;
  if (infos[i + sens]) return groupes.map((x, n) => (n === g ? { ...x, infos: echanger(infos, i, i + sens) } : x));
  if (!groupes[g + sens]) return groupes;
  return groupes.map((x, n) => (n === g ? { ...x, infos: infos.filter((_, k) => k !== i) }
    : n === g + sens ? { ...x, infos: sens === 1 ? [infos[i], ...x.infos] : [...x.infos, infos[i]] } : x));
}

/** Le groupe disparaît, ses infos rejoignent le groupe d'à côté. Le dernier groupe reste. */
export function retirerGroupe(groupes: GroupeInfos[], g: number): GroupeInfos[] {
  if (groupes.length < 2) return groupes;
  const vers = g > 0 ? g - 1 : 1;
  return groupes.map((x, n) => (n !== vers ? x : { ...x, infos: g > 0 ? [...x.infos, ...groupes[g].infos] : [...groupes[g].infos, ...x.infos] })).filter((_, n) => n !== g);
}
