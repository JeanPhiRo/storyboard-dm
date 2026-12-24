// Suivi de combat : liste par initiative et plateau côte à côte, puis la fiche de celui qui joue face à celle de sa cible.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { CarteZones, cadrer } from '../../../composants/CarteZones';
import { adversaires, armeDe, effetCache, majCombattant, preparerCombat, seuilPourToucher, terminerCombat, tourSuivant } from '../../../services/combat';
import { passerEnCours, revelerScene } from '../../../services/partie';
import { jouerMusique } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import type { Combattant } from '../../../modele/partie';
import { FenetreAjout, majCombat } from './communs';
import { FenetreFinCombat } from './FenetreFinCombat';
import { FicheCombattant } from './FicheCombattant';
import { ListeCombat } from './ListeCombat';
import { Preparation } from './Preparation';

function ChoixDuCombat() {
  const { aventure, maj } = useMagasin();
  if (!aventure) return null;
  return (
    <main className="principal">
      <h1 className="t">Combat</h1>
      <p className="doux" style={{ margin: 0 }}>Aucun combat en cours. Lance-le depuis la scène, ou choisis-la ici.</p>
      <div className="grille2">
        {aventure.scenes.filter((s) => s.creatures.length > 0).map((s) => (
          <button key={s.id} className="carte" style={{ textAlign: 'left' }} onClick={() => maj((av, p) => {
            const p2 = passerEnCours(av, revelerScene(p, s.id, true), s.id);
            return { ...p2, sceneCourante: s.id, combat: preparerCombat(av, p2, s.id), ecran: s.carte ? { mode: 'carte', scene: s.id } : p2.ecran };
          })}>
            <strong>{s.groupe ? `${s.groupe} · ` : ''}{s.numero !== undefined ? `${s.numero} · ` : ''}{s.titre}</strong>
            <span className="petit doux">{s.creatures.map((c) => `${c.nombre} × ${aventure.monstres.find((m) => m.id === c.monstre)?.nom ?? c.monstre}`).join(', ')}</span>
          </button>
        ))}
      </div>
    </main>
  );
}

/** Bandeau entre les deux fiches : qui attaque qui, et le résultat à faire au dé. */
function Duel({ actif, cible, plateau }: { actif: Combattant; cible?: Combattant; plateau: boolean }) {
  const { aventure, partie } = useMagasin();
  if (!aventure || !partie) return null;
  if (!cible) return <div className="combat-duel"><strong>{actif.nom}</strong><span className="doux">n’a pas de cible : clique sur un combattant dans la liste{plateau && ' ou sur le plateau'}.</span></div>;
  if (!adversaires(actif, cible)) return <div className="combat-duel"><strong>{actif.nom}</strong><span className="doux">aide</span><strong>{cible.nom}</strong></div>;
  const arme = armeDe(aventure, partie, actif);
  const seuil = arme && seuilPourToucher(arme.toucher, cible.ca);
  const effet = effetCache(actif, cible);
  return (
    <div className="combat-duel">
      <strong>{actif.nom}</strong><span className="doux">attaque</span><strong>{cible.nom}</strong>
      {seuil !== undefined
        ? <><span className="doux">· touche avec</span><span className="n">{seuil}</span><span>{seuil < 20 && 'ou plus'}</span><span className="doux">au d20 ({arme?.toucher} contre CA {cible.ca})</span></>
        : <span className="doux">· CA {cible.ca}</span>}
      {effet && <span className="pastille">{effet}</span>}
    </div>
  );
}

