// Lignes rangées par groupe, ouvertes à la modification : « À révéler » (groupes d'infos) et « Dialogues » (répliques par situation).
import { useRef, useState } from 'react';
import { BarreMiseEnForme, useMiseEnForme } from '../../../composants/MiseEnForme';
import { deplacerInfo, echanger, type GroupeInfos, type Info } from '../../../services/revelations';

export const nouvelle = (): Info => ({ id: crypto.randomUUID(), texte: '' });

const Fleches = ({ quoi, haut, bas, monter, descendre, retirer }: { quoi: string; haut: boolean; bas: boolean; monter(): void; descendre(): void; retirer?(): void }) => (
  <span className="revele-outils">
    <button className="btn petit compact" disabled={!haut} onClick={monter} title="Monter" aria-label={`Monter ${quoi}`}>↑</button>
    <button className="btn petit compact" disabled={!bas} onClick={descendre} title="Descendre" aria-label={`Descendre ${quoi}`}>↓</button>
    <button className="btn petit compact" disabled={!retirer} onClick={retirer} title="Retirer" aria-label={`Retirer ${quoi}`}>×</button>
  </span>
);

interface Props {
  titre: string; depart: GroupeInfos[]; duLivre: GroupeInfos[];
  mots: { groupe: string; ligne: string; aide: string };
  retirerUnGroupe(groupes: GroupeInfos[], n: number): GroupeInfos[];
  annuler(): void; enregistrer(groupes: GroupeInfos[]): void;
}

/** Rien n'est gardé avant « Enregistrer ». */
export function GroupesModifiables({ titre, depart, duLivre, mots, retirerUnGroupe, annuler, enregistrer }: Props) {
  const [b, setB] = useState(depart);
  const nomGroupe = mots.groupe === 'groupe' ? 'le groupe' : 'la situation', unGroupe = mots.groupe === 'groupe' ? 'un groupe' : 'une situation';
  const nom = mots.groupe === 'groupe' ? 'Nom du groupe' : 'Situation';
  const changer = (g: number, x: Partial<GroupeInfos>) => setB(b.map((y, n) => (n === g ? { ...y, ...x } : y)));
  // Une seule barre de mise en forme, pour la ligne où l'on écrit.
  const zone = useRef<HTMLTextAreaElement | null>(null);
  const [active, setActive] = useState<string>();
  const ecrire = (id: string | undefined, texte: string) => setB((l) => l.map((g) => ({ ...g, infos: g.infos.map((x) => (x.id === id ? { ...x, texte } : x)) })));
  const outils = useMiseEnForme(zone, (texte) => ecrire(active, texte));
  const suivreChamp = (e: React.FocusEvent) => { if (!(e.target instanceof HTMLTextAreaElement) && !e.target.closest('.mise-en-forme')) setActive(undefined); };
  return (
    <div className="groupes-modifiables" onFocus={suivreChamp}>
      <div className="ligne revele-tete"><h2 className="t">{titre}</h2><span className="espace" />
        <button className="btn petit" onClick={annuler}>Annuler</button>
        <button className="btn petit or" onClick={() => enregistrer(b)}>Enregistrer</button>
        <BarreMiseEnForme outils={outils} inactive={!active} />
        {/* Place toujours gardée : si la tête changeait de hauteur au clic, les flèches bougeraient sous la souris et le clic serait perdu. */}
        <span className="petit doux" style={{ visibility: active ? 'hidden' : undefined }}>Clique dans un texte</span></div>
      {b.map((g, n) => (
        <div key={n} className="revele-groupe">
          <div className="revele-ligne">
            <input className="champ" value={g.titre} placeholder={nom} aria-label={`${nom} ${n + 1}`} onChange={(e) => changer(n, { titre: e.target.value })} />
            <Fleches quoi={`${nomGroupe} ${g.titre}`} haut={n > 0} bas={n < b.length - 1} monter={() => setB(echanger(b, n, n - 1))} descendre={() => setB(echanger(b, n, n + 1))}
              retirer={b.length > 1 ? () => setB(retirerUnGroupe(b, n)) : undefined} />
          </div>
          {g.infos.map((i, k) => (
            <div key={i.id} className="revele-ligne">
              <span className="revele-rang">{k + 1}</span>
              <textarea className="champ" value={i.texte} placeholder={mots.aide} aria-label={`${mots.ligne === 'info' ? 'Info' : 'Réplique'} ${k + 1} ${mots.groupe === 'groupe' ? 'du groupe' : 'de la situation'} ${g.titre}`} onChange={(e) => ecrire(i.id, e.target.value)}
                onFocus={(e) => { zone.current = e.currentTarget; setActive(i.id); }} onKeyDown={outils.raccourcis} />
              <Fleches quoi={`${mots.ligne === 'info' ? 'l’info' : 'la réplique'} ${k + 1}`} haut={k > 0 || n > 0} bas={k < g.infos.length - 1 || n < b.length - 1} monter={() => setB(deplacerInfo(b, n, k, -1))} descendre={() => setB(deplacerInfo(b, n, k, 1))}
                retirer={() => changer(n, { infos: g.infos.filter((x) => x.id !== i.id) })} />
            </div>
          ))}
          <button className="btn petit revele-ajout" onClick={() => changer(n, { infos: [...g.infos, nouvelle()] })}>+ Ajouter une {mots.ligne}</button>
        </div>
      ))}
      <div className="ligne"><button className="btn petit" onClick={() => setB([...b, { titre: '', infos: [nouvelle()] }])}>+ Ajouter {unGroupe}</button><span className="espace" />
        <button className="btn petit" onClick={() => setB(duLivre)}>Revenir à la liste du livre</button></div>
    </div>
  );
}
