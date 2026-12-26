// Introduction de l'aventure : contexte, chapitre, amorce et préparation, avant la première scène.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { Md } from '../../../composants/Md';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import { ajouterObjet } from '../../../services/partie';
import { ApercuJoueurs } from './ApercuJoueurs';
import { NavEtapes } from './NavEtapes';
import { Miniature } from './Miniature';
import { StatutsEtape } from './StatutsEtape';

export function Introduction() {
  const { aventure, partie, maj, textes, ecrireTexte } = useMagasin();
  const [onglet, setOnglet] = useState(0);
  if (!aventure || !partie) return null;
  const sections = aventure.introduction;
  const s = sections[Math.min(onglet, sections.length - 1)];
  const prep = sections.flatMap((x) => x.liste.map((t, i) => ({ t, k: `intro:${x.id}:${i}` })));
  return (
    <>
      <main className="principal">
        <div className="ligne fin" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
          <Miniature sceneId="intro" />
          <div style={{ flex: '1 1 240px', minWidth: 0 }}><div className="lab">Avant la première scène</div><h1 className="t">Introduction de l’aventure</h1></div>
          <StatutsEtape sceneId="intro" />
        </div>
        <div className="ligne"><span className="espace" /><NavEtapes /></div>
        <div className="onglets" role="tablist">
          {sections.map((x, i) => (
            <button key={x.id} role="tab" className="puce" aria-selected={i === onglet} aria-pressed={i === onglet} onClick={() => setOnglet(i)}>{x.titre}</button>
          ))}
        </div>
        {/* Une section sans texte d'origine n'a pas de cadre « Réservé au MJ », même si un ancien texte modifié existe. */}
        {s && s.texte.trim() !== '' && (
          <section key={`${s.id}-texte`} className="carte style-lire" role="tabpanel">
            <TexteModifiable original={s.texte} modifie={textes[`intro/${s.id}/texte`]} enregistrer={(v) => ecrireTexte(`intro/${s.id}/texte`, v)} vide="Pas de texte."
              titre={<>{s.reserveMJ && <div className="lab">Réservé au MJ</div>}<h2 className="t" style={{ fontSize: 22 }}>{s.titre}</h2></>} />
          </section>
        )}
        {s?.lire.map((t, i) => (
          <section key={`${s.id}-lire-${i}`} className="carte lire">
            <TexteModifiable original={t} modifie={textes[`intro/${s.id}/lire/${i}`]} enregistrer={(v) => ecrireTexte(`intro/${s.id}/lire/${i}`, v)}
              titre={<div className="lab" style={{ color: 'var(--or)' }}>À lire aux joueurs</div>} />
          </section>
        ))}
        {s?.cadresMJ.map((c) => (
          <section key={`${s.id}-${c.id}`} className="carte style-lire">
            <TexteModifiable original={c.texte} modifie={textes[`intro/${c.id}/texte`]} enregistrer={(v) => ecrireTexte(`intro/${c.id}/texte`, v)}
              titre={<><div className="lab">Réservé au MJ</div><h2 className="t" style={{ fontSize: 22 }}>{c.titre}</h2></>} />
          </section>
        ))}
        {s?.objets.map((id) => {
          const o = aventure.objets.find((x) => x.id === id);
          if (!o) return null;
          const deja = partie.inventaire.some((i) => i.id === o.id);
          return (
            <section key={id} className="carte">
              <div className="ligne"><h3 className="t">{o.nom}</h3><span className="espace" />{o.valeurPo !== undefined && <span><span className="n" style={{ fontSize: 20 }}>{o.valeurPo}</span> po</span>}</div>
              {o.description && <Md texte={o.description} />}
              <div><button className="btn" disabled={deja} onClick={() => maj((_, p) => ajouterObjet(p, o.id, o.nom, o.valeurPo, o.monnaie))}>{deja ? 'Dans l’inventaire du groupe' : 'Ajouter à l’inventaire du groupe'}</button></div>
            </section>
          );
        })}
      </main>
      <aside className="cote">
        <ApercuJoueurs />
        {/* La préparation est affichée quel que soit l'onglet (cases rangées par section d'origine). */}
        {prep.length > 0 && (
          <section className="carte">
            <div className="lab">À faire avant de jouer</div>
            {prep.map(({ t, k }) => (
              <label key={k} className="coche">
                <input type="checkbox" checked={!!partie.notes[k]} onChange={() => maj((_, p) => ({ ...p, notes: { ...p.notes, [k]: p.notes[k] ? '' : '1' } }))} />
                <span>{t}</span>
              </label>
            ))}
          </section>
        )}
      </aside>
    </>
  );
}
