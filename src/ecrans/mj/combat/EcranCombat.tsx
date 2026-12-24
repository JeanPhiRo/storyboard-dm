// Suivi de combat : initiative, PV, états, plateau léger (positions et « qui affronte qui »).
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { CarteZones, cadrer } from '../../../composants/CarteZones';
import type { Combat, Combattant } from '../../../modele/partie';
import {
  basculerEtat, ETATS, fixerInitiative, majCombattant, modifierPv, preparerCombat, propositionPx, terminerCombat, tourSuivant, trier,
} from '../../../services/combat';
import { passerEnCours, revelerScene } from '../../../services/partie';
import { ProfilMonstre } from '../bestiaire/EcranBestiaire';
import { jouerMusique } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import { Fenetre } from '../../../composants/Fenetre';

/** Fin de combat : l'app propose les PX des monstres vaincus, partagés entre les personnages ; le MJ corrige
 * les monstres comptés (un fuyard ou un prisonnier peut compter), le nombre de personnages ou le montant. */
function FenetreFinCombat({ fermer, valider }: { fermer: () => void; valider: (choix: { comptes: number; parPj: number }) => void }) {
  const { aventure, partie } = useMagasin();
  const prop = propositionPx(aventure!, partie!);
  const [coches, setCoches] = useState(() => new Set(prop.monstres.filter((m) => m.vaincu).map((m) => m.id)));
  const [nbPj, setNbPj] = useState(String(prop.nbPj));
  const [force, setForce] = useState<string | null>(null);
  const total = prop.monstres.filter((m) => coches.has(m.id)).reduce((t, m) => t + m.px, 0);
  const n = Math.max(1, parseInt(nbPj, 10) || 1);
  // Combat relancé sur la même scène : on ne propose que la différence avec les PX déjà donnés.
  const calcule = prop.jalons ? 0 : Math.max(0, Math.floor(total / n) - prop.deja);
  const parPj = force !== null ? parseInt(force, 10) || 0 : calcule;
  const basculer = (id: string) => { const c = new Set(coches); if (c.has(id)) c.delete(id); else c.add(id); setCoches(c); setForce(null); };
  return (
    <Fenetre titre="Terminer le combat" action={parPj > 0 ? `Terminer et donner ${parPj} PX` : 'Terminer sans PX'} fermer={fermer}
      valider={() => valider({ comptes: coches.size, parPj })}>
      <div className="lab">Monstres comptés</div>
      <div className="fin-combat-liste">
        {prop.monstres.map((m) => (
          <label key={m.id} className="coche">
            <input type="checkbox" checked={coches.has(m.id)} onChange={() => basculer(m.id)} />
            <span>{m.nom} <span className="doux">· {m.px} PX{m.vaincu ? '' : ' · encore debout (fuite, reddition ?)'}</span></span>
          </label>
        ))}
      </div>
      <div className="fin-combat-ligne">
        <span>{total} PX à partager entre</span>
        <input className="champ" style={{ width: 64 }} inputMode="numeric" aria-label="Nombre de personnages" value={nbPj}
          onChange={(e) => { setNbPj(e.target.value.replace(/\D/g, '')); setForce(null); }} />
        <span>personnages</span>
      </div>
      <div className="fin-combat-ligne">
        <span>PX par personnage</span>
        <input className="champ" style={{ width: 80 }} inputMode="numeric" value={force ?? String(calcule)} aria-label="PX par personnage" onChange={(e) => setForce(e.target.value.replace(/\D/g, ''))} />
      </div>
      {prop.jalons && <p className="petit doux" style={{ margin: 0 }}>Ce chapitre donne les PX aux étapes de l’histoire : aucun PX proposé pour les monstres.</p>}
      {prop.deja > 0 && <p className="petit" style={{ margin: 0, color: 'var(--alerte)' }}>Déjà donnés pour ce combat : {prop.deja} PX par personnage. Ils sont déduits de la proposition.</p>}
    </Fenetre>
  );
}

const COULEUR = { pj: 'var(--soin)', monstre: 'var(--danger)', pnj: 'var(--alerte)' };

