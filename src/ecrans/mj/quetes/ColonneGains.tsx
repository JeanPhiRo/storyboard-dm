// Tout ce qui a rapporté de l'expérience, du plus récent au plus ancien.
import { useMagasin } from '../../../etat/magasin';
import type { Gain } from '../../../modele/partie';
import { nomEtape } from '../../../services/etapes';
import { totalPx } from '../../../services/partie';

export function ColonneGains() {
  const { aventure, partie } = useMagasin();
  if (!aventure || !partie) return null;
  const evt = (g: Gain) => aventure.evenements.find((e) => e.id === g.ref);
  const titre = (g: Gain) => (g.type === 'combat' ? 'Combat' : g.type === 'evenement' ? evt(g)?.libelle ?? 'Événement' : g.motif ?? 'Attribution du MJ');
  const lieu = (g: Gain) => {
    if (g.type === 'mj') return 'Donnés par le MJ';
    const scene = g.type === 'combat' ? g.ref : evt(g)?.scene;
    return scene ? nomEtape(aventure, scene) : '';
  };
  const gains = [...(partie.gains ?? [])].reverse().sort((a, b) => b.heure - a.heure);
  return (
    <section className="carte suivi-colonne" aria-label="PX gagnés">
      <h2 className="t">PX gagnés <span className="petit doux">par personnage</span></h2>
      <div className="suivi-defile gains">
        {gains.length === 0 && <span className="petit doux">Aucun pour l’instant. Les événements et les combats arrivent ici tout seuls.</span>}
        {gains.map((g) => (
          <div key={g.id} className="gain">
            <i className={`gain-type ${g.type}`} />
            <div>
              <strong className="petit">{titre(g)}</strong>
              {g.monstres?.map((m) => <span key={`${m.nom}-${m.px}`} className="petit">{m.nom}{m.nombre > 1 && ` × ${m.nombre}`}, {m.px} PX{m.nombre > 1 && ' chacun'}</span>)}
              {lieu(g) && <span className="petit doux">{lieu(g)}</span>}
            </div>
            <span className="pastille suivi-px-evt">+{g.montant} PX</span>
          </div>
        ))}
      </div>
      <div className="gain-total"><span className="petit doux">{totalPx(partie)} PX pour tout le groupe</span><strong>{partie.px} PX</strong></div>
    </section>
  );
}
