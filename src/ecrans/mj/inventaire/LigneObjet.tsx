// Un objet de l'inventaire. Replié : ce qui sert en jeu (qui l'a, combien). Déplié : sa fiche et les actions.
import { Fragment, useState, type ReactNode } from 'react';
import { DessinObjet } from '../../../composants/DessinObjet';
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import type { ElementInventaire } from '../../../modele/partie';
import { boirePotion, changerStock, COULEURS, confierObjet, donnerPotion, donnerTrousse, ecrireValeur, estimerObjet, illustrerObjet, lecteurs, lireValeur, noterObjet, repartition, retirerObjet, utiliserTrousse, utilisees, type Fiche } from '../../../services/inventaire';

export function LigneObjet({ objet: o, fiche, ouvert, basculer }: { objet: ElementInventaire; fiche: Fiche; ouvert: boolean; basculer: () => void }) {
  const { aventure, partie, maj, ajouterImage } = useMagasin();
  const [saisie, setSaisie] = useState<string>(); // valeur en cours de frappe
  const url = useImage(aventure?.id, fiche.image);
  if (!aventure || !partie) return null;
  const { categorie } = fiche;
  const potion = categorie === 'potion', ordinaire = categorie === 'ordinaire';
  const { parts, reste } = repartition(partie, o);
  const parTrousse = potion ? fiche.utilisations : undefined;
  const restant = (n: number, persoId?: string) => (parTrousse ? n * parTrousse - utilisees(partie, o, persoId) : 0);
  const donner = (persoId: string, delta: 1 | -1) => maj((_, p) => (parTrousse ? donnerTrousse(p, o.id, persoId, delta, parTrousse) : donnerPotion(p, o.id, persoId, delta)));
  const classes = lecteurs(partie, fiche.classes);
  const porteur = partie.personnages.find((x) => x.id === o.porteur);

  const resume = (): ReactNode => {
    if (ordinaire) return null;
    if (potion) return <>{parts.filter((x) => x.n > 0).map((x) => `${x.perso.nom} ${x.n}${parTrousse ? ` (${restant(x.n, x.perso.id)}/${x.n * parTrousse})` : ''}`).join(' · ')}{reste > 0 && <>{reste < (o.quantite ?? 1) && ' · '}<span className="inv-manque">{reste} à répartir</span></>}</>;
    const lisent = classes.filter((c) => c.persos.length > 0).map((c) => c.classe).join(', ');
    return <>
      {categorie === 'parchemin' && fiche.classes.length > 0 && <>{lisent ? <span className="inv-lit">{lisent}</span> : 'Personne ne le lit'} · </>}
      {porteur ? `Porté par ${porteur.nom}` : <span className="inv-manque">Sans porteur</span>}
    </>;
  };
  const valeur = fiche.valeurPo;
  const estimer = () => {
    if (saisie === undefined) return;
    const v = lireValeur(saisie);
    if (v !== undefined || !saisie.trim()) maj((_, p) => estimerObjet(p, o.id, v));
    setSaisie(undefined);
  };
  const vignette = url ? <img src={url} alt="" /> : <DessinObjet categorie={categorie} couleur={fiche.couleur} dessin={fiche.dessin} />;
  return (
    <article className={`inv-objet ${ouvert ? 'ouvert' : ''}`}>
      <button className="inv-tete" aria-expanded={ouvert} onClick={basculer}>
        {!ordinaire && <span className="inv-image">{vignette}</span>}
        <span className="inv-nom"><strong>{o.nom}</strong>
          {ouvert && potion && fiche.couleur ? <span className="petit doux inv-couleur"><i style={{ background: fiche.couleur === 'Incolore' ? 'transparent' : COULEURS[fiche.couleur] }} />{fiche.couleur}</span> : !ouvert && !ordinaire && <span className="petit doux">{resume()}</span>}</span>
        {valeur !== undefined && <span className="petit suivi-recompense inv-prix" title={potion ? 'Valeur à l’unité' : 'Valeur'}>{ecrireValeur(valeur)} po</span>}
        {potion && <span className="n inv-nombre">×{o.quantite ?? 1}</span>}
        <svg className="inv-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d={ouvert ? 'M2 8l4-4 4 4' : 'M2 4l4 4 4-4'} fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" /></svg>
      </button>
      {ouvert && <>
        {categorie === 'parchemin' && classes.length > 0 && <div className="inv-classes" aria-label="Classes intéressées">{classes.map((c) => <span key={c.classe} className={`pastille ${c.persos.length ? 'inv-lit' : ''}`}>{[c.classe, c.persos.join(', ')].filter(Boolean).join(' · ')}</span>)}</div>}
        {fiche.effet && <span className="petit suivi-recompense">{fiche.effet}</span>}
        {fiche.description && <span className="petit doux">{fiche.description}</span>}
        {fiche.pieces && <span className="petit doux">Pièces déjà versées dans la bourse.</span>}
        {potion && (
          <div className="inv-parts">
            {parts.map(({ perso, n }) => (
              <Fragment key={perso.id}><div className={n ? '' : 'zero'}>
                <span>{perso.nom}</span>
                <button className="inv-pas" aria-label={`Reprendre une ${o.nom} à ${perso.nom}`} disabled={!n} onClick={() => donner(perso.id, -1)}>−</button>
                <b>{n}</b>
                <button className="inv-pas" aria-label={`Donner une ${o.nom} à ${perso.nom}`} disabled={reste < 1} onClick={() => donner(perso.id, 1)}>+</button>
                {!parTrousse && <button className="inv-pas inv-boire" style={{ visibility: n ? 'visible' : 'hidden' }} aria-label={`${perso.nom} boit une ${o.nom}`} onClick={() => maj((_, p) => boirePotion(p, o.id, perso.id))}>Boire</button>}
              </div>
              {!!parTrousse && n > 0 && <div className="inv-utilisations">
                <span className="doux">{restant(n, perso.id)} sur {n * parTrousse} utilisations</span>
                {utilisees(partie, o, perso.id) > 0 && <button className="lien petit doux" aria-label={`Rendre une utilisation à ${perso.nom}`} title="Cliqué par erreur : rend une utilisation" onClick={() => maj((_, p) => utiliserTrousse(p, o.id, perso.id, parTrousse, -1))}>Rendre</button>}
                <button className="inv-pas inv-boire" aria-label={`${perso.nom} utilise une ${o.nom}`} onClick={() => maj((_, p) => utiliserTrousse(p, o.id, perso.id, parTrousse))}>Utiliser</button>
              </div>}</Fragment>
            ))}
            <div>
              <span className={reste > 0 ? 'inv-manque' : 'inv-lit'}>{reste > 0 ? `${reste} à répartir` : 'Toutes réparties'}{!!parTrousse && reste > 0 && utilisees(partie, o) > 0 && ` (${restant(reste)}/${reste * parTrousse})`}</span>
              <span className="doux inv-stock">Stock</span>
              <button className="inv-pas" aria-label={`Une ${o.nom} de moins`} disabled={reste < 1} title={reste < 1 ? 'Reprends-en d’abord une à un personnage' : undefined} onClick={() => maj((_, p) => changerStock(p, o.id, -1))}>−</button>
              <button className="inv-pas" aria-label={`Une ${o.nom} de plus`} onClick={() => maj((_, p) => changerStock(p, o.id, 1))}>+</button>
            </div>
          </div>
        )}
        {!potion && !ordinaire && (
          <label className="inv-porteur petit"><span className="doux">Porté par</span>
            <select className="champ" value={porteur?.id ?? ''} aria-label={`Porteur : ${o.nom}`} onChange={(e) => { const v = e.target.value || undefined; maj((_, p) => confierObjet(p, o.id, v)); }}>
              <option value="">Personne</option>
              {partie.personnages.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
            </select>
          </label>
        )}
        <label className="inv-porteur petit"><span className="doux">Valeur</span>
          <input className="champ inv-valeur" inputMode="decimal" placeholder="?" aria-label={`Valeur en pièces d’or : ${o.nom}`} value={saisie ?? (valeur === undefined ? '' : ecrireValeur(valeur))}
            onChange={(e) => setSaisie(e.target.value.replace(/[^\d.,]/g, '').slice(0, 9))} onBlur={estimer} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
          <span className="doux">po{potion && valeur !== undefined && (o.quantite ?? 1) > 1 && ` · ${ecrireValeur(valeur * (o.quantite ?? 1))} en tout`}</span>
        </label>
        <input className="suivi-note petit" value={o.note} placeholder="Note" aria-label={`Note sur ${o.nom}`} onChange={(e) => { const v = e.target.value; maj((_, p) => noterObjet(p, o.id, v)); }} />
        <div className="inv-pied">
          {!ordinaire && <label className="lien petit doux">Changer l’image<input type="file" accept="image/*" hidden onChange={(e) => {
            const f = e.target.files?.[0]; e.target.value = '';
            if (f) void ajouterImage(f).then((chemin) => { if (chemin) maj((_, p) => illustrerObjet(p, o.id, chemin)); });
          }} /></label>}
          <span className="espace" />
          {!potion && <button className="lien petit inv-retirer" aria-label={`Retirer de l’inventaire : ${o.nom}`} onClick={() => maj((_, p) => retirerObjet(p, o.id))}>Retirer de l’inventaire</button>}
        </div>
      </>}
    </article>
  );
}
