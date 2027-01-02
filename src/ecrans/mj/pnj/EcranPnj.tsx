// Fiches PNJ : ce qui se joue d'abord (répliques, jeu, infos à révéler), puis les notes. La liste met en tête ceux de l'étape en cours.
import { useState, type ReactNode } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { NoteLibre } from '../../../composants/NoteLibre';
import { Cachable } from '../../../composants/Cachable';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import type { Aventure, FichePnj, Pnj, Scene, SituationPnj, StatutPnj } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import { PORTRAITS_MAX, basculerPortrait, pnjParChapitre, portraitsVus } from '../../../services/habitants';
import { imagePnj } from '../../../services/diffusion';
import { attribuerQuete, basculerInfoPnj, basculerReplique, choisirSituationPnj, choisirStatutPnj, sceneEnCours } from '../../../services/partie';
import { demasquer } from '../../../services/combat';
import { cleInfos, garderInfos, groupesInfos } from '../../../services/revelations';
import { SECTIONS, basculerCachee, cacheesDe, cleFiche, dialoguesDe, dialoguesDuPack, garderDialogues, garderPlaces, jouerDuPack, placesDe, placesDuPack, suivreDits, type Section } from '../../../services/fiche';
import { ARevelers } from './ARevelers';
import { CadreFaction, ListeFactions, PageFaction } from './Factions';
import { DeplacerSections } from './DeplacerSections';
import { Dialogues } from './Dialogues';
import { SesQuetes } from './SesQuetes';
import { Portrait, mod, signe } from '../bestiaire/EcranBestiaire';

const LIBELLE_PNJ: Partial<Record<StatutPnj, string>> = { rencontre: 'Rencontré', allie: 'Allié', hostile: 'Hostile', inconnu: 'Inconnu' };
const LIBELLE_SITUATION: Record<SituationPnj, string> = { libre: 'Libre', 'avec-le-groupe': 'Avec le groupe', captif: 'Captif', 'en-fuite': 'En fuite', mort: 'Mort' };
export const COULEUR_PNJ: Partial<Record<StatutPnj, string>> = { inconnu: 'var(--encre-douce)', rencontre: 'var(--or)', allie: 'var(--soin)', hostile: 'var(--danger)' };
const RELATIONS = Object.keys(LIBELLE_PNJ) as StatutPnj[];
const CARAC = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];

type Etat = Partie['pnj'][string];
/** Situation à signaler : rien pour un PNJ libre. */
const situationDe = (e?: Etat) => (e?.situation && e.situation !== 'libre' ? e.situation : undefined);
/** « Allié · Captif » */
export function statutEcrit(e?: Etat): string {
  const s = situationDe(e);
  return `${LIBELLE_PNJ[e?.statut ?? 'inconnu']}${s ? ` · ${LIBELLE_SITUATION[s]}` : ''}`;
}
/** Couleur du cadre selon la relation ; un mort passe en noir et blanc. */
export const cadre = (e?: Etat) => `relation-${e?.statut ?? 'inconnu'} ${situationDe(e) === 'mort' ? 'mort' : ''}`;


function initiales(nom: string) { return nom.split(/\s+/).slice(0, 2).map((m) => m[0]).join('').toUpperCase(); }
const lieu = (s: Scene) => (s.numero !== undefined ? `Zone ${s.numero}` : s.titre);

/** Vignette de la liste : le visage du PNJ, sinon celui de sa créature, sinon ses initiales. */
export function Vignette({ aventure, pnj }: { aventure: Aventure; pnj: Pnj }) {
  const profil = aventure.monstres.find((m) => m.id === pnj.profil);
  const m = pnj.illustration ? { illustration: pnj.illustration, portrait: pnj.cadrage }
    : profil ?? (pnj.portrait ? { illustration: pnj.portrait, portrait: pnj.cadrage } : undefined);
  return m?.illustration ? <Portrait packId={aventure.id} m={m} /> : <span className="pnj-initiales">{initiales(pnj.nom)}</span>;
}

