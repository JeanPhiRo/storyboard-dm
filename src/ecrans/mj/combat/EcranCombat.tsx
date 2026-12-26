// Suivi de combat : à gauche la liste par initiative, la fiche du combattant sélectionné et celle de sa cible ; à droite la carte.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { adversaires, armeDe, libelle, preparerCombat, rouvrirPreparation, seuilPourToucher, terminerCombat, tourSuivant } from '../../../services/combat';
import { effetSurJet } from '../../../services/tir';
import { passerEnCours, revelerScene } from '../../../services/partie';
import { jouerMusique } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import type { Scene } from '../../../modele/pack';
import type { Combat, Combattant } from '../../../modele/partie';
import { BoutonMontrerTout, ChoixCible, FenetreAjout, majCombat, Plateau } from './communs';
import { FenetreFinCombat } from './FenetreFinCombat';
import { FicheCombattant } from './FicheCombattant';
import { ListeCombat } from './ListeCombat';
import { Preparation } from './Preparation';

function ChoixDuCombat() {
  const { aventure, partie, maj } = useMagasin();
  if (!aventure || !partie) return null;
  const preparer = (s: Scene) => {
    maj((av, p) => {
      const p2 = passerEnCours(av, revelerScene(p, s.id, true), s.id);
      return { ...p2, sceneCourante: s.id, combat: preparerCombat(av, p2, s.id), ecran: s.carte ? { mode: 'carte', scene: s.id } : p2.ecran };
    });
  };
  return (
    <main className="principal">
      <h1 className="t">Combat</h1>
      <p className="doux" style={{ margin: 0 }}>Aucun combat en cours. Choisis une scène pour préparer le combat.</p>
      <div className="grille2">
        {aventure.scenes.filter((s) => s.creatures.length > 0).map((s) => (
          <article key={s.id} className={`carte combat-choix ${s.id === partie.sceneCourante ? 'courante' : ''}`}>
            <div>
            {s.id === partie.sceneCourante && <div className="lab">Étape ouverte</div>}
            <strong>{s.groupe ? `${s.groupe} · ` : ''}{s.numero !== undefined ? `${s.numero} · ` : ''}{s.titre}</strong>
            <span className="petit doux" style={{ display: 'block' }}>{s.creatures.map((c) => `${c.nombre} × ${aventure.monstres.find((m) => m.id === c.monstre)?.nom ?? c.monstre}`).join(', ')}</span>
            </div>
            <button className={`btn ${s.id === partie.sceneCourante ? 'or' : 'contour-or'}`} aria-label={`Préparer le combat : ${s.titre}`} onClick={() => preparer(s)}>Préparer le combat</button>
          </article>
        ))}
      </div>
    </main>
  );
}

/** Bandeau entre les deux fiches (`actif` = celui du haut) : qui attaque qui, et pour une créature le résultat à faire au dé. */
function Duel({ actif, cible, combat }: { actif: Combattant; cible?: Combattant; combat: Combat }) {
  const { aventure, partie } = useMagasin();
  if (!aventure || !partie) return null;
  const adverse = !!cible && adversaires(actif, cible);
  const arme = armeDe(aventure, actif);
  const seuil = adverse && arme ? seuilPourToucher(arme.toucher, cible.ca) : undefined;
  const carte = aventure.cartes.find((k) => k.id === aventure.scenes.find((s) => s.id === combat.scene)?.carte);
  const effet = adverse && effetSurJet(aventure, partie.personnages, combat, actif, cible, carte);
  return (
    <div className="combat-duel">
      <span className="doux">{!cible ? 'Sans cible' : adverse ? 'Attaque' : 'Aide'}</span>
      <ChoixCible c={actif} combat={combat} />
      {seuil !== undefined && <><span className="n">{seuil}</span><span className="doux">{seuil < 20 ? 'ou plus ' : ''}au d20</span></>}
      {adverse && seuil === undefined && <><span className="doux">CA à atteindre</span><span className="n">{cible.ca}</span></>}
      {effet && <span className="pastille" title={effet}>{effet.split(' : ')[0]}</span>}
    </div>
  );
}