export function EcranCombat() {
  const { aventure, partie, maj, aller } = useMagasin();
  const [fenetre, setFenetre] = useState<'fin' | 'ajout' | null>(null);
  if (!aventure || !partie) return null;
  const combat = partie.combat;
  if (!combat) return <ChoixDuCombat />;

  const scene = aventure.scenes.find((s) => s.id === combat.scene);
  const lieu = scene ? `${scene.groupe ? `${scene.groupe} · ` : ''}${scene.numero !== undefined ? `zone ${scene.numero}` : scene.titre}` : '';
  const reprendreAmbiance = () => {
    const ambiance = scene && partie.musiques?.[scene.id]?.ambiance;
    if (ambiance) jouerMusique(ambiance); else void audio.pause();
  };
  if (combat.preparation) {
    return <Preparation combat={combat} lieu={lieu} annuler={() => { reprendreAmbiance(); maj((_, p) => ({ ...p, combat: null })); aller('storyboard'); }} />;
  }

  const carte = aventure.cartes.find((c) => c.id === scene?.carte);
  const actif = combat.combattants[combat.actif];
  const cible = combat.combattants.find((c) => c.id === actif?.cible);
  const viser = (id: string) => { if (actif && id !== actif.id) majCombat((c) => majCombattant(c, actif.id, { cible: id })); };
  // Dégâts moyens proposés seulement quand une créature attaque : les joueurs lancent leurs propres dés.
  const arme = actif && armeDe(aventure, partie, actif);
  const degats = actif && cible && actif.camp !== 'pj' && adversaires(actif, cible) ? /^\d+$/.exec(arme?.degats.trim() ?? '')?.[0] ?? '' : '';
  const tour = `${combat.round}-${actif?.id}`;

  return (
    <main className="principal combat">
      <div className="combat-tete">
        <div><div className="lab">{lieu}</div><h1 className="t">Round <span className="n">{combat.round}</span> · au tour de {actif?.nom ?? '—'}</h1></div>
        <button className="btn" onClick={() => setFenetre('ajout')}>+ Ajouter</button>
        <button className="btn" onClick={() => setFenetre('fin')}>Terminer le combat</button>
        <button className="btn or grand" onClick={() => majCombat(tourSuivant)}>Tour suivant</button>
      </div>
      <div className="combat-zone">
        <ListeCombat combat={combat} large={!carte} viser={viser} />
        {carte && (
          <section className="combat-plateau" title={`1 case = ${String(carte.caseMetres ?? 1.5).replace('.', ',')} m. Glisser un pion pour le déplacer, cliquer pour le prendre pour cible.`}>
            <CarteZones carte={carte} label="Plateau de combat" grille
              cadre={cadrer([combat.combattants.map((c) => [c.x, c.y] as [number, number])], carte.taillecase * 2, 1.1)}
              zones={aventure.scenes.filter((s) => s.carte === carte.id && s.zone).map((s) => ({ id: s.id, points: s.zone!, etat: 'revelee' as const }))}
              pions={combat.combattants.map((c) => ({ id: c.id, court: c.court, camp: c.camp, x: c.x, y: c.y, ko: c.pv === 0, cache: c.cache, actif: c.id === actif?.id }))}
              liens={combat.combattants.filter((c) => c.cible && (c.pv > 0 || c.camp === 'pj')).map((c) => [c.id, c.cible!] as [string, string])}
              deplacer={(id, x, y) => majCombat((c) => majCombattant(c, id, { x, y }))}
              choisirPion={viser} />
          </section>
        )}
      </div>
      {actif && (
        <section className="combat-face">
          <Duel actif={actif} cible={cible} plateau={!!carte} />
          <FicheCombattant key={`joue-${tour}`} c={actif} role="joue" degats="" />
          {cible ? <FicheCombattant key={`cible-${tour}-${cible.id}-${degats}`} c={cible} role="cible" degats={degats} /> : <div className="combat-fiche cible vide">La fiche de la cible s’affichera ici.</div>}
        </section>
      )}
      {fenetre === 'ajout' && <FenetreAjout fermer={() => setFenetre(null)} />}
      {fenetre === 'fin' && <FenetreFinCombat fermer={() => setFenetre(null)} valider={(choix) => {
        setFenetre(null);
        reprendreAmbiance();
        maj((av, p) => terminerCombat(av, p, Date.now(), choix)); aller('storyboard');
      }} />}
    </main>
  );
}
