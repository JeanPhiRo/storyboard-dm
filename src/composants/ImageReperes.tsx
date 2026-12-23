// Image affichée en entier (contain) avec des repères numérotés et leur légende en bas à gauche.
// Tout est dessiné dans un SVG de même proportion que l'image : rien ne bouge quelle que soit la taille d'écran.
import { useState } from 'react';

export interface Repere { id: string; numero: number; libelle: string; x: number; y: number }

export function ImageReperes({ url, reperes, alt = '', grand = true }: { url: string; reperes: Repere[]; alt?: string; grand?: boolean }) {
  const [taille, setTaille] = useState<[number, number] | null>(null);
  const k = taille ? taille[0] / (grand ? 900 : 500) : 1; // échelle des repères relative à l'image
  const ligne = 30, marge = 14;
  return (
    <>
      <img data-pointeur src={url} alt={alt} onLoad={(e) => setTaille([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
      {taille && reperes.length > 0 && (
        <svg viewBox={`0 0 ${taille[0]} ${taille[1]}`} preserveAspectRatio="xMidYMid meet" aria-hidden
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          {reperes.map((r) => (
            <g key={r.id} transform={`translate(${r.x * taille[0]} ${r.y * taille[1]}) scale(${k})`}>
              <Pastille n={r.numero} />
            </g>
          ))}
          {/* Légende, ancrée en bas à gauche à l'intérieur du cadre de la carte */}
          <g transform={`translate(${taille[0] * 0.075} ${taille[1] * 0.945}) scale(${k})`}>
            <rect x={0} y={-(reperes.length * ligne + marge * 2)} width={210} height={reperes.length * ligne + marge * 2} rx={8}
              fill="#F6EBD0" fillOpacity={0.93} stroke="#6B4A22" strokeWidth={2} />
            {reperes.map((r, i) => (
              <g key={r.id} transform={`translate(${marge + 12} ${-(reperes.length - i) * ligne - marge + ligne / 2})`}>
                <Pastille n={r.numero} />
                <text x={22} y={7} fontFamily="Marcellus, serif" fontSize={20} fill="#2A1A0A">{r.libelle}</text>
              </g>
            ))}
          </g>
        </svg>
      )}
    </>
  );
}

function Pastille({ n }: { n: number }) {
  return (
    <>
      <circle r={12} fill="#B3261E" stroke="#FFF4D6" strokeWidth={3} />
      <text y={6} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={700} fontSize={16} fill="#FFF4D6">{n}</text>
    </>
  );
}
