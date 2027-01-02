// Suivi de combat : à gauche la liste par initiative, la fiche du combattant sélectionné et celle de sa cible ; à droite la carte.
import { useEffect, useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { adversaires, aReprendre, annulerPreparation, armeDe, changerArme, enchainementDe, bilanDe, enAttente, profilDe, libelle, ouvrirPreparation, ouvrirRenforts, placesDuGroupe, rouvrirPreparation, seuilPourToucher, terminerCombat, tourSuivant, retirerEnnemis, viderPlateau } from '../../../services/combat';
import { effetSurJet } from '../../../services/tir';
import { lancerEtape } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import type { Scene } from '../../../modele/pack';
import type { Combat, Combattant } from '../../../modele/partie';
import { ChoixCible, majCombat, OuvrirPlateau, Plateau, resumeBilan, RetourStoryboard, RENFORTS, REPRENDRE } from './communs';
import { FenetreFinCombat } from './FenetreFinCombat';
import { FicheCombattant } from './FicheCombattant';
import { JetAttaque } from './JetAttaque';
import type { AttaqueDuTour } from './AttaquesDuTour';
import { ListeCombat } from './ListeCombat';
import { Preparation } from './Preparation';
import { useToucheTour } from './useToucheTour';
import { etapeDe } from '../../../services/etapes';


function ChoixDuCombat({ revenir }: { revenir?: () => void }) {
  const { aventure, partie, maj } = useMagasin();
  if (!aventure || !partie) return null;
  const bilans = Object.fromEntries(aventure.scenes.map((s) => [s.id, bilanDe(partie, s.id)]));
  // Ce qui attend dans chaque zone, ennemis déplacés et survivants compris.
  const range = viderPlateau(aventure, partie);
  const presents = (s: Scene) => enAttente(aventure, range, s.id).filter((e) => e.ici === s.id && e.pion.camp === 'monstre').map((e) => profilDe(aventure, e.pion)?.nom ?? '?');
  const types = (noms: string[]) => [...new Set(noms)].map((nom) => `${noms.filter((x) => x === nom).length} × ${nom}`).join(', ');
  const ouverte = etapeDe(aventure, partie.sceneCourante);
  const preparer = (s: Scene) => maj((av, p) => ouvrirPreparation(av, p, s.id));
  return (
    <main className="principal">
      <h1 className="t">Combat</h1>
      <p className="doux" style={{ margin: 0 }}>Aucun combat en cours. Choisis une scène pour préparer le combat.</p>
      {revenir && <div><button className="btn" onClick={revenir}>Revenir au plateau du dernier combat</button></div>}
      <div className="grille2">
        {aventure.scenes.map((s) => ({ s, noms: presents(s) })).filter(({ s, noms }) => bilans[s.id] || noms.length > 0).map(({ s, noms }) => (
          <article key={s.id} className={`carte combat-choix ${etapeDe(aventure, s.id) === ouverte ? 'courante' : ''}`}>
            <div>
            {etapeDe(aventure, s.id) === ouverte && <div className="lab">Étape ouverte</div>}
            <strong>{s.groupe ? `${s.groupe} · ` : ''}{s.numero !== undefined ? `${s.numero} · ` : ''}{s.titre}</strong>
            <span className="petit doux" style={{ display: 'block' }}>{types(noms)}</span>
            </div>
            {bilans[s.id]
              ? <span className="combat-fini"><strong>{bilans[s.id]!.debout && noms.length > 0 ? 'Combat interrompu' : 'Combat terminé'}</strong><span className="petit doux">{resumeBilan(bilans[s.id]!)}</span>
                  <button className="btn petit" aria-label={`${noms.length > 0 ? 'Reprendre le combat' : 'Renforts'} : ${s.titre}`} title={noms.length > 0 ? REPRENDRE : RENFORTS} onClick={() => maj((av, p) => ouvrirRenforts(av, p, s.id))}>{noms.length > 0 ? 'Reprendre le combat' : 'Renforts'}</button></span>
              : <button className={`btn ${etapeDe(aventure, s.id) === ouverte ? 'or' : 'contour-or'}`} aria-label={`Préparer le combat : ${s.titre}`} onClick={() => preparer(s)}>Préparer le combat</button>}
          </article>
        ))}
      </div>
    </main>
  );
}

/** Bandeau entre les deux fiches (`actif` = celui du haut) : qui attaque qui, et pour une créature le résultat à faire au dé. */
function Duel({ actif, cible, combat, cle, proposer, multi }: { multi?: { rang: number; total: number; fini: boolean; entamee: boolean; rate: () => void }; actif: Combattant; cible?: Combattant; combat: Combat; cle: string; proposer: (montant: string | null) => void }) {
  const { aventure, partie } = useMagasin();
  if (!aventure || !partie) return null;
  const adverse = !!cible && adversaires(actif, cible);
  const arme = armeDe(aventure, actif);
  const seuil = adverse && arme ? seuilPourToucher(arme.toucher, cible.ca) : undefined;
  const carte = aventure.cartes.find((k) => k.id === aventure.scenes.find((s) => s.id === combat.scene)?.carte);
  // Attaquer révèle sa position : l'avantage d'un attaquant caché ne vaut que pour la première attaque du tour.
  const effet = adverse && effetSurJet(aventure, partie.personnages, combat, multi?.entamee ? { ...actif, cache: false } : actif, cible, carte);
  const lance = adverse && arme && seuil !== undefined;
  return (
    <>
    <div className="combat-duel">
      <span className="doux">{!cible ? 'Sans cible' : adverse ? (multi && !multi.fini ? `Attaque ${multi.rang + 1} sur ${multi.total}` : 'Attaque') : 'Aide'}</span>
      <ChoixCible c={actif} combat={combat} />
      {seuil !== undefined && <><span className="n">{seuil}</span><span className="doux">{seuil < 20 ? 'ou plus ' : ''}au d20</span></>}
      {adverse && seuil === undefined && <><span className="doux">CA à atteindre</span><span className="n">{cible.ca}</span></>}
      {effet && !(lance && /^(Avantage|Désavantage)/.test(effet)) && <span className="pastille" title={effet}>{effet.split(' : ')[0]}</span>}
    </div>
    {lance && (multi?.fini
      ? <div className="combat-jet doux">Ses {multi.total} attaques sont faites.</div>
      : <JetAttaque key={cle} arme={arme} ca={cible.ca} effet={effet || undefined} proposer={proposer} suivante={multi && multi.rang + 1 < multi.total ? multi.rang + 2 : undefined} rate={multi?.rate} />)}
    </>
  );
}

export function EcranCombat() {
  const { aventure, partie, page, maj, aller } = useMagasin();
  const [fenetre, setFenetre] = useState<'fin' | null>(null);
  // Combat terminé : le plateau reste affiché tant que le MJ ne demande pas à en préparer un autre.
  const [autre, setAutre] = useState(false);
  const [choisi, setChoisi] = useState<string | null>(null);
  // Dégâts lancés, pour cette attaque précise (tour, attaquant, cible, arme).
  const [jet, setJet] = useState<{ cle: string; montant: string; rang: number } | null>(null);
  // Quand le tour change, la sélection revient à celui qui joue.
  const enCours = partie?.combat;
  useToucheTour(page === 'combat' && !!enCours && !enCours.preparation && !enCours.termine);
  // Attaques multiples de celui qui joue : oubliées au tour suivant, comme les jets.
  const [suivi, setSuivi] = useState<{ tour: string; attaques: AttaqueDuTour[]; rang: number } | null>(null);
  const tour = `${enCours?.round}-${enCours?.combattants[enCours.actif]?.id}`;
  const [tourVu, setTourVu] = useState(tour);
  if (tourVu !== tour) { setTourVu(tour); setChoisi(null); }
  // À chaque tour, l'enchaînement repart de sa première attaque.
  useEffect(() => {
    const joue = enCours?.combattants[enCours.actif];
    if (!aventure || !joue || enCours.preparation || enCours.termine) return;
    const noms = enchainementDe(aventure, joue);
    const tenue = armeDe(aventure, joue)?.nom;
    if (tenue && tenue !== noms[0] && noms.includes(tenue)) majCombat((k) => changerArme(aventure, k, joue.id, noms[0]));
  }, [tour]);
  if (!aventure || !partie) return null;
  const combat = partie.combat;
  if (!combat) return <ChoixDuCombat />;
  if (combat.termine && autre) return <ChoixDuCombat revenir={() => setAutre(false)} />;

  const scene = aventure.scenes.find((s) => s.id === combat.scene);
  const lieu = scene ? `${scene.groupe ? `${scene.groupe} · ` : ''}${scene.numero !== undefined ? `zone ${scene.numero}` : scene.titre}` : '';
  // La musique de combat ne survit pas au combat. Si elle ne joue pas, on ne touche pas au son.
  const reprendreAmbiance = () => {
    const { type, enLecture } = audio.etat();
    if (type === 'combat' && enLecture && !lancerEtape(etapeDe(aventure, combat.scene))) void audio.pause();
  };
  if (combat.preparation) {
    return <Preparation combat={combat} lieu={lieu} annuler={() => { reprendreAmbiance(); maj(annulerPreparation); if (!combat.renforts) aller(placesDuGroupe(aventure, partie, combat.scene) ? 'plateau' : 'storyboard'); }} />;
  }

  const aCarte = aventure.cartes.some((c) => c.id === scene?.carte);
  if (combat.termine) {
    const bilan = bilanDe(partie, combat.scene);
    const reprendre = aReprendre(aventure, partie, combat.scene);
    const fuite = !!bilan?.debout && reprendre;
    return (
      <main className="principal combat">
        <div className="combat-tete">
          <div><div className="lab">{lieu}</div><h1 className="t">{fuite ? 'Combat interrompu' : 'Combat terminé'} <span className="petit doux">{fuite ? `au round ${combat.round}` : `en ${combat.round} round${combat.round > 1 ? 's' : ''} · les pions restent en place`}</span></h1></div>
          <RetourStoryboard scene={combat.scene} titre="Revenir à l’étape de ce combat" />
          <OuvrirPlateau scene={combat.scene} />
          <button className="btn" title="Ceux de ce combat. Les pions des joueurs et les ennemis des autres zones restent sur la carte" onClick={() => maj(retirerEnnemis)}>Retirer les ennemis</button>
          <button className={`btn ${reprendre ? 'or' : ''}`} title={reprendre ? REPRENDRE : RENFORTS} onClick={() => maj((av, p) => ouvrirRenforts(av, p, combat.scene))}>{reprendre ? 'Reprendre le combat' : 'Renforts'}</button>
          <button className={`btn ${reprendre ? '' : 'or grand'}`} onClick={() => setAutre(true)}>Préparer un autre combat</button>
        </div>
        <div className="combat-zone">
          <div className={`combat-colonne ${aCarte ? '' : 'sans-carte'}`}>
            {bilan && (
              <section className="combat-bilan" aria-label="Bilan du combat">
                {bilan.tues !== undefined && <div><div className="lab">Monstres tués</div><span className="n">{bilan.tues}</span> <span className="petit doux">sur {bilan.monstres}</span></div>}
                {!!bilan.assommes && <div><div className="lab">Assommés</div><span className="n" style={{ color: 'var(--arcane)' }}>{bilan.assommes}</span></div>}
                {([['Debout', fuite ? bilan.debout : 0], ['Enfuis', bilan.enfuis?.length], ['Calmés', combat.combattants.filter((c) => c.calme && c.pv > 0).length]] as const).map(([nom, n]) => !!n && <div key={nom}><div className="lab">{nom}</div><span className="n">{n}</span></div>)}
                <div><div className="lab">PX remportés</div><span className="n">{bilan.px}</span> <span className="petit doux">soit {bilan.parPj} par personnage</span></div>
              </section>
            )}
            <ListeCombat combat={combat} large={!aCarte} choisi={choisi ?? undefined} voir={setChoisi} />
          </div>
          <Plateau combat={combat} selection={choisi ?? undefined} choisir={setChoisi} />
        </div>
      </main>
    );
  }
  const actif = combat.combattants[combat.actif];
  // Sélectionner montre une fiche et son adversaire : ni le tour ni les cibles ne changent.
  const vu = combat.combattants.find((c) => c.id === choisi) ?? actif;
  const cible = combat.combattants.find((c) => c.id === vu?.cible);
  // Dégâts moyens proposés seulement quand une créature attaque : les joueurs lancent leurs propres dés.
  const arme = vu && armeDe(aventure, vu);
  const degats = vu && cible && vu.camp !== 'pj' && adversaires(vu, cible) ? /^\d+$/.exec(arme?.degats.trim() ?? '')?.[0] ?? '' : '';
  const noms = vu ? enchainementDe(aventure, vu) : [];
  const aSonTour = vu?.id === actif?.id;
  const { attaques, rang } = aSonTour && suivi?.tour === tour ? suivi : { attaques: noms.map((nom): AttaqueDuTour => ({ nom })), rang: 0 };
  const allerA = (liste: AttaqueDuTour[], i: number) => {
    setSuivi({ tour, attaques: liste, rang: i });
    if (vu && liste[i] && liste[i].nom !== arme?.nom) majCombat((k) => changerArme(aventure, k, vu.id, liste[i].nom));
  };
  // Attaque faite : on passe à la première qui reste ; toutes faites, le rang sort de la liste.
  const noter = (resultat: string) => {
    if (rang >= attaques.length) return;
    const liste = attaques.map((a, i) => (i === rang ? { ...a, resultat } : a));
    const reste = liste.findIndex((a) => !a.resultat);
    allerA(liste, reste < 0 ? liste.length : reste);
  };
  const multiple = noms.length > 0 && aSonTour;
  const cle = `${tour}-${vu?.id}-${cible?.id}-${arme?.nom}-${multiple ? rang : ''}`;
  const lance = jet?.cle === cle ? jet : null;
  const proposer = (montant: string | null) => setJet((j) => (montant === null ? null : { cle, montant, rang: (j?.rang ?? 0) + 1 }));

  return (
    <main className="principal combat">
      <div className="combat-tete">
        {/* Avant le texte : cliqué à chaque tour, il ne doit pas bouger avec la longueur du nom. */}
        <button className="btn or grand" title="Touche ²" aria-keyshortcuts="²" onClick={() => majCombat(tourSuivant)}>Tour suivant</button>
        <div><div className="lab">{lieu}</div><h1 className="t">Round <span className="n">{combat.round}</span> · au tour de {actif ? libelle(actif) : '—'}</h1></div>
        <RetourStoryboard scene={combat.scene} titre="Le combat reste au même round et au même tour : reviens par le menu Combat ou par « Ouvrir le plateau »" />
        <OuvrirPlateau scene={combat.scene} />
        <button className="btn" title="Ajouter un combattant, revoir initiatives, PV, CA et armes, sans perdre le tour en cours" onClick={() => majCombat(rouvrirPreparation)}>Préparer le combat</button>
        <button className="btn" onClick={() => setFenetre('fin')}>Terminer le combat</button>
      </div>
      <div className="combat-zone">
        <div className={`combat-colonne ${aCarte ? '' : 'sans-carte'}`}>
          <ListeCombat combat={combat} large={!aCarte} choisi={vu?.id} voir={setChoisi} />
          {actif && vu && (
            <section className="combat-face">
              <FicheCombattant key={`fiche-${tour}-${vu.id}`} c={vu} role={vu.id === actif.id ? 'joue' : 'vue'} degats="" actif={actif} fermer={() => setChoisi(null)}
                tour={noms.length > 0 ? { attaques, rang, choisir: aSonTour ? (i) => allerA(attaques.map((a, j) => (j === i ? { nom: a.nom } : a)), i) : undefined, armer: (nom) => { if (aSonTour && rang < attaques.length) setSuivi({ tour, rang, attaques: attaques.map((a, i) => (i === rang ? { ...a, nom } : a)) }); } } : undefined} />
              <Duel actif={vu} cible={cible} combat={combat} cle={cle} proposer={proposer}
                multi={multiple ? { rang, total: attaques.length, fini: rang >= attaques.length, entamee: attaques.some((a, i) => i !== rang && a.resultat), rate: () => noter('Raté') } : undefined} />
              {cible && <FicheCombattant key={`cible-${tour}-${vu.id}-${cible.id}-${degats}-${lance?.rang}-${multiple ? rang : ''}`} c={cible} role="cible" degats={lance ? lance.montant : multiple && rang >= attaques.length ? '' : degats} saisir={!!lance?.montant}
                blesse={multiple && vu && adversaires(vu, cible) ? (n) => noter(`${n} dégâts`) : undefined} />}
            </section>
          )}
        </div>
        <Plateau combat={combat} actif={actif?.id} selection={vu?.id} choisir={setChoisi} />
      </div>
      {fenetre === 'fin' && <FenetreFinCombat fermer={() => setFenetre(null)} valider={(choix) => {
        setFenetre(null);
        reprendreAmbiance();
        setChoisi(null); setAutre(false);
        // Retour à l'étape du combat ; le plateau et le bilan restent dans le menu Combat.
        maj((av, p) => ({ ...terminerCombat(av, p, Date.now(), choix), sceneCourante: combat.scene }));
        aller('storyboard');
      }} />}
    </main>
  );
}
