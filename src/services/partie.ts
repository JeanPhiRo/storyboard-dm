// Règles métier de la partie. Fonctions pures : elles reçoivent une partie et en rendent une nouvelle.
import type { Aventure, Carte, Effet, Evenement, RepereRegion, Scene, SituationPnj, StatutPnj, StatutQuete } from '../modele/pack';
import { FORMAT_PARTIE, type Entree, type ModeEcran, type Partie, type Personnage, type StatutScene, type TypeEntree } from '../modele/partie';
import { noterGain } from './gains';
import { annulerPaiement, equiperDepart, prendreObjet, recevoirPaiement } from './inventaire';
import { etapeDe, etapesDuPack } from './etapes';

export const SEUILS_PX = [0, 300, 900, 2700, 6500, 14000];

export function niveauPourPx(px: number): number {
  let n = 1;
  SEUILS_PX.forEach((s, i) => { if (px >= s) n = i + 1; });
  return n;
}

export function prochainSeuil(px: number): number | undefined {
  return SEUILS_PX.find((s) => s > px);
}

/** Personnages en jeu dont la fiche est encore sous le niveau permis par leurs PX : ceux qui doivent monter de niveau. */
export function aMonterDeNiveau(p: Partie): Personnage[] {
  const niveau = niveauPourPx(p.px);
  return groupePresent(p).filter((x) => x.niveau < niveau);
}

