// Écran MJ d'une scène ou d'une salle : encadrés, notes, créatures, dialogues, événements, trésor, carte.
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { Md } from '../../../composants/Md';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import { CarteZones } from '../../../composants/CarteZones';
import type { StatutScene } from '../../../modele/partie';
import {
  ajouterObjet, annulerEvenement, basculerInfoPnj, changerStatutScene, estTerminee, illustrationPour, passerEnCours, realiserEvenement, revelerScene,
} from '../../../services/partie';
import { preparerCombat } from '../../../services/combat';
import { LIBELLE_PNJ } from '../pnj/EcranPnj';
import { Portrait } from '../bestiaire/EcranBestiaire';
import { ApercuJoueurs } from './ApercuJoueurs';
import { NavEtapes } from './NavEtapes';

/** Miniature de l'illustration de l'étape (ou, à défaut, de celle que verront les joueurs). */
function Miniature({ sceneId }: { sceneId: string }) {
  const { aventure, partie } = useMagasin();
  const source = aventure && partie ? illustrationPour(aventure, partie, sceneId) : sceneId;
  const s = aventure?.scenes.find((x) => x.id === source);
  const image = source === 'intro' ? aventure?.chapitres[0]?.illustration : s?.illustration;
  const url = useImage(aventure?.id, image);
  const reprise = source !== sceneId;
  return (
    <div className={`miniature ${reprise ? 'reprise' : ''}`} title={reprise ? 'Pas d’illustration propre : les joueurs voient celle de l’étape précédente' : 'Illustration de l’étape'}>
      {url && <img src={url} alt="" />}
      {reprise && <span className="badge">reprise</span>}
    </div>
  );
}
import { CommandesLecteur } from '../musique/Lecteur';
import { jouerMusique, useMusiques } from '../../../etat/musiques';
import type { TypeMusique } from '../../../modele/partie';

const STATUTS: [StatutScene, string][] = [['non-visitee', 'Non visitée'], ['en-cours', 'En cours'], ['visitee', 'Visitée'], ['videe', 'Terminée']];

