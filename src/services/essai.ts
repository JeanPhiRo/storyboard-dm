// Version de test (« vite build --mode essai »), publiée dans le sous-dossier test/ de l'application en ligne.
// Les deux adresses ont la même origine : sans noms différents, elles partageraient les parties et l'écran des joueurs.
export const ESSAI = import.meta.env.MODE === 'essai';

/** Nom d'une base, d'un canal, d'une clé ou d'une fenêtre, propre à la version de test. */
export const nomPropre = (nom: string) => (ESSAI ? `essai-${nom}` : nom);
