import { useEffect } from 'react';
import { useMagasin } from '../../etat/magasin';
import { Accueil } from './accueil/Accueil';
import { Cadre } from './Cadre';

export function AppMJ() {
  const { pret, partie, init, erreur, effacerErreur } = useMagasin();
  useEffect(() => { void init(); }, [init]);
  return (
    <>
      {!pret ? <div className="vide">Chargement…</div> : partie ? <Cadre /> : <Accueil />}
      {erreur && (
        <div className="toast" role="alert">
          <span>{erreur}</span>
          <button className="btn petit" onClick={effacerErreur}>Fermer</button>
        </div>
      )}
    </>
  );
}
