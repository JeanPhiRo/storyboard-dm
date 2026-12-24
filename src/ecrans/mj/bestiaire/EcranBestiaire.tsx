// Bestiaire : profils des créatures de l'aventure.
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';
import { Md } from '../../../composants/Md';
import type { Monstre } from '../../../modele/pack';

const CARAC = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
const mod = (v: number) => Math.floor((v - 10) / 2);
const signe = (m: number) => (m >= 0 ? `+${m}` : `−${-m}`);

/** « 9 m » → « 6 cases » (cases de 1,50 m) ; rien si la vitesse est plus complexe. */
function enCases(vitesse: string): string {
  const m = /^(\d+(?:,\d+)?) m$/.exec(vitesse.trim());
  return m ? `${Math.floor(parseFloat(m[1].replace(',', '.')) / 1.5)} cases` : '';
}

/** Ce que la créature fait à son tour : attaques, puis traits. */
function Tour({ m }: { m: Monstre }) {
  return (
    <>
      {m.actions.map((a) => (
        <div key={a.nom} className={`fiche-rang ${a.attaque ? 'attaque' : ''}`}>
          <span className="fiche-nom">{a.nom}</span>
          {a.attaque ? (
            <>
              <span><span className="n fiche-toucher">{a.attaque.toucher}</span> <span className="petit doux">toucher</span></span>
              <span><strong className="fiche-degats">{a.attaque.degats}</strong> <span className="petit doux">{a.attaque.detail}</span></span>
              <span className="petit"><span className="doux">{a.attaque.genre}</span><br />{a.attaque.portee}</span>
            </>
          ) : <span className="petit">{a.texte}</span>}
        </div>
      ))}
      {m.traits.map((t) => (
        <div key={t.nom} className="fiche-rang">
          <span className="fiche-nom">{t.nom}</span>
          <span className="petit">{t.etiquette && <span className="pastille fiche-etiquette">{t.etiquette}</span>}{t.texte}</span>
        </div>
      ))}
    </>
  );
}

function Caracteristiques({ m }: { m: Monstre }) {
  const max = Math.max(...m.carac);
  return (
    <div className="fiche-carac">
      {m.carac.map((v, i) => (
        <div key={CARAC[i]}><div className="lab">{CARAC[i]}</div><div className={`n ${v === max ? 'forte' : ''}`}>{signe(mod(v))}</div><div className="petit doux">{v}</div></div>
      ))}
    </div>
  );
}

export function Portrait({ packId, m }: { packId: string; m: Monstre }) {
  const url = useImage(packId, m.illustration);
  if (!url) return null;
  // Pack plus ancien sans cadrage de portrait : on montre l'illustration entière, réduite.
  if (!m.portrait) return <div className="fiche-portrait"><img src={url} alt="" style={{ position: 'static', width: '100%', height: '100%', objectFit: 'contain' }} /></div>;
  const { x, y, taille } = m.portrait;
  return (
    <div className="fiche-portrait">
      <img src={url} alt="" style={{ width: `${100 / taille}%`, transform: `translate(${-x * 100}%, ${-y * 100}%)` }} />
    </div>
  );
}

/** Version réduite, pour l'écran de combat. */
export function ProfilMonstre({ m, packId, surtitre }: { m: Monstre; packId: string; surtitre: string }) {
  return (
    <>
      <div className="ligne" style={{ flexWrap: 'nowrap' }}>
        <Portrait packId={packId} m={m} />
        <div style={{ flex: 1 }}><div className="lab">{surtitre}</div><h2 className="t" style={{ fontSize: 24 }}>{m.nom}</h2></div>
        <div className="fiche-mini"><div className="lab">CA</div><div className="n">{m.ca}</div></div>
        <div className="fiche-mini"><div className="lab">PV</div><div className="n">{m.pv}</div></div>
        <div className="fiche-mini"><div className="lab">Vit.</div><div className="t">{m.vitesse}</div></div>
      </div>
      <Tour m={m} />
      <Caracteristiques m={m} />
      {m.details && <span className="petit doux">{m.details}</span>}
    </>
  );
}

function FicheMonstre({ m, packId }: { m: Monstre; packId: string }) {
  const url = useImage(packId, m.illustration);
  const tactique = m.tactique ?? [];
  const competences = m.competences ?? [];
  return (
    <>
      <section className={`fiche-tete ${url ? 'avec-image' : ''}`}>
        <div className="fiche-presentation">
          {url && <div className={`fiche-image ${m.detouree ? 'detouree' : ''}`}><img src={url} alt={`Illustration : ${m.nom}`} /></div>}
          <div className="fiche-texte">
            <div><h1 className="t">{m.nom}</h1><div className="doux petit">{m.type}</div></div>
            {m.description && <Md texte={m.description} />}
          </div>
        </div>
        <div className="fiche-chiffres">
          <div className="tuile"><div className="lab">Armure</div><div className="n">{m.ca}</div><div className="petit doux">{m.caNote}</div></div>
          <div className="tuile"><div className="lab">PV</div><div className="n">{m.pv}</div><div className="petit doux">{m.pvDes}</div></div>
          <div className="tuile"><div className="lab">Vitesse</div><div className="t">{m.vitesse}</div><div className="petit doux">{enCases(m.vitesse)}</div></div>
          <div className="tuile"><div className="lab">Danger</div><div className="n">{m.fp}</div><div className="petit doux">{m.px} PX</div></div>
        </div>
      </section>
      <section className="carte"><h2 className="t">À son tour</h2><Tour m={m} /></section>
      <section className="carte"><Caracteristiques m={m} /></section>
      <div className={tactique.length > 0 ? 'grille2' : ''}>
        {tactique.length > 0 && (
          <section className="carte"><h2 className="t">Comment le jouer</h2><ul className="fiche-liste">{tactique.map((t) => <li key={t}>{t}</li>)}</ul></section>
        )}
        {(competences.length > 0 || m.details) && (
          <section className="carte">
            <h2 className="t">Sens et compétences</h2>
            {competences.length > 0
              ? <dl className="fiche-competences">{competences.map((c) => <div key={c.nom}><dt>{c.nom}</dt><dd>{c.valeur}</dd></div>)}</dl>
              : <span className="doux">{m.details}</span>}
          </section>
        )}
      </div>
    </>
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
        <FicheMonstre m={m} packId={aventure.id} />
        {ou.length > 0 && (
          <section className="carte">
            <h2 className="t">Où le rencontrer</h2>
            <div className="onglets">
              {ou.map((s) => (
                <button key={s.id} className="puce fiche-lieu" title={s.creatures.filter((c) => c.monstre === m.id && c.note).map((c) => c.note).join(', ') || undefined}
                  onClick={() => { useMagasin.getState().maj((_, p) => ({ ...p, sceneCourante: s.id })); aller('storyboard'); }}>
                  {s.numero !== undefined ? `Zone ${s.numero} · ` : ''}{s.titre}
                  <strong>× {s.creatures.filter((c) => c.monstre === m.id).reduce((n, c) => n + c.nombre, 0)}</strong>
                </button>
              ))}
            </div>
          </section>
        )}
        {m.savoirPlus && (
          <details key={m.id} className="carte fiche-plus"><summary className="t">En savoir plus</summary><Md texte={m.savoirPlus} className="doux" /></details>
        )}
      </main>
    </>
  );
}
