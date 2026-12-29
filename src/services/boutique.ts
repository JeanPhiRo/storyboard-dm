// Boutiques : prix en pièces de cuivre (entiers), achat payé par la bourse commune, monnaie rendue, stock tenu dans la partie.
import type { Article, Boutique } from '../modele/pack';
import type { ElementInventaire, EtatBoutique, Partie } from '../modele/partie';
import { journaliser, nouvelId } from './partie';

type Bourse = Partie['bourse'];

export const enCuivre = (b: Bourse) => b.po * 100 + b.pa * 10 + b.pc;

/** 125 → « 1 po 2 pa 5 pc ». */
export function ecrirePrix(pc: number): string {
  const morceaux = [[Math.floor(pc / 100), 'po'], [Math.floor(pc / 10) % 10, 'pa'], [pc % 10, 'pc']] as const;
  return morceaux.filter(([n]) => n > 0).map(([n, u]) => `${n} ${u}`).join(' ') || 'Gratuit';
}

export const ecrireBourse = (b: Bourse) => `${b.po} po ${b.pa} pa ${b.pc} pc`;

/** « 12,5 », « 5 pa », « 1 po 2 pa » : sans unité, ce sont des pièces d'or. */
export function lirePrix(texte: string): number | undefined {
  const t = texte.trim().toLowerCase().replace(/,/g, '.');
  if (!/^(\d+(\.\d+)?\s*(po|pa|pc)?\s*)+$/.test(t)) return undefined;
  return Math.round([...t.matchAll(/(\d+(?:\.\d+)?)\s*(po|pa|pc)?/g)].reduce((s, [, n, u]) => s + Number(n) * (u === 'pc' ? 1 : u === 'pa' ? 10 : 100), 0));
}

/** Les petites pièces d'abord ; une plus grosse est cassée au besoin, et la monnaie revient. Rien si la bourse ne suffit pas. */
export function payer(b: Bourse, prix: number): Bourse | undefined {
  if (prix < 0 || enCuivre(b) < prix) return undefined;
  const pc = Math.min(b.pc, prix);
  let reste = prix - pc;
  let pa = Math.min(b.pa, Math.floor(reste / 10));
  reste -= pa * 10;
  const po = Math.min(b.po, Math.ceil(reste / 100));
  reste -= po * 100;
  // Plus d'or : une pièce d'argent couvre les derniers cuivres.
  if (reste > 0) { pa += 1; reste -= 10; }
  const monnaie = -reste;
  return { po: b.po - po, pa: b.pa - pa + Math.floor(monnaie / 10), pc: b.pc - pc + (monnaie % 10) };
}

const ici = (p: Partie, b: Boutique): EtatBoutique => p.boutiques?.[b.id] ?? {};
const changer = (p: Partie, b: Boutique, change: EtatBoutique): Partie => ({ ...p, boutiques: { ...p.boutiques, [b.id]: { ...ici(p, b), ...change } } });
const recevoir = (b: Bourse, pc: number): Bourse => ({ po: b.po + Math.floor(pc / 100), pa: b.pa + (Math.floor(pc / 10) % 10), pc: b.pc + (pc % 10) });

/** Argent du marchand, en pièces de cuivre : il monte quand il vend et baisse quand il rachète. */
export const bourseMarchand = (p: Partie, b: Boutique) => ici(p, b).boursePc ?? b.boursePc ?? 0;
export const corrigerBourse = (p: Partie, b: Boutique, boursePc: number) => changer(p, b, { boursePc });

/** Prix et quantité du moment : ceux du pack, sauf ce que la partie a changé. */
export function etatArticle(p: Partie, b: Boutique, a: Article) {
  const e = ici(p, b).articles?.[a.id];
  return { prixPc: e?.prixPc ?? a.prixPc, stock: e?.stock ?? a.stock };
}

export function corrigerArticle(p: Partie, b: Boutique, a: Article, change: { prixPc?: number; stock?: number }): Partie {
  const articles = ici(p, b).articles ?? {};
  return changer(p, b, { articles: { ...articles, [a.id]: { ...articles[a.id], ...change } } });
}

