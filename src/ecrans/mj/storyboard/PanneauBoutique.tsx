// Boutique d'un marchand, sur son étape : vente au groupe, rachat de ses objets, prix et stock corrigés sur place.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import type { Article, Boutique } from '../../../modele/pack';
import { acheter, annulerAchat, annulerRachat, bourseMarchand, corrigerArticle, corrigerBourse, ecrirePrix, enCuivre, etatArticle, lirePrix, payer, prixDeRachat, racheter } from '../../../services/boutique';
import { ecranPour } from '../../../services/partie';

const PIECES = [['po', 'or'], ['pa', 'argent'], ['pc', 'cuivre']] as const;
const montant = (pc: number) => (pc === 0 ? '0 po' : ecrirePrix(pc));

export function AfficherBoutique({ boutique }: { boutique: Boutique }) {
  const { partie, maj } = useMagasin();
  const affichee = partie?.ecran.boutique === boutique.id;
  return <button className="btn plateau-joueurs" aria-pressed={affichee} title={affichee ? 'Cliquer pour la retirer : les joueurs reverront l’illustration' : 'Articles, prix et stock. L’argent du marchand reste caché'}
    onClick={() => maj((av, p) => ({ ...p, ecran: affichee ? ecranPour(av, p, 'illustration') : { ...ecranPour(av, p, 'illustration'), boutique: boutique.id } }))}>{affichee ? '✓ Liste affichée aux joueurs' : 'Afficher la liste aux joueurs'}</button>;
}

export function PanneauBoutique({ boutique }: { boutique: Boutique }) {
  const { aventure, partie, maj } = useMagasin();
  const [ouvert, setOuvert] = useState<string>();
  if (!aventure || !partie) return null;
  const achats = partie.inventaire.filter((o) => o.achat?.boutique === boutique.id);
  const rachats = partie.boutiques?.[boutique.id]?.rachats ?? [];
  const marchand = aventure.pnj.find((x) => x.id === boutique.pnj)?.nom ?? 'Marchand';
  return (
    <div className="boutique">
      <section className="carte boutique-articles">
        <div className="boutique-ligne boutique-entete lab"><span>Article</span><span>Prix</span><span>Stock</span><span /></div>
        {boutique.articles.map((a) => <LigneArticle key={a.id} boutique={boutique} article={a} ouvert={ouvert === a.id} basculer={() => setOuvert(ouvert === a.id ? undefined : a.id)} fermer={() => setOuvert(undefined)} />)}
      </section>
      <div className="boutique-cote">
        <section className="carte">
          <h2 className="t">Bourse du groupe</h2>
          <div className="boutique-pieces">{PIECES.map(([k, metal]) => <span key={k}><i className={`piece ${metal}`} /><strong className="n">{partie.bourse[k]}</strong> <span className="doux">{k}</span></span>)}</div>
          <h2 className="t">Bourse du marchand</h2>
          <div className="boutique-marchand"><span className="petit doux">{marchand}</span>
            <Valeur libelle={`Argent de ${marchand}`} texte={montant(bourseMarchand(partie, boutique))} changer={(t) => { const v = lirePrix(t); if (v !== undefined) maj((_, p) => corrigerBourse(p, boutique, v)); }} /></div>
        </section>
        <Rachat boutique={boutique} />
        {(achats.length > 0 || rachats.length > 0) && <section className="carte">
          <h2 className="t">Échanges</h2>
          {[...rachats].reverse().map((v) => <Echange key={v.id} nom={v.nom} detail={`Racheté ${montant(v.prixPc)}`} impossible={!payer(partie.bourse, v.prixPc)} annuler={() => maj((_, p) => annulerRachat(p, boutique, v.id))} />)}
          {[...achats].reverse().map((o) => <Echange key={o.id} nom={o.nom} detail={`Vendu ${montant(o.achat!.prixPc)}`} annuler={() => maj((_, p) => annulerAchat(p, boutique, o.id))} />)}
        </section>}
        {boutique.note && <section className="carte"><h2 className="t">Bon à savoir</h2><p className="petit sans-marge">{boutique.note}</p></section>}
      </div>
    </div>
  );
}

function Echange({ nom, detail, impossible, annuler }: { nom: string; detail: string; impossible?: boolean; annuler: () => void }) {
  return (
    <div className="boutique-achat">
      <span><strong className="petit">{nom}</strong><span className="petit doux">{detail}</span></span>
      <button className="btn petit" disabled={impossible} aria-label={`Annuler : ${nom}`} title={impossible ? 'Le groupe n’a plus assez d’argent pour rembourser' : 'Tout revient à sa place'} onClick={annuler}>Annuler</button>
    </div>
  );
}

