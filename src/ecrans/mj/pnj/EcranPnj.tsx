// Fiches PNJ : ce qui se joue d'abord (répliques, jeu, infos à révéler), puis les notes. La liste met en tête ceux de l'étape en cours.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { Md } from '../../../composants/Md';
import type { Aventure, Pnj, Scene, StatutPnj, StatutQuete } from '../../../modele/pack';
import { basculerInfoPnj, choisirStatutPnj, sceneEnCours } from '../../../services/partie';
import { CadreFaction, ListeFactions, PageFaction } from './Factions';
import { Portrait } from '../bestiaire/EcranBestiaire';

export const LIBELLE_PNJ: Record<StatutPnj, string> = {
  inconnu: 'Inconnu', rencontre: 'Rencontré', allie: 'Allié', captif: 'Captif', hostile: 'Hostile', 'en-fuite': 'En fuite', mort: 'Mort',
};
const COULEUR_PNJ: Partial<Record<StatutPnj, string>> = { allie: 'var(--soin)', hostile: 'var(--danger)', captif: 'var(--alerte)', mort: 'var(--danger)' };

const LIBELLE_QUETE: Record<StatutQuete, string> = { inconnue: 'inconnue', connue: 'connue', 'en-cours': 'en cours', terminee: 'terminée', echouee: 'échouée' };

function initiales(nom: string) { return nom.split(/\s+/).slice(0, 2).map((m) => m[0]).join('').toUpperCase(); }
const lieu = (s: Scene) => (s.numero !== undefined ? `Zone ${s.numero}` : s.titre);

/** Vignette de la liste : le visage du PNJ, sinon celui de sa créature, sinon ses initiales. */
function Vignette({ aventure, pnj }: { aventure: Aventure; pnj: Pnj }) {
  const profil = aventure.monstres.find((m) => m.id === pnj.profil);
  const m = pnj.illustration ? { illustration: pnj.illustration, portrait: pnj.cadrage }
    : profil ?? (pnj.portrait ? { illustration: pnj.portrait, portrait: pnj.cadrage } : undefined);
  return m?.illustration ? <Portrait packId={aventure.id} m={m} /> : <span className="pnj-initiales">{initiales(pnj.nom)}</span>;
}

/** Cadre des portraits : rouge pour un PNJ qui a un profil de créature, vert pour les autres. Le statut n'y change rien. */
const cadre = (pnj: Pnj) => (pnj.profil ? 'creature' : 'civil');

/** Portrait de la fiche, toujours en entier. Sans portrait : l'image de la créature, sinon les initiales. */
function GrandPortrait({ aventure, pnj }: { aventure: Aventure; pnj: Pnj }) {
  const profil = aventure.monstres.find((m) => m.id === pnj.profil);
  const url = useImage(aventure.id, pnj.portrait ?? pnj.illustration ?? profil?.illustration);
  if (!url) return <div className={`pnj-portrait sans-image ${cadre(pnj)}`}>{initiales(pnj.nom)}</div>;
  return <div className={`bete-image pnj-portrait ${cadre(pnj)}`}><img src={url} alt={`Portrait de ${pnj.nom}`} /></div>;
}

