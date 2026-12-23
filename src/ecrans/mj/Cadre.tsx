// Cadre commun des écrans MJ : en-tête (PX, séance, écran joueurs) et navigation.
import { useMagasin, type Page } from '../../etat/magasin';
import type { ModeEcran } from '../../modele/partie';
import { niveauPourPx, prochainSeuil, seanceCourante } from '../../services/partie';
import { Storyboard } from './storyboard/Storyboard';
import { ArbreScenes } from './storyboard/ArbreScenes';
import { EcranPnj } from './pnj/EcranPnj';
import { EcranQuetes } from './quetes/EcranQuetes';
import { EcranBestiaire } from './bestiaire/EcranBestiaire';
import { EcranCombat } from './combat/EcranCombat';
import { EcranJournal } from './journal/EcranJournal';
import { EcranJoueursMJ } from './joueurs/EcranJoueursMJ';
import { EcranMusique } from './musique/EcranMusique';
import { Lecteur } from './musique/Lecteur';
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

export function Cadre() {
  const { aventure, partie, page, aller, maj, exporter, fermerPartie, ouvrirApercu } = useMagasin();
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
        <div className="segment" role="group" aria-label="Écran des joueurs">
          {MODES.map(([m, l]) => (
            <button key={m} aria-pressed={partie.ecran.mode === m} disabled={m === 'region' && !aventure.carteRegion}
              onClick={() => maj((_, p) => ({ ...p, ecran: { mode: m, scene: p.sceneCourante } }))}>{l}</button>
          ))}
        </div>
        <button className="btn petit" onClick={ouvrirApercu} title="Voir l’écran joueurs en grand (et y pointer si la case est cochée)">Aperçu</button>
        <button className="btn petit" onClick={ouvrirEcranJoueurs}>Ouvrir l’écran joueurs</button>
        <button className="btn petit" onClick={exporter} title="Télécharger une sauvegarde de la partie">Exporter</button>
      </header>
      <div className="corps">
        <nav className="nav" aria-label="Navigation">
          {PAGES.map(([id, libelle]) => (
            <button key={id} className="nav-lien" aria-current={page === id ? 'page' : undefined} onClick={() => aller(id)}>
              {libelle}{id === 'combat' && partie.combat && <span className="pastille" style={{ color: 'var(--danger)' }}>en cours</span>}
            </button>
          ))}
          <Lecteur />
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
