// Carte dessinée à partir des zones du pack. Sert trois fois : carte MJ cliquable,
// carte propre des joueurs (zones révélées seulement) et plateau léger de combat.
import { useRef, useState } from 'react';
import type { Carte, Point } from '../modele/pack';
import type { Camp } from '../modele/partie';
import type { VueJoueurs } from '../services/diffusion';
import { ReperesCases } from './ReperesCases';
import { flecheVers } from '../services/fleche';
import type { Etendue } from '../services/cases';

export interface ZoneDessin { id: string; points: Point[]; numero?: number; etat: 'revelee' | 'cachee' | 'courante'; /** Carte du MJ : zone que les joueurs ne voient pas encore. */ voilee?: boolean;
  /** Village : nom écrit sur la carte, à cet endroit. */
  nom?: string; etiquette?: Point; }
type Cadrage = { x: number; y: number; taille: number };

/** Image ronde, recadrée sur le visage. */
function Rond({ url, cadrage, R, terne, gris }: { url: string; cadrage?: Cadrage; R: number; terne?: boolean; /** Mort ou assommé : gris, mais encore lisible. */ gris?: boolean }) {
  return (
    <foreignObject x={-R} y={-R} width={2 * R} height={2 * R} opacity={terne ? 0.6 : 1} pointerEvents="none">
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', filter: gris ? 'grayscale(1) brightness(1.25)' : terne ? 'saturate(0.35)' : undefined }}>
        <img src={url} alt="" style={cadrage ? { position: 'absolute', left: '50%', top: '50%', maxWidth: 'none', width: `${100 / cadrage.taille}%`, transform: `translate(${-cadrage.x * 100}%, ${-cadrage.y * 100}%)` } : { width: '100%' }} />
      </div>
    </foreignObject>
  );
}

export interface PionDessin { id: string; court: string; /** PNJ connu : écrit sous le pion, avant ses états. */ nom?: string; /** PNJ du groupe : ses initiales, comme un personnage. */ etiquette?: string; camp: Camp; x: number; y: number; ko: boolean; /** À 0 PV, mais vivant. */ assomme?: boolean; /** Écrits sous le pion. */ etats?: string[]; cache?: boolean; actif?: boolean; choisi?: boolean;
  /** Ennemi que le tireur sélectionné peut viser sans désavantage. */
  visable?: boolean;
  /** Ennemi de la carte qui ne participe pas au combat en cours. */
  attente?: boolean;
  /** PNJ : son visage remplace son code. */
  url?: string; cadrage?: Cadrage; }

/** PNJ sur la carte d'un village : son visage dans un rond. */
export interface VisageDessin { id: string; x: number; y: number; url?: string; initiales?: string; cadrage?: Cadrage; couleur: string; nom?: string; /** Avec le groupe : même taille qu'un personnage, et ses initiales au lieu du nom. */ compagnon?: boolean; etiquette?: string; cache?: boolean; choisi?: boolean }

/** Visages des PNJ que voient les joueurs, avec le nom de ceux qu'ils connaissent. */
export const visagesJoueurs = (vue: VueJoueurs, images: Record<string, string>): VisageDessin[] => (vue.habitants ?? []).map((h, i) =>
  ({ id: String(i), x: h.x, y: h.y, url: images[h.image ?? ''], initiales: '?', cadrage: h.cadrage, nom: h.nom, compagnon: h.compagnon, etiquette: h.etiquette, couleur: h.compagnon ? '#6FCF97' : '#F0B35A' }));

/** Images dont la carte des joueurs a besoin pour les visages. */
export const imagesVisages = (vue: VueJoueurs | null): string[] => [...(vue?.habitants ?? []), ...(vue?.pions ?? []).map((x) => x.visage)].flatMap((h) => h?.image ?? []);
export const pionsJoueurs = (vue: VueJoueurs, images: Record<string, string>): PionDessin[] => vue.pions.map(({ visage, ...x }) => ({ ...x, url: images[visage?.image ?? ''], cadrage: visage?.cadrage }));

/** Portée normale du tireur sélectionné. `genee` : un ennemi au contact donne un désavantage à tous ses tirs. */
export interface PorteeDessin { x: number; y: number; r: number; genee: boolean }

/** Objet posé sur la carte, sous les pions. Position = centre, angle en degrés dans le sens horaire. */
export interface DecorPose { id: string; url?: string; x: number; y: number; largeur: number; hauteur: number; angle: number }

