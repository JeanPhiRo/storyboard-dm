// Note du MJ : se lit mise en forme, s'écrit dès qu'on clique dessus, s'enregistre à la frappe.
import { useRef, useState, type ReactNode } from 'react';
import { Md } from './Md';
import { BarreMiseEnForme, useMiseEnForme } from './MiseEnForme';

export function NoteLibre({ titre, nom, valeur, changer, aide }: { titre: ReactNode; /** Nom lu par les lecteurs d'écran. */ nom: string; valeur: string; changer: (texte: string) => void; aide?: string }) {
  const [ouverte, setOuverte] = useState(false);
  const zone = useRef<HTMLTextAreaElement>(null);
  const outils = useMiseEnForme(zone, changer);
  return (
    <div className="note-libre" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOuverte(false); }}>
      <div className="ligne note-tete">{titre}<span className="espace" />
        <BarreMiseEnForme outils={outils} avant={() => { if (!ouverte) setOuverte(true); return ouverte; }} />
      </div>
      {ouverte
        ? <textarea ref={zone} className="champ" autoFocus value={valeur} aria-label={nom} placeholder={aide} onKeyDown={outils.raccourcis}
            onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)} onChange={(e) => changer(e.target.value)} />
        : <div className="champ note-lue" role="button" tabIndex={0} aria-label={`Écrire : ${nom}`} onClick={() => setOuverte(true)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setOuverte(true); } }}>
            {valeur.trim() ? <Md texte={valeur} /> : <span className="doux">{aide}</span>}
          </div>}
    </div>
  );
}
