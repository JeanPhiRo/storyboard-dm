// Boutiques : prix en pièces de cuivre (entiers), achat payé par la bourse commune, monnaie rendue, stock tenu dans la partie.
import type { Article, Boutique } from '../modele/pack';
import type { Partie } from '../modele/partie';
import { journaliser, nouvelId } from './partie';

type Bourse = Partie['bourse'];

export const enCuivre = (b: Bourse) => b.po * 100 + b.pa * 10 + b.pc;

/** 125 → « 1 po 2 pa 5 pc ». */
export function ecrirePrix(pc: number): string {
  const morceaux = [[Math.floor(pc / 100), 'po'], [Math.floor(pc / 10) % 10, 'pa'], [pc % 10, 'pc']] as const;
  return morceaux.filter(([n]) => n > 0).map(([n, u]) => `${n} ${u}`).join(' ') || 'Gratuit';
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

/** Prix et quantité du moment : ceux du pack, sauf ce que la partie a changé. */
export function etatArticle(p: Partie, boutique: Boutique, a: Article) {
  const e = p.boutiques?.[boutique.id]?.[a.id];
  return { prixPc: e?.prixPc ?? a.prixPc, stock: e?.stock ?? a.stock };
}

export function corrigerArticle(p: Partie, boutique: Boutique, a: Article, change: { prixPc?: number; stock?: number }): Partie {
  const ici = p.boutiques?.[boutique.id] ?? {};
  return { ...p, boutiques: { ...p.boutiques, [boutique.id]: { ...ici, [a.id]: { ...ici[a.id], ...change } } } };
}

export function acheter(p: Partie, boutique: Boutique, a: Article, quantite: number, maintenant = Date.now()): Partie {
  const { prixPc, stock } = etatArticle(p, boutique, a);
  const bourse = payer(p.bourse, prixPc * quantite);
  if (!bourse || quantite < 1 || quantite > stock) return p;
  const nom = quantite > 1 ? `${a.nom} × ${quantite}` : a.nom;
  const r = corrigerArticle({ ...p, bourse, inventaire: [...p.inventaire, { id: nouvelId('achat'), nom, note: '', achat: { boutique: boutique.id, article: a.id, quantite, prixPc: prixPc * quantite } }] }, boutique, a, { stock: stock - quantite });
  return journaliser(r, 'tresor', `Acheté, ${boutique.nom} : ${nom}, ${ecrirePrix(prixPc * quantite)}`, maintenant);
}

/** L'argent revient dans la bourse et l'article dans la boutique. */
export function annulerAchat(p: Partie, boutique: Boutique, id: string, maintenant = Date.now()): Partie {
  const o = p.inventaire.find((x) => x.id === id);
  const a = boutique.articles.find((x) => x.id === o?.achat?.article);
  if (!o?.achat) return p;
  const { prixPc, quantite } = o.achat;
  let r: Partie = { ...p, inventaire: p.inventaire.filter((x) => x !== o), bourse: { po: p.bourse.po + Math.floor(prixPc / 100), pa: p.bourse.pa + (Math.floor(prixPc / 10) % 10), pc: p.bourse.pc + (prixPc % 10) } };
  if (a) r = corrigerArticle(r, boutique, a, { stock: etatArticle(p, boutique, a).stock + quantite });
  return journaliser(r, 'tresor', `Achat annulé, ${boutique.nom} : ${o.nom}, ${ecrirePrix(prixPc)} rendus`, maintenant);
}
