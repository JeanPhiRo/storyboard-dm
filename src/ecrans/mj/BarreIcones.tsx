// Pendant un combat, le menu se réduit à des icônes : la place va à la carte.
import type { Page } from '../../etat/magasin';
import { BoutonMusique } from './combat/BoutonMusique';

const T: Record<Page | 'accueil', string> = {
  storyboard: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  pnj: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  quetes: 'M6 3h9l4 4v14H6zM9 12l2 2 4-4M9 18h6',
  bestiaire: 'M12 20c-3 0-5-1.5-5-4s2-4 5-4 5 1.5 5 4-2 4-5 4zM5 10v.1M9 6v.1M15 6v.1M19 10v.1',
  combat: 'M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M16 16l4 4M8 16l-4 4',
  journal: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM9 4v16M12 9h4',
  joueurs: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M17 14c2 .5 4 2 4 5',
  musique: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  accueil: 'M4 11l8-7 8 7v9h-6v-6h-4v6H4z',
};

export function BarreIcones({ pages, page, sceneId, ouvrir, accueil }: { pages: [Page, string][]; page: Page; sceneId: string; ouvrir: (p: Page) => void; accueil: () => void }) {
  const icone = (id: Page | 'accueil', libelle: string, clic: () => void) => (
    <button key={id} className="barre-icone" aria-label={libelle} title={libelle} aria-current={page === id ? 'page' : undefined} onClick={clic}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={id === 'bestiaire' ? 2.4 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={T[id]} /></svg>
    </button>
  );
  return (
    <nav className="barre-icones" aria-label="Navigation">
      {pages.map(([id, l]) => icone(id, l, () => ouvrir(id)))}
      <span className="espace" />
      <BoutonMusique sceneId={sceneId} />
      {icone('accueil', 'Accueil', accueil)}
    </nav>
  );
}
