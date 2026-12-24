// Suivi de combat : liste par initiative et plateau côte à côte, puis la fiche de celui qui joue face à celle de sa cible.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { adversaires, armeDe, effetCache, libelle, preparerCombat, rouvrirPreparation, seuilPourToucher, terminerCombat, tourSuivant } from '../../../services/combat';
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
  const preparer = (s: Scene) => maj((av, p) => {
    const p2 = passerEnCours(av, revelerScene(p, s.id, true), s.id);
    return { ...p2, sceneCourante: s.id, combat: preparerCombat(av, p2, s.id), ecran: s.carte ? { mode: 'carte', scene: s.id } : p2.ecran };
  });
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

/** Bandeau entre les deux fiches : qui attaque qui, et pour une créature le résultat à faire au dé. */
function Duel({ actif, cible, combat }: { actif: Combattant; cible?: Combattant; combat: Combat }) {
  const aventure = useMagasin((s) => s.aventure);
  if (!aventure) return null;
  const adverse = !!cible && adversaires(actif, cible);
  const arme = armeDe(aventure, actif);
  const seuil = adverse && arme ? seuilPourToucher(arme.toucher, cible.ca) : undefined;
  const effet = adverse && effetCache(actif, cible);
  return (
    <div className="combat-duel">
      <strong>{actif.nom}</strong><span className="doux">{!cible ? 'n’a pas de cible' : adverse ? 'attaque' : 'aide'}</span>
      <ChoixCible c={actif} combat={combat} />
      {seuil !== undefined && <><span className="doux">touche avec</span><span className="n">{seuil}</span>{seuil < 20 && <span>ou plus</span>}<span className="doux">au d20 ({arme?.toucher} contre CA {cible?.ca})</span></>}
      {adverse && seuil === undefined && <><span className="doux">CA à atteindre</span><span className="n">{cible.ca}</span></>}
      {effet && <span className="pastille">{effet}</span>}
    </div>
  );
}

export function EcranCombat() {
  const { aventure, partie, maj, aller } = useMagasin();
  const [fenetre, setFenetre] = useState<'fin' | 'ajout' | null>(null);
  const [consulte, setConsulte] = useState<{ tour: string; id: string } | null>(null);
  const [carteAgrandie, setCarteAgrandie] = useState(false);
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

  // Sans carte dans cette scène, il n'y a rien à agrandir.
  const aCarte = aventure.cartes.some((c) => c.id === scene?.carte);
  const grand = aCarte && carteAgrandie;
  const actif = combat.combattants[combat.actif];
  const cible = combat.combattants.find((c) => c.id === actif?.cible);
  // Dégâts moyens proposés seulement quand une créature attaque : les joueurs lancent leurs propres dés.
  const arme = actif && armeDe(aventure, actif);
  const degats = actif && cible && actif.camp !== 'pj' && adversaires(actif, cible) ? /^\d+$/.exec(arme?.degats.trim() ?? '')?.[0] ?? '' : '';
  const tour = `${combat.round}-${actif?.id}`;
  // Cliquer sur un combattant montre sa fiche sans rien changer au combat ; la consultation s'arrête avec le tour.
  const vu = consulte?.tour === tour && consulte.id !== actif?.id && consulte.id !== cible?.id ? combat.combattants.find((c) => c.id === consulte.id) : undefined;
  const voir = (id: string) => setConsulte({ tour, id });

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
        <ListeCombat combat={combat} large={!aCarte} mini={grand} vu={vu?.id} voir={voir} />
        <Plateau combat={combat} actif={actif?.id} choisir={voir} grand={grand} agrandir={() => setCarteAgrandie(!grand)} />
      </div>
      {actif && !grand && (
        <section className="combat-face">
          <Duel actif={actif} cible={cible} combat={combat} />
          <FicheCombattant key={`joue-${tour}`} c={actif} role="joue" degats="" />
          {vu ? <FicheCombattant key={`vue-${tour}-${vu.id}`} c={vu} role="vue" degats="" actif={actif} fermer={() => setConsulte(null)} />
            : cible ? <FicheCombattant key={`cible-${tour}-${cible.id}-${degats}`} c={cible} role="cible" degats={degats} />
              : <div className="combat-fiche cible vide">Choisis « Définir une cible » pour voir sa fiche ici.</div>}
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
