// Fiche d'un combattant sous la liste : d'abord celui qui est sélectionné (au départ, celui qui joue), puis sa cible.
// Capacités, caractéristiques et armes de la cible sont derrière « Détails », pour que tout tienne en hauteur.
import { useState } from 'react';
import { Md } from '../../../composants/Md';
import { useMagasin } from '../../../etat/magasin';
import { apparenceDe, armeDe, assommer, attaquesDe, basculerEtat, caAvec, changerArme, cocherJet, ETATS, fixerCa, fixerInitiative, jetsDe, majCombattant, modifierPv, reconnaitre, rendreHostile, reporterDansFiche, sortDe, sortirDuCombat } from '../../../services/combat';
import type { Combattant } from '../../../modele/partie';
import { CARAC, mod, Portrait, signe } from '../bestiaire/EcranBestiaire';
import { ICONES } from '../BarreIcones';
import { AttaquesDuTour, type AttaqueDuTour } from './AttaquesDuTour';
import { chiffres, ChoixCible, majCombat, HOSTILE } from './communs';
import { languesDe, libelleIdentite } from '../../../services/personnages';
import { AvatarPj } from '../joueurs/AvatarPj';

function Mini({ l, children }: { l: string; children: React.ReactNode }) {
  return <div className="fiche-mini"><div className="lab">{l}</div><div className="n">{children}</div></div>;
}

/** Personnage à 0 PV : ce que donnent ses jets contre la mort, à cocher. */
function JetsContreLaMort({ c }: { c: Combattant }) {
  const jets = jetsDe(c);
  const sort = sortDe(c);
  const ligne = (sorte: 'reussites' | 'echecs', libelle: string) => (
    <span className={`jets-mort-ligne ${sorte}`} role="group" aria-label={`${libelle} de ${c.nom}`}>
      <span className="petit">{libelle}</span>
      {[1, 2, 3].map((n) => <button key={n} type="button" aria-pressed={jets[sorte] >= n} aria-label={`${libelle} ${n}`} onClick={() => majCombat((k) => cocherJet(k, c.id, sorte, n))} />)}
    </span>
  );
  return (
    <div className="jets-mort" title="d20 sans bonus : 10 ou plus, réussite. 20 : il revient à 1 PV. 1 : deux échecs. Des dégâts à 0 PV : un échec, deux si l’attaque est critique.">
      {sort === 'Mourant' ? <span className="lab">Contre la mort</span> : <strong className={sort === 'Mort' ? 'mort' : 'stable'}>{sort}</strong>}
      {ligne('reussites', 'Réussites')}{ligne('echecs', 'Échecs')}
    </div>
  );
}

