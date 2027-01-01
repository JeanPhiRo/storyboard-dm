// Factions : la liste, la page d'une organisation et le cadre de rappel sur la fiche d'un membre. Réservé au MJ.
import type { ReactNode } from 'react';
import { useImage } from '../../../etat/images';
import { Md } from '../../../composants/Md';
import type { Aventure, Faction, Pnj } from '../../../modele/pack';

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

const Sections = ({ liste }: { liste: Faction['sections'] }) => liste?.map((s) => (
  <section key={s.titre} className={`carte faction-section ${s.secret ? 'faction-secret' : ''}`}><h2 className="t">{s.titre}</h2><Md texte={s.texte} /></section>
));

export function PageFaction({ aventure, faction, vignette, classe, ouvrirPnj }: { aventure: Aventure; faction: Faction; vignette: (p: Pnj) => ReactNode; classe: (p: Pnj) => string; ouvrirPnj: (id: string) => void }) {
  return (
    <main className="principal pnj-fiche">
      <header className="pnj-tete">
        <Ecusson packId={aventure.id} faction={faction} largeur={96} />
        <div className="pnj-presentation"><h1 className="t">{faction.nom}</h1><p>{faction.description}</p></div>
      </header>
      <div className="pnj-corps">
        <div className="pnj-colonne">
          <section className="carte lire"><h2 className="t">À dire</h2><p>« {faction.dire} »</p></section>
          <section className="carte"><h2 className="t">Ce qu’elle veut</h2><p className="sans-marge">{faction.but}</p></section>
          <section className="carte"><h2 className="t">Comment elle agit</h2><p className="sans-marge">{faction.methodes}</p></section>
          <Sections liste={faction.sections?.filter((s) => !s.aCote)} />
        </div>
        <div className="pnj-colonne">
          {membresDe(aventure, faction).map((p) => (
            <section key={p.id} className="carte pnj-faction">
              <div className="ligne"><h2 className="t">Son membre</h2><span className="espace" />{p.faction?.secret && <span className="secret">Appartenance secrète</span>}</div>
              <button className={`pnj-rang ${classe(p)} membre`} title="Ouvrir sa fiche" onClick={() => ouvrirPnj(p.id)}>{vignette(p)}<span className="pnj-rang-texte"><strong>{p.nom} ›</strong><span className="petit doux">{p.titre}</span></span></button>
              <Recrutement faction={faction} pnj={p} />
            </section>
          ))}
          <Sections liste={faction.sections?.filter((s) => s.aCote)} />
          {!!faction.rangs?.length && <section className="carte"><h2 className="t">Ses rangs</h2><ol className="faction-rangs">{faction.rangs.map((r) => <li key={r.nom}><strong>{r.nom}</strong>{r.niveau && <span className="petit doux"> · niveau {r.niveau} minimum</span>}<p>{r.texte}</p></li>)}</ol></section>}
        </div>
      </div>
    </main>
  );
}
