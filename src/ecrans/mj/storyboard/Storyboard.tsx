import { useMagasin } from '../../../etat/magasin';
import { Introduction } from './Introduction';
import { EcranScene } from './EcranScene';

export function Storyboard() {
  const { partie } = useMagasin();
  if (!partie) return null;
  return partie.sceneCourante === 'intro' ? <Introduction /> : <EcranScene key={partie.sceneCourante} />;
}
