// Musiques et images : ce que chaque étape montre et fait entendre, et la bibliothèque des morceaux du MJ.
import { useEffect, useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { lancer, useMusiques, useLecteur } from '../../../etat/musiques';
import { useImage } from '../../../etat/images';
import { audio } from '../../../services/audio';
import { sceneEnCours } from '../../../services/partie';
import { blocsDuChapitre, nomEtape } from '../../../services/etapes';
import { DOSSIER_PERSO, DOSSIER_PORTRAITS, NOMS_TYPES, choisir, estListe, etapesAvec, illustrationPack, musiqueEtape } from '../../../services/ambiances';
import { Fenetre } from '../../../composants/Fenetre';
import type { Aventure } from '../../../modele/pack';
import type { Musique, TypeMusique } from '../../../modele/partie';

const TYPES: [TypeMusique, string, string][] = [
  ['aventure', 'Aventure', 'La musique principale.'],
  ['inquietante', 'Inquiétante', 'Pour les donjons.'],
  ['combat', 'Combat', 'Pour tous les combats.'],
  ['specifique', 'Spécifique', 'Propre à un lieu. Se répète seule.'],
];

const Icone = ({ joue }: { joue: boolean }) => <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d={joue ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2.5 1l8 5-8 5z'} /></svg>;

const ONGLETS = [['etapes', 'Étapes'], ['musiques', 'Musiques']] as const;

function BoutonEcoute({ m }: { m?: Musique }) {
  const lecteur = useLecteur();
  const joue = !!m && lecteur.id === m.id && lecteur.enLecture;
  return (
    <button className={`ecoute ${joue ? 'joue' : ''}`} disabled={!m} aria-label={!m ? 'Aucun morceau choisi' : joue ? `Pause : ${m.titre}` : `Écouter : ${m.titre}`}
      onClick={() => { if (joue) void audio.pause(); else if (m) void audio.jouer(m); }}>
      <Icone joue={joue} />
    </button>
  );
}

/** Écoute la musique par défaut d'une étape : sa liste, ou son morceau spécifique. */
function EcouteChoix({ choix, nom, vide }: { choix: string; nom: string; vide: boolean }) {
  const lecteur = useLecteur();
  const joue = lecteur.enLecture && (estListe(choix) ? lecteur.type === choix : lecteur.id === choix);
  return (
    <button className={`ecoute ${joue ? 'joue' : ''}`} disabled={vide} aria-label={vide ? `Aucun morceau : ${nom}` : `${joue ? 'Pause' : 'Écouter'} : ${nom}`}
      onClick={() => { if (joue) void audio.pause(); else lancer(choix); }}><Icone joue={joue} /></button>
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

const duree = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
/** Nom du fichier et durée. */
const details = (m: Musique) => [m.nomFichier, m.duree && duree(m.duree)].filter(Boolean).join(' · ');

/** Rien ne change avant « Enregistrer », qui referme le formulaire. */
function FormulaireMorceau({ m, fermer }: { m: Musique; fermer: () => void }) {
  const modifier = useMusiques((s) => s.modifier);
  const [titre, setTitre] = useState(m.titre);
  const [type, setType] = useState(m.type);
  const [description, setDescription] = useState(m.description ?? '');
  return (
    <form className="morceau-detail" aria-label={`Modifier : ${m.titre}`} onKeyDown={(e) => { if (e.key === 'Escape') fermer(); }}
      onSubmit={(e) => { e.preventDefault(); if (!titre.trim()) return; fermer(); void modifier({ ...m, titre: titre.trim(), type, description: description.trim() || undefined }); }}>
      <label><span className="lab">Nom</span><input className="champ" autoFocus value={titre} onChange={(e) => setTitre(e.target.value)} /></label>
      <label><span className="lab">Type</span>
        <select className="champ" value={type} onChange={(e) => setType(e.target.value as TypeMusique)}>{TYPES.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select></label>
      <label className="large"><span className="lab">Description</span><input className="champ" value={description} placeholder="Ambiance, moment où la jouer…" onChange={(e) => setDescription(e.target.value)} /></label>
      <div className="ligne large">
        <span className="espace" />
        <button type="button" className="btn petit" onClick={fermer}>Annuler</button>
        <button type="submit" className="btn petit or" disabled={!titre.trim()}>Enregistrer</button>
      </div>
    </form>
  );
}

const nombreEtapes = (n: number) => `${n} étape${n > 1 ? 's' : ''}`;

function Morceau({ m, usages, coche, cocher, retirer }: { m: Musique; usages: string[]; coche: boolean; cocher: () => void; retirer: () => void }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <div className="morceau">
      <div className="morceau-tete">
        <input type="checkbox" checked={coche} onChange={cocher} aria-label={`Sélectionner : ${m.titre}`} title="Sélectionner" />
        <BoutonEcoute m={m} />
        <span className="morceau-titre">{m.titre}</span>
        {m.type === 'specifique' && <span className="petit doux" title={usages.join('\n')}>{usages.length ? nombreEtapes(usages.length) : 'Non utilisé'}</span>}
        <button className="morceau-crayon" aria-expanded={ouvert} aria-label={`Modifier : ${m.titre}`} title="Modifier" onClick={() => setOuvert(!ouvert)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /></svg></button>
        <button className="morceau-crayon retirer" aria-label={`Supprimer : ${m.titre}`} title="Supprimer" onClick={retirer}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg></button>
      </div>
      <div className="morceau-infos">
        <span className="petit doux">{details(m)}</span>
        {m.description && <span className="petit">{m.description}</span>}
      </div>
      {ouvert && <FormulaireMorceau m={m} fermer={() => setOuvert(false)} />}
    </div>
  );
}

/** Ce qui sort des haut-parleurs, quel que soit l'écran d'où la musique a été lancée. */
function EnLecture() {
  const lecteur = useLecteur();
  const m = useMusiques((s) => s.musiques.find((x) => x.id === lecteur.id));
  return (
    <section className="carte en-lecture" aria-label="Lecture en cours">
      <BoutonEcoute m={m} />
      <div>
        <span className="lab">{m && !lecteur.enLecture ? 'En pause' : 'En cours de lecture'}</span>
        {m ? <><strong>{m.titre}</strong><span className="petit doux">{details(m)}</span></> : <span className="petit doux">Aucune musique</span>}
      </div>
    </section>
  );
}

export function EcranMusique() {
  const { aventure, aventures, partie, ambiances: choix, changerAmbiances } = useMagasin();
  const { musiques, ajouter, deplacer, supprimer } = useMusiques();
  const [galerie, setGalerie] = useState<string>();
  const [onglet, setOnglet] = useState<'etapes' | 'musiques'>('etapes');
  const [coches, setCoches] = useState<string[]>([]);
  const [retrait, setRetrait] = useState<Musique[]>([]);
  // Le pack tel quel, pour retrouver les images d'origine ; `aventure` porte celles choisies.
  const pack = aventures.find((a) => a.id === aventure?.id);
  if (!aventure || !partie || !pack) return null;
  const enCours = sceneEnCours(partie);
  const associer = (ids: string[], m: string) => changerAmbiances((a) => choisir(a, ids, 'ambiance', m));
  const specifiques = musiques.filter((m) => m.type === 'specifique');

  const musique = (id: string) => {
    const v = musiqueEtape(choix, id, musiques);
    return (
      <div className="etape-son">
        <EcouteChoix choix={v} nom={estListe(v) ? NOMS_TYPES[v] : musiques.find((m) => m.id === v)?.titre ?? ''} vide={estListe(v) && !musiques.some((m) => m.type === v)} />
        <select className="champ" value={v} aria-label={`Musique par défaut : ${nomEtape(aventure, id)}`} onChange={(e) => associer([id], e.target.value)}>
          <option value="aventure">Aventure</option>
          <option value="inquietante">Inquiétante</option>
          {specifiques.length > 0 && <optgroup label="Spécifique">{specifiques.map((x) => <option key={x.id} value={x.id}>{x.titre}</option>)}</optgroup>}
        </select>
      </div>
    );
  };
  const etape = (id: string) => {
    return (
      <div key={id} className={`etape-rang ${enCours === id ? 'en-cours' : ''}`}>
        <ImageEtape packId={aventure.id} chemin={illustrationPack(aventure, id)} nom={nomEtape(aventure, id)} changee={illustrationPack(aventure, id) !== illustrationPack(pack, id)} ouvrir={() => setGalerie(id)} />
        <span className="etape-nom"><strong>{nomEtape(aventure, id)}</strong>{enCours === id && <span className="petit">En cours</span>}</span>
        {musique(id)}
      </div>
    );
  };
  const usages = (m: Musique) => m.type !== 'specifique' ? [] : etapesAvec(aventure, choix, m.id).map((id) => nomEtape(aventure, id));
  const groupe = (nom: string, ids: string[]) => {
    const libres = ids.filter((id) => estListe(musiqueEtape(choix, id, musiques)));
    return (
      <div className="etape-groupe">
        <h2 className="t">{nom}</h2>
        {libres.length > 1 && (
          <select className="champ" value="" aria-label={`Musique des étapes sans morceau spécifique : ${nom}`} onChange={(e) => associer(libres, e.target.value)}>
            <option value="">Étapes hors spécifique ({libres.length})…</option>
            <option value="aventure">Aventure</option>
            <option value="inquietante">Inquiétante</option>
          </select>
        )}
      </div>
    );
  };

  const etapesTouchees = retrait.reduce((n, m) => n + usages(m).length, 0);
  const carteType = (t: TypeMusique) => {
    const [, nom, role] = TYPES.find(([x]) => x === t)!;
    const liste = musiques.filter((m) => m.type === t);
    const ids = liste.map((m) => m.id);
    const tous = ids.every((id) => coches.includes(id));
    return (
      <section className="carte" aria-label={`Musiques : ${nom}`}>
        <div className="ligne morceaux-tete">
          {liste.length > 0 && <input type="checkbox" aria-label={`Tout sélectionner : ${nom}`} title={tous ? 'Tout désélectionner' : 'Tout sélectionner'} checked={tous}
            ref={(el) => { if (el) el.indeterminate = !tous && ids.some((id) => coches.includes(id)); }}
            onChange={() => setCoches((l) => [...l.filter((x) => !ids.includes(x)), ...(tous ? [] : ids)])} />}
          <h2 className="t">{nom}</h2><span className="doux petit" style={{ flex: 1 }}>{role}</span>
          <label className="btn petit contour-or">Ajouter
            <input type="file" accept="audio/*" multiple hidden onChange={(e) => { if (e.target.files) void ajouter(e.target.files, t); e.target.value = ''; }} />
          </label>
        </div>
        {liste.map((m) => <Morceau key={m.id} m={m} usages={usages(m)} coche={coches.includes(m.id)} retirer={() => setRetrait([m])}
          cocher={() => setCoches((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : [...l, m.id]))} />)}
        {!liste.length && <span className="doux petit">Aucun morceau pour l’instant (fichier MP3 ou OGG).</span>}
      </section>
    );
  };

  return (
    <>
      <main className="principal ambiances">
        <div className="ambiances-tete">
          <div>
            <h1 className="t">Musiques et illustrations</h1>
            <div className="onglets" role="tablist">
              {ONGLETS.map(([id, l]) => <button key={id} role="tab" className="puce" aria-selected={onglet === id} aria-pressed={onglet === id} onClick={() => { setOnglet(id); setCoches([]); }}>{l}</button>)}
            </div>
          </div>
          <EnLecture />
        </div>
        {onglet === 'musiques' && coches.length > 0 ? (
          <div className="selection" role="group" aria-label="Titres sélectionnés">
            <strong className="petit" style={{ flex: 1 }}>{coches.length} titre{coches.length > 1 ? 's' : ''} sélectionné{coches.length > 1 ? 's' : ''}</strong>
            <button className="btn petit" onClick={() => setCoches([])}>Tout désélectionner</button>
            <select className="champ" value="" aria-label="Changer le type des titres sélectionnés" onChange={(e) => { void deplacer(coches, e.target.value as TypeMusique); setCoches([]); }}>
              <option value="" disabled>Changer le type…</option>
              {TYPES.map(([t, l]) => <option key={t} value={t}>{l}</option>)}
            </select>
            <button className="btn petit danger" onClick={() => setRetrait(musiques.filter((m) => coches.includes(m.id)))}>Supprimer</button>
          </div>
        ) : <span className="petit doux">{onglet === 'etapes' ? 'Tes choix valent pour toutes tes parties de cette aventure.' : 'Aventure, Inquiétante et Combat enchaînent leurs morceaux dans l’ordre affiché, puis recommencent. Un morceau spécifique se répète.'}</span>}
        {onglet === 'etapes' ? (
          <section className="etapes-tableau">
            <div className="etape-rang entete-liste"><span className="lab">Image</span><span className="lab">Étape</span><span className="lab">Musique par défaut</span></div>
            {aventure.chapitres.map((ch, i) => (
              <div key={ch.id}>
                {i === 0 && aventure.introduction.length > 0 && etape('intro')}
                {blocsDuChapitre(aventure, ch.id).map((b) => (
                  <div key={b.scenes[0].id}>{groupe(b.nom ?? ch.titre, b.scenes.map((s) => s.id))}{b.scenes.map((s) => etape(s.id))}</div>
                ))}
              </div>
            ))}
          </section>
        ) : (
          <div className="biblio">
            <div>{carteType('aventure')}{carteType('inquietante')}</div>
            <div>{carteType('combat')}{carteType('specifique')}</div>
          </div>
        )}
      </main>
      {retrait.length > 0 && (
        <Fenetre titre={retrait.length > 1 ? `Supprimer ces ${retrait.length} morceaux ?` : 'Supprimer ce morceau ?'} action="Supprimer" danger fermer={() => setRetrait([])} valider={() => {
          const ids = retrait.map((m) => m.id);
          setRetrait([]); setCoches((l) => l.filter((x) => !ids.includes(x)));
          void supprimer(ids);
        }}>
          <ul className="retrait-liste">{retrait.map((m) => <li key={m.id}>{m.titre}</li>)}</ul>
          <p>Suppression dans l’application seulement : {retrait.length > 1 ? 'les fichiers de ton ordinateur ne sont pas touchés' : 'le fichier de ton ordinateur n’est pas touché'}.{etapesTouchees > 0 && ` ${nombreEtapes(etapesTouchees)} passer${etapesTouchees > 1 ? 'ont' : 'a'} à la musique d’aventure.`}</p>
        </Fenetre>
      )}
      {galerie && <Galerie pack={pack} etape={galerie} fermer={() => setGalerie(undefined)} />}
    </>
  );
}
