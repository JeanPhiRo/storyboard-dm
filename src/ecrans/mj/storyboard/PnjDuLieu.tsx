// Sections d'une étape consacrées aux PNJ : qui est là, et ce que chacun peut dire.
import { useMagasin } from '../../../etat/magasin';
import type { Aventure, Pnj, Scene } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import { habitantsDe, montrerPresent, portraitsVus } from '../../../services/habitants';
import { basculerInfoPnj } from '../../../services/partie';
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
      <h2 className="t">PNJ présents</h2>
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
              title={montre ? undefined : `Portrait à côté de l’illustration${village ? ' et visage sur la carte' : ''}, sans son nom`}
              onClick={() => maj((_, p) => montrerPresent(p, x.id, !montre))}>{montre ? 'Cacher' : 'Montrer'}</button>
          </div>
        );
      })}
    </section>
  );
}

/** Répliques et informations, PNJ par PNJ. */
export function Paroles({ aventure: _av, partie, scene, presents }: Props) {
  const maj = useMagasin((s) => s.maj);
  const bavards = presents.map((pnj) => ({ pnj, repliques: scene.dialogues.filter((d) => d.pnj === pnj.id) })).filter(({ pnj, repliques }) => repliques.length + pnj.infos.length > 0);
  if (bavards.length === 0) return null;
  return (
    <section className="carte">
      <h2 className="t">Dialogues et informations à révéler</h2>
      <div className={bavards.length > 1 ? 'grille2' : ''}>
        {bavards.map(({ pnj, repliques }) => (
          <div key={pnj.id} className="paroles">
            <h3 className="t">{pnj.nom}</h3>
            {repliques.map((d, i) => <div key={i} className="tuile"><span className="t" style={{ fontSize: 16 }}>« {d.texte} »</span>{d.quand && <div className="petit doux">{d.quand}</div>}</div>)}
            {pnj.infos.length > 0 && <div className="lab">Informations à révéler</div>}
            {pnj.infos.map((inf) => (
              <label key={inf.id} className="coche">
                <input type="checkbox" checked={!!partie.pnj[pnj.id]?.infos[inf.id]} onChange={() => maj((_, p) => basculerInfoPnj(p, pnj.id, inf.id))} />
                <span className="petit">{inf.texte}</span>
              </label>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
