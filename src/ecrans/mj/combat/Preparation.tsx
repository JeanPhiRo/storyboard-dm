// Avant le premier tour : le MJ demande à chaque joueur son initiative, ses PV et sa CA. Côté créatures, tout est déjà prêt.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { armeDe, attaquesDe, changerArme, commencerCombat, fixerCa, fixerPvDepart, majCombattant, rendreHostile, reporterDansFiche } from '../../../services/combat';
import type { Combat, Combattant } from '../../../modele/partie';
import { JetSurprise } from './JetSurprise';
import { BoutonOeil, chiffres, COULEUR, FenetreAjout, HOSTILE, majCombat, OuvrirPlateau, Plateau, RetourStoryboard } from './communs';

function Nombre({ c, libelle, valeur, changer, premier, vide }: { c: Combattant; libelle: string; valeur: number; changer: (n: number) => void; premier?: boolean; vide?: boolean }) {
  return (
    <input className={`champ ${c.camp === 'pj' ? 'a-saisir' : ''}`} inputMode="numeric" aria-label={`${libelle} de ${c.nom}`} autoFocus={premier}
      value={vide && valeur === 0 ? '' : valeur} placeholder={vide ? '?' : undefined} onFocus={(e) => e.target.select()}
      onChange={(e) => changer(parseInt(chiffres(e.target.value) || '0', 10))} />
  );
}

