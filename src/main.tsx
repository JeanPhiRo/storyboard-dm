import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style/jetons.css';
import { AppMJ } from './ecrans/mj/AppMJ';
import { Filet } from './composants/Filet';
import { EcranJoueurs } from './ecrans/joueurs-affichage/EcranJoueurs';
import { ESSAI } from './services/essai';

const joueurs = location.hash === '#joueurs';
// La version de test ne se signale que dans l'onglet : rien dans la page, dont la mise en page doit rester celle de l'application.
document.title = `${ESSAI ? 'TEST · ' : ''}${joueurs ? 'StoryBoard DM — écran joueurs' : 'StoryBoard DM'}`;

createRoot(document.getElementById('racine') as HTMLElement).render(
  <StrictMode><Filet>{joueurs ? <EcranJoueurs /> : <AppMJ />}</Filet></StrictMode>,
);
