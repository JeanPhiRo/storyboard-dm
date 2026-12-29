// Colonne du storyboard : parties et sections à plier ou déplier, avec les étapes et leur statut ; légende en haut et en bas.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { Aventure } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import { nomPropre } from '../../../services/essai';
import { sceneEnCours } from '../../../services/partie';
import { blocsDuChapitre, cheminEtape, idSection, nomEtape } from '../../../services/etapes';

const LEGENDE = [['en-cours', 'En cours'], ['videe', 'Terminée'], ['visitee', 'Visitée'], ['', 'Non visitée']];

interface Sections { vue?: string; ouvertes: string[] }

function lireSections(cle: string): Sections {
  try {
    const v = JSON.parse(localStorage.getItem(cle) ?? 'null') as Sections | null;
    return Array.isArray(v?.ouvertes) ? v : { ouvertes: [] };
  } catch { return { ouvertes: [] }; }
}

/** Sections ouvertes, retenues par partie sur cet ordinateur. Entrer dans une étape ouvre sa section ; rien ne se replie tout seul. */
function useSections(av: Aventure, p: Partie) {
  const cle = nomPropre(`sbdm-sections:${p.id}`);
  const [etat, setEtat] = useState(() => lireSections(cle));
  const vue = p.sceneCourante;
  const actuel = etat.vue === vue ? etat : { vue, ouvertes: [...new Set([...etat.ouvertes, ...cheminEtape(av, vue)])] };
  if (actuel !== etat) setEtat(actuel);
  useEffect(() => {
    try { localStorage.setItem(cle, JSON.stringify(etat)); } catch { /* confort seulement : sans stockage, les sections se rouvrent par défaut */ }
  }, [cle, etat]);
  const basculer = (id: string) => setEtat({ vue, ouvertes: actuel.ouvertes.includes(id) ? actuel.ouvertes.filter((x) => x !== id) : [...actuel.ouvertes, id] });
  return { ouvertes: actuel.ouvertes, basculer };
}

function Arbre({ aventure, partie }: { aventure: Aventure; partie: Partie }) {
  const { maj, aller } = useMagasin();
  const { ouvertes, basculer } = useSections(aventure, partie);
  // La liste suit l'étape affichée, sans bouger si elle est déjà visible.
  const courante = useRef<HTMLButtonElement>(null);
  useEffect(() => { courante.current?.scrollIntoView({ block: 'nearest' }); }, [partie.sceneCourante]);
  const enCours = cheminEtape(aventure, sceneEnCours(partie));
  const affichee = cheminEtape(aventure, partie.sceneCourante);
  const ouvrir = (id: string) => { maj((_, p) => ({ ...p, sceneCourante: id })); aller('storyboard'); };

  const etape = (id: string) => (
    <button key={id} ref={partie.sceneCourante === id ? courante : undefined} className="arbre" aria-current={partie.sceneCourante === id} onClick={() => ouvrir(id)}>
      <span className={`point ${partie.scenes[id]?.statut ?? ''}`} />
      <span>{nomEtape(aventure, id)}</span>
    </button>
  );
  // Un titre n'est pas une étape : il plie ou déplie. Replié, il garde la trace de l'étape en cours et de celle affichée.
  const titre = (id: string, classe: string, contenu: ReactNode) => {
    const ouverte = ouvertes.includes(id);
    return (
      <button className={`arbre-titre ${classe} ${!ouverte && affichee.includes(id) ? 'contient' : ''}`} aria-expanded={ouverte} onClick={() => basculer(id)}>
        <svg className="arbre-fleche" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 3l4 4-4 4" /></svg>
        <span className="arbre-libelle">{contenu}</span>
        {!ouverte && enCours.includes(id) && <span className="point en-cours" role="img" aria-label="Contient l’étape en cours" />}
      </button>
    );
  };

  return (
    <>
      {aventure.chapitres.map((ch, i) => {
        return (
          <div key={ch.id}>
            {titre(ch.id, 'partie', <><span className="lab">Partie {ch.numero}</span><span className="t">{ch.titre}</span></>)}
            {ouvertes.includes(ch.id) && (
              <div className="arbre-contenu">
                {i === 0 && aventure.introduction.length > 0 && etape('intro')}
                {blocsDuChapitre(aventure, ch.id).map((b) => b.nom === undefined ? b.scenes.map((s) => etape(s.id)) : (
                  <div key={b.scenes[0].id}>
                    {titre(idSection(ch.id, b.nom), '', b.nom)}
                    {ouvertes.includes(idSection(ch.id, b.nom)) && <div className="arbre-contenu">{b.scenes.map((s) => etape(s.id))}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function Legende() {
  return <div className="colonne-legende">{LEGENDE.map(([c, l]) => <span key={l}><span className={`point ${c}`} />{l}</span>)}</div>;
}

// Légende au-dessus et en dessous des étapes ; seule la liste défile.
export function ColonneEtapes() {
  const { aventure, partie } = useMagasin();
  if (!aventure || !partie) return null;
  return (
    <nav className="colonne-etapes" aria-label="Étapes de l’aventure">
      <Legende />
      <div className="colonne-liste"><Arbre key={partie.id} aventure={aventure} partie={partie} /></div>
      <Legende />
    </nav>
  );
}
