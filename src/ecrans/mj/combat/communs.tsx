// Petits éléments partagés par la liste, les fiches et la préparation du combat.
import { deplacerHabitant, estCompagnon, etiquetteDuPion, habitantsDe, nomDuPion, nomSousPion, nomVu, visageDe, visageDuPion, type Habitant } from '../../../services/habitants';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { carteDejaAffichee, centrerZone, ecranPour, estRevelee, memeCarte, quartierDevoile, revelerScene, montrerPassage, passagesDe, secretsConnus, zoneDevoilee, zonesVoisines } from '../../../services/partie';
import { useTaille } from '../../../composants/useTaille';
import { Fenetre } from '../../../composants/Fenetre';
import { CarteZones, cadrer } from '../../../composants/CarteZones';
import { useImage, useImages } from '../../../etat/images';
import { adversaires, ajouterCreature, ajouterPersonnage, dansZone, decorsDe, deplacerDecor, devoilerCarte, etatsDuPion, lettreDe, libelle, majCombattant, profilDe, rendreHostile, surLaCarte } from '../../../services/combat';
import { ciblesNettes, geneur, rayon as rayonMetres, tirDe } from '../../../services/tir';
import { faireVenir, poserEnnemi, retirerDeLaCarte } from '../../../services/ennemis';
import { deplacerPion, entrerEtape, ouvrirPlateau } from '../../../services/exploration';
import { usePointeurCarte } from './usePointeurCarte';
import { graduations } from '../../../services/cases';
import { cadreDeVue, glisser, vueDuCadre, zoomer, type VueCarte } from '../../../services/vueCarte';
import type { Point } from '../../../modele/pack';
import type { BilanCombat, Combat, Combattant } from '../../../modele/partie';

export const COULEUR = { pj: 'var(--soin)', monstre: 'var(--danger)', pnj: 'var(--alerte)' };

/** Modifie le combat en cours. */
export function majCombat(f: (c: Combat) => Combat) {
  useMagasin.getState().maj((_, p) => (p.combat ? { ...p, combat: f(p.combat) } : p));
}

/** « 3 monstres tués · 150 PX remportés » */
export function resumeBilan({ tues, assommes, enfuis, calmes, px }: BilanCombat): string {
  return [tues === undefined ? '' : tues === 0 ? 'aucun monstre tué' : `${tues} monstre${tues > 1 ? 's' : ''} tué${tues > 1 ? 's' : ''}`, assommes ? `${assommes} assommé${assommes > 1 ? 's' : ''}` : '', enfuis?.length ? `${enfuis.length} enfui${enfuis.length > 1 ? 's' : ''}` : '', calmes ? `${calmes} calmé${calmes > 1 ? 's' : ''}` : '', `${px} PX remportés`].filter(Boolean).join(' · ');
}

export const RENFORTS = 'De nouveaux ennemis arrivent : le combat reprend là où il s’est arrêté, les morts restent morts';
export const REPRENDRE = 'Les ennemis sont là où ils étaient, avec leurs PV ; les morts restent morts';
export const HOSTILE = 'Il redevient une menace. Ses PX, s’ils sont déjà donnés, ne le seront pas une deuxième fois';

export const chiffres = (s: string) => s.replace(/\D/g, '').slice(0, 3);

export function couleurPv(c: Combattant): string {
  const r = c.pv / c.pvMax;
  return r > 0.5 ? 'var(--soin)' : r > 0.25 ? 'var(--alerte)' : 'var(--danger)';
}

export function Oeil({ cache }: { cache: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{cache && <path d="M3 3l18 18" />}
    </svg>
  );
}

export function Viseur() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5" /><circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function BoutonOeil({ c, texte, basculer }: { c: Combattant; texte: boolean; basculer: () => void }) {
  const etat = c.cache ? 'Caché' : 'Visible';
  return (
    <button type="button" className={`oeil ${c.cache ? 'cache' : ''}`} aria-pressed={c.cache} aria-label={`${c.nom} : ${etat.toLowerCase()}`}
      title={c.cache ? 'Caché : cliquer pour le rendre visible' : 'Visible : cliquer pour le cacher'}
      onClick={(e) => { e.stopPropagation(); basculer(); }}><Oeil cache={c.cache} />{texte && etat}</button>
  );
}

