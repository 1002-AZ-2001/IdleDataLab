/**
 * Contenu du scénario « Le week-end du tournoi ».
 *
 * Toutes les valeurs d'équilibrage sont centralisées ici. Le moteur
 * (src/game) ne contient aucun nombre propre au scénario.
 *
 * Convention de temps : minutes de jeu écoulées depuis vendredi 18:00.
 */

/** Minute du jour (depuis minuit) à laquelle commence le scénario : vendredi 18:00. */
export const START_MINUTE_OF_DAY = 18 * 60;

/** Jours couverts par le scénario, indexés depuis vendredi. */
export const DAY_NAMES = ['vendredi', 'samedi', 'dimanche', 'lundi'] as const;
export type DayIndex = 0 | 1 | 2 | 3;

/** Convertit (jour, heure, minute) en minutes depuis vendredi 18:00. */
export function at(day: DayIndex, hour: number, minute = 0): number {
  return day * 1440 + hour * 60 + minute - START_MINUTE_OF_DAY;
}

export const FRIDAY = 0 as const;
export const SATURDAY = 1 as const;
export const SUNDAY = 2 as const;
export const MONDAY = 3 as const;

export const SCENARIO = {
  id: 'weekend-tournoi',
  title: 'Le week-end du tournoi',
  /** Durée totale : vendredi 18:00 → lundi 07:00 = 61 h. */
  durationMin: at(MONDAY, 7),
  startMoney: 180,
  electricityEurPerKWh: 0.25,
  /** Une seconde réelle = une minute de jeu. */
  realMsPerGameMinute: 1000,
  rackUnits: 12,
  linkBaseMbps: 1000,
  linkUpgrade: { mbps: 2500, cost: 100 },
} as const;

export type DeviceModelId = 'switch' | 'server' | 'nas';

export interface DeviceModel {
  id: DeviceModelId;
  name: string;
  role: string;
  heightU: number;
  watts: number;
  /** Prix d'achat dans la boutique. null = non vendu. */
  cost: number | null;
  cpuUnits?: number;
  ramGb?: number;
  /** Stockage utile en Go décimaux. */
  storageGb?: number;
  ports?: number;
  portGbps?: number;
}

export const CATALOG: Record<DeviceModelId, DeviceModel> = {
  switch: {
    id: 'switch',
    name: 'Switch 8 ports',
    role: "Relie la baie à la liaison opérateur. Tout le trafic des clients passe par lui.",
    heightU: 1,
    watts: 12,
    cost: null,
    ports: 8,
    portGbps: 2.5,
  },
  server: {
    id: 'server',
    name: "Serveur d'occasion",
    role: 'Fournit le calcul et la mémoire : serveur de jeu et rendus.',
    heightU: 2,
    watts: 100,
    cost: null,
    cpuUnits: 8,
    ramGb: 32,
  },
  nas: {
    id: 'nas',
    name: 'NAS 1 To',
    role: 'Stocke les données des clients. Nécessaire pour signer la sauvegarde.',
    heightU: 2,
    watts: 35,
    cost: 60,
    storageGb: 1000,
  },
};

/** Profil de trafic gaming en Mbit/s, une valeur par heure de 00 h à 23 h, répété chaque jour. */
export const GAMING_PROFILE_MBPS: readonly number[] = [
  95, 80, 65, 58, 50, 53, 65, 80, 110, 150, 180, 200,
  230, 260, 280, 320, 380, 445, 550, 640, 720, 680, 510, 260,
];

export type ContractId = 'gaming' | 'backup' | 'render';

export const CONTRACTS = {
  gaming: {
    id: 'gaming' as const,
    client: 'Communauté gaming',
    shortName: 'Gaming',
    quote:
      "On lance un tournoi samedi soir. Il nous faut un serveur stable tout le week-end, et zéro lag de 20 h à 22 h.",
    cpuUnits: 4,
    ramGb: 12,
    tournamentCpuUnits: 8,
    tournamentStart: at(SATURDAY, 20),
    tournamentEnd: at(SATURDAY, 22),
    revenuePerHour: 2,
    tournamentBonus: 80,
    requires: 'server' as DeviceModelId,
  },
  backup: {
    id: 'backup' as const,
    client: 'Studio photo',
    shortName: 'Sauvegarde',
    quote:
      "J'ai 378 Go de photos de mariage à mettre à l'abri. Tant que c'est livré avant dimanche 7 h, je suis tranquille.",
    sizeGb: 378,
    rateMbps: 420,
    dataAvailableAt: at(SATURDAY, 18),
    slots: [at(SATURDAY, 20), at(SUNDAY, 2), at(SUNDAY, 5)] as readonly number[],
    deadline: at(SUNDAY, 7),
    payment: 110,
    requires: 'nas' as DeviceModelId,
  },
  render: {
    id: 'render' as const,
    client: "Studio d'animation",
    shortName: 'Rendu',
    quote:
      "Un petit rendu à calculer quand tes processeurs s'ennuient. Rien ne presse : dimanche 18 h.",
    unitHours: 16,
    maxUnits: 4,
    deadline: at(SUNDAY, 18),
    payment: 40,
    requires: 'server' as DeviceModelId,
  },
} as const;

/** Couleurs des charges : identiques dans le graphe, les fiches et le bilan. */
export const CONTRACT_COLORS: Record<ContractId, string> = {
  gaming: '#4fc3f7',
  backup: '#ffb74d',
  render: '#ce93d8',
};

/** Emplacement initial du switch dans la baie (U du bas = 1). */
export const INITIAL_SWITCH_U = 12;
