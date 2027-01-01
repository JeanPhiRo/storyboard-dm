// Section d'une étape consacrée aux PNJ : qui est là. Ce que chacun peut dire ou révéler est sur sa fiche, ouverte par son nom.
import { useMagasin } from '../../../etat/magasin';
import type { Aventure, Pnj, Scene } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import { habitantsDe, montrerPresent, portraitsVus } from '../../../services/habitants';
import { Oeil } from '../combat/communs';
import { COULEUR_PNJ, Vignette, cadre, statutEcrit } from '../pnj/EcranPnj';

interface Props { aventure: Aventure; partie: Partie; scene: Scene; presents: Pnj[] }

/** Présents et vivants, avec le bouton qui les montre à côté de l'illustration et sur la carte du village. */
export function PnjPresents({ aventure, partie, scene, presents }: Props) {
  const { maj, aller } = useMagasin();
  const village = aventure.cartes.find((c) => c.id === scene.carte)?.village;
  if (presents.length === 0 && scene.pnj.length === 0 && !village) return null;
  const surCarte = habitantsDe(aventure, partie, scene.id);
  const aLImage = portraitsVus(aventure, partie).map((x) => x.id);
  /** Ce que les joueurs voient de lui. */
  const vu = (id: string) => {
    const image = !!partie.pnj[id]?.visible, h = surCarte.find((x) => x.pnj.id === id), carte = !!h?.montre && !h.dansLOmbre;
    // Son portrait accompagne l'illustration de ce lieu : tant que les joueurs regardent autre chose, il attend.
    if (image && !carte && !aLImage.includes(id)) return 'Visible avec l’illustration';
    if (image && !h) return village ? 'Image' : 'Visible';
    if (image) return carte ? 'Image et carte' : 'Image, et carte une fois le quartier dévoilé';
    return carte ? 'Carte seulement' : 'Caché';
  };
  return (
    <section className="carte">
      <h2 className="t titre-mj">PNJ présents</h2>
      {presents.length === 0 && <span className="petit doux">Personne ici.</span>}
      {presents.map((x) => {
        const e = partie.pnj[x.id], montre = !!e?.visible, texte = vu(x.id);
        return (
          <div key={x.id} className={`pnj-rang present ${cadre(e)}`}>
            <Vignette aventure={aventure} pnj={x} />
            <span className="pnj-rang-texte">
              <button type="button" className="lien-quartier" title="Ouvrir sa fiche" onClick={() => aller('pnj', { pnj: x.id })}>{x.nom}</button>
              <span className="petit" style={{ color: COULEUR_PNJ[e?.statut ?? 'inconnu'] }}>{statutEcrit(e)}</span>
            </span>
            <span className={`petit present-vu ${texte === 'Caché' ? 'cache' : ''}`}><Oeil cache={texte === 'Caché'} /> {texte}</span>
            <button className={`btn petit ${montre ? '' : 'contour-or'}`} aria-label={`${montre ? 'Cacher' : 'Montrer'} ${x.nom}`}
              title={montre ? undefined : `Portrait à côté de l’illustration${village ? ' et visage sur la carte, avec son nom s’il n’est plus « Inconnu »' : ''}`}
              onClick={() => maj((_, p) => montrerPresent(p, x.id, !montre))}>{montre ? 'Cacher' : 'Montrer'}</button>
          </div>
        );
      })}
    </section>
  );
}
