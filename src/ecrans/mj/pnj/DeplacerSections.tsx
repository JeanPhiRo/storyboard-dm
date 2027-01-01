// Place des sections d'une fiche : chacune est réduite à son titre, avec des flèches. Ne change que la fiche de ce PNJ.
import { useState } from 'react';
import { SECTIONS, changerColonne, monterSection, type Places, type Section } from '../../../services/fiche';

export function DeplacerSections({ nom, duPack, depart, visibles, annuler, enregistrer }: { nom: string; /** Ordre de départ de ce PNJ. */ duPack: Places; depart: Places; visibles: Section[]; annuler(): void; enregistrer(p: Places): void }) {
  const [places, setPlaces] = useState(depart);
  return (
    <section className="carte pnj-deplacer" aria-label="Déplacer les sections">
      <div className="ligne"><div><h2 className="t">Déplacer les sections</h2><span className="petit doux">Seule la fiche de {nom} change.</span></div><span className="espace" />
        <button className="btn petit" onClick={() => setPlaces(duPack)}>Remettre l’ordre de départ</button>
        <button className="btn petit" onClick={annuler}>Annuler</button>
        <button className="btn petit or" onClick={() => enregistrer(places)}>Enregistrer</button></div>
      <div className="pnj-corps">
        {places.map((c, n) => {
          const vues = c.filter((s) => visibles.includes(s));
          return <div key={n} className="pnj-colonne"><div className="lab">{n ? 'Colonne de droite' : 'Colonne de gauche'}</div>
            {vues.map((s, i) => <div key={s} className="pnj-deplacer-rang"><span className="t">{SECTIONS[s]}</span><span className="espace" />
              <button className="btn petit compact" title="Monter" aria-label={`Monter ${SECTIONS[s]}`} disabled={i === 0} onClick={() => setPlaces(monterSection(places, s, -1, visibles))}>↑</button>
              <button className="btn petit compact" title="Descendre" aria-label={`Descendre ${SECTIONS[s]}`} disabled={i === vues.length - 1} onClick={() => setPlaces(monterSection(places, s, 1, visibles))}>↓</button>
              <button className="btn petit compact" title={n ? 'Vers la gauche' : 'Vers la droite'} aria-label={`Passer ${SECTIONS[s]} ${n ? 'à gauche' : 'à droite'}`} onClick={() => setPlaces(changerColonne(places, s, visibles))}>{n ? '←' : '→'}</button>
            </div>)}
            {!vues.length && <span className="petit doux">Aucune section.</span>}
          </div>;
        })}
      </div>
    </section>
  );
}
