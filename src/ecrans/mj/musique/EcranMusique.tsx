// Musiques et images : ce que chaque étape montre et fait entendre, et la bibliothèque des morceaux du MJ.
import { useEffect, useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { useMusiques, useLecteur } from '../../../etat/musiques';
import { useImage } from '../../../etat/images';
import { audio } from '../../../services/audio';
import { sceneEnCours } from '../../../services/partie';
import { blocsDuChapitre, nomEtape } from '../../../services/etapes';
import { DOSSIER_PERSO, DOSSIER_PORTRAITS, choisir, etapesAvec, illustrationPack } from '../../../services/ambiances';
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
    <button className="etape-image" onClick={ouvrir} aria-label={`Changer l’illustration : ${nom}`} title={changee ? 'Image choisie par toi. Cliquer pour la changer' : 'Changer l’illustration'}>
      {url ? <img src={url} alt="" /> : <span className="petit doux">Choisir</span>}
      {changee && <span className="etape-changee" />}
    </button>
  );
}

function ChoixImage({ packId, choisie, chemin, nom, badge, choisir }: { packId: string; choisie: boolean; chemin: string; nom: string; badge?: string; choisir: () => void }) {
  const url = useImage(packId, chemin);
  return (
    <button type="button" className="galerie-image" aria-pressed={choisie} aria-label={nom} onClick={choisir}>
      {url && <img src={url} alt="" />}{badge && <span className="badge">{badge}</span>}
    </button>
  );
}

/** Galerie : images du MJ, puis illustrations de l'aventure (jamais les cartes réservées au MJ ni les créatures). */
function Galerie({ pack, etape, fermer }: { pack: Aventure; etape: string; fermer: () => void }) {
  const { images, ambiances, changerAmbiances, ajouterImage, supprimerImage, erreur, effacerErreur } = useMagasin();
  // Le message général est derrière la fenêtre : on le montre aussi ici, et il part avec elle.
  useEffect(() => effacerErreur, [effacerErreur]);
  const dePack = illustrationPack(pack, etape);
  const choisie = ambiances[etape]?.illustration;
  const [sel, setSel] = useState(choisie && images.includes(choisie) ? choisie : dePack);
  const [retrait, setRetrait] = useState(false);
  const miennes = images.filter((x) => x.startsWith(DOSSIER_PERSO) && !x.startsWith(DOSSIER_PORTRAITS));
  const duPack = [...new Set(['intro', ...pack.scenes.map((s) => s.id)].map((id) => illustrationPack(pack, id)))].filter((x): x is string => !!x && images.includes(x));
  const ajouter = async (fichiers: File[]) => { effacerErreur(); for (const f of fichiers) { const c = await ajouterImage(f); if (c) setSel(c); } };
  const usages = sel ? etapesAvec(pack, ambiances, sel) : [];
  const retirer = () => { setRetrait(false); if (sel) void supprimerImage(sel); setSel(dePack); };
  return (
    <>
      <Fenetre titre="Choisir l’illustration" action={sel ? 'Utiliser cette image' : 'Laisser sans image'} fermer={fermer}
        valider={() => { changerAmbiances((a) => choisir(a, [etape], 'illustration', sel === dePack ? undefined : sel)); fermer(); }}>
        <p className="doux">{nomEtape(pack, etape)}</p>
        <div className="ligne">
          <strong className="petit" style={{ flex: 1 }}>Mes images</strong>
          {sel && miennes.includes(sel) && <button type="button" className="btn petit danger" onClick={() => (usages.length ? setRetrait(true) : retirer())}>Supprimer l’image choisie</button>}
          <button type="button" className="btn petit contour-or" onClick={(e) => (e.currentTarget.nextElementSibling as HTMLInputElement).click()}>Ajouter une image</button>
          <input type="file" accept="image/*" multiple hidden onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; void ajouter(f); }} />
        </div>
        {erreur && <p className="petit alerte" role="alert">{erreur}</p>}
        <div className="galerie-defile">
          {miennes.length > 0
            ? <div className="galerie">{miennes.map((c, i) => <ChoixImage key={c} packId={pack.id} chemin={c} nom={`Mon image ${i + 1}`} choisie={sel === c} choisir={() => setSel(c)} />)}</div>
            : <p className="petit doux">Aucune image ajoutée. Une image de ton ordinateur (JPG, PNG, WebP) reste disponible hors ligne.</p>}
          <strong className="petit">Images de l’aventure</strong>
          <div className="galerie">{duPack.map((c, i) => <ChoixImage key={c} packId={pack.id} chemin={c} nom={`Image de l’aventure ${i + 1}`} badge={c === dePack ? 'Image d’origine' : undefined} choisie={sel === c} choisir={() => setSel(c)} />)}</div>
          {!dePack && sel && <button type="button" className="btn petit" onClick={() => setSel(undefined)}>Laisser cette étape sans image</button>}
        </div>
      </Fenetre>
      {retrait && <Fenetre titre="Supprimer cette image ?" action="Supprimer" danger fermer={() => setRetrait(false)} valider={retirer}>
        <p>Elle est utilisée par : {usages.map((id) => nomEtape(pack, id)).join(', ')}. L’image d’origine y reviendra.</p></Fenetre>}
    </>
  );
}

