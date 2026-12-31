// Recadrage d'un portrait : on glisse et on agrandit l'image dans le rond, tel qu'il sera sur le pion.
import { useEffect, useRef, useState } from 'react';
import { Fenetre } from '../../../composants/Fenetre';

const COTE = 280, SORTIE = 512;

export function FenetrePortrait({ fichier, valider, fermer }: { fichier: File; valider: (b: Blob) => void; fermer: () => void }) {
  const [url, setUrl] = useState<string>();
  const [taille, setTaille] = useState<{ l: number; h: number } | null>(null);
  const [illisible, setIllisible] = useState(false);
  const [zoom, setZoom] = useState(1);
  // Centre du rond, en part de l'image.
  const [centre, setCentre] = useState({ x: 0.5, y: 0.5 });
  const image = useRef<HTMLImageElement>(null);
  const prise = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  useEffect(() => { const u = URL.createObjectURL(fichier); setUrl(u); return () => URL.revokeObjectURL(u); }, [fichier]);
  const echelle = taille ? (COTE / Math.min(taille.l, taille.h)) * zoom : 1;
  const l = (taille?.l ?? 0) * echelle, h = (taille?.h ?? 0) * echelle;
  // L'image couvre toujours tout le rond.
  const borner = (x: number, y: number, ll = l, hh = h) => ({ x: Math.min(1 - COTE / 2 / ll, Math.max(COTE / 2 / ll, x)), y: Math.min(1 - COTE / 2 / hh, Math.max(COTE / 2 / hh, y)) });
  const agrandir = (z: number) => { setZoom(z); setCentre((c) => borner(c.x, c.y, (l / zoom) * z, (h / zoom) * z)); };
  const decouper = () => {
    const toile = document.createElement('canvas'); toile.width = SORTIE; toile.height = SORTIE;
    const cote = COTE / echelle;
    toile.getContext('2d')!.drawImage(image.current!, centre.x * taille!.l - cote / 2, centre.y * taille!.h - cote / 2, cote, cote, 0, 0, SORTIE, SORTIE);
    toile.toBlob((b) => { if (b) valider(b); }, 'image/webp', 0.9);
  };
  return (
    <Fenetre titre="Cadrer le portrait" action="Utiliser ce portrait" bloquee={!taille} valider={decouper} fermer={fermer}>
      {illisible ? <p>« {fichier.name} » n’est pas une image lisible. Choisis un fichier JPG, PNG ou WebP.</p> : <>
        <p className="petit doux">Glisse l’image pour centrer le visage, puis agrandis-la : le rond est ce que montrera le pion.</p>
        <div className="cadrage" style={{ width: COTE, height: COTE }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); prise.current = { x: e.clientX, y: e.clientY, cx: centre.x, cy: centre.y }; }}
          onPointerMove={(e) => { const p = prise.current; if (p && l) setCentre(borner(p.cx - (e.clientX - p.x) / l, p.cy - (e.clientY - p.y) / h)); }}
          onPointerUp={() => { prise.current = null; }} onPointerCancel={() => { prise.current = null; }}>
          {url && <img ref={image} src={url} alt="Portrait à cadrer" draggable={false} onError={() => setIllisible(true)}
            onLoad={(e) => { const i = e.currentTarget, t = { l: i.naturalWidth, h: i.naturalHeight }; setTaille(t); const k = COTE / Math.min(t.l, t.h); setCentre(borner(0.5, t.h > t.l ? 0.35 : 0.5, t.l * k, t.h * k)); }}
            style={{ width: l || undefined, height: h || undefined, left: COTE / 2 - centre.x * l, top: COTE / 2 - centre.y * h }} />}
          <span className="cadrage-rond" />
        </div>
        <label className="cadrage-zoom petit">Agrandir<input type="range" min="1" max="6" step="0.05" disabled={!taille} value={zoom} onChange={(e) => agrandir(Number(e.target.value))} /></label>
      </>}
    </Fenetre>
  );
}