/** Rose des vents et échelle, dans un coin vide de la carte : hors des zones, donc jamais masquées. */
function Legende({ x, y, pas, metres }: { x: number; y: number; pas: number; metres: number }) {
  const R = pas * 0.9, pointe = (a: number, r: number) => <g key={a} transform={`rotate(${a})`}>
    <path d={`M0 ${-r}L${r * 0.17} ${-r * 0.17}L0 0Z`} fill="#F4EAD0" /><path d={`M0 ${-r}L${-r * 0.17} ${-r * 0.17}L0 0Z`} fill="#8D8064" /></g>;
  return (
    <g className="legende-carte" transform={`translate(${x} ${y})`} pointerEvents="none" style={{ fontFamily: 'var(--titre)' }} fill="#F4EAD0" textAnchor="middle">
      <circle r={R * 0.62} fill="none" stroke="#8D8064" strokeWidth={pas / 40} />
      {[45, 135, 225, 315].map((a) => pointe(a, R * 0.55))}{[0, 90, 180, 270].map((a) => pointe(a, R))}
      <text y={-R * 1.15} fontSize={pas * 0.46}>N</text>
      <text y={R * 1.6} fontSize={pas * 0.4}>{`1 case = ${metres.toFixed(metres % 1 ? 2 : 0).replace('.', ',')} m`}</text>
    </g>
  );
}

/** Lieu secret révélé : son dessin et son nom. Dans un quartier encore caché, la carte n'apparaît qu'autour de lui. */
export interface SecretDessin { id: string; nom: string; url?: string; x: number; y: number; largeur: number; hauteur: number }
/** Porte secrète ou piège. `cache` : le MJ seul le voit. */
export interface PassageDessin { id: string; nom?: string; url?: string; x: number; y: number; largeur: number; hauteur: number; cache?: boolean; choisi?: boolean }
const autour = (s: Pick<SecretDessin, 'largeur'>) => s.largeur * 0.95;

const TIR = '#6FC3F7';
const COULEUR: Record<Camp, string> = { pj: '#6FCF97', monstre: '#F2867E', pnj: '#F0B35A' };

interface Props {
  carte: Pick<Carte, 'largeur' | 'hauteur' | 'taillecase' | 'decor' | 'village'> & Partial<Pick<Carte, 'legende' | 'caseMetres'>>;
  zones: ZoneDessin[];
  imageFond?: string;
  /** Image montrable aux joueurs, limitée aux zones visibles s'il y en a. Sa grille est déjà dessinée. */
  imageCarte?: string;
  grille?: boolean;
  numeros?: boolean;
  pions?: PionDessin[];
  visages?: VisageDessin[];
  decors?: DecorPose[];
  secrets?: SecretDessin[];
  passages?: PassageDessin[];
  choisirPassage?: (id: string) => void;
  decorChoisi?: string;
  deplacerDecor?: (id: string, x: number, y: number) => void;
  choisirDecor?: (id: string) => void;
  liens?: [string, string][];
  portee?: PorteeDessin;
  rayonPion?: number;
  surZone?: (id: string) => void;
  /** Seul le numéro est cliquable, pas toute la zone : les pions se déplacent autour. */
  surNumero?: (id: string) => void;
  deplacer?: (id: string, x: number, y: number) => void;
  /** Fin du glissement d'un pion. */
  poser?: (id: string) => void;
  choisirPion?: (id: string) => void;
  style?: React.CSSProperties;
  label: string;
  cadre?: [number, number, number, number];
  /** Lettres et nombres autour de la carte. Le parent garde une marge des quatre côtés. */
  reperes?: { taille: [number, number]; grand?: boolean; etendue?: Etendue };
}

