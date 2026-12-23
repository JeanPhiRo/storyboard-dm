// Pointeur du MJ montré sur l'écran des joueurs. La position voyage dans le repère du contenu
// (pixels de la carte SVG, ou fraction de l'image), pas de la fenêtre : elle reste juste
// quelles que soient la taille et la forme des deux écrans.
export type Pointeur = { espace: 'svg' | 'image'; x: number; y: number } | null;

/** Rectangle réellement occupé par une image affichée en `object-fit: contain`. */
function zoneImage(img: HTMLImageElement) {
  const r = img.getBoundingClientRect();
  const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
  const k = Math.min(r.width / iw, r.height / ih);
  const w = iw * k, h = ih * k;
  return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, w, h };
}

function cible(racine: HTMLElement) {
  const img = racine.querySelector<HTMLImageElement>('img[data-pointeur]');
  if (img) return { img };
  const svg = racine.querySelector<SVGSVGElement>('svg');
  return svg ? { svg } : null;
}

/** Position de la souris (écran) → position dans le contenu, ou null hors du contenu. */
export function versContenu(racine: HTMLElement, cx: number, cy: number): Pointeur {
  const c = cible(racine);
  if (c?.img) {
    const z = zoneImage(c.img);
    const x = (cx - z.left) / z.w, y = (cy - z.top) / z.h;
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { espace: 'image', x, y } : null;
  }
  if (c?.svg) {
    const m = c.svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { espace: 'svg', x: p.x, y: p.y };
  }
  return null;
}

/** Position dans le contenu → position à l'écran (relative à la fenêtre), ou null. */
export function versEcran(racine: HTMLElement, p: Pointeur): { x: number; y: number } | null {
  if (!p) return null;
  const c = cible(racine);
  if (p.espace === 'image' && c?.img) {
    const z = zoneImage(c.img);
    return { x: z.left + p.x * z.w, y: z.top + p.y * z.h };
  }
  if (p.espace === 'svg' && c?.svg) {
    const m = c.svg.getScreenCTM();
    if (!m) return null;
    const q = new DOMPoint(p.x, p.y).matrixTransform(m);
    return { x: q.x, y: q.y };
  }
  return null;
}
