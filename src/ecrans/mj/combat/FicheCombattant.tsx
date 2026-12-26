// Fiche d'un combattant sous la liste : d'abord celui qui est sélectionné (au départ, celui qui joue), puis sa cible.
// Capacités, caractéristiques et armes de la cible sont derrière « Détails », pour que tout tienne en hauteur.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { apparenceDe, armeDe, attaquesDe, basculerEtat, caAvec, changerArme, ETATS, fixerCa, fixerInitiative, majCombattant, modifierPv, reconnaitre, reporterDansFiche, retirerCombattant } from '../../../services/combat';
import type { Combattant } from '../../../modele/partie';
import { CARAC, mod, Portrait, signe } from '../bestiaire/EcranBestiaire';
import { chiffres, ChoixCible, majCombat } from './communs';
import { libelleIdentite } from '../../../services/personnages';

function Mini({ l, children }: { l: string; children: React.ReactNode }) {
  return <div className="fiche-mini"><div className="lab">{l}</div><div className="n">{children}</div></div>;
}

/** `degats` : montant proposé (dégâts moyens de la créature qui l'attaque), à corriger ou à valider. */
export function FicheCombattant({ c, role, degats, saisir, actif, fermer }: {
  c: Combattant; role: 'joue' | 'cible' | 'vue'; degats: string;
  /** Dégâts tout juste lancés : le champ est prêt à corriger, Entrée les applique. */
  saisir?: boolean;
  /** Sélectionné hors de son tour : celui qui joue, et de quoi revenir à lui. */
  actif?: Combattant; fermer?: () => void;
}) {
  const { aventure, partie, maj } = useMagasin();
  const [montant, setMontant] = useState(degats);
  const [details, setDetails] = useState(false);
  const [menu, setMenu] = useState<'etat' | 'plus' | null>(null);
  if (!aventure || !partie?.combat) return null;
  const pj = c.camp === 'pj' ? partie.personnages.find((x) => x.id === c.ref) : undefined;
  const pnj = aventure.pnj.find((x) => x.id === (c.pnj ?? c.ref));
  const profil = apparenceDe(aventure, c);
  const attaques = attaquesDe(aventure, c);
  const choisie = armeDe(aventure, c);
  const perception = /Perception passive (\d+)/.exec(profil?.details ?? '')?.[1];
  const n = parseInt(montant, 10) || 0;
  const appliquer = (delta: number) => { majCombat((k) => modifierPv(k, c.id, delta)); setMontant(''); };
  const titre = { joue: 'À son tour', cible: 'Sa cible', vue: 'Pas à son tour' }[role];
  // Un ennemi se repère à son code, celui de la liste et de la carte ; son nom passe en petit.
  const ennemi = c.camp === 'monstre';
  const sousTitre = pj ? [libelleIdentite(pj), `niveau ${pj.niveau}`].filter(Boolean).join(' · ')
    : [c.nomPropre && c.nomPropre !== c.nom ? (ennemi ? c.nomPropre : c.nom) : '', ...(profil ? [profil.nom, `vitesse ${profil.vitesse}`] : [pnj?.titre])].filter(Boolean).join(' · ');
  return (
    <article className={`combat-fiche ${role} ${c.camp}`} aria-label={`${titre} : ${c.nom}`}>
      <div className="combat-fiche-tete">
        {profil?.illustration ? <Portrait packId={aventure.id} m={profil} /> : <div className={`combat-initiales ${c.camp}`}>{c.court}</div>}
        <div className="combat-fiche-nom">
          <div className="lab">{titre}</div>
          <h2 className="t">{ennemi ? <span className="combat-code">{c.nom}</span> : c.nomPropre ?? c.nom} <span className="petit doux">{sousTitre}</span></h2>
        </div>
        <Mini l="CA">{c.ca}</Mini>
        <Mini l="PV">{c.pv}<span className="doux"> / {c.pvMax}</span></Mini>
        {pj && <Mini l="Perc.">{pj.perception}</Mini>}
        {role === 'vue' && actif && <button className="btn petit combat-retour" title={`C’est au tour de ${actif.nom} : revenir à sa fiche`} onClick={fermer}>↩ {actif.nom}</button>}
      </div>
      {(role !== 'cible' || details) && attaques.map((a) => (
        <button key={a.nom} className="combat-arme" aria-pressed={a.nom === choisie?.nom} title={`${a.toucher} pour toucher, ${a.degats} ${a.detail}${profil && !c.caCorrigee ? `. CA ${caAvec(profil, a.nom)}` : ''}`} onClick={() => majCombat((k) => changerArme(aventure, k, c.id, a.nom))}>
          <span className="rond" /><span className="fiche-nom">{a.nom}</span>
          <span><span className="n">{a.toucher}</span> <span className="petit doux mot-toucher">toucher</span></span>
          <span><strong>{a.degats}</strong> <span className="petit doux">{a.detail.replace(/\).*$/, ')')}</span></span>
          <span className="petit doux">{a.portee}</span>
        </button>
      ))}
      {details && <div className="combat-details">
      {profil?.actions.filter((a) => !a.attaque).map((a) => <div key={a.nom} className="petit"><strong>{a.nom}</strong> {a.texte}</div>)}
      {profil?.traits.map((t) => (
        <div key={t.nom} className="petit"><strong>{t.nom}</strong> {t.etiquette && <span className="pastille fiche-etiquette">{t.etiquette}</span>}{t.texte}</div>
      ))}
      {profil && <div className="combat-carac" title={profil.details || undefined}>{profil.carac.map((v, i) => <span key={CARAC[i]}>{CARAC[i]} <strong>{signe(mod(v))}</strong></span>)}{perception && <span>Perception <strong>{perception}</strong></span>}</div>}
      {pj?.objectif && <div className="petit texte-libre"><span className="lab">Objectifs secondaires</span><br />{pj.objectif}</div>}
      {pj?.notes && <div className="petit texte-libre"><span className="lab">Notes MJ</span><br /><span className="doux">{pj.notes}</span></div>}
      </div>}
      <form className="combat-actions" onSubmit={(e) => { e.preventDefault(); if (n > 0) appliquer(-n); }}>
        <input className="champ" autoFocus={saisir} inputMode="numeric" aria-label={`Points de vie à retirer ou à rendre à ${c.nom}`} value={montant} onFocus={(e) => e.target.select()} onChange={(e) => setMontant(chiffres(e.target.value))} />
        <button type="submit" className="btn danger" disabled={n === 0}>Dégâts</button>
        <button type="button" className="btn soin" disabled={n === 0} onClick={() => appliquer(n)}>Soin</button>
        <span className="espace" />
        {(profil || pj?.objectif || pj?.notes) && <button type="button" className="btn" aria-expanded={details} onClick={() => setDetails(!details)}>Détails</button>}
        <button type="button" className="btn" aria-expanded={menu === 'etat'} onClick={() => setMenu(menu === 'etat' ? null : 'etat')}>{c.etats.length > 0 ? `État (${c.etats.length})` : '+ État'}</button>
                <button type="button" className="btn" aria-label="Autres réglages" title="Initiative, CA, cible, retirer du combat" aria-expanded={menu === 'plus'} onClick={() => setMenu(menu === 'plus' ? null : 'plus')}>⋯</button>
        {menu && (
          <div className="combat-menu">
            {menu === 'etat'
              ? ETATS.map((e) => <button type="button" key={e} className="puce" aria-pressed={c.etats.includes(e)} onClick={() => majCombat((k) => basculerEtat(k, c.id, e))}>{e}</button>)
              : <>
                <label className="petit doux">Initiative <input className="champ" inputMode="numeric" defaultValue={c.init}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                  onBlur={(e) => { const init = parseInt(chiffres(e.target.value) || '0', 10); if (init !== c.init) majCombat((k) => fixerInitiative(k, c.id, init)); }} /></label>
                <label className="petit doux">CA <input className="champ" inputMode="numeric" value={c.ca} onChange={(e) => { const ca = parseInt(chiffres(e.target.value) || '0', 10); majCombat((k) => fixerCa(aventure, k, c.id, ca)); }} /></label>
                {role === 'cible' && <label className="petit doux">Sa cible <ChoixCible c={c} combat={partie.combat} /></label>}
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
