// Images du pack : lues dans IndexedDB et servies en URL locales (mises en cache).
import { useEffect, useState } from 'react';
import { depotImages } from '../depots/magasins';

const cache = new Map<string, Promise<string | undefined>>();

export function urlImage(cle: string): Promise<string | undefined> {
  let p = cache.get(cle);
  if (!p) {
    p = depotImages.lire(cle).then((b) => (b ? URL.createObjectURL(b) : undefined));
    cache.set(cle, p);
  }
  return p;
}

export function useImage(packId: string | undefined, chemin: string | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let actif = true;
    setUrl(undefined);
    if (packId && chemin) void urlImage(`${packId}/${chemin}`).then((u) => { if (actif) setUrl(u); });
    return () => { actif = false; };
  }, [packId, chemin]);
  return url;
}
