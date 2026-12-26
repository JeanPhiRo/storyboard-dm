// Musiques et images : ce que chaque étape montre et fait entendre, et la bibliothèque des morceaux du MJ.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { useMusiques, useLecteur } from '../../../etat/musiques';
import { useImage } from '../../../etat/images';
import { audio } from '../../../services/audio';
import { sceneEnCours } from '../../../services/partie';
import { blocsDuChapitre, nomEtape } from '../../../services/etapes';
import { Fenetre } from '../../../composants/Fenetre';
import type { Aventure } from '../../../modele/pack';
import type { Musique, TypeMusique } from '../../../modele/partie';

const TYPES: [TypeMusique, string][] = [['ambiance', 'Ambiance'], ['combat', 'Combat']];

function BoutonEcoute({ m }: { m?: Musique }) {
  const lecteur = useLecteur();
  const joue = !!m && lecteur.id === m.id && lecteur.enLecture;
  return (
    <button className={`ecoute ${joue ? 'joue' : ''}`} disabled={!m} aria-label={!m ? 'Aucun morceau choisi' : joue ? `Pause : ${m.titre}` : `Écouter : ${m.titre}`}
      onClick={() => { if (joue) void audio.pause(); else if (m) void audio.jouer(m); }}>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d={joue ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2.5 1l8 5-8 5z'} /></svg>
    </button>
  );
}

function ImageEtape({ packId, chemin, nom, changee, ouvrir }: { packId: string; chemin?: string; nom: string; changee: boolean; ouvrir: () => void }) {
  const url = useImage(packId, chemin);
  return (
    <button className="etape-image" onClick={ouvrir} aria-label={`Changer l’illustration : ${nom}`} title="Changer l’illustration">
      {url ? <img src={url} alt="" /> : <span className="petit doux">Choisir</span>}
      {changee && <span className="etape-changee" title="Remplace l’image du pack" />}
    </button>
  );
}

function ChoixImage({ packId, choisie, chemin, actuelle, choisir }: { packId: string; choisie: boolean; chemin: string; actuelle: boolean; choisir: () => void }) {
  const url = useImage(packId, chemin);
  return (
    <button type="button" className="galerie-image" aria-pressed={choisie} onClick={choisir}>
      {url && <img src={url} alt="" />}{actuelle && <span className="badge">Image du pack</span>}
    </button>
  );
}

function Galerie({ aventure, nom, dePack, actuelle, fermer, choisir }: { aventure: Aventure; nom: string; dePack?: string; actuelle?: string; fermer: () => void; choisir: (c: string) => void }) {
  const [sel, setSel] = useState(actuelle);
  const images = [...new Set([aventure.chapitres[0]?.illustration, ...aventure.scenes.map((s) => s.illustration)])].filter((x): x is string => !!x);
  return (
    <Fenetre titre="Choisir l’illustration" action="Utiliser cette image" bloquee={!sel} fermer={fermer} valider={() => { if (sel) choisir(sel); fermer(); }}>
      <p className="doux">{nom}</p>
      <div className="ligne"><strong className="petit" style={{ flex: 1 }}>Mes images</strong><button type="button" className="btn petit contour-or">Ajouter une image</button></div>
      <p className="petit doux">Aucune image ajoutée. Une image de ton ordinateur (JPG, PNG, WebP) reste disponible hors ligne.</p>
      <strong className="petit">Images de l’aventure</strong>
      <div className="galerie">{images.map((c) => <ChoixImage key={c} packId={aventure.id} chemin={c} actuelle={c === dePack} choisie={sel === c} choisir={() => setSel(c)} />)}</div>
    </Fenetre>
  );
}

function Morceau({ m, usages }: { m: Musique; usages: string[] }) {
  const { modifier, supprimer } = useMusiques();
  const [ouvert, setOuvert] = useState(false);
  const [retrait, setRetrait] = useState(false);
  const etapes = `${usages.length} étape${usages.length > 1 ? 's' : ''}`;
  return (
    <div className="morceau">
      <div className="morceau-tete">
        <BoutonEcoute m={m} />
        <span className="morceau-titre">{m.titre}</span>
        <span className="petit doux" title={usages.join('\n')}>{usages.length ? etapes : 'Non utilisé'}</span>
        <button className="morceau-crayon" aria-expanded={ouvert} aria-label={`Modifier : ${m.titre}`} title="Modifier" onClick={() => setOuvert(!ouvert)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /></svg></button>
      </div>
      {ouvert && (
        <div className="morceau-detail">
          <label><span className="lab">Titre</span><input className="champ" value={m.titre} onChange={(e) => modifier({ ...m, titre: e.target.value })} /></label>
          <label><span className="lab">Auteur et licence</span><input className="champ" value={m.credit} placeholder="À citer si la licence le demande" onChange={(e) => modifier({ ...m, credit: e.target.value })} /></label>
          <div className="ligne">
            <div className="segment" role="group" aria-label="Type">{TYPES.map(([t, l]) => <button key={t} aria-pressed={m.type === t} onClick={() => modifier({ ...m, type: t })}>{l}</button>)}</div>
            <span className="espace" /><button className="btn petit danger" onClick={() => (usages.length ? setRetrait(true) : void supprimer(m.id))}>Retirer</button>
          </div>
        </div>
      )}
      {retrait && <Fenetre titre="Retirer ce morceau ?" action="Retirer" danger fermer={() => setRetrait(false)} valider={() => void supprimer(m.id)}>
        <p>« {m.titre} » est utilisé par {etapes}, qui n’{usages.length > 1 ? 'auront' : 'aura'} plus de musique.</p></Fenetre>}
    </div>
  );
}

export function EcranMusique() {
  const { aventure, partie, maj } = useMagasin();
  const { musiques, ajouter } = useMusiques();
  const [images, setImages] = useState<Record<string, string>>({});
  const [galerie, setGalerie] = useState<string>();
  if (!aventure || !partie) return null;
  const enCours = sceneEnCours(partie);
  const choix = partie.musiques ?? {};
  const associer = (ids: string[], t: TypeMusique, m: string) => maj((_, p) => ({ ...p, musiques: { ...p.musiques, ...Object.fromEntries(ids.map((id) => [id, { ...p.musiques?.[id], [t]: m || undefined }])) } }));
  const dePack = (id: string) => (id === 'intro' ? aventure.chapitres[0]?.illustration : aventure.scenes.find((s) => s.id === id)?.illustration);

  const liste = (id: string, t: TypeMusique) => {
    const m = musiques.find((x) => x.id === choix[id]?.[t]);
    return (
      <div className="etape-son">
        <BoutonEcoute m={m} />
        <select className={`champ ${m ? '' : 'aucune'}`} value={m?.id ?? ''} aria-label={`${t === 'ambiance' ? 'Musique d’ambiance' : 'Musique de combat'} : ${nomEtape(aventure, id)}`} onChange={(e) => associer([id], t, e.target.value)}>
          <option value="">Aucune</option>
          {musiques.filter((x) => x.type === t).map((x) => <option key={x.id} value={x.id}>{x.titre}</option>)}
        </select>
      </div>
    );
  };
  const etape = (id: string) => {
    const combat = !!aventure.scenes.find((s) => s.id === id)?.creatures.length;
    return (
      <div key={id} className={`etape-rang ${enCours === id ? 'en-cours' : ''}`}>
        <ImageEtape packId={aventure.id} chemin={images[id] ?? dePack(id)} nom={nomEtape(aventure, id)} changee={!!images[id]} ouvrir={() => setGalerie(id)} />
        <span className="etape-nom"><strong>{nomEtape(aventure, id)}</strong>{enCours === id && <span className="petit">En cours</span>}</span>
        {liste(id, 'ambiance')}
        {combat || choix[id]?.combat ? liste(id, 'combat') : <span className="petit doux etape-sans">Pas de combat</span>}
      </div>
    );
  };
  const usages = (m: Musique) => ['intro', ...aventure.scenes.map((s) => s.id)].filter((id) => choix[id]?.ambiance === m.id || choix[id]?.combat === m.id).map((id) => nomEtape(aventure, id));
  const groupe = (nom: string, ids: string[]) => {
    const vides = ids.filter((id) => !musiques.some((m) => m.id === choix[id]?.ambiance));
    return (
      <div className="etape-groupe">
        <h2 className="t">{nom}</h2>
        {ids.length > 1 && vides.length > 1 && musiques.length > 0 && (
          <select className="champ" value="" aria-label={`Musique d’ambiance des étapes sans musique : ${nom}`} onChange={(e) => associer(vides, 'ambiance', e.target.value)}>
            <option value="">Remplir les {vides.length} étapes sans musique…</option>
            {musiques.filter((x) => x.type === 'ambiance').map((x) => <option key={x.id} value={x.id}>{x.titre}</option>)}
          </select>
        )}
      </div>
    );
  };

  return (
    <>
      <main className="principal ambiances">
        <h1 className="t">Musiques et illustrations</h1>
        <section className="etapes-tableau">
          <div className="etape-rang entete-liste"><span className="lab">Image</span><span className="lab">Étape</span><span className="lab">Musique d’ambiance</span><span className="lab">Musique de combat</span></div>
          {aventure.chapitres.map((ch, i) => (
            <div key={ch.id}>
              {i === 0 && aventure.introduction.length > 0 && etape('intro')}
              {blocsDuChapitre(aventure, ch.id).map((b) => (
                <div key={b.scenes[0].id}>{groupe(b.nom ?? ch.titre, b.scenes.map((s) => s.id))}{b.scenes.map((s) => etape(s.id))}</div>
              ))}
            </div>
          ))}
        </section>
      </main>
      <aside className="cote biblio">
        <h2 className="t">Mes morceaux</h2>
        {TYPES.map(([t, l]) => {
          const l2 = musiques.filter((m) => m.type === t);
          return (
            <section key={t} className="carte">
              <div className="ligne"><h3 className="t" style={{ flex: 1 }}>{l}</h3>
                <label className="btn petit contour-or">Ajouter
                  <input type="file" accept="audio/*" multiple hidden onChange={(e) => { if (e.target.files) void ajouter(e.target.files, t); e.target.value = ''; }} />
                </label>
              </div>
              {l2.map((m) => <Morceau key={m.id} m={m} usages={usages(m)} />)}
              {!l2.length && <span className="doux petit">Aucun morceau. Ajoute un fichier MP3 ou OGG de ton ordinateur.</span>}
            </section>
          );
        })}
      </aside>
      {galerie && <Galerie aventure={aventure} nom={nomEtape(aventure, galerie)} dePack={dePack(galerie)} actuelle={images[galerie] ?? dePack(galerie)} fermer={() => setGalerie(undefined)}
        choisir={(c) => setImages(({ [galerie]: _, ...r }) => (c === dePack(galerie) ? r : { ...r, [galerie]: c }))} />}
    </>
  );
}
