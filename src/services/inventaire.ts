// Inventaire du groupe : quatre catégories, potions réparties entre les personnages, un porteur pour les autres objets.
// Un objet du pack n'est pas recopié dans la partie : sa fiche est relue dans le pack, sauf ce que le MJ a changé.
import type { Aventure, CategorieObjet, Evenement, Objet } from '../modele/pack';
import type { ElementInventaire, Partie, Personnage } from '../modele/partie';
import { journaliser, nouvelId } from './partie';
import { identite } from './personnages';

export const CATEGORIES: [CategorieObjet, string, string][] = [
  ['potion', 'Potions', 'Potion'], ['parchemin', 'Parchemins magiques', 'Parchemin'], ['important', 'Objets importants', 'Important'], ['ordinaire', 'Objets ordinaires', 'Ordinaire'],
];
export const COULEURS: Record<string, string> = { Rouge: '#c93a3a', Bleu: '#4a7fd0', Vert: '#4fa564', Jaune: '#d9a93b', Violet: '#8a5fc0', Incolore: '#dbe6f2' };

export interface Fiche { categorie: CategorieObjet; description: string; effet: string; couleur?: string; classes: string[]; image?: string; dessin?: string; valeurPo?: number; /** Trousse : utilisations de chacune. */ utilisations?: number; pieces: boolean }

const duPack = (av: Aventure, o: ElementInventaire) => av.objets.find((x) => x.id === (o.objet ?? o.id));

/** Tout ce que l'écran montre d'un objet : ce que le MJ a écrit, sinon le pack. */
export function ficheDe(av: Aventure, o: ElementInventaire): Fiche {
  const x = duPack(av, o);
  const boutique = o.achat && av.boutiques?.find((b) => b.id === o.achat?.boutique);
  // Une trousse notée à la main, ou revenue d'un marchand, se compte comme une trousse achetée.
  const article = boutique?.articles.find((a) => a.id === o.achat?.article) ?? av.boutiques?.flatMap((b) => b.articles).find((a) => a.utilisations && memeNom(a.nom, o.nom));
  return {
    categorie: o.categorie ?? x?.categorie ?? article?.categorie ?? 'ordinaire',
    description: o.description || x?.description || (boutique ? `Acheté : ${boutique.nom}.` : ''),
    effet: o.effet || x?.effet || article?.regle || '', couleur: o.couleur ?? x?.couleur, classes: o.classes ?? x?.classes ?? [],
    image: o.image ?? x?.image, dessin: x?.dessin ?? article?.dessin, utilisations: article?.utilisations,
    // Valeur d'un exemplaire. Un achat vaut ce qu'il a coûté.
    valeurPo: o.valeurPo ?? x?.valeurPo ?? (o.achat && o.achat.prixPc / 100 / (o.quantite === undefined ? 1 : o.achat.quantite)), pieces: !!x?.monnaie,
  };
}

const memeNom = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const modifier = (p: Partie, id: string, f: (o: ElementInventaire) => ElementInventaire): Partie => ({ ...p, inventaire: p.inventaire.map((o) => (o.id === id ? f(o) : o)) });
const sans = (p: Partie, id: string): Partie => ({ ...p, inventaire: p.inventaire.filter((o) => o.id !== id) });

/** Part d'un achat encore là : ce qui est utilisé, bu ou vendu ne se fait plus rembourser. */
const acheteEncore = (o: ElementInventaire, quantite: number) => (o.achat && o.achat.quantite > quantite ? { ...o.achat, quantite, prixPc: Math.round(o.achat.prixPc * quantite / o.achat.quantite) } : o.achat);

/** Réunit deux piles du même objet : nombre, utilisations déjà prises et achat. */
export function empiler(o: ElementInventaire, neuf: ElementInventaire): ElementInventaire {
  const pris = neuf.utilisees?.[''] ?? 0;
  const achat = o.achat && neuf.achat ? { ...o.achat, quantite: o.achat.quantite + neuf.achat.quantite, prixPc: o.achat.prixPc + neuf.achat.prixPc } : o.achat ?? neuf.achat;
  return { ...o, quantite: (o.quantite ?? 1) + (neuf.quantite ?? 1), ...(pris && { utilisees: { ...o.utilisees, '': (o.utilisees?.[''] ?? 0) + pris } }), ...(achat && { achat }) };
}

