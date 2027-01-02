// Fenêtre du second écran, tournée vers les joueurs. Elle n'affiche que ce que le MJ lui envoie.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { versEcran, type Pointeur } from '../../services/pointeur';
import { canalJoueurs, type VueJoueurs } from '../../services/diffusion';
import { SceneIllustree } from '../../composants/SceneIllustree';
import { oublierImages, urlImage, useImages } from '../../etat/images';
import { CarteZones, visagesJoueurs, imagesVisages, pionsJoueurs, cadreJoueurs } from '../../composants/CarteZones';
import { etendueDes, graduations } from '../../services/cases';
import { PanneauEnnemis } from '../../composants/PanneauEnnemis';
import { useTaille } from '../../composants/useTaille';
import { ListeBoutique } from '../../composants/ListeBoutique';
import { ImageReperes } from '../../composants/ImageReperes';

export function EcranJoueurs() {
  const [vue, setVue] = useState<VueJoueurs | null>(null);
  const [url, setUrl] = useState<string>();
  const packId = vue?.packId;

  const [pointeur, setPointeur] = useState<Pointeur>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const racine = useRef<HTMLDivElement>(null);
  // Change après chaque import de pack : l'image affichée est alors relue.
  const [lecture, setLecture] = useState(0);
  const canal = useRef<ReturnType<typeof canalJoueurs> | null>(null);
  useEffect(() => {
    canal.current = canalJoueurs(setVue, setPointeur, (id) => { oublierImages(id); setLecture((n) => n + 1); });
    return () => canal.current?.fermer();
  }, []);
  // Nouvelle version de l'app installée : cette fenêtre se recharge seule, puis redemande la vue au MJ.
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw?.controller) return;
    const recharger = () => location.reload();
    sw.addEventListener('controllerchange', recharger);
    return () => sw.removeEventListener('controllerchange', recharger);
  }, []);
  // Redessine quand la fenêtre change de taille (carte recadrée, pointeur replacé).
  const [taille, setTaille] = useState(0);
  useEffect(() => { const f = () => setTaille((t) => t + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useLayoutEffect(() => { setPos(racine.current ? versEcran(racine.current, pointeur) : null); }, [pointeur, vue, url, taille]);
  useEffect(() => {
    let actif = true;
    setUrl(undefined);
    if (packId && vue?.image) void urlImage(`${packId}/${vue.image}`).then((u) => { if (actif) setUrl(u); });
    return () => { actif = false; };
  }, [packId, vue?.image, lecture]);

  const carte = useRef<HTMLDivElement>(null);
  // En combat, place pour les nombres des cases, sous le titre et au-dessus de la légende.
  const [hautCarte, basCarte] = vue?.pions.length ? [120, 80] : [96, 48];
  const tailleCarte = useTaille(carte, vue?.mode === 'carte' && !!vue.carte);
  // Repères collés aux salles révélées, sinon ils flottent loin d'elles dans le noir.
  const etendue = vue?.carte?.zones.length ? etendueDes([...vue.carte.zones.flatMap((z) => z.points), ...vue.pions.map((p): [number, number] => [p.x, p.y])], vue.carte) : undefined;
  const decors = vue?.decors ?? [];
  const imagesDecors = useImages(packId, [...decors, ...(vue?.carte?.secrets ?? []), ...(vue?.carte?.passages ?? [])].map((d) => d.image), lecture);

  const imagesHabitants = useImages(packId, imagesVisages(vue ?? null), lecture);
  const ennemis = vue?.ennemis ?? [];
  const imagesEnnemis = useImages(packId, ennemis.flatMap((e) => e.image ?? []), lecture);
  // Place du panneau des ennemis, à droite du plateau (même largeur que dans la feuille de style).
  const droite = ennemis.length ? 32 + Math.min(460, Math.max(320, innerWidth * 0.24)) + 40 : 32;

  const forme = (innerWidth - 32 - droite) / (innerHeight - hautCarte - basCarte);
  // À chaque vue reçue, car la fenêtre du MJ a pu être rechargée.
  useEffect(() => { if (vue?.mode === 'carte') canal.current?.forme(forme); }, [vue, forme]);

  // Légende des couleurs : centrée juste sous la carte telle qu'elle est dessinée, après les nombres des cases.
  const bord = vue?.mode === 'carte' && vue.carte && vue.pions.some((p) => p.camp !== 'pj') ? graduations(vue.carte, cadreJoueurs(vue, forme), tailleCarte, 1, etendue).bord : undefined;

  const pleinEcran = () => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.(); };

  return (
    <div ref={racine} onDoubleClick={pleinEcran} style={{ position: 'fixed', inset: 0, background: '#000', color: '#EEEAE0', overflow: 'hidden', cursor: 'default' }}>
      {!vue && <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#A8A49A' }}>En attente de l’écran du MJ… (double-clic pour le plein écran)</div>}
      {vue?.mode === 'illustration' && (
        <>
          <SceneIllustree packId={packId} url={url} pnj={vue.pnj} lecture={lecture} />
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, ...(vue.pnj?.length && url ? { padding: '0 2vw 4vh' } : { padding: '120px 56px 48px', background: 'linear-gradient(transparent, rgba(0,0,0,0.85))' }) }}>
            <div className="lab" style={{ color: '#D4B26A', fontSize: 14 }}>{vue.surtitre}</div>
            <div className="t" style={{ fontSize: 56, lineHeight: '64px' }}>{vue.titre}</div>
            <div style={{ width: 80, height: 2, background: '#D4B26A', marginTop: 12 }} />
          </div>
        </>
      )}
      {vue?.boutique && <ListeBoutique boutique={vue.boutique} titre={vue.titre} />}
      {vue?.mode === 'region' && (url
        ? <ImageReperes url={url} reperes={vue.reperes ?? []} alt="Carte de la région" />
        : <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }} className="t">{vue.titre}</div>)}
      {vue?.mode === 'carte' && vue.carte && (
        <>
          <div ref={carte} style={{ position: 'absolute', inset: `${hautCarte}px ${droite}px ${basCarte}px 32px` }}>
            <CarteZones carte={vue.carte} imageCarte={url} cadre={cadreJoueurs(vue, forme)} zones={vue.carte.zones.map((z) => ({ ...z, etat: 'revelee' }))} grille decors={decors.map((d) => ({ ...d, url: imagesDecors[d.image] }))} secrets={vue.carte.secrets?.map((s) => ({ ...s, url: imagesDecors[s.image] }))} passages={vue.carte.passages?.map((s) => ({ ...s, url: imagesDecors[s.image] }))} pions={pionsJoueurs(vue, imagesHabitants)} visages={visagesJoueurs(vue, imagesHabitants)} reperes={vue.pions.length > 0 && !vue.carte.village ? { taille: tailleCarte, grand: true, etendue } : undefined} label="Carte explorée" />
            {bord && (
              <div className="legende-pions" style={{ left: (bord.gauche + bord.droite) / 2, top: bord.bas + (vue.carte.village ? 8 : 32) }}>
                <span style={{ color: '#6FCF97' }}>● vos personnages</span><span style={{ color: '#F2867E' }}>● ennemis</span><span style={{ color: '#F0B35A' }}>● autre</span>
              </div>
            )}
          </div>
          <div style={{ position: 'absolute', left: 32, top: 24 }}>
            <div className="lab" style={{ color: '#D4B26A' }}>{vue.surtitre}</div>
            <div className="t" style={{ fontSize: 30, lineHeight: '36px' }}>{vue.titre}</div>
          </div>
          {ennemis.length > 0 && <PanneauEnnemis ennemis={ennemis} images={imagesEnnemis} />}
        </>
      )}
      {pos && <div className="pointeur-mj" style={{ left: pos.x, top: pos.y }} aria-hidden />}
    </div>
  );
}
