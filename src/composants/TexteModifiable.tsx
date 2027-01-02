// Texte du pack que le MJ peut réécrire pour sa partie. L'original reste dans le pack et peut être rétabli.
import { useRef, useState, type ReactNode } from 'react';
import { Md } from './Md';
import { BarreMiseEnForme, useMiseEnForme } from './MiseEnForme';

interface Props {
  original: string;
  modifie?: string;
  enregistrer(texte: string | undefined): void; // undefined = revenir à l'original
  titre: ReactNode;
  /** Nom du bouton, s'il y en a plusieurs sur la page. */
  bouton?: string;
  vide?: string;
  /** Habillage du texte à la lecture, des guillemets par exemple. */
  afficher?(texte: string): string;
}

export function TexteModifiable({ original, modifie, enregistrer, titre, bouton, vide = 'Rien de particulier.', afficher = (t) => t }: Props) {
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const zone = useRef<HTMLTextAreaElement>(null);
  const outils = useMiseEnForme(zone, setBrouillon);
  const clavier = (e: React.KeyboardEvent) => { if (e.key === 'Escape') setBrouillon(null); else outils.raccourcis(e); };
  const texte = modifie ?? original;
  const estModifie = modifie !== undefined && modifie !== original;
  return (
    <>
      <div className="ligne" style={{ gap: 8 }}>
        <div style={{ flex: 1 }}>{titre}</div>
        {estModifie && brouillon === null && <span className="petit" style={{ color: 'var(--or)' }}>modifié</span>}
        {brouillon === null && <button className="btn petit" onClick={() => setBrouillon(texte)} aria-label={bouton ?? 'Modifier ce texte'}>{texte || !bouton ? 'Modifier' : 'Ajouter'}</button>}
      </div>
      {brouillon === null
        ? (texte ? <Md texte={afficher(texte)} /> : vide && <span className="doux">{vide}</span>)
        : (
          <>
            <BarreMiseEnForme outils={outils} />
            <textarea ref={zone} className="champ" autoFocus value={brouillon} onChange={(e) => setBrouillon(e.target.value)}
              style={{ minHeight: 160, fontFamily: 'inherit', lineHeight: '22px' }} onKeyDown={clavier} />
            <div className="ligne" style={{ gap: 8 }}>
              <button className="btn petit or" onClick={() => { enregistrer(brouillon === original ? undefined : brouillon); setBrouillon(null); }}>Enregistrer</button>
              <button className="btn petit" onClick={() => setBrouillon(null)}>Annuler</button>
              <span className="espace" />
              {estModifie && <button className="btn petit" onClick={() => { enregistrer(undefined); setBrouillon(null); }}>Revenir au texte du livre</button>}
              <span className="petit doux">Sélectionne puis G, I, S (Ctrl+B, I, U) ou une couleur · « - » en début de ligne : liste · « ---- » seul sur une ligne : séparation</span>
            </div>
          </>
        )}
    </>
  );
}