/** Range un objet. Les potions de même nom s'empilent sur une seule fiche. */
export function rangerObjet(av: Aventure, p: Partie, neuf: ElementInventaire): Partie {
  const pile = ficheDe(av, neuf).categorie === 'potion' ? p.inventaire.find((o) => ficheDe(av, o).categorie === 'potion' && memeNom(o.nom, neuf.nom)) : undefined;
  if (!pile) return { ...p, inventaire: [...p.inventaire, neuf] };
  return modifier(p, pile.id, (o) => ({
    ...empiler(o, neuf), note: [o.note, neuf.note].filter(Boolean).join(' · '),
    // Notée à la main avant d'être trouvée dans le pack : la fiche du pack complète ce qui manque.
    ...(!duPack(av, o) && duPack(av, neuf) ? { objet: neuf.objet ?? neuf.id } : {}),
  }));
}

const element = (x: Objet): ElementInventaire => ({ id: x.id, nom: x.nom, valeurPo: x.valeurPo, note: '', ...(x.categorie === 'potion' ? { quantite: x.quantite ?? 1 } : {}) });
const contenu = (av: Aventure, x: Objet) => (x.contient ?? []).flatMap((id) => av.objets.find((o) => o.id === id) ?? []);

/** Trésor du pack déjà récupéré, même s'il a été vendu ou bu depuis. */
export const dejaPris = (p: Partie, id: string) => !!p.recuperes?.includes(id) || p.inventaire.some((o) => o.id === id);

/** Le groupe récupère un trésor du pack : les pièces vont dans la bourse, un coffre se vide dans l'inventaire. */
export function prendreObjet(av: Aventure, p: Partie, id: string, maintenant = Date.now()): Partie {
  const x = av.objets.find((o) => o.id === id);
  if (!x || dejaPris(p, id)) return p;
  let r: Partie = { ...p, recuperes: [...(p.recuperes ?? []), id] };
  // Sans `contient` (packs d'avant ce champ), le trésor reste une ligne de l'inventaire, avec tout ce que dit son nom.
  for (const o of x.contient ? contenu(av, x) : [x]) r = rangerObjet(av, r, element(o));
  if (x.monnaie) r = { ...r, bourse: { po: r.bourse.po + x.monnaie.po, pa: r.bourse.pa + x.monnaie.pa, pc: r.bourse.pc + x.monnaie.pc } };
  return journaliser(r, 'tresor', x.quantite && x.quantite > 1 ? `${x.nom} × ${x.quantite}` : x.nom, maintenant);
}

/** Récupéré par erreur : le trésor retourne à sa place, pièces et contenu compris. */
export function annulerPrise(av: Aventure, p: Partie, id: string, maintenant = Date.now()): Partie {
  const x = av.objets.find((o) => o.id === id);
  if (!x || !dejaPris(p, id)) return p;
  let r: Partie = { ...p, recuperes: p.recuperes?.filter((y) => y !== id) };
  for (const o of x.contient ? contenu(av, x) : [x]) {
    if (o.categorie !== 'potion') { r = sans(r, o.id); continue; }
    const pile = r.inventaire.find((y) => ficheDe(av, y).categorie === 'potion' && memeNom(y.nom, o.nom));
    if (pile) r = enlever(r, pile, o.quantite ?? 1);
  }
  const rendre = (k: 'po' | 'pa' | 'pc') => Math.max(0, r.bourse[k] - (x.monnaie?.[k] ?? 0));
  r = { ...r, bourse: { po: rendre('po'), pa: rendre('pa'), pc: rendre('pc') } };
  return journaliser(r, 'tresor', `Remis à sa place : ${x.nom}`, maintenant);
}

/** Livré à son destinataire : sa livraison est cochée et il n'est plus dans l'inventaire. Seul l'événement décoché le rend. */
export const dejaLivre = (av: Aventure, p: Partie, id: string) => !p.inventaire.some((o) => duPack(av, o)?.id === id) && av.evenements.some((e) => e.paiement?.objet === id && p.evenements[e.id]);

/** Objets que le groupe possède dès le début : ceux de l'introduction. */
const objetsDeDepart = (av: Aventure) => [...new Set(av.introduction.flatMap((s) => s.objets))].flatMap((id) => av.objets.find((o) => o.id === id) ?? []);

/** Nouvelle partie : les objets de départ sont déjà là, sans rien au journal. */
export const equiperDepart = (av: Aventure, p: Partie): Partie => ({ ...objetsDeDepart(av).reduce((r, o) => prendreObjet(av, r, o.id), p), journal: p.journal });

/** Objets de départ retirés de l'inventaire, que le MJ peut remettre. Ni livrés, ni vendus. */
export const aRemettre = (av: Aventure, p: Partie): Objet[] => objetsDeDepart(av).filter((o) => !dejaPris(p, o.id) && !dejaLivre(av, p, o.id));

