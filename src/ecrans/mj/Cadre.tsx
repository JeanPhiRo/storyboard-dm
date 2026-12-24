// Cadre commun des écrans MJ : en-tête (PX, séance, écran joueurs) et navigation.
import { useMagasin, type Page } from '../../etat/magasin';
import type { ModeEcran } from '../../modele/partie';
import { illustrationPour, niveauPourPx, prochainSeuil, sceneEnCours, seanceCourante } from '../../services/partie';
import { Storyboard } from './storyboard/Storyboard';
import { ArbreScenes } from './storyboard/ArbreScenes';
import { EcranPnj } from './pnj/EcranPnj';
import { EcranQuetes } from './quetes/EcranQuetes';
import { EcranBestiaire } from './bestiaire/EcranBestiaire';
import { EcranCombat } from './combat/EcranCombat';
import { EcranJournal } from './journal/EcranJournal';
import { EcranJoueursMJ } from './joueurs/EcranJoueursMJ';
import { EcranMusique } from './musique/EcranMusique';
import { useMusiques } from '../../etat/musiques';
import { useEffect } from 'react';
import { GrandApercu } from './storyboard/ApercuJoueurs';

const PAGES: [Page, string][] = [
  ['storyboard', 'Storyboard'], ['pnj', 'PNJ'], ['quetes', 'Quêtes et événements'], ['bestiaire', 'Bestiaire'],
  ['combat', 'Combat'], ['journal', 'Journal'], ['joueurs', 'Joueurs'], ['musique', 'Musique'],
];

const MODES: [ModeEcran, string][] = [['noir', 'Noir'], ['illustration', 'Illustration'], ['region', 'Région'], ['carte', 'Carte']];

export function ouvrirEcranJoueurs() {
  const url = `${location.pathname}${location.search}#joueurs`;
  window.open(url, 'sbdm-joueurs', 'popup,width=1280,height=720');
}

/** Ce que montre l'écran des joueurs : noir, illustration, région ou carte. */
export function ModesEcran() {
  const { aventure, partie, maj } = useMagasin();
  if (!aventure || !partie) return null;
  return (
    <div className="segment" role="group" aria-label="Écran des joueurs">
      {MODES.map(([m, l]) => (
        <button key={m} aria-pressed={partie.ecran.mode === m} disabled={m === 'region' && !aventure.carteRegion}
          onClick={() => maj((av, p) => {
            if (m !== 'illustration') return { ...p, ecran: { mode: m, scene: p.sceneCourante } };
            const src = illustrationPour(av, p, p.sceneCourante);
            return { ...p, ecran: { mode: m, scene: p.sceneCourante, illustrationDe: src !== p.sceneCourante ? src : undefined } };
          })}>{l}</button>
      ))}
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

export function Cadre() {
  const { aventure, partie, page, aller, maj, exporter, fermerPartie } = useMagasin();
  // La bibliothèque musicale est chargée dès l'ouverture (la musique de combat démarre depuis n'importe quelle page).
  const chargerMusiques = useMusiques((s) => s.charger);
  useEffect(() => { void chargerMusiques(); }, [chargerMusiques]);
  if (!aventure || !partie) return null;
  const seance = seanceCourante(partie);
  const seuil = prochainSeuil(partie.px);
  return (
    <div className="app">
      <header className="entete">
        <button className="marque" onClick={fermerPartie} title="Retour à l’accueil">StoryBoard DM</button>
        <span className="doux petit">{aventure.titre} · {partie.nom}</span>
        <span className="espace" />
        <span className="petit doux">Séance {seance.numero} · {new Date(seance.debut).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' })}</span>
        <span className="pill-px"><span className="lab">PX</span><span className="n" style={{ fontSize: 18 }}>{partie.px}</span><span className="petit doux">{seuil ? `/ ${seuil}` : ''} · niv. {niveauPourPx(partie.px)}</span></span>
        {/* Commandes de l'écran joueurs et musique : dans la colonne de droite du storyboard uniquement */}
        <button className="btn petit" onClick={exporter} title="Télécharger une sauvegarde de la partie">Exporter</button>
      </header>
      <div className="corps">
        <nav className="nav" aria-label="Navigation">
          {PAGES.map(([id, libelle]) => (
            <button key={id} className="nav-lien" aria-current={page === id ? 'page' : undefined} onClick={() => {
              // Storyboard ramène à l'étape en cours (sinon à la dernière scène consultée).
              if (id === 'storyboard') { const ec = sceneEnCours(partie); if (ec) maj((_, p) => ({ ...p, sceneCourante: ec })); }
              aller(id);
            }}>
              {libelle}{id === 'combat' && partie.combat && <span className="pastille" style={{ color: 'var(--danger)' }}>en cours</span>}
            </button>
          ))}
          <div className="separateur" />
          <ArbreScenes />
        </nav>
        {page === 'storyboard' && <Storyboard />}
        {page === 'pnj' && <EcranPnj />}
        {page === 'quetes' && <EcranQuetes />}
        {page === 'bestiaire' && <EcranBestiaire />}
        {page === 'combat' && <EcranCombat />}
        {page === 'journal' && <EcranJournal />}
        {page === 'joueurs' && <EcranJoueursMJ />}
        {page === 'musique' && <EcranMusique />}
      </div>
      <GrandApercu />
    </div>
  );
}
