// Petits éléments partagés par la liste, les fiches et la préparation du combat.
import { useLayoutEffect, useRef, useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { revelerScene } from '../../../services/partie';
import { Fenetre } from '../../../composants/Fenetre';
import { CarteZones, borner, cadrer } from '../../../composants/CarteZones';
import { useImage, useImages } from '../../../etat/images';
import { adversaires, ajouterCreature, ajouterPersonnage, decorsDe, libelle, majCombattant, poserDecor } from '../../../services/combat';
import type { Point } from '../../../modele/pack';
import type { Combat, Combattant } from '../../../modele/partie';

export const COULEUR = { pj: 'var(--soin)', monstre: 'var(--danger)', pnj: 'var(--alerte)' };

/** Modifie le combat en cours. */
export function majCombat(f: (c: Combat) => Combat) {
  useMagasin.getState().maj((_, p) => (p.combat ? { ...p, combat: f(p.combat) } : p));
}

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
  const [init, setInit] = useState('');
  const pj = absents.find((x) => x.id === id);
  // Pendant la préparation, l'initiative se saisit directement dans la liste.
  const demander = !!pj && !combat?.preparation;
  return (
    <Fenetre titre="Ajouter au combat" action="Ajouter" bloquee={!id || (demander && init === '')} fermer={fermer} valider={() => {
      const m = monstres.find((x) => x.id === id);
      if (pj) maj((av, p) => ajouterPersonnage(av, p, pj, parseInt(init, 10) || 0));
      else if (m) majCombat((c) => ajouterCreature(c, m, `c-${m.id}-${Date.now()}`));
      fermer();
    }}>
      <label><span className="lab">Qui rejoint le combat ?</span>
        <select className="champ" value={id} onChange={(e) => setId(e.target.value)}>
          {absents.length > 0 && <optgroup label="Personnages">{absents.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</optgroup>}
          <optgroup label="Créatures">{monstres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</optgroup>
        </select></label>
      {demander && <label><span className="lab">Initiative</span><input className="champ" inputMode="numeric" value={init} onChange={(e) => setInit(chiffres(e.target.value))} /></label>}
      <p className="petit doux">{pj ? 'Ses PV et sa CA viennent de sa fiche. Son pion arrive à côté du groupe.'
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

/** Révèle d'un coup les créatures encore cachées (fin d'une embuscade, porte ouverte…). */
export function BoutonMontrerTout({ combat }: { combat: Combat }) {
  const caches = combat.combattants.filter((c) => c.cache && c.camp !== 'pj' && c.pv > 0).length;
  if (caches === 0) return null;
  return (
    <button type="button" className="btn" title="Les faire apparaître sur l’écran des joueurs"
      onClick={() => majCombat((k) => ({ ...k, combattants: k.combattants.map((c) => (c.camp === 'pj' ? c : { ...c, cache: false })) }))}>Montrer les cachés ({caches})</button>
  );
}

/** Taille affichée d'un élément, suivie quand la fenêtre ou la disposition change. */
function useTaille(ref: React.RefObject<HTMLElement | null>, present: boolean): [number, number] {
  const [taille, setTaille] = useState<[number, number]>([600, 400]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mesurer = () => { if (el.clientWidth && el.clientHeight) setTaille([el.clientWidth, el.clientHeight]); };
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, [ref, present]);
  return taille;
}

/** Plateau du MJ : tous les pions, les cachés en pointillé. Rien si la scène n'a pas de carte. */
export function Plateau({ combat, actif, selection, choisir, grand = false, agrandir }: {
  combat: Combat; actif?: string; selection?: string; choisir?: (id: string) => void; grand?: boolean; agrandir?: () => void;
}) {
  const { aventure, partie, maj } = useMagasin();
  const scene = aventure?.scenes.find((s) => s.id === combat.scene);
  const affichee = partie?.ecran.mode === 'carte' && (partie.ecran.scene ?? partie.sceneCourante) === combat.scene && !!partie.scenes[combat.scene]?.revelee;
  const carte = aventure?.cartes.find((c) => c.id === scene?.carte);
  const image = useImage(aventure?.id, carte?.image);
  const racine = useRef<HTMLElement>(null);
  const [large, haut] = useTaille(racine, !!carte);
  const [choisi, setChoisi] = useState<string>();
  const decors = aventure && partie ? decorsDe(aventure, partie, scene?.id) : [];
  const urls = useImages(aventure?.id, decors.map((d) => d.image));
  if (!aventure || !carte) return null;
  const points = [...combat.combattants.map((c) => [c.x, c.y] as Point), ...decors.map((d) => [d.x, d.y] as Point)];
  const autour = cadrer([points], carte.taillecase * (grand ? 4 : 2), large / haut);
  // Agrandie, une carte illustrée se voit en entier ; si elle a plusieurs salles, on montre celle du combat.
  const cadre = !image ? autour : !grand ? borner(autour, carte)
    : scene?.zone ? cadrer([scene.zone, points], carte.taillecase, large / haut) : undefined;
  const echelle = Math.min(large / (cadre?.[2] ?? carte.largeur), haut / (cadre?.[3] ?? carte.hauteur));
  // Un pion garde au moins 11 points de rayon à l'écran, pour que son code se lise.
  const rayon = Math.max(carte.taillecase * (image ? 0.48 : 0.42), 11 / echelle);
  const decor = decors.find((d) => d.id === choisi);
  const tourner = (de: number) => { if (decor) majCombat((c) => poserDecor(c, decor.id, { x: decor.x, y: decor.y, angle: (decor.angle + de + 360) % 360 })); };
  return (
    <section ref={racine} className="combat-plateau" title={`1 case = ${String(carte.caseMetres ?? 1.5).replace('.', ',')} m. Glisser un pion pour le déplacer${choisir ? ', cliquer pour voir sa fiche' : ''}.`}>
      <CarteZones carte={carte} label="Plateau de combat" grille imageCarte={image} rayonPion={rayon} cadre={cadre}
        zones={aventure.scenes.filter((s) => s.carte === carte.id && s.zone).map((s) => ({ id: s.id, points: s.zone!, etat: 'revelee' as const }))}
        pions={combat.combattants.map((c) => ({ id: c.id, court: c.court, camp: c.camp, x: c.x, y: c.y, ko: c.pv === 0, cache: c.cache, actif: c.id === actif, choisi: c.id === selection }))}
        liens={combat.combattants.filter((c) => c.cible && (c.pv > 0 || c.camp === 'pj')).map((c) => [c.id, c.cible!] as [string, string])}
        deplacer={(id, x, y) => majCombat((c) => majCombattant(c, id, { x, y }))}
        choisirPion={(id) => { setChoisi(undefined); choisir?.(id); }}
        decors={decors.map((d) => ({ ...d, url: urls[d.image] }))} decorChoisi={choisi}
        deplacerDecor={(id, x, y) => { setChoisi(id); majCombat((c) => poserDecor(c, id, { x, y, angle: decors.find((d) => d.id === id)?.angle ?? 0 })); }}
        choisirDecor={(id) => setChoisi(id === choisi ? undefined : id)} />
      <button type="button" className="btn plateau-joueurs" disabled={affichee} title={affichee ? 'L’écran des joueurs montre cette carte' : 'L’écran des joueurs montre autre chose : y mettre cette carte. Les cachés restent cachés.'}
        onClick={() => maj((_, p) => ({ ...revelerScene(p, combat.scene, true), ecran: { mode: 'carte', scene: combat.scene } }))}>{affichee ? '✓ Affichée aux joueurs' : 'Afficher aux joueurs'}</button>
      {agrandir && <button type="button" className="btn plateau-taille" onClick={agrandir}>{grand ? 'Réduire la carte' : 'Agrandir la carte'}</button>}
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