/** Un événement paie le groupe. Une livraison ne paie que si l'objet est dans l'inventaire, et l'en retire. */
export function recevoirPaiement(av: Aventure, p: Partie, e: Evenement, maintenant = Date.now()): Partie {
  const x = e.paiement;
  if (!x) return p;
  const objet = x.objet ? p.inventaire.find((o) => duPack(av, o)?.id === x.objet) : undefined;
  if (x.objet && !objet) return p;
  const po = x.po * (x.parPersonnage ? p.personnages.length : 1);
  let r: Partie = { ...p, bourse: { ...p.bourse, po: p.bourse.po + po }, paiements: { ...p.paiements, [e.id]: { po, ...(objet && { objet }) } } };
  // Livré, pas rendu : l'étape où il a été trouvé ne le propose plus.
  if (objet) r = journaliser({ ...sans(r, objet.id), recuperes: [...new Set([...(r.recuperes ?? []), objet.objet ?? objet.id])] }, 'tresor', `Livré : ${objet.nom}`, maintenant);
  return journaliser(r, 'tresor', `Bourse : +${po} po`, maintenant);
}

/** Événement décoché : l'or repart, l'objet livré revient tel qu'il était. */
export function annulerPaiement(p: Partie, evtId: string, maintenant = Date.now()): Partie {
  const x = p.paiements?.[evtId];
  if (!x) return p;
  const { [evtId]: _x, ...paiements } = p.paiements ?? {};
  const po = Math.min(x.po, p.bourse.po);
  let r: Partie = { ...p, paiements, bourse: { ...p.bourse, po: p.bourse.po - po } };
  if (x.objet && !r.inventaire.some((o) => o.id === x.objet?.id)) r = journaliser({ ...r, inventaire: [...r.inventaire, x.objet] }, 'tresor', `De retour dans l’inventaire : ${x.objet.nom}`, maintenant);
  return journaliser(r, 'tresor', `Bourse : −${po} po`, maintenant);
}

/** Objet noté à la main par le MJ. */
export function noterTrouvaille(av: Aventure, p: Partie, o: Omit<ElementInventaire, 'id' | 'note'>, maintenant = Date.now()): Partie {
  const nom = o.nom.trim();
  if (!nom) return p;
  return journaliser(rangerObjet(av, p, { ...o, id: nouvelId('obj'), nom, note: '' }), 'tresor', o.quantite && o.quantite > 1 ? `${nom} × ${o.quantite}` : nom, maintenant);
}

/** Combien chaque personnage en porte, et ce qui reste à répartir. Un personnage retiré du groupe rend les siennes. */
export function repartition(p: Partie, o: ElementInventaire): { parts: { perso: Personnage; n: number }[]; reste: number } {
  const parts = p.personnages.map((perso) => ({ perso, n: o.repartition?.[perso.id] ?? 0 }));
  return { parts, reste: (o.quantite ?? 1) - parts.reduce((t, x) => t + x.n, 0) };
}

/** Utilisations déjà prises sur les trousses d'un personnage ou, sans lui, sur celles que personne ne porte. */
export const utilisees = (p: Partie, o: ElementInventaire, persoId?: string): number => (persoId ? o.utilisees?.[persoId] ?? 0
  : Object.entries(o.utilisees ?? {}).reduce((t, [id, n]) => (p.personnages.some((x) => x.id === id) ? t : t + n), 0));

/** Une trousse passe d'une main à l'autre : une pleine d'abord, l'entamée avec la dernière. Aucune utilisation ne se perd ni ne se gagne. */
export function donnerTrousse(p: Partie, id: string, persoId: string, delta: 1 | -1, parTrousse: number): Partie {
  const o = p.inventaire.find((x) => x.id === id), r = donnerPotion(p, id, persoId, delta);
  if (!o || r === p) return p;
  const chez = o.repartition?.[persoId] ?? 0, { reste } = repartition(p, o);
  let lui = utilisees(p, o, persoId), sac = utilisees(p, o);
  const passe = delta > 0 ? (reste === 1 ? sac : 0) : chez === 1 ? lui : 0;
  lui += delta * passe; sac -= delta * passe;
  // Deux entamées réunies peuvent en vider une entière.
  const vide = (delta > 0 ? lui : sac) >= parTrousse;
  if (vide) { if (delta > 0) lui -= parTrousse; else sac -= parTrousse; }
  return modifier(r, id, (x) => ({ ...x, utilisees: { ...Object.fromEntries(Object.entries(x.utilisees ?? {}).filter(([k]) => p.personnages.some((y) => y.id === k))), [persoId]: lui, '': sac },
    ...(vide && { quantite: (x.quantite ?? 1) - 1, achat: acheteEncore(x, (x.quantite ?? 1) - 1), repartition: { ...x.repartition, ...(delta > 0 && { [persoId]: chez }) } }) }));
}