export function nouvelId(prefixe: string): string {
  return `${prefixe}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const SITUATIONS: StatutPnj[] = ['captif', 'en-fuite', 'mort'];
/** Range une valeur de statut : relation d'un côté, situation de l'autre. */
function ranger(statut: StatutPnj, relation: StatutPnj = 'inconnu'): { statut: StatutPnj; situation?: SituationPnj } {
  return SITUATIONS.includes(statut) ? { statut: relation, situation: statut as SituationPnj } : { statut };
}

export function creerPartie(av: Aventure, nom: string, maintenant = Date.now()): Partie {
  const pnj: Partie['pnj'] = {};
  av.pnj.forEach((p) => { pnj[p.id] = { ...ranger(p.statutInitial), ...(p.situationInitiale && { situation: p.situationInitiale }), infos: {}, notes: '', initial: p.statutInitial }; });
  const quetes: Partie['quetes'] = {};
  av.quetes.forEach((q) => { quetes[q.id] = q.statutInitial; });
  const scenes: Partie['scenes'] = {};
  av.scenes.forEach((s) => { scenes[s.id] = { statut: 'non-visitee', revelee: false }; });
  // Une partie commence sur l'introduction, qui est donc l'étape en cours (Suivante démarre la première scène).
  if (av.introduction.length) scenes.intro = { statut: 'en-cours', revelee: false };
  return equiperDepart(av, {
    format: FORMAT_PARTIE,
    id: nouvelId('partie'),
    packId: av.id,
    packTitre: av.titre,
    nom,
    creeLe: maintenant,
    modifieLe: maintenant,
    personnages: [],
    seances: [{ id: nouvelId('seance'), numero: 1, debut: maintenant, presents: [] }],
    scenes,
    pnj,
    quetes,
    evenements: {},
    journal: [],
    px: 0,
    pxGroupe: 0,
    bourse: { po: 0, pa: 0, pc: 0 },
    inventaire: [],
    recuperes: [],
    gains: [],
    notes: {},
    combat: null,
    ecran: { mode: 'illustration', scene: 'intro' },
    sceneCourante: 'intro',
    zonesParBouton: true,
  });
}

export function seanceCourante(p: Partie) {
  return p.seances[p.seances.length - 1];
}

export function journaliser(p: Partie, type: TypeEntree, texte: string, maintenant = Date.now()): Partie {
  const e: Entree = { id: nouvelId('j'), seance: seanceCourante(p).numero, heure: maintenant, type, texte };
  return { ...p, journal: [...p.journal, e] };
}

/** Personnages qui se partagent les PX : les présents de la séance, tous si elle n'en note aucun. */
function tailleGroupe(p: Partie): number {
  return Math.max(1, groupePresent(p).length);
}

/** Personnages en jeu : les présents de la séance, tous si elle n'en note aucun (ou plus aucun, après un retrait). */
export function groupePresent(p: Partie): Personnage[] {
  const { presents } = seanceCourante(p);
  const la = p.personnages.filter((x) => presents.includes(x.id));
  return la.length > 0 ? la : p.personnages;
}

/** Total des PX du groupe. Une ancienne partie ne l'a pas noté : on l'estime avec ses personnages actuels. */
export function totalPx(p: Partie): number {
  return p.pxGroupe ?? p.px * p.personnages.length;
}

/** Ancienne partie : l'estimation est retenue une fois, pour ne plus varier avec le nombre de personnages. */
export function retenirPxGroupe(p: Partie): Partie {
  return p.pxGroupe === undefined ? { ...p, pxGroupe: totalPx(p) } : p;
}

/** `montant` par personnage ; `groupe` : total correspondant, par défaut la part de chaque personnage présent. */
export function ajouterPx(p: Partie, montant: number, motif: string, maintenant = Date.now(), groupe = montant * tailleGroupe(p)): Partie {
  const avant = niveauPourPx(p.px);
  let r = journaliser({ ...p, px: p.px + montant, pxGroupe: totalPx(p) + groupe }, 'px', `+${montant} PX par personnage : ${motif}`, maintenant);
  const apres = niveauPourPx(r.px);
  if (apres > avant) r = journaliser(r, 'note', `Le groupe atteint le niveau ${apres}.`, maintenant);
  return r;
}

export function retirerPx(p: Partie, montant: number, motif: string, maintenant = Date.now(), groupe = montant * tailleGroupe(p)): Partie {
  const r = journaliser({ ...p, px: Math.max(0, p.px - montant), pxGroupe: Math.max(0, totalPx(p) - groupe) }, 'px', `−${montant} PX par personnage : ${motif}`, maintenant);
  const apres = niveauPourPx(r.px);
  return apres < niveauPourPx(p.px) ? journaliser(r, 'note', `Le groupe revient au niveau ${apres}.`, maintenant) : r;
}

/** Note les PX donnés pour une origine (événement ou combat), en plus de ceux déjà donnés. `avant` : la partie avant ce gain. */
export function noterPxDonnes(p: Partie, origine: string, montant: number, avant = p): Partie {
  const pxDonnes = { ...p.pxDonnes }, pxGroupeDonnes = { ...p.pxGroupeDonnes };
  if (montant > 0) {
    pxDonnes[origine] = (pxDonnes[origine] ?? 0) + montant;
    pxGroupeDonnes[origine] = (pxGroupeDonnes[origine] ?? 0) + totalPx(p) - totalPx(avant);
  } else { delete pxDonnes[origine]; delete pxGroupeDonnes[origine]; }
  return { ...p, pxDonnes, pxGroupeDonnes };
}

export function changerStatutScene(p: Partie, sceneId: string, statut: StatutScene, garderTerminee = false): Partie {
  const actuel = p.scenes[sceneId] ?? { statut: 'non-visitee', revelee: false };
  const terminee = garderTerminee && statut === 'en-cours' && (actuel.statut === 'videe' || actuel.terminee) ? true : undefined;
  const scenes = { ...p.scenes, [sceneId]: { revelee: statut !== 'non-visitee' && actuel.revelee, statut, ...(terminee ? { terminee } : {}) } };
  if (statut === 'en-cours') {
    for (const [id, e] of Object.entries(scenes)) {
      if (id !== sceneId && e.statut === 'en-cours') scenes[id] = { revelee: e.revelee, statut: e.terminee ? 'videe' : 'visitee' };
    }
  }
  return { ...p, scenes };
}

/** Étape considérée comme terminée (y compris rouverte avec Précédente/Suivante). */
export function estTerminee(p: Partie, sceneId: string): boolean {
  const e = p.scenes[sceneId];
  return e?.statut === 'videe' || (e?.statut === 'en-cours' && !!e.terminee);
}

/** Quartier d'où rouvrir la carte du village : l'étape elle-même, sinon (affrontement dans la rue) l'entrée du village. */
export function retourVillage(av: Aventure, sceneId: string): string | undefined {
  sceneId = etapeDe(av, sceneId);
  const quartiers = av.scenes.filter((s) => s.zone && av.cartes.some((c) => c.village && c.id === s.carte));
  return (quartiers.find((s) => s.id === sceneId) ?? quartiers.find((s) => s.chapitre === av.scenes.find((x) => x.id === sceneId)?.chapitre))?.id;
}

const dessinSecret = ({ id, image, x, y, largeur, hauteur }: NonNullable<Carte['secrets']>[number]) => ({ id, image, x, y, largeur, hauteur });
/** Lieux secrets d'une carte que le groupe connaît : l'info du PNJ est cochée. */
export const secretsConnus = (p: Partie, carte: Pick<Carte, 'secrets'>) =>
  (carte.secrets ?? []).filter((s) => s.pnj && s.info && p.pnj[s.pnj]?.infos[s.info]).map((s) => ({ ...dessinSecret(s), nom: s.nom }));

/** Portes secrètes et pièges d'une carte : tous chez le MJ, avec ceux qu'il a montrés aux joueurs. */
export const passagesDe = (p: Partie, carte: Pick<Carte, 'id' | 'secrets'>) =>
  (carte.secrets ?? []).filter((s) => !s.pnj).map((s) => ({ ...dessinSecret(s), nom: s.nom, montre: !!p.secrets?.[carte.id]?.includes(s.id) }));

export function montrerPassage(p: Partie, carteId: string, id: string, montrer: boolean): Partie {
  const autres = (p.secrets?.[carteId] ?? []).filter((x) => x !== id);
  return { ...p, secrets: { ...p.secrets, [carteId]: montrer ? [...autres, id] : autres } };
}

/** Repère de la carte de la région visible par les joueurs. */
export function repereVisible(p: Partie, r: Pick<RepereRegion, 'apres' | 'desEnCours' | 'quete'>): boolean {
  if (r.quete) return !['inconnue', 'connue'].includes(p.quetes[r.quete] ?? 'inconnue');
  if (!r.apres) return true;
  if (!r.desEnCours) return estTerminee(p, r.apres);
  return (p.scenes[r.apres]?.statut ?? 'non-visitee') !== 'non-visitee';
}

/** Ordre des étapes : l'introduction, puis les scènes du pack. */
export function ordreEtapes(av: Aventure): string[] {
  return [...(av.introduction.length ? ['intro'] : []), ...etapesDuPack(av).map((s) => s.id)];
}

/** Scène dont l'image accompagne une étape : la sienne, sinon celle de la dernière étape terminée (« vidée » ou « visitée »)
 * du même chapitre, sinon celle de l'introduction au premier chapitre. L'image d'un lieu du village ne sert qu'à lui. */
export function imageDuChapitre(av: Aventure, p: Partie, sceneId: string): string | undefined {
  sceneId = etapeDe(av, sceneId);
  const i = av.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0 || av.scenes[i].illustration) return sceneId;
  const chapitre = av.scenes[i].chapitre;
  for (let k = i - 1; k >= 0; k--) {
    const s = av.scenes[k];
    const st = p.scenes[s.id]?.statut;
    if (s.illustration && !s.libre && s.chapitre === chapitre && (st === 'videe' || st === 'visitee')) return s.id;
  }
  return chapitre === av.chapitres[0]?.id ? 'intro' : undefined;
}

export const illustrationPour = (av: Aventure, p: Partie, sceneId: string): string => imageDuChapitre(av, p, sceneId) ?? 'intro';

/** Étape sans image à montrer : les joueurs voient sa carte, plutôt que l'illustration d'un lieu quitté. */
export function montreSaCarte(av: Aventure, p: Partie, sceneId: string): boolean {
  const s = av.scenes.find((x) => x.id === etapeDe(av, sceneId));
  return !!s && !s.illustration && av.cartes.some((c) => c.id === s.carte) && (!!s.libre || !imageDuChapitre(av, p, sceneId));
}

/** L'étape devient « en cours ». L'écran des joueurs ne change pas : le MJ affiche lui-même l'illustration (voir `ecranEtape`). */
export function passerEnCours(av: Aventure, p: Partie, sceneId: string, opts: { forcer?: boolean; garderTerminee?: boolean } = {}): Partie {
  const etape = etapeDe(av, sceneId), deja = p.scenes[etape]?.statut === 'en-cours';
  if (deja && !opts.forcer) return p;
  let r = deja ? p : changerStatutScene(p, etape, 'en-cours', opts.garderTerminee);
  // La première zone où le groupe arrive se dévoile seule : sans elle, la carte des joueurs serait toute noire.
  const zones = zonesVoisines(av, sceneId);
  // Au village, un clic sur la carte ouvre une étape sans rien dévoiler : seule l'arrivée le fait.
  const village = av.cartes.some((c) => c.village && c.id === zones[0]?.carte) && zones.some((s) => zoneDevoilee(p, s.id));
  if (zones.length > 0 && !village && zones.every((s) => (p.scenes[s.id]?.statut ?? 'non-visitee') === 'non-visitee')) r = revelerQuartier(av, r, sceneId, true);
  // La carte déjà montrée suit le groupe d'une zone à l'autre. Sinon, l'étape affichée est notée, pour ne pas suivre celle du MJ.
  if (carteDejaAffichee(av, p, sceneId)) return { ...r, ecran: { mode: 'carte', scene: sceneId, ...(p.ecran.centre && { centre: p.ecran.centre }) } };
  return p.ecran.scene || p.ecran.mode === 'noir' || p.ecran.mode === 'region' ? r : { ...r, ecran: { ...p.ecran, scene: p.sceneCourante } };
}

/** Bouton d'une étape : son illustration, ou sa carte si elle n'a pas d'image à montrer. */
export const ecranEtape = (av: Aventure, p: Partie, sceneId: string): Partie['ecran'] => ecranPour(av, p, montreSaCarte(av, p, sceneId) ? 'carte' : 'illustration', sceneId);

/** Autre image du lieu montrée aux joueurs. Une image retirée du pack laisse la principale. */
export function autreImage(av: Aventure, p: Partie): string | undefined {
  const { mode, autre, boutique, scene = p.sceneCourante } = p.ecran;
  return mode === 'illustration' && !boutique && av.scenes.find((s) => s.id === scene)?.autresImages?.some((i) => i.image === autre) ? autre : undefined;
}

/** Les joueurs voient-ils déjà ce que montre ce bouton ? */
export function etapeAffichee(av: Aventure, p: Partie, sceneId: string): boolean {
  if (p.ecran.boutique || autreImage(av, p)) return false;
  return montreSaCarte(av, p, sceneId) ? carteDejaAffichee(av, p, sceneId) : p.ecran.mode === 'illustration' && (p.ecran.scene ?? p.sceneCourante) === sceneId;
}

/** Précédente / Suivante / retour à l'étape en cours : l'étape visée devient en cours et s'ouvre chez le MJ. */
export function allerEtape(av: Aventure, p: Partie, sceneId: string): Partie {
  // Quitter l'introduction en cours pour la suite : elle est terminée (les autres étapes quittées restent « visitées »).
  if (sceneId !== 'intro' && sceneEnCours(p) === 'intro') p = { ...p, scenes: { ...p.scenes, intro: { ...p.scenes.intro, terminee: true } } };
  return { ...passerEnCours(av, p, sceneId, { forcer: true, garderTerminee: true }), sceneCourante: sceneId };
}

/** Le MJ lit la fiche d'une zone sans que le groupe y soit : ni statut, ni zone dévoilée, ni écran des joueurs ne changent. */
export const lireEtape = (p: Partie, sceneId: string): Partie => ({ ...p, sceneCourante: sceneId, ecran: { ...p.ecran, scene: p.ecran.scene ?? p.sceneCourante } });

/** Ces deux scènes se jouent-elles sur la même carte ? */
export function memeCarte(av: Aventure, a: string | undefined, b: string | undefined): boolean {
  const carte = (id: string | undefined) => av.scenes.find((s) => s.id === id)?.carte;
  return !!carte(a) && av.cartes.some((c) => c.id === carte(a)) && carte(a) === carte(b);
}

/** Zones de la même carte que cette scène, elle comprise. Aucune si la scène n'est pas une zone. */
export function zonesVoisines(av: Aventure, sceneId: string | undefined): Scene[] {
  const scene = av.scenes.find((s) => s.id === sceneId);
  return scene?.zone && scene.carte ? av.scenes.filter((s) => s.carte === scene.carte && s.zone) : [];
}

/** Étapes qui partagent le quartier de celle-ci, elle comprise : même carte, même contour. Il se dévoile d'un coup, avec tous ses noms. */
export function quartierDe(av: Aventure, sceneId: string): Scene[] {
  const zones = zonesVoisines(av, sceneId);
  const contour = String(zones.find((s) => s.id === sceneId)?.zone);
  return zones.filter((s) => String(s.zone) === contour);
}

export const quartierDevoile = (av: Aventure, p: Partie, sceneId: string): boolean => quartierDe(av, sceneId).some((s) => zoneDevoilee(p, s.id));

export const revelerQuartier = (av: Aventure, p: Partie, sceneId: string, revelee: boolean): Partie =>
  quartierDe(av, sceneId).reduce((r, s) => revelerScene(r, s.id, revelee), p);

/** Les joueurs regardent-ils déjà la carte de cette scène ? Elle reste alors affichée, d'une zone à l'autre ou à l'arrivée d'un combat. */
export function carteDejaAffichee(av: Aventure, p: Partie, sceneId: string): boolean {
  return p.ecran.mode === 'carte' && memeCarte(av, sceneId, p.ecran.scene ?? p.sceneCourante);
}

/** Agrandit une zone dévoilée sur la carte des joueurs, ou revient à toute la carte. */
export function centrerZone(p: Partie, sceneId: string | undefined): Partie {
  const { centre: _c, ...ecran } = p.ecran;
  return { ...p, ecran: sceneId ? { ...ecran, centre: sceneId } : ecran };
}

/** Partie d'une version précédente : une étape commencée y était dévoilée d'office, elle le reste. */
export function reprendreZones(p: Partie): Partie {
  if (p.zonesParBouton) return p;
  return { ...p, zonesParBouton: true, scenes: Object.fromEntries(Object.entries(p.scenes).map(([id, e]) => [id, { ...e, revelee: estRevelee(p, id) }])) };
}

/** Le statut de départ d'un PNJ a changé dans le pack : une partie commencée le reçoit une fois, si le MJ n'a pas touché au statut.
 * Une partie d'avant la situation séparée (statut « mort », « captif »…) est rangée au passage : ces PNJ étaient connus des joueurs. */
export function reprendreStatutsPnj(av: Aventure, p: Partie): Partie {
  const changes = av.pnj.flatMap((x) => {
    const e = p.pnj[x.id];
    // Arrivé avec un pack plus récent que la partie : il prend sa situation de départ (captif…).
    if (!e) return x.situationInitiale ? [[x.id, { ...ranger(x.statutInitial), situation: x.situationInitiale, infos: {}, notes: '', initial: x.statutInitial }] as const] : [];
    let r = e;
    if (SITUATIONS.includes(r.statut)) {
      const relation = [r.initial, x.statutInitial].find((s) => s && s !== 'inconnu' && !SITUATIONS.includes(s)) ?? 'rencontre';
      r = { ...r, ...ranger(r.statut, relation), connu: true, initial: x.statutInitial };
    }
    if (r.initial !== x.statutInitial) r = { ...r, initial: x.statutInitial, ...(r.statut === (r.initial ?? 'inconnu') && ranger(x.statutInitial)) };
    if (!r.situation && x.situationInitiale) r = { ...r, situation: r.statut === x.statutInitial ? x.situationInitiale : 'libre' };
    return r === e ? [] : [[x.id, r] as const];
  });
  return changes.length ? { ...p, pnj: { ...p.pnj, ...Object.fromEntries(changes) } } : p;
}

/** Scène « en cours » de la partie, s'il y en a une. */
export function sceneEnCours(p: Partie): string | undefined {
  return Object.entries(p.scenes).find(([, e]) => e.statut === 'en-cours')?.[0];
}

/** Partie d'une version précédente : plusieurs scènes pouvaient être « en cours ». On n'en garde qu'une,
 * la scène courante si elle l'est, sinon la première trouvée ; les autres passent à « visitée ». */
export function uneSeuleEnCours(p: Partie): Partie {
  const enCours = Object.entries(p.scenes).filter(([, e]) => e.statut === 'en-cours').map(([id]) => id);
  if (enCours.length <= 1) return p;
  const garder = enCours.includes(p.sceneCourante) ? p.sceneCourante : enCours[0];
  return changerStatutScene(p, garder, 'en-cours');
}

/** Hors de son plateau, un combat rattaché laisse la place à son étape. L'écran des joueurs garde la scène qu'il montrait. */
export function revenirEtape(av: Aventure, p: Partie): Partie {
  const etape = etapeDe(av, p.sceneCourante);
  if (etape === p.sceneCourante) return p;
  return { ...p, sceneCourante: etape, ecran: { ...p.ecran, scene: p.ecran.scene ?? p.sceneCourante } };
}

/** Partie commencée quand ce combat était encore une étape : son statut et ses notes passent à l'étape dont il dépend. */
export function reprendreCombatsRattaches(av: Aventure, p: Partie): Partie {
  let r = p;
  for (const { id, combatDe } of av.scenes) {
    if (!combatDe || etapeDe(av, id) === id) continue;
    const ancien = r.scenes[id], note = r.notes[id]?.trim();
    if (ancien && ancien.statut !== 'non-visitee') {
      const etape = r.scenes[combatDe] ?? { statut: 'non-visitee', revelee: false };
      const finie = estTerminee(r, id) || estTerminee(r, combatDe);
      const enCours = [ancien.statut, etape.statut].includes('en-cours');
      r = { ...r, scenes: { ...r.scenes, [id]: { statut: 'non-visitee', revelee: true },
        [combatDe]: { revelee: etape.revelee, statut: enCours ? 'en-cours' : finie ? 'videe' : 'visitee', ...(enCours && finie ? { terminee: true } : {}) } } };
    }
    if (note) {
      const { [id]: _, ...notes } = r.notes;
      r = { ...r, notes: { ...notes, [combatDe]: [notes[combatDe]?.trim(), note].filter(Boolean).join('\n\n') } };
    }
  }
  return revenirEtape(av, r);
}

/** Carte sans zones : montrable dès que l'étape est commencée, ou que le MJ affiche son combat. */
export function estRevelee(p: Partie, sceneId: string): boolean {
  const e = p.scenes[sceneId];
  return !!e && (e.revelee || e.statut !== 'non-visitee');
}

/** Zone d'une carte dévoilée par le bouton du MJ, quel que soit le statut de l'étape. */
export function zoneDevoilee(p: Partie, sceneId: string): boolean { return !!p.scenes[sceneId]?.revelee; }

export function revelerScene(p: Partie, sceneId: string, revelee: boolean): Partie {
  const actuel = p.scenes[sceneId] ?? { statut: 'non-visitee', revelee: false };
  // Recachée, une zone agrandie chez les joueurs ne l'est plus : la redévoiler ne doit pas les recadrer.
  const { centre, ...ecran } = p.ecran;
  return { ...p, ecran: centre === sceneId && !revelee ? ecran : p.ecran, scenes: { ...p.scenes, [sceneId]: { ...actuel, revelee } } };
}

export function changerStatutPnj(p: Partie, pnjId: string, statut: StatutPnj): Partie {
  const actuel = p.pnj[pnjId] ?? { statut: 'inconnu', infos: {}, notes: '' };
  // « connu: false » ne vaut que pour un statut donné d'office au combat (voir suivreHostiles).
  return { ...p, pnj: { ...p.pnj, [pnjId]: { ...actuel, connu: actuel.connu || undefined, ...ranger(statut, actuel.statut), ...(SITUATIONS.includes(statut) && { avantMort: undefined }) } } };
}

export function changerSituationPnj(p: Partie, pnjId: string, situation: SituationPnj): Partie {
  const actuel = p.pnj[pnjId] ?? { statut: 'inconnu', infos: {}, notes: '' };
  return { ...p, pnj: { ...p.pnj, [pnjId]: { ...actuel, situation, visible: undefined, place: undefined, avantMort: undefined } } };
}

/** Les joueurs connaissent-ils ce PNJ ? Un PNJ hostile dès le départ de l'aventure ne l'est pas encore, ni un inconnu qu'ils combattent ou ont tué. */
export function pnjConnu(p: Partie, pnjId: string | undefined): boolean {
  const e = pnjId ? p.pnj[pnjId] : undefined;
  return !!e && (!!e.connu || (e.situation === 'mort' && !e.avantMort) || (e.connu !== false && e.statut !== 'inconnu' && !(e.statut === 'hostile' && e.initial === 'hostile')));
}

export function basculerInfoPnj(p: Partie, pnjId: string, infoId: string, maintenant = Date.now()): Partie {
  const actuel = p.pnj[pnjId] ?? { statut: 'inconnu', infos: {}, notes: '' };
  const infos = { ...actuel.infos };
  if (infos[infoId]) delete infos[infoId]; else infos[infoId] = maintenant;
  return { ...p, pnj: { ...p.pnj, [pnjId]: { ...actuel, infos } } };
}

/** Réplique dite ou non, dans cette partie. Elle est reconnue à son texte : les dialogues n'ont pas d'identifiant. */
export function basculerReplique(p: Partie, pnjId: string, replique: string, maintenant = Date.now()): Partie {
  const actuel = p.pnj[pnjId] ?? { statut: 'inconnu', infos: {}, notes: '' };
  const dits = { ...actuel.dits };
  if (dits[replique]) delete dits[replique]; else dits[replique] = maintenant;
  return { ...p, pnj: { ...p.pnj, [pnjId]: { ...actuel, dits } } };
}

export function changerStatutQuete(p: Partie, queteId: string, statut: StatutQuete): Partie {
  return { ...p, quetes: { ...p.quetes, [queteId]: statut } };
}

/** Statut changé par le MJ lui-même : contrairement à l'effet d'un événement, rien d'autre ne le noterait au journal. */
export function choisirStatutPnj(p: Partie, pnj: { id: string; nom: string }, statut: StatutPnj, libelle: string, maintenant = Date.now()): Partie {
  if (p.pnj[pnj.id]?.statut === statut) return p;
  return journaliser(changerStatutPnj(p, pnj.id, statut), 'note', `${pnj.nom} : statut « ${libelle} ».`, maintenant);
}

export function choisirSituationPnj(p: Partie, pnj: { id: string; nom: string }, situation: SituationPnj, libelle: string, maintenant = Date.now()): Partie {
  if ((p.pnj[pnj.id]?.situation ?? 'libre') === situation) return p;
  return journaliser(changerSituationPnj(p, pnj.id, situation), 'note', `${pnj.nom} : situation « ${libelle} ».`, maintenant);
}

export function choisirStatutQuete(p: Partie, quete: { id: string; titre: string }, statut: StatutQuete, libelle: string, maintenant = Date.now()): Partie {
  if (p.quetes[quete.id] === statut) return p;
  return journaliser(changerStatutQuete(p, quete.id, statut), 'note', `Quête « ${quete.titre} » : ${libelle.toLowerCase()}.`, maintenant);
}

export const ORDRE_QUETE: StatutQuete[] = ['inconnue', 'connue', 'en-cours', 'terminee', 'echouee'];

function appliquerEffet(av: Aventure, p: Partie, ef: Effet, maintenant: number): Partie {
  switch (ef.type) {
    case 'statutPnj': {
      // Une simple rencontre ne fait pas redescendre un PNJ déjà allié.
      const r = ef.statut === 'rencontre' && p.pnj[ef.pnj]?.statut === 'allie' ? p : changerStatutPnj(p, ef.pnj, ef.statut);
      return ef.situation ? changerSituationPnj(r, ef.pnj, ef.situation) : r;
    }
    case 'statutQuete': return changerStatutQuete(p, ef.quete, ef.statut);
    case 'infoPnj': {
      const deja = p.pnj[ef.pnj]?.infos[ef.info];
      return deja ? p : basculerInfoPnj(p, ef.pnj, ef.info, maintenant);
    }
    case 'px': return p; // appliqué par realiserEvenement, qui connaît l'événement
    case 'objet': return prendreObjet(av, p, ef.objet, maintenant);
  }
}

export type Piece = keyof Partie['bourse'];

/** Gain (positif) ou dépense (négative) de la bourse commune. Une dépense plus grande que le contenu est refusée. */
export function mouvementBourse(p: Partie, piece: Piece, montant: number, maintenant = Date.now()): Partie {
  const reste = p.bourse[piece] + montant;
  if (montant === 0 || reste < 0) return p;
  return journaliser({ ...p, bourse: { ...p.bourse, [piece]: reste } }, 'tresor', `Bourse : ${montant > 0 ? '+' : '−'}${Math.abs(montant)} ${piece}`, maintenant);
}

/** Valeur de la bourse en pièces d'or. */
export function valeurBourse(b: Partie['bourse']): number { return b.po + b.pa / 10 + b.pc / 100; }

export function pxEvenement(e: Evenement): number {
  return e.effets.reduce((t, ef) => t + (ef.type === 'px' ? ef.montant : 0), 0);
}

/** Événements pas encore arrivés qui feront avancer cette quête, avec le statut qu'elle prendra. */
export function evenementsAVenir(av: Aventure, p: Partie, queteId: string): { evenement: Evenement; statut: StatutQuete }[] {
  const actuel = ORDRE_QUETE.indexOf(p.quetes[queteId] ?? 'inconnue');
  return av.evenements.filter((e) => !p.evenements[e.id]).flatMap((e) => e.effets.flatMap((ef) => (
    ef.type === 'statutQuete' && ef.quete === queteId && ORDRE_QUETE.indexOf(ef.statut) > actuel ? [{ evenement: e, statut: ef.statut }] : [])));
}

/** Événement du pack qui donne cette quête au groupe, tant qu'il n'est pas arrivé. */
export function evenementQuiDonne(av: Aventure, p: Partie, queteId: string): Evenement | undefined {
  return evenementsAVenir(av, p, queteId).find((x) => x.statut === 'en-cours')?.evenement;
}

/** Le PNJ confie sa quête : par l'événement prévu, avec tous ses effets (objets, infos, PX), sinon par le seul statut. */
export function attribuerQuete(av: Aventure, p: Partie, quete: { id: string; titre: string }, maintenant = Date.now()): Partie {
  if (!['inconnue', 'connue'].includes(p.quetes[quete.id] ?? 'inconnue')) return p;
  const evt = evenementQuiDonne(av, p, quete.id);
  return evt ? realiserEvenement(av, p, evt.id, maintenant) : choisirStatutQuete(p, quete, 'en-cours', 'En cours', maintenant);
}

/** Événements notés à la main par le MJ : ceux du journal qui ne viennent pas du pack.
 * L'heure reconnaît un événement du pack dont le libellé a changé depuis. */
export function evenementsLibres(av: Aventure, p: Partie): Entree[] {
  const heures = new Set(Object.values(p.evenements));
  return p.journal.filter((j) => j.type === 'evenement' && !heures.has(j.heure) && !av.evenements.some((e) => e.libelle === j.texte));
}

// Un événement clef coché applique ses effets et s'inscrit au journal.
export function realiserEvenement(av: Aventure, p: Partie, evtId: string, maintenant = Date.now()): Partie {
  const evt = av.evenements.find((e) => e.id === evtId);
  if (!evt || p.evenements[evtId]) return p;
  let r: Partie = { ...p, evenements: { ...p.evenements, [evtId]: maintenant } };
  r = journaliser(r, 'evenement', evt.libelle, maintenant);
  for (const ef of evt.effets) r = appliquerEffet(av, r, ef, maintenant);
  r = recevoirPaiement(av, r, evt, maintenant);
  const px = pxEvenement(evt);
  // Les PX d'un événement ne sont donnés qu'une fois, même s'il est décoché puis recoché sans les retirer.
  if (px > 0 && !r.pxDonnes?.[`evt:${evtId}`]) r = noterGain(noterPxDonnes(ajouterPx(r, px, evt.libelle, maintenant), `evt:${evtId}`, px, r), { type: 'evenement', ref: evtId, montant: px, heure: maintenant });
  return r;
}

// Décocher un événement retire les PX et l'or qu'il avait donnés, et rend l'objet livré ; ses autres effets restent (le MJ les corrige à la main).
export function annulerEvenement(av: Aventure, p: Partie, evtId: string, maintenant = Date.now()): Partie {
  if (!p.evenements[evtId]) return p;
  const evenements = { ...p.evenements };
  delete evenements[evtId];
  const evt = av.evenements.find((e) => e.id === evtId);
  let r = journaliser({ ...p, evenements }, 'note', `Annulé : ${evt?.libelle ?? evtId}`, maintenant);
  r = annulerPaiement(r, evtId, maintenant);
  const donnes = r.pxDonnes?.[`evt:${evtId}`];
  if (donnes) r = noterPxDonnes(retirerPx(r, donnes, evt?.libelle ?? evtId, maintenant, r.pxGroupeDonnes?.[`evt:${evtId}`]), `evt:${evtId}`, 0);
  return donnes ? { ...r, gains: r.gains?.filter((g) => g.type !== 'evenement' || g.ref !== evtId) } : r;
}

export function evenementLibre(p: Partie, texte: string, maintenant = Date.now()): Partie {
  return journaliser(p, 'evenement', texte, maintenant);
}

export function nouvelleSeance(p: Partie, maintenant = Date.now()): Partie {
  const prec = seanceCourante(p);
  const seances = p.seances.map((s) => (s.id === prec.id && !s.fin ? { ...s, fin: maintenant } : s));
  seances.push({ id: nouvelId('seance'), numero: prec.numero + 1, debut: maintenant, presents: prec.presents });
  return { ...p, seances };
}

export function basculerPresence(p: Partie, persoId: string): Partie {
  const s = seanceCourante(p);
  const presents = s.presents.includes(persoId) ? s.presents.filter((x) => x !== persoId) : [...s.presents, persoId];
  return { ...p, seances: p.seances.map((x) => (x.id === s.id ? { ...x, presents } : x)) };
}

/** Écran des joueurs dans un mode donné, pour une scène (illustration reprise d'une autre étape si besoin). */
export function ecranPour(av: Aventure, p: Partie, mode: ModeEcran, scene = p.sceneCourante): Partie['ecran'] {
  if (mode !== 'illustration') return { mode, scene };
  scene = etapeDe(av, scene);
  const src = illustrationPour(av, p, scene);
  return { mode, scene, illustrationDe: src !== scene ? src : undefined };
}
