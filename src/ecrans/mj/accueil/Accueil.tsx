// Accueil : parties en cours (ouvrir, exporter, supprimer, restaurer) et packs d'aventure (importer, créer une partie, supprimer).
import { useRef, useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { ImagePack } from '../../../composants/ImagePack';
import type { Aventure } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import type { PackLu, SauvegardeLue } from '../../../services/import-export';
import { copieAncienne, erreurNom, etapeEnCours, libelleVersion, nombreJoueurs } from '../../../services/accueil';
import { FenetreMajPack, FenetreNouvellePartie, FenetreRestaurer, FenetreSupprimerPack, FenetreSupprimerPartie } from './Fenetres';

type Ouverte =
  | { type: 'nouvelle'; aventure: Aventure }
  | { type: 'maj-pack'; installe: Aventure; lu: PackLu }
  | { type: 'supprimer-pack'; aventure: Aventure }
  | { type: 'supprimer-partie'; partie: Partie }
  | { type: 'restaurer'; sauvegarde: SauvegardeLue };

const quand = (t: number) => new Date(t).toLocaleString('fr-BE', { dateStyle: 'short', timeStyle: 'short' });

function LignePartie({ partie, supprimer }: { partie: Partie; supprimer: () => void }) {
  const { aventures, ouvrirPartie, exporterDepuisAccueil, exporterMesTextes, exportEnCours, copies } = useMagasin();
  const copie = copies[partie.id];
  const av = aventures.find((a) => a.id === partie.packId);
  const etape = av && etapeEnCours(av, partie);
  return (
    <li className="rang partie">
      <div>
        <h3 className="t">{partie.nom}</h3>
        <div className="petit doux">{av ? `${av.titre}, ${libelleVersion(av)}` : partie.packTitre ?? 'Pack inconnu'}</div>
        <div className="petit doux">Modifiée le {quand(partie.modifieLe)}</div>
        <div className={`petit ${copieAncienne(partie, copie) ? 'alerte' : 'doux'}`}>{copie ? `Dernière copie le ${quand(copie)}` : 'Jamais exportée'}</div>
      </div>
      <div>
        <div className="lab">Étape en cours</div>
        {etape ? <><div>{etape.titre}</div><div className="petit doux">{etape.detail}</div></>
          : <div className="petit alerte">Pack non installé : importe-le pour rouvrir cette partie.</div>}
      </div>
      <div>
        <div className="lab">Joueurs</div>
        <div className="n rang-nombre">{nombreJoueurs(partie)}</div>
      </div>
      <div className="rang-actions">
        <button className="btn or" disabled={!av} onClick={() => void ouvrirPartie(partie.id)}>Ouvrir</button>
        <button className="btn" disabled={exportEnCours} title="Une copie complète : partie, joueurs, textes, images et musiques ajoutées" onClick={() => void exporterDepuisAccueil(partie.id)}>Exporter</button>
        <button className="btn" disabled={!av} title="Un fichier léger avec seulement les textes que tu as modifiés. Il ne remplace pas une copie complète." onClick={() => void exporterMesTextes(partie.id)}>Exporter mes textes</button>
        <button className="btn danger" onClick={supprimer}>Supprimer</button>
      </div>
    </li>
  );
}

export function Accueil() {
  const { aventures, parties, lireFichierPack, installerPack, lireFichierSauvegarde, restaurer } = useMagasin();
  const fichierPack = useRef<HTMLInputElement>(null);
  const fichierSauvegarde = useRef<HTMLInputElement>(null);
  const [ouverte, setOuverte] = useState<Ouverte | null>(null);
  const fermer = () => setOuverte(null);

  async function choisirPack(f: File) {
    const lu = await lireFichierPack(f);
    if (!lu) return;
    const installe = aventures.find((a) => a.id === lu.aventure.id);
    if (installe) setOuverte({ type: 'maj-pack', installe, lu });
    else await installerPack(lu);
  }

  async function choisirSauvegarde(f: File) {
    const s = await lireFichierSauvegarde(f);
    if (!s) return;
    // Rien à écraser et nom libre : on restaure sans poser de question.
    if (parties.some((p) => p.id === s.partie.id) || erreurNom(parties, s.partie.nom)) setOuverte({ type: 'restaurer', sauvegarde: s });
    else await restaurer(s, s.partie.nom);
  }

  return (
    <div className="app">
      <header className="entete"><span className="marque">StoryBoard DM</span><span className="doux petit">Assistant du maître du jeu</span></header>
      <main className="accueil">
        <section>
          <div className="ligne">
            <h1 className="t">Parties en cours</h1>
            <span className="espace" />
            <button className="btn" onClick={() => fichierSauvegarde.current?.click()}>Restaurer une sauvegarde</button>
          </div>
          {parties.length === 0 ? (
            <div className="carte vide">{aventures.length ? 'Aucune partie. Crée la première depuis un pack d’aventure.' : 'Aucune partie. Importe un pack d’aventure, puis crée ta première partie.'}</div>
          ) : (
            <ul className="liste-plate">
              {[...parties].sort((a, b) => b.modifieLe - a.modifieLe).map((p) => (
                <LignePartie key={p.id} partie={p} supprimer={() => setOuverte({ type: 'supprimer-partie', partie: p })} />
              ))}
            </ul>
          )}
        </section>
        <section>
          <div className="ligne">
            <h1 className="t">Packs d’aventure</h1>
            <span className="espace" />
            <button className="btn contour-or" onClick={() => fichierPack.current?.click()}>Importer un pack</button>
          </div>
          {aventures.length === 0 ? <div className="carte vide">Aucun pack installé.</div> : (
            <ul className="liste-plate">
              {aventures.map((a) => {
                const n = parties.filter((p) => p.packId === a.id).length;
                return (
                  <li key={a.id} className={`rang pack${a.couverture ? ' avec-image' : ''}`}>
                    {a.couverture && <ImagePack key={a.version} packId={a.id} chemin={a.couverture} alt="" vide="" />}
                    <div>
                      <h3 className="t">{a.titre} <span className="pastille version">{libelleVersion(a)}</span></h3>
                      {a.sousTitre && <div className="petit doux">{a.sousTitre}</div>}
                      <div className="petit doux">{n === 0 ? 'Aucune partie' : `Utilisé par ${n} partie${n > 1 ? 's' : ''}`}</div>
                    </div>
                    <div className="rang-actions">
                      <button className="btn contour-or" onClick={() => setOuverte({ type: 'nouvelle', aventure: a })}>Nouvelle partie</button>
                      <button className="btn danger" onClick={() => setOuverte({ type: 'supprimer-pack', aventure: a })}>Supprimer</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <p className="petit doux">Tout reste dans ce navigateur. Exporte tes parties pour en garder une copie.</p>
        <input ref={fichierPack} type="file" accept=".zip" hidden aria-label="Fichier du pack" onChange={(e) => { const f = e.target.files?.[0]; if (f) void choisirPack(f); e.target.value = ''; }} />
        <input ref={fichierSauvegarde} type="file" accept=".sbdm,.json" hidden aria-label="Fichier de sauvegarde" onChange={(e) => { const f = e.target.files?.[0]; if (f) void choisirSauvegarde(f); e.target.value = ''; }} />
      </main>
      {ouverte?.type === 'nouvelle' && <FenetreNouvellePartie aventure={ouverte.aventure} fermer={fermer} />}
      {ouverte?.type === 'maj-pack' && <FenetreMajPack installe={ouverte.installe} lu={ouverte.lu} fermer={fermer} />}
      {ouverte?.type === 'supprimer-pack' && <FenetreSupprimerPack aventure={ouverte.aventure} fermer={fermer} />}
      {ouverte?.type === 'supprimer-partie' && <FenetreSupprimerPartie partie={ouverte.partie} fermer={fermer} />}
      {ouverte?.type === 'restaurer' && <FenetreRestaurer sauvegarde={ouverte.sauvegarde} fermer={fermer} />}
    </div>
  );
}