/** `degats` : montant proposé (dégâts moyens de la créature qui l'attaque), à corriger ou à valider. */
export function FicheCombattant({ c, role, degats, saisir, actif, fermer, tour, blesse }: {
  c: Combattant; role: 'joue' | 'cible' | 'vue'; degats: string;
  /** Dégâts tout juste lancés : le champ est prêt à corriger, Entrée les applique. */
  saisir?: boolean;
  /** Sélectionné hors de son tour : celui qui joue, et de quoi revenir à lui. */
  actif?: Combattant; fermer?: () => void;
  /** Attaques multiples : où en est la créature dans son tour. */
  tour?: { attaques: AttaqueDuTour[]; rang: number; choisir?: (i: number) => void; armer: (nom: string) => void };
  /** Dégâts appliqués à cette cible. */
  blesse?: (degats: number) => void;
}) {
  const { aventure, partie, maj, aller } = useMagasin();
  const [montant, setMontant] = useState(degats);
  const [details, setDetails] = useState(false);
  const [menu, setMenu] = useState<'etat' | 'plus' | null>(null);
  if (!aventure || !partie?.combat) return null;
  const pj = c.camp === 'pj' ? partie.personnages.find((x) => x.id === c.ref) : undefined;
  const pnj = aventure.pnj.find((x) => x.id === (c.pnj ?? c.ref));
  const profil = apparenceDe(aventure, c);
  const attaques = attaquesDe(aventure, c);
  const choisie = armeDe(aventure, c);
  const bestiaire = () => profil && aller('bestiaire', { monstre: profil.id });
  const perception = /Perception passive (\d+)/.exec(profil?.details ?? '')?.[1];
  const n = parseInt(montant, 10) || 0;
  const appliquer = (delta: number) => { majCombat((k) => modifierPv(k, c.id, delta)); setMontant(''); if (delta < 0) blesse?.(-delta); };
  const titre = { joue: 'À son tour', cible: 'Sa cible', vue: 'Pas à son tour' }[role];
  // Un ennemi se repère à son code, celui de la liste et de la carte ; son nom passe en petit.
  const ennemi = c.camp === 'monstre';
  const sousTitre = pj ? [libelleIdentite(pj), `niveau ${pj.niveau}`].filter(Boolean).join(' · ')
    : [c.nomPropre && c.nomPropre !== c.nom ? (ennemi ? c.nomPropre : c.nom) : '', ...(profil ? [profil.nom, `vitesse ${profil.vitesse}`] : [pnj?.titre])].filter(Boolean).join(' · ');
  return (
    <article className={`combat-fiche ${role} ${c.camp}`} aria-label={`${titre} : ${c.nom}`}>
      <div className="combat-fiche-tete">
        {pj?.portrait ? <AvatarPj className={`combat-initiales ${c.camp}`} pj={pj} /> : profil?.illustration ? <button type="button" className="combat-portrait" tabIndex={-1} aria-hidden="true" title={`Ouvrir la fiche « ${profil.nom} » du bestiaire`} onClick={bestiaire}><Portrait packId={aventure.id} m={profil} /></button> : <div className={`combat-initiales ${c.camp}`}>{c.court}</div>}
        <div className="combat-fiche-nom">
          <div className="lab">{titre}</div>
          <h2 className="t">{ennemi ? <span className="combat-code">{c.nom}</span> : c.nomPropre ?? c.nom} <span className="petit doux">{sousTitre}</span></h2>
        </div>
        {profil && <button type="button" className="combat-bestiaire" aria-label={`Ouvrir la fiche du bestiaire : ${profil.nom}`} title={`Fiche « ${profil.nom} » du bestiaire. Le combat reste comme il est.`} onClick={bestiaire}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONES.bestiaire} /></svg></button>}
        <Mini l="CA">{c.ca}</Mini>
        <Mini l="PV">{c.pv}<span className="doux"> / {c.pvMax}</span></Mini>
        {pj && <Mini l="Perc.">{pj.perception}</Mini>}
        {role === 'vue' && actif && <button className="btn petit combat-retour" title={`C’est au tour de ${actif.nom} : revenir à sa fiche`} onClick={fermer}>↩ {actif.nom}</button>}
      </div>
      {tour && <AttaquesDuTour {...tour} />}
      {(role !== 'cible' || details) && attaques.map((a) => (
        <button key={a.nom} className="combat-arme" aria-pressed={a.nom === choisie?.nom} title={`${a.toucher} pour toucher, ${a.degats} ${a.detail}${profil && !c.caCorrigee ? `. CA ${caAvec(profil, a.nom)}` : ''}`} onClick={() => { majCombat((k) => changerArme(aventure, k, c.id, a.nom)); tour?.armer(a.nom); }}>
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
      {pj && languesDe(pj).length > 0 && <div className="petit"><span className="lab">Langues</span> {languesDe(pj).join(', ')}</div>}
      {pj?.objectif && <div className="petit notes-pj"><span className="lab">Objectifs secondaires</span><Md texte={pj.objectif} /></div>}
      {pj?.notes && <div className="petit notes-pj"><span className="lab">Notes MJ</span><Md texte={pj.notes} className="doux" /></div>}
      </div>}
      {!pj && c.pv === 0 && (
        <div className="sort-ennemi" role="group" aria-label={`Sort de ${c.nom}`}>
          <span className="lab">À 0 PV</span>
          <span className="segment">
            <button type="button" aria-pressed={!c.assomme} onClick={() => majCombat((k) => assommer(k, c.id, false))}>{ennemi ? 'Tué' : 'Mort'}</button>
            <button type="button" className="assomme" aria-pressed={!!c.assomme} title={ennemi ? 'Possible seulement si le coup est porté au corps à corps' : 'À stabiliser'} onClick={() => majCombat((k) => assommer(k, c.id, true))}>{ennemi ? 'Assommé' : 'Inconscient'}</button>
          </span>
          {c.assomme ? <button type="button" className="btn soin" title="Il reprend le combat à 1 PV" onClick={() => majCombat((k) => modifierPv(k, c.id, 1))}>Réveiller (1 PV)</button>
            : ennemi && <span className="petit doux">au corps à corps seulement</span>}
        </div>
      )}
      {c.calme && c.pv > 0 && (
        <div className="sort-ennemi"><span className="lab">Calmé</span><button type="button" className="btn" title={HOSTILE} onClick={() => maj((_, p) => rendreHostile(p, c.id))}>Redevient hostile</button></div>
      )}
      {sortDe(c) && <JetsContreLaMort c={c} />}
      <form className="combat-actions" onSubmit={(e) => { e.preventDefault(); if (n > 0) appliquer(-n); }}>
        <input className="champ" autoFocus={saisir} inputMode="numeric" aria-label={`Points de vie à retirer ou à rendre à ${c.nom}`} value={montant} onFocus={(e) => e.target.select()} onChange={(e) => setMontant(chiffres(e.target.value))} />
        <button type="submit" className="btn danger" disabled={n === 0}>Dégâts</button>
        <button type="button" className="btn soin" disabled={n === 0} onClick={() => appliquer(n)}>Soin</button>
        <span className="espace" />
        {(profil || pj?.objectif || pj?.notes || (pj && languesDe(pj).length > 0)) && <button type="button" className="btn" aria-expanded={details} onClick={() => setDetails(!details)}>Détails</button>}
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
                <button type="button" className="btn danger" onClick={() => maj((_, p) => sortirDuCombat(p, c.id))}>Retirer du combat</button>
              </>}
            <button type="button" className="btn" onClick={() => setMenu(null)}>Fermer</button>
          </div>
        )}
      </form>
    </article>
  );
}
