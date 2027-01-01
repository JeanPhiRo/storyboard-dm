// « À révéler » : infos rangées par groupe, dans l'ordre où les donner. « Organiser » ouvre la liste à la modification.
import { useState } from 'react';
import type { Pnj } from '../../../modele/pack';
import { deplacerInfo, echanger, groupesDuPack, retirerGroupe, type GroupeInfos, type Info } from '../../../services/revelations';

const nouvelle = (): Info => ({ id: crypto.randomUUID(), texte: '' });

const Fleches = ({ quoi, haut, bas, monter, descendre, retirer }: { quoi: string; haut: boolean; bas: boolean; monter(): void; descendre(): void; retirer?(): void }) => (
  <span className="revele-outils">
    <button className="btn petit compact" disabled={!haut} onClick={monter} title="Monter" aria-label={`Monter ${quoi}`}>↑</button>
    <button className="btn petit compact" disabled={!bas} onClick={descendre} title="Descendre" aria-label={`Descendre ${quoi}`}>↓</button>
    <button className="btn petit compact" disabled={!retirer} onClick={retirer} title="Retirer" aria-label={`Retirer ${quoi}`}>×</button>
  </span>
);

export function ARevelers({ pnj, liste, enregistrer, revelees, basculer, heure }: { pnj: Pnj; liste: GroupeInfos[]; enregistrer(groupes: GroupeInfos[]): void; revelees: Record<string, number>; basculer(id: string): void; heure(t: number): string }) {
  // Liste en cours de modification ; rien n'est gardé avant « Enregistrer ».
  const [b, setB] = useState<GroupeInfos[] | null>(null);
  const toutes = liste.flatMap((g) => g.infos);

  if (!b) return (
    <section className="carte revele">
      <div className="ligne"><h2 className="t">À révéler</h2><span className="espace" />
        {toutes.length > 0 && <span className="petit doux">{toutes.filter((i) => revelees[i.id]).length} sur {toutes.length}</span>}
        <button className="btn petit" onClick={() => setB(liste.length ? liste : [{ titre: '', infos: [nouvelle()] }])}>{toutes.length ? 'Organiser' : 'Ajouter'}</button></div>
      {toutes.length === 0 && <span className="petit doux">Rien à révéler pour le moment.</span>}
      {liste.map((g, n) => (
        <div key={n} className="revele-groupe">
          {g.titre && <div className="lab">{g.titre}</div>}
          {g.infos.map((i, k) => (
            <label key={i.id} className={`coche ${revelees[i.id] ? 'pnj-revele' : ''}`}>
              <input type="checkbox" checked={!!revelees[i.id]} onChange={() => basculer(i.id)} />
              <span className="revele-rang">{k + 1}</span>
              <span className="petit">{i.texte}{revelees[i.id] && <span className="pnj-heure">{heure(revelees[i.id])}</span>}</span>
            </label>
          ))}
        </div>
      ))}
    </section>
  );

  const changer = (g: number, x: Partial<GroupeInfos>) => setB(b.map((y, n) => (n === g ? { ...y, ...x } : y)));
  return (
    <section className="carte revele">
      <div className="ligne revele-tete"><h2 className="t">À révéler</h2><span className="espace" />
        <button className="btn petit" onClick={() => setB(null)}>Annuler</button>
        <button className="btn petit or" onClick={() => { enregistrer(b); setB(null); }}>Enregistrer</button></div>
      {b.map((g, n) => (
        <div key={n} className="revele-groupe">
          <div className="revele-ligne">
            <input className="champ" value={g.titre} placeholder="Nom du groupe" aria-label={`Nom du groupe ${n + 1}`} onChange={(e) => changer(n, { titre: e.target.value })} />
            <Fleches quoi={`le groupe ${g.titre}`} haut={n > 0} bas={n < b.length - 1} monter={() => setB(echanger(b, n, n - 1))} descendre={() => setB(echanger(b, n, n + 1))}
              retirer={b.length > 1 ? () => setB(retirerGroupe(b, n)) : undefined} />
          </div>
          {g.infos.map((i, k) => (
            <div key={i.id} className="revele-ligne">
              <span className="revele-rang">{k + 1}</span>
              <textarea className="champ" value={i.texte} placeholder="Ce que le PNJ peut révéler" aria-label={`Info ${k + 1} du groupe ${g.titre}`} onChange={(e) => changer(n, { infos: g.infos.map((x) => (x.id === i.id ? { ...x, texte: e.target.value } : x)) })} />
              <Fleches quoi={`l’info ${k + 1}`} haut={k > 0 || n > 0} bas={k < g.infos.length - 1 || n < b.length - 1} monter={() => setB(deplacerInfo(b, n, k, -1))} descendre={() => setB(deplacerInfo(b, n, k, 1))}
                retirer={() => changer(n, { infos: g.infos.filter((x) => x.id !== i.id) })} />
            </div>
          ))}
          <button className="btn petit revele-ajout" onClick={() => changer(n, { infos: [...g.infos, nouvelle()] })}>+ Ajouter une info</button>
        </div>
      ))}
      <div className="ligne"><button className="btn petit" onClick={() => setB([...b, { titre: '', infos: [] }])}>+ Ajouter un groupe</button><span className="espace" />
        <button className="btn petit" onClick={() => setB(groupesDuPack(pnj))}>Revenir à la liste du livre</button></div>
    </section>
  );
}