export function EcranPnj() {
  const { aventure, partie, maj, pnjSel, aller } = useMagasin();
  const [filtre, setFiltre] = useState('');
  const [faction, setFaction] = useState<string>();
  if (!aventure || !partie) return null;
  const etape = aventure.scenes.find((s) => s.id === (sceneEnCours(partie) ?? partie.sceneCourante));
  const ici = (p: Pnj) => !!etape?.pnj.includes(p.id);
  const pnj = aventure.pnj.find((p) => p.id === pnjSel) ?? aventure.pnj.find(ici) ?? aventure.pnj[0];
  if (!pnj) return <main className="principal"><div className="vide">Aucun PNJ dans ce pack.</div></main>;

  const liste = aventure.pnj.filter((p) => `${p.nom} ${p.titre}`.toLowerCase().includes(filtre.toLowerCase()));
  const groupes: [string, Pnj[]][] = [['Dans cette étape', liste.filter(ici)], [aventure.pnj.some(ici) ? 'Les autres' : 'Tous les PNJ', liste.filter((p) => !ici(p))]];
  const scenesDe = (p: Pnj) => aventure.scenes.filter((s) => s.pnj.includes(p.id));
  const ep = partie.pnj[pnj.id] ?? { statut: pnj.statutInitial, infos: {}, notes: '' };
  const profil = aventure.monstres.find((m) => m.id === pnj.profil);
  const pv = pnj.pv ?? profil?.pv;
  const laFaction = aventure.factions?.find((f) => f.id === faction);
  const quetes = aventure.quetes.filter((q) => q.donneePar === pnj.nom);
  const dialogues = aventure.scenes.flatMap((s) => s.dialogues.filter((d) => d.pnj === pnj.id).map((d) => ({ ...d, scene: s })));
  const revelees = pnj.infos.filter((i) => ep.infos[i.id]).length;
  const heure = (t: number) => `Révélé · séance ${partie.journal.find((j) => Math.abs(j.heure - t) < 1000)?.seance ?? partie.seances.length}, ${new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' })}`;

  return (
    <>
      <nav className="pnj-liste" aria-label={laFaction ? 'Liste des factions' : 'Liste des PNJ'}>
        {!!aventure.factions?.length && <div className="segment-plein"><div className="segment" role="group" aria-label="Voir">
          <button aria-pressed={!laFaction} onClick={() => setFaction(undefined)}>PNJ</button>
          <button aria-pressed={!!laFaction} onClick={() => setFaction(pnj.faction?.id ?? aventure.factions![0].id)}>Factions</button>
        </div></div>}
        {laFaction ? <ListeFactions aventure={aventure} choisie={laFaction.id} choisir={setFaction} /> : <>
        <input className="champ" placeholder="Rechercher un PNJ" value={filtre} onChange={(e) => setFiltre(e.target.value)} aria-label="Rechercher un PNJ" />
        {groupes.map(([titre, gens]) => gens.length > 0 && (
          <div key={titre} className="pnj-groupe">
            <div className="lab">{titre}</div>
            {gens.map((p) => {
              const st = partie.pnj[p.id]?.statut ?? p.statutInitial;
              const ou = scenesDe(p).map(lieu).join(', ');
              return (
                <button key={p.id} className={`pnj-rang ${cadre(p)} ${st === 'mort' ? 'mort' : ''}`} aria-current={p.id === pnj.id} onClick={() => aller('pnj', { pnj: p.id })}>
                  <Vignette aventure={aventure} pnj={p} />
                  <span className="pnj-rang-texte">
                    <strong>{p.nom}</strong>
                    <span className="petit doux"><span style={{ color: COULEUR_PNJ[st] }}>{LIBELLE_PNJ[st]}</span>{ou && ` · ${ou}`}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
        {liste.length === 0 && <span className="petit doux">Aucun PNJ de ce nom.</span>}
        </>}
      </nav>

      {laFaction ? <PageFaction aventure={aventure} faction={laFaction} vignette={(p) => <Vignette aventure={aventure} pnj={p} />} ouvrirPnj={(id) => { setFaction(undefined); aller('pnj', { pnj: id }); }} />
      : <main className="principal pnj-fiche">
        <header className="pnj-tete">
          <GrandPortrait aventure={aventure} pnj={pnj} />
          <div className="pnj-presentation">
            <div className="pnj-nom">
              <div><h1 className="t">{pnj.nom}</h1><div className="doux">{pnj.titre || pnj.identite}</div></div>
              <select className="champ pnj-statut" aria-label={`Statut de ${pnj.nom}`} value={ep.statut} style={{ color: COULEUR_PNJ[ep.statut], borderColor: COULEUR_PNJ[ep.statut] }}
                onChange={(e) => { const v = e.target.value as StatutPnj; maj((_, p) => choisirStatutPnj(p, pnj, v, LIBELLE_PNJ[v])); }}>
                {(Object.keys(LIBELLE_PNJ) as StatutPnj[]).map((s) => <option key={s} value={s}>{LIBELLE_PNJ[s]}</option>)}
              </select>
            </div>
            {pnj.description && <Md texte={pnj.description} />}
            <div className="ligne pnj-liens">
              {(profil || pv !== undefined) && <span className="petit">{profil && <><span className="doux">CA</span> <strong>{profil.ca}</strong>&ensp;</>}<span className="doux">PV</span> <strong>{pv}</strong></span>}
              {profil && <button className="puce" onClick={() => aller('bestiaire', { monstre: profil.id })}>Profil : {profil.nom}</button>}
              {scenesDe(pnj).map((s) => (
                <button key={s.id} className="puce" onClick={() => { maj((_, p) => ({ ...p, sceneCourante: s.id })); aller('storyboard'); }}>{s.numero !== undefined ? `Zone ${s.numero} · ` : ''}{s.titre}</button>
              ))}
            </div>
          </div>
        </header>

        <div className={`pnj-corps ${pnj.infos.length ? '' : 'sans-infos'}`}>
          <div className="pnj-colonne">
            {dialogues.length > 0 && (
              <section className="carte lire">
                <h2 className="t">À dire</h2>
                {dialogues.map((d, i) => <div key={i}><p>« {d.texte} »</p>{d.quand && <div className="petit doux">{d.quand}</div>}</div>)}
              </section>
            )}
            {pnj.personnalite.length > 0 && (
              <section className="carte"><h2 className="t">Comment le jouer</h2><ul className="fiche-liste">{pnj.personnalite.map((t, i) => <li key={i}>{t}</li>)}</ul></section>
            )}
            {quetes.length > 0 && (
              <section className="carte">
                <h2 className="t">Ses quêtes</h2>
                {quetes.map((q) => (
                  <div key={q.id} className="pnj-quete">
                    <span>{q.titre}{q.recompense && <span className="petit doux"> · {q.recompense}</span>}</span>
                    <button className="puce" title="Ouvrir les quêtes" onClick={() => aller('quetes')}>{LIBELLE_QUETE[partie.quetes[q.id] ?? 'inconnue']}</button>
                  </div>
                ))}
              </section>
            )}
            <CadreFaction aventure={aventure} pnj={pnj} ouvrir={setFaction} />
          </div>
          <div className="pnj-colonne">
            {pnj.infos.length > 0 && (
              <section className="carte">
                <div className="ligne"><h2 className="t">À révéler</h2><span className="espace" /><span className="petit doux">{revelees} sur {pnj.infos.length}</span></div>
                {pnj.infos.map((inf) => (
                  <label key={inf.id} className={`coche ${ep.infos[inf.id] ? 'pnj-revele' : ''}`}>
                    <input type="checkbox" checked={!!ep.infos[inf.id]} onChange={() => maj((_, p) => basculerInfoPnj(p, pnj.id, inf.id))} />
                    <span className="petit">{inf.texte}{ep.infos[inf.id] && <span className="pnj-heure">{heure(ep.infos[inf.id])}</span>}</span>
                  </label>
                ))}
              </section>
            )}
            <section className="carte">
              <h2 className="t">Notes MJ</h2>
              <textarea className="champ" value={ep.notes} aria-label={`Notes sur ${pnj.nom}`} placeholder="Promesses faites, ce qu’il pense du groupe…"
                onChange={(e) => { const v = e.target.value; maj((_, p) => ({ ...p, pnj: { ...p.pnj, [pnj.id]: { ...(p.pnj[pnj.id] ?? ep), notes: v } } })); }} />
            </section>
          </div>
        </div>
      </main>}
    </>
  );
}
