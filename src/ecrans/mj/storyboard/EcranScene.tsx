// Écran MJ d'une scène ou d'une salle : encadrés, PNJ, notes, événements, trésor.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { Md } from '../../../composants/Md';
import { NoteLibre } from '../../../composants/NoteLibre';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import { annulerPrise, dejaPris, prendreObjet } from '../../../services/inventaire';
import {
  annulerEvenement, changerStatutScene, repereVisible, realiserEvenement,
} from '../../../services/partie';
import { texteALire } from '../../../services/lecture';
import type { Aventure, Scene } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import { aReprendre, bilanDe } from '../../../services/combat';
import { combatRattache } from '../../../services/etapes';
import { OuvrirPlateau, resumeBilan } from '../combat/communs';
import { presentsDe } from '../../../services/habitants';
import { PnjPresents } from './PnjDuLieu';
import { ApercuJoueurs } from './ApercuJoueurs';
import { AfficherBoutique, PanneauBoutique } from './PanneauBoutique';
import { EnteteEtape } from './EnteteEtape';

/** Combat de ce lieu, joué sur sa propre carte : qui attend, et le bouton qui ouvre la préparation. */
function CombatDuLieu({ aventure, partie, combat }: { aventure: Aventure; partie: Partie; combat: Scene }) {
  const bilan = bilanDe(partie, combat.id), reprendre = aReprendre(aventure, partie, combat.id);
  const c = partie.combat?.scene === combat.id && !partie.combat.termine ? partie.combat : undefined;
  const ennemis = combat.creatures.map((x) => `${x.nombre} × ${aventure.monstres.find((m) => m.id === x.monstre)?.nom ?? '?'}`).join(', ');
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <h2 className="t">Combat</h2>
      <span className="petit doux">{bilan && !c ? `${reprendre ? 'Combat interrompu' : 'Combat terminé'} · ${resumeBilan(bilan)}` : ennemis}</span>
      <OuvrirPlateau scene={combat.id} or={!bilan || reprendre || !!c} etape
        libelle={c ? (c.preparation ? 'Continuer la préparation' : 'Revenir au combat') : bilan ? 'Revoir le plateau du combat' : 'Préparer le combat'}
        titre="Sur la carte de ce combat. Rien ne s’affiche chez les joueurs." />
    </section>
  );
}

export function EcranScene() {
  const [onglet, setOnglet] = useState<{ scene: string; id: string }>();
  const { aventure, partie, maj } = useMagasin();
  const textes = useMagasin((s) => s.textes);
  const ecrireTexte = useMagasin((s) => s.ecrireTexte);
  const scene = aventure?.scenes.find((s) => s.id === partie?.sceneCourante);
  if (!aventure || !partie || !scene) return <main className="principal"><div className="vide">Scène introuvable.</div></main>;
  const lire = texteALire(scene, textes);
  const combat = combatRattache(aventure, scene.id);
  const boutique = aventure.boutiques?.find((b) => b.id === scene.boutique);
  // Le choix ne vaut que pour cette étape : la suivante s'ouvre sur son texte.
  const presentation = scene.presentation ?? [];
  const choisi = onglet?.scene === scene.id ? onglet.id : presentation[0]?.id ?? 'lieu';
  const vitrine = boutique && choisi === 'boutique';
  const fiche = presentation.find((x) => x.id === choisi);
  const onglets = [...presentation.map((x) => [x.id, x.titre]), ['lieu', presentation.length > 0 ? 'L’histoire' : 'Le lieu'], ...(boutique ? [['boutique', 'Boutique']] : [])];
  const presents = presentsDe(aventure, partie, scene.id);
  const chapitre = aventure.chapitres.find((c) => c.id === scene.chapitre);
  const evenements = scene.evenements.map((id) => aventure.evenements.find((e) => e.id === id)).filter((e) => !!e);

  return (
    <>
      <main className="principal">
        <EnteteEtape sceneId={scene.id} surtitre={scene.groupe ?? chapitre?.titre}
          titre={<>{scene.numero !== undefined && <span style={{ color: 'var(--or)' }}>{scene.numero} - </span>}{scene.titre}</>} />

        {onglets.length > 1 && <div className="onglets">
          {onglets.map(([id, titre]) => <button key={id} className="puce" aria-pressed={id === choisi} onClick={() => setOnglet({ scene: scene.id, id })}>{titre}</button>)}
          {vitrine && <><span className="espace" /><AfficherBoutique boutique={boutique} /></>}
        </div>}
        {vitrine ? <PanneauBoutique key={boutique.id} boutique={boutique} /> : fiche ? (
          <section key={`${scene.id}-${fiche.id}`} className="carte style-lire">
            <TexteModifiable original={fiche.texte} modifie={textes[`${scene.id}/presentation/${fiche.id}`]} enregistrer={(v) => ecrireTexte(`${scene.id}/presentation/${fiche.id}`, v)}
              titre={<><div className="t titre-mj">Réservé au MJ</div><h2 className="t" style={{ fontSize: 22 }}>{fiche.titre}</h2></>} />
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
        {lire.original && (
          <section key={`${scene.id}-lire`} className="carte lire texte-a-lire">
            <TexteModifiable original={lire.original} modifie={lire.modifie} enregistrer={(v) => ecrireTexte(`${scene.id}/lire`, v)}
              titre={<div className="lab" style={{ color: 'var(--or)' }}>À lire aux joueurs</div>} />
          </section>
        )}

        <PnjPresents key={`${scene.id}-pnj`} aventure={aventure} partie={partie} scene={scene} presents={presents} />

        <section key={`${scene.id}-notes`} className="carte style-lire">
            <TexteModifiable original={scene.notes ?? ''} modifie={textes[`${scene.id}/notes`]} enregistrer={(v) => ecrireTexte(`${scene.id}/notes`, v)}
              titre={<h2 className="t titre-mj">Notes MJ</h2>} />
        </section>

        <section key={`${scene.id}-mes-notes`} className="carte">
          <NoteLibre titre={<h2 className="t">Mes notes</h2>} nom="Mes notes" valeur={partie.notes[scene.id] ?? ''} aide="Ce qui s’est passé ici, idées, rappels…"
            changer={(v) => maj((_, p) => ({ ...p, notes: { ...p.notes, [scene.id]: v } }))} />
        </section>
        </>}
      </main>

      <aside className="cote">
        <ApercuJoueurs />
        {combat && <CombatDuLieu aventure={aventure} partie={partie} combat={combat} />}
        <OuvrirPlateau scene={scene.id} or={!combat} etape />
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
              const deja = dejaPris(partie, o.id);
              return (
                <div key={id} className="tuile" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <strong className="petit">{o.nom}</strong>
                  {o.description && <span className="petit doux">{o.description}</span>}
                  {deja
                    ? <div className="ligne petit"><span className="doux">Récupéré par le groupe</span><span className="espace" /><button className="btn petit" title="Le trésor et ses pièces reviennent ici" onClick={() => maj((av, p) => annulerPrise(av, p, o.id))}>Annuler</button></div>
                    : <button className="btn petit" onClick={() => maj((av, p) => prendreObjet(av, p, o.id))}>Ajouter à l’inventaire du groupe</button>}
                </div>
              );
            })}
          </section>
        )}
      </aside>
    </>
  );
}