/** Une utilisation de moins (ou rendue, après une erreur). La dernière fait disparaître la trousse. */
export function utiliserTrousse(p: Partie, id: string, persoId: string, parTrousse: number, sens: 1 | -1 = 1, maintenant = Date.now()): Partie {
  const o = p.inventaire.find((x) => x.id === id), qui = p.personnages.find((x) => x.id === persoId);
  const n = o?.repartition?.[persoId] ?? 0;
  if (!o || !qui || !n) return p;
  const pris = utilisees(p, o, persoId) + sens;
  if (pris < 0) return p;
  const noter = (r: Partie) => journaliser(r, 'tresor', sens > 0 ? `${qui.nom} utilise : ${o.nom} (reste ${n * parTrousse - pris})` : `Utilisation rendue à ${qui.nom} : ${o.nom}`, maintenant);
  if (pris < parTrousse) return noter(modifier(p, id, (x) => ({ ...x, utilisees: { ...x.utilisees, [persoId]: pris } })));
  const sansElle = { ...o, repartition: { ...o.repartition, [persoId]: n - 1 }, utilisees: { ...o.utilisees, [persoId]: 0 } };
  return noter(enlever(modifier(p, id, () => sansElle), sansElle, 1));
}

export function donnerPotion(p: Partie, id: string, persoId: string, delta: 1 | -1): Partie {
  const o = p.inventaire.find((x) => x.id === id);
  if (!o) return p;
  const n = (o.repartition?.[persoId] ?? 0) + delta;
  if (n < 0 || (delta > 0 && repartition(p, o).reste < 1)) return p;
  return modifier(p, id, (x) => ({ ...x, repartition: { ...x.repartition, [persoId]: n } }));
}

/** Retire des potions, d'abord parmi celles que personne ne porte. À zéro, la fiche disparaît. */
function enlever(p: Partie, o: ElementInventaire, n: number): Partie {
  const quantite = (o.quantite ?? 1) - n;
  if (quantite <= 0) return sans(p, o.id);
  let trop = n - repartition(p, o).reste;
  const parts = { ...o.repartition };
  for (const x of [...p.personnages].reverse()) {
    const pris = Math.min(parts[x.id] ?? 0, Math.max(0, trop));
    if (pris) { parts[x.id] -= pris; trop -= pris; }
  }
  const achat = acheteEncore(o, quantite);
  // L'entamée part avec la dernière de son porteur.
  const porte = (id: string) => (id ? (parts[id] ?? 0) > 0 : repartition(p, { ...o, quantite, repartition: parts }).reste > 0);
  const entamees = o.utilisees && Object.fromEntries(Object.entries(o.utilisees).filter(([id]) => porte(id)));
  return modifier(p, o.id, (x) => ({ ...x, quantite, repartition: parts, ...(achat && { achat }), ...(entamees && { utilisees: entamees }) }));
}

/** Achat annulé : le marchand reprend ce qu'il en reste, et le groupe garde les autres de la pile. */
export function rendreAchat(p: Partie, o: ElementInventaire): Partie {
  if (o.quantite === undefined || !o.achat) return sans(p, o.id);
  const { achat, ...reste } = o;
  return enlever(modifier(p, o.id, () => reste), reste, achat.quantite);
}

export function boirePotion(p: Partie, id: string, persoId: string, maintenant = Date.now()): Partie {
  const o = p.inventaire.find((x) => x.id === id), qui = p.personnages.find((x) => x.id === persoId);
  if (!o || !qui || !o.repartition?.[persoId]) return p;
  return journaliser(enlever(donnerPotion(p, id, persoId, -1), { ...o, repartition: { ...o.repartition, [persoId]: o.repartition[persoId] - 1 } }, 1), 'tresor', `${qui.nom} boit : ${o.nom}`, maintenant);
}

