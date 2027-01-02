// Factions : la liste, la page d'une organisation et le cadre de rappel sur la fiche d'un membre. Réservé au MJ.
import { useState, type ReactNode } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import type { Aventure, Faction, Pnj } from '../../../modele/pack';
import { cacheesDe, cleFaction, garderCachees, garderPlaces, placesDe, placesFaction, sectionsFaction } from '../../../services/fiche';
import { DeplacerSections } from './DeplacerSections';

export const membresDe = (av: Aventure, f: Faction) => av.pnj.filter((p) => p.faction?.id === f.id);

export function Ecusson({ packId, faction, largeur }: { packId: string; faction: Faction; largeur: number }) {
  const url = useImage(packId, faction.ecusson);
  return url ? <img className="ecusson" src={url} alt="" style={{ width: largeur }} /> : null;
}

export function ListeFactions({ aventure, choisie, choisir }: { aventure: Aventure; choisie?: string; choisir: (id: string) => void }) {
  return (
    <div className="pnj-groupe">
      {aventure.factions?.map((f) => (
        <button key={f.id} className="pnj-rang" aria-current={f.id === choisie} onClick={() => choisir(f.id)}>
          <Ecusson packId={aventure.id} faction={f} largeur={42} />
          <span className="pnj-rang-texte"><strong>{f.nom}</strong><span className="petit doux">{membresDe(aventure, f).map((p) => p.nom).join(', ')}</span></span>
        </button>
      ))}
    </div>
  );
}

/** Ce qui est propre au membre ; l'organisation est décrite sur sa page. */
export function CadreFaction({ aventure, pnj, ouvrir }: { aventure: Aventure; pnj: Pnj; ouvrir: (faction: string) => void }) {
  const faction = aventure.factions?.find((f) => f.id === pnj.faction?.id);
  if (!faction || !pnj.faction) return null;
  return (
    <section className="carte pnj-faction">
      <div className="pnj-faction-tete">
        <Ecusson packId={aventure.id} faction={faction} largeur={48} />
        <div><div className="lab">Faction</div><button className="lien-faction t" title="Voir la page de la faction" onClick={() => ouvrir(faction.id)}>{faction.nom} ›</button></div>
        {pnj.faction.secret && <span className="secret">Appartenance secrète</span>}
      </div>
      <Recrutement faction={faction} pnj={pnj} />
    </section>
  );
}

/** « Loup, 2e rang sur 5 » */
function rangEcrit(faction: Faction, rang: string): string {
  const n = (faction.rangs ?? []).findIndex((r) => r.nom === rang) + 1;
  return n ? `${rang}, ${n === 1 ? '1er' : `${n}e`} rang sur ${faction.rangs!.length}` : rang;
}

const Recrutement = ({ faction, pnj }: { faction: Faction; pnj: Pnj }) => <dl>
  {pnj.faction?.rang && <><dt>Son rang</dt><dd><strong>{rangEcrit(faction, pnj.faction.rang)}</strong></dd></>}
  <dt>Quand recruter</dt><dd>{pnj.faction?.recrute}</dd>
  <dt>Rang offert</dt><dd>« {pnj.faction?.titre} », le premier rang de la faction</dd>
</dl>;

/** Page d'une faction : ses textes se réécrivent, ses sections se déplacent et se cachent, comme sur la fiche d'un PNJ. */
export function PageFaction({ aventure, faction, vignette, classe, ouvrirPnj }: { aventure: Aventure; faction: Faction; vignette: (p: Pnj) => ReactNode; classe: (p: Pnj) => string; ouvrirPnj: (id: string) => void }) {
  const { textes, ecrireTexte } = useMagasin();
  const [deplace, setDeplace] = useState(false);
  const membres = membresDe(aventure, faction);
  const toutes = sectionsFaction(faction).flat();
  const depart = placesFaction(faction);
  const places = placesDe(textes[cleFaction(faction.id, 'sections')], depart);
  const cachees = cacheesDe(textes[cleFaction(faction.id, 'cachees')]);
  const visibles = toutes.filter((s) => s.id !== 'membres' || membres.length > 0).map((s) => s.id);
  const texte = (quoi: string, titre: string, original: string, afficher?: (t: string) => string) => (
    <TexteModifiable original={original} modifie={textes[cleFaction(faction.id, quoi)]} enregistrer={(t) => ecrireTexte(cleFaction(faction.id, quoi), t)}
      titre={<h2 className="t">{titre}</h2>} bouton={`Modifier « ${titre} »`} vide="" afficher={afficher} />
  );
  const section = (id: string) => {
    const s = toutes.find((x) => x.id === id)!;
    if (s.texte !== undefined) return (
      <section key={id} className={`carte faction-section ${id === 'dire' ? 'lire' : ''} ${s.secret ? 'faction-secret' : ''}`}>
        {texte(id, s.titre, s.texte, id === 'dire' ? (t) => `«\u00a0${t}\u00a0»` : undefined)}
      </section>
    );
    return membres.map((p) => (
      <section key={p.id} className="carte pnj-faction">
        <div className="ligne"><h2 className="t">{s.titre}</h2><span className="espace" />{p.faction?.secret && <span className="secret">Appartenance secrète</span>}</div>
        <button className={`pnj-rang ${classe(p)} membre`} title="Ouvrir sa fiche" onClick={() => ouvrirPnj(p.id)}>{vignette(p)}<span className="pnj-rang-texte"><strong>{p.nom} ›</strong><span className="petit doux">{p.titre}</span></span></button>
        <Recrutement faction={faction} pnj={p} />
      </section>
    ));
  };
  return (
    <main className="principal pnj-fiche">
      <header className="pnj-tete">
        <Ecusson packId={aventure.id} faction={faction} largeur={96} />
        <div className="pnj-presentation"><h1 className="t">{faction.nom}</h1>
          {!cachees.includes('description') && <section className="carte pnj-description">{texte('description', 'Description', faction.description)}</section>}</div>
      </header>
      {!deplace && <div className="ligne"><span className="espace" /><button className="btn petit" onClick={() => setDeplace(true)}>Déplacer les sections</button></div>}
      {deplace ? <DeplacerSections titres={Object.fromEntries(toutes.map((s) => [s.id, s.titre]))} fiche={`« ${faction.nom} »`} duPack={depart} depart={places} cacheesAuDepart={cachees} visibles={visibles} annuler={() => setDeplace(false)}
        enregistrer={(p, l) => { ecrireTexte(cleFaction(faction.id, 'sections'), garderPlaces(p, depart)); ecrireTexte(cleFaction(faction.id, 'cachees'), garderCachees(l)); setDeplace(false); }} />
      : <div className="pnj-corps">
        {places.map((c) => c.filter((s) => visibles.includes(s) && !cachees.includes(s))).map((c, n) => c.length > 0 && <div key={n} className="pnj-colonne">{c.map(section)}</div>)}
      </div>}
    </main>
  );
}
