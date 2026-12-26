import { useLayoutEffect, useState } from 'react';

/** Taille affichée d'un élément, suivie quand la fenêtre ou la disposition change. */
export function useTaille(ref: React.RefObject<HTMLElement | null>, present: boolean): [number, number] {
  const [taille, setTaille] = useState<[number, number]>([600, 400]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mesurer = () => { if (el.clientWidth && el.clientHeight) setTaille([el.clientWidth, el.clientHeight]); };
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, [ref, present]);
  return taille;
}