export function Preparation({ combat, lieu, annuler }: { combat: Combat; lieu: string; annuler: () => void }) {
  const { aventure, partie, maj } = useMagasin();
  const [ajout, setAjout] = useState(false);
  if (!aventure || !partie) return null;
  const pjs = combat.combattants.filter((c) => c.camp === 'pj');
  // Tués ou assommés avant l'arrivée des renforts : rien à préparer pour eux.
  const morts = combat.combattants.filter((c) => c.compte && c.pv === 0);
  const calmes = combat.combattants.filter((c) => c.calme && c.pv > 0);
  // Le groupe avait fui : on reprend, sans attendre de nouveaux ennemis.
  const reprise = combat.renforts && !!partie.bilans?.[combat.scene]?.debout;
  const liste = [...pjs, ...combat.combattants.filter((c) => c.camp !== 'pj' && !morts.includes(c) && !calmes.includes(c))];
  return (
    <main className="principal combat">
      <form className="combat-prepa" onSubmit={(e) => { e.preventDefault(); majCombat(commencerCombat); }}>
        <div className="combat-tete">
          <div><div className="lab">{lieu}</div><h1 className="t">{reprise ? 'Reprendre le combat' : combat.renforts ? 'Des renforts arrivent' : 'Préparer le combat'}</h1></div>
          <RetourStoryboard scene={combat.scene} titre="La préparation est gardée : reviens par le menu Combat" />
          <OuvrirPlateau scene={combat.scene} />
          {!combat.reprise && <button type="button" className="btn" title="Abandonner cette préparation : ce qui est saisi est perdu" onClick={annuler}>Annuler</button>}
          <button type="submit" className="btn or grand">{combat.reprise ? 'Reprendre le combat' : 'Commencer le combat'}</button>
        </div>
        <p className="doux" style={{ margin: 0 }}>{combat.reprise ? 'Corrige ce qu’il faut : le round, le tour en cours et les cibles sont gardés.' : reprise ? 'Les ennemis sont là où tu les avais laissés, avec leurs PV. Demande à chaque joueur son initiative et ses PV.' : combat.renforts
          ? 'Ajoute les nouveaux ennemis en bas du tableau, puis demande à chaque joueur son initiative.' : pjs.length > 0
          ? 'Demande à chaque joueur son initiative, ses PV et sa CA. Les créatures sont prêtes, et cachées aux joueurs.'
          : 'Aucun personnage : ajoute-les dans « Joueurs » avant de lancer le combat.'}</p>
        <div className="combat-zone">
          <section className="combat-liste prepa">
            {!combat.reprise && <JetSurprise aventure={aventure} partie={partie} combat={combat} />}
            <div className="combat-rang entete-liste">{['Init.', 'Combattant', 'PV', 'CA', 'Arme', 'Surpris', 'Vu ?'].map((t) => <span key={t} className="lab" title={t === 'Surpris' ? 'Son tour est sauté au premier round. Le nombre est la Perception passive.' : undefined}>{t}</span>)}</div>
            {liste.map((c, i) => {
              const attaques = attaquesDe(aventure, c);
              const pj = c.camp === 'pj' ? partie.personnages.find((x) => x.id === c.ref) : undefined;
              const change = pj && c.pv > 0 && (pj.pvMax !== c.pv || pj.ca !== c.ca);
              return (
                <div key={c.id} className="combat-rang">
                  <Nombre c={c} libelle="Initiative" valeur={c.init} vide={c.camp === 'pj'} premier={i === 0} changer={(init) => majCombat((k) => majCombattant(k, c.id, { init }))} />
                  <span className="combat-nom"><span style={{ color: COULEUR[c.camp] }}>●</span><span>{c.nom}{c.nomPropre && c.nomPropre !== c.nom && <span className="doux" style={{ fontWeight: 400 }}> {c.nomPropre}</span>}</span></span>
                  <span className="combat-pv-depart"><Nombre c={c} libelle="PV" valeur={c.pv} changer={(pv) => majCombat((k) => fixerPvDepart(aventure, partie, k, c.id, pv))} /><span className="doux">/ {c.pvMax}</span></span>
                  <Nombre c={c} libelle="CA" valeur={c.ca} changer={(ca) => majCombat((k) => fixerCa(aventure, k, c.id, ca))} />
                  {change
                    ? <button type="button" className="btn compact" title={`Sa fiche dit : ${pj.pvMax} PV, CA ${pj.ca}. ${c.pv} PV et CA ${c.ca} deviendront ses valeurs par défaut.`} onClick={() => maj((_, p) => reporterDansFiche(p, c.id, c.pv))}>Reporter dans sa fiche</button>
                    : attaques.length > 1
                      ? <select className="champ" aria-label={`Arme de ${c.nom}`} value={armeDe(aventure, c)?.nom} onChange={(e) => { const arme = e.target.value; majCombat((k) => changerArme(aventure, k, c.id, arme)); }}>
                          {attaques.map((a) => <option key={a.nom} value={a.nom}>{a.nom} {a.toucher}</option>)}
                        </select>
                      : <span>{attaques[0] ? <>{attaques[0].nom} <span className="doux">{attaques[0].toucher}</span></> : <span className="doux">–</span>}</span>}
                  <label className="prepa-surpris"><input type="checkbox" aria-label={`${c.nom} est surpris`} disabled={combat.reprise !== undefined && combat.round > 1} checked={!!c.surpris}
                    onChange={(e) => { const surpris = e.target.checked || undefined; majCombat((k) => majCombattant(k, c.id, { surpris })); }} />
                    {pj && <span className="doux" title={`Perception passive : ${pj.perception}`}>{pj.perception}</span>}</label>
                  <BoutonOeil c={c} texte basculer={() => majCombat((k) => majCombattant(k, c.id, { cache: !c.cache }))} />
                </div>
              );
            })}
            {calmes.length > 0 && <div className="combat-vaincus calmes"><span className="lab">Calmés</span>{calmes.map((c) => <button type="button" key={c.id} className="pastille" aria-label={`${c.nom} redevient hostile`} title={HOSTILE} onClick={() => maj((_, p) => rendreHostile(p, c.id))}>{c.nom}</button>)}<span className="petit doux">cliquer pour le rendre hostile</span></div>}
            {morts.some((c) => c.assomme) && <div className="combat-vaincus assommes"><span className="lab">Assommés</span>{morts.filter((c) => c.assomme).map((c) => <span key={c.id} className="pastille">{c.nom}</span>)}</div>}
            {morts.some((c) => !c.assomme) && <div className="combat-vaincus"><span className="lab">Déjà morts</span>{morts.filter((c) => !c.assomme).map((c) => <span key={c.id} className="pastille doux">{c.nom}</span>)}</div>}
            <button type="button" className="prepa-ajout" onClick={() => setAjout(true)}>+ Ajouter un combattant</button>
          </section>
          <Plateau combat={combat} />
        </div>
      </form>
      {ajout && <FenetreAjout fermer={() => setAjout(false)} />}
    </main>
  );
}
