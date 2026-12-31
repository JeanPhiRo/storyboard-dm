// Ajout d'un objet qui n'est pas dans le pack : la catégorie choisit les champs à remplir.
import { useEffect, useState } from 'react';
import { DessinObjet } from '../../../composants/DessinObjet';
import { Fenetre } from '../../../composants/Fenetre';
import { useMagasin } from '../../../etat/magasin';
import type { CategorieObjet } from '../../../modele/pack';
import { CATEGORIES, COULEURS, lireValeur, noterTrouvaille } from '../../../services/inventaire';
import { CLASSES } from '../../../services/personnages';

export function FenetreObjet({ fermer }: { fermer: () => void }) {
  const { maj, ajouterImage } = useMagasin();
  const [categorie, setCategorie] = useState<CategorieObjet>('potion');
  const [nom, setNom] = useState('');
  const [effet, setEffet] = useState('');
  const [description, setDescription] = useState('');
  const [couleur, setCouleur] = useState('Rouge');
  const [nombre, setNombre] = useState('1');
  const [valeur, setValeur] = useState('');
  const [classes, setClasses] = useState<string[]>([]);
  const [fichier, setFichier] = useState<File>();
  const [apercu, setApercu] = useState<string>();
  const [occupe, setOccupe] = useState(false);
  useEffect(() => {
    if (!fichier) return setApercu(undefined);
    const u = URL.createObjectURL(fichier);
    setApercu(u);
    return () => URL.revokeObjectURL(u);
  }, [fichier]);
  const potion = categorie === 'potion', parchemin = categorie === 'parchemin', ordinaire = categorie === 'ordinaire';
  const valider = async () => {
    setOccupe(true);
    const image = fichier && !ordinaire ? await ajouterImage(fichier) : undefined;
    if (image === null) { setFichier(undefined); setOccupe(false); return; }
    maj((av, p) => noterTrouvaille(av, p, {
      nom, categorie, description: description.trim(), valeurPo: lireValeur(valeur), ...(image && { image }),
      ...(!ordinaire && { effet: effet.trim() }), ...(potion && { couleur, quantite: Math.max(1, parseInt(nombre, 10) || 1) }), ...(parchemin && { classes }),
    }));
    fermer();
  };
  return (
    <Fenetre titre="Ajouter un objet" action="Ajouter" bloquee={!nom.trim() || occupe} valider={() => void valider()} fermer={fermer}>
      <div className="inv-choix" role="group" aria-label="Catégorie">{CATEGORIES.map(([id, , l]) => <button key={id} type="button" className={`btn petit ${id === categorie ? 'or' : ''}`} aria-pressed={id === categorie} onClick={() => setCategorie(id)}>{l}</button>)}</div>
      <div className="inv-saisie">
        {!ordinaire && <label className="inv-apercu" title="Choisir mon image">{apercu ? <img src={apercu} alt="" /> : <DessinObjet categorie={categorie} couleur={couleur} />}<span className="petit lien">Choisir mon image</span>
          <input type="file" accept="image/*" hidden onChange={(e) => { setFichier(e.target.files?.[0]); e.target.value = ''; }} /></label>}
        <div>
          <label className="petit">Nom<input className="champ" autoFocus value={nom} onChange={(e) => setNom(e.target.value)} /></label>
          <label className="petit">Valeur en po{potion ? ', pour une potion' : ''} (facultative)<input className="champ inv-valeur" inputMode="decimal" value={valeur} onChange={(e) => setValeur(e.target.value.replace(/[^\d.,]/g, '').slice(0, 9))} /></label>
          {potion && <div className="inv-potion">
            <div><span className="petit">Couleur : {couleur}</span><div className="inv-couleurs">{Object.entries(COULEURS).map(([c, hex]) => <button key={c} type="button" aria-label={c} title={c} aria-pressed={c === couleur} style={{ background: c === 'Incolore' ? 'transparent' : hex }} onClick={() => setCouleur(c)} />)}</div></div>
            <label className="petit">Nombre<input className="champ" inputMode="numeric" value={nombre} onChange={(e) => setNombre(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
          </div>}
          {parchemin && <div><span className="petit">Classes intéressées</span><div className="inv-classes">{CLASSES.map((c) => <button key={c} type="button" className={`pastille ${classes.includes(c) ? 'choisie' : ''}`} aria-pressed={classes.includes(c)} onClick={() => setClasses(classes.includes(c) ? classes.filter((x) => x !== c) : [...classes, c].sort())}>{c}</button>)}</div></div>}
        </div>
      </div>
      {!ordinaire && <label className="petit">Effet<input className="champ" value={effet} onChange={(e) => setEffet(e.target.value)} /></label>}
      <label className="petit">Description (facultative)<textarea className="champ" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
    </Fenetre>
  );
}
