// Écran du plateau : la carte entière avec ses pions et, si elle a des zones, celles que le MJ dévoile aux joueurs.
// Accessible aussi pendant un combat, qui reprend ensuite au même tour.
import { useMagasin } from '../../../etat/magasin';
import { bilanDe, enAttente, libelle, ouvrirPreparation, retirerEnnemis, viderPlateau } from '../../../services/combat';
import { deplacerPion, explorationDe } from '../../../services/exploration';
import { faireVenir, remettreSurLaCarte, retires } from '../../../services/ennemis';
import { allerEtape, quartierDe, quartierDevoile, revelerQuartier, zonesVoisines } from '../../../services/partie';
import { Oeil, Plateau } from '../combat/communs';

/** Statut d'un quartier du village. */
const STATUT = { 'non-visitee': ' · non visité', 'en-cours': ' · en cours', visitee: ' · visité', videe: ' · terminé' };

export function EcranPlateau() {
  const { aventure, partie, maj, aller } = useMagasin();
  const scene = aventure?.scenes.find((s) => s.id === partie?.sceneCourante);
  if (!aventure || !partie || !scene) return null;
  // Une ligne par zone : deux lieux du même quartier la partagent.
  const zones = zonesVoisines(aventure, scene.id).filter((z) => quartierDe(aventure, z.id)[0].id === z.id);
  const village = aventure.cartes.find((c) => c.id === scene.carte && c.village);
  const ouvrirEtape = (id: string) => { maj((av, p) => allerEtape(av, p, id)); aller('storyboard'); };
  const plateau = explorationDe(aventure, partie, scene.id);
  const combat = partie.combat && !partie.combat.termine ? partie.combat : null;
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
        {!enJeu && plateau.combattants.some((c) => c.camp !== 'pj') && <button className="btn" title="Ceux du combat terminé. Les pions des joueurs et les ennemis des autres zones restent sur la carte" onClick={() => maj(retirerEnnemis)}>Retirer les ennemis</button>}
        {!enJeu && partis > 0 && <button className="btn" title="Ils reviennent là où ils étaient" onClick={() => maj((av, p) => remettreSurLaCarte(av, p, scene.id))}>Remettre {partis > 1 ? `les ${partis} ennemis retirés` : 'l’ennemi retiré'}</button>}
        <button className="btn" onClick={() => aller('storyboard')}>Revenir au storyboard</button>
        {combat && <button className="btn or" onClick={() => aller('combat')}>Revenir au combat</button>}
        {!combat && attente.some((e) => e.ici === scene.id) && !bilanDe(partie, scene.id) && <button className="btn or" onClick={() => { maj((av, p) => ouvrirPreparation(av, p, scene.id)); aller('combat'); }}>Préparer le combat</button>}
      </div>
      <div className="combat-zone">
        {zones.length > 0 && <section className={`plateau-zones ${enJeu ? 'large' : ''}`} aria-label="Zones de la carte">
          <div className="lab">{village ? 'Quartiers' : 'Zones et ennemis'}</div>
          {zones.map((z) => {
            const vue = quartierDevoile(aventure, partie, z.id);
            const lieux = quartierDe(aventure, z.id);
            const nom = lieux.map((l) => l.titre).join(' et ');
            const la = attente.filter((e) => lieux.some((l) => l.id === e.ici));
            return (
              <div key={z.id} className={`plateau-zone ${vue ? '' : 'cachee'} ${lieux.some((l) => l.id === scene.id) ? 'ici' : ''}`}>
                {!village && <span className="n">{z.numero}</span>}
                <span className="plateau-zone-nom">{village ? lieux.map((l) => <button key={l.id} type="button" className="lien-quartier" title="Ouvrir l’étape, sans rien dévoiler aux joueurs" onClick={() => ouvrirEtape(l.id)}>{l.titre}{lieux.length > 1 && <span className="petit doux">{STATUT[partie.scenes[l.id]?.statut ?? 'non-visitee']}</span>}</button>) : <strong>{z.titre}</strong>}<span className="petit"><Oeil cache={!vue} /> {vue ? 'Visible' : village ? 'Caché' : 'Cachée'}{village ? (lieux.length > 1 ? '' : STATUT[partie.scenes[z.id]?.statut ?? 'non-visitee']) : partie.scenes[z.id]?.statut === 'en-cours' ? ' · en cours' : ''}{la.length > 0 && <span className="plateau-zone-ennemis" title={la.map((e) => libelle(e.pion)).join(', ')}>· {la.length} ennemi{la.length > 1 ? 's' : ''}</span>}</span></span>
                {enJeu && la.length > 0 && <button className="btn petit alerte" aria-label={`Faire venir les ennemis de la zone ${z.numero}`} title="Ils entrent dans l’initiative là où ils sont, cachés aux joueurs"
                  onClick={() => maj((av, p) => faireVenir(av, p, la.map((e) => e.pion.id)))}>Faire venir</button>}
                <button className={`btn petit ${vue ? '' : 'contour-or'}`} aria-label={`${vue ? 'Recacher' : 'Dévoiler'} ${village ? nom : `la zone ${z.numero}`}`} onClick={() => maj((av, p) => revelerQuartier(av, p, z.id, !vue))}>{vue ? 'Recacher' : 'Dévoiler'}</button>
              </div>
            );
          })}
        </section>}
        <Plateau combat={plateau} actif={actif?.id} exploration={(id, x, y) => maj((av, p) => deplacerPion(av, p, scene.id, id, x, y))} ouvrirZone={village ? ouvrirEtape : undefined} />
      </div>
    </main>
  );
}