/** Un objet de l'inventaire, ou tout autre objet tapé par le MJ (l'épée d'un gobelin). */
function Rachat({ boutique }: { boutique: Boutique }) {
  const { aventure, partie, maj } = useMagasin();
  const [nom, setNom] = useState('');
  const [prix, setPrix] = useState('');
  if (!aventure || !partie) return null;
  const boutiques = aventure.boutiques ?? [];
  const objet = partie.inventaire.find((o) => o.nom === nom);
  const pc = lirePrix(prix);
  const manque = pc !== undefined && pc > bourseMarchand(partie, boutique);
  const choisir = (v: string) => {
    setNom(v);
    const propose = prixDeRachat(boutiques, v, partie.inventaire.find((o) => o.nom === v));
    if (propose !== undefined) setPrix(montant(propose));
  };
  return (
    <section className="carte">
      <h2 className="t">Racheter au groupe</h2>
      <form className="boutique-rachat" onSubmit={(e) => { e.preventDefault(); if (pc === undefined || manque || !nom.trim()) return; maj((_, p) => racheter(p, boutique, nom, pc, objet)); setNom(''); setPrix(''); }}>
        <input className="champ" list="objets-rachat" placeholder="Objet du groupe ou autre" aria-label="Objet à racheter" value={nom} onChange={(e) => choisir(e.target.value)} />
        <datalist id="objets-rachat">{[...new Set([...partie.inventaire.map((o) => o.nom), ...boutiques.flatMap((b) => b.articles.map((a) => a.nom))])].map((n) => <option key={n} value={n} />)}</datalist>
        <div><input className="champ" placeholder="Prix" aria-label="Prix de rachat" title="En po, sinon préciser : 5 pa" value={prix} onChange={(e) => setPrix(e.target.value)} />
          <button className="btn petit contour-or" type="submit" disabled={pc === undefined || manque || !nom.trim()}>Racheter</button></div>
      </form>
      <span className={`petit ${manque ? 'boutique-refus' : 'doux'}`}>{manque ? 'Le marchand n’a pas assez d’argent' : 'Prix proposé : la moitié, à négocier. Un trésor garde sa valeur.'}</span>
    </section>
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
        <span className="boutique-prix"><Valeur libelle={`Prix : ${article.nom}`} texte={ecrirePrix(prixPc)} corrige={corrige} aide={corrige ? `Prix de départ : ${ecrirePrix(article.prixPc)}. Cliquer pour changer` : undefined}
          changer={(t) => { const v = lirePrix(t); if (v !== undefined) maj((_, p) => corrigerArticle(p, boutique, article, { prixPc: v })); }} />
          {corrige && <s className="petit doux">{ecrirePrix(article.prixPc)}</s>}</span>
        <Valeur libelle={`Stock : ${article.nom}`} texte={stock === 0 ? 'Épuisé' : String(stock)} changer={(t) => { if (/^\d+$/.test(t.trim())) maj((_, p) => corrigerArticle(p, boutique, article, { stock: Number(t) })); }} />
        <button className={`btn petit ${ouvert ? '' : 'contour-or'}`} aria-expanded={ouvert} disabled={stock === 0 && !ouvert} aria-label={`${ouvert ? 'Fermer' : 'Vendre'} : ${article.nom}`} onClick={() => { setQuantite(1); basculer(); }}>{ouvert ? 'Fermer' : 'Vendre'}</button>
      </div>
      {ouvert && (
        <div className="boutique-vente">
          <div className="boutique-quantite" role="group" aria-label="Quantité">
            <button className="btn petit" aria-label="Un de moins" disabled={quantite <= 1} onClick={() => setQuantite(quantite - 1)}>−</button>
            <strong className="n">{quantite}</strong>
            <button className="btn petit" aria-label="Un de plus" disabled={quantite >= stock} onClick={() => setQuantite(quantite + 1)}>+</button>
          </div>
          <button className="btn or" disabled={!!refus} onClick={() => { maj((_, p) => acheter(p, boutique, article, quantite)); fermer(); }}>Vendre pour {montant(total)}</button>
          {refus ? <span className="petit boutique-refus">{refus}</span> : apres && <span className="petit doux">Il restera {montant(enCuivre(apres))}</span>}
        </div>
      )}
    </div>
  );
}

/** Valeur que le MJ change en cliquant dessus. Entrée ou clic ailleurs : gardée ; Échap ou saisie illisible : rien ne change. */
function Valeur({ libelle, texte, corrige, aide, changer }: { libelle: string; texte: string; corrige?: boolean; aide?: string; changer: (texte: string) => void }) {
  const [saisie, setSaisie] = useState(false);
  if (!saisie) return <button className={`boutique-valeur ${corrige ? 'corrige' : ''}`} aria-label={`${libelle}, ${texte}`} title={aide ?? 'Cliquer pour changer'} onClick={() => setSaisie(true)}>{texte}</button>;
  return <input className="champ boutique-saisie" aria-label={libelle} autoFocus defaultValue={texte} onFocus={(e) => e.target.select()}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = texte; e.currentTarget.blur(); } }}
    onBlur={(e) => { if (e.target.value !== texte) changer(e.target.value); setSaisie(false); }} />;
}