export function EcranCombat() {
  const { aventure, partie, maj, aller } = useMagasin();
  const [fenetre, setFenetre] = useState<'fin' | 'ajout' | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  // Quand le tour change, la sélection revient à celui qui joue.
  const enCours = partie?.combat;
  const tour = `${enCours?.round}-${enCours?.combattants[enCours.actif]?.id}`;
  const [tourVu, setTourVu] = useState(tour);
  if (tourVu !== tour) { setTourVu(tour); setChoisi(null); }
  if (!aventure || !partie) return null;
  const combat = partie.combat;
  if (!combat) return <ChoixDuCombat />;

  const scene = aventure.scenes.find((s) => s.id === combat.scene);
  const lieu = scene ? `${scene.groupe ? `${scene.groupe} · ` : ''}${scene.numero !== undefined ? `zone ${scene.numero}` : scene.titre}` : '';
  // La musique de combat ne survit pas au combat. Si elle ne joue pas, on ne touche pas au son.
  const reprendreAmbiance = () => {
    const { ambiance, combat: morceau } = partie.musiques?.[combat.scene] ?? {};
    const { id, enLecture } = audio.etat();
    if (!morceau || id !== morceau || !enLecture) return;
    if (ambiance) jouerMusique(ambiance); else void audio.pause();
  };
  if (combat.preparation) {
    return <Preparation combat={combat} lieu={lieu} annuler={() => { reprendreAmbiance(); maj((_, p) => ({ ...p, combat: null })); aller('storyboard'); }} />;
  }

  const aCarte = aventure.cartes.some((c) => c.id === scene?.carte);
  const actif = combat.combattants[combat.actif];
  // Sélectionner montre une fiche et son adversaire : ni le tour ni les cibles ne changent.
  const vu = combat.combattants.find((c) => c.id === choisi) ?? actif;
  const cible = combat.combattants.find((c) => c.id === vu?.cible);
  // Dégâts moyens proposés seulement quand une créature attaque : les joueurs lancent leurs propres dés.
  const arme = vu && armeDe(aventure, vu);
  const degats = vu && cible && vu.camp !== 'pj' && adversaires(vu, cible) ? /^\d+$/.exec(arme?.degats.trim() ?? '')?.[0] ?? '' : '';

  return (
    <main className="principal combat">
      <div className="combat-tete">
        <div><div className="lab">{lieu}</div><h1 className="t">Round <span className="n">{combat.round}</span> · au tour de {actif ? libelle(actif) : '—'}</h1></div>
        <BoutonMontrerTout combat={combat} />
        <button className="btn" title="Revoir initiatives, PV, CA et armes, sans perdre le tour en cours" onClick={() => majCombat(rouvrirPreparation)}>Préparer le combat</button>
        <button className="btn" onClick={() => setFenetre('ajout')}>+ Ajouter</button>
        <button className="btn" onClick={() => setFenetre('fin')}>Terminer le combat</button>
        <button className="btn or grand" onClick={() => majCombat(tourSuivant)}>Tour suivant</button>
      </div>
      <div className="combat-zone">
        <div className={`combat-colonne ${aCarte ? '' : 'sans-carte'}`}>
          <ListeCombat combat={combat} large={!aCarte} choisi={vu?.id} voir={setChoisi} />
          {actif && vu && (
            <section className="combat-face">
              <FicheCombattant key={`fiche-${tour}-${vu.id}`} c={vu} role={vu.id === actif.id ? 'joue' : 'vue'} degats="" actif={actif} fermer={() => setChoisi(null)} />
              <Duel actif={vu} cible={cible} combat={combat} />
              {cible && <FicheCombattant key={`cible-${tour}-${vu.id}-${cible.id}-${degats}`} c={cible} role="cible" degats={degats} />}
            </section>
          )}
        </div>
        <Plateau combat={combat} actif={actif?.id} selection={vu?.id} choisir={setChoisi} />
      </div>
      {fenetre === 'ajout' && <FenetreAjout fermer={() => setFenetre(null)} />}
      {fenetre === 'fin' && <FenetreFinCombat fermer={() => setFenetre(null)} valider={(choix) => {
        setFenetre(null);
        reprendreAmbiance();
        maj((av, p) => terminerCombat(av, p, Date.now(), choix)); aller('storyboard');
      }} />}
    </main>
  );
}
