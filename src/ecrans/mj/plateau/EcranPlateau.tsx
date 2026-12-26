// Exploration d'une carte à zones : les pions du groupe à droite, et à gauche les zones que le MJ dévoile aux joueurs.
import { useMagasin } from '../../../etat/magasin';
import { bilanDe, ouvrirPreparation, viderPlateau } from '../../../services/combat';
import { deplacerPion, explorationDe } from '../../../services/exploration';
import { revelerScene, zoneDevoilee, zonesVoisines } from '../../../services/partie';
import { Oeil, Plateau } from '../combat/communs';

export function EcranPlateau() {
  const { aventure, partie, maj, aller } = useMagasin();
  const scene = aventure?.scenes.find((s) => s.id === partie?.sceneCourante);
  if (!aventure || !partie || !scene) return null;
  const zones = zonesVoisines(aventure, scene.id);
  const plateau = explorationDe(aventure, partie, scene.id);
  const combat = scene.creatures.length > 0 && !bilanDe(partie, scene.id);
  return (
    <main className="principal combat">
      <div className="combat-tete">
        <div><div className="lab">{scene.groupe}</div><h1 className="t">Zone {scene.numero} <span className="petit doux">{scene.titre}</span></h1></div>
        {plateau.combattants.some((c) => c.camp !== 'pj') && <button className="btn" title="Les pions des joueurs restent sur la carte" onClick={() => maj((_, p) => viderPlateau(p))}>Retirer les ennemis</button>}
        <button className="btn" onClick={() => aller('storyboard')}>Revenir au storyboard</button>
        {combat && <button className="btn or" onClick={() => { maj((av, p) => ouvrirPreparation(av, p, scene.id)); aller('combat'); }}>Préparer le combat</button>}
      </div>
      <div className="combat-zone">
        <section className="plateau-zones" aria-label="Zones de la carte">
          <div className="lab">Ce que voient les joueurs</div>
          {zones.map((z) => {
            const vue = zoneDevoilee(partie, z.id);
            return (
              <div key={z.id} className={`plateau-zone ${vue ? '' : 'cachee'} ${z.id === scene.id ? 'ici' : ''}`}>
                <span className="n">{z.numero}</span>
                <span className="plateau-zone-nom"><strong>{z.titre}</strong><span className="petit"><Oeil cache={!vue} /> {vue ? 'Visible' : 'Cachée'}{partie.scenes[z.id]?.statut === 'en-cours' ? ' · étape en cours' : ''}</span></span>
                <button className={`btn petit ${vue ? '' : 'contour-or'}`} aria-label={`${vue ? 'Recacher' : 'Dévoiler'} la zone ${z.numero}`} onClick={() => maj((_, p) => revelerScene(p, z.id, !vue))}>{vue ? 'Recacher' : 'Dévoiler'}</button>
              </div>
            );
          })}
        </section>
        <Plateau combat={plateau} exploration={(id, x, y) => maj((av, p) => deplacerPion(av, p, scene.id, id, x, y))} />
      </div>
    </main>
  );
}
