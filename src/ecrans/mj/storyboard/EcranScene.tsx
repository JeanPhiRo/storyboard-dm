// Écran MJ d'une scène ou d'une salle : encadrés, notes, créatures, dialogues, événements, trésor, carte.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { Md } from '../../../composants/Md';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import {
  ajouterObjet, annulerEvenement, basculerInfoPnj, changerStatutScene, repereVisible, realiserEvenement,
} from '../../../services/partie';
import { bilanDe, creaturesDe } from '../../../services/combat';
import { OuvrirPlateau, resumeBilan } from '../combat/communs';
import { LIBELLE_PNJ } from '../pnj/EcranPnj';
import { Portrait } from '../bestiaire/EcranBestiaire';
import { ApercuJoueurs } from './ApercuJoueurs';
import { AfficherBoutique, PanneauBoutique } from './PanneauBoutique';
import { Miniature } from './Miniature';
import { StatutsEtape } from './StatutsEtape';

import { CommandesLecteur } from '../musique/Lecteur';
import { choisir } from '../../../services/ambiances';
import { jouerMusique, useMusiques } from '../../../etat/musiques';
import type { TypeMusique } from '../../../modele/partie';


export function EcranScene() {
  const [onglet, setOnglet] = useState<{ scene: string; id: string }>();
  const { aventure, partie, maj, aller, ambiances, changerAmbiances } = useMagasin();
  const musiques = useMusiques((s) => s.musiques);
  const textes = useMagasin((s) => s.textes);
  const ecrireTexte = useMagasin((s) => s.ecrireTexte);
  const scene = aventure?.scenes.find((s) => s.id === partie?.sceneCourante);
  if (!aventure || !partie || !scene) return <main className="principal"><div className="vide">Scène introuvable.</div></main>;
  const boutique = aventure.boutiques?.find((b) => b.id === scene.boutique);
  // Le choix ne vaut que pour cette étape : la suivante s'ouvre sur son texte.
  const presentation = scene.presentation ?? [];
  const choisi = onglet?.scene === scene.id ? onglet.id : presentation[0]?.id ?? 'lieu';
  const vitrine = boutique && choisi === 'boutique';
  const fiche = presentation.find((x) => x.id === choisi);
  const onglets = [...presentation.map((x) => [x.id, x.titre]), ['lieu', presentation.length > 0 ? 'L’histoire' : 'Le lieu'], ...(boutique ? [['boutique', 'Boutique']] : [])];
  const chapitre = aventure.chapitres.find((c) => c.id === scene.chapitre);
  const evenements = scene.evenements.map((id) => aventure.evenements.find((e) => e.id === id)).filter((e) => !!e);
  const creatures = creaturesDe(aventure, partie, scene.id);
  const resteAVaincre = creatures.some((c) => c.tues < c.nombre);
  const totalPx = creatures.reduce((s, c) => s + c.nombre * (aventure.monstres.find((m) => m.id === c.monstre)?.px ?? 0), 0);
  const nbPj = Math.max(1, partie.seances[partie.seances.length - 1].presents.length || partie.personnages.length);

  // Pendant l'arrivée de renforts, le combat a repris : son bilan attend la fin.
  const enCombat = partie.combat?.scene === scene.id && !partie.combat.termine;
  const bilan = enCombat ? undefined : bilanDe(partie, scene.id);
  const choixMusique = ambiances[scene.id] ?? {};
  const associer = (t: TypeMusique, id: string) =>
    changerAmbiances((a) => choisir(a, [scene.id], t, id));

  return (
    <>
      <main className="principal">
        <div className="ligne fin" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
          <Miniature sceneId={scene.id} />
          <div style={{ flex: '1 1 240px', minWidth: 0 }}>
            <div className="lab">{scene.groupe ?? chapitre?.titre}</div>
            <h1 className="t">{scene.numero !== undefined && <span style={{ color: 'var(--or)' }}>{scene.numero} - </span>}{scene.titre}</h1>
          </div>
          <StatutsEtape sceneId={scene.id} />
        </div>

        {onglets.length > 1 && <div className="onglets">
          {onglets.map(([id, titre]) => <button key={id} className="puce" aria-pressed={id === choisi} onClick={() => setOnglet({ scene: scene.id, id })}>{titre}</button>)}
          {vitrine && <><span className="espace" /><AfficherBoutique boutique={boutique} /></>}
        </div>}
        {vitrine ? <PanneauBoutique key={boutique.id} boutique={boutique} /> : fiche ? (
          <section key={`${scene.id}-${fiche.id}`} className="carte style-lire">
            <TexteModifiable original={fiche.texte} modifie={textes[`${scene.id}/presentation/${fiche.id}`]} enregistrer={(v) => ecrireTexte(`${scene.id}/presentation/${fiche.id}`, v)}
              titre={<><div className="lab">Réservé au MJ</div><h2 className="t" style={{ fontSize: 22 }}>{fiche.titre}</h2></>} />
          </section>
        ) : <>
        {(aventure.reperesRegion ?? []).filter((r) => r.apres === scene.id).map((r) => (
          <div key={r.id} className="tuile petit" style={{ borderLeft: '3px solid var(--or)' }}>
            Repère « {r.libelle} » sur la carte de la région : {repereVisible(partie, r)
              ? <strong style={{ color: 'var(--soin)' }}>visible par les joueurs</strong>
              : r.desEnCours
              ? <>caché aux joueurs jusqu’à ce que l’étape soit <strong>en cours</strong>.</>
              : <>caché aux joueurs jusqu’à ce que l’étape soit <strong>terminée</strong> (fin du combat ou bouton « Terminée »).</>}
          </div>
        ))}
        {scene.encadres.map((t, i) => (
          <section key={`${scene.id}-${i}`} className="carte lire">
            <TexteModifiable original={t} modifie={textes[`${scene.id}/lire/${i}`]} enregistrer={(v) => ecrireTexte(`${scene.id}/lire/${i}`, v)}
              titre={<div className="lab" style={{ color: 'var(--or)' }}>À lire aux joueurs</div>} />
          </section>
        ))}

        <section key={`${scene.id}-notes`} className="carte style-lire">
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
        </>}
      </main>

      <aside className="cote">
        <ApercuJoueurs />
        <OuvrirPlateau scene={scene.id} or />
        <section className="carte" style={{ padding: '14px 16px' }}>
          <div className="ligne" style={{ gap: 8, flexWrap: 'nowrap' }}><h2 className="t" style={{ flex: 1, fontSize: 20 }}>Musique</h2><CommandesLecteur /></div>
          {musiques.length === 0
            ? <span className="doux petit">Ajoute d’abord des morceaux dans l’écran Musiques et illustrations (menu de gauche).</span>
            : (['ambiance', 'combat'] as TypeMusique[]).map((t) => (
              <div key={t} className="ligne" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <span className="lab" style={{ width: 70 }}>{t === 'ambiance' ? 'Ambiance' : 'Combat'}</span>
                <select className="champ liste-musique" value={choixMusique[t] ?? ''} onChange={(e) => associer(t, e.target.value)} aria-label={`Musique ${t}`}>
                  <option value="">Aucune</option>
                  {musiques.filter((m) => m.type === t || m.id === choixMusique[t]).map((m) => <option key={m.id} value={m.id}>{m.titre}</option>)}
                </select>
                <button className="btn petit" disabled={!choixMusique[t]} onClick={() => jouerMusique(choixMusique[t])} aria-label={`Jouer la musique ${t}`}>▶</button>
              </div>
            ))}
          {scene.creatures.length > 0 && musiques.length > 0 && <span className="petit doux">La musique de combat se lance avec le bouton « Musique » de l’écran Combat.</span>}
        </section>
        {(scene.creatures.length > 0 || creatures.length > 0 || bilan) && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="t">Créatures</h2>
            {bilan && <div className="combat-fini"><strong>Combat terminé</strong><span className="petit doux">{resumeBilan(bilan)}</span></div>}
            {creatures.length === 0 && !bilan && <span className="petit doux">Parties se battre dans une autre zone.</span>}
            {creatures.map((c, i) => {
              const m = aventure.monstres.find((x) => x.id === c.monstre);
              return (
                <button key={i} className="tuile" style={{ border: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6 }} onClick={() => aller('bestiaire', { monstre: c.monstre })} title="Ouvrir la fiche du bestiaire">
                  <span className="ligne" style={{ flexWrap: 'nowrap', gap: 10 }}>
                    {m && <Portrait packId={aventure.id} m={m} />}
                    <span style={{ flex: 1 }}><span className="n" style={{ fontSize: 22, color: 'var(--or)' }}>{c.nombre} × </span><strong>{m?.nom ?? c.monstre}</strong>
                      {c.tues > 0 && <span className="petit doux" style={{ display: 'block' }}>{c.tues === c.nombre ? (c.nombre > 1 ? 'Tous tués' : 'Tué') : `${c.tues} tué${c.tues > 1 ? 's' : ''}, ${c.nombre - c.tues} en vie`}</span>}</span>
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
            {totalPx > 0 && resteAVaincre && (chapitre?.px === 'jalons'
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
