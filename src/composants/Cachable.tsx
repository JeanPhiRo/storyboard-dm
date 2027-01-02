// Section d'une fiche que le MJ peut cacher : il n'en reste que le titre. Le contenu reste monté, une saisie en cours n'est pas perdue.
import type { ReactNode } from 'react';

export function Cachable({ titre, cachee, basculer, children }: { titre: string; cachee: boolean; basculer(): void; children: ReactNode }) {
  return (
    <div className="cachable">
      <div hidden={cachee}>{children}</div>
      {cachee && <section className="carte cachee"><h2 className="t doux">{titre}</h2></section>}
      <button className="btn petit" aria-expanded={!cachee} aria-label={`${cachee ? 'Afficher' : 'Cacher'} la section ${titre}`} onClick={basculer}>{cachee ? 'Afficher' : 'Cacher'}</button>
    </div>
  );
}
