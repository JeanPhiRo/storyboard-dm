// Bestiaire : profils des créatures de l'aventure, et combien le groupe en a tué.
import { useState, type ReactNode } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { Cachable } from '../../../composants/Cachable';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import type { Monstre } from '../../../modele/pack';
import { chasseDe, type Chasse } from '../../../services/combat';
import { sceneEnCours } from '../../../services/partie';
import { etapeDe } from '../../../services/etapes';
import { CACHEES_MONSTRE, PLACES_MONSTRE, SECTIONS_MONSTRE, basculerCachee, cacheesDe, cleMonstre, garderPlaces, placesDe, textesMonstre, type SectionMonstre } from '../../../services/fiche';
import { DeplacerSections } from '../pnj/DeplacerSections';

export const CARAC = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
export const mod = (v: number) => Math.floor((v - 10) / 2);
export const signe = (m: number) => (m >= 0 ? `+${m}` : `−${-m}`);

/** « 9 m » → « 6 cases » (cases de 1,50 m) ; rien si la vitesse est plus complexe. */
function enCases(vitesse: string): string {
  const m = /^(\d+(?:,\d+)?) m$/.exec(vitesse.trim());
  return m ? `${Math.floor(parseFloat(m[1].replace(',', '.')) / 1.5)} cases` : '';
}

/** Ce que la créature fait à son tour : attaques, puis traits. */
function Tour({ m }: { m: Monstre }) {
  return (
    <>
      {m.actions.map((a) => (
        <div key={a.nom} className={`fiche-rang ${a.attaque ? 'attaque' : ''}`}>
          <span className="fiche-nom">{a.nom}</span>
          {a.attaque ? (
            <>
              <span><span className="n fiche-toucher">{a.attaque.toucher}</span> <span className="petit doux">toucher</span></span>
              <span><strong className="fiche-degats">{a.attaque.degats}</strong> <span className="petit doux">{a.attaque.detail}</span></span>
              <span className="petit"><span className="doux">{a.attaque.genre}</span><br />{a.attaque.portee}</span>
            </>
          ) : <span className="petit">{a.texte}</span>}
        </div>
      ))}
      {m.traits.map((t) => (
        <div key={t.nom} className="fiche-rang">
          <span className="fiche-nom">{t.nom}</span>
          <span className="petit">{t.etiquette && <span className="pastille fiche-etiquette">{t.etiquette}</span>}{t.texte}</span>
        </div>
      ))}
    </>
  );
}

function Caracteristiques({ m }: { m: Monstre }) {
  const max = Math.max(...m.carac);
  return (
    <div className="fiche-carac">
      {m.carac.map((v, i) => (
        <div key={CARAC[i]}><div className="lab">{CARAC[i]}</div><div className={`n ${v === max ? 'forte' : ''}`}>{signe(mod(v))}</div><div className="petit doux">{v}</div></div>
      ))}
    </div>
  );
}

export function Portrait({ packId, m }: { packId: string; m: Pick<Monstre, 'illustration' | 'portrait'> }) {
  const url = useImage(packId, m.illustration);
  if (!url) return null;
  // Pack plus ancien sans cadrage de portrait : on montre l'illustration entière, réduite.
  if (!m.portrait) return <div className="fiche-portrait"><img src={url} alt="" style={{ position: 'static', width: '100%', height: '100%', objectFit: 'contain' }} /></div>;
  const { x, y, taille } = m.portrait;
  return (
    <div className="fiche-portrait">
      <img src={url} alt="" style={{ width: `${100 / taille}%`, transform: `translate(${-x * 100}%, ${-y * 100}%)` }} />
    </div>
  );
}

const total = (l: Chasse[]) => ({ tues: l.reduce((n, x) => n + x.tues, 0), prevus: l.reduce((n, x) => n + x.prevus, 0) });
const compte = (n: number) => `${n} tué${n > 1 ? 's' : ''}`;

