// Cadre commun des écrans MJ : en-tête (partie, étape en cours, PX), menu en icônes et colonne des étapes.
import { useMagasin, type Page } from '../../etat/magasin';
import type { ModeEcran } from '../../modele/partie';
import { aMonterDeNiveau, ecranPour, niveauPourPx, prochainSeuil, sceneEnCours, totalPx } from '../../services/partie';
import { nomPropre } from '../../services/essai';
import { nombreJoueurs } from '../../services/accueil';
import { Storyboard } from './storyboard/Storyboard';
import { NavEtapes } from './storyboard/NavEtapes';
import { ColonneEtapes } from './storyboard/ColonneEtapes';
import { etapeDe, nomEtape } from '../../services/etapes';
import { EcranPnj } from './pnj/EcranPnj';
import { EcranQuetes } from './quetes/EcranQuetes';
import { EcranInventaire } from './inventaire/EcranInventaire';
import { EcranBestiaire } from './bestiaire/EcranBestiaire';
import { EcranCombat } from './combat/EcranCombat';
import { EcranPlateau } from './plateau/EcranPlateau';
import { EcranJournal } from './journal/EcranJournal';
import { EcranJoueursMJ } from './joueurs/EcranJoueursMJ';
import { EcranMusique } from './musique/EcranMusique';
import { useMusiques } from '../../etat/musiques';
import { BarreIcones } from './BarreIcones';
import { useEffect, useState } from 'react';
import { GrandApercu, VueApercu } from './storyboard/ApercuJoueurs';

// Menu : en haut ce qui sert pendant la séance, en bas la préparation (au-dessus d'« Accueil »).
const PAGES_HAUT: [Exclude<Page, 'plateau'>, string][] = [
  ['storyboard', 'Storyboard'], ['combat', 'Combat'], ['pnj', 'PNJ'], ['bestiaire', 'Bestiaire'],
  ['quetes', 'Quêtes'], ['inventaire', 'Inventaire'], ['journal', 'Journal'],
];
const PAGES_BAS: [Exclude<Page, 'plateau'>, string][] = [['joueurs', 'Joueurs'], ['musique', 'Musiques et illustrations']];

const MODES: [ModeEcran, string][] = [['noir', 'Noir'], ['illustration', 'Illustration'], ['region', 'Région'], ['carte', 'Carte']];

export function ouvrirEcranJoueurs() {
  const url = `${location.pathname}${location.search}#joueurs`;
  window.open(url, nomPropre('sbdm-joueurs'), 'popup,width=1280,height=720');
}

/** Ce que montre l'écran des joueurs : noir, illustration, région ou carte. */
export function ModesEcran() {
  const { aventure, partie, maj } = useMagasin();
  // Survol d'Illustration, Région ou Carte : petit aperçu de ce que verraient les joueurs, sans rien changer chez eux.
  const [survol, setSurvol] = useState<ModeEcran | null>(null);
  if (!aventure || !partie) return null;
  return (
    <div style={{ position: 'relative' }} onPointerLeave={() => setSurvol(null)}>
    <div className="segment" role="group" aria-label="Écran des joueurs">
      {MODES.map(([m, l]) => (
        <button key={m} aria-pressed={partie.ecran.mode === m && !partie.ecran.boutique} disabled={m === 'region' && !aventure.carteRegion}
          onPointerEnter={() => setSurvol(m === 'noir' ? null : m)}
          onClick={() => { setSurvol(null); maj((av, p) => ({ ...p, ecran: ecranPour(av, p, m) })); }}>{l}</button>
      ))}
    </div>
      {survol && (survol !== partie.ecran.mode || partie.ecran.boutique) && (
        <div className="survol-mode" aria-hidden>
          <VueApercu ecran={ecranPour(aventure, partie, survol)} />
        </div>
      )}
    </div>
  );
}

export function BoutonsEcran() {
  const ouvrirApercu = useMagasin((s) => s.ouvrirApercu);
  return (
    <>
      <button className="btn petit compact" onClick={ouvrirApercu} title="Voir l’écran joueurs en grand (et y pointer si la case est cochée)">Aperçu</button>
      <button className="btn petit compact" onClick={ouvrirEcranJoueurs}>Ouvrir l’écran joueurs</button>
    </>
  );
}

/** Rappel discret, décidé à l'ouverture de la partie et masqué pendant un combat. */
function RappelExport() {
  const { partie, copies, exporter, exportEnCours, reporterExport } = useMagasin();
  if (!partie) return null;
  const copie = copies[partie.id];
  return (
    <div className="toast rappel" role="status">
      <span>{copie ? `Ta dernière copie de cette partie date du ${new Date(copie).toLocaleDateString('fr-BE')}.` : 'Tu n’as encore aucune copie de cette partie.'} Si le navigateur est effacé, elle est perdue.</span>
      <button className="btn or compact" disabled={exportEnCours} onClick={() => void exporter()}>{exportEnCours ? 'Export en cours…' : 'Exporter'}</button>
      <button className="btn compact" onClick={reporterExport}>Plus tard</button>
    </div>
  );
}