/** Champ enregistré en le quittant : la liste, triée par titre, ne bouge pas pendant la frappe. */
function Saisie({ libelle, valeur, vide, enregistrer }: { libelle: string; valeur: string; vide?: string; enregistrer: (v: string) => void }) {
  return (
    <label><span className="lab">{libelle}</span>
      <input className="champ" defaultValue={valeur} placeholder={vide} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        onBlur={(e) => { if (e.target.value !== valeur) enregistrer(e.target.value); }} />
    </label>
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
          <Saisie libelle="Titre" valeur={m.titre} enregistrer={(v) => { if (v.trim()) void modifier({ ...m, titre: v.trim() }); }} />
          <Saisie libelle="Auteur et licence" valeur={m.credit} vide="À citer si la licence le demande" enregistrer={(v) => void modifier({ ...m, credit: v })} />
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

/** Le nom du fichier tel que le MJ l'a ajouté. Une sauvegarde restaurée ne le garde pas : le titre le remplace. */
const nomFichier = (m: Musique) => (m.fichier instanceof File && m.fichier.name) || m.titre;

/** Ce qui sort des haut-parleurs, quel que soit l'écran d'où la musique a été lancée. */
function EnLecture() {
  const lecteur = useLecteur();
  const m = useMusiques((s) => s.musiques.find((x) => x.id === lecteur.id));
  return (
    <section className="carte en-lecture" aria-label="Lecture en cours">
      <BoutonEcoute m={m} />
      <div>
        <span className="lab">{m && !lecteur.enLecture ? 'En pause' : 'En cours de lecture'}</span>
        {m ? <strong>{nomFichier(m)}</strong> : <span className="petit doux">Aucune musique</span>}
      </div>
    </section>
  );
}

export function EcranMusique() {
  const { aventure, aventures, partie, ambiances: choix, changerAmbiances } = useMagasin();
  const { musiques, ajouter } = useMusiques();
  const [galerie, setGalerie] = useState<string>();
  // Le pack tel quel, pour retrouver les images d'origine ; `aventure` porte celles choisies.
  const pack = aventures.find((a) => a.id === aventure?.id);
  if (!aventure || !partie || !pack) return null;
  const enCours = sceneEnCours(partie);
  const associer = (ids: string[], t: TypeMusique, m: string) => changerAmbiances((a) => choisir(a, ids, t, m));

  const liste = (id: string, t: TypeMusique) => {
    const m = musiques.find((x) => x.id === choix[id]?.[t]);
    return (
      <div className="etape-son">
        <BoutonEcoute m={m} />
        <select className={`champ ${m ? '' : 'aucune'}`} value={m?.id ?? ''} aria-label={`${t === 'ambiance' ? 'Musique d’ambiance' : 'Musique de combat'} : ${nomEtape(aventure, id)}`} onChange={(e) => associer([id], t, e.target.value)}>
          <option value="">Aucune</option>
          {musiques.filter((x) => x.type === t || x.id === m?.id).map((x) => <option key={x.id} value={x.id}>{x.titre}</option>)}
        </select>
      </div>
    );
  };
  const etape = (id: string) => {
    const combat = !!aventure.scenes.find((s) => s.id === id)?.creatures.length;
    return (
      <div key={id} className={`etape-rang ${enCours === id ? 'en-cours' : ''}`}>
        <ImageEtape packId={aventure.id} chemin={illustrationPack(aventure, id)} nom={nomEtape(aventure, id)} changee={illustrationPack(aventure, id) !== illustrationPack(pack, id)} ouvrir={() => setGalerie(id)} />
        <span className="etape-nom"><strong>{nomEtape(aventure, id)}</strong>{enCours === id && <span className="petit">En cours</span>}</span>
        {liste(id, 'ambiance')}
        {combat || choix[id]?.combat ? liste(id, 'combat') : <span className="petit doux etape-sans">Pas de combat</span>}
      </div>
    );
  };
  const usages = (m: Musique) => etapesAvec(aventure, choix, m.id).map((id) => nomEtape(aventure, id));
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
        <div>
          <h1 className="t">Musiques et illustrations</h1>
          <span className="petit doux">Tes choix valent pour toutes tes parties de cette aventure.</span>
        </div>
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
        <EnLecture />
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
      {galerie && <Galerie pack={pack} etape={galerie} fermer={() => setGalerie(undefined)} />}
    </>
  );
}
