// Aperçu, côté MJ, de ce que montre l'écran des joueurs. Quand la souris le survole,
// un pointeur apparaît au même endroit sur l'écran des joueurs.
import { useRef, useState } from 'react';
import { pointer, useMagasin } from '../../../etat/magasin';
import { useImage, useImages } from '../../../etat/images';
import { vueJoueurs } from '../../../services/diffusion';
import { versContenu } from '../../../services/pointeur';
import { BoutonsEcran, ModesEcran } from '../Cadre';
import { CarteZones, cadreJoueurs, imagesVisages, pionsJoueurs, visagesJoueurs } from '../../../composants/CarteZones';
import { ListeBoutique } from '../../../composants/ListeBoutique';
import { SceneIllustree } from '../../../composants/SceneIllustree';
import { ImageReperes } from '../../../composants/ImageReperes';
import type { Partie } from '../../../modele/partie';

/** L'écran des joueurs en réduction, qui sert aussi de pavé pour le pointeur. */
export function VueApercu({ grand = false, ecran }: { grand?: boolean; ecran?: Partie['ecran'] }) {
  const { aventure, partie, pointeurActif } = useMagasin();
  // ecran : ce que verraient les joueurs dans un autre mode (survol des boutons), sans rien leur envoyer.
  const vue = aventure && partie ? vueJoueurs(aventure, ecran ? { ...partie, ecran } : partie) : null;
  const url = useImage(aventure?.id, vue?.image);
  const decors = vue?.decors ?? [];
  const imagesDecors = useImages(aventure?.id, [...decors, ...(vue?.carte?.secrets ?? []), ...(vue?.carte?.passages ?? [])].map((d) => d.image));
  const imagesHabitants = useImages(aventure?.id, imagesVisages(vue));
  const racine = useRef<HTMLDivElement>(null);
  const [survol, setSurvol] = useState(false);
  if (!vue) return null;
  // Le pointeur ne part vers les joueurs que depuis le grand aperçu, case cochée.
  const actif = grand && !ecran && pointeurActif && vue.mode !== 'noir';
  const bouger = (e: React.PointerEvent) => { if (actif && racine.current) pointer(versContenu(racine.current, e.clientX, e.clientY)); };
  const sortir = () => { setSurvol(false); pointer(null); };
  return (
    <div ref={racine} onPointerEnter={() => setSurvol(true)} onPointerMove={bouger} onPointerLeave={sortir}
      style={{ aspectRatio: '16 / 10', background: '#000', borderRadius: grand ? 16 : 14, overflow: 'hidden', position: 'relative', cursor: actif ? 'crosshair' : 'default',
        border: `${grand ? 2 : 1}px solid ${survol && actif ? 'var(--or)' : 'var(--bordure)'}` }}>
      {vue.boutique && <ListeBoutique boutique={vue.boutique} titre={vue.titre} reduite={!grand} />}
      {vue.mode === 'noir' && <div className="vide petit">Écran noir</div>}
      {vue.mode === 'illustration' && (url || vue.pnj?.length
        ? <SceneIllustree packId={aventure?.id} url={url} pnj={vue.pnj} />
        : <div className="vide petit">Pas d’image pour cette scène : les joueurs voient le titre.</div>)}
      {vue.mode === 'region' && (url
        ? <ImageReperes url={url} reperes={vue.reperes} grand={grand} />
        : <div className="vide petit">Pas d’image pour cette scène : les joueurs voient le titre.</div>)}
      {vue.mode === 'carte' && vue.carte && (vue.carte.zones.length || vue.image
        ? <CarteZones carte={vue.carte} imageCarte={url} cadre={cadreJoueurs(vue, 16 / 10)} zones={vue.carte.zones.map((z) => ({ ...z, etat: 'revelee' as const }))} grille decors={decors.map((d) => ({ ...d, url: imagesDecors[d.image] }))} secrets={vue.carte.secrets?.map((s) => ({ ...s, url: imagesDecors[s.image] }))} passages={vue.carte.passages?.map((s) => ({ ...s, url: imagesDecors[s.image] }))} pions={pionsJoueurs(vue, imagesHabitants)} visages={visagesJoueurs(vue, imagesHabitants)} label="Aperçu de la carte des joueurs" />
        : <div className="vide petit">Rien de révélé sur cette carte.</div>)}
      <div style={{ position: 'absolute', left: 10, bottom: 8, fontSize: grand ? 15 : 12, color: '#EEEAE0', textShadow: '0 1px 3px #000', pointerEvents: 'none' }}>{!vue.boutique && vue.titre}</div>
      {survol && actif && <div style={{ position: 'absolute', right: 10, top: 8, fontSize: 12, color: 'var(--or)', textShadow: '0 1px 3px #000', pointerEvents: 'none' }}>Les joueurs voient ton pointeur</div>}
    </div>
  );
}

/** Case qui autorise le pointeur sur l'écran des joueurs. */
function CasePointeur() {
  const { pointeurActif, activerPointeur } = useMagasin();
  return (
    <label className="coche">
      <input type="checkbox" checked={pointeurActif} onChange={(e) => activerPointeur(e.target.checked)} />
      <span className="petit">Montrer mon pointeur aux joueurs</span>
    </label>
  );
}

export function ApercuJoueurs() {
  return (
    <section className="carte" style={{ padding: '14px 16px' }}>
      <div className="ligne" style={{ gap: 6, flexWrap: 'nowrap' }}><h2 className="t" style={{ flex: 1, fontSize: 20, whiteSpace: 'nowrap' }}>Écran joueurs</h2><BoutonsEcran /></div>
      <VueApercu />
      <div className="segment-plein"><ModesEcran /></div>
    </section>
  );
}

/** Grand aperçu par-dessus l'écran du MJ, pour pointer avec précision. */
export function GrandApercu() {
  const { apercu, fermerApercu, pointeurActif, activerPointeur } = useMagasin();
  if (!apercu) return null;
  return (
    <div role="dialog" aria-label="Aperçu de l’écran joueurs" tabIndex={-1}
      onKeyDownCapture={(e) => {
        if (e.key === 'Escape') fermerApercu();
        // Barre d'espace : coche ou décoche le pointeur, une seule fois, sans activer le bouton ou la case qui a le focus.
        if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) activerPointeur(!pointeurActif); }
      }}
      onKeyUpCapture={(e) => { if (e.key === ' ' || e.code === 'Space') e.preventDefault(); }}
      ref={(el) => el?.focus()} onClick={(e) => { if (e.target === e.currentTarget) fermerApercu(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <div style={{ width: 'min(100%, calc((100vh - 120px) * 1.6))', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="ligne"><h2 className="t" style={{ flex: 1 }}>Écran joueurs</h2>
          <CasePointeur />
          <span className="petit doux">Espace : pointeur oui/non · Échap : fermer</span>
          <button className="btn petit" onClick={fermerApercu}>Fermer</button></div>
        <VueApercu grand />
      </div>
    </div>
  );
}
