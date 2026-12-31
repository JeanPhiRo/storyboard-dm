// Joueurs et personnages : un joueur existe en dehors de la partie, son personnage appartient à la partie.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { Personnage } from '../../../modele/partie';
import { basculerPresence, niveauPourPx, nouvelId, seanceCourante } from '../../../services/partie';
import { joueurPour, languesDuGroupe, libelleIdentite } from '../../../services/personnages';
import { Fenetre } from '../../../composants/Fenetre';
import { AvatarPj } from './AvatarPj';
import { FichePersonnage, type Saisie } from './FichePersonnage';

export function EcranJoueursMJ() {
  const { partie, joueurs, maj, ecrireJoueur, ajouterPortrait, rangerPortraits } = useMagasin();
  const [edition, setEdition] = useState<Saisie | null>(null);
  const [modifiee, setModifiee] = useState(false);
  // Fiche modifiée : on demande avant de perdre la saisie. `suite` = fiche à ouvrir ensuite, ou null pour fermer.
  const [abandon, setAbandon] = useState<{ suite: Saisie | null } | null>(null);
  const [retrait, setRetrait] = useState(false);
  if (!partie) return null;
  const afficher = (s: Saisie | null) => { setEdition(s); setModifiee(false); };
  const demander = (s: Saisie | null) => { if (s && s.id === edition?.id) return; if (modifiee) setAbandon({ suite: s }); else afficher(s); };
  const { presents, numero } = seanceCourante(partie);
  const existe = !!edition && partie.personnages.some((x) => x.id === edition.id);
  const nouveau = () => demander({ id: nouvelId('pj'), joueurId: '', nomJoueur: '', nom: '', race: '', classe: '', pvMax: 0, ca: 0, perception: 0, niveau: niveauPourPx(partie.px), objectif: '', notes: '' });

  const enregistrer = async (s: Saisie) => {
    const joueur = joueurPour(joueurs, s.joueurId, s.nomJoueur) ?? { id: nouvelId('joueur'), nom: s.nomJoueur.trim() || 'Joueur', notes: '' };
    await ecrireJoueur(joueur);
    const { nomJoueur: _n, image, ...perso } = s;
    const portrait = image ? (await ajouterPortrait(image)) ?? s.portrait : s.portrait;
    const p2: Personnage = { ...perso, portrait, joueurId: joueur.id };
    maj((_, p) => (p.personnages.some((x) => x.id === p2.id)
      ? { ...p, personnages: p.personnages.map((x) => (x.id === p2.id ? p2 : x)) }
      : basculerPresence({ ...p, personnages: [...p.personnages, p2] }, p2.id)));
    afficher(null);
    await rangerPortraits(partie.packId);
  };

  return (
    <>
      <main className="principal">
        <div className="ligne fin">
          <div style={{ flex: 1 }}><div className="lab">Séance {numero} · {presents.length} présent{presents.length > 1 ? 's' : ''} sur {partie.personnages.length}</div><h1 className="t">Joueurs et personnages</h1></div>
          <button className="btn or grand" onClick={nouveau}>Ajouter un personnage</button>
        </div>
        {partie.personnages.length === 0
          ? <div className="carte vide">Ajoute les personnages de tes joueurs : ils seront repris automatiquement dans les combats.</div>
          : (
            <div className="groupe">
              <div className="groupe-rang tete"><span /><span className="lab">Personnage</span><span className="lab">Joueur</span>{['Niv.', 'PV', 'CA', 'Perc.', 'Tir'].map((l) => <span key={l} className="lab centre">{l}</span>)}<span className="lab centre">Séance</span></div>
              {partie.personnages.map((pj) => {
                const j = joueurs.find((x) => x.id === pj.joueurId);
                const la = presents.includes(pj.id);
                const ouvrir = () => demander({ ...pj, nomJoueur: j?.nom ?? '' });
                return (
                  <div key={pj.id} className={`groupe-rang ${edition?.id === pj.id ? 'choisi' : ''} ${la ? '' : 'absent'}`} onClick={ouvrir}>
                    <AvatarPj pj={pj} />
                    <span><button className="groupe-nom">{pj.nom}</button><span className="petit doux">{libelleIdentite(pj) || 'Race et classe à compléter'}</span></span>
                    <span>{j?.nom ?? '?'}</span>
                    <span className="n centre">{pj.niveau}</span><span className="n centre">{pj.pvMax}</span><span className="n centre">{pj.ca}</span><span className="n centre">{pj.perception}</span>
                    <span className="centre">{pj.porteeTir ? `${String(pj.porteeTir).replace('.', ',')} m` : <span className="doux">–</span>}</span>
                    <button className="puce" aria-pressed={la} onClick={(e) => { e.stopPropagation(); maj((_, p) => basculerPresence(p, pj.id)); }}>{la ? 'Présent' : 'Absent'}</button>
                  </div>
                );
              })}
            </div>
          )}
        {partie.personnages.length > 0 && (
          <section className="carte" aria-label="Langues du groupe">
            <h2 className="t">Langues du groupe</h2>
            <dl className="langues-groupe">
              {languesDuGroupe(partie.personnages).map(({ langue, qui }) => (
                <div key={langue}><dt>{langue}</dt><dd>{partie.personnages.length > 1 && qui.length === partie.personnages.length ? 'Tout le groupe'
                  : qui.map((x, i) => <span key={x.id} className={presents.includes(x.id) ? '' : 'doux'}>{i > 0 && ', '}{x.nom}{!presents.includes(x.id) && ' (absent)'}</span>)}</dd></div>
              ))}
            </dl>
          </section>
        )}
        <p className="petit doux" style={{ margin: 0 }}>Seuls les présents entrent en combat. PV et CA sont proposés au début de chaque combat, où tu peux les corriger.</p>
      </main>
      {edition && (
        <FichePersonnage key={edition.id} depart={edition} nouveau={!existe} joueurs={joueurs} enregistrer={(s) => void enregistrer(s)} modifiee={() => setModifiee(true)}
          fermer={() => demander(null)} retirer={() => setRetrait(true)} />
      )}
      {abandon && (
        <Fenetre titre="Abandonner la saisie ?" action="Abandonner" danger fermer={() => setAbandon(null)} valider={() => { afficher(abandon.suite); setAbandon(null); }}>
          <p>Ce que tu as saisi dans cette fiche n’est pas enregistré.</p>
        </Fenetre>
      )}
      {retrait && edition && (
        <Fenetre titre={`Retirer ${edition.nom} ?`} action="Retirer de la partie" danger fermer={() => setRetrait(false)}
          valider={() => { maj((_, p) => ({ ...p, personnages: p.personnages.filter((x) => x.id !== edition.id) })); setRetrait(false); afficher(null); void rangerPortraits(partie.packId); }}>
          <p>Sa fiche sera supprimée de cette partie, avec ses objectifs et ses notes. Le joueur, lui, reste connu de l’application.</p>
        </Fenetre>
      )}
    </>
  );
}
