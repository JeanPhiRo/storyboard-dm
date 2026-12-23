// Filet de sécurité : si un écran plante, on affiche l'erreur au lieu d'une page noire.
// Les données (parties, packs) restent intactes dans le navigateur.
import { Component, type ReactNode } from 'react';

export class Filet extends Component<{ children: ReactNode }, { erreur: Error | null }> {
  state = { erreur: null as Error | null };
  static getDerivedStateFromError(erreur: Error) { return { erreur }; }
  render() {
    if (!this.state.erreur) return this.props.children;
    return (
      <div style={{ padding: 32, color: '#EEEAE0', background: '#14151B', minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: 12, fontFamily: 'Inter, sans-serif' }}>
        <h1 style={{ fontFamily: 'Marcellus, serif', margin: 0 }}>Un problème est survenu</h1>
        <p style={{ margin: 0 }}>Tes parties et tes packs sont toujours enregistrés dans ce navigateur. Recharge la page (Ctrl+F5) ; si l’erreur revient, transmets ce message :</p>
        <pre style={{ whiteSpace: 'pre-wrap', background: '#000', padding: 12, borderRadius: 8 }}>{this.state.erreur.message}</pre>
        <div><button onClick={() => location.reload()} style={{ padding: '8px 14px' }}>Recharger</button></div>
      </div>
    );
  }
}
