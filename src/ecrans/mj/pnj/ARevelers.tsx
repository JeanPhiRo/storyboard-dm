// « À révéler » : infos rangées par groupe, dans l'ordre où les donner. « Organiser » ouvre la liste à la modification.
import { useState } from 'react';
import { MdLigne } from '../../../composants/Md';
import type { Pnj } from '../../../modele/pack';
import { groupesDuPack, retirerGroupe, type GroupeInfos } from '../../../services/revelations';
import { GroupesModifiables, nouvelle } from './GroupesModifiables';

export function ARevelers({ pnj, liste, enregistrer, revelees, basculer, heure, surCarte }: { /** Infos qui font apparaître un lieu sur une carte : ce qu'il faut en dire. */ surCarte: Record<string, string>; pnj: Pnj; liste: GroupeInfos[]; enregistrer(groupes: GroupeInfos[]): void; revelees: Record<string, number>; basculer(id: string): void; heure(t: number): string }) {
  // Liste ouverte à la modification.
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
              <span className="petit"><MdLigne texte={i.texte} />{surCarte[i.id] && <span className="doux"> ({surCarte[i.id]})</span>}{revelees[i.id] && <span className="pnj-heure">{heure(revelees[i.id])}</span>}</span>
            </label>
          ))}
        </div>
      ))}
    </section>
  );

  return <section className="carte revele"><GroupesModifiables titre="À révéler" depart={b} duLivre={groupesDuPack(pnj)} mots={{ groupe: 'groupe', ligne: 'info', aide: 'Ce que le PNJ peut révéler' }} retirerUnGroupe={retirerGroupe}
    annuler={() => setB(null)} enregistrer={(g) => { enregistrer(g); setB(null); }} /></section>;
}