export function EcranCombat() {
  const { aventure, partie, maj, aller } = useMagasin();
  const [sel, setSel] = useState<string | null>(null);
  const [montant, setMontant] = useState('1');
  const [ajout, setAjout] = useState('');
  const [fin, setFin] = useState(false);
  if (!aventure || !partie) return null;
  const combat = partie.combat;

  if (!combat) {
    const scenes = aventure.scenes.filter((s) => s.creatures.length > 0);
    return (
      <main className="principal">
        <h1 className="t">Combat</h1>
        <p className="doux" style={{ margin: 0 }}>Aucun combat en cours. Lance-le depuis la scène, ou choisis-la ici.</p>
        <div className="grille2">
          {scenes.map((s) => (
            <button key={s.id} className="carte" style={{ textAlign: 'left' }} onClick={() => maj((av, p) => {
              const p2 = passerEnCours(av, revelerScene(p, s.id, true), s.id);
              return { ...p2, sceneCourante: s.id, combat: preparerCombat(av, p2, s.id), ecran: s.carte ? { mode: 'carte', scene: s.id } : p2.ecran };
            })}>
              <strong>{s.groupe ? `${s.groupe} · ` : ''}{s.numero !== undefined ? `${s.numero} · ` : ''}{s.titre}</strong>
              <span className="petit doux">{s.creatures.map((c) => `${c.nombre} × ${aventure.monstres.find((m) => m.id === c.monstre)?.nom ?? c.monstre}`).join(', ')}</span>
            </button>
          ))}
        </div>
      </main>
    );
  }

  const scene = aventure.scenes.find((s) => s.id === combat.scene);
  const carte = aventure.cartes.find((c) => c.id === scene?.carte);
  const actif = combat.combattants[combat.actif];
  const choisi = combat.combattants.find((c) => c.id === sel) ?? actif;
  const profil = aventure.monstres.find((m) => m.id === choisi?.ref) ?? aventure.monstres.find((m) => m.id === aventure.pnj.find((p) => p.id === choisi?.ref)?.profil);
  const majC = (f: (c: Combat) => Combat) => maj((_, p) => (p.combat ? { ...p, combat: f(p.combat) } : p));
  const n = Math.max(1, parseInt(montant, 10) || 1);
  const adversaires = (x: Combattant) => combat.combattants.filter((c) => (x.camp === 'monstre' ? c.camp !== 'monstre' : c.camp === 'monstre'));
  const pions = combat.combattants;
  const cadre = cadrer([...(scene?.zone ? [scene.zone] : []), pions.map((c) => [c.x, c.y] as [number, number])], (carte?.taillecase ?? 20) * 3, 16 / 10);

  return (
    <main className="principal" style={{ gap: 16 }}>
      <div className="ligne fin">
        <div style={{ flex: '1 1 300px' }}>
          <div className="lab">Combat · {scene?.groupe ? `${scene.groupe} · ` : ''}{scene?.numero !== undefined ? `zone ${scene.numero}` : scene?.titre}</div>
          <h1 className="t">Round <span className="n">{combat.round}</span> · au tour de {actif?.nom ?? '—'}</h1>
        </div>
        <button className="btn" onClick={() => setFin(true)}>Terminer le combat</button>
        {fin && <FenetreFinCombat fermer={() => setFin(false)} valider={(choix) => {
          setFin(false);
          const ambiance = scene && partie.musiques?.[scene.id]?.ambiance; if (ambiance) jouerMusique(ambiance); else void audio.pause();
          maj((av, p) => terminerCombat(av, p, Date.now(), choix)); aller('storyboard');
        }} />}
        <button className="btn or grand" onClick={() => { majC(tourSuivant); setSel(null); }}>Tour suivant</button>
      </div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <section className="carte" style={{ flex: '2 1 480px', padding: 10 }}>
          {carte ? (
            <div style={{ background: 'var(--fond)', borderRadius: 12, overflow: 'hidden', aspectRatio: '16 / 10' }}>
              <CarteZones carte={carte} cadre={cadre} label="Plateau de combat" grille
                zones={aventure.scenes.filter((s) => s.carte === carte.id && s.zone).map((s) => ({ id: s.id, points: s.zone!, etat: 'revelee' as const }))}
                pions={combat.combattants.map((c) => ({ id: c.id, court: c.court, camp: c.camp, x: c.x, y: c.y, ko: c.pv === 0, cache: c.cache, actif: c.id === actif?.id }))}
                liens={combat.combattants.filter((c) => c.cible).map((c) => [c.id, c.cible!] as [string, string])}
                deplacer={(id, x, y) => majC((c) => majCombattant(c, id, { x, y }))}
                choisirPion={(id) => setSel(id)} />
            </div>
          ) : <div className="vide">Cette scène n’a pas de carte : le combat se suit avec la liste d’initiative.</div>}
          <div className="ligne petit doux" style={{ gap: 14, padding: '0 6px' }}>
            <span style={{ color: 'var(--soin)' }}>● personnage</span><span style={{ color: 'var(--danger)' }}>● monstre</span><span style={{ color: 'var(--alerte)' }}>● PNJ</span>
            <span>- - affronte</span><span>pion pâle : caché aux joueurs</span><span className="espace" /><span>1 case = {carte?.caseMetres ?? 1.5} m · glisser pour déplacer</span>
          </div>
        </section>
        <section style={{ flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h2 className="t">Initiative</h2>
          {combat.combattants.map((c, i) => {
            const cible = combat.combattants.find((x) => x.id === c.cible);
            return (
              <button key={c.id} onClick={() => setSel(c.id)} className="tuile"
                style={{ textAlign: 'left', border: `1px solid ${c.id === choisi?.id ? 'var(--or)' : i === combat.actif ? 'var(--bordure-ctrl)' : 'transparent'}`, opacity: c.pv === 0 && c.camp !== 'pj' ? 0.5 : 1, display: 'flex', gap: 10, alignItems: 'center' }}>
                <span className="n" style={{ width: 24, fontSize: 18, color: i === combat.actif ? 'var(--or)' : undefined }}>{c.init}</span>
                <span style={{ color: COULEUR[c.camp] }}>●</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <strong className="petit">{c.nom}</strong>{c.cache && <span className="pastille" style={{ marginLeft: 6 }}>Caché</span>}
                  {c.etats.map((e) => <span key={e} className="pastille" style={{ marginLeft: 6, color: 'var(--alerte)' }}>{e}</span>)}
                  <br /><span className="petit doux">{cible ? `affronte ${cible.nom}` : ' '}</span>
                </span>
                <span style={{ width: 90 }}>
                  <span className="petit" style={{ display: 'block', textAlign: 'right' }}>{c.pv} / {c.pvMax}</span>
                  <span className="jauge" style={{ display: 'block' }}><span style={{ width: `${(c.pv / c.pvMax) * 100}%`, background: c.pv / c.pvMax > 0.5 ? 'var(--soin)' : c.pv > 0 ? 'var(--alerte)' : 'var(--danger)' }} /></span>
                </span>
              </button>
            );
          })}
          <form className="ligne" style={{ flexWrap: 'nowrap', marginTop: 4 }} onSubmit={(e) => {
            e.preventDefault();
            const m = aventure.monstres.find((x) => x.id === ajout);
            if (!m) return;
            majC((c) => {
              const k = c.combattants.filter((x) => x.ref === m.id).length + 1;
              const x: Combattant = { id: `c-${m.id}-${Date.now()}`, nom: `${m.nom} ${k}`, court: `${m.nom[0]}${k}`, camp: 'monstre', ref: m.id, init: 10, pv: m.pv, pvMax: m.pv, ca: m.ca, etats: [], cache: false, x: (c.combattants[0]?.x ?? 100) + 20, y: (c.combattants[0]?.y ?? 100) - 40 };
              return { ...c, combattants: trier([...c.combattants, x]) };
            });
          }}>
            <select className="champ" value={ajout} onChange={(e) => setAjout(e.target.value)} aria-label="Créature à ajouter"><option value="">Ajouter une créature…</option>{aventure.monstres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
            <button className="btn" type="submit" disabled={!ajout}>Ajouter</button>
          </form>
        </section>
      </div>
      {choisi && (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <section className="carte" style={{ flex: '1 1 380px' }}>
            <div className="ligne"><h2 className="t">{choisi.nom}</h2><span className="espace" /><span className="petit doux">CA {choisi.ca}</span></div>
            <div className="ligne" style={{ flexWrap: 'nowrap' }}>
              <button className="btn danger" onClick={() => majC((c) => modifierPv(c, choisi.id, -n))}>− {n} PV</button>
              <input className="champ" style={{ width: 70, textAlign: 'center' }} inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value.replace(/\D/g, ''))} aria-label="Montant de PV" />
              <button className="btn soin" onClick={() => majC((c) => modifierPv(c, choisi.id, n))}>+ {n} PV</button>
              <label className="petit doux" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Init.
                <input className="champ" style={{ width: 64, textAlign: 'center' }} inputMode="numeric" value={choisi.init} onChange={(e) => majC((c) => fixerInitiative(c, choisi.id, parseInt(e.target.value.replace(/\D/g, '') || '0', 10)))} aria-label="Initiative" /></label>
            </div>
            <div className="ligne" style={{ gap: 6 }}>{ETATS.map((e) => <button key={e} className="puce" aria-pressed={choisi.etats.includes(e)} onClick={() => majC((c) => basculerEtat(c, choisi.id, e))}>{e}</button>)}</div>
            <div className="ligne">
              <label className="petit doux" style={{ flex: 1 }}>Affronte
                <select className="champ" value={choisi.cible ?? ''} onChange={(e) => majC((c) => majCombattant(c, choisi.id, { cible: e.target.value || undefined }))}>
                  <option value="">Personne</option>{adversaires(choisi).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
                </select></label>
              <button className="btn" onClick={() => majC((c) => majCombattant(c, choisi.id, { cache: !choisi.cache }))}>{choisi.cache ? 'Montrer aux joueurs' : 'Cacher aux joueurs'}</button>
              <button className="btn petit danger" onClick={() => { majC((c) => ({ ...c, combattants: c.combattants.filter((x) => x.id !== choisi.id), actif: Math.min(c.actif, c.combattants.length - 2) })); setSel(null); }}>Retirer</button>
            </div>
          </section>
          {profil && (
            <section className="carte" style={{ flex: '2 1 520px' }}>
              <ProfilMonstre m={profil} packId={aventure.id} surtitre={`Profil ${choisi.id === actif?.id ? 'du combattant actif' : 'sélectionné'}`} />
            </section>
          )}
        </div>
      )}
    </main>
  );
}
