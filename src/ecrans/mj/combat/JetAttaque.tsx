// Dés d'une créature qui attaque : le d20 pour toucher, puis les dégâts, proposés dans la fiche de la cible. Le MJ seul les voit.
import { useEffect, useRef, useState } from 'react';
import type { AttaqueCombat } from '../../../services/combat';
import { ecrire, enCritique, formuleDe, lancerDegats, lancerToucher, modeSelon, signe, type JetDegats, type JetToucher, type ModeJet } from '../../../services/des';
import { De } from './De';

const DUREE = 900;
const MODES: [ModeJet, string][] = [['desavantage', 'Désav.'], ['normal', 'Normal'], ['avantage', 'Avantage']];

/** `proposer` : montant à mettre dans la fiche de la cible ; vide tant que les dégâts ne sont pas connus. */
export function JetAttaque({ arme, ca, effet, proposer, suivante, rate }: { arme: AttaqueCombat; ca: number; effet?: string; proposer: (montant: string | null) => void;
  /** Attaques multiples : numéro de celle d'après, et ce qui y mène quand celle-ci rate. */ suivante?: number; rate?: () => void }) {
  const [choix, setChoix] = useState<ModeJet>();
  const [toucher, setToucher] = useState<JetToucher>();
  const [degats, setDegats] = useState<JetDegats>();
  const [roule, setRoule] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Autre sélection, autre cible ou autre arme : le jet est oublié, son montant aussi.
  useEffect(() => () => { clearTimeout(minuterie.current); proposer(null); }, []);
  const mode = choix ?? modeSelon(effet);
  const rouler = (fin: () => void) => {
    const immobile = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRoule(!immobile);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => { setRoule(false); fin(); }, immobile ? 0 : DUREE);
  };
  const base = formuleDe(arme.detail);
  const formule = base && (toucher?.critique ? enCritique(base) : base);
  const attaquer = () => { setDegats(undefined); setToucher(lancerToucher(arme.toucher, ca, mode)); proposer(''); rouler(() => {}); };
  const blesser = () => {
    if (!formule) { proposer(arme.degats); return; }
    const j = lancerDegats(formule);
    setDegats(j); proposer(''); rouler(() => proposer(String(j.total)));
  };
  const recommencer = () => { clearTimeout(minuterie.current); setRoule(false); setToucher(undefined); setDegats(undefined); setChoix(undefined); proposer(null); };

  if (!toucher) return (
    <div className="combat-jet">
      <div className="segment" role="group" aria-label="Avantage ou désavantage" title={effet ?? 'L’app ne voit ni avantage ni désavantage'}>
        {MODES.map(([m, nom]) => <button key={m} type="button" aria-pressed={m === mode} onClick={() => setChoix(m)}>{nom}</button>)}
      </div>
      <span className="espace" />
      <button type="button" className="btn or" onClick={attaquer}>Lancer {mode === 'normal' ? 'le d20' : '2 d20'}</button>
    </div>
  );
  const ton = toucher.critique ? 'or' : toucher.echec ? 'rouge' : undefined;
  const suite = arme.detail.split(' · ')[1];
  return (
    <div className="combat-jet">
      {degats ? <>
        <span className={`des ${degats.des.length > 4 ? 'serres' : ''}`}>{degats.des.map((v, i) => <De key={`degats-${i}`} faces={degats.formule.faces} valeur={v} roule={roule} />)}</span>
        <span className="jet-texte" role="status">{!roule && <>
          <span><span className="doux">{signe(degats.formule.bonus)} =</span> <strong>{degats.total} dégâts</strong></span>
          <span className="petit doux" title={suite}>{suite ?? (toucher.critique ? `Critique : ${ecrire(degats.formule)}` : ecrire(degats.formule))}</span></>}</span>
      </> : <>
        <span className="des">{toucher.des.map((v, i) => <De key={i} faces={20} valeur={v} roule={roule} ecarte={i !== toucher.retenu} ton={ton} />)}</span>
        <span className="jet-texte" role="status">{!roule && <>
          <strong className={ton}>{toucher.critique ? 'Critique !' : toucher.echec ? 'Échec !' : toucher.touche ? 'Touché' : 'Raté'}</strong>
          <span className="petit doux">{toucher.des[toucher.retenu]} {signe(toucher.bonus)} = {toucher.total} contre {ca}</span></>}</span>
        {!roule && !toucher.touche && rate && <button type="button" className="btn or" onClick={rate}>{suivante ? `Attaque ${suivante}` : 'Terminé'}</button>}
        {!roule && toucher.touche && <button type="button" className="btn or" onClick={blesser}>{formule ? `Lancer ${ecrire(formule)}` : `${arme.degats} dégâts`}</button>}
      </>}
      {!roule && <button type="button" className="btn" title="Nouveau jet pour toucher" aria-label="Nouveau jet pour toucher" onClick={recommencer}>↻</button>}
    </div>
  );
}
