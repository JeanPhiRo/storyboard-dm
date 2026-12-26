// Panneau de saisie d'un personnage : identité, valeurs utiles en combat, notes du MJ.
import { useState } from 'react';
import type { Joueur, Personnage } from '../../../modele/partie';
import { CLASSES, RACES, identite } from '../../../services/personnages';

export type Saisie = Personnage & { nomJoueur: string };
type Nombres = 'pvMax' | 'ca' | 'perception' | 'niveau' | 'porteeTir';

/** Liste des choix du livre, avec « Autre… » pour saisir librement. */
function Choix({ libelle, liste, valeur, changer }: { libelle: string; liste: string[]; valeur: string; changer: (v: string) => void }) {
  const [libre, setLibre] = useState(valeur !== '' && !liste.includes(valeur));
  return (
    <label className="c6">{libelle}
      <select className="champ" value={libre ? 'autre' : valeur} onChange={(e) => { const a = e.target.value === 'autre'; setLibre(a); changer(a ? '' : e.target.value); }}>
        <option value="">À choisir</option>
        {liste.map((x) => <option key={x}>{x}</option>)}
        <option value="autre">Autre…</option>
      </select>
      {libre && <input className="champ" autoFocus={valeur === ''} aria-label={`${libelle} (autre)`} value={valeur} onChange={(e) => changer(e.target.value)} />}
    </label>
  );
}

export function FichePersonnage({ depart, nouveau, joueurs, enregistrer, modifiee, fermer, retirer }: {
  depart: Saisie; nouveau: boolean; joueurs: Joueur[]; enregistrer: (s: Saisie) => void; modifiee: () => void; fermer: () => void; retirer: () => void;
}) {
  const [s, setS] = useState<Saisie>(() => ({ ...depart, ...identite(depart) }));
  const [n, setN] = useState<Record<Nombres, string>>(() => {
    const t = (v?: number) => (v ? String(v).replace('.', ',') : '');
    return { pvMax: t(depart.pvMax), ca: t(depart.ca), perception: t(depart.perception), niveau: t(depart.niveau), porteeTir: t(depart.porteeTir) };
  });
  const nombre = (k: Nombres) => Number(n[k].replace(',', '.')) || 0;
  const pret = s.nom.trim() !== '' && nombre('pvMax') > 0 && nombre('ca') > 0;
  const champNombre = (k: Nombres, libelle: string, classe: string, requis = false, indice = '') => (
    <label className={classe}><span>{libelle}{requis && <span className="requis"> *</span>}</span>
      <input className="champ chiffre" inputMode="decimal" placeholder={indice} value={n[k]} onChange={(e) => setN({ ...n, [k]: e.target.value.replace(k === 'porteeTir' ? /[^\d,.]/g : /\D/g, '') })} /></label>
  );
  return (
    <form className="panneau-fiche" aria-label={nouveau ? 'Nouveau personnage' : `Fiche de ${depart.nom}`} onChange={modifiee} onSubmit={(e) => {
      e.preventDefault();
      if (pret) enregistrer({ ...s, pvMax: nombre('pvMax'), ca: nombre('ca'), perception: nombre('perception') || 10, niveau: nombre('niveau') || 1, porteeTir: nombre('porteeTir') || undefined });
    }}>
      <div className="panneau-tete">
        <span className="groupe-avatar">{s.nom.trim().slice(0, 2) || '?'}</span>
        <h2 className="t" style={{ flex: 1 }}>{nouveau ? 'Nouveau personnage' : depart.nom}</h2>
        <button type="button" className="btn petit" onClick={fermer}>Fermer</button>
      </div>
      <div className="panneau-corps">
        <fieldset>
          <legend>Identité</legend>
          <label className="c6"><span>Personnage<span className="requis"> *</span></span><input className="champ" autoFocus={nouveau} value={s.nom} onChange={(e) => setS({ ...s, nom: e.target.value })} /></label>
          <label className="c6">Joué par<input className="champ" list="liste-joueurs" placeholder="Prénom du joueur" value={s.nomJoueur} onChange={(e) => setS({ ...s, nomJoueur: e.target.value })} /></label>
          <Choix libelle="Race" liste={RACES} valeur={s.race ?? ''} changer={(race) => setS((x) => ({ ...x, race }))} />
          <Choix libelle="Classe" liste={CLASSES} valeur={s.classe} changer={(classe) => setS((x) => ({ ...x, classe }))} />
          <datalist id="liste-joueurs">{joueurs.map((j) => <option key={j.id} value={j.nom} />)}</datalist>
        </fieldset>
        <fieldset>
          <legend>En jeu</legend>
          {champNombre('niveau', 'Niveau', 'c4')}
          {champNombre('pvMax', 'PV max', 'c4', true)}
          {champNombre('ca', 'CA', 'c4', true)}
          {champNombre('perception', 'Perception passive', 'c6', false, '10')}
          {champNombre('porteeTir', 'Portée de tir (m)', 'c6', false, 'Ne tire pas')}
        </fieldset>
        <fieldset>
          <legend>Réservé au MJ</legend>
          <label className="c12">Objectifs secondaires<textarea className="champ objectifs" value={s.objectif} onChange={(e) => setS({ ...s, objectif: e.target.value })} /></label>
          <label className="c12">Notes<textarea className="champ" value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} /></label>
        </fieldset>
      </div>
      <div className="panneau-pied">
        {nouveau ? <span className="petit doux"><span className="requis">*</span> obligatoire</span> : <button type="button" className="btn danger" onClick={retirer}>Retirer</button>}
        <span className="espace" />
        <button type="submit" className="btn or" disabled={!pret}>{nouveau ? 'Ajouter au groupe' : 'Enregistrer'}</button>
      </div>
    </form>
  );
}
