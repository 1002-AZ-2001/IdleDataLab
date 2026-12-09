/** Si la scène 3D échoue (contexte impossible à créer, erreur de rendu), on repasse en 2D au lieu de casser le jeu. */
import { Component, type ReactNode } from 'react';

export class SceneBoundary extends Component<{ fallback: ReactNode; onError(): void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
