// Fenêtre du second écran, tournée vers les joueurs. Elle n'affiche que ce que le MJ lui envoie.
import { useEffect, useState } from 'react';
import { canalJoueurs, type VueJoueurs } from '../../services/diffusion';
import { urlImage } from '../../etat/images';
import { CarteZones, cadrer } from '../../composants/CarteZones';

export function EcranJoueurs() {
  const [vue, setVue] = useState<VueJoueurs | null>(null);
  const [url, setUrl] = useState<string>();
  const packId = vue?.packId;

  useEffect(() => canalJoueurs(setVue), []);
  useEffect(() => {
    let actif = true;
    setUrl(undefined);
    if (packId && vue?.image) void urlImage(`${packId}/${vue.image}`).then((u) => { if (actif) setUrl(u); });
    return () => { actif = false; };
  }, [packId, vue?.image]);

  const pleinEcran = () => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.(); };

  return (
    <div onDoubleClick={pleinEcran} style={{ position: 'fixed', inset: 0, background: '#000', color: '#EEEAE0', overflow: 'hidden', cursor: 'default' }}>
      {!vue && <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#A8A49A' }}>En attente de l’écran du MJ… (double-clic pour le plein écran)</div>}
      {vue?.mode === 'illustration' && (
        <>
          {url ? (
            // L'illustration entière est toujours visible (contain), quel que soit le format de l'écran ;
            // le fond reprend la même image floutée pour éviter les bandes noires.
            <>
              <img src={url} alt="" aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px) brightness(0.45)', transform: 'scale(1.1)' }} />
              <img src={url} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
            </>
          ) : <div style={{ position: 'absolute', inset: 0, background: '#1E2029' }} />}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '120px 56px 48px', background: 'linear-gradient(transparent, rgba(0,0,0,0.85))' }}>
            <div className="lab" style={{ color: '#D4B26A', fontSize: 14 }}>{vue.surtitre}</div>
            <div className="t" style={{ fontSize: 56, lineHeight: '64px' }}>{vue.titre}</div>
            <div style={{ width: 80, height: 2, background: '#D4B26A', marginTop: 12 }} />
          </div>
        </>
      )}
      {vue?.mode === 'region' && (url
        ? <img src={url} alt="Carte de la région" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        : <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }} className="t">{vue.titre}</div>)}
      {vue?.mode === 'carte' && vue.carte && (
        <>
          <div style={{ position: 'absolute', inset: '96px 32px 48px' }}>
            <CarteZones carte={vue.carte} cadre={cadrer(vue.pions.length ? [vue.pions.map((p) => [p.x, p.y] as [number, number])] : vue.carte.zones.map((z) => z.points), vue.carte.taillecase * (vue.pions.length ? 6 : 2), (innerWidth - 64) / (innerHeight - 144))} zones={vue.carte.zones.map((z) => ({ ...z, etat: 'revelee' }))} grille pions={vue.pions} label="Carte explorée" />
          </div>
          <div style={{ position: 'absolute', left: 32, top: 24 }}>
            <div className="lab" style={{ color: '#D4B26A' }}>{vue.surtitre}</div>
            <div className="t" style={{ fontSize: 30, lineHeight: '36px' }}>{vue.titre}</div>
          </div>
          {vue.pions.length > 0 && (
            <div style={{ position: 'absolute', right: 32, bottom: 16, display: 'flex', gap: 16, fontSize: 13, color: '#A8A49A' }}>
              <span style={{ color: '#6FCF97' }}>● vos personnages</span><span style={{ color: '#F2867E' }}>● ennemis</span><span style={{ color: '#F0B35A' }}>● autre</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
