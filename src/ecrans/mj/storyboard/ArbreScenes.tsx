import { useMagasin } from '../../../etat/magasin';

// Arborescence : introduction, puis chapitres, groupes de lieux et scènes avec leur statut.
export function ArbreScenes() {
  const { aventure, partie, maj, aller } = useMagasin();
  if (!aventure || !partie) return null;
  const ouvrir = (id: string) => { maj((_, p) => ({ ...p, sceneCourante: id })); aller('storyboard'); };
  const courant = partie.sceneCourante;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {aventure.introduction.length > 0 && (
        <button className="arbre" aria-current={courant === 'intro'} onClick={() => ouvrir('intro')}>
          <span className={`point ${partie.scenes.intro?.statut ?? ''}`} />Introduction
        </button>
      )}
      {aventure.chapitres.map((ch) => {
        const scenes = aventure.scenes.filter((s) => s.chapitre === ch.id);
        let groupe: string | undefined;
        return (
          <div key={ch.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div className="lab" style={{ padding: '10px 4px 4px' }}>{ch.numero}<sup>re</sup> partie · {ch.titre}</div>
            {scenes.map((s) => {
              const entete = s.groupe && s.groupe !== groupe ? s.groupe : null;
              groupe = s.groupe;
              return (
                <div key={s.id}>
                  {entete && <div style={{ padding: '6px 8px', fontSize: 14, fontWeight: 600 }}>{entete}</div>}
                  <button className="arbre" style={{ paddingLeft: s.groupe ? 20 : 8 }} aria-current={courant === s.id} onClick={() => ouvrir(s.id)}>
                    <span className={`point ${partie.scenes[s.id]?.statut ?? ''}`} />
                    {s.numero !== undefined && <span className="n" style={{ width: 16 }}>{s.numero}</span>}
                    {s.titre}
                  </button>
                </div>
              );
            })}
          </div>
        );
      })}
      <div className="ligne petit doux" style={{ padding: '12px 8px 0', gap: 10 }}>
        <span style={{ color: 'var(--soin)' }}>● terminée</span><span style={{ color: 'var(--alerte)' }}>● en cours</span><span>● visitée</span><span>○ non visitée</span>
      </div>
    </div>
  );
}