export function CarteZones({ carte, zones, imageFond, imageCarte, grille, numeros, pions = [], visages = [], decors = [], secrets = [], passages = [], choisirPassage, decorChoisi, deplacerDecor, choisirDecor, liens = [], portee, rayonPion, surZone, surNumero, deplacer, poser, choisirPion, style, label, cadre, reperes }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const glisse = useRef<string | null>(null);
  // Départ du geste : un pion simplement cliqué est choisi, un pion glissé est seulement déplacé.
  const depart = useRef<{ id: string; x: number; y: number; bouge: boolean } | null>(null);
  // Objet en cours de glissement, avec l'écart entre la souris et son centre.
  const objet = useRef<{ id: string; dx: number; dy: number } | null>(null);
  // Pendant un glissement, le cadre reste celui du départ : sinon la carte bougerait sous le pion.
  const [cadreGele, setCadreGele] = useState<Props['cadre']>();
  const vue = cadreGele ?? cadre;
  const pas = carte.taillecase;
  const r = rayonPion ?? pas * 0.42;
  // Les traits suivent la taille des pions, quel que soit le repère de la carte.
  const trait = r / 10.5;
  // Une flèche par cible, de la couleur du camp qui attaque.
  const fleches = liens.flatMap(([a, b]) => {
    const de = pions.find((p) => p.id === a), vers = pions.find((p) => p.id === b);
    const f = de && vers && flecheVers(de, vers, r, (vers.actif || vers.choisi || vers.visable ? 8 : 3) * trait, liens.some(([c, d]) => c === b && d === a), pions.filter((p) => p !== de && p !== vers));
    return f ? [{ ...f, id: `${a}-${b}`, couleur: COULEUR[de.camp] }] : [];
  });
  // Au village, les visages sont espacés : leur nom s'écrit juste dessous. Ailleurs, il évite les pions voisins, comme les états.
  const rayonVisage = (v: VisageDessin) => r * (v.compagnon ? 1 : carte.village ? 1.55 : 1.15);
  const etiquettes = placerEtats([...pions, ...(carte.village ? [] : visages.map((v) => ({ id: `visage-${v.id}`, court: '', nom: v.nom, x: v.x, y: v.y, choisi: v.choisi, rayon: rayonVisage(v) })))], r, trait);
  const visibles = zones.filter((z) => z.etat !== 'cachee');
  const clipId = `clip-${label.replace(/\W/g, '')}`;

  function pointSvg(e: React.MouseEvent): [number, number] {
    const el = svg.current;
    if (!el) return [0, 0];
    const pt = el.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const m = el.getScreenCTM();
    if (!m) return [0, 0];
    const p = pt.matrixTransform(m.inverse());
    return [p.x, p.y];
  }
  function position(e: React.PointerEvent): [number, number] {
    const [x, y] = pointSvg(e);
    return [Math.round(x / pas - 0.5) * pas + pas / 2, Math.round(y / pas - 0.5) * pas + pas / 2];
  }
  // Deux lieux dans un même quartier : le clic ouvre celui dont le nom est le plus proche.
  function viser(e: React.MouseEvent, z: ZoneDessin): string {
    const [x, y] = pointSvg(e);
    const loin = (k: ZoneDessin) => Math.hypot((k.etiquette?.[0] ?? 0) - x, (k.etiquette?.[1] ?? 0) - y);
    return zones.filter((k) => String(k.points) === String(z.points)).reduce((a, b) => (loin(b) < loin(a) ? b : a)).id;
  }
  const lacher = () => { if (glisse.current && depart.current?.bouge) poser?.(glisse.current); glisse.current = null; objet.current = null; depart.current = null; setCadreGele(undefined); };

  return (
    <>
    {reperes && <ReperesCases carte={carte} cadre={vue} taille={reperes.taille} grand={reperes.grand} etendue={reperes.etendue} />}
    <svg
      ref={svg}
      viewBox={vue ? vue.join(' ') : `0 0 ${carte.largeur} ${carte.hauteur}`}
      role="img"
      aria-label={label}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', ...style }}
      onPointerMove={(e) => {
        const d = depart.current;
        if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.bouge = true;
        if (glisse.current && deplacer && d?.bouge) { const [x, y] = position(e); deplacer(glisse.current, x, y); }
        const o = objet.current;
        if (o && deplacerDecor && d?.bouge) {
          // Un quart de case de précision, sans sortir de la carte.
          const [x, y] = pointSvg(e); const q = pas / 4;
          const caler = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v / q) * q));
          deplacerDecor(o.id, caler(x - o.dx, carte.largeur), caler(y - o.dy, carte.hauteur));
        } }}
      onPointerUp={() => { const d = depart.current; if (d && !d.bouge) (objet.current ? choisirDecor : choisirPion)?.(d.id); lacher(); }}
      onPointerLeave={lacher}
    >
      <defs>
        <clipPath id={clipId}>{visibles.map((z) => <polygon key={z.id} points={z.points.join(' ')} />)}{secrets.map((s) => <circle key={s.id} cx={s.x} cy={s.y} r={autour(s)} />)}</clipPath>
        <pattern id={`${clipId}-g`} width={pas} height={pas} patternUnits="userSpaceOnUse">
          <path d={`M ${pas} 0 L 0 0 0 ${pas}`} fill="none" stroke="#EEEAE0" strokeOpacity="0.12" strokeWidth="1" />
        </pattern>
      </defs>
      {imageFond && <image href={imageFond} x="0" y="0" width={carte.largeur} height={carte.hauteur} preserveAspectRatio="none" />}
      {imageCarte && <image href={imageCarte} x="0" y="0" width={carte.largeur} height={carte.hauteur} preserveAspectRatio="none" clipPath={zones.length > 0 ? `url(#${clipId})` : undefined} />}
      {carte.legende && <Legende {...carte.legende} pas={pas} metres={carte.caseMetres ?? 1.5} />}
      {!imageFond && !imageCarte && visibles.map((z) => (
        <polygon key={z.id} points={z.points.join(' ')} fill="#3A3B48" stroke="#8C8798" strokeWidth={2} strokeLinejoin="round" />
      ))}
      {!imageFond && !imageCarte && (
        <g clipPath={`url(#${clipId})`}>
          {carte.decor.map((d, i) => (
            <polyline key={i} points={d.points.join(' ')} fill="none" stroke={d.type === 'riviere' ? '#4F7A96' : '#C9C3B5'}
              strokeWidth={d.type === 'riviere' ? pas * 0.7 : 2} strokeDasharray={d.type === 'trait' ? '3 6' : undefined} strokeLinecap="round" strokeLinejoin="round" opacity={d.type === 'riviere' ? 0.85 : 0.7} />
          ))}
          {grille && <rect width={carte.largeur} height={carte.hauteur} fill={`url(#${clipId}-g)`} />}
        </g>
      )}
      {imageFond && zones.map((z) => (
        <polygon key={z.id} points={z.points.join(' ')}
          fill={z.etat === 'courante' ? 'rgba(212,178,106,0.28)' : z.etat === 'revelee' ? 'rgba(111,207,151,0.10)' : 'rgba(21,22,28,0.35)'}
          stroke={z.etat === 'courante' ? '#D4B26A' : z.etat === 'revelee' ? '#6FCF97' : '#6E6A80'} strokeWidth={z.etat === 'courante' ? 3 : 1.5}
          style={{ cursor: surZone ? 'pointer' : undefined }} onClick={() => surZone?.(z.id)}>
          <title>{`Zone ${z.numero ?? ''}`}</title>
        </polygon>
      ))}
      {!imageFond && surZone && zones.map((z) => (
        <polygon key={`c-${z.id}`} points={z.points.join(' ')} fill="transparent" stroke={z.etat === 'courante' ? '#D4B26A' : 'none'} strokeWidth={3}
          style={{ cursor: 'pointer' }} onClick={(e) => surZone(viser(e, z))} />
      ))}
      {zones.some((z) => z.voilee) && <defs><pattern id={`${clipId}-v`} width={pas / 3} height={pas / 3} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={pas / 3} height={pas / 3} fill="#15161C" fillOpacity="0.62" /><line x1="0" y1="0" x2="0" y2={pas / 3} stroke="#A99BFF" strokeOpacity="0.4" strokeWidth={pas / 12} /></pattern></defs>}
      {zones.filter((z, i) => z.voilee && zones.findIndex((k) => String(k.points) === String(z.points)) === i).map((z) => <polygon key={`v-${z.id}`} points={z.points.join(' ')} fill={`url(#${clipId}-v)`} stroke="#A99BFF" strokeWidth={pas / 18} strokeDasharray={`${pas / 5} ${pas / 8}`} pointerEvents="none" />)}
      {secrets.map((s) => s.url && <image key={s.id} className="lieu-secret" href={s.url} x={s.x - s.largeur / 2} y={s.y - s.hauteur / 2} width={s.largeur} height={s.hauteur} pointerEvents="none" />)}
      {passages.map((s) => s.url && (
        <g key={s.id} className="passage" transform={`translate(${s.x} ${s.y})`} style={{ cursor: choisirPassage ? 'pointer' : undefined }} onClick={() => choisirPassage?.(s.id)}>
          {s.nom && <title>{s.nom}</title>}
          <image href={s.url} x={-s.largeur / 2} y={-s.hauteur / 2} width={s.largeur} height={s.hauteur} opacity={s.cache ? 0.75 : 1} pointerEvents="none" />
          {choisirPassage && <rect x={-Math.max(s.largeur, pas * 0.6) / 2} y={-Math.max(s.hauteur, pas * 0.6) / 2} width={Math.max(s.largeur, pas * 0.6)} height={Math.max(s.hauteur, pas * 0.6)} rx={pas / 8} fill="transparent"
            stroke={s.choisi ? '#D4B26A' : s.cache ? '#A99BFF' : '#6FCF97'} strokeWidth={pas / 18} strokeDasharray={s.cache ? `${pas / 7} ${pas / 10}` : undefined} />}
        </g>
      ))}
      {numeros && zones.filter((z) => z.numero !== undefined).map((z) => {
        const cx = z.points.reduce((a, p) => a + p[0], 0) / z.points.length;
        const cy = z.points.reduce((a, p) => a + p[1], 0) / z.points.length;
        const numero = <text key={`n-${z.id}`} x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontFamily="Cinzel, serif" fontSize={pas * 1.1} fill="#EEEAE0" stroke="#15161C" strokeWidth={3} paintOrder="stroke" pointerEvents="none">{z.numero}{z.voilee && <tspan x={cx} dy={pas * 0.75} fontFamily="Inter, sans-serif" fontWeight={600} fontSize={pas * 0.4} fill="#A99BFF">cachée</tspan>}</text>;
        return surNumero ? (
          <g key={`n-${z.id}`} className="numero-zone" onClick={() => surNumero(z.id)}>
            <title>{`Ouvrir la fiche de la zone ${z.numero}`}</title>
            <circle cx={cx} cy={cy} r={pas * 0.75} fill="transparent" />{numero}
          </g>
        ) : numero;
      })}
      {[...zones.filter((z) => z.nom), ...secrets.map((s) => ({ id: s.id, nom: s.nom, points: [], voilee: false, etiquette: [s.x, s.y + s.hauteur * 0.72] as Point }))].map((z) => {
        // La carte du MJ (cliquable) est bien plus petite à l'écran que celle des joueurs : des noms aussi fins y seraient illisibles.
        const lignes = deuxLignes(z.nom!), corps = Math.max(vue?.[2] ?? carte.largeur, (vue?.[3] ?? carte.hauteur) * 1.6) / (surZone ? 90 : 128);
        const [x, y] = z.etiquette ?? z.points[0];
        return <text key={`e-${z.id}`} className="nom-zone" textAnchor="middle" fontSize={corps} strokeWidth={corps / 4} fill={z.voilee ? '#CFC8FF' : '#FFF8E7'} pointerEvents="none">
          {lignes.map((l, i) => <tspan key={i} x={x} y={y + (i - (lignes.length - 1) / 2) * corps * 1.1}>{l}</tspan>)}</text>;
      })}
      {decors.map((d) => d.url && (
        <g key={d.id} transform={`translate(${d.x} ${d.y}) rotate(${d.angle})`} style={{ cursor: deplacerDecor ? 'grab' : undefined }}
          onPointerDown={deplacerDecor && ((e) => {
            if (e.button !== 0) return;
            (e.target as Element).setPointerCapture?.(e.pointerId);
            const [x, y] = pointSvg(e);
            objet.current = { id: d.id, dx: x - d.x, dy: y - d.y };
            depart.current = { id: d.id, x: e.clientX, y: e.clientY, bouge: false };
            setCadreGele(cadre);
          })}>
          <image href={d.url} x={-d.largeur / 2} y={-d.hauteur / 2} width={d.largeur} height={d.hauteur} />
          {d.id === decorChoisi && <rect x={-d.largeur / 2} y={-d.hauteur / 2} width={d.largeur} height={d.hauteur} rx={pas / 5} fill="none" stroke="#D4B26A" strokeWidth={2 * trait} strokeDasharray={`${5 * trait} ${4 * trait}`} />}
        </g>
      ))}
      {portee && <circle cx={portee.x} cy={portee.y} r={portee.r} fill={portee.genee ? '#F0B35A' : TIR} fillOpacity="0.07" stroke={portee.genee ? '#F0B35A' : TIR} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeDasharray={portee.genee ? '9 7' : undefined} pointerEvents="none" />}
      {/* Traits sous les pions, pour laisser lire leurs codes ; pointes au-dessus, car au contact elles n'ont pas la place entre deux pions. */}
      {fleches.map(({ id, debut, fin, couleur }) => (
        <g key={id} strokeLinecap="round" pointerEvents="none">
          <line x1={debut[0]} y1={debut[1]} x2={fin[0]} y2={fin[1]} stroke="#15161C" strokeOpacity="0.7" strokeWidth={4 * trait} />
          <line x1={debut[0]} y1={debut[1]} x2={fin[0]} y2={fin[1]} stroke={couleur} strokeWidth={2 * trait} />
        </g>
      ))}
      {visages.map((v) => {
        // Lisible de loin chez les joueurs : plus grand que le nom des lieux, volontairement discret.
        const R = rayonVisage(v), corps = Math.max(R * 0.62, Math.max(vue?.[2] ?? carte.largeur, (vue?.[3] ?? carte.hauteur) * 1.6) / 100);
        return (
          <g key={v.id} className="visage" transform={`translate(${v.x} ${v.y})`} style={{ cursor: deplacer ? 'grab' : undefined }}
            onPointerDown={(e) => { if (e.button !== 0) return; if (deplacer) { (e.target as Element).setPointerCapture?.(e.pointerId); glisse.current = v.id; setCadreGele(cadre); } depart.current = { id: v.id, x: e.clientX, y: e.clientY, bouge: false }; }}>
            {v.choisi && <circle r={R + 4 * trait} fill="none" stroke="#EEEAE0" strokeWidth={2 * trait} />}
            <circle r={R} fill="#1E2029" />
            {v.url && <Rond url={v.url} cadrage={v.cadrage} R={R} terne={v.cache} />}
            {!v.url && <text textAnchor="middle" dominantBaseline="central" fontSize={R * 0.8} fontWeight={600} fill="#EEEAE0" pointerEvents="none">{v.etiquette ?? v.initiales}</text>}
            <circle r={R} fill="transparent" stroke={v.couleur} strokeWidth={(v.compagnon ? 2.5 : 3) * trait} strokeDasharray={v.cache ? `${4 * trait} ${3.5 * trait}` : undefined} />
            {carte.village && v.nom && <text textAnchor="middle" y={R + corps * 1.05} fontFamily="Inter, sans-serif" fontWeight={600} fontSize={corps} fill="#EEEAE0" stroke="#15161C" strokeWidth={corps / 4} paintOrder="stroke" pointerEvents="none">{v.nom}</text>}
          </g>
        );
      })}
      {pions.map((p) => (
        <g key={p.id} transform={`translate(${p.x} ${p.y})`} opacity={p.attente ? 0.75 : p.cache ? 0.8 : p.ko && !p.assomme ? 0.55 : 1}
          style={{ cursor: deplacer ? 'grab' : undefined }}
          onPointerDown={(e) => { if (e.button !== 0) return; if (deplacer) { (e.target as Element).setPointerCapture?.(e.pointerId); glisse.current = p.id; setCadreGele(cadre); } depart.current = { id: p.id, x: e.clientX, y: e.clientY, bouge: false }; }}>
          {p.actif && <circle r={r + 5 * trait} fill="none" stroke="#D4B26A" strokeWidth={3 * trait} />}
          {p.choisi && !p.actif && <circle r={r + 4 * trait} fill="none" stroke="#EEEAE0" strokeWidth={1.8 * trait} />}
          {p.visable && <circle r={r + 4.5 * trait} fill="none" stroke={TIR} strokeWidth={3 * trait} />}
          <circle r={r} fill="#1E2029" stroke={p.attente || p.etats?.includes('Calmé') ? '#A7A2B5' : p.assomme ? '#A99BFF' : COULEUR[p.camp]} strokeWidth={2.5 * trait} strokeDasharray={p.cache ? `${4 * trait} ${3 * trait}` : undefined} />
          {p.url ? <g className="pion-visage"><Rond url={p.url} cadrage={p.cadrage} R={r} terne={p.cache} gris={p.ko} /><circle r={r} fill="none" stroke={p.attente || p.etats?.includes('Calmé') ? '#A7A2B5' : p.assomme ? '#A99BFF' : COULEUR[p.camp]} strokeWidth={2.5 * trait} strokeDasharray={p.cache ? `${4 * trait} ${3 * trait}` : undefined} pointerEvents="none" /></g>
            : <text textAnchor="middle" dominantBaseline="central" fontFamily="Inter, sans-serif" fontWeight={600} fontSize={r * 0.8} fill={p.assomme ? '#A8A49A' : '#EEEAE0'} pointerEvents="none">{p.court}</text>}
          {p.ko && !p.assomme && <line x1={-r * 0.7} y1={-r * 0.7} x2={r * 0.7} y2={r * 0.7} stroke="#F2867E" strokeWidth={2.5 * trait} pointerEvents="none" />}
        </g>
      ))}
      {/* Ennemi reconnu, personnage ou PNJ du groupe : ses initiales, au-dessus des pions voisins, pour le retrouver dans la liste. */}
      {[...pions.filter((p) => p.url && (p.camp !== 'pnj' || p.etiquette)).map((p) => ({ ...p, code: p.etiquette ?? p.court, couleur: p.etats?.includes('Calmé') ? '#A7A2B5' : p.assomme ? '#A99BFF' : COULEUR[p.camp] })),
        ...visages.filter((v) => v.url && v.etiquette).map((v) => ({ ...v, id: `visage-${v.id}`, code: v.etiquette!, ko: false, assomme: false }))].map((p) => {
        const corps = r * 0.62, l = p.code.length * corps * 0.62 + corps * 0.6;
        return (
          <g key={`code-${p.id}`} className="code-pion" transform={`translate(${p.x + r * 0.82} ${p.y - r * 0.78})`} opacity={p.cache || (p.ko && !p.assomme) ? 0.7 : 1} pointerEvents="none">
            <rect x={-l / 2} y={-corps * 0.62} width={l} height={corps * 1.24} rx={corps * 0.35} fill="#15161C" stroke={p.couleur} strokeWidth={1.2 * trait} />
            <text textAnchor="middle" dominantBaseline="central" fontFamily="Inter, sans-serif" fontWeight={600} fontSize={corps} fill="#EEEAE0">{p.code}</text>
          </g>
        );
      })}
      {etiquettes.map(({ id, nom, x, y, largeur, corps, ligne, lignes }) => (
        <g key={`etat-${id}`} className="etat-pion" transform={`translate(${x} ${y})`} pointerEvents="none">
          <rect x={-largeur / 2} y={0} width={largeur} height={lignes.length * ligne} rx={corps * 0.35} fill="#15161C" fillOpacity="0.88" />
          {lignes.map((l, i) => <text key={l} y={(i + 0.5) * ligne} textAnchor="middle" dominantBaseline="central" fontFamily="Inter, sans-serif" fontWeight={600} fontSize={corps} fill={l === nom ? '#EEEAE0' : l.endsWith('Calmé') ? '#A7A2B5' : /(Assommé|Inconscient)$/.test(l) ? '#A99BFF' : '#F0B35A'}>{l}</text>)}
        </g>
      ))}
      {fleches.map(({ id, pointe, couleur }) => <polygon key={id} className="fleche-cible" points={pointe.join(' ')} fill={couleur} stroke="#15161C" strokeWidth={1.2 * trait} strokeLinejoin="round" pointerEvents="none" />)}
    </svg>
    </>
  );
}

