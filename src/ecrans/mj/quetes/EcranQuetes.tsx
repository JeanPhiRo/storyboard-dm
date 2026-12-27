// Quêtes et groupe : où en sont l'histoire (quêtes, événements clefs) et le groupe (PX, bourse, inventaire), sur un seul écran.
import { PanneauPx } from './PanneauPx';
import { PanneauBourse } from './PanneauBourse';
import { ColonneQuetes } from './ColonneQuetes';
import { ColonneEvenements } from './ColonneEvenements';
import { ColonneInventaire } from './ColonneInventaire';

export function EcranQuetes() {
  return (
    <main className="principal suivi">
      <div className="suivi-haut"><PanneauPx /><PanneauBourse /></div>
      <div className="suivi-colonnes"><ColonneQuetes /><ColonneEvenements /><ColonneInventaire /></div>
    </main>
  );
}
