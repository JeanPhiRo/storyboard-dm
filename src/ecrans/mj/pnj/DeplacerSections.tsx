// Place des sections d'une fiche : chacune est réduite à son titre, avec des flèches. Ne change que cette fiche.
import { useState } from 'react';
import { changerColonne, monterSection, type Places } from '../../../services/fiche';

export function DeplacerSections<S extends string>({ titres, fiche, duPack, depart, visibles, annuler, enregistrer }: { titres: Record<S, string>; /** « de Daran », « Gobelin ». */ fiche: string; /** Ordre de départ de cette fiche. */ duPack: Places<S>; depart: Places<S>; visibles: S[]; annuler(): void; enregistrer(p: Places<S>): void }) {
  const [places, setPlaces] = useState(depart);
  return (
    <section className="carte pnj-deplacer" aria-label="Déplacer les sections">
      <div className="ligne"><div><h2 className="t">Déplacer les sections</h2><span className="petit doux">Seule la fiche {fiche} change.</span></div><span className="espace" />
        <button className="btn petit" onClick={() => setPlaces(duPack)}>Remettre l’ordre de départ</button>
        <button className="btn petit" onClick={annuler}>Annuler</button>
        <button className="btn petit or" onClick={() => enregistrer(places)}>Enregistrer</button></div>
      <div className="pnj-corps">
        {places.map((c, n) => {
          const vues = c.filter((s) => visibles.includes(s));
          return <div key={n} className="pnj-colonne"><div className="lab">{n ? 'Colonne de droite' : 'Colonne de gauche'}</div>
            {vues.map((s, i) => <div key={s} className="pnj-deplacer-rang"><span className="t">{titres[s]}</span><span className="espace" />
              <button className="btn petit compact" title="Monter" aria-label={`Monter ${titres[s]}`} disabled={i === 0} onClick={() => setPlaces(monterSection(places, s, -1, visibles))}>↑</button>
              <button className="btn petit compact" title="Descendre" aria-label={`Descendre ${titres[s]}`} disabled={i === vues.length - 1} onClick={() => setPlaces(monterSection(places, s, 1, visibles))}>↓</button>
              <button className="btn petit compact" title={n ? 'Vers la gauche' : 'Vers la droite'} aria-label={`Passer ${titres[s]} ${n ? 'à gauche' : 'à droite'}`} onClick={() => setPlaces(changerColonne(places, s, visibles))}>{n ? '←' : '→'}</button>
            </div>)}
            {!vues.length && <span className="petit doux">Aucune section.</span>}
          </div>;
        })}
      </div>
    </section>
  );
}