/** Un point par créature, plein quand elle est morte. */
function Points({ tues, prevus }: { tues: number; prevus: number }) {
  return <span className="chasse-points" aria-hidden="true">{Array.from({ length: prevus }, (_, i) => <i key={i} className={i < tues ? 'mort' : ''} />)}</span>;
}

function TableauDeChasse({ chasse, ouvrir }: { chasse: Chasse[]; ouvrir: (scene: string) => void }) {
  const { tues, prevus } = total(chasse);
  return (
    <section className="carte">
      <div className="chasse-tete"><h2 className="t">Tableau de chasse</h2><span className="doux">{tues > 0 ? <strong className="bete-tues">{compte(tues)}</strong> : compte(0)} sur {prevus}</span></div>
      <div className="chasse-lieux">
        {chasse.map((c) => (
          <button key={c.scene.id} className="chasse-lieu" title={`Ouvrir l’étape${c.note ? ` · ${c.note}` : ''}`} onClick={() => ouvrir(c.scene.id)}>
            <span className="chasse-nom">{c.scene.numero !== undefined && <span className="doux">Zone {c.scene.numero} · </span>}{c.scene.titre}</span>
            {c.perdu ? <span className="petit doux">décompte non gardé</span> : <><Points tues={c.tues} prevus={c.prevus} /><strong className={c.tues ? '' : 'doux'}>{c.tues}/{c.prevus}</strong></>}
          </button>
        ))}
      </div>
    </section>
  );
}

function FicheMonstre({ m, packId, chasse, ouvrir }: { m: Monstre; packId: string; chasse: Chasse[]; ouvrir: (scene: string) => void }) {
  const { textes, ecrireTexte } = useMagasin();
  const [deplace, setDeplace] = useState(false);
  const url = useImage(packId, m.illustration);
  const competences = m.competences ?? [];
  const original = textesMonstre(m);
  const places = placesDe(textes[cleMonstre(m.id, 'sections')], PLACES_MONSTRE);
  const cachees = cacheesDe(textes[cleMonstre(m.id, 'cachees')], CACHEES_MONSTRE);
  const cachable = (s: SectionMonstre | 'description', titre: string, contenu: ReactNode) => contenu && (
    <Cachable key={s} titre={titre} cachee={cachees.includes(s)} basculer={() => ecrireTexte(cleMonstre(m.id, 'cachees'), basculerCachee(cachees, s, CACHEES_MONSTRE))}>{contenu}</Cachable>
  );
  /** Section que le MJ peut réécrire. */
  const texte = (quoi: keyof typeof original, titre: string, bouton: string, classe = '') => (
    <section className={`carte ${classe}`}><TexteModifiable original={original[quoi]} modifie={textes[cleMonstre(m.id, quoi)]} enregistrer={(t) => ecrireTexte(cleMonstre(m.id, quoi), t)}
      titre={<h2 className="t">{titre}</h2>} bouton={bouton} vide="" /></section>
  );
  const sections: Record<SectionMonstre, ReactNode> = {
    tour: <section className="carte"><h2 className="t">À son tour</h2><Tour m={m} /></section>,
    jouer: texte('jouer', SECTIONS_MONSTRE.jouer, 'Modifier « Comment le jouer »', 'pnj-jouer'),
    chasse: chasse.length > 0 && <TableauDeChasse chasse={chasse} ouvrir={ouvrir} />,
    carac: (
      <section className="carte">
        <h2 className="t">Caractéristiques</h2>
        <Caracteristiques m={m} />
        {competences.length > 0
          ? <dl className="fiche-competences">{competences.map((c) => <div key={c.nom}><dt>{c.nom}</dt><dd>{c.valeur}</dd></div>)}</dl>
          : m.details && <span className="doux">{m.details}</span>}
      </section>
    ),
    savoir: texte('savoir', SECTIONS_MONSTRE.savoir, 'Modifier « En savoir plus »'),
  };
  const visibles = (Object.keys(sections) as SectionMonstre[]).filter((s) => sections[s]);
  return (
    <main className="principal bete-fiche">
      <header className="bete-tete">
        {url && <div className="bete-image"><img src={url} alt={`Illustration : ${m.nom}`} /></div>}
        <div className="bete-presentation">
          <div className="ligne"><div><h1 className="t">{m.nom}</h1><div className="doux">{m.type}</div></div><span className="espace" />
            {!deplace && <button className="btn petit" onClick={() => setDeplace(true)}>Déplacer les sections</button>}</div>
          {cachable('description', 'Description', texte('description', 'Description', 'Modifier la description', 'pnj-description'))}
          <dl className="bete-chiffres">
            <div><dt>Armure</dt><dd className="n">{m.ca}</dd><dd className="petit doux">{m.caNote}</dd></div>
            <div><dt>Points de vie</dt><dd className="n">{m.pv}</dd><dd className="petit doux">{m.pvDes}</dd></div>
            <div><dt>Vitesse</dt><dd className="t">{m.vitesse}</dd><dd className="petit doux">{enCases(m.vitesse)}</dd></div>
            <div><dt>Danger</dt><dd className="n">{m.fp}</dd><dd className="petit doux">{m.px} PX</dd></div>
          </dl>
        </div>
      </header>
      {deplace ? <DeplacerSections titres={SECTIONS_MONSTRE} fiche={`« ${m.nom} »`} duPack={PLACES_MONSTRE} depart={places} visibles={visibles} annuler={() => setDeplace(false)}
        enregistrer={(p) => { ecrireTexte(cleMonstre(m.id, 'sections'), garderPlaces(p, PLACES_MONSTRE)); setDeplace(false); }} />
      : <div className="bete-corps">
        {places.map((c, n) => <div key={n} className="pnj-colonne">{c.map((s) => cachable(s, SECTIONS_MONSTRE[s], sections[s]))}</div>)}
      </div>}
    </main>
  );
}