export function Cadre() {
  const { aventure, partie, page, aller, maj, fermerPartie, rappelExport } = useMagasin();
  // La bibliothèque musicale est chargée dès l'ouverture (la musique de combat démarre depuis n'importe quelle page).
  const chargerMusiques = useMusiques((s) => s.charger);
  useEffect(() => { void chargerMusiques(); }, [chargerMusiques]);
  // Menu d'icônes et colonne des étapes : ouverts ou fermés ensemble, toujours ouverts à l'ouverture d'une partie.
  const [menuFerme, setMenuFerme] = useState(false);
  // Colonne de droite du storyboard : montrée à l'ouverture d'une partie. Cachée par le style, pour ne rien interrompre (musique, saisie).
  const [coteCache, setCoteCache] = useState(false);
  const titreCote = coteCache ? 'Afficher la colonne de droite' : 'Cacher la colonne de droite';
  // Combat en cours ouvert une fois : gardé en place, caché, pendant que le MJ consulte un autre écran. Jets, saisies et cadrage de la carte y restent.
  const combatEnCours = !!partie?.combat && !partie.combat.termine;
  const [combatOuvert, setCombatOuvert] = useState(false);
  const garder = combatEnCours && (combatOuvert || page === 'combat');
  if (garder !== combatOuvert) setCombatOuvert(garder);
  if (!aventure || !partie) return null;
  const nbJoueurs = nombreJoueurs(partie);
  const etape = sceneEnCours(partie);
  const seuil = prochainSeuil(partie.px);
  // Scintille en or tant que la fiche d'un personnage en jeu n'a pas le niveau que ses PX permettent.
  const aMonter = aMonterDeNiveau(partie);
  const ouvrir = (id: Page) => {
    // Storyboard ramène à l'étape en cours (sinon à la dernière scène consultée).
    if (id === 'storyboard') { const ec = sceneEnCours(partie); if (ec) maj((_, p) => ({ ...p, sceneCourante: ec })); }
    aller(id);
  };
  const enCombat = page === 'combat' && combatEnCours;
  // La musique proposée : celle du combat sur son écran, de l'étape affichée dans le storyboard, et de l'étape en cours ailleurs.
  const sceneMusique = (enCombat && partie.combat && etapeDe(aventure, partie.combat.scene)) || (page !== 'storyboard' && etape) || partie.sceneCourante;
  const contenuPx = <><span className="lab">PX</span><span className="n" style={{ fontSize: 18 }}>{totalPx(partie)}</span><span className="petit doux">· niv. {niveauPourPx(partie.px)}</span></>;
  return (
    <div className={`app ${enCombat ? 'en-combat' : ''}`}>
      {!enCombat && <header className="entete">
        <button className="barre-icone" aria-expanded={!menuFerme} aria-label={menuFerme ? 'Ouvrir le menu' : 'Fermer le menu'} title={menuFerme ? 'Ouvrir le menu' : 'Fermer le menu'} onClick={() => setMenuFerme(!menuFerme)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <div className="entete-partie" title={`${aventure.titre} - ${partie.nom}`}>
          <span className="entete-pack">{aventure.titre}</span>
          <span className="entete-nom">{'- '}{partie.nom}</span>
          <span className="entete-joueurs">({nbJoueurs} joueur{nbJoueurs > 1 ? 's' : ''})</span>
        </div>
        <div className="entete-centre">
        {etape
          ? <button className="entete-etape" onClick={() => ouvrir('storyboard')} title="Aller à l’étape en cours"><span className="point en-cours" /><span>{nomEtape(aventure, etape)}</span></button>
          : <span className="entete-etape doux">Aucune étape en cours</span>}
        <NavEtapes />
        </div>
        {aMonter.length > 0
          ? <button className="pill-px monter" onClick={() => ouvrir('joueurs')} title={`Niveau ${niveauPourPx(partie.px)} atteint (${partie.px} PX par personnage). Fiche à mettre à jour : ${aMonter.map((x) => x.nom).join(', ')}.`}>{contenuPx}</button>
          : <span className="pill-px" title={`Total gagné par le groupe. ${partie.px} PX par personnage${seuil ? `, niveau ${niveauPourPx(partie.px) + 1} à ${seuil}` : ''}.`}>{contenuPx}</span>}
        {page === 'storyboard' && <button className="barre-icone" aria-expanded={!coteCache} aria-label={titreCote} title={titreCote} onClick={() => setCoteCache(!coteCache)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M15 4v16" />{!coteCache && <path d="M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4z" fill="currentColor" stroke="none" />}</svg>
        </button>}
      </header>}
      <div className={`corps ${page === 'storyboard' && coteCache ? 'sans-cote' : ''}`}>
        {/* Pendant un combat, l'en-tête et son bouton sont masqués : le menu reste toujours là. */}
        {(enCombat || !menuFerme) && <BarreIcones musique={{ scene: sceneMusique, combat: enCombat }} combatEnCours={combatEnCours} haut={PAGES_HAUT} bas={PAGES_BAS} page={page === 'plateau' ? 'storyboard' : page} ouvrir={ouvrir} accueil={fermerPartie} />}
        {page === 'storyboard' && <>{!menuFerme && <ColonneEtapes />}<Storyboard /></>}
        {page === 'pnj' && <EcranPnj />}
        {page === 'quetes' && <EcranQuetes />}
        {page === 'inventaire' && <EcranInventaire />}
        {page === 'bestiaire' && <EcranBestiaire />}
        {(page === 'combat' || garder) && <div className="combat-garde" hidden={page !== 'combat'}><EcranCombat /></div>}
        {page === 'plateau' && <EcranPlateau />}
        {page === 'journal' && <EcranJournal />}
        {page === 'joueurs' && <EcranJoueursMJ />}
        {page === 'musique' && <EcranMusique />}
      </div>
      {rappelExport && !combatEnCours && <RappelExport />}
      <GrandApercu />
    </div>
  );
}
