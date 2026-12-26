// Écran des joueurs, à côté du plateau : les ennemis que le MJ a révélés, sans leurs points de vie.
import type { EnnemiVu } from '../services/diffusion';

const STATUT = { indemne: 'Indemne', blesse: 'Blessé', chancelant: 'Chancelant', mort: 'Mort' };

export function PanneauEnnemis({ ennemis, images }: { ennemis: EnnemiVu[]; images: Record<string, string> }) {
  return (
    <aside className="ennemis-vus" aria-label="Ennemis révélés">
      <div className="lab">Ennemis révélés</div>
      <ul>
        {ennemis.map((e) => (
          <li key={e.id} className={e.statut}>
            <div className="ennemi-image">{e.image && images[e.image] && <img src={images[e.image]} alt="" />}</div>
            <div className="ennemi-texte">
              <div className="ennemi-ligne">
                <strong className="ennemi-code">{e.code}</strong>
                <span className="ennemi-arme">{e.arme}</span>
                <span className="ennemi-statut">{STATUT[e.statut]}</span>
              </div>
              {e.armure && <div className="ennemi-armure">{e.armure}</div>}
              {e.etats.length > 0 && <div className="ennemi-etats">{e.etats.join(', ')}</div>}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
