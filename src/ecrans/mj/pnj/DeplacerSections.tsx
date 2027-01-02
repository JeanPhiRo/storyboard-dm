// Place des sections d'une fiche : chacune est réduite à son titre, avec des flèches et un bouton pour la cacher ou l'afficher. Ne change que cette fiche.
import { useState, type ReactNode } from 'react';
import { changerColonne, monterSection, type Places } from '../../../services/fiche';

export function DeplacerSections<S extends string>({ titres, fiche, duPack, depart, cacheesAuDepart, visibles, annuler, enregistrer }: { titres: Record<S, string>; /** « de Daran », « Gobelin », « Zhentarim ». */ fiche: string; /** Ordre de départ de cette fiche. */ duPack: Places<S>; depart: Places<S>; cacheesAuDepart: string[]; visibles: S[]; annuler(): void; enregistrer(p: Places<S>, cachees: string[]): void }) {
  const [places, setPlaces] = useState(depart);
  const [cachees, setCachees] = useState(cacheesAuDepart);
  const rang = (s: string, titre: string, fleches?: ReactNode) => {
    const cachee = cachees.includes(s);
    return (
      <div key={s} className={`pnj-deplacer-rang ${cachee ? 'cachee' : ''}`}><span className="t">{titre}</span>{cachee && <span className="petit doux">cachée</span>}<span className="espace" />
        <button className="btn petit" aria-label={`${cachee ? 'Afficher' : 'Cacher'} la section ${titre}`} onClick={() => setCachees(cachee ? cachees.filter((x) => x !== s) : [...cachees, s])}>{cachee ? 'Afficher' : 'Cacher'}</button>
        {fleches}
      </div>
    );
  };
  return (
    <section className="carte pnj-deplacer" aria-label="Déplacer les sections">
      <div className="ligne"><div><h2 className="t">Déplacer les sections</h2><span className="petit doux">Seule la fiche {fiche} change.</span></div><span className="espace" />
        <button className="btn petit" onClick={() => setPlaces(duPack)}>Remettre l’ordre de départ</button>
        <button className="btn petit" onClick={annuler}>Annuler</button>
        <button className="btn petit or" onClick={() => enregistrer(places, cachees)}>Enregistrer</button></div>
      <div><div className="lab">À côté de l’image, toujours à la même place</div>{rang('description', 'Description')}</div>
      <div className="pnj-corps">
        {places.map((c, n) => {
          const vues = c.filter((s) => visibles.includes(s));
          return <div key={n} className="pnj-colonne"><div className="lab">{n ? 'Colonne de droite' : 'Colonne de gauche'}</div>
            {vues.map((s, i) => rang(s, titres[s], <>
              <button className="btn petit compact" title="Monter" aria-label={`Monter ${titres[s]}`} disabled={i === 0} onClick={() => setPlaces(monterSection(places, s, -1, visibles))}>↑</button>
              <button className="btn petit compact" title="Descendre" aria-label={`Descendre ${titres[s]}`} disabled={i === vues.length - 1} onClick={() => setPlaces(monterSection(places, s, 1, visibles))}>↓</button>
              <button className="btn petit compact" title={n ? 'Vers la gauche' : 'Vers la droite'} aria-label={`Passer ${titres[s]} ${n ? 'à gauche' : 'à droite'}`} onClick={() => setPlaces(changerColonne(places, s, visibles))}>{n ? '←' : '→'}</button>
            </>))}
            {!vues.length && <span className="petit doux">Aucune section.</span>}
          </div>;
        })}
      </div>
    </section>
  );
}
