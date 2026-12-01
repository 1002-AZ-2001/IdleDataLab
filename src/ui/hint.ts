import { CONTRACTS } from '../content/scenario';
import { availableSlots } from '../game/commands';
import { hasInstalled } from '../game/engine';
import type { GameState } from '../game/types';
import { formatGameTime } from '../game/time';

/** Objectif en cours, affiché dans l'en-tête. */
export function currentHint(s: GameState, predicted: GameState): string {
  if (s.finished) return 'Week-end terminé : consulte le bilan.';
  const server = hasInstalled(s, 'server') || s.rack.some((d) => d.model === 'server');
  if (!server) return "Installe le serveur d'occasion : choisis un emplacement libre de 2 U dans la baie.";
  if (s.contracts.gaming.status === 'offered') return 'Signe le contrat de la communauté gaming.';
  if (!s.started) return "Tout est prêt : démarre l'horloge quand tu veux. La photographe attend aussi une réponse.";
  const b = s.contracts.backup;
  if (b.status === 'offered' && availableSlots(s).length > 0) {
    if (!hasInstalled(s, 'nas')) return 'La photographe attend : achète un NAS et installe-le pour signer la sauvegarde.';
    return 'Essaie les créneaux de sauvegarde sur le planning, puis confirme ton choix.';
  }
  if (s.time < CONTRACTS.gaming.tournamentEnd && s.contracts.gaming.tournament.status !== 'lost') {
    if (predicted.contracts.gaming.tournament.status === 'lost') {
      return 'Attention : la prévision annonce une saturation pendant le tournoi. Décale la sauvegarde ou accélère la liaison.';
    }
    return 'Le tournoi commence samedi 20 h. La prévision est bonne : laisse tourner.';
  }
  if (b.status === 'active') {
    const at = predicted.contracts.backup.deliveredAt;
    return at !== null ? `Sauvegarde : livraison prévue ${formatGameTime(at)}.` : 'Sauvegarde : la prévision annonce un retard !';
  }
  return 'Laisse tourner jusqu’à lundi 07:00 pour le bilan.';
}
