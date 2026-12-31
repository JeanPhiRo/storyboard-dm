// Quêtes : où en est l'histoire (quêtes, événements clefs) et ce qui a rapporté de l'expérience.
import { PanneauPx } from './PanneauPx';
import { ColonneQuetes } from './ColonneQuetes';
import { ColonneEvenements } from './ColonneEvenements';
import { ColonneGains } from './ColonneGains';

export function EcranQuetes() {
  return (
    <main className="principal suivi">
      <PanneauPx />
      <div className="suivi-colonnes"><ColonneQuetes /><ColonneEvenements /><ColonneGains /></div>
    </main>
  );
}
