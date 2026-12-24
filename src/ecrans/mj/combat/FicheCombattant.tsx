// Fiche d'un combattant sous la liste : celui qui joue à gauche ; à droite sa cible, ou un combattant simplement consulté.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { armeDe, attaquesDe, basculerEtat, ETATS, fixerInitiative, majCombattant, modifierPv, profilDe, reconnaitre, reporterDansFiche, retirerCombattant } from '../../../services/combat';
import type { Combattant } from '../../../modele/partie';
import { CARAC, mod, Portrait, signe } from '../bestiaire/EcranBestiaire';
import { chiffres, ChoixCible, majCombat } from './communs';

function Mini({ l, children }: { l: string; children: React.ReactNode }) {
  return <div className="fiche-mini"><div className="lab">{l}</div><div className="n">{children}</div></div>;
}

/** `degats` : montant proposé (dégâts moyens de la créature qui l'attaque), à corriger ou à valider. */
export function FicheCombattant({ c, role, degats, actif, fermer }: {
  c: Combattant; role: 'joue' | 'cible' | 'vue'; degats: string;
  /** Consultation : celui dont c'est le tour, et de quoi revenir à sa cible. */
  actif?: Combattant; fermer?: () => void;
}) {
  const { aventure, partie, maj } = useMagasin();
  const [montant, setMontant] = useState(degats);
  const [menu, setMenu] = useState<'etat' | 'plus' | null>(null);
  if (!aventure || !partie?.combat) return null;
  const pj = c.camp === 'pj' ? partie.personnages.find((x) => x.id === c.ref) : undefined;
  const pnj = aventure.pnj.find((x) => x.id === (c.pnj ?? c.ref));
  const profil = profilDe(aventure, c);
  const attaques = attaquesDe(aventure, c);
  const choisie = armeDe(aventure, c);
  const perception = /Perception passive (\d+)/.exec(profil?.details ?? '')?.[1];
  const n = parseInt(montant, 10) || 0;
  const appliquer = (delta: number) => { majCombat((k) => modifierPv(k, c.id, delta)); setMontant(''); };
  const titre = { joue: 'À son tour', cible: 'Sa cible', vue: 'Simple consultation' }[role];
  const sousTitre = pj ? [pj.classe, `niveau ${pj.niveau}`].filter(Boolean).join(' · ')
    : [c.nomPropre && c.nomPropre !== c.nom ? c.nom : '', ...(profil ? [profil.nom, `vitesse ${profil.vitesse}`] : [pnj?.titre])].filter(Boolean).join(' · ');
  return (
    <article className={`combat-fiche ${role}`} aria-label={`${titre} : ${c.nom}`}>
      <div className="combat-fiche-tete">
        {profil?.illustration ? <Portrait packId={aventure.id} m={profil} /> : <div className={`combat-initiales ${c.camp}`}>{c.court}</div>}
        <div className="combat-fiche-nom">
          <div className="lab">{titre}</div>
          <h2 className="t">{c.nomPropre ?? c.nom} <span className="petit doux">{sousTitre}</span></h2>
        </div>
        <Mini l="CA">{c.ca}</Mini>
        <Mini l="PV">{c.pv}<span className="doux"> / {c.pvMax}</span></Mini>
        {pj && <Mini l="Perc.">{pj.perception}</Mini>}
        {role === 'vue' && <button className="btn petit" aria-label="Fermer la fiche" title="Fermer la fiche" onClick={fermer}>✕</button>}
      </div>
      {attaques.map((a) => (
        <button key={a.nom} className="combat-arme" aria-pressed={a.nom === choisie?.nom} onClick={() => majCombat((k) => majCombattant(k, c.id, { arme: a.nom }))}>
          <span className="rond" /><span className="fiche-nom">{a.nom}</span>
          <span><span className="n">{a.toucher}</span> <span className="petit doux">toucher</span></span>
          <span><strong>{a.degats}</strong> <span className="petit doux">{a.detail}</span></span>
          <span className="petit doux">{a.portee}</span>
        </button>
      ))}
      {profil?.actions.filter((a) => !a.attaque).map((a) => <div key={a.nom} className="petit"><strong>{a.nom}</strong> {a.texte}</div>)}
      {profil?.traits.map((t) => (
        <div key={t.nom} className="petit"><strong>{t.nom}</strong> {t.etiquette && <span className="pastille fiche-etiquette">{t.etiquette}</span>}{t.texte}</div>
      ))}
      {profil && <div className="combat-carac" title={profil.details || undefined}>{profil.carac.map((v, i) => <span key={CARAC[i]}>{CARAC[i]} <strong>{signe(mod(v))}</strong></span>)}{perception && <span>Perception <strong>{perception}</strong></span>}</div>}
      {pj?.objectif && <div className="petit"><span className="lab">Objectif secondaire</span><br />{pj.objectif}</div>}
      {pj?.notes && <div className="petit"><span className="lab">Notes MJ</span><br /><span className="doux">{pj.notes}</span></div>}
      <form className="combat-actions" onSubmit={(e) => { e.preventDefault(); if (n > 0) appliquer(-n); }}>
        <input className="champ" inputMode="numeric" aria-label={`Points de vie à retirer ou à rendre à ${c.nom}`} value={montant} onFocus={(e) => e.target.select()} onChange={(e) => setMontant(chiffres(e.target.value))} />
        <button type="submit" className="btn danger" disabled={n === 0}>Dégâts</button>
        <button type="button" className="btn soin" disabled={n === 0} onClick={() => appliquer(n)}>Soin</button>
        <span className="espace" />
        <button type="button" className="btn" aria-expanded={menu === 'etat'} onClick={() => setMenu(menu === 'etat' ? null : 'etat')}>{c.etats.length > 0 ? `État (${c.etats.length})` : '+ État'}</button>
        {role === 'vue' && actif
          ? <button type="button" className="btn contour-or" title={`${c.nom} devient la cible de ${actif.nom}`} onClick={() => { majCombat((k) => majCombattant(k, actif.id, { cible: c.id })); fermer?.(); }}>Définir comme cible</button>
          : <button type="button" className="btn" onClick={() => majCombat((k) => majCombattant(k, c.id, { cache: !c.cache }))}>{c.cache ? 'Montrer' : 'Cacher'}</button>}
        <button type="button" className="btn" aria-label="Autres réglages" title="Initiative, CA, cible, retirer du combat" aria-expanded={menu === 'plus'} onClick={() => setMenu(menu === 'plus' ? null : 'plus')}>⋯</button>
        {menu && (
          <div className="combat-menu">
            {menu === 'etat'
              ? ETATS.map((e) => <button type="button" key={e} className="puce" aria-pressed={c.etats.includes(e)} onClick={() => majCombat((k) => basculerEtat(k, c.id, e))}>{e}</button>)
              : <>
                <label className="petit doux">Initiative <input className="champ" inputMode="numeric" defaultValue={c.init}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                  onBlur={(e) => { const init = parseInt(chiffres(e.target.value) || '0', 10); if (init !== c.init) majCombat((k) => fixerInitiative(k, c.id, init)); }} /></label>
                <label className="petit doux">CA <input className="champ" inputMode="numeric" value={c.ca} onChange={(e) => { const ca = parseInt(chiffres(e.target.value) || '0', 10); majCombat((k) => majCombattant(k, c.id, { ca })); }} /></label>
                {role !== 'joue' && <label className="petit doux">Sa cible <ChoixCible c={c} combat={partie.combat} /></label>}
                {pj && (pj.pvMax !== c.pvMax || pj.ca !== c.ca) && (
                  <button type="button" className="btn" title="Deviennent ses valeurs par défaut" onClick={() => maj((_, p) => reporterDansFiche(p, c.id, c.pvMax))}>Reporter dans sa fiche : {c.pvMax} PV, CA {c.ca}</button>
                )}
                {c.pnj && c.nomPropre !== c.nom && (
                  <button type="button" className="btn" title="Son nom remplace son code dans la liste et sur la carte" onClick={() => maj((_, p) => reconnaitre(p, c.id))}>Les joueurs le reconnaissent</button>
                )}
                <button type="button" className="btn danger" onClick={() => majCombat((k) => retirerCombattant(k, c.id))}>Retirer du combat</button>
              </>}
            <button type="button" className="btn" onClick={() => setMenu(null)}>Fermer</button>
          </div>
        )}
      </form>
    </article>
  );
}
