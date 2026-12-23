import { useImage } from '../etat/images';

export function ImagePack({ packId, chemin, alt, vide, style }: { packId?: string; chemin?: string; alt: string; vide: string; style?: React.CSSProperties }) {
  const url = useImage(packId, chemin);
  if (!url) return <div className="image-vide" style={style}>{vide}</div>;
  return <img className="image" src={url} alt={alt} style={style} />;
}
