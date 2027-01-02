// Introduction de l'aventure : contexte, chapitre, amorce et préparation, avant la première scène.
import { useState } from 'react';
import { useMagasin } from '../../../etat/magasin';
import { Md } from '../../../composants/Md';
import { TexteModifiable } from '../../../composants/TexteModifiable';
import { annulerPrise, dejaLivre, dejaPris, prendreObjet } from '../../../services/inventaire';
import { ApercuJoueurs } from './ApercuJoueurs';
import { EnteteEtape } from './EnteteEtape';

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
        <EnteteEtape sceneId="intro" surtitre="Avant la première scène" titre="Introduction de l’aventure" />
        <div className="onglets" role="tablist">
          {sections.map((x, i) => (
            <button key={x.id} role="tab" className="puce" aria-selected={i === onglet} aria-pressed={i === onglet} onClick={() => setOnglet(i)}>{x.titre}</button>
          ))}
        </div>
        {/* Une section sans texte d'origine n'a pas de cadre « Réservé au MJ », même si un ancien texte modifié existe. */}
        {s && s.texte.trim() !== '' && (
          <section key={`${s.id}-texte`} className="carte style-lire" role="tabpanel">
            <TexteModifiable original={s.texte} modifie={textes[`intro/${s.id}/texte`]} enregistrer={(v) => ecrireTexte(`intro/${s.id}/texte`, v)} vide="Pas de texte."
              titre={<>{s.reserveMJ && <div className="t titre-mj">Réservé au MJ</div>}<h2 className="t" style={{ fontSize: 22 }}>{s.titre}</h2></>} />
          </section>
        )}
        {s?.lire.map((t, i) => (
          <section key={`${s.id}-lire-${i}`} className="carte lire texte-a-lire">
            <TexteModifiable original={t} modifie={textes[`intro/${s.id}/lire/${i}`]} enregistrer={(v) => ecrireTexte(`intro/${s.id}/lire/${i}`, v)}
              titre={<div className="lab" style={{ color: 'var(--or)' }}>À lire aux joueurs</div>} />
          </section>
        ))}
        {s?.cadresMJ.map((c) => (
          <section key={`${s.id}-${c.id}`} className="carte style-lire">
            <TexteModifiable original={c.texte} modifie={textes[`intro/${c.id}/texte`]} enregistrer={(v) => ecrireTexte(`intro/${c.id}/texte`, v)}
              titre={<><div className="t titre-mj">Réservé au MJ</div><h2 className="t" style={{ fontSize: 22 }}>{c.titre}</h2></>} />
          </section>
        ))}
        {s?.objets.map((id) => {
          const o = aventure.objets.find((x) => x.id === id);
          if (!o) return null;
          const deja = dejaPris(partie, o.id), livre = dejaLivre(aventure, partie, o.id);
          return (
            <section key={id} className="carte">
              <div className="ligne"><h3 className="t">{o.nom}</h3><span className="espace" />{o.valeurPo !== undefined && <span><span className="n" style={{ fontSize: 20 }}>{o.valeurPo}</span> po</span>}</div>
              {o.description && <Md texte={o.description} />}
              <div className="ligne"><button className="btn" disabled={deja || livre} onClick={() => maj((av, p) => prendreObjet(av, p, o.id))}>{livre ? 'Livré' : deja ? 'Dans l’inventaire du groupe' : 'Ajouter à l’inventaire du groupe'}</button>{deja && !livre && <button className="btn" onClick={() => maj((av, p) => annulerPrise(av, p, o.id))}>Retirer</button>}</div>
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