export function acheter(p: Partie, b: Boutique, a: Article, quantite: number, maintenant = Date.now()): Partie {
  const { prixPc, stock } = etatArticle(p, b, a);
  const total = prixPc * quantite;
  const bourse = payer(p.bourse, total);
  if (!bourse || quantite < 1 || quantite > stock) return p;
  const nom = quantite > 1 ? `${a.nom} × ${quantite}` : a.nom;
  let r: Partie = { ...p, bourse, inventaire: [...p.inventaire, { id: nouvelId('achat'), nom, note: '', achat: { boutique: b.id, article: a.id, quantite, prixPc: total } }] };
  r = corrigerBourse(corrigerArticle(r, b, a, { stock: stock - quantite }), b, bourseMarchand(p, b) + total);
  return journaliser(r, 'tresor', `Acheté, ${b.nom} : ${nom}, ${ecrirePrix(total)}`, maintenant);
}

/** L'argent revient dans la bourse et l'article dans la boutique. */
export function annulerAchat(p: Partie, b: Boutique, id: string, maintenant = Date.now()): Partie {
  const o = p.inventaire.find((x) => x.id === id);
  if (!o?.achat) return p;
  const { prixPc, quantite } = o.achat;
  const a = b.articles.find((x) => x.id === o.achat?.article);
  let r: Partie = { ...p, inventaire: p.inventaire.filter((x) => x !== o), bourse: recevoir(p.bourse, prixPc) };
  r = corrigerBourse(r, b, Math.max(0, bourseMarchand(p, b) - prixPc));
  if (a) r = corrigerArticle(r, b, a, { stock: etatArticle(p, b, a).stock + quantite });
  return journaliser(r, 'tresor', `Achat annulé, ${b.nom} : ${o.nom}, ${ecrirePrix(prixPc)} rendus`, maintenant);
}

/** Prix de rachat proposé : la moitié pour du matériel, le plein prix pour un trésor. Rien pour un objet inconnu. */
export function prixDeRachat(boutiques: Boutique[], nom: string, objet?: ElementInventaire): number | undefined {
  if (objet?.achat) return Math.floor(objet.achat.prixPc / 2);
  if (objet?.valeurPo !== undefined) return Math.round(objet.valeurPo * 100);
  const a = boutiques.flatMap((b) => b.articles).find((x) => x.nom.toLowerCase() === nom.trim().toLowerCase());
  return a && Math.floor(a.prixPc / 2);
}

/** Le marchand paie avec ce qu'il a : au-delà, le rachat est refusé. */
export function racheter(p: Partie, b: Boutique, nom: string, prixPc: number, objet?: ElementInventaire, maintenant = Date.now()): Partie {
  const reste = bourseMarchand(p, b) - prixPc;
  if (reste < 0 || prixPc < 0 || !nom.trim()) return p;
  const r = changer({ ...p, bourse: recevoir(p.bourse, prixPc), inventaire: p.inventaire.filter((x) => x.id !== objet?.id) }, b,
    { boursePc: reste, rachats: [...(ici(p, b).rachats ?? []), { id: nouvelId('rachat'), nom: nom.trim(), prixPc, objet }] });
  return journaliser(r, 'tresor', `Vendu, ${b.nom} : ${nom.trim()}, ${ecrirePrix(prixPc)}`, maintenant);
}

/** L'objet revient au groupe, qui rend l'argent. Refusé si la bourse commune ne l'a plus. */
export function annulerRachat(p: Partie, b: Boutique, id: string, maintenant = Date.now()): Partie {
  const v = ici(p, b).rachats?.find((x) => x.id === id);
  const bourse = v && payer(p.bourse, v.prixPc);
  if (!v || !bourse) return p;
  const r = changer({ ...p, bourse, inventaire: v.objet ? [...p.inventaire, v.objet] : p.inventaire }, b,
    { boursePc: bourseMarchand(p, b) + v.prixPc, rachats: ici(p, b).rachats?.filter((x) => x !== v) });
  return journaliser(r, 'tresor', `Vente annulée, ${b.nom} : ${v.nom}, ${ecrirePrix(v.prixPc)} rendus`, maintenant);
}