/** Correction du nombre par le MJ. On ne retire que ce qui n'est à personne. */
export function changerStock(p: Partie, id: string, delta: 1 | -1, maintenant = Date.now()): Partie {
  const o = p.inventaire.find((x) => x.id === id);
  if (!o || (delta < 0 && repartition(p, o).reste < 1)) return p;
  if (delta < 0) return journaliser(enlever(p, o, 1), 'tresor', `Sorti de l’inventaire : ${o.nom}`, maintenant);
  return modifier(p, id, (x) => ({ ...x, quantite: (x.quantite ?? 1) + 1 }));
}

/** Un exemplaire quitte l'inventaire (vente à un marchand) : la partie qui reste, et ce qui est parti. */
export function sortirUn(p: Partie, o: ElementInventaire): { partie: Partie; objet: ElementInventaire } {
  if (o.quantite === undefined) return { partie: sans(p, o.id), objet: o };
  const { repartition: _r, note: _n, utilisees: avant, achat, ...reste } = o;
  const partie = enlever(p, o, 1), apres = partie.inventaire.find((x) => x.id === o.id);
  const total = (u: Record<string, number> | undefined) => Object.values(u ?? {}).reduce((t, n) => t + n, 0);
  const pris = total(avant) - total(apres?.utilisees);
  // L'achat suit l'exemplaire vendu, s'il ne reste pas assez des autres pour le porter.
  const suit = achat && achat.quantite > (apres?.achat?.quantite ?? 0) ? { ...achat, quantite: 1, prixPc: achat.prixPc - (apres?.achat?.prixPc ?? 0) } : undefined;
  return { partie, objet: { ...reste, note: '', quantite: 1, ...(pris && { utilisees: { '': pris } }), ...(suit && { achat: suit }) } };
}

export const confierObjet = (p: Partie, id: string, porteur: string | undefined): Partie => modifier(p, id, (o) => ({ ...o, porteur }));
export const illustrerObjet = (p: Partie, id: string, image: string): Partie => modifier(p, id, (o) => ({ ...o, image }));
/** Montant en pièces d'or saisi par le MJ : « 50 », « 2,5 ». Vide ou illisible : pas de valeur. */
export function lireValeur(t: string): number | undefined {
  const s = t.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Math.round(Number(s) * 100) / 100 : undefined;
}
export const ecrireValeur = (po: number) => po.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
/** Sans valeur, l'objet reprend celle du pack. */
export const estimerObjet = (p: Partie, id: string, valeurPo: number | undefined): Partie => modifier(p, id, (o) => ({ ...o, valeurPo }));
export const noterObjet = (p: Partie, id: string, note: string): Partie => modifier(p, id, (o) => ({ ...o, note }));

export function retirerObjet(p: Partie, id: string, maintenant = Date.now()): Partie {
  const o = p.inventaire.find((x) => x.id === id);
  if (!o) return p;
  // Retiré par erreur : son trésor se récupère à nouveau depuis l'étape.
  return journaliser({ ...sans(p, id), recuperes: p.recuperes?.filter((x) => x !== id) }, 'tresor', `Sorti de l’inventaire : ${o.nom}`, maintenant);
}

/** Classes qui peuvent lire un parchemin, avec les personnages du groupe qui en font partie. */
export function lecteurs(p: Partie, classes: string[]): { classe: string; persos: string[] }[] {
  return classes.map((classe) => ({ classe, persos: p.personnages.filter((x) => identite(x).classe === classe).map((x) => x.nom) }));
}

/** Partie d'avant les catégories, ou pack mis à jour : un coffre devient son contenu, des potions deviennent une pile. Les pièces sont déjà dans la bourse. */
export function reprendreInventaire(av: Aventure, p: Partie): Partie {
  let r = p;
  for (const o of p.inventaire) {
    // Acheté avant que l'article ne se range en pile : « Trousse de soins × 2 » devient deux trousses à répartir.
    const a = o.achat && o.quantite === undefined ? av.boutiques?.find((b) => b.id === o.achat?.boutique)?.articles.find((y) => y.id === o.achat?.article) : undefined;
    if (o.achat && a?.categorie === 'potion' && !o.categorie) { r = rangerObjet(av, sans(r, o.id), { ...o, nom: a.nom, quantite: o.achat.quantite }); continue; }
    const x = av.objets.find((y) => y.id === o.id);
    if (!x) continue;
    const coffre = x.contient && !(x.contient.length === 0 && o.note);
    if (!coffre && !(x.categorie === 'potion' && o.quantite === undefined)) continue;
    r = { ...sans(r, o.id), recuperes: [...new Set([...(r.recuperes ?? []), o.id])] };
    for (const c of coffre ? contenu(av, x) : [x]) r = rangerObjet(av, r, { ...element(c), note: o.note });
  }
  return r;
}
