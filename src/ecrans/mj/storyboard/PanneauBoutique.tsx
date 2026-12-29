// Boutique d'un marchand, sur son étape : prix, stock, vente au groupe. Jamais montrée aux joueurs.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { Article, Boutique } from '../../../modele/pack';
import { acheter, annulerAchat, corrigerArticle, ecrirePrix, enCuivre, etatArticle, payer } from '../../../services/boutique';

const PIECES = [['po', 'or'], ['pa', 'argent'], ['pc', 'cuivre']] as const;

export function PanneauBoutique({ boutique }: { boutique: Boutique }) {
  const { partie, maj } = useMagasin();
  const [ouvert, setOuvert] = useState<string>();
  if (!partie) return null;
  const achats = partie.inventaire.filter((o) => o.achat?.boutique === boutique.id);
  return (
    <div className="boutique">
      <section className="carte boutique-articles">
        <div className="boutique-ligne boutique-entete lab"><span>Article</span><span>Prix</span><span>Stock</span><span /></div>
        {boutique.articles.map((a) => <LigneArticle key={a.id} boutique={boutique} article={a} ouvert={ouvert === a.id} basculer={() => setOuvert(ouvert === a.id ? undefined : a.id)} fermer={() => setOuvert(undefined)} />)}
      </section>
      <div className="boutique-cote">
        <section className="carte">
          <h2 className="t">Bourse commune</h2>
          <div className="boutique-pieces">{PIECES.map(([k, metal]) => <span key={k}><i className={`piece ${metal}`} /><strong className="n">{partie.bourse[k]}</strong> <span className="doux">{k}</span></span>)}</div>
        </section>
        <section className="carte">
          <h2 className="t">Achats du groupe</h2>
          {achats.length === 0 && <span className="petit doux">Rien pour l’instant.</span>}
          {[...achats].reverse().map((o) => (
            <div key={o.id} className="boutique-achat">
              <span><strong className="petit">{o.nom}</strong><span className="petit doux">{ecrirePrix(o.achat!.prixPc)}</span></span>
              <button className="btn petit" title="L’argent revient dans la bourse, l’article dans la boutique" onClick={() => maj((_, p) => annulerAchat(p, boutique, o.id))}>Annuler</button>
            </div>
          ))}
        </section>
        {boutique.note && <section className="carte"><h2 className="t">Bon à savoir</h2><p className="petit sans-marge">{boutique.note}</p></section>}
      </div>
    </div>
  );
}

function LigneArticle({ boutique, article, ouvert, basculer, fermer }: { boutique: Boutique; article: Article; ouvert: boolean; basculer: () => void; fermer: () => void }) {
  const { partie, maj } = useMagasin();
  const [quantite, setQuantite] = useState(1);
  if (!partie) return null;
  const { prixPc, stock } = etatArticle(partie, boutique, article);
  const total = prixPc * quantite;
  const apres = payer(partie.bourse, total);
  const corrige = prixPc !== article.prixPc;
  const refus = quantite > stock ? 'Stock insuffisant' : !apres ? `Il manque ${ecrirePrix(total - enCuivre(partie.bourse))}` : undefined;
  return (
    <div className={`boutique-article ${ouvert ? 'ouvert' : ''} ${stock === 0 ? 'epuise' : ''}`}>
      <div className="boutique-ligne">
        <span className="boutique-nom"><strong>{article.nom}</strong>{article.description && <span className="petit doux">{article.description}</span>}</span>
        <span className={corrige ? 'boutique-corrige' : ''} title={corrige ? `Prix d’origine : ${ecrirePrix(article.prixPc)}` : undefined}>{ecrirePrix(prixPc)}</span>
        <span>{stock || 'Épuisé'}</span>
        <button className={`btn petit ${ouvert ? '' : 'contour-or'}`} aria-expanded={ouvert} aria-label={`${ouvert ? 'Fermer' : 'Vendre'} : ${article.nom}`} onClick={() => { setQuantite(1); basculer(); }}>{ouvert ? 'Fermer' : 'Vendre'}</button>
      </div>
      {ouvert && (
        <div className="boutique-vente">
          <div className="boutique-quantite" role="group" aria-label="Quantité">
            <button className="btn petit" aria-label="Un de moins" disabled={quantite <= 1} onClick={() => setQuantite(quantite - 1)}>−</button>
            <strong className="n">{quantite}</strong>
            <button className="btn petit" aria-label="Un de plus" disabled={quantite >= stock} onClick={() => setQuantite(quantite + 1)}>+</button>
          </div>
          <button className="btn or" disabled={!!refus} onClick={() => { maj((_, p) => acheter(p, boutique, article, quantite)); fermer(); }}>Vendre pour {ecrirePrix(total)}</button>
          {refus ? <span className="petit boutique-refus">{refus}</span> : apres && <span className="petit doux">Il restera {ecrirePrix(enCuivre(apres)).replace('Gratuit', '0 po')}</span>}
          <div className="boutique-corrections"><span className="petit doux">Marchandage ou erreur :</span>
          <Correction libelle="Prix (po)" valeur={String(prixPc / 100).replace('.', ',')} changer={(v) => maj((_, p) => corrigerArticle(p, boutique, article, { prixPc: Math.round(v * 100) }))} />
          <Correction libelle="Stock" valeur={String(stock)} changer={(v) => maj((_, p) => corrigerArticle(p, boutique, article, { stock: Math.floor(v) }))} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Valeur corrigée par le MJ, prise en compte en quittant le champ. */
function Correction({ libelle, valeur, changer }: { libelle: string; valeur: string; changer: (v: number) => void }) {
  return (
    <label className="boutique-correction petit doux">{libelle}
      <input key={valeur} className="champ" inputMode="decimal" defaultValue={valeur} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        onBlur={(e) => { const v = Number(e.target.value.trim().replace(',', '.')); if (e.target.value.trim() && Number.isFinite(v) && v >= 0) { if (e.target.value !== valeur) changer(v); } else e.target.value = valeur; }} />
    </label>
  );
}
