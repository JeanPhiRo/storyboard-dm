// Tout ce qui a rapporté de l'expérience, du plus récent au plus ancien.
import { useState } from 'react';
import { Fenetre } from '../../../composants/Fenetre';
import { useMagasin } from '../../../etat/magasin';
import type { Gain } from '../../../modele/partie';
import { nomEtape } from '../../../services/etapes';
import { retirable, retirerGain } from '../../../services/gains';
import { niveauPourPx, totalPx } from '../../../services/partie';

export function ColonneGains() {
  const { aventure, partie, maj } = useMagasin();
  const [erreur, setErreur] = useState<Gain | null>(null);
  if (!aventure || !partie) return null;
  const evt = (g: Gain) => aventure.evenements.find((e) => e.id === g.ref);
  const titre = (g: Gain) => (g.type === 'combat' ? 'Combat' : g.type === 'evenement' ? evt(g)?.libelle ?? 'Événement' : g.motif ?? 'Attribution du MJ');
  const lieu = (g: Gain) => {
    if (g.type === 'mj') return 'Donnés par le MJ';
    const scene = g.type === 'combat' ? g.ref : evt(g)?.scene;
    return scene ? nomEtape(aventure, scene) : '';
  };
  const gains = [...(partie.gains ?? [])].reverse().sort((a, b) => b.heure - a.heure);
  const reste = Math.max(0, partie.px - (erreur?.montant ?? 0)), niveau = niveauPourPx(reste);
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
            {retirable(partie, g) && <button className="btn compact" aria-label={`Retirer : ${titre(g)}, ${g.montant} PX`} title="Donnés par erreur ? Les retirer" onClick={() => setErreur(g)}>Retirer</button>}
            <span className="pastille suivi-px-evt">+{g.montant} PX</span>
          </div>
        ))}
      </div>
      <div className="gain-total"><span className="petit doux">{totalPx(partie)} PX pour tout le groupe</span><strong>{partie.px} PX</strong></div>
      {erreur && (
        <Fenetre titre={`Retirer ${erreur.montant} PX ?`} action="Retirer" danger fermer={() => setErreur(null)} valider={() => { maj((_, p) => retirerGain(p, erreur.id)); setErreur(null); }}>
          <p style={{ margin: 0 }}>« {titre(erreur)} » : chaque personnage passe de {partie.px} à <strong>{reste} PX</strong>.</p>
          {niveau < niveauPourPx(partie.px) && <p style={{ margin: 0, color: 'var(--alerte)' }}>Le groupe revient au niveau {niveau}. Le niveau écrit sur la fiche de chaque personnage ne change pas : corrigez-le dans « Joueurs » si besoin.</p>}
        </Fenetre>
      )}
    </section>
  );
}
