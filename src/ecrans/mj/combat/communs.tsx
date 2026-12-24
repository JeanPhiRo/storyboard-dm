// Petits éléments partagés par la liste, les fiches et la préparation du combat.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { Fenetre } from '../../../composants/Fenetre';
import { ajouterCreature } from '../../../services/combat';
import type { Combat, Combattant } from '../../../modele/partie';

export const COULEUR = { pj: 'var(--soin)', monstre: 'var(--danger)', pnj: 'var(--alerte)' };

/** Modifie le combat en cours. */
export function majCombat(f: (c: Combat) => Combat) {
  useMagasin.getState().maj((_, p) => (p.combat ? { ...p, combat: f(p.combat) } : p));
}

export const chiffres = (s: string) => s.replace(/\D/g, '').slice(0, 3);

export function couleurPv(c: Combattant): string {
  const r = c.pv / c.pvMax;
  return r > 0.5 ? 'var(--soin)' : r > 0.25 ? 'var(--alerte)' : 'var(--danger)';
}

export function Oeil({ cache }: { cache: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{cache && <path d="M3 3l18 18" />}
    </svg>
  );
}

export function BoutonOeil({ c, texte, basculer }: { c: Combattant; texte: boolean; basculer: () => void }) {
  const etat = c.cache ? 'Caché' : 'Visible';
  return (
    <button type="button" className={`oeil ${c.cache ? 'cache' : ''}`} aria-pressed={c.cache} aria-label={`${c.nom} : ${etat.toLowerCase()}`}
      title={c.cache ? 'Caché : cliquer pour le rendre visible' : 'Visible : cliquer pour le cacher'}
      onClick={(e) => { e.stopPropagation(); basculer(); }}><Oeil cache={c.cache} />{texte && etat}</button>
  );
}

export function FenetreAjout({ fermer }: { fermer: () => void }) {
  const monstres = useMagasin((s) => s.aventure)?.monstres ?? [];
  const [id, setId] = useState(monstres[0]?.id ?? '');
  return (
    <Fenetre titre="Ajouter une créature" action="Ajouter" bloquee={!id} fermer={fermer} valider={() => {
      const m = monstres.find((x) => x.id === id);
      if (m) majCombat((c) => ajouterCreature(c, m, `c-${m.id}-${Date.now()}`));
      fermer();
    }}>
      <label><span className="lab">Créature</span>
        <select className="champ" value={id} onChange={(e) => setId(e.target.value)}>{monstres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>
      <p className="petit doux">Elle prend l’initiative des créatures du même type déjà présentes, sinon l’application la lance.</p>
    </Fenetre>
  );
}