/** Portrait de la fiche, toujours en entier. Sans portrait : l'image de la créature, sinon les initiales. */
function GrandPortrait({ aventure, pnj, etat }: { aventure: Aventure; pnj: Pnj; etat: Etat }) {
  const url = useImage(aventure.id, imagePnj(aventure, pnj));
  const situation = situationDe(etat);
  const mention = situation && <span className="pnj-situation">{situation === 'mort' && '† '}{LIBELLE_SITUATION[situation]}</span>;
  if (!url) return <div className={`pnj-portrait sans-image ${cadre(etat)}`}>{initiales(pnj.nom)}{mention}</div>;
  return <div className={`bete-image pnj-portrait ${cadre(etat)}`}><img src={url} alt={`Portrait de ${pnj.nom}`} />{mention}</div>;
}

/** Identité et chiffres. L'étoile signale une valeur absente des livres. */
function FicheChiffree({ fiche }: { fiche: FichePnj }) {
  const etoile = (c: NonNullable<FichePnj['propose']>[number]) => fiche.propose?.includes(c) && <span className="pnj-etoile" title="Absent des livres : valeur proposée">*</span>;
  return (
    <section className="pnj-chiffree" aria-label="Identité et caractéristiques">
      <dl className="pnj-identite">
        <div><dt>Race</dt><dd>{fiche.race}</dd></div>
        <div><dt>Métier</dt><dd>{fiche.metier}</dd></div>
        <div><dt>Alignement</dt><dd>{fiche.alignement}{etoile('alignement')}</dd></div>
        <div><dt>Arme</dt><dd>{fiche.arme}{etoile('arme')}</dd></div>
      </dl>
      <dl className="pnj-chiffres">
        <div className="fort"><dt>PV</dt><dd>{fiche.pv}{etoile('pv')}</dd></div>
        <div className="fort"><dt>CA</dt><dd>{fiche.ca}{etoile('ca')}</dd>{fiche.armure && <dd className="pnj-armure">{fiche.armure}</dd>}</div>
        {CARAC.map((c, i) => <div key={c}><dt>{c}{etoile('carac')}</dt><dd>{fiche.carac[i]} <small>{signe(mod(fiche.carac[i]))}</small></dd></div>)}
      </dl>
      <div className="petit doux">{fiche.note && <strong>{fiche.note} </strong>}Source : {fiche.source}.{!!fiche.propose?.length && ' * Absent des livres, valeur proposée.'}</div>
    </section>
  );
}