export function FenetreAjout({ fermer }: { fermer: () => void }) {
  const { aventure, partie, maj } = useMagasin();
  const monstres = aventure?.monstres ?? [];
  const combat = partie?.combat;
  const absents = (partie?.personnages ?? []).filter((pj) => !combat?.combattants.some((x) => x.camp === 'pj' && x.ref === pj.id));
  const [id, setId] = useState(monstres[0]?.id ?? '');
  const pj = absents.find((x) => x.id === id);
  return (
    <Fenetre titre="Ajouter au combat" action="Ajouter" bloquee={!id} fermer={fermer} valider={() => {
      const m = monstres.find((x) => x.id === id);
      // Son initiative se saisit ensuite dans la liste.
      if (pj) maj((av, p) => ajouterPersonnage(av, p, pj, 0));
      else if (m) maj((av, p) => {
        const pas = av.cartes.find((k) => k.id === av.scenes.find((s) => s.id === p.combat?.scene)?.carte)?.taillecase;
        return p.combat ? { ...p, combat: ajouterCreature(p.combat, m, `c-${m.id}-${Date.now()}`, undefined, pas, lettreDe(av, m), surLaCarte(av, p, p.combat.scene).map((e) => e.pion.court)) } : p;
      });
      fermer();
    }}>
      <label><span className="lab">Qui rejoint le combat ?</span>
        <select className="champ" value={id} onChange={(e) => setId(e.target.value)}>
          {absents.length > 0 && <optgroup label="Personnages">{absents.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</optgroup>}
          <optgroup label="Créatures">{monstres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</optgroup>
        </select></label>
      <p className="petit doux">{pj ? 'Ses PV et sa CA viennent de sa fiche. Son pion arrive à côté du groupe. Saisis ensuite son initiative dans la liste.'
        : 'Une créature arrive cachée, avec l’initiative de celles du même type déjà présentes. Pour un nouveau joueur, crée d’abord son personnage dans l’écran Joueurs : il apparaîtra ici.'}</p>
    </Fenetre>
  );
}

/** Seule façon de définir une cible : la liste s'ouvre sur les adversaires, puis les alliés (pour un soin, par exemple). */
export function ChoixCible({ c, combat }: { c: Combattant; combat: Combat }) {
  const autres = combat.combattants.filter((x) => x.id !== c.id && (x.pv > 0 || x.camp === 'pj' || x.id === c.cible));
  const options = (l: Combattant[]) => l.map((x) => <option key={x.id} value={x.id}>{libelle(x)}</option>);
  return (
    <select className={`champ choix-cible ${c.cible ? '' : 'a-definir'}`} aria-label={`Cible de ${c.nom}`} value={c.cible ?? ''}
      onChange={(e) => { const cible = e.target.value || undefined; majCombat((k) => majCombattant(k, c.id, { cible })); }}>
      <option value="">{c.cible ? 'Aucune cible' : 'Définir une cible'}</option>
      <optgroup label="Adversaires">{options(autres.filter((x) => adversaires(c, x)))}</optgroup>
      <optgroup label="Alliés">{options(autres.filter((x) => !adversaires(c, x)))}</optgroup>
    </select>
  );
}

/** Ramène à l'étape du combat. Rien n'est perdu : le combat ou sa préparation reste comme il est. */
export function RetourStoryboard({ scene, titre }: { scene: string; titre: string }) {
  const { maj, aller } = useMagasin();
  return <button type="button" className="btn" title={titre} onClick={() => { maj((_, p) => ({ ...p, sceneCourante: scene })); aller('storyboard'); }}>Retour au storyboard</button>;
}

/** Mène à l'écran du plateau : dévoiler ou recacher des zones, sans rien changer au combat ni à l'écran des joueurs.
 * `etape` : depuis le storyboard, un combat en cours s'ouvre directement, et des ennemis présents mènent droit à la préparation. */
export function OuvrirPlateau({ scene, or, etape, libelle = 'Ouvrir le plateau', titre = 'Voir toute la carte, dévoiler ou recacher ses zones. Rien ne s’affiche chez les joueurs.' }: { scene: string; or?: boolean; etape?: boolean; libelle?: string; titre?: string }) {
  const { aventure, maj, aller } = useMagasin();
  if (!aventure || !memeCarte(aventure, scene, scene)) return null;
  return <button type="button" className={`btn ${or ? 'or' : ''}`} title={titre}
    onClick={() => {
      maj((av, p) => (etape ? entrerEtape : ouvrirPlateau)(av, p, scene));
      const c = useMagasin.getState().partie?.combat;
      aller(etape && c && (c.preparation ? c.scene === scene : !c.termine) ? 'combat' : 'plateau');
    }}>{libelle}</button>;
}

/** Plateau du MJ : tous les pions, les cachés en pointillé. Rien si la scène n'a pas de carte.
 * Molette pour zoomer, bouton droit pour déplacer la carte : l'écran des joueurs garde son propre cadrage. Barre d'espace : pointeur chez les joueurs. */
export function Plateau({ combat, actif, selection, choisir, exploration, ouvrirZone, ouvrirNumero, habitants: donnes, habitantChoisi, choisirHabitant }: {
  /** PNJ à leur place : ceux du village, sinon les compagnons du groupe. */
  habitants?: Habitant[]; habitantChoisi?: string; choisirHabitant?: (id: string) => void;
  combat: Combat; actif?: string; selection?: string; choisir?: (id: string) => void;
  /** Écran du plateau : toute la carte, zones numérotées, et où ranger un pion déplacé. */
  exploration?: (id: string, x: number, y: number) => void;
  /** Village : un clic sur un quartier ouvre son étape. */
  ouvrirZone?: (id: string) => void;
  /** Donjon : un clic sur le numéro d'une zone ouvre sa fiche. */
  ouvrirNumero?: (id: string) => void;
}) {
  const { aventure, partie, maj, formeJoueurs } = useMagasin();
  const scene = aventure?.scenes.find((s) => s.id === combat.scene);
  const habitants = donnes ?? (aventure && partie ? habitantsDe(aventure, partie, combat.scene) : []);
  const zones = aventure ? zonesVoisines(aventure, combat.scene) : [];
  const affichee = !!aventure && !!partie && carteDejaAffichee(aventure, partie, combat.scene) && (zones.length > 0 || estRevelee(partie, combat.scene));
  const carte = aventure?.cartes.find((c) => c.id === scene?.carte);
  const image = useImage(aventure?.id, carte?.image);
  const racine = useRef<HTMLDivElement>(null);
  const [large, haut] = useTaille(racine, !!carte);
  const [choisi, setChoisi] = useState<string>();
  // Les autres ennemis de la carte : à placer avant le combat, à faire venir pendant.
  const attente = aventure && partie ? surLaCarte(aventure, partie, combat.scene).filter((e) => !estCompagnon(partie, e.pion)) : [];
  const [autre, setAutre] = useState<string>();
  const ailleurs = attente.find((e) => e.pion.id === autre);
  const enJeu = !combat.termine;
  // Zone que quitte l'ennemi en cours de glissement.
  const venuDe = useRef<string | null>(null);
  const decors = aventure && partie ? decorsDe(aventure, partie, scene?.id) : [];
  const secrets = carte && partie ? secretsConnus(partie, carte) : [];
  const passages = carte && partie ? passagesDe(partie, carte) : [];
  const passage = passages.find((s) => s.id === choisi);
  const urls = useImages(aventure?.id, [...decors, ...secrets, ...passages].map((d) => d.image));
  // Un compagnon hors combat n'a que son visage, à côté du groupe : le pion d'un combat terminé ne le double pas.
  const enScene = combat.combattants.filter((c) => !(combat.termine && partie && estCompagnon(partie, c)));
  const visages = useImages(aventure?.id, [...habitants.map((h) => visageDe(aventure!, h.pnj)), ...[...attente.map((e) => e.pion), ...enScene].map((c) => visageDuPion(aventure!, c, partie ?? undefined))].flatMap((v) => v?.image ?? []));
  const visage = (c: Combattant) => { const v = aventure && visageDuPion(aventure, c, partie ?? undefined); return v ? { url: visages[v.image ?? ''], cadrage: v.cadrage } : {}; };
  // Vue choisie par le MJ ; sans elle, le cadrage automatique suit les pions.
  const [vue, setVue] = useState<VueCarte>();
  const prise = useRef<{ x: number; y: number; vue: VueCarte } | null>(null);
  const [enMain, setEnMain] = useState(false);
  const points = [...combat.combattants.map((c) => [c.x, c.y] as Point), ...decors.map((d) => [d.x, d.y] as Point)];
  // Une carte illustrée se voit en entier ; si elle a plusieurs salles, on montre celle du combat.
  const auto = carte?.village ? cadrer(zones.map((s) => s.zone!), carte.taillecase / 2, large / haut) : !carte || exploration ? undefined : !image ? cadrer([points], carte.taillecase * 4, large / haut)
    : scene?.zone ? cadrer([scene.zone, points], carte.taillecase, large / haut) : undefined;
  const depart = carte && vueDuCadre(auto, carte, [large, haut]);
  // La molette doit être écoutée directement pour empêcher le défilement de la page.
  const surMolette = useRef<(e: WheelEvent) => void>(() => {});
  useEffect(() => {
    surMolette.current = (e) => {
      e.preventDefault();
      if (!carte || !depart || e.buttons !== 0) return;
      const { left, top } = e.currentTarget instanceof Element ? e.currentTarget.getBoundingClientRect() : { left: 0, top: 0 };
      const pixels = Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode === 1 ? 33 : 1)));
      const curseur: [number, number] = [e.clientX - left, e.clientY - top];
      setVue((v) => zoomer(v ?? depart, Math.exp(-pixels / 500), curseur, [large, haut], carte, depart));
    };
  });
  useEffect(() => {
    const el = racine.current;
    if (!el) return;
    const ecouter = (e: WheelEvent) => surMolette.current(e);
    el.addEventListener('wheel', ecouter, { passive: false });
    return () => el.removeEventListener('wheel', ecouter);
  }, [carte?.id]);
  const pointeur = usePointeurCarte(racine, affichee, vue);
  if (!aventure || !carte || !depart) return null;
  const echelle = (vue ?? depart).echelle;
  const cadre = vue ? cadreDeVue(vue, [large, haut]) : auto;
  // Le combattant sélectionné tire à distance : sa portée normale, et les ennemis qu'il vise sans désavantage.
  const tireur = combat.combattants.find((c) => c.id === selection && c.pv > 0 && !combat.termine);
  const tir = tireur && tirDe(aventure, partie?.personnages ?? [], tireur);
  const proche = tireur && tir && geneur(combat, tireur, carte);
  const nettes = tireur && tir ? ciblesNettes(combat, tireur, tir, carte) : [];
  const reposer = () => { prise.current = null; setEnMain(false); };
  // Un pion garde au moins 11 points de rayon à l'écran, pour que son code se lise.
  const rayon = Math.max(carte.taillecase * (image ? 0.48 : 0.42), 11 / echelle);
  const decor = decors.find((d) => d.id === choisi);
  // En combat : la zone du combat, à dévoiler ou recacher, et les autres zones encore cachées où il y a des pions.
  const aDevoiler = exploration ? [] : zones.filter((s) => s.id === combat.scene || (!!partie && !zoneDevoilee(partie, s.id) && combat.combattants.some((c) => dansZone([c.x, c.y], s.zone!))));
  // Zone agrandie chez les joueurs, et personnages qu'ils n'y voient plus.
  const centree = affichee ? zones.find((z) => z.id === partie?.ecran.centre && quartierDevoile(aventure, partie!, z.id)) : undefined;
  const cadreCentre = centree && cadrer([centree.zone!], carte.taillecase, formeJoueurs);
  const horsCadre = cadreCentre ? combat.combattants.filter((k) => k.camp === 'pj' && (k.x < cadreCentre[0] || k.y < cadreCentre[1] || k.x > cadreCentre[0] + cadreCentre[2] || k.y > cadreCentre[1] + cadreCentre[3])) : [];
  const { bord } = graduations(carte, cadre, [large, haut], 1);
  const coins = { '--carte-gauche': `${bord.gauche}px`, '--carte-droite': `${large - bord.droite}px`, '--carte-haut': `${bord.haut}px`, '--carte-bas': `${haut - bord.bas}px` } as CSSProperties;
  const tourner = (de: number) => { if (decor) maj((_, p) => deplacerDecor(p, combat.scene, decor.id, { x: decor.x, y: decor.y, angle: (decor.angle + de + 360) % 360 })); };
  return (
    <section className={`combat-plateau ${enMain ? 'en-main' : ''}`} style={coins}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 2) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        prise.current = { x: e.clientX, y: e.clientY, vue: vue ?? depart };
        setEnMain(true);
      }}
      onPointerMove={(e) => {
        const p = prise.current;
        if (!p) return;
        if (!(e.buttons & 2)) { reposer(); return; }
        if (e.clientX !== p.x || e.clientY !== p.y) setVue(glisser(p.vue, e.clientX - p.x, e.clientY - p.y, carte));
      }}
      onPointerUp={reposer} onPointerCancel={reposer}
      title={`${carte.village ? '' : `1 case = ${String(carte.caseMetres ?? 1.5).replace('.', ',')} m. `}Glisser un pion pour le déplacer${choisir ? ', cliquer pour voir sa fiche' : ''}. Molette : zoomer. Bouton droit : déplacer la carte. Barre d’espace : montrer ton pointeur aux joueurs.`}>
      <div ref={racine} className={`plateau-carte ${pointeur.montre ? 'pointe' : ''}`} {...pointeur.suivi}>
      <CarteZones carte={carte} label="Plateau de combat" grille={!carte.village} reperes={carte.village ? undefined : { taille: [large, haut] }} surZone={ouvrirZone} surNumero={ouvrirNumero} imageCarte={image} rayonPion={rayon} cadre={cadre}
        zones={zones.map((s) => ({ id: s.id, points: s.zone!, etat: carte.village && s.id === combat.scene ? 'courante' as const : 'revelee' as const, ...(carte.village && { nom: s.titre, etiquette: s.etiquette }), numero: s.numero, voilee: !!aventure && !!partie && !quartierDevoile(aventure, partie, s.id) }))} numeros={!!exploration && !carte.village}
        pions={[...attente.map(({ pion: c }) => ({ id: c.id, court: c.court, camp: c.camp, x: c.x, y: c.y, ko: false, etats: etatsDuPion(c), cache: true, attente: enJeu, choisi: c.id === autre, ...visage(c) })), ...enScene.map((c) => ({ id: c.id, court: c.court, nom: partie ? nomDuPion(aventure, partie, c) : undefined, etiquette: partie ? etiquetteDuPion(aventure, partie, c, true) : undefined, camp: c.camp, x: c.x, y: c.y, ko: c.pv === 0, assomme: c.pv === 0 && c.assomme, etats: etatsDuPion(c), cache: c.cache, actif: c.id === actif, choisi: c.id === selection, visable: nettes.includes(c.id), ...visage(c) }))]}
        visages={habitants.map((h) => ({ id: h.pnj.id, x: h.x, y: h.y, url: visages[visageDe(aventure, h.pnj).image ?? ''], initiales: h.pnj.nom[0], cadrage: visageDe(aventure, h.pnj).cadrage, compagnon: h.compagnon, etiquette: partie ? etiquetteDuPion(aventure, partie, { camp: 'pnj', pnj: h.pnj.id }, true) : undefined, nom: h.compagnon ? undefined : carte.village ? nomSousPion(h.pnj) : partie ? nomVu(partie, h.pnj) : undefined, cache: !h.montre || h.dansLOmbre, choisi: h.pnj.id === habitantChoisi,
          couleur: { allie: '#6FCF97', hostile: '#F2867E', rencontre: '#D4B26A' }[partie?.pnj[h.pnj.id]?.statut as 'allie'] ?? '#A7A2B5' }))}
        portee={tireur && tir ? { x: tireur.x, y: tireur.y, r: rayonMetres(tir.normale, carte), genee: !!proche } : undefined}
        liens={combat.combattants.filter((c) => c.cible && (c.pv > 0 || c.camp === 'pj')).map((c) => [c.id, c.cible!] as [string, string])}
        deplacer={(id, x, y) => {
          if (habitants.some((h) => h.pnj.id === id)) { maj((_, p) => deplacerHabitant(p, id, carte.id, x, y)); return; }
          const dehors = attente.find((e) => e.pion.id === id);
          if (dehors) { venuDe.current ??= dehors.ici; maj((av, p) => deplacerPion(av, p, combat.scene, id, x, y)); }
          else if (exploration) exploration(id, x, y);
          else majCombat((c) => majCombattant(c, id, { x, y }));
        }}
        poser={(id) => {
          const zone = venuDe.current;
          venuDe.current = null;
          if (zone && enJeu) maj((av, p) => poserEnnemi(av, p, id, zone));
        }}
        choisirPion={(id) => { if (habitants.some((h) => h.pnj.id === id)) { choisirHabitant?.(id); return; } setChoisi(undefined); const dehors = attente.some((e) => e.pion.id === id); setAutre(dehors && id !== autre ? id : undefined); if (!dehors) choisir?.(id); }}
        decors={decors.map((d) => ({ ...d, url: urls[d.image] }))} secrets={secrets.map((s) => ({ ...s, url: urls[s.image] }))} decorChoisi={choisi}
        passages={passages.map((s) => ({ ...s, url: urls[s.image], cache: !s.montre, choisi: s.id === choisi }))} choisirPassage={(id) => { setAutre(undefined); setChoisi(id === choisi ? undefined : id); }}
        deplacerDecor={(id, x, y) => { setAutre(undefined); setChoisi(id); maj((_, p) => deplacerDecor(p, combat.scene, id, { x, y, angle: decors.find((d) => d.id === id)?.angle ?? 0 })); }}
        choisirDecor={(id) => { setAutre(undefined); setChoisi(id === choisi ? undefined : id); }} />
      </div>
      <div className="plateau-haut">
        <button type="button" className="btn plateau-joueurs" aria-pressed={affichee} title={affichee ? 'Cliquer pour la retirer : les joueurs reverront l’illustration' : 'L’écran des joueurs montre autre chose : y mettre cette carte. Les cachés restent cachés.'}
          onClick={() => maj((av, p) => (affichee ? { ...p, ecran: ecranPour(av, p, 'illustration', combat.scene) }
            : { ...devoilerCarte(av, p, combat.scene), ecran: { mode: 'carte', scene: combat.scene } }))}>{affichee ? '✓ Affichée aux joueurs' : 'Afficher aux joueurs'}</button>
        {aDevoiler.map((s) => {
          const vueJoueurs = !!partie && zoneDevoilee(partie, s.id);
          return <button key={s.id} type="button" className={`btn plateau-devoiler ${vueJoueurs ? '' : 'cachee'}`} title={vueJoueurs ? 'Les joueurs voient cette zone sur leur carte' : 'Zone noire sur la carte des joueurs'}
            onClick={() => maj((_, p) => revelerScene(p, s.id, !vueJoueurs))}>{vueJoueurs ? 'Recacher' : 'Dévoiler'} la zone {s.numero}</button>;
        })}
        {!exploration && [...new Set([scene?.zone && scene.id, centree?.id])].map((id) => zones.find((z) => z.id === id)).map((z) => {
          if (!z) return null;
          const oui = z.id === centree?.id, pret = affichee && !!partie && quartierDevoile(aventure, partie, z.id);
          return <button key={`centre-${z.id}`} type="button" className="btn plateau-centrer" aria-pressed={oui} disabled={!pret}
            title={!affichee ? 'Affiche d’abord la carte aux joueurs' : !pret ? 'Dévoile d’abord cette zone' : oui ? 'Cliquer pour que les joueurs revoient toute la carte' : 'Agrandir cette zone sur l’écran des joueurs. Ta carte ne bouge pas.'}
            onClick={() => maj((_, p) => centrerZone(p, oui ? undefined : z.id))}><Viseur />{z.numero === undefined ? `${oui ? 'Centré' : 'Centrer'} : ${z.titre}` : oui ? `Zone ${z.numero} centrée` : `Centrer la zone ${z.numero}`}</button>;
        })}
        {horsCadre.length > 0 && <span className="plateau-hors" role="status" title="Les joueurs ne voient pas ces pions tant que la zone est centrée">Hors du cadre : {horsCadre.map((x) => x.nom).join(', ')}</span>}
        {pointeur.actif && <span className="plateau-pointeur" role="status">{pointeur.montre ? 'Les joueurs voient ton pointeur' : 'Pointeur prêt : affiche d’abord la carte aux joueurs'}</span>}
        {tireur && tir && (
          <span className={`plateau-tir ${proche ? 'genee' : ''}`} title={`Selon la distance et le contact seulement : les murs et les abris ne sont pas pris en compte. Au-delà de ${tir.normale} m, désavantage${tir.longue ? ` ; au-delà de ${tir.longue} m, tir impossible` : ''}.`}>
            <strong>{tir.arme}</strong> {proche ? `désavantage : ${proche.nom} est au contact` : `sans désavantage jusqu’à ${String(tir.normale).replace('.', ',')} m`}
          </span>
        )}
      </div>
      {vue && <button type="button" className="btn plateau-recentrer" title="Revenir au cadrage de départ" onClick={() => setVue(undefined)}>Recentrer</button>}
      {ailleurs && (
        <div className="plateau-decor" role="group" aria-label={`Ennemi ${ailleurs.pion.court}`}>
          <strong>{ailleurs.pion.court}</strong>
          <span>{[ailleurs.pion.nomPropre, profilDe(aventure, ailleurs.pion)?.nom].filter(Boolean).join(' · ')}{ailleurs.pion.pv < ailleurs.pion.pvMax && <span className="doux"> · {ailleurs.pion.pv} / {ailleurs.pion.pvMax} PV</span>}</span>
          {ailleurs.pion.calme && <button type="button" className="btn contour-or" title={HOSTILE} onClick={() => { maj((_, p) => rendreHostile(p, ailleurs.pion.id)); setAutre(undefined); }}>Redevient hostile</button>}
          {enJeu && !ailleurs.pion.calme && <button type="button" className="btn contour-or" title="Il entre dans l’initiative là où il est, caché aux joueurs" onClick={() => { maj((av, p) => faireVenir(av, p, [ailleurs.pion.id])); setAutre(undefined); }}>Faire venir au combat</button>}
          <button type="button" className="btn" title="Enfui, prisonnier… Il peut être remis depuis « Ouvrir le plateau »" onClick={() => { maj((_, p) => retirerDeLaCarte(p, ailleurs.pion.id)); setAutre(undefined); }}>Retirer de la carte</button>
          <button type="button" className="btn" onClick={() => setAutre(undefined)}>Fermer</button>
        </div>
      )}
      {passage && (
        <div className="plateau-decor" role="group" aria-label={passage.nom}>
          <strong>{passage.nom}</strong>
          <span className="doux">{passage.montre ? 'visible par les joueurs' : 'visible par toi seul'}</span>
          <button type="button" className={`btn ${passage.montre ? '' : 'contour-or'}`} title={passage.montre ? undefined : 'Dessiné sur leur carte, si une zone voisine est dévoilée'}
            onClick={() => maj((_, p) => montrerPassage(p, carte.id, passage.id, !passage.montre))}>{passage.montre ? 'Recacher' : 'Montrer aux joueurs'}</button>
          <button type="button" className="btn" onClick={() => setChoisi(undefined)}>Fermer</button>
        </div>
      )}
      {decor && (
        <div className="plateau-decor">
          <strong>{decor.nom}</strong>
          <button type="button" className="btn" aria-label={`Tourner vers la gauche : ${decor.nom}`} title="Tourner vers la gauche" onClick={() => tourner(-15)}>↺</button>
          <button type="button" className="btn" aria-label={`Tourner vers la droite : ${decor.nom}`} title="Tourner vers la droite" onClick={() => tourner(15)}>↻</button>
          <button type="button" className="btn" onClick={() => setChoisi(undefined)}>Fermer</button>
        </div>
      )}
    </section>
  );
}
