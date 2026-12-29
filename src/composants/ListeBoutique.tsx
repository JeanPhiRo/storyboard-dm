// Articles d'une boutique, tels que les joueurs les voient : poids, prix du moment et stock. Sert à leur écran et à l'aperçu du MJ.
import type { VueJoueurs } from '../services/diffusion';

export function ListeBoutique({ boutique, titre, reduite = false }: { boutique: NonNullable<VueJoueurs['boutique']>; titre: string; reduite?: boolean }) {
  const lignes = Math.ceil(boutique.articles.length / 2);
  return (
    <div className={`vitrine ${reduite ? 'reduite' : ''}`}>
      <header><h1 className="t">{titre}</h1></header>
      <ul style={{ gridTemplateRows: `repeat(${lignes}, minmax(0, 1fr))` }}>
        {boutique.articles.map((a) => (
          <li key={a.id} className={a.stock === 0 ? 'epuise' : ''}>
            <span className="vitrine-nom"><strong>{a.nom}</strong>{a.description && <small>{a.description}</small>}</span>
            <span className="vitrine-poids">{a.poids}</span>
            <span className="vitrine-prix">{a.prix}</span>
            <span className="vitrine-stock">{a.stock === 0 ? 'Épuisé' : `${a.stock} en stock`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
