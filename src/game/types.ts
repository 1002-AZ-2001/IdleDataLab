import type { ContractId, DeviceModelId } from '../content/scenario';

export const STATE_VERSION = 1;

export interface InstalledDevice {
  uid: string;
  model: DeviceModelId;
  /** U du bas occupé (1 = bas de la baie). L'appareil occupe startU … startU + hauteur − 1. */
  startU: number;
  on: boolean;
}

export interface InventoryItem {
  uid: string;
  model: DeviceModelId;
}

export type OfferStatus = 'offered' | 'active' | 'delivered' | 'failed' | 'expired';

export interface GamingContract {
  status: 'offered' | 'active' | 'ended';
  signedAt: number | null;
  /** Revenu horaire accumulé (fractions conservées). */
  revenue: number;
  /** Minutes de service pondérées par la fraction servie. */
  servedMinutes: number;
  demandMinutes: number;
  tournament: {
    status: 'pending' | 'running' | 'won' | 'lost';
    /** Pire fraction servie observée pendant le tournoi (1 = parfait). */
    worstFraction: number;
    /** Minutes du tournoi servies à moins de 100 %. */
    shortfallMinutes: number;
  };
}

export interface BackupContract {
  status: OfferStatus;
  signedAt: number | null;
  slotStart: number | null;
  startedAt: number | null;
  /** Mégabits restant à transférer. */
  remainingMbit: number;
  deliveredAt: number | null;
  /** Minutes pendant lesquelles le transfert a été ralenti par la saturation. */
  throttledMinutes: number;
}

export interface RenderContract {
  status: OfferStatus;
  signedAt: number | null;
  /** Unités-minutes de calcul restantes. */
  remainingUnitMin: number;
  deliveredAt: number | null;
  paused: boolean;
  pausedMinutes: number;
}

export interface Ledger {
  revenue: { gaming: number; tournamentBonus: number; backup: number; render: number };
  purchases: number;
  upgrades: number;
  energy: number;
  energyKWh: number;
}

export type JournalKind =
  | 'install'
  | 'purchase'
  | 'upgrade'
  | 'sign'
  | 'slot'
  | 'clock'
  | 'data-ready'
  | 'backup-start'
  | 'backup-delivered'
  | 'backup-failed'
  | 'tournament-start'
  | 'tournament-won'
  | 'tournament-lost'
  | 'render-paused'
  | 'render-resumed'
  | 'render-delivered'
  | 'render-failed'
  | 'offer-expired'
  | 'saturation-start'
  | 'saturation-end'
  | 'scenario-end';

export interface JournalEntry {
  id: number;
  t: number;
  kind: JournalKind;
  client: ContractId | null;
  text: string;
  amount?: number;
}

/** Tranche de temps homogène, utilisée pour le planning et le bilan. */
export interface Segment {
  from: number;
  to: number;
  capMbps: number;
  gamingDemand: number;
  backupDemand: number;
  gamingServed: number;
  backupServed: number;
  cpuCap: number;
  cpuGamingDemand: number;
  cpuGaming: number;
  cpuRender: number;
  watts: number;
}

export interface GameState {
  version: number;
  scenarioId: string;
  /** Minutes de jeu écoulées depuis vendredi 18:00. */
  time: number;
  started: boolean;
  finished: boolean;
  money: number;
  linkMbps: number;
  linkUpgraded: boolean;
  rack: InstalledDevice[];
  inventory: InventoryItem[];
  nextUid: number;
  contracts: {
    gaming: GamingContract;
    backup: BackupContract;
    render: RenderContract;
  };
  ledger: Ledger;
  stats: { saturationMinutes: number; saturationEpisodes: number; peakDemandMbps: number; peakAt: number | null };
  flags: { saturated: boolean; saturationStartedAt: number | null; dataReadyLogged: boolean };
  journal: JournalEntry[];
  nextJournalId: number;
  history: Segment[];
}

export type CommandResult = { ok: true; state: GameState } | { ok: false; error: string; state: GameState };
