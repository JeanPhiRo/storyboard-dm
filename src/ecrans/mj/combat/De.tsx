// Un dé dessiné, qui roule puis s'arrête sur sa valeur. Le tirage est fait avant : l'animation n'y change rien.
import { useEffect, useState } from 'react';

// Contour et arêtes de chaque dé, dans un carré de 100. Un dé inconnu prend la forme du d20.
const FORMES: Record<number, { contour: string; aretes: string; y: number }> = {
  4: { contour: '50,6 96,88 4,88', aretes: '', y: 66 },
  6: { contour: '12,12 88,12 88,88 12,88', aretes: '', y: 52 },
  8: { contour: '50,3 92,50 50,97 8,50', aretes: 'M8 50L50 72L92 50M50 72V97', y: 47 },
  10: { contour: '50,4 95,44 95,58 50,96 5,58 5,44', aretes: 'M50 4L26 58L50 72L74 58ZM5 58L26 58M95 58L74 58M50 72V96', y: 48 },
  12: { contour: '50,3 80,12 97,38 97,64 80,88 50,97 20,88 3,64 3,38 20,12', aretes: 'M50 22L78 43L67 76H33L22 43ZM50 3V22M97 38L78 43M80 88L67 76M20 88L33 76M3 38L22 43', y: 54 },
  20: { contour: '50,3 92,26 92,74 50,97 8,74 8,26', aretes: 'M50 20L80 70H20ZM50 3V20M8 26L50 20L92 26M8 26L20 70L8 74M92 26L80 70L92 74M20 70L50 97L80 70', y: 56 },
};

export function De({ faces, valeur, roule, ecarte, ton }: { faces: number; valeur: number; roule: boolean; /** Dé non retenu. */ ecarte?: boolean; ton?: 'or' | 'rouge' }) {
  const [vue, setVue] = useState(valeur);
  useEffect(() => {
    if (!roule) return;
    const t = setInterval(() => setVue(1 + Math.floor(Math.random() * faces)), 70);
    return () => clearInterval(t);
  }, [roule, faces]);
  const f = FORMES[faces] ?? FORMES[20];
  return (
    <svg className={`de d${faces} ${roule ? 'roule' : `pose ${ecarte ? 'ecarte' : ton ?? ''}`}`} viewBox="0 0 100 100" aria-hidden="true">
      <polygon points={f.contour} /><path d={f.aretes} />
      <text x="50" y={f.y}>{roule ? vue : valeur}</text>
    </svg>
  );
}
