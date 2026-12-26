/** Si la scène 3D échoue (contexte impossible à créer, erreur de rendu), le jeu continue : `onError` la relance ou l'arrête. */
import { Component, type ReactNode } from 'react';

export class SceneBoundary extends Component<{ onError(): void; children?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
