import { STAGES, UPGRADES } from '../../content/career';
import { upgradeUnlocked, type CareerState } from '../../career/engine';

interface Step {
  id: string;
  text: string;
}

/** Prochaine étape conseillée, déduite de l'état de la carrière. Null quand le joueur est lancé. */
export function guideStep(s: CareerState): Step | null {
  // Une panne passe avant tout le reste.
  if (s.incidents.active) return { id: 'incident', text: 'Une panne réduit ta capacité : clique sur le gyrophare rouge ou sur « Réparer », sinon le technicien arrive en 5 min.' };
  if (s.team.unpaid) return { id: 'unpaid', text: 'Solde à zéro : ton équipe ne travaille plus. Attends que la caisse remonte ou supprime des postes dans l’onglet Équipe.' };
  if (s.clicks < 10 && s.allTimeEarned < 50) {
    return { id: 'click', text: 'Clique sur le terminal (ou sur « Traiter une requête ») pour gagner tes premiers euros.' };
  }
  if (s.machines.micro === 0) return { id: 'micro', text: 'Achète un microserveur dans l’onglet Matériel : il produit tout seul, même quand tu ne cliques pas.' };
  const upgrade = UPGRADES.find((u) => !s.upgrades.includes(u.id) && upgradeUnlocked(s, u));
  if (s.upgrades.length === 0 && upgrade) return { id: 'upgrade', text: `Une amélioration est disponible : « ${upgrade.name} ». Regarde l’onglet Améliorations.` };
  if (s.stage === 0) return { id: 'stage1', text: `Économise ${STAGES[1].cost} € pour passer au palier « ${STAGES[1].name} » (en bas de l’écran).` };
  if (s.stage === 1 && s.machines.occasion + s.machines.server1u === 0) return { id: 'rack', text: 'Ta baie 12U est vide : installe des serveurs depuis l’onglet Matériel.' };
  if (s.spikes.clicked === 0) return { id: 'spike', text: 'Guette le paquet orange au-dessus de la salle : un pic de trafic à saisir pour un bonus.' };
  const ct = s.contracts;
  if (ct.offers.length > 0 && ct.active.length + ct.kept + ct.failed === 0) {
    return { id: 'contract', text: 'Des clients te proposent des contrats : signe une offre dans l’onglet Clients pour un revenu fixe, et évite les pannes pour toucher la prime.' };
  }
  return null;
}

export function Guide({ world, onClose }: { world: CareerState; onClose(): void }) {
  const step = guideStep(world);
  if (!step) return null;
  return (
    <div className="guide" role="note" aria-label="Guide">
      <span className="guide-icon" aria-hidden="true">
        ?
      </span>
      <p>{step.text}</p>
      <button type="button" className="icon-btn" aria-label="Masquer le guide" data-tip="Masquer le guide" onClick={onClose}>
        ✕
      </button>
    </div>
  );
}
