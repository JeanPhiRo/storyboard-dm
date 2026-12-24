// Joueurs et personnages : un joueur existe en dehors de la partie, son personnage appartient à la partie.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { Personnage } from '../../../modele/partie';
import { basculerPresence, nouvelId, seanceCourante } from '../../../services/partie';

const VIDE = { nom: '', classe: '', pvMax: 10, ca: 12, perception: 10, niveau: 1, objectif: '', notes: '' };

export function EcranJoueursMJ() {
  const { partie, joueurs, maj, ecrireJoueur } = useMagasin();
  const [edition, setEdition] = useState<(Personnage & { nomJoueur: string }) | null>(null);
  if (!partie) return null;
  const presents = seanceCourante(partie).presents;

  const enregistrer = async () => {
    if (!edition) return;
    let joueur = joueurs.find((j) => j.id === edition.joueurId) ?? joueurs.find((j) => j.nom === edition.nomJoueur.trim());
    if (!joueur) { joueur = { id: nouvelId('joueur'), nom: edition.nomJoueur.trim() || 'Joueur', notes: '' }; }
    else if (joueur.nom !== edition.nomJoueur.trim() && edition.nomJoueur.trim()) joueur = { ...joueur, nom: edition.nomJoueur.trim() };
    await ecrireJoueur(joueur);
    const { nomJoueur: _n, ...perso } = edition;
    const p2: Personnage = { ...perso, joueurId: joueur.id, arme: perso.arme?.nom.trim() ? perso.arme : undefined };
    maj((_, p) => {
      const existe = p.personnages.some((x) => x.id === p2.id);
      const r = { ...p, personnages: existe ? p.personnages.map((x) => (x.id === p2.id ? p2 : x)) : [...p.personnages, p2] };
      return existe ? r : basculerPresence(r, p2.id);
    });
    setEdition(null);
  };

  return (
    <main className="principal">
      <div className="ligne fin">
        <div style={{ flex: 1 }}><div className="lab">{partie.nom} · {presents.length} présents à la séance {seanceCourante(partie).numero}</div><h1 className="t">Joueurs et personnages</h1></div>
        <button className="btn or grand" onClick={() => setEdition({ id: nouvelId('pj'), joueurId: '', nomJoueur: '', ...VIDE })}>Ajouter un joueur</button>
      </div>
      {edition && (
        <section className="carte" style={{ borderColor: 'var(--or)' }}>
          <h2 className="t">{partie.personnages.some((x) => x.id === edition.id) ? 'Modifier' : 'Nouveau personnage'}</h2>
          <div className="grille3">
            <label>Joueur<input className="champ" value={edition.nomJoueur} onChange={(e) => setEdition({ ...edition, nomJoueur: e.target.value })} list="liste-joueurs" /></label>
            <label>Personnage<input className="champ" value={edition.nom} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} /></label>
            <label>Classe et race<input className="champ" value={edition.classe} onChange={(e) => setEdition({ ...edition, classe: e.target.value })} placeholder="Guerrier humain" /></label>
            {(['pvMax', 'ca', 'perception', 'niveau'] as const).map((k) => (
              <label key={k}>{{ pvMax: 'PV max', ca: 'CA', perception: 'Perception passive', niveau: 'Niveau' }[k]}
                <input className="champ" inputMode="numeric" value={edition[k]} onChange={(e) => setEdition({ ...edition, [k]: parseInt(e.target.value.replace(/\D/g, '') || '0', 10) })} /></label>
            ))}
          </div>
          <div className="grille3">
            {([['nom', 'Arme (facultatif)', 'Hache de bataille'], ['toucher', 'Bonus pour toucher', '+5'], ['degats', 'Dégâts', '1d8+3 tranchants']] as const).map(([k, l, ex]) => (
              <label key={k}>{l}<input className="champ" value={edition.arme?.[k] ?? ''} placeholder={ex}
                onChange={(e) => setEdition({ ...edition, arme: { nom: '', toucher: '', degats: '', ...edition.arme, [k]: e.target.value } })} /></label>
            ))}
          </div>
          <label>Objectif secondaire<input className="champ" value={edition.objectif} onChange={(e) => setEdition({ ...edition, objectif: e.target.value })} /></label>
          <label>Notes MJ<textarea className="champ" value={edition.notes} onChange={(e) => setEdition({ ...edition, notes: e.target.value })} /></label>
          <datalist id="liste-joueurs">{joueurs.map((j) => <option key={j.id} value={j.nom} />)}</datalist>
          <div className="ligne"><button className="btn or" onClick={() => void enregistrer()} disabled={!edition.nom.trim()}>Enregistrer</button><button className="btn" onClick={() => setEdition(null)}>Annuler</button>
            {partie.personnages.some((x) => x.id === edition.id) && <><span className="espace" /><button className="btn danger" onClick={() => { maj((_, p) => ({ ...p, personnages: p.personnages.filter((x) => x.id !== edition.id) })); setEdition(null); }}>Retirer de la partie</button></>}</div>
        </section>
      )}
      {partie.personnages.length === 0 && !edition && <div className="carte vide">Ajoute les personnages de tes joueurs : ils seront repris automatiquement dans les combats.</div>}
      <div className="grille2">
        {partie.personnages.map((pj) => {
          const j = joueurs.find((x) => x.id === pj.joueurId);
          const la = presents.includes(pj.id);
          return (
            <article key={pj.id} className="carte" style={{ opacity: la ? 1 : 0.6 }}>
              <div className="ligne" style={{ flexWrap: 'nowrap', gap: 14 }}>
                <div style={{ width: 56, height: 56, borderRadius: 999, background: 'var(--creux)', border: '2px solid var(--or)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--titre)', fontSize: 22, color: 'var(--or)', flex: '0 0 56px' }}>{pj.nom.slice(0, 2)}</div>
                <div style={{ flex: 1 }}><div className="t" style={{ fontSize: 22, lineHeight: '28px' }}>{pj.nom}</div><span className="petit doux">{pj.classe} · joué par {j?.nom ?? '?'}</span></div>
                <button className="puce" aria-pressed={la} onClick={() => maj((_, p) => basculerPresence(p, pj.id))}>{la ? 'Présent' : 'Absent'}</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
                {[pj.pv === undefined ? ['PV max', pj.pvMax] : ['PV', `${Math.min(pj.pv, pj.pvMax)} / ${pj.pvMax}`], ['CA', pj.ca], ['Perc. passive', pj.perception], ['Niveau', pj.niveau]].map(([l, v]) => (
                  <div key={l} className="tuile" style={{ textAlign: 'center' }}><div className="lab">{l}</div><div className="n" style={{ fontSize: 22, lineHeight: '28px' }}>{v}</div></div>
                ))}
              </div>
              {pj.arme && <div className="petit"><span className="lab">Arme</span><br />{[pj.arme.nom, pj.arme.toucher, pj.arme.degats].filter(Boolean).join(' · ')}</div>}
              {pj.objectif && <div className="petit"><span className="lab">Objectif secondaire</span><br />{pj.objectif}</div>}
              {pj.notes && <div className="petit doux">{pj.notes}</div>}
              <div><button className="btn" onClick={() => setEdition({ ...pj, nomJoueur: j?.nom ?? '' })}>Modifier</button></div>
            </article>
          );
        })}
      </div>
      <p className="petit doux" style={{ margin: 0 }}>Un joueur existe en dehors de la partie : il peut reprendre un nouveau personnage dans une autre aventure. Seuls les présents entrent en combat.</p>
    </main>
  );
}
