// Images du pack : lues dans IndexedDB et servies en URL locales (mises en cache).
import { useEffect, useState } from 'react';
import { depotImages } from '../depots/magasins';

const cache = new Map<string, Promise<string | undefined>>();

export function urlImage(cle: string): Promise<string | undefined> {
  let p = cache.get(cle);
  if (!p) {
    p = depotImages.lire(cle).then((b) => (b ? URL.createObjectURL(b) : undefined));
    cache.set(cle, p);
    // Image absente : on ne retient pas l'échec, elle peut arriver avec le prochain import.
    void p.then((u) => { if (!u && cache.get(cle) === p) cache.delete(cle); });
  }
  return p;
}

/** À appeler quand les images d'un pack changent (mise à jour ou suppression) : elles seront relues. */
export function oublierImages(packId: string) {
  for (const cle of cache.keys()) if (cle.startsWith(`${packId}/`)) cache.delete(cle);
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
