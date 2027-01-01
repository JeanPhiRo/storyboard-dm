// Répliques d'un PNJ, rangées par situation. « Modifier » les ouvre toutes, comme « Organiser » pour « À révéler ».
import { useState } from 'react';
import { Md } from '../../../composants/Md';
import type { GroupeInfos } from '../../../services/revelations';
import { GroupesModifiables, nouvelle } from './GroupesModifiables';

export function Dialogues({ liste, duLivre, modifie, enregistrer, dits, basculer, heure }: { liste: GroupeInfos[]; duLivre: GroupeInfos[]; modifie: boolean; enregistrer(groupes: GroupeInfos[]): void; dits: Record<string, number>; basculer(replique: string): void; heure(t: number): string }) {
  const [ouvert, setOuvert] = useState(false);
  const toutes = liste.flatMap((g) => g.infos);
  // Les répliques du livre ont leurs propres identifiants : elles ne reprennent pas la coche de celle qui avait leur place.
  const livre = duLivre.map((g) => ({ ...g, infos: g.infos.map((i) => ({ ...i, id: `livre-${i.id}` })) }));
  if (ouvert) return <section className="carte lire"><GroupesModifiables titre="Dialogues" depart={liste.length ? liste : [{ titre: '', infos: [nouvelle()] }]} duLivre={livre}
    mots={{ groupe: 'situation', ligne: 'réplique', aide: 'Ce qu’il dit, sans les guillemets' }} retirerUnGroupe={(l, n) => l.filter((_, k) => k !== n)}
    annuler={() => setOuvert(false)} enregistrer={(g) => { enregistrer(g); setOuvert(false); }} /></section>;
  return (
    <section className={`carte ${liste.length ? 'lire' : ''}`}>
      <div className="ligne"><h2 className="t">Dialogues</h2><span className="espace" />{toutes.length > 0 && <span className="petit doux">{toutes.filter((i) => dits[i.texte]).length} sur {toutes.length}</span>}{modifie && <span className="petit pnj-modifie">modifié</span>}
        <button className="btn petit" aria-label={liste.length ? 'Modifier les dialogues' : 'Ajouter un dialogue'} onClick={() => setOuvert(true)}>{liste.length ? 'Modifier' : 'Ajouter'}</button></div>
      {liste.map((g, n) => <div key={n} className="pnj-replique">
        {g.titre && <div className="petit doux">{g.titre}</div>}
        {g.infos.map((i) => (
          <label key={i.id} className={`coche ${dits[i.texte] ? 'pnj-revele' : ''}`}>
            <input type="checkbox" checked={!!dits[i.texte]} onChange={() => basculer(i.texte)} />
            <div><Md texte={`«\u00a0${i.texte}\u00a0»`} />{dits[i.texte] && <span className="petit pnj-heure">{heure(dits[i.texte])}</span>}</div>
          </label>
        ))}
      </div>)}
    </section>
  );
}
