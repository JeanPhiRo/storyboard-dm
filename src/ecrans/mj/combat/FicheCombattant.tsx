// Fiche d'un combattant sous la liste : celui qui joue à gauche, sa cible à droite.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { armeDe, attaquesDe, basculerEtat, ETATS, fixerInitiative, majCombattant, modifierPv, profilDe, retirerCombattant } from '../../../services/combat';
import type { Combattant } from '../../../modele/partie';
import { CARAC, mod, Portrait, signe } from '../bestiaire/EcranBestiaire';
import { chiffres, majCombat } from './communs';

function Mini({ l, children }: { l: string; children: React.ReactNode }) {
  return <div className="fiche-mini"><div className="lab">{l}</div><div className="n">{children}</div></div>;
}

/** `degats` : montant proposé (dégâts moyens de la créature qui l'attaque), à corriger ou à valider. */
export function FicheCombattant({ c, role, degats }: { c: Combattant; role: 'joue' | 'cible'; degats: string }) {
  const { aventure, partie } = useMagasin();
  const [montant, setMontant] = useState(degats);
  const [menu, setMenu] = useState<'etat' | 'plus' | null>(null);
  if (!aventure || !partie) return null;
  const pj = c.camp === 'pj' ? partie.personnages.find((x) => x.id === c.ref) : undefined;
  const pnj = aventure.pnj.find((x) => x.id === c.ref);
  const profil = profilDe(aventure, c);
  const attaques = attaquesDe(aventure, partie, c);
  const choisie = armeDe(aventure, partie, c);
  const perception = /Perception passive (\d+)/.exec(profil?.details ?? '')?.[1];
  const n = parseInt(montant, 10) || 0;
  const appliquer = (delta: number) => { majCombat((k) => modifierPv(k, c.id, delta)); setMontant(''); };
  const sousTitre = pj ? [pj.classe, `niveau ${pj.niveau}`].filter(Boolean).join(' · ') : profil ? `${profil.nom} · vitesse ${profil.vitesse}` : pnj?.titre;
  return (
    <article className={`combat-fiche ${role}`} aria-label={role === 'joue' ? `À son tour : ${c.nom}` : `Sa cible : ${c.nom}`}>
      <div className="combat-fiche-tete">
        {profil?.illustration ? <Portrait packId={aventure.id} m={profil} /> : <div className={`combat-initiales ${c.camp}`}>{c.court}</div>}
        <div className="combat-fiche-nom">
          <div className="lab">{role === 'joue' ? 'À son tour' : 'Sa cible'}</div>
          <h2 className="t">{c.nom} <span className="petit doux">{sousTitre}</span></h2>
        </div>
        <Mini l="CA">{c.ca}</Mini>
        <Mini l="PV">{c.pv}<span className="doux"> / {c.pvMax}</span></Mini>
        {pj && <Mini l="Perc.">{pj.perception}</Mini>}
      </div>
      {attaques.map((a) => (
        <button key={a.nom} className="combat-arme" aria-pressed={a.nom === choisie?.nom} onClick={() => majCombat((k) => majCombattant(k, c.id, { arme: a.nom }))}>
          <span className="rond" /><span className="fiche-nom">{a.nom}</span>
          <span><span className="n">{a.toucher}</span> <span className="petit doux">toucher</span></span>
          <span><strong>{a.degats}</strong> <span className="petit doux">{a.detail}</span></span>
          <span className="petit doux">{a.portee}</span>
        </button>
      ))}
      {pj && attaques.length === 0 && <span className="petit doux">Aucune arme notée : elle s’ajoute dans « Joueurs ».</span>}
      {profil?.actions.filter((a) => !a.attaque).map((a) => <div key={a.nom} className="petit"><strong>{a.nom}</strong> {a.texte}</div>)}
      {profil?.traits.map((t) => (
        <div key={t.nom} className="petit"><strong>{t.nom}</strong> {t.etiquette && <span className="pastille fiche-etiquette">{t.etiquette}</span>}{t.texte}</div>
      ))}
      {profil && <div className="combat-carac" title={profil.details || undefined}>{profil.carac.map((v, i) => <span key={CARAC[i]}>{CARAC[i]} <strong>{signe(mod(v))}</strong></span>)}{perception && <span>Perception <strong>{perception}</strong></span>}</div>}
      {pj?.notes && <div className="petit"><span className="lab">Notes MJ</span><br /><span className="doux">{pj.notes}</span></div>}
      <form className="combat-actions" onSubmit={(e) => { e.preventDefault(); if (n > 0) appliquer(-n); }}>
        <input className="champ" inputMode="numeric" aria-label={`Points de vie à retirer ou à rendre à ${c.nom}`} value={montant} onFocus={(e) => e.target.select()} onChange={(e) => setMontant(chiffres(e.target.value))} />
        <button type="submit" className="btn danger" disabled={n === 0}>Dégâts</button>
        <button type="button" className="btn soin" disabled={n === 0} onClick={() => appliquer(n)}>Soin</button>
        <span className="espace" />
        <button type="button" className="btn" aria-expanded={menu === 'etat'} onClick={() => setMenu(menu === 'etat' ? null : 'etat')}>{c.etats.length > 0 ? `État (${c.etats.length})` : '+ État'}</button>
        <button type="button" className="btn" onClick={() => majCombat((k) => majCombattant(k, c.id, { cache: !c.cache }))}>{c.cache ? 'Montrer' : 'Cacher'}</button>
        <button type="button" className="btn" aria-label="Initiative et retrait" title="Initiative, retirer du combat" aria-expanded={menu === 'plus'} onClick={() => setMenu(menu === 'plus' ? null : 'plus')}>⋯</button>
        {menu && (
          <div className="combat-menu">
            {menu === 'etat'
              ? ETATS.map((e) => <button type="button" key={e} className="puce" aria-pressed={c.etats.includes(e)} onClick={() => majCombat((k) => basculerEtat(k, c.id, e))}>{e}</button>)
              : <>
                <label className="petit doux">Initiative <input className="champ" inputMode="numeric" defaultValue={c.init}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                  onBlur={(e) => { const init = parseInt(chiffres(e.target.value) || '0', 10); if (init !== c.init) majCombat((k) => fixerInitiative(k, c.id, init)); }} /></label>
                <span className="espace" />
                <button type="button" className="btn danger" onClick={() => majCombat((k) => retirerCombattant(k, c.id))}>Retirer du combat</button>
              </>}
            <button type="button" className="btn" onClick={() => setMenu(null)}>Fermer</button>
          </div>
        )}
      </form>
    </article>
  );
}