export function EcranScene() {
  const { aventure, partie, maj, aller } = useMagasin();
  const musiques = useMusiques((s) => s.musiques);
  const textes = useMagasin((s) => s.textes);
  const ecrireTexte = useMagasin((s) => s.ecrireTexte);
  const scene = aventure?.scenes.find((s) => s.id === partie?.sceneCourante);
  const carte = aventure?.cartes.find((c) => c.id === scene?.carte);
  const fond = useImage(aventure?.id, carte?.imageMJ);
  if (!aventure || !partie || !scene) return <main className="principal"><div className="vide">Scène introuvable.</div></main>;
  const etat = partie.scenes[scene.id] ?? { statut: 'non-visitee', revelee: false };
  const chapitre = aventure.chapitres.find((c) => c.id === scene.chapitre);
  const evenements = scene.evenements.map((id) => aventure.evenements.find((e) => e.id === id)).filter((e) => !!e);
  const totalPx = scene.creatures.reduce((s, c) => s + c.nombre * (aventure.monstres.find((m) => m.id === c.monstre)?.px ?? 0), 0);
  const nbPj = Math.max(1, partie.seances[partie.seances.length - 1].presents.length || partie.personnages.length);

  const lancerCombat = () => {
    maj((av, p) => {
      const p2 = passerEnCours(av, revelerScene(p, scene.id, true), scene.id);
      return { ...p2, combat: preparerCombat(av, p2, scene.id), ecran: scene.carte ? { mode: 'carte', scene: scene.id } : p2.ecran };
    });
    jouerMusique(partie?.musiques?.[scene.id]?.combat);
    aller('combat');
  };
  const choixMusique = partie.musiques?.[scene.id] ?? {};
  const associer = (t: TypeMusique, id: string) =>
    maj((_, p) => ({ ...p, musiques: { ...p.musiques, [scene.id]: { ...p.musiques?.[scene.id], [t]: id || undefined } } }));

  return (
    <>
      <main className="principal">
        <div className="ligne fin" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
          <Miniature sceneId={scene.id} />
          <div style={{ flex: '1 1 240px', minWidth: 0 }}>
            <div className="lab">{chapitre?.titre}{scene.groupe ? ` · ${scene.groupe}` : ''}</div>
            <h1 className="t">{scene.numero !== undefined && <span style={{ color: 'var(--or)' }}>{scene.numero} · </span>}{scene.titre}</h1>
          </div>
          <div className="segment" role="group" aria-label="Statut de la scène">
            {STATUTS.map(([s, l]) => <button key={s} aria-pressed={etat.statut === s} onClick={() => maj((av, p) => (s === 'en-cours' ? passerEnCours(av, p, scene.id) : changerStatutScene(p, scene.id, s)))}>{l}</button>)}
          </div>
        </div>
        <div className="ligne">
          {scene.zone && (
            <button className="btn" onClick={() => maj((_, p) => revelerScene(p, scene.id, !etat.revelee))}>{etat.revelee ? 'Masquer aux joueurs' : 'Révéler aux joueurs'}</button>
          )}
          {scene.zone && <button className="btn" onClick={() => maj((_, p) => ({ ...revelerScene(p, scene.id, true), ecran: { mode: 'carte', scene: scene.id } }))}>Montrer la carte</button>}
        </div>
        <NavEtapes />

        {(aventure.reperesRegion ?? []).filter((r) => r.apres === scene.id).map((r) => (
          <div key={r.id} className="tuile petit" style={{ borderLeft: '3px solid var(--or)' }}>
            Repère « {r.libelle} » sur la carte de la région : {estTerminee(partie, scene.id)
              ? <strong style={{ color: 'var(--soin)' }}>visible par les joueurs</strong>
              : <>caché aux joueurs jusqu’à ce que l’étape soit <strong>terminée</strong> (fin du combat ou bouton « Terminée »).</>}
          </div>
        ))}
        {scene.encadres.map((t, i) => (
          <section key={`${scene.id}-${i}`} className="carte lire">
            <TexteModifiable original={t} modifie={textes[`${scene.id}/lire/${i}`]} enregistrer={(v) => ecrireTexte(`${scene.id}/lire/${i}`, v)}
              titre={<div className="lab" style={{ color: 'var(--or)' }}>À lire aux joueurs</div>} />
          </section>
        ))}

        <section key={`${scene.id}-notes`} className="carte">
            <TexteModifiable original={scene.notes ?? ''} modifie={textes[`${scene.id}/notes`]} enregistrer={(v) => ecrireTexte(`${scene.id}/notes`, v)}
              titre={<h2 className="t">Notes MJ</h2>} />
        </section>

        {(scene.dialogues.length > 0 || scene.pnj.length > 0) && (
          <section className="carte">
            <h2 className="t">Dialogues et PNJ</h2>
            <div className="grille2">
              {scene.pnj.map((id) => {
                const pnj = aventure.pnj.find((x) => x.id === id);
                if (!pnj) return null;
                const ep = partie.pnj[id];
                return (
                  <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <button className="btn petit" style={{ alignSelf: 'flex-start' }} onClick={() => aller('pnj', { pnj: id })}>{pnj.nom} · {LIBELLE_PNJ[ep?.statut ?? 'inconnu']}</button>
                    {scene.dialogues.filter((d) => d.pnj === id).map((d, i) => (
                      <div key={i} className="tuile"><span className="t" style={{ fontSize: 16 }}>« {d.texte} »</span>{d.quand && <div className="petit doux">{d.quand}</div>}</div>
                    ))}
                    {pnj.infos.length > 0 && <div className="lab">Informations à révéler</div>}
                    {pnj.infos.map((inf) => (
                      <label key={inf.id} className="coche">
                        <input type="checkbox" checked={!!ep?.infos[inf.id]} onChange={() => maj((_, p) => basculerInfoPnj(p, id, inf.id))} />
                        <span className="petit">{inf.texte}</span>
                      </label>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>
        )}
        <section className="carte">
          <h2 className="t">Mes notes</h2>
          <textarea className="champ" value={partie.notes[scene.id] ?? ''} placeholder="Ce qui s’est passé ici, idées, rappels…"
            onChange={(e) => { const v = e.target.value; maj((_, p) => ({ ...p, notes: { ...p.notes, [scene.id]: v } })); }} />
        </section>
      </main>

      <aside className="cote">
        {carte && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="t">Carte MJ</h2>
            <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid var(--bordure)', background: 'var(--creux)' }}>
              <CarteZones carte={carte} imageFond={fond} numeros={!fond} label="Carte du MJ"
                zones={aventure.scenes.filter((s) => s.carte === carte.id && s.zone).map((s) => ({
                  id: s.id, points: s.zone!, numero: s.numero, etat: s.id === scene.id ? 'courante' : partie.scenes[s.id]?.revelee ? 'revelee' : 'cachee',
                }))}
                surZone={(id) => maj((_, p) => ({ ...p, sceneCourante: id }))} />
            </div>
            <span className="petit doux">Clique une zone pour l’ouvrir. En vert : zones visibles par les joueurs.</span>
          </section>
        )}
        <ApercuJoueurs />
        <section className="carte" style={{ padding: '14px 16px' }}>
          <div className="ligne" style={{ gap: 8, flexWrap: 'nowrap' }}><h2 className="t" style={{ flex: 1, fontSize: 20 }}>Musique</h2><CommandesLecteur /></div>
          <div><button className="btn petit" onClick={() => aller('musique')}>Bibliothèque</button></div>
          {musiques.length === 0
            ? <span className="doux petit">Ajoute d’abord des morceaux dans la bibliothèque musicale.</span>
            : (['ambiance', 'combat'] as TypeMusique[]).map((t) => (
              <div key={t} className="ligne" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <span className="lab" style={{ width: 70 }}>{t === 'ambiance' ? 'Ambiance' : 'Combat'}</span>
                <select className="champ liste-musique" value={choixMusique[t] ?? ''} onChange={(e) => associer(t, e.target.value)} aria-label={`Musique ${t}`}>
                  <option value="">Aucune</option>
                  {musiques.filter((m) => m.type === t).map((m) => <option key={m.id} value={m.id}>{m.titre}</option>)}
                </select>
                <button className="btn petit" disabled={!choixMusique[t]} onClick={() => jouerMusique(choixMusique[t])} aria-label={`Jouer la musique ${t}`}>▶</button>
              </div>
            ))}
          {scene.creatures.length > 0 && musiques.length > 0 && <span className="petit doux">La musique de combat démarre toute seule au lancement du combat.</span>}
        </section>
        {scene.creatures.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="ligne" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <h2 className="t" style={{ flex: 1 }}>Créatures</h2>
              {partie.combat
                ? <button className="btn petit or" onClick={() => aller('combat')}>Reprendre le combat</button>
                : <button className="btn petit or" onClick={lancerCombat}>Lancer le combat</button>}
            </div>
            {scene.creatures.map((c, i) => {
              const m = aventure.monstres.find((x) => x.id === c.monstre);
              return (
                <button key={i} className="tuile" style={{ border: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6 }} onClick={() => aller('bestiaire', { monstre: c.monstre })} title="Ouvrir la fiche du bestiaire">
                  <span className="ligne" style={{ flexWrap: 'nowrap', gap: 10 }}>
                    {m && <Portrait packId={aventure.id} m={m} />}
                    <span style={{ flex: 1 }}><span className="n" style={{ fontSize: 22, color: 'var(--or)' }}>{c.nombre} × </span><strong>{m?.nom ?? c.monstre}</strong></span>
                  </span>
                  {m && (
                    <span className="ligne" style={{ gap: 6 }}>
                      <span className="pastille-stat"><span className="lab">CA</span> {m.ca}</span>
                      <span className="pastille-stat"><span className="lab">PV</span> {m.pv}</span>
                      <span className="pastille-stat" title={chapitre?.px === 'jalons' ? 'À titre indicatif : ce chapitre donne les PX par étapes' : undefined}><span className="lab">PX</span> {m.px}{chapitre?.px === 'jalons' ? '*' : ''}</span>
                    </span>
                  )}
                  {c.note && <span className="petit doux">{c.note}</span>}
                </button>
              );
            })}
            {totalPx > 0 && (chapitre?.px === 'jalons'
              ? <span className="petit doux">* À titre indicatif : ce chapitre donne les PX aux étapes de l’histoire, pas par monstre.</span>
              : <span className="petit doux">Total si tous vaincus : {totalPx} PX, soit {Math.floor(totalPx / nbPj)} par personnage.</span>)}
          </section>
        )}
        {evenements.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="t">Événements clefs</h2>
            {evenements.map((e) => (
              <label key={e.id} className="coche">
                <input type="checkbox" checked={!!partie.evenements[e.id]}
                  onChange={() => maj((av, p) => (p.evenements[e.id] ? annulerEvenement(av, p, e.id) : realiserEvenement(av, p, e.id)))} />
                <span><strong className="petit">{e.libelle}</strong>{e.detail && <span className="petit doux"><br />{e.detail}</span>}</span>
              </label>
            ))}
          </section>
        )}
        {scene.tresors.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="t">Trésor</h2>
            {scene.tresors.map((id) => {
              const o = aventure.objets.find((x) => x.id === id);
              if (!o) return null;
              const deja = partie.inventaire.some((i) => i.id === o.id);
              return (
                <div key={id} className="tuile" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <strong className="petit">{o.nom}</strong>
                  {o.description && <span className="petit doux">{o.description}</span>}
                  <button className="btn petit" disabled={deja} onClick={() => maj((_, p) => ajouterObjet(p, o.id, o.nom, o.valeurPo, o.monnaie))}>{deja ? 'Récupéré par le groupe' : 'Ajouter à l’inventaire du groupe'}</button>
                </div>
              );
            })}
          </section>
        )}
      </aside>
    </>
  );
}
