// Écran du plateau : la carte entière avec ses pions et, si elle a des zones, celles que le MJ dévoile aux joueurs.
// Accessible aussi pendant un combat, qui reprend ensuite au même tour.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { suivreEtape } from '../../../etat/musiques';
import { aReprendre, bilanDe, enAttente, libelle, ouvrirPreparation, ouvrirRenforts, retirerEnnemis, viderPlateau } from '../../../services/combat';
import { deplacerPion, explorationDe } from '../../../services/exploration';
import { faireVenir, remettreSurLaCarte, retires } from '../../../services/ennemis';
import { allerEtape, carteDejaAffichee, centrerZone, lireEtape, quartierDe, quartierDevoile, revelerQuartier, zonesVoisines } from '../../../services/partie';
import { estCompagnon, habitantsDe, montrerSurCarte, ramenerHabitant } from '../../../services/habitants';
import { COULEUR_PNJ, Vignette, cadre, statutEcrit } from '../pnj/EcranPnj';
import { Oeil, Plateau, Viseur, RENFORTS, REPRENDRE } from '../combat/communs';

/** Statut d'un quartier du village. */
const STATUT = { 'non-visitee': ' · non visité', 'en-cours': ' · en cours', visitee: ' · visité', videe: ' · terminé' };

export function EcranPlateau() {
  const { aventure, partie, maj, aller } = useMagasin();
  const [onglet, setOnglet] = useState<'quartiers' | 'pnj'>('quartiers');
  const [choisi, setChoisi] = useState<string>();
  const scene = aventure?.scenes.find((s) => s.id === partie?.sceneCourante);
  if (!aventure || !partie || !scene) return null;
  // Une ligne par zone : deux lieux du même quartier la partagent.
  const zones = zonesVoisines(aventure, scene.id).filter((z) => quartierDe(aventure, z.id)[0].id === z.id);
  const village = aventure.cartes.find((c) => c.id === scene.carte && c.village);
  const ouvrirEtape = (id: string) => { maj((av, p) => allerEtape(av, p, id)); suivreEtape(id); aller('storyboard'); };
  // Dans un donjon, le MJ lit souvent la salle suivante avant que le groupe y entre : ni statut, ni musique, ni écran des joueurs ne changent.
  const lireFiche = (id: string) => { maj((_, p) => lireEtape(p, id)); aller('storyboard'); };
  const affichee = carteDejaAffichee(aventure, partie, scene.id);
  const plateau = explorationDe(aventure, partie, scene.id);
  const combat = partie.combat && !partie.combat.termine ? partie.combat : null;
  const habitants = habitantsDe(aventure, partie, scene.id).sort((a, b) => Number(b.compagnon) - Number(a.compagnon) || a.pnj.nom.localeCompare(b.pnj.nom, 'fr'));
  const vue = habitants.length === 0 ? 'quartiers' : zones.length === 0 ? 'pnj' : onglet;
  const enJeu = !!combat && !plateau.termine;
  const attente = enAttente(aventure, enJeu ? partie : viderPlateau(aventure, partie), scene.id).filter((e) => e.pion.camp === 'monstre');
  const partis = retires(aventure, partie, scene.id).length;
  const actif = enJeu && !combat.preparation ? combat.combattants[combat.actif] : undefined;
  return (
    <main className="principal combat">
      <div className="combat-tete">
        <div><div className="lab">{scene.groupe ?? 'Plateau'}</div><h1 className="t">{enJeu
          ? <>{actif ? <>Round <span className="n">{combat.round}</span> · au tour de {libelle(actif)}</> : 'Combat en préparation'}</>
          : village ? <>{village.titre} <span className="petit doux">Quartiers dévoilés : {zones.filter((z) => quartierDevoile(aventure, partie, z.id)).length} sur {zones.length}</span></>
          : scene.numero !== undefined ? <>Zone {scene.numero} <span className="petit doux">{scene.titre}</span></> : scene.titre}</h1></div>
        {!enJeu && plateau.combattants.some((c) => c.camp !== 'pj' && !estCompagnon(partie, c)) && <button className="btn" title="Ceux du combat terminé. Les pions des joueurs et les ennemis des autres zones restent sur la carte" onClick={() => maj(retirerEnnemis)}>Retirer les ennemis</button>}
        {!enJeu && partis > 0 && <button className="btn" title="Ils reviennent là où ils étaient" onClick={() => maj((av, p) => remettreSurLaCarte(av, p, scene.id))}>Remettre {partis > 1 ? `les ${partis} ennemis retirés` : 'l’ennemi retiré'}</button>}
        <button className="btn" onClick={() => aller('storyboard')}>Revenir au storyboard</button>
        {combat && <button className="btn or" onClick={() => aller('combat')}>Revenir au combat</button>}
        {!combat && attente.some((e) => e.ici === scene.id) && !bilanDe(partie, scene.id) && <button className="btn or" onClick={() => { maj((av, p) => ouvrirPreparation(av, p, scene.id)); aller('combat'); }}>Préparer le combat</button>}
        {!combat && bilanDe(partie, scene.id) && (() => {
          // Le groupe avait fui, ou un ennemi est redevenu hostile : on reprend. Sinon, tout est réglé ici : de nouveaux ennemis peuvent arriver.
          const reprendre = aReprendre(aventure, partie, scene.id);
          return <button className={`btn ${reprendre ? 'or' : 'contour-or'}`} title={reprendre ? REPRENDRE : RENFORTS} onClick={() => { maj((av, p) => ouvrirRenforts(av, p, scene.id)); aller('combat'); }}>{reprendre ? 'Reprendre le combat' : 'Renforts'}</button>;
        })()}
      </div>
      <div className="combat-zone">
        {(zones.length > 0 || habitants.length > 0) && <section className={`plateau-zones ${enJeu ? 'large' : ''}`} aria-label="Zones de la carte">
          {habitants.length === 0 || zones.length === 0 ? <div className="lab">{habitants.length > 0 ? 'PNJ' : village ? 'Quartiers' : 'Zones et ennemis'}</div>
            : <div className="segment-plein plateau-onglets"><div className="segment" role="group" aria-label="Voir">
              <button aria-pressed={onglet === 'quartiers'} onClick={() => setOnglet('quartiers')}>{village ? 'Quartiers' : 'Zones'}</button>
              <button aria-pressed={onglet === 'pnj'} onClick={() => setOnglet('pnj')}>PNJ</button>
            </div></div>}
          {vue === 'pnj' && habitants.map((h) => {
            const e = partie.pnj[h.pnj.id];
            return (
              <div key={h.pnj.id} ref={h.pnj.id === choisi ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined} className={`plateau-zone plateau-pnj pnj-rang ${cadre(e)} ${h.montre && !h.dansLOmbre ? '' : 'cachee'} ${h.pnj.id === choisi ? 'ici' : ''}`}>
                <Vignette aventure={aventure} pnj={h.pnj} />
                <span className="plateau-zone-nom">
                  <button type="button" className="lien-quartier" title="Ouvrir sa fiche" onClick={() => aller('pnj', { pnj: h.pnj.id })}>{h.pnj.nom}</button>
                  <span className="petit"><Oeil cache={!h.montre || h.dansLOmbre} /> {h.dansLOmbre ? 'Quartier caché' : h.montre ? 'Visible' : 'Caché'}<span style={{ color: COULEUR_PNJ[e?.statut ?? 'inconnu'] }}>· {h.compagnon ? 'Avec le groupe' : statutEcrit(e)}</span></span>
                  {h.deplace && <button type="button" className="plateau-ramener" onClick={() => maj((_, p) => ramenerHabitant(p, h.pnj.id))}>{h.compagnon ? 'Ramener au groupe' : 'Ramener chez lui'}</button>}
                </span>
                <button className={`btn petit ${h.montre ? '' : 'contour-or'}`} aria-label={`${h.montre ? 'Cacher' : 'Montrer'} ${h.pnj.nom}`} onClick={() => { setChoisi(h.pnj.id); maj((_, p) => montrerSurCarte(p, h, !h.montre)); }}>{h.montre ? 'Cacher' : 'Montrer'}</button>
              </div>
            );
          })}
          {vue === 'quartiers' && zones.map((z) => {
            const devoile = quartierDevoile(aventure, partie, z.id);
            const lieux = quartierDe(aventure, z.id);
            const nom = lieux.map((l) => l.titre).join(' et ');
            const la = attente.filter((e) => lieux.some((l) => l.id === e.ici));
            return (
              <div key={z.id} className={`plateau-zone ${devoile ? '' : 'cachee'} ${lieux.some((l) => l.id === scene.id) ? 'ici' : ''}`}>
                {!village && <span className="n">{z.numero}</span>}
                <span className="plateau-zone-nom">{village ? lieux.map((l) => <button key={l.id} type="button" className="lien-quartier" title="Ouvrir l’étape, sans rien dévoiler aux joueurs" onClick={() => ouvrirEtape(l.id)}>{l.titre}{lieux.length > 1 && <span className="petit doux">{STATUT[partie.scenes[l.id]?.statut ?? 'non-visitee']}</span>}</button>) : <button type="button" className="lien-quartier" title="Ouvrir sa fiche, sans changer son statut ni l’écran des joueurs" onClick={() => lireFiche(z.id)}>{z.titre}</button>}<span className="petit"><Oeil cache={!devoile} /> {devoile ? 'Visible' : village ? 'Caché' : 'Cachée'}{village ? (lieux.length > 1 ? '' : STATUT[partie.scenes[z.id]?.statut ?? 'non-visitee']) : partie.scenes[z.id]?.statut === 'en-cours' ? ' · en cours' : ''}{la.length > 0 && <span className="plateau-zone-ennemis" title={la.map((e) => libelle(e.pion)).join(', ')}>· {la.length} ennemi{la.length > 1 ? 's' : ''}</span>}</span></span>
                {enJeu && la.length > 0 && <button className="btn petit alerte" aria-label={`Faire venir les ennemis de la zone ${z.numero}`} title="Ils entrent dans l’initiative là où ils sont, cachés aux joueurs"
                  onClick={() => maj((av, p) => faireVenir(av, p, la.map((e) => e.pion.id)))}>Faire venir</button>}
                <button className="btn petit plateau-centrer" aria-pressed={devoile && affichee && partie.ecran.centre === z.id} disabled={!devoile || !affichee} aria-label={`Centrer ${village ? nom : `la zone ${z.numero}`} chez les joueurs`}
                  title={!affichee ? 'Affiche d’abord la carte aux joueurs' : !devoile ? 'Dévoile d’abord cette zone' : partie.ecran.centre === z.id ? 'Cliquer pour que les joueurs revoient toute la carte' : 'Agrandir cette zone sur l’écran des joueurs'}
                  onClick={() => maj((_, p) => centrerZone(p, p.ecran.centre === z.id ? undefined : z.id))}><Viseur /></button>
                <button className={`btn petit ${devoile ? '' : 'contour-or'}`} aria-label={`${devoile ? 'Recacher' : 'Dévoiler'} ${village ? nom : `la zone ${z.numero}`}`} onClick={() => maj((av, p) => revelerQuartier(av, p, z.id, !devoile))}>{devoile ? 'Recacher' : 'Dévoiler'}</button>
              </div>
            );
          })}
        </section>}
        <Plateau combat={plateau} actif={actif?.id} exploration={(id, x, y) => maj((av, p) => deplacerPion(av, p, scene.id, id, x, y))} ouvrirZone={village ? ouvrirEtape : undefined} ouvrirNumero={village ? undefined : lireFiche} habitants={habitants} habitantChoisi={choisi} choisirHabitant={(id) => { setChoisi(id); setOnglet('pnj'); }} />
      </div>
    </main>
  );
}
