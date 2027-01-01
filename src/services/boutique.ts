// Boutiques : prix en pièces de cuivre (entiers), bourse du marchand et stock tenus dans la partie.
// L'argent des joueurs n'est pas suivi ici : chacun paie sur sa feuille.
import type { Article, Aventure, Boutique } from '../modele/pack';
import type { ElementInventaire, EtatBoutique, Partie } from '../modele/partie';
import { journaliser, nouvelId } from './partie';
import { empiler, rangerObjet, rendreAchat, sortirUn, type Fiche } from './inventaire';

/** 125 → « 1 po 2 pa 5 pc ». */
export function ecrirePrix(pc: number): string {
  const morceaux = [[Math.floor(pc / 100), 'po'], [Math.floor(pc / 10) % 10, 'pa'], [pc % 10, 'pc']] as const;
  return morceaux.filter(([n]) => n > 0).map(([n, u]) => `${n} ${u}`).join(' ') || 'Gratuit';
}

/** 2.5 → « 2,5 kg », 0.125 → « 125 g ». Rien si le pack ne donne pas de poids. */
export function ecrirePoids(kg: number | undefined): string {
  if (kg === undefined) return '';
  return kg > 0 && kg < 1 ? `${Math.round(kg * 1000)} g` : `${String(Math.round(kg * 100) / 100).replace('.', ',')} kg`;
}

/** « 12,5 », « 5 pa », « 1 po 2 pa » : sans unité, ce sont des pièces d'or. */
export function lirePrix(texte: string): number | undefined {
  const t = texte.trim().toLowerCase().replace(/,/g, '.');
  if (!/^(\d+(\.\d+)?\s*(po|pa|pc)?\s*)+$/.test(t)) return undefined;
  return Math.round([...t.matchAll(/(\d+(?:\.\d+)?)\s*(po|pa|pc)?/g)].reduce((s, [, n, u]) => s + Number(n) * (u === 'pc' ? 1 : u === 'pa' ? 10 : 100), 0));
}

const ici = (p: Partie, b: Boutique): EtatBoutique => p.boutiques?.[b.id] ?? {};
const changer = (p: Partie, b: Boutique, change: EtatBoutique): Partie => ({ ...p, boutiques: { ...p.boutiques, [b.id]: { ...ici(p, b), ...change } } });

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
  if (quantite < 1 || quantite > stock) return p;
  const nom = quantite > 1 ? `${a.nom} × ${quantite}` : a.nom;
  const enPile = a.categorie === 'potion';
  const neuf: ElementInventaire = { id: nouvelId('achat'), nom: enPile ? a.nom : nom, note: '', ...(enPile && { quantite }), achat: { boutique: b.id, article: a.id, quantite, prixPc: total } };
  const pile = enPile && p.inventaire.find((o) => o.quantite !== undefined && o.nom.trim().toLowerCase() === a.nom.toLowerCase() && (!o.achat || o.achat.article === a.id));
  let r: Partie = { ...p, inventaire: pile ? p.inventaire.map((o) => (o === pile ? empiler(o, neuf) : o)) : [...p.inventaire, neuf] };
  r = corrigerBourse(corrigerArticle(r, b, a, { stock: stock - quantite }), b, bourseMarchand(p, b) + total);
  return journaliser(r, 'tresor', `Acheté, ${b.nom} : ${nom}, ${ecrirePrix(total)}`, maintenant);
}

/** Le marchand rend l'argent et reprend l'article. */
export function annulerAchat(p: Partie, b: Boutique, id: string, maintenant = Date.now()): Partie {
  const o = p.inventaire.find((x) => x.id === id);
  if (!o?.achat) return p;
  const { prixPc, quantite } = o.achat;
  const a = b.articles.find((x) => x.id === o.achat?.article);
  let r = rendreAchat(p, o);
  r = corrigerBourse(r, b, Math.max(0, bourseMarchand(p, b) - prixPc));
  if (a) r = corrigerArticle(r, b, a, { stock: etatArticle(p, b, a).stock + quantite });
  return journaliser(r, 'tresor', `Achat annulé, ${b.nom} : ${o.nom}, ${ecrirePrix(prixPc)} rendus`, maintenant);
}

/** Prix de rachat proposé : le plein prix pour un trésor, la moitié pour le matériel et les objets magiques (ceux qui ont un effet). Rien pour un objet inconnu. */
export function prixDeRachat(boutiques: Boutique[], nom: string, objet?: ElementInventaire, fiche: Pick<Fiche, 'categorie' | 'effet' | 'valeurPo'> | undefined = objet && { categorie: objet.categorie ?? 'ordinaire', effet: objet.effet ?? '', valeurPo: objet.valeurPo }): number | undefined {
  if (objet?.achat && objet.valeurPo === undefined) return Math.floor(objet.achat.prixPc / (objet.quantite === undefined ? 1 : objet.achat.quantite) / 2);
  if (fiche?.valeurPo !== undefined) {
    const { categorie: c } = fiche;
    const moitie = !!objet?.achat || c === 'potion' || c === 'parchemin' || (c === 'important' && !!fiche.effet);
    return Math.floor(Math.round(fiche.valeurPo * 100) / (moitie ? 2 : 1));
  }
  const a = boutiques.flatMap((b) => b.articles).find((x) => x.nom.toLowerCase() === nom.trim().toLowerCase());
  return a && Math.floor(a.prixPc / 2);
}

/** Le marchand paie avec ce qu'il a : au-delà, le rachat est refusé. */
export function racheter(p: Partie, b: Boutique, nom: string, prixPc: number, objet?: ElementInventaire, maintenant = Date.now()): Partie {
  const reste = bourseMarchand(p, b) - prixPc;
  if (reste < 0 || prixPc < 0 || !nom.trim()) return p;
  // D'une pile de potions, le marchand n'en achète qu'une.
  const sorti = objet && sortirUn(p, objet);
  const r = changer(sorti?.partie ?? p, b,
    { boursePc: reste, rachats: [...(ici(p, b).rachats ?? []), { id: nouvelId('rachat'), nom: nom.trim(), prixPc, objet: sorti?.objet }] });
  return journaliser(r, 'tresor', `Vendu, ${b.nom} : ${nom.trim()}, ${ecrirePrix(prixPc)}`, maintenant);
}

/** L'objet revient au groupe et l'argent au marchand. */
export function annulerRachat(av: Aventure, p: Partie, b: Boutique, id: string, maintenant = Date.now()): Partie {
  const v = ici(p, b).rachats?.find((x) => x.id === id);
  if (!v) return p;
  const r = changer(v.objet ? rangerObjet(av, p, v.objet) : p, b,
    { boursePc: bourseMarchand(p, b) + v.prixPc, rachats: ici(p, b).rachats?.filter((x) => x !== v) });
  return journaliser(r, 'tresor', `Vente annulée, ${b.nom} : ${v.nom}, ${ecrirePrix(v.prixPc)} rendus`, maintenant);
}
