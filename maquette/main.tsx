import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/style/jetons.css';
import { Cadre } from '../src/ecrans/mj/Cadre';
import { useMagasin } from '../src/etat/magasin';
import { Aventure } from '../src/modele/pack';
import { creerPartie } from '../src/services/partie';
import { commencerCombat, ouvrirPreparation, majCombattant } from '../src/services/combat';

const att = (nom: string, degats: string, detail: string, genre: string, portee: string) => ({ nom, texte: '', attaque: { toucher: '+4', degats, detail, genre, portee } });
const cc = 'Corps à corps', dist = 'À distance';
const av = Aventure.parse({
  format: 1, id: 'maquette', version: '1', titre: 'Maquette des dés', introduction: [],
  chapitres: [{ id: 'c', numero: 1, titre: 'Essai', description: '' }],
  cartes: [{ id: 'k', titre: 'Clairière', usage: 'zones', largeur: 640, hauteur: 520, taillecase: 40 }],
  scenes: [{ id: 's', chapitre: 'c', titre: 'Clairière', carte: 'k', zone: [[0, 0], [640, 0], [640, 520], [0, 520]],
    positionsGroupe: [[260, 340], [340, 380], [220, 420], [420, 420]],
    creatures: [
      { monstre: 'gobelin', nombre: 2, noms: ['Grikk', 'Snag'], armes: ['Cimeterre', 'Arc court'], positions: [[260, 300], [420, 60]] },
      { monstre: 'ogre', nombre: 1, noms: ['Borgan'], positions: [[380, 340]] }, { monstre: 'loup', nombre: 1, positions: [[180, 420]] }] }],
  pnj: [], quetes: [], evenements: [], objets: [],
  monstres: [
    { id: 'gobelin', nom: 'Gobelin', type: 'Humanoïde', ca: 15, caNote: 'cuir, bouclier', pv: 7, vitesse: '9 m', carac: [8, 14, 10, 10, 8, 8], fp: '1/4', px: 50, actions: [att('Cimeterre', '5', '(1d6+2) tranchants', cc, '1,50 m'), att('Arc court', '5', '(1d6+2) perforants', dist, '24 / 96 m')] },
    { id: 'ogre', nom: 'Brute', type: 'Humanoïde', ca: 16, pv: 27, vitesse: '9 m', carac: [15, 14, 13, 8, 11, 9], fp: '1', px: 200, actions: [att('Morgenstern', '11', '(2d8+2) perforants', cc, '1,50 m'), att('Javeline', '9', '(2d6+2) perforants', cc, '1,50 m'), att('Javeline lancée', '5', '(1d6+2) perforants', dist, '9 / 36 m')] },
    { id: 'loup', nom: 'Loup', type: 'Bête', ca: 13, pv: 11, vitesse: '12 m', carac: [12, 15, 12, 3, 12, 6], fp: '1/4', px: 50, actions: [att('Morsure', '7', '(2d4+2) perforants · Force DD 11 ou à terre', cc, '1,50 m')] },
  ],
});
function depart() {
  let p = creerPartie(av, 'Essai');
  p.personnages = ([['Thorin', 'Guerrier', 'Nain', 12, 18], ['Lia', 'Magicienne', 'Elfe', 8, 12], ['Pip', 'Roublard', 'Halfelin', 9, 14], ['Maëlle', 'Clerc', 'Humaine', 10, 16]] as const)
    .map(([nom, classe, race, pvMax, ca], i) => ({ id: `p${i}`, joueurId: '', nom, classe, race, pvMax, ca, perception: 11, niveau: 1, objectif: '', notes: '' }));
  p = ouvrirPreparation(av, p, 's');
  const init: Record<string, number> = { G1: 19, Lia: 17, G2: 15, Thorin: 14, B1: 12, Pip: 10, L1: 8, 'Maëlle': 5 };
  const vise: Record<string, string> = { G1: 'p0', G2: 'p1', B1: 'p1', L1: 'p2' };
  let c = p.combat!;
  for (const x of c.combattants) c = majCombattant(c, x.id, { init: init[x.nom] ?? 1, cache: x.nom === 'G2', cible: vise[x.nom] && `c-${vise[x.nom]}` });
  return { ...p, combat: commencerCombat(c) };
}
useMagasin.setState({ pret: true, aventure: av, aventures: [av], partie: depart(), page: 'combat' });

// Pour juger l'or et le rouge sans attendre la chance : force les d20 du prochain clic.
let force = 0;
const hasard = Math.random;
addEventListener('click', (e) => {
  const b = (e.target as Element).closest?.('.combat-jet .btn.or');
  if (!b || !force || !/d20$/.test(b.textContent ?? '')) return;
  Math.random = () => (force - 0.5) / 20;
  setTimeout(() => { Math.random = hasard; });
}, true);

function Essai({ zero }: { zero: () => void }) {
  const [f, setF] = useState(0);
  return (
    <div style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 40, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: 'var(--surface)', border: '1px dashed var(--bordure-ctrl)', borderRadius: 14 }}>
      <span className="petit doux">Pour la maquette seulement, le d20 donne</span>
      <div className="segment">{([[0, 'au hasard'], [1, '1'], [20, '20']] as const).map(([v, t]) => <button key={v} aria-pressed={f === v} onClick={() => { force = v; setF(v); }}>{t}</button>)}</div>
      <button className="btn petit" onClick={() => { useMagasin.setState({ partie: depart(), page: 'combat' }); zero(); }}>Tout remettre à zéro</button>
    </div>
  );
}
function Maquette() {
  const [n, setN] = useState(0);
  return <><Cadre key={n} /><Essai zero={() => setN(n + 1)} /></>;
}
createRoot(document.getElementById('racine')!).render(<Maquette />);
