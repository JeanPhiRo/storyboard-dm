// Bibliothèque musicale : le MJ ajoute ses fichiers audio (ambiance ou combat), puis les associe aux scènes.
import { useMusiques, useLecteur } from '../../../etat/musiques';
import { audio } from '../../../services/audio';
import type { Musique, TypeMusique } from '../../../modele/partie';

const TYPES: [TypeMusique, string][] = [['ambiance', 'Ambiance'], ['combat', 'Combat']];

export function EcranMusique() {
  const { musiques, ajouter, modifier, supprimer } = useMusiques();
  const lecteur = useLecteur();
  const ligne = (m: Musique) => (
    <div key={m.id} className="tuile ligne" style={{ gap: 10 }}>
      <button className="btn petit" aria-label={lecteur.id === m.id && lecteur.enLecture ? 'Pause' : 'Écouter'}
        onClick={() => (lecteur.id === m.id && lecteur.enLecture ? audio.pause() : audio.jouer(m))}>
        {lecteur.id === m.id && lecteur.enLecture ? '❚❚' : '▶'}
      </button>
      <input className="champ" style={{ flex: '2 1 200px', minHeight: 36 }} value={m.titre} aria-label="Titre"
        onChange={(e) => modifier({ ...m, titre: e.target.value })} />
      <input className="champ" style={{ flex: '2 1 200px', minHeight: 36 }} value={m.credit} placeholder="Auteur et licence (à citer)" aria-label="Crédit"
        onChange={(e) => modifier({ ...m, credit: e.target.value })} />
      <div className="segment" role="group" aria-label="Type">
        {TYPES.map(([t, l]) => <button key={t} aria-pressed={m.type === t} onClick={() => modifier({ ...m, type: t })}>{l}</button>)}
      </div>
      <button className="btn petit danger" onClick={() => supprimer(m.id)}>Retirer</button>
    </div>
  );
  return (
    <main className="principal">
      <h1 className="t">Musique d’ambiance</h1>
      <p className="doux" style={{ margin: 0 }}>
        Ajoute des fichiers audio de ton ordinateur (MP3, OGG…). Ils sont copiés dans l’application et restent disponibles hors ligne.
        Associe-les ensuite aux scènes : la musique de combat se lance avec le bouton « Musique » de l’écran Combat. Les morceaux bouclent et s’enchaînent en fondu.
      </p>
      {TYPES.map(([t, l]) => (
        <section key={t} className="carte">
          <div className="ligne">
            <h2 className="t" style={{ flex: 1 }}>{l}</h2>
            <label className="btn petit contour-or">Ajouter des fichiers
              <input type="file" accept="audio/*" multiple hidden onChange={(e) => { if (e.target.files) void ajouter(e.target.files, t); e.target.value = ''; }} />
            </label>
          </div>
          {musiques.filter((m) => m.type === t).map(ligne)}
          {!musiques.some((m) => m.type === t) && <span className="doux petit">Aucun morceau pour l’instant.</span>}
        </section>
      ))}
    </main>
  );
}
