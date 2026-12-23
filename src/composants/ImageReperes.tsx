// Image affichée en entier (contain) avec des repères posés dessus. Les repères sont dessinés
// dans un SVG de même proportion que l'image, donc ils restent à leur place à toutes les tailles.
import { useState } from 'react';

export interface Repere { id: string; libelle: string; x: number; y: number }

export function ImageReperes({ url, reperes, alt = '', grand = true }: { url: string; reperes: Repere[]; alt?: string; grand?: boolean }) {
  const [taille, setTaille] = useState<[number, number] | null>(null);
  const k = taille ? taille[0] / (grand ? 900 : 500) : 1; // taille des repères relative à l'image
  return (
    <>
      <img data-pointeur src={url} alt={alt} onLoad={(e) => setTaille([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
      {taille && reperes.length > 0 && (
        <svg viewBox={`0 0 ${taille[0]} ${taille[1]}`} preserveAspectRatio="xMidYMid meet" aria-hidden
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          {reperes.map((r) => {
            const x = r.x * taille[0], y = r.y * taille[1];
            return (
              <g key={r.id} transform={`translate(${x} ${y}) scale(${k})`}>
                <circle r={11} fill="#B3261E" stroke="#FFF4D6" strokeWidth={3} />
                <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#FFF4D6" strokeWidth={2.6} strokeLinecap="round" />
                <text x={0} y={-20} textAnchor="middle" fontFamily="Marcellus, serif" fontSize={22} fill="#2A1A0A"
                  stroke="#FFF4D6" strokeWidth={5} paintOrder="stroke" strokeLinejoin="round">{r.libelle}</text>
              </g>
            );
          })}
        </svg>
      )}
    </>
  );
}
