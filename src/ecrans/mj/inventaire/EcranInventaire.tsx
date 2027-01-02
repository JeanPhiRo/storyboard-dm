// Inventaire du groupe : l'argent en haut, puis une colonne par catégorie. Chaque objet tient sur une ligne et se déplie.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { aRemettre, CATEGORIES, ficheDe, prendreObjet } from '../../../services/inventaire';
import { PanneauBourse } from './PanneauBourse';
import { LigneObjet } from './LigneObjet';
import { FenetreObjet } from './FenetreObjet';

export function EcranInventaire() {
  const { aventure, partie, maj } = useMagasin();
  const [ouverts, setOuverts] = useState<string[]>([]);
  const [ajout, setAjout] = useState(false);
  if (!aventure || !partie) return null;
  const objets = partie.inventaire.map((o) => ({ o, fiche: ficheDe(aventure, o) }));
  const retires = aRemettre(aventure, partie);
  const basculer = (id: string) => setOuverts((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  return (
    <main className="principal suivi">
      <PanneauBourse ajouter={() => setAjout(true)} />
      <div className="inv-colonnes">
        {CATEGORIES.map(([cat, titre]) => {
          const liste = objets.filter((x) => x.fiche.categorie === cat);
          const n = liste.reduce((t, x) => t + (cat === 'potion' ? x.o.quantite ?? 1 : 1), 0);
          const absents = retires.filter((x) => (x.categorie ?? 'ordinaire') === cat);
          return (
            <section key={cat} className="carte suivi-colonne" aria-label={titre}>
              <h2 className="t">{titre}{n > 0 && <span className="petit doux"> {n}</span>}</h2>
              <div className="suivi-defile inv-liste">
                {liste.length === 0 && absents.length === 0 && <span className="petit doux">{cat === 'ordinaire' ? 'Rien pour l’instant. Les trésors récupérés depuis une étape arrivent ici.' : 'Rien pour l’instant.'}</span>}
                {liste.map(({ o, fiche }) => <LigneObjet key={o.id} objet={o} fiche={fiche} ouvert={ouverts.includes(o.id)} basculer={() => basculer(o.id)} />)}
                {absents.map((x) => (
                  <div key={x.id} className="inv-objet inv-retire">
                    <span className="inv-nom"><strong>{x.nom}</strong><span className="petit">Hors de l’inventaire</span></span>
                    <button className="btn petit" aria-label={`Remettre dans l’inventaire : ${x.nom}`} onClick={() => maj((av, p) => prendreObjet(av, p, x.id))}>Remettre</button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      {ajout && <FenetreObjet fermer={() => setAjout(false)} />}
    </main>
  );
}
