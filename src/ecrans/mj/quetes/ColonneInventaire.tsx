// Inventaire du groupe, avec une note libre par objet (qui le porte, à quoi il sert).
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { journaliser, noterObjet, nouvelId, retirerObjet } from '../../../services/partie';

export function ColonneInventaire() {
  const { aventure, partie, maj } = useMagasin();
  const [objet, setObjet] = useState('');
  if (!aventure || !partie) return null;
  const ajouter = () => {
    const nom = objet.trim(); if (!nom) return;
    maj((_, p) => journaliser({ ...p, inventaire: [...p.inventaire, { id: nouvelId('obj'), nom, note: '' }] }, 'tresor', nom));
    setObjet('');
  };
  return (
    <section className="carte suivi-colonne">
      <h2 className="t">Inventaire du groupe</h2>
      <div className="suivi-defile">
        {partie.inventaire.length === 0 && <span className="petit doux">Vide. Les trésors ajoutés depuis une étape arrivent ici.</span>}
        {partie.inventaire.map((o) => {
          const duPack = aventure.objets.find((x) => x.id === o.id);
          return (
            <div key={o.id} className="suivi-objet">
              <div className="suivi-objet-nom">
                <strong className="petit">{o.nom}</strong>
                {o.valeurPo !== undefined && <span className="petit suivi-recompense">{o.valeurPo} po</span>}
                <button className="suivi-retirer" title="Retirer de l’inventaire" aria-label={`Retirer ${o.nom}`} onClick={() => maj((_, p) => retirerObjet(p, o.id))}>×</button>
              </div>
              {duPack?.description && <span className="petit doux">{duPack.description}</span>}
              {duPack?.monnaie && <span className="petit doux">Pièces déjà versées dans la bourse.</span>}
              <input className="suivi-note petit" value={o.note} placeholder="Note : qui le porte…" aria-label={`Note sur ${o.nom}`} onChange={(e) => { const v = e.target.value; maj((_, p) => noterObjet(p, o.id, v)); }} />
            </div>
          );
        })}
      </div>
      <form className="suivi-ajout" onSubmit={(e) => { e.preventDefault(); ajouter(); }}>
        <input className="champ" placeholder="Objet trouvé" value={objet} onChange={(e) => setObjet(e.target.value)} aria-label="Objet trouvé" />
        <button className="btn petit" type="submit" disabled={!objet.trim()}>Ajouter</button>
      </form>
    </section>
  );
}