export function EcranPnj() {
  const { aventure, partie, maj, pnjSel, aller, textes, ecrireTexte } = useMagasin();
  const [filtre, setFiltre] = useState('');
  const [tri, setTri] = useState<'nom' | 'statut' | 'chapitre'>('nom');
  const [faction, setFaction] = useState<string>();
  const [deplace, setDeplace] = useState<string>(); // PNJ dont les sections sont en cours de déplacement
  if (!aventure || !partie) return null;
  const etape = aventure.scenes.find((s) => s.id === (sceneEnCours(partie) ?? partie.sceneCourante));
  const ici = (p: Pnj) => !!etape?.pnj.includes(p.id);
  const pnj = aventure.pnj.find((p) => p.id === pnjSel) ?? aventure.pnj.find(ici) ?? aventure.pnj[0];
  if (!pnj) return <main className="principal"><div className="vide">Aucun PNJ dans ce pack.</div></main>;

  const liste = aventure.pnj.filter((p) => `${p.nom} ${p.titre}`.toLowerCase().includes(filtre.toLowerCase())).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const etat = (p: Pnj): Etat => partie.pnj[p.id] ?? { statut: p.statutInitial, infos: {}, notes: '' };
  const groupes: [string, Pnj[]][] = tri === 'chapitre' ? pnjParChapitre(aventure, liste)
    : tri === 'statut' ? RELATIONS.map((s) => [`${LIBELLE_PNJ[s]}s`, liste.filter((p) => etat(p).statut === s)])
    : [['Dans cette étape', liste.filter(ici)], [aventure.pnj.some(ici) ? 'Les autres' : 'Tous les PNJ', liste.filter((p) => !ici(p))]];
  const scenesDe = (p: Pnj) => aventure.scenes.filter((s) => s.pnj.includes(p.id));
  const ep = etat(pnj);
  const portraits = portraitsVus(aventure, partie);
  const montre = portraits.some((x) => x.id === pnj.id);
  const profil = aventure.monstres.find((m) => m.id === pnj.profil);
  const pv = pnj.pv ?? profil?.pv;
  const laFaction = aventure.factions?.find((f) => f.id === faction);
  const quetes = aventure.quetes.filter((q) => q.donneePar === pnj.nom);
  const heure = (t: number) => `Révélé · séance ${partie.journal.find((j) => Math.abs(j.heure - t) < 1000)?.seance ?? partie.seances.length}, ${new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' })}`;

  /** Texte de la fiche que le MJ peut réécrire. */
  const texte = (quoi: 'description' | 'jouer') => ({ modifie: textes[cleFiche(pnj.id, quoi)], enregistrer: (t: string | undefined) => ecrireTexte(cleFiche(pnj.id, quoi), t) });
  const cleDialogues = cleFiche(pnj.id, 'dialogues');
  const repliques = dialoguesDe(aventure, pnj.id, textes[cleDialogues]);
  const places = placesDe(textes[cleFiche(pnj.id, 'sections')], placesDuPack(pnj));
  const sections: Record<Section, ReactNode> = {
    quetes: quetes.length > 0 && <SesQuetes aventure={aventure} partie={partie} quetes={quetes} attribuer={(q) => maj((av, p) => attribuerQuete(av, p, q))} ouvrir={() => aller('quetes')} />,
    dialogues: <Dialogues liste={repliques} duLivre={dialoguesDuPack(aventure, pnj.id)} modifie={textes[cleDialogues] !== undefined}
      enregistrer={(g) => {
        ecrireTexte(cleDialogues, garderDialogues(aventure, pnj.id, g));
        if (ep.dits) maj((_, p) => ({ ...p, pnj: { ...p.pnj, [pnj.id]: { ...(p.pnj[pnj.id] ?? ep), dits: suivreDits(ep.dits!, repliques, g) } } }));
      }}
      dits={ep.dits ?? {}} basculer={(r) => maj((_, p) => basculerReplique(p, pnj.id, r))} />,
    jouer: <section className="carte pnj-jouer"><TexteModifiable original={jouerDuPack(pnj)} {...texte('jouer')} titre={<h2 className="t">Comment le jouer</h2>} bouton="Modifier « Comment le jouer »" vide="" /></section>,
    faction: aventure.factions?.some((f) => f.id === pnj.faction?.id) && <CadreFaction aventure={aventure} pnj={pnj} ouvrir={setFaction} />,
    reveler: <ARevelers pnj={pnj} liste={groupesInfos(pnj, textes[cleInfos(pnj.id)])} enregistrer={(g) => ecrireTexte(cleInfos(pnj.id), garderInfos(pnj, g))}
      revelees={ep.infos} basculer={(id) => maj((_, p) => basculerInfoPnj(p, pnj.id, id))} heure={heure}
      surCarte={Object.fromEntries(aventure.cartes.flatMap((c) => (c.secrets ?? []).filter((s) => s.pnj === pnj.id).map((s) => [s.info ?? '', `affiche « ${s.nom} » sur la carte de ${c.titre}`])))} />,
    notes: (
      <section key={pnj.id} className="carte">
        <NoteLibre titre={<h2 className="t titre-mj">Notes MJ</h2>} nom={`Notes sur ${pnj.nom}`} valeur={ep.notes} aide="Promesses faites, ce qu’il pense du groupe…"
          changer={(v) => maj((_, p) => ({ ...p, pnj: { ...p.pnj, [pnj.id]: { ...(p.pnj[pnj.id] ?? ep), notes: v } } }))} />
      </section>
    ),
  };
  const cachees = cacheesDe(textes[cleFiche(pnj.id, 'cachees')]);
  const cachable = (s: Section | 'description', titre: string, contenu: ReactNode) => contenu && (
    <Cachable key={`${pnj.id}-${s}`} titre={titre} cachee={cachees.includes(s)} basculer={() => ecrireTexte(cleFiche(pnj.id, 'cachees'), basculerCachee(cachees, s))}>{contenu}</Cachable>
  );
  const visibles = (Object.keys(sections) as Section[]).filter((s) => sections[s]);

  return (
    <>
      <nav className="pnj-liste" aria-label={laFaction ? 'Liste des factions' : 'Liste des PNJ'}>
        {!!aventure.factions?.length && <div className="segment-plein"><div className="segment" role="group" aria-label="Voir">
          <button aria-pressed={!laFaction} onClick={() => setFaction(undefined)}>PNJ</button>
          <button aria-pressed={!!laFaction} onClick={() => setFaction(pnj.faction?.id ?? aventure.factions![0].id)}>Factions</button>
        </div></div>}
        {laFaction ? <ListeFactions aventure={aventure} choisie={laFaction.id} choisir={setFaction} /> : <>
        <input className="champ" placeholder="Rechercher un PNJ" value={filtre} onChange={(e) => setFiltre(e.target.value)} aria-label="Rechercher un PNJ" />
        <div className="pnj-tri"><span className="petit doux">Tri</span><div className="segment" role="group" aria-label="Trier par">
          <button aria-pressed={tri === 'nom'} onClick={() => setTri('nom')}>Nom</button>
          <button aria-pressed={tri === 'statut'} onClick={() => setTri('statut')}>Statut</button>
          <button aria-pressed={tri === 'chapitre'} onClick={() => setTri('chapitre')}>Chapitre</button>
        </div></div>
        {groupes.map(([titre, gens]) => gens.length > 0 && (
          <div key={titre} className="pnj-groupe">
            <div className="lab">{titre}</div>
            {gens.map((p) => {
              const e = etat(p), situation = situationDe(e);
              const ou = scenesDe(p).map(lieu).join(', ');
              return (
                <button key={p.id} className={`pnj-rang ${cadre(e)}`} aria-current={p.id === pnj.id} onClick={() => aller('pnj', { pnj: p.id })}>
                  <Vignette aventure={aventure} pnj={p} />
                  <span className="pnj-rang-texte">
                    <strong>{p.nom}</strong>
                    <span className="petit doux"><span style={{ color: COULEUR_PNJ[e.statut] }}>{LIBELLE_PNJ[e.statut]}</span>{portraits.some((x) => x.id === p.id) && <> · <strong className="pnj-a-l-ecran">À l’écran</strong></>}{situation && ` · ${LIBELLE_SITUATION[situation]}`}{ou && ` · ${ou}`}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
        {liste.length === 0 && <span className="petit doux">Aucun PNJ de ce nom.</span>}
        </>}
      </nav>

      {laFaction ? <PageFaction aventure={aventure} faction={laFaction} vignette={(p) => <Vignette aventure={aventure} pnj={p} />} classe={(p) => cadre(etat(p))} ouvrirPnj={(id) => { setFaction(undefined); aller('pnj', { pnj: id }); }} />
      : <main className="principal pnj-fiche">
        <header className="pnj-tete">
          <GrandPortrait aventure={aventure} pnj={pnj} etat={ep} />
          <div className="pnj-presentation">
            <div className="pnj-nom">
              <div><h1 className="t">{pnj.nom}</h1><div className="doux">{pnj.titre || pnj.identite}</div></div>
              <div className="pnj-choix">
                <select className="champ pnj-statut" aria-label={`Statut de ${pnj.nom}`} value={ep.statut} style={{ color: COULEUR_PNJ[ep.statut], borderColor: COULEUR_PNJ[ep.statut] }}
                  onChange={(e) => { const v = e.target.value as StatutPnj; maj((_, p) => choisirStatutPnj(p, pnj, v, LIBELLE_PNJ[v] ?? v)); }}>
                  {RELATIONS.map((s) => <option key={s} value={s}>{LIBELLE_PNJ[s]}</option>)}
                </select>
                <select className="champ pnj-statut" aria-label={`Situation de ${pnj.nom}`} value={ep.situation ?? 'libre'}
                  onChange={(e) => { const v = e.target.value as SituationPnj; maj((_, p) => choisirSituationPnj(p, pnj, v, LIBELLE_SITUATION[v])); }}>
                  {(Object.keys(LIBELLE_SITUATION) as SituationPnj[]).map((s) => <option key={s} value={s}>{LIBELLE_SITUATION[s]}</option>)}
                </select>
                {imagePnj(aventure, pnj) && <button className={`btn petit ${montre ? 'or' : ''}`} title={montre ? undefined : `Portrait à droite du lieu, sans son nom. ${PORTRAITS_MAX} PNJ au plus`}
                  onClick={() => maj((av, p) => basculerPortrait(av, p, pnj.id))}>{montre ? 'Retirer de l’écran' : 'Montrer aux joueurs'}</button>}
              </div>
            </div>
            {pnj.nomJoueurs && <label className="coche petit"><input type="checkbox" checked={!!ep.demasque} onChange={(e) => { const oui = e.target.checked; maj((_, p) => demasquer(p, pnj, oui)); }} />
              <span>Les joueurs connaissent son vrai nom{!ep.demasque && <span className="doux">. Pour l’instant, leur écran dit « {pnj.nomJoueurs} ».</span>}</span></label>}
            {cachable('description', 'Description', <section className="carte pnj-description"><TexteModifiable original={pnj.description ?? ''} {...texte('description')} titre={<h2 className="t">Description</h2>} bouton="Modifier la description" vide="" /></section>)}
            <div className="ligne pnj-liens">
              {!pnj.fiche && (profil || pv !== undefined) && <span className="petit">{profil && <><span className="doux">CA</span> <strong>{profil.ca}</strong>&ensp;</>}<span className="doux">PV</span> <strong>{pv}</strong></span>}
              {profil && <button className="puce" onClick={() => aller('bestiaire', { monstre: profil.id })}>Profil : {profil.nom}</button>}
              {scenesDe(pnj).map((s) => (
                <button key={s.id} className="puce" onClick={() => { maj((_, p) => ({ ...p, sceneCourante: s.id })); aller('storyboard'); }}>{s.numero !== undefined ? `Zone ${s.numero} · ` : ''}{s.titre}</button>
              ))}
              <span className="espace" />
              {deplace !== pnj.id && <button className="btn petit" onClick={() => setDeplace(pnj.id)}>Déplacer les sections</button>}
            </div>
          </div>
        </header>
        {pnj.fiche && <FicheChiffree fiche={pnj.fiche} />}

        {deplace === pnj.id ? <DeplacerSections titres={SECTIONS} fiche={`de ${pnj.nom}`} duPack={placesDuPack(pnj)} depart={places} visibles={visibles} annuler={() => setDeplace(undefined)}
          enregistrer={(p) => { ecrireTexte(cleFiche(pnj.id, 'sections'), garderPlaces(p, placesDuPack(pnj))); setDeplace(undefined); }} />
        : <div className="pnj-corps">
          {places.map((c, n) => <div key={n} className="pnj-colonne">{c.map((s) => cachable(s, SECTIONS[s], sections[s]))}</div>)}
        </div>}
      </main>}
    </>
  );
}