/** Nom d'un PNJ connu et états, écrits sous chaque pion, un par ligne. Place prise par un autre pion ou d'autres états : juste plus bas, sinon au-dessus,
 * et le code du pion est alors rappelé pour qu'on ne les attribue pas au voisin. */
function placerEtats(pions: (Pick<PionDessin, 'id' | 'court' | 'etiquette' | 'nom' | 'x' | 'y' | 'etats' | 'actif' | 'choisi' | 'visable'> & { rayon?: number })[], r: number, trait: number) {
  const corps = r * 0.7, ligne = corps * 1.22;
  const pris = pions.map((p) => ({ x0: p.x - r * 0.75, x1: p.x + r * 0.75, y0: p.y - r * 0.6, y1: p.y + r * 0.6 }));
  return pions.filter((p) => p.nom || p.etats?.length).sort((a, b) => a.y - b.y || a.x - b.x).map((p) => {
    const boite = (lignes: string[]) => ({ lignes, h: lignes.length * ligne, largeur: Math.max(...lignes.map((l) => l.length * (l === p.nom ? 0.57 : 0.64))) * corps + corps * (p.nom ? 0.35 : 0.6) });
    const etats = p.etats ?? [], R = p.rayon ?? r;
    // Le nom dit déjà à qui sont les états.
    const simple = boite([...(p.nom ? [p.nom] : []), ...etats]), rappel = p.nom ? simple : boite([`${p.etiquette ?? p.court} : ${etats[0]}`, ...etats.slice(1)]);
    const dessous = p.y + R + (p.actif || p.choisi || p.visable ? 7 : 1.5) * trait, dessus = p.y - R - (p.actif || p.choisi || p.visable ? 7 : 1.5) * trait - simple.h;
    // Plus bas que le pion du dessous, ses états sembleraient être ceux de ce voisin.
    const voisin = pions.some((k) => Math.abs(k.x - p.x) < r * 1.5 && k.y > p.y && k.y - p.y < r * 3.5);
    const places = [{ ...simple, y: dessous }, ...(voisin ? [] : [{ ...rappel, y: dessous + ligne }]), { ...rappel, y: dessus }, { ...rappel, y: dessus - ligne },
      // Pions empilés : à côté, plutôt que sur le voisin.
      ...[1, -1].map((s) => ({ ...simple, x: p.x + s * (R + simple.largeur / 2 + 3 * trait), y: p.y - simple.h / 2 }))].map((q) => ({ x: p.x, ...q }));
    const e = places.find(({ x, y, h, largeur }) => !pris.some((k) => k.x0 < x + largeur / 2 && k.x1 > x - largeur / 2 && k.y0 < y + h && k.y1 > y)) ?? places[0];
    pris.push({ x0: e.x - e.largeur / 2, x1: e.x + e.largeur / 2, y0: e.y, y1: e.y + e.h });
    return { ...e, id: p.id, nom: p.nom, corps, ligne };
  });
}

