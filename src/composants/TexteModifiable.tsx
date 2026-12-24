// Texte du pack que le MJ peut réécrire pour sa partie. L'original reste dans le pack et peut être rétabli.
import { useState, type ReactNode } from 'react';
import { Md } from './Md';

interface Props {
  original: string;
  modifie?: string;
  enregistrer(texte: string | undefined): void; // undefined = revenir à l'original
  titre: ReactNode;
  vide?: string;
}

export function TexteModifiable({ original, modifie, enregistrer, titre, vide = 'Rien de particulier.' }: Props) {
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const texte = modifie ?? original;
  const estModifie = modifie !== undefined && modifie !== original;
  return (
    <>
      <div className="ligne" style={{ gap: 8 }}>
        <div style={{ flex: 1 }}>{titre}</div>
        {estModifie && brouillon === null && <span className="petit" style={{ color: 'var(--or)' }}>modifié</span>}
        {brouillon === null && <button className="btn petit" onClick={() => setBrouillon(texte)} aria-label="Modifier ce texte">Modifier</button>}
      </div>
      {brouillon === null
        ? (texte ? <Md texte={texte} /> : <span className="doux">{vide}</span>)
        : (
          <>
            <textarea className="champ" autoFocus value={brouillon} onChange={(e) => setBrouillon(e.target.value)}
              style={{ minHeight: 160, fontFamily: 'inherit', lineHeight: '22px' }}
              onKeyDown={(e) => { if (e.key === 'Escape') setBrouillon(null); }} />
            <div className="ligne" style={{ gap: 8 }}>
              <button className="btn petit or" onClick={() => { enregistrer(brouillon === original ? undefined : brouillon); setBrouillon(null); }}>Enregistrer</button>
              <button className="btn petit" onClick={() => setBrouillon(null)}>Annuler</button>
              <span className="espace" />
              {estModifie && <button className="btn petit" onClick={() => { enregistrer(undefined); setBrouillon(null); }}>Revenir au texte du livre</button>}
              <span className="petit doux">Entrée : à la ligne · **gras** · *italique* · « - » en début de ligne : liste</span>
            </div>
          </>
        )}
    </>
  );
}
