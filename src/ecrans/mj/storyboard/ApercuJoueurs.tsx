// Aperçu, côté MJ, de ce que montre l'écran des joueurs.
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { vueJoueurs } from '../../../services/diffusion';
import { CarteZones, cadrer } from '../../../composants/CarteZones';
import { ouvrirEcranJoueurs } from '../Cadre';

export function ApercuJoueurs() {
  const { aventure, partie } = useMagasin();
  const vue = aventure && partie ? vueJoueurs(aventure, partie) : null;
  const url = useImage(aventure?.id, vue?.image);
  if (!vue) return null;
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="ligne"><h2 className="t">Écran joueurs</h2><span className="espace" /><button className="btn petit" onClick={ouvrirEcranJoueurs}>Ouvrir</button></div>
      <div style={{ aspectRatio: '16 / 10', background: '#000', borderRadius: 14, overflow: 'hidden', border: '1px solid var(--bordure)', position: 'relative' }}>
        {vue.mode === 'noir' && <div className="vide petit">Écran noir</div>}
        {(vue.mode === 'illustration' || vue.mode === 'region') && (url
          ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: vue.mode === 'region' ? 'contain' : 'cover' }} />
          : <div className="vide petit">Pas d’image pour cette scène : les joueurs voient le titre.</div>)}
        {vue.mode === 'carte' && vue.carte && (vue.carte.zones.length
          ? <CarteZones carte={vue.carte} cadre={cadrer(vue.pions.length ? [vue.pions.map((p) => [p.x, p.y] as [number, number])] : vue.carte.zones.map((z) => z.points), vue.carte.taillecase * (vue.pions.length ? 6 : 2), 16 / 10)} zones={vue.carte.zones.map((z) => ({ ...z, etat: 'revelee' as const }))} grille pions={vue.pions} label="Aperçu de la carte des joueurs" />
          : <div className="vide petit">Aucune zone révélée.</div>)}
        <div style={{ position: 'absolute', left: 10, bottom: 8, fontSize: 12, color: '#EEEAE0', textShadow: '0 1px 3px #000' }}>{vue.titre}</div>
      </div>
    </section>
  );
}