/** Un nom long se coupe à l'espace le plus proche du milieu. */
function deuxLignes(nom: string): string[] {
  if (nom.length <= 15) return [nom];
  const milieu = nom.length / 2;
  const coupe = [...nom.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - milieu) - Math.abs(b - milieu))[0];
  return coupe === undefined ? [nom] : [nom.slice(0, coupe), nom.slice(coupe + 1)];
}

// Cadre (x, y, largeur, hauteur) qui englobe des zones, avec une marge, au format d'écran voulu.
export function cadrer(zones: Point[][], marge: number, ratio?: number): [number, number, number, number] | undefined {
  const pts = zones.flat();
  if (pts.length === 0) return undefined;
  let x0 = Math.min(...pts.map((p) => p[0])) - marge, x1 = Math.max(...pts.map((p) => p[0])) + marge;
  let y0 = Math.min(...pts.map((p) => p[1])) - marge, y1 = Math.max(...pts.map((p) => p[1])) + marge;
  if (ratio) {
    const w = x1 - x0, h = y1 - y0;
    if (w / h < ratio) { const nw = h * ratio; x0 -= (nw - w) / 2; x1 = x0 + nw; } else { const nh = w / ratio; y0 -= (nh - h) / 2; y1 = y0 + nh; }
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

/** Ce que les joueurs voient d'une carte : toutes les zones révélées, en entier, en exploration comme en combat.
 * Sans illustration, un combat est cadré autour des pions. Une carte illustrée sans zones se montre en entier. */
export function cadreJoueurs(vue: Pick<VueJoueurs, 'image' | 'carte' | 'pions' | 'explore' | 'centre'>, ratio: number): Props['cadre'] {
  if (!vue.carte || (vue.image && vue.carte.zones.length === 0)) return undefined;
  const pions = vue.pions.map((p) => [p.x, p.y] as Point);
  const zones = vue.carte.zones.map((z) => z.points);
  const pas = vue.carte.taillecase;
  const centre = vue.carte.zones.find((z) => z.id === vue.centre);
  if (centre) return cadrer([centre.points], pas, ratio);
  if (pions.length > 0 && !vue.image && !(vue.explore && zones.length > 0)) return cadrer([pions], pas * 6, ratio);
  // Un lieu secret hors des quartiers dévoilés reste dans le cadre.
  const secrets = (vue.carte.secrets ?? []).map((s) => [[s.x - autour(s), s.y - autour(s)], [s.x + autour(s), s.y + autour(s)]] as Point[]);
  return cadrer([pions, ...zones, ...secrets], pas, ratio);
}
