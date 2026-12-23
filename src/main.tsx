import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style/jetons.css';
import { AppMJ } from './ecrans/mj/AppMJ';
import { Filet } from './composants/Filet';
import { EcranJoueurs } from './ecrans/joueurs-affichage/EcranJoueurs';

const joueurs = location.hash === '#joueurs';
document.title = joueurs ? 'StoryBoard DM — écran joueurs' : 'StoryBoard DM';

createRoot(document.getElementById('racine') as HTMLElement).render(
  <StrictMode><Filet>{joueurs ? <EcranJoueurs /> : <AppMJ />}</Filet></StrictMode>,
);
