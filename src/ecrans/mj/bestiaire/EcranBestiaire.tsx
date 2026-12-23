// Bestiaire : profils des créatures de l'aventure.
import { useMagasin } from '../../../etat/magasin';
import { ImagePack } from '../../../composants/ImagePack';
import { Md } from '../../../composants/Md';
import type { Monstre } from '../../../modele/pack';

const CARAC = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
const mod = (v: number) => { const m = Math.floor((v - 10) / 2); return m >= 0 ? `+${m}` : `${m}`; };

export function ProfilMonstre({ m, compact }: { m: Monstre; compact?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="ligne" style={{ gap: 20 }}>
        <div><div className="lab">CA</div><span className="n" style={{ fontSize: 26 }}>{m.ca}</span>{m.caNote && <div className="petit doux">{m.caNote}</div>}</div>
        <div><div className="lab">PV</div><span className="n" style={{ fontSize: 26 }}>{m.pv}</span>{m.pvDes && <div className="petit doux">{m.pvDes}</div>}</div>
        <div><div className="lab">Vitesse</div><span style={{ fontSize: 20 }}>{m.vitesse}</span></div>
        <div><div className="lab">FP</div><span className="n" style={{ fontSize: 20 }}>{m.fp}</span><div className="petit doux">{m.px} PX</div></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 6 }}>
        {m.carac.map((v, i) => (
          <div key={i} className="tuile" style={{ textAlign: 'center', padding: 6 }}><div className="lab">{CARAC[i]}</div><div className="n" style={{ fontSize: 18 }}>{v}</div><div className="petit doux">{mod(v)}</div></div>
        ))}
      </div>
      {m.details && <span className="petit doux">{m.details}</span>}
      <div className={compact ? '' : 'grille2'} style={{ display: compact ? 'flex' : undefined, flexDirection: 'column', gap: 12 }}>
        {m.traits.length > 0 && (
          <div className="carte" style={{ padding: 14 }}>
            <h3 className="t">Traits</h3>
            {m.traits.map((t) => <div key={t.nom} className="petit"><strong>{t.nom}.</strong> {t.texte}</div>)}
          </div>
        )}
        <div className="carte" style={{ padding: 14 }}>
          <h3 className="t">Actions</h3>
          {m.actions.map((a) => (
            <div key={a.nom} className="tuile ligne" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 10 }}>
              <span className="pastille" style={{ background: 'var(--action)', color: 'var(--or)' }}>Action</span>
              <span className="petit"><strong>{a.nom}.</strong> {a.texte}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EcranBestiaire() {
  const { aventure, monstreSel, aller } = useMagasin();
  if (!aventure) return null;
  const m = aventure.monstres.find((x) => x.id === monstreSel) ?? aventure.monstres[0];
  if (!m) return <main className="principal"><div className="vide">Aucune créature dans ce pack.</div></main>;
  const ou = aventure.scenes.filter((s) => s.creatures.some((c) => c.monstre === m.id));
  return (
    <>
      <div style={{ flex: '0 0 260px', borderRight: '1px solid var(--bordure)', padding: 16, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
        <h1 className="t" style={{ fontSize: 24 }}>Bestiaire</h1>
        <div className="lab">{aventure.monstres.length} profils</div>
        {aventure.monstres.map((x) => {
          const sel = x.id === m.id;
          const lieux = aventure.scenes.filter((s) => s.creatures.some((c) => c.monstre === x.id));
          return (
            <button key={x.id} onClick={() => aller('bestiaire', { monstre: x.id })} style={{ textAlign: 'left', padding: 10, borderRadius: 12, border: `1px solid ${sel ? 'var(--or)' : 'transparent'}`, background: sel ? 'var(--creux)' : 'transparent' }}>
              <div className="ligne"><strong className="petit">{x.nom}</strong><span className="espace" /><span className="petit doux">FP {x.fp}</span></div>
              <div className="petit doux">{lieux.map((s) => s.numero !== undefined ? `zone ${s.numero}` : s.titre).join(', ')}</div>
            </button>
          );
        })}
      </div>
      <main className="principal">
        <div className="ligne" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 20 }}>
          <ImagePack packId={aventure.id} chemin={m.illustration} alt={`Illustration : ${m.nom}`} vide="Pas d’illustration" style={{ width: 240, aspectRatio: '1 / 1', flex: '0 0 240px' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <div className="lab">{m.type}</div>
            <h1 className="t" style={{ margin: 0 }}>{m.nom}</h1>
            {m.description && <Md texte={m.description} className="doux" />}
          </div>
        </div>
        <ProfilMonstre m={m} />
        {ou.length > 0 && (
          <section className="carte">
            <h2 className="t">Dans cette partie</h2>
            {ou.map((s) => (
              <button key={s.id} className="tuile ligne" style={{ border: 0, textAlign: 'left' }} onClick={() => { useMagasin.getState().maj((_, p) => ({ ...p, sceneCourante: s.id })); aller('storyboard'); }}>
                <span>{s.groupe ? `${s.groupe} · ` : ''}{s.numero !== undefined ? `${s.numero} · ` : ''}{s.titre}</span><span className="espace" />
                <span className="petit doux">{s.creatures.filter((c) => c.monstre === m.id).map((c) => `${c.nombre} × ${m.nom}${c.note ? ` (${c.note})` : ''}`).join(', ')}</span>
              </button>
            ))}
          </section>
        )}
      </main>
    </>
  );
}
