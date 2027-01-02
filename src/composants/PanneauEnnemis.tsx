// Écran des joueurs, à côté du plateau : les ennemis que le MJ a révélés, sans leurs points de vie ni leur CA.
import type { EnnemiVu } from '../services/diffusion';

const STATUT = { indemne: 'Indemne', blesse: 'Blessé', chancelant: 'Chancelant', assomme: 'Assommé', mort: 'Mort' };

export function PanneauEnnemis({ ennemis, images }: { ennemis: EnnemiVu[]; images: Record<string, string> }) {
  return (
    <aside className="ennemis-vus" aria-label="Ennemis révélés">
      <div className="lab">Ennemis révélés</div>
      <ul>
        {ennemis.map((e) => (
          <li key={e.id} className={e.statut}>
            <div className={`ennemi-carte ${e.etats.length > 0 ? 'avec-etats' : ''}`}>
              <div className="ennemi-image">{e.image && images[e.image] && <img src={images[e.image]} alt="" />}</div>
              <div className="ennemi-texte">
                {e.arme && <div>{e.arme}</div>}
                {e.equipement.length > 0 && <div className="ennemi-equipement">{e.equipement.map((x) => <div key={x}>{x}</div>)}</div>}
                {e.etats.length > 0 && <div className="ennemi-etats">{e.etats.join(', ')}</div>}
              </div>
              <div className="ennemi-identite">
                <strong className="ennemi-code">{e.code}</strong>
                {e.nom && <div className="ennemi-nom">{e.nom}</div>}
              </div>
              <span className="ennemi-statut">{STATUT[e.statut]}</span>
            </div>
          </li>
        ))}
      </ul>
      {/* Le trait à gauche de chaque carte : les mêmes classes lui donnent sa couleur. */}
      <div className="ennemis-legende">
        {(['indemne', 'blesse', 'chancelant', 'assomme', 'mort'] as const).map((s) => <span key={s} className={s}>{STATUT[s]}</span>)}
      </div>
    </aside>
  );
}
