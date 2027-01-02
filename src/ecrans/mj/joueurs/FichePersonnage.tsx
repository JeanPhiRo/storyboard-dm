// Panneau de saisie d'un personnage : identité, valeurs utiles en combat, notes du MJ.
import { useEffect, useState } from 'react';
import type { Joueur, Personnage } from '../../../modele/partie';
import { CLASSES, LANGUES, RACES, identite, languesDOffice, languesDe, suivreIdentite } from '../../../services/personnages';
import { NoteLibre } from '../../../composants/NoteLibre';
import { AvatarPj } from './AvatarPj';
import { FenetrePortrait } from './FenetrePortrait';

/** `image` : portrait choisi, pas encore enregistré. */
export type Saisie = Personnage & { nomJoueur: string; image?: Blob };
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
  const [s, setS] = useState<Saisie>(() => ({ ...depart, ...identite(depart), langues: languesDe(depart) }));
  const [aCadrer, setACadrer] = useState<File>();
  const [apercu, setApercu] = useState<string>();
  useEffect(() => { if (!s.image) { setApercu(undefined); return; } const u = URL.createObjectURL(s.image); setApercu(u); return () => URL.revokeObjectURL(u); }, [s.image]);
  const langues = s.langues ?? [];
  const changerIdentite = (x: Saisie, v: { race?: string; classe?: string }): Saisie => {
    const y = { ...x, ...v };
    return { ...y, langues: suivreIdentite(x.langues ?? [], languesDOffice(x.race ?? '', x.classe), languesDOffice(y.race ?? '', y.classe)) };
  };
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
        <AvatarPj pj={s} url={apercu} />
        <h2 className="t" style={{ flex: 1 }}>{nouveau ? 'Nouveau personnage' : depart.nom}</h2>
        <button type="button" className="btn petit" onClick={fermer}>Fermer</button>
      </div>
      <div className="panneau-corps">
        <fieldset>
          <legend>Identité</legend>
          <div className="c12 fiche-pj-portrait">
            <AvatarPj pj={s} url={apercu} className="groupe-avatar grand" />
            <div>
              <div className="ligne">
                <button type="button" className="btn petit contour-or" onClick={(e) => (e.currentTarget.nextElementSibling as HTMLInputElement).click()}>{s.portrait || s.image ? 'Changer le portrait' : 'Ajouter un portrait'}</button>
                <input type="file" accept="image/*" hidden aria-label="Fichier du portrait" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setACadrer(f); }} />
                {(s.portrait || s.image) && <button type="button" className="btn petit" onClick={() => { setS({ ...s, portrait: undefined, image: undefined }); modifiee(); }}>Retirer</button>}
              </div>
              <span className="petit doux">Montré aussi sur son pion.</span>
            </div>
          </div>
          <label className="c6"><span>Personnage<span className="requis"> *</span></span><input className="champ" autoFocus={nouveau} value={s.nom} onChange={(e) => setS({ ...s, nom: e.target.value })} /></label>
          <label className="c6">Joué par<input className="champ" list="liste-joueurs" placeholder="Prénom du joueur" value={s.nomJoueur} onChange={(e) => setS({ ...s, nomJoueur: e.target.value })} /></label>
          <Choix libelle="Race" liste={RACES} valeur={s.race ?? ''} changer={(race) => setS((x) => changerIdentite(x, { race }))} />
          <Choix libelle="Classe" liste={CLASSES} valeur={s.classe} changer={(classe) => setS((x) => changerIdentite(x, { classe }))} />
          <datalist id="liste-joueurs">{joueurs.map((j) => <option key={j.id} value={j.nom} />)}</datalist>
        </fieldset>
        <fieldset>
          <legend>Langues parlées</legend>
          <div className="c12 langues">
            {langues.map((x) => <button key={x} type="button" className="puce langue" aria-label={`Retirer ${x}`} title="Retirer" onClick={() => { setS({ ...s, langues: langues.filter((y) => y !== x) }); modifiee(); }}>{x}<span aria-hidden> ×</span></button>)}
            <select className="champ" aria-label="Ajouter une langue" value="" onChange={(e) => setS({ ...s, langues: [...langues, e.target.value] })}>
              <option value="">Ajouter…</option>
              {LANGUES.map(([g, l]) => <optgroup key={g} label={g}>{l.filter((x) => !langues.includes(x)).map((x) => <option key={x}>{x}</option>)}</optgroup>)}
            </select>
          </div>
          <span className="c12 petit doux">Proposées selon la race et la classe. À compléter avec celles que le joueur a choisies (humain, demi-elfe, historique).</span>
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
          <div className="c12"><NoteLibre titre={<span className="petit doux">Objectifs secondaires</span>} nom="Objectifs secondaires" valeur={s.objectif} changer={(v) => { setS((x) => ({ ...x, objectif: v })); modifiee(); }} /></div>
          <div className="c12"><NoteLibre titre={<span className="petit doux">Notes</span>} nom="Notes" valeur={s.notes} changer={(v) => { setS((x) => ({ ...x, notes: v })); modifiee(); }} /></div>
        </fieldset>
      </div>
      {aCadrer && <FenetrePortrait fichier={aCadrer} fermer={() => setACadrer(undefined)} valider={(image) => { setS((x) => ({ ...x, image })); modifiee(); setACadrer(undefined); }} />}
      <div className="panneau-pied">
        {nouveau ? <span className="petit doux"><span className="requis">*</span> obligatoire</span> : <button type="button" className="btn danger" onClick={retirer}>Retirer</button>}
        <span className="espace" />
        <button type="submit" className="btn or" disabled={!pret}>{nouveau ? 'Ajouter au groupe' : 'Enregistrer'}</button>
      </div>
    </form>
  );
}
