// D'où viennent les PX : une ligne par événement, par combat (avec ses monstres) ou par attribution du MJ.
import type { Aventure } from '../modele/pack';
import type { Combattant, Gain, MonstreGagne, Partie } from '../modele/partie';
import { profilDe } from './combat';
import { ajouterPx, nouvelId, retirerPx, totalPx } from './partie';

export const noterGain = (p: Partie, g: Omit<Gain, 'id'>): Partie => ({ ...p, gains: [...(p.gains ?? []), { ...g, id: nouvelId('gain') }] });

/** PX donnés par le MJ hors événement et combat. */
export function donnerPx(p: Partie, montant: number, motif = '', maintenant = Date.now()): Partie {
  const m = motif.trim();
  const r = ajouterPx(p, montant, m || 'attribution du MJ', maintenant);
  return noterGain(r, { type: 'mj', montant, groupe: totalPx(r) - totalPx(p), heure: maintenant, ...(m && { motif: m }) });
}

/** Seuls les PX donnés à la main se retirent ici. La ligne « Gains plus anciens », datée du début de la partie, réunit d'autres gains : elle reste. */
export const retirable = (p: Partie, g: Gain): boolean => g.type === 'mj' && g.heure !== p.creeLe;

/** Le MJ s'est trompé : les PX repartent et la ligne disparaît. Le journal garde la correction. */
export function retirerGain(p: Partie, id: string, maintenant = Date.now()): Partie {
  const g = p.gains?.find((x) => x.id === id);
  if (!g || !retirable(p, g)) return p;
  const r = retirerPx(p, g.montant, `correction (${g.motif ?? 'attribution du MJ'})`, maintenant, g.groupe);
  return { ...r, gains: r.gains?.filter((x) => x.id !== id) };
}

/** Monstres réunis par nom : « Gobelin × 4 ». Un PNJ garde le sien. */
export function monstresGagnes(av: Aventure, liste: Combattant[]): MonstreGagne[] {
  const r: MonstreGagne[] = [];
  for (const c of liste) {
    const m = profilDe(av, c);
    const nom = av.pnj.find((x) => x.id === (c.pnj ?? c.ref))?.nom ?? m?.nom ?? c.nom, px = m?.px ?? 0;
    const deja = r.find((x) => x.nom === nom && x.px === px);
    if (deja) deja.nombre += 1; else r.push({ nom, nombre: 1, px });
  }
  return r;
}

/** Partie d'avant cette liste : elle se reconstruit avec les PX retenus par origine, les pions des combats et le journal. */
export function reprendreGains(av: Aventure, p: Partie): Partie {
  if (p.gains) return p;
  const gains: Gain[] = [];
  const ajouter = (g: Omit<Gain, 'id'>) => gains.push({ ...g, id: nouvelId('gain') });
  for (const [cle, montant] of Object.entries(p.pxDonnes ?? {})) {
    const i = cle.indexOf(':'), type = cle.slice(0, i), ref = cle.slice(i + 1);
    if (type === 'evt') ajouter({ type: 'evenement', ref, montant, heure: p.evenements[ref] ?? p.creeLe });
    else if (type === 'combat') {
      const titre = av.scenes.find((s) => s.id === ref)?.titre ?? ref;
      const c = p.combat?.scene === ref ? p.combat : p.bilans?.[ref]?.plateau;
      const monstres = monstresGagnes(av, c?.combattants.filter((x) => x.camp === 'monstre' && x.compte) ?? []);
      ajouter({ type: 'combat', ref, montant, heure: p.journal.filter((j) => j.type === 'combat' && j.texte.includes(`(${titre})`)).at(-1)?.heure ?? p.creeLe, ...(monstres.length ? { monstres } : {}) });
    }
  }
  for (const j of p.journal) {
    const m = j.type === 'px' ? /^\+(\d+) PX par personnage : attribution du MJ$/.exec(j.texte) : null;
    if (m) ajouter({ type: 'mj', montant: Number(m[1]), heure: j.heure });
  }
  // Tout au début, l'origine des PX n'était pas retenue : le reste tient sur une ligne, pour que le total soit juste.
  const reste = p.px - gains.reduce((t, g) => t + g.montant, 0);
  if (reste > 0) ajouter({ type: 'mj', montant: reste, heure: p.creeLe, motif: 'Gains plus anciens' });
  return { ...p, gains };
}
