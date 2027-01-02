// Bestiaire : profils des créatures de l'aventure, et combien le groupe en a tué.
import { Fragment, useState, type ReactNode } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import type { Monstre } from '../../../modele/pack';
import { chasseDe, creaturesDuCombat, libelle, type Chasse } from '../../../services/combat';
import { sceneEnCours } from '../../../services/partie';
import { etapeDe } from '../../../services/etapes';
import { SECTIONS_MONSTRE, cacheesDe, capacitesMonstre, cleMonstre, garderCachees, garderPlaces, identiteMonstre, placesDe, placesMonstreDuPack, textesMonstre, type SectionMonstre } from '../../../services/fiche';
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

/** Tout ce qui se cherche d'un coup d'œil, sur toute la largeur, comme chez les PNJ. */
function Tableau({ m }: { m: Monstre }) {
  const { type, taille, alignement, passive } = identiteMonstre(m);
  const cases = enCases(m.vitesse);
  return (
    <section className="pnj-chiffree" aria-label="Identité et caractéristiques">
      <dl className="pnj-identite bete-identite">
        <div><dt>Type</dt><dd>{type}</dd></div>
        {taille && <div><dt>Taille</dt><dd>{taille}</dd></div>}
        {alignement && <div><dt>Alignement</dt><dd>{alignement}</dd></div>}
        <div><dt>Vitesse</dt><dd>{m.vitesse}{cases && <small> · {cases}</small>}</dd></div>
        <div><dt>Danger</dt><dd>{m.fp}<small> · {m.px} PX</small></dd></div>
      </dl>
      <dl className="pnj-chiffres bete-chiffres">
        <div className="fort"><dt>CA</dt><dd>{m.ca}</dd>{m.caNote && <dd className="pnj-armure">{m.caNote}</dd>}</div>
        <div className="fort"><dt>PV</dt><dd>{m.pv}</dd>{m.pvDes && <dd className="pnj-armure">{m.pvDes}</dd>}</div>
        {CARAC.map((c, i) => <div key={c}><dt>{c}</dt><dd>{m.carac[i]} <small>{signe(mod(m.carac[i]))}</small></dd></div>)}
        {passive && <div><dt>Perception passive</dt><dd>{passive}</dd></div>}
      </dl>
    </section>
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
  const capacites = capacitesMonstre(m);
  const original = textesMonstre(m);
  const places = placesDe(textes[cleMonstre(m.id, 'sections')], placesMonstreDuPack(m));
  const cachees = cacheesDe(textes[cleMonstre(m.id, 'cachees')], m.cachees);
  /** Section que le MJ peut réécrire. */
  const texte = (quoi: keyof typeof original, titre: ReactNode, bouton: string) => (
    <TexteModifiable original={original[quoi]} modifie={textes[cleMonstre(m.id, quoi)]} enregistrer={(t) => ecrireTexte(cleMonstre(m.id, quoi), t)} titre={titre} bouton={bouton} vide="" />
  );
  const sections: Record<SectionMonstre, ReactNode> = {
    tour: <section className="carte"><h2 className="t">À son tour</h2><Tour m={m} /></section>,
    jouer: <section className="carte pnj-jouer">{texte('jouer', <h2 className="t">Comment le jouer</h2>, 'Modifier « Comment le jouer »')}</section>,
    chasse: chasse.length > 0 && <TableauDeChasse chasse={chasse} ouvrir={ouvrir} />,
    carac: (capacites.length > 0 || (!m.competences && m.details)) && (
      <section className="carte">
        <h2 className="t">{SECTIONS_MONSTRE.carac}</h2>
        {capacites.length > 0
          ? <dl className="fiche-competences">{capacites.map((c) => <div key={c.nom}><dt>{c.nom}</dt><dd>{c.valeur}</dd></div>)}</dl>
          : <span className="doux">{m.details}</span>}
      </section>
    ),
    // De la lecture : repliée à l'ouverture, un clic sur le titre la déplie.
    savoir: <details className="carte fiche-plus"><summary className="t">En savoir plus</summary>{texte('savoir', null, 'Modifier « En savoir plus »')}</details>,
  };
  const visibles = (Object.keys(sections) as SectionMonstre[]).filter((s) => sections[s]);
  return (
    <main className="principal bete-fiche">
      <header className="bete-tete">
        {url && <div className="bete-image"><img src={url} alt={`Illustration : ${m.nom}`} /></div>}
        <div className="bete-presentation">
          <h1 className="t">{m.nom}</h1>
          {!cachees.includes('description') && <section className="carte pnj-description">{texte('description', <h2 className="t">Description</h2>, 'Modifier la description')}</section>}
        </div>
      </header>
      <Tableau m={m} />
      {!deplace && <div className="ligne"><span className="espace" /><button className="btn petit" onClick={() => setDeplace(true)}>Déplacer les sections</button></div>}
      {deplace ? <DeplacerSections titres={SECTIONS_MONSTRE} fiche={`« ${m.nom} »`} duPack={placesMonstreDuPack(m)} depart={places} cacheesAuDepart={cachees} visibles={visibles} annuler={() => setDeplace(false)}
        enregistrer={(p, l) => { ecrireTexte(cleMonstre(m.id, 'sections'), garderPlaces(p, placesMonstreDuPack(m))); ecrireTexte(cleMonstre(m.id, 'cachees'), garderCachees(l, m.cachees)); setDeplace(false); }} />
      : <div className="bete-corps">
        {places.map((c) => c.filter((s) => visibles.includes(s) && !cachees.includes(s))).map((c, n) => c.length > 0 && <div key={n} className="pnj-colonne">{c.map((s) => <Fragment key={s}>{sections[s]}</Fragment>)}</div>)}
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
  const combat = partie.combat && !partie.combat.termine ? partie.combat : undefined;
  const presentes = creaturesDuCombat(aventure, combat);
  const auCombat = (b: { m: Monstre }) => presentes.includes(b.m.id);
  const joue = combat?.combattants[combat.actif];
  const groupes = [
    { titre: 'Dans ce combat', liste: betes.filter(auCombat) },
    { titre: 'Dans cette étape', liste: betes.filter((b) => ici(b) && !auCombat(b)) },
    { titre: betes.some((b) => ici(b) || auCombat(b)) ? 'Les autres' : 'Toutes les créatures', liste: betes.filter((b) => !ici(b) && !auCombat(b)) },
  ];
  return (
    <>
      <nav className="pnj-liste" aria-label="Liste des créatures">
        {combat && (
          <div className="bete-combat">
            <span className="petit"><strong>{combat.preparation ? 'Combat en préparation' : `Combat en cours · round ${combat.round}`}</strong>{!combat.preparation && joue && <span className="doux">Au tour de {libelle(joue)}</span>}</span>
            <button type="button" className="btn or" onClick={() => aller('combat')}>Revenir au combat</button>
          </div>
        )}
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
