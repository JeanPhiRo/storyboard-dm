// Accueil : installer un pack d'aventure, créer, ouvrir ou restaurer une partie.
import { useRef, useState } from 'react';
import { useMagasin } from '../../../etat/magasin';

export function Accueil() {
  const { aventures, parties, importerPack, nouvellePartie, ouvrirPartie, supprimerPartie, importerSauvegarde } = useMagasin();
  const pack = useRef<HTMLInputElement>(null);
  const sauvegarde = useRef<HTMLInputElement>(null);
  const [nom, setNom] = useState('');
  const [packId, setPackId] = useState('');
  const choisi = packId || aventures[0]?.id || '';

  return (
    <div className="app">
      <header className="entete"><span className="marque">StoryBoard DM</span><span className="doux petit">Assistant du maître du jeu</span></header>
      <main className="principal" style={{ maxWidth: 960, margin: '0 auto', width: '100%' }}>
        <h1 className="t">Bienvenue</h1>
        <section className="carte">
          <h2 className="t">Parties en cours</h2>
          {parties.length === 0 && <p className="doux" style={{ margin: 0 }}>Aucune partie pour l’instant.</p>}
          <ul className="liste-plate">
            {[...parties].sort((a, b) => b.modifieLe - a.modifieLe).map((p) => (
              <li key={p.id} className="tuile ligne">
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <strong>{p.nom}</strong>
                  <span className="petit doux">{aventures.find((a) => a.id === p.packId)?.titre ?? 'Pack non installé'} · séance {p.seances.length} · modifiée le {new Date(p.modifieLe).toLocaleString('fr-BE')}</span>
                </div>
                <span className="espace" />
                <button className="btn or" onClick={() => void ouvrirPartie(p.id)}>Ouvrir</button>
                <button className="btn petit danger" onClick={() => { if (confirm(`Supprimer la partie « ${p.nom} » ? Exporte-la d’abord si tu veux la garder.`)) void supprimerPartie(p.id); }}>Supprimer</button>
              </li>
            ))}
          </ul>
        </section>
        <section className="carte">
          <h2 className="t">Nouvelle partie</h2>
          {aventures.length === 0 ? (
            <p className="doux" style={{ margin: 0 }}>Installe d’abord un pack d’aventure (fichier .zip) avec le bouton ci-dessous.</p>
          ) : (
            <div className="ligne">
              <select className="champ" style={{ flex: '1 1 240px' }} value={choisi} onChange={(e) => setPackId(e.target.value)} aria-label="Aventure">
                {aventures.map((a) => <option key={a.id} value={a.id}>{a.titre}</option>)}
              </select>
              <input className="champ" style={{ flex: '1 1 240px' }} placeholder="Nom du groupe" value={nom} onChange={(e) => setNom(e.target.value)} aria-label="Nom de la partie" />
              <button className="btn or grand" onClick={() => void nouvellePartie(choisi, nom)}>Créer la partie</button>
            </div>
          )}
        </section>
        <section className="carte">
          <h2 className="t">Fichiers</h2>
          <div className="ligne">
            <button className="btn contour-or" onClick={() => pack.current?.click()}>Installer un pack d’aventure (.zip)</button>
            <button className="btn" onClick={() => sauvegarde.current?.click()}>Restaurer une sauvegarde (.sbdm)</button>
          </div>
          <p className="petit doux" style={{ margin: 0 }}>Installés : {aventures.map((a) => a.titre).join(', ') || 'aucun'}. Tout reste dans ce navigateur, rien n’est envoyé sur Internet.</p>
          <input ref={pack} type="file" accept=".zip" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importerPack(f); e.target.value = ''; }} />
          <input ref={sauvegarde} type="file" accept=".sbdm,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importerSauvegarde(f); e.target.value = ''; }} />
        </section>
      </main>
    </div>
  );
}