export function EcranBestiaire() {
  const { aventure, partie, maj, monstreSel, aller } = useMagasin();
  if (!aventure || !partie) return null;
  const etape = sceneEnCours(partie) ?? partie.sceneCourante;
  const betes = aventure.monstres.map((m) => ({ m, chasse: chasseDe(aventure, partie, m.id) }))
    .sort((a, b) => a.m.nom.localeCompare(b.m.nom, 'fr', { numeric: true }));
  const ici = (b: { chasse: Chasse[] }) => b.chasse.some((c) => etapeDe(aventure, c.scene.id) === etape);
  const choisie = betes.find((b) => b.m.id === monstreSel) ?? betes.find(ici) ?? betes[0];
  if (!choisie) return <main className="principal"><div className="vide">Aucune créature dans ce pack.</div></main>;
  const groupes = [
    { titre: 'Dans cette étape', liste: betes.filter(ici) },
    { titre: betes.some(ici) ? 'Les autres' : 'Toutes les créatures', liste: betes.filter((b) => !ici(b)) },
  ];
  return (
    <>
      <nav className="pnj-liste" aria-label="Liste des créatures">
        {groupes.map(({ titre, liste }) => liste.length > 0 && (
          <div key={titre} className="pnj-groupe">
            <div className="lab">{titre}</div>
            {liste.map(({ m, chasse }) => {
              const { tues, prevus } = total(chasse);
              return (
                <button key={m.id} className="pnj-rang" aria-current={m.id === choisie.m.id} onClick={() => aller('bestiaire', { monstre: m.id })}>
                  {m.illustration ? <Portrait packId={aventure.id} m={m} /> : <span className="pnj-initiales">{m.nom.slice(0, 2)}</span>}
                  <span className="pnj-rang-texte">
                    <strong>{m.nom}</strong>
                    <span className="petit doux">{tues > 0 ? <span className="bete-tues">{compte(tues)}</span> : compte(0)}{prevus > 0 && ` sur ${prevus}`}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <FicheMonstre key={choisie.m.id} m={choisie.m} packId={aventure.id} chasse={choisie.chasse}
        ouvrir={(scene) => { maj((_, p) => ({ ...p, sceneCourante: scene })); aller('storyboard'); }} />
    </>
  );
}
