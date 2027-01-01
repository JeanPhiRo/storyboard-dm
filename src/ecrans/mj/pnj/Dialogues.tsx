// Répliques d'un PNJ, rangées par situation. « Modifier » les ouvre toutes, comme « Organiser » pour « À révéler ».
import { useState } from 'react';
import { Md } from '../../../composants/Md';
import type { GroupeInfos } from '../../../services/revelations';
import { GroupesModifiables, nouvelle } from './GroupesModifiables';

export function Dialogues({ liste, duLivre, modifie, enregistrer }: { liste: GroupeInfos[]; duLivre: GroupeInfos[]; modifie: boolean; enregistrer(groupes: GroupeInfos[]): void }) {
  const [ouvert, setOuvert] = useState(false);
  if (ouvert) return <section className="carte lire"><GroupesModifiables titre="Dialogues" depart={liste.length ? liste : [{ titre: '', infos: [nouvelle()] }]} duLivre={duLivre}
    mots={{ groupe: 'situation', ligne: 'réplique', aide: 'Ce qu’il dit, sans les guillemets' }} retirerUnGroupe={(l, n) => l.filter((_, k) => k !== n)}
    annuler={() => setOuvert(false)} enregistrer={(g) => { enregistrer(g); setOuvert(false); }} /></section>;
  return (
    <section className={`carte ${liste.length ? 'lire' : ''}`}>
      <div className="ligne"><h2 className="t">Dialogues</h2><span className="espace" />{modifie && <span className="petit pnj-modifie">modifié</span>}
        <button className="btn petit" aria-label={liste.length ? 'Modifier les dialogues' : 'Ajouter un dialogue'} onClick={() => setOuvert(true)}>{liste.length ? 'Modifier' : 'Ajouter'}</button></div>
      {liste.map((g, n) => <div key={n} className="pnj-replique">
        {g.titre && <div className="petit doux">{g.titre}</div>}
        {g.infos.map((i) => <Md key={i.id} texte={`«\u00a0${i.texte}\u00a0»`} />)}
      </div>)}
    </section>
  );
}
