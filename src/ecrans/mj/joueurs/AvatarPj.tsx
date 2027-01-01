// Portrait d'un personnage, ou ses deux premières lettres.
import { useMagasin } from '../../../etat/magasin';
import { useImage } from '../../../etat/images';

export function AvatarPj({ pj, className = 'groupe-avatar', url }: { pj: { nom: string; portrait?: string }; className?: string; /** Portrait pas encore enregistré. */ url?: string }) {
  const packId = useMagasin((s) => s.aventure?.id);
  const range = useImage(packId, pj.portrait);
  const image = url ?? range;
  return <span className={className}>{image ? <img className="avatar-image" src={image} alt="" /> : pj.nom.trim().slice(0, 2) || '?'}</span>;
}
