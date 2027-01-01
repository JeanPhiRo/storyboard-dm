// Texte du pack que le MJ peut réécrire pour sa partie. L'original reste dans le pack et peut être rétabli.
import { useRef, useState, type ReactNode } from 'react';
import { Md } from './Md';

interface Props {
  original: string;
  modifie?: string;
  enregistrer(texte: string | undefined): void; // undefined = revenir à l'original
  titre?: ReactNode;
  /** Ligne sous le texte, qui porte alors le bouton « Modifier » : rien ne s'ajoute au-dessus du texte. */
  pied?: ReactNode;
  /** Autres boutons de la ligne `pied`, à gauche de « Modifier ». */
  actions?: ReactNode;
  /** Nom du bouton, s'il y en a plusieurs sur la page. */
  bouton?: string;
  vide?: string;
}

export function TexteModifiable({ original, modifie, enregistrer, titre, pied, actions, bouton, vide = 'Rien de particulier.' }: Props) {
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const zone = useRef<HTMLTextAreaElement>(null);
  /** Entoure la sélection d'une marque (**gras**, *italique*, ++souligné++). Sans sélection, place le curseur entre les marques. */
  const entourer = (marque: string) => {
    const el = zone.current; if (!el || brouillon === null) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const avant = brouillon.slice(0, a), milieu = brouillon.slice(a, b), apres = brouillon.slice(b);
    const dejaLa = milieu.startsWith(marque) && milieu.endsWith(marque) && milieu.length >= marque.length * 2;
    const nouveau = dejaLa ? milieu.slice(marque.length, -marque.length) : marque + milieu + marque;
    setBrouillon(avant + nouveau + apres);
    requestAnimationFrame(() => {
      el.focus();
      if (milieu) el.setSelectionRange(a, a + nouveau.length);
      else el.setSelectionRange(a + marque.length, a + marque.length);
    });
  };
  const raccourcis = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setBrouillon(null); return; }
    if (!(e.ctrlKey || e.metaKey)) return;
    const m = { b: '**', i: '*', u: '++' }[e.key.toLowerCase()];
    if (m) { e.preventDefault(); entourer(m); }
  };
  const texte = modifie ?? original;
  const estModifie = modifie !== undefined && modifie !== original;
  const outils = (
    <>
      {estModifie && brouillon === null && <span className="petit" style={{ color: 'var(--or)' }}>modifié</span>}
      {brouillon === null && <button className="btn petit" onClick={() => setBrouillon(texte)} aria-label={bouton ?? 'Modifier ce texte'}>{pied !== undefined && bouton ? bouton : texte || !bouton ? 'Modifier' : 'Ajouter'}</button>}
    </>
  );
  return (
    <>
      {pied === undefined && <div className="ligne" style={{ gap: 8 }}><div style={{ flex: 1 }}>{titre}</div>{outils}</div>}
      {brouillon === null
        ? (texte ? <Md texte={texte} /> : vide && <span className="doux">{vide}</span>)
        : (
          <>
            <div className="ligne" style={{ gap: 6 }} role="toolbar" aria-label="Mise en forme">
              <button className="btn petit compact" onMouseDown={(e) => e.preventDefault()} onClick={() => entourer('**')} title="Gras (Ctrl+B)" aria-label="Gras"><strong>G</strong></button>
              <button className="btn petit compact" onMouseDown={(e) => e.preventDefault()} onClick={() => entourer('*')} title="Italique (Ctrl+I)" aria-label="Italique"><em>I</em></button>
              <button className="btn petit compact" onMouseDown={(e) => e.preventDefault()} onClick={() => entourer('++')} title="Souligné (Ctrl+U)" aria-label="Souligné"><u>S</u></button>
            </div>
            <textarea ref={zone} className="champ" autoFocus value={brouillon} onChange={(e) => setBrouillon(e.target.value)}
              style={{ minHeight: 160, fontFamily: 'inherit', lineHeight: '22px' }} onKeyDown={raccourcis} />
            <div className="ligne" style={{ gap: 8 }}>
              <button className="btn petit or" onClick={() => { enregistrer(brouillon === original ? undefined : brouillon); setBrouillon(null); }}>Enregistrer</button>
              <button className="btn petit" onClick={() => setBrouillon(null)}>Annuler</button>
              <span className="espace" />
              {estModifie && <button className="btn petit" onClick={() => { enregistrer(undefined); setBrouillon(null); }}>Revenir au texte du livre</button>}
              <span className="petit doux">Sélectionne puis G, I ou S (Ctrl+B, I, U) · « - » en début de ligne : liste · « ---- » seul sur une ligne : séparation</span>
            </div>
          </>
        )}
      {pied !== undefined && <div className="ligne" style={{ gap: 8, alignItems: 'flex-start' }}><div style={{ flex: 1 }}>{pied}</div>{actions}{outils}</div>}
    </>
  );
}
