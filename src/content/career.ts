/**
 * Contenu du mode Carrière : jeu incrémental infini.
 *
 * Toutes les valeurs d'équilibrage sont ici. Le moteur (src/career) n'en contient aucune.
 * Plusieurs éléments reprennent le prototype « réacteur » : Microserveur, Grille neuronale,
 * Signal amplifié, Collecte parallèle, Horloge optimisée, Réseau synchronisé et le gain
 * hors ligne plafonné à huit heures.
 *
 * Convention : temps en secondes réelles, argent en euros de jeu.
 */

export const CAREER = {
  /** Gain d'un clic avant améliorations. */
  clickBase: 1,
  /** Croissance du prix de chaque machine à l'achat suivant. */
  costGrowth: 1.15,
  /** Gain hors ligne plafonné à 8 h. */
  offlineCapSeconds: 8 * 3600,
  /** Bonus de production par succès débloqué. */
  achievementBonus: 0.01,
  /** Bonus de production par investisseur (prestige). */
  investorBonus: 0.02,
  /** Bonus de production par objectif réussi dans une mission (héritage : missions retirées en 0.6). */
  missionObjectiveBonus: 0.05,
  /** Levée de fonds possible à partir de ce total gagné sur la partie en cours. */
  prestigeThreshold: 1e9,
  /** Investisseurs potentiels = floor(cbrt(total gagné depuis toujours / prestigeUnit)). */
  prestigeUnit: 1e9,
} as const;

export type MachineId = 'micro' | 'occasion' | 'server1u' | 'storage' | 'gpu' | 'blade' | 'grid';

export interface MachineDef {
  id: MachineId;
  name: string;
  description: string;
  baseCost: number;
  /** Euros par seconde, avant multiplicateurs. */
  production: number;
  watts: number;
  mbps: number;
  /** 'floor' : posé au sol ; 'rack' : occupe des U dans une baie. */
  placement: 'floor' | 'rack';
  units: number;
  /** Palier minimal pour l'acheter. */
  minStage: number;
}

export const MACHINES: readonly MachineDef[] = [
  { id: 'micro', name: 'Microserveur', description: 'Un petit boîtier posé sur l’étagère qui répond aux requêtes simples.', baseCost: 12, production: 0.1, watts: 10, mbps: 1, placement: 'floor', units: 0, minStage: 0 },
  { id: 'occasion', name: "Serveur d'occasion", description: 'Le serveur 2U du début, racheté par lots.', baseCost: 110, production: 1, watts: 90, mbps: 6, placement: 'rack', units: 2, minStage: 1 },
  { id: 'server1u', name: 'Serveur 1U', description: 'Fin, neuf et sobre : le pilier de toute baie.', baseCost: 1_200, production: 8, watts: 150, mbps: 30, placement: 'rack', units: 1, minStage: 1 },
  { id: 'storage', name: 'Nœud de stockage', description: 'Des disques en pagaille pour les sauvegardes des clients.', baseCost: 13_000, production: 45, watts: 260, mbps: 90, placement: 'rack', units: 2, minStage: 2 },
  { id: 'gpu', name: 'Nœud GPU', description: 'Rendus, calcul scientifique et modèles : il chauffe beaucoup.', baseCost: 140_000, production: 250, watts: 900, mbps: 150, placement: 'rack', units: 4, minStage: 2 },
  { id: 'blade', name: 'Châssis lame', description: 'Seize serveurs dans un seul châssis.', baseCost: 1_500_000, production: 1_350, watts: 3_000, mbps: 600, placement: 'rack', units: 10, minStage: 3 },
  { id: 'grid', name: 'Grille neuronale', description: 'Le grand calculateur qui fait la réputation du labo.', baseCost: 21_000_000, production: 7_500, watts: 9_000, mbps: 1_500, placement: 'rack', units: 20, minStage: 4 },
];

export type InfraId = 'power' | 'network' | 'cooling' | 'rack' | 'solar' | 'battery';

export interface InfraDef {
  id: InfraId;
  name: string;
  description: string;
  unit: string;
  baseCost: number;
  costGrowth: number;
  /** Capacité au niveau 0 et multiplicateur par niveau. */
  base: number;
  perLevel: number;
  minStage: number;
}

export const INFRA: Record<InfraId, InfraDef> = {
  power: { id: 'power', name: 'Alimentation électrique', description: 'Abonnement, tableau, puis transformateur.', unit: 'W', baseCost: 80, costGrowth: 3.2, base: 500, perLevel: 2, minStage: 0 },
  network: { id: 'network', name: 'Liaison opérateur', description: 'Le débit vers les clients.', unit: 'Mbit/s', baseCost: 60, costGrowth: 3, base: 100, perLevel: 2, minStage: 0 },
  cooling: { id: 'cooling', name: 'Refroidissement', description: 'Ventilateurs, climatisation, puis allées froides.', unit: 'W', baseCost: 70, costGrowth: 3, base: 600, perLevel: 2, minStage: 0 },
  rack: { id: 'rack', name: 'Baie 42U', description: 'Une baie supplémentaire pour les serveurs.', unit: 'U', baseCost: 5_000, costGrowth: 1.3, base: 0, perLevel: 42, minStage: 2 },
  // Solaire et batteries : niveau 0 = rien ; niveau n = base × perLevel^(n−1).
  solar: { id: 'solar', name: 'Panneaux solaires', description: 'Produisent le jour et réduisent la facture ; le surplus charge les batteries.', unit: 'W crête', baseCost: 20_000, costGrowth: 3, base: 3_000, perLevel: 2, minStage: 2 },
  battery: { id: 'battery', name: 'Batteries', description: 'Se chargent en heures creuses ou au soleil, se déchargent en heure de pointe.', unit: 'Wh', baseCost: 400_000, costGrowth: 3, base: 40_000, perLevel: 2, minStage: 3 },
};

export interface StageDef {
  index: number;
  name: string;
  description: string;
  /** Prix pour atteindre ce palier depuis le précédent. */
  cost: number;
  floorSlots: number;
  maxRacks: number;
  /** Dimensions de la pièce en cases pour la vue 3D. */
  room: { width: number; depth: number };
}

export const STAGES: readonly StageDef[] = [
  { index: 0, name: 'Garage', description: 'Une étagère, une prise et beaucoup d’envie.', cost: 0, floorSlots: 10, maxRacks: 0, room: { width: 6, depth: 5 } },
  { index: 1, name: 'Première baie', description: 'Une baie 12U au fond du garage pour tes premiers serveurs.', cost: 400, floorSlots: 10, maxRacks: 1, room: { width: 6, depth: 5 } },
  { index: 2, name: 'Local loué', description: 'Un local en zone d’activité : place pour quatre baies.', cost: 25_000, floorSlots: 20, maxRacks: 4, room: { width: 9, depth: 7 } },
  { index: 3, name: 'Salle serveur', description: 'Faux plancher, climatisation dédiée, seize baies.', cost: 4_000_000, floorSlots: 40, maxRacks: 16, room: { width: 13, depth: 10 } },
  { index: 4, name: 'Immeuble technique', description: 'Un bâtiment entier : soixante-quatre baies.', cost: 300_000_000, floorSlots: 80, maxRacks: 64, room: { width: 18, depth: 14 } },
  { index: 5, name: 'Campus', description: 'Plusieurs halls reliés par fibre : deux cent cinquante-six baies.', cost: 25_000_000_000, floorSlots: 160, maxRacks: 256, room: { width: 26, depth: 20 } },
];

/** Capacité en U de la première baie offerte au palier 1. */
export const FIRST_RACK_UNITS = 12;

export type UpgradeEffect =
  | { kind: 'clickMult'; factor: number }
  | { kind: 'clickPct'; pct: number }
  | { kind: 'globalMult'; factor: number }
  | { kind: 'machineMult'; machine: MachineId; factor: number }
  | { kind: 'wattsMult'; factor: number }
  | { kind: 'coolingMult'; factor: number }
  | { kind: 'networkMult'; factor: number }
  | { kind: 'spikeInterval'; factor: number }
  | { kind: 'rushDuration'; factor: number }
  | { kind: 'repairTime'; factor: number }
  | { kind: 'incidentSeverity'; factor: number }
  | { kind: 'solarMult'; factor: number };

export type Unlock =
  | { kind: 'clicks'; n: number }
  | { kind: 'earned'; n: number }
  | { kind: 'owned'; machine: MachineId; n: number }
  | { kind: 'stage'; n: number }
  | { kind: 'spikes'; n: number }
  | { kind: 'incidents'; n: number };

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  effect: UpgradeEffect;
  unlock: Unlock;
}

const MACHINE_TIER_NAMES: Record<MachineId, string[]> = {
  micro: ['Pâte thermique neuve', 'Overclocking prudent', 'Étagère ventilée', 'Firmware allégé', 'Essaim de microserveurs'],
  occasion: ['Barrettes de RAM en plus', 'Disques SSD de récup', 'Double alimentation', 'Rails coulissants', 'Contrat de maintenance'],
  server1u: ['Virtualisation', 'Conteneurs', 'Noyau temps réel', 'Orchestrateur', 'Flotte immuable'],
  storage: ['Déduplication', 'Compression à la volée', 'Cache NVMe', 'Réplication triple', 'Stockage objet'],
  gpu: ['Pilotes à jour', 'Précision mixte', 'Refroidissement liquide', 'Interconnexion rapide', 'Fermes de rendu'],
  blade: ['Fond de panier 100G', 'Démarrage réseau', 'Gestion centralisée', 'Lames basse tension', 'Châssis fédérés'],
  grid: ['Poids élagués', 'Entraînement distribué', 'Inférence par lots', 'Grille auto-réglée', 'Grille planétaire'],
};

const TIER_OWNED = [1, 10, 25, 50, 100];
const TIER_COST = [10, 50, 500, 5_000, 50_000];

function machineTierUpgrades(): UpgradeDef[] {
  return MACHINES.flatMap((m) =>
    TIER_OWNED.map((n, i) => ({
      id: `${m.id}-t${i + 1}`,
      name: MACHINE_TIER_NAMES[m.id][i],
      description: `Production des ${m.name.toLowerCase()}s ×2.`,
      cost: m.baseCost * TIER_COST[i],
      effect: { kind: 'machineMult' as const, machine: m.id, factor: 2 },
      unlock: { kind: 'owned' as const, machine: m.id, n },
    })),
  );
}

export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'signal', name: 'Signal amplifié', description: 'Gain par clic ×2.', cost: 100, effect: { kind: 'clickMult', factor: 2 }, unlock: { kind: 'clicks', n: 10 } },
  { id: 'parallel', name: 'Collecte parallèle', description: 'Gain par clic ×3.', cost: 5_000, effect: { kind: 'clickMult', factor: 3 }, unlock: { kind: 'clicks', n: 100 } },
  { id: 'keyboard', name: 'Clavier mécanique', description: 'Gain par clic ×2.', cost: 500_000, effect: { kind: 'clickMult', factor: 2 }, unlock: { kind: 'clicks', n: 1_000 } },
  { id: 'sorter', name: 'Script de tri', description: 'Chaque clic rapporte aussi 1 % de la production par seconde.', cost: 50_000, effect: { kind: 'clickPct', pct: 0.01 }, unlock: { kind: 'earned', n: 20_000 } },
  { id: 'sorter2', name: 'Script de tri v2', description: 'Chaque clic rapporte aussi 2 % de la production par seconde.', cost: 5_000_000, effect: { kind: 'clickPct', pct: 0.02 }, unlock: { kind: 'earned', n: 2_000_000 } },
  { id: 'clock', name: 'Horloge optimisée', description: 'Production totale ×1,5.', cost: 25_000, effect: { kind: 'globalMult', factor: 1.5 }, unlock: { kind: 'earned', n: 10_000 } },
  { id: 'sync', name: 'Réseau synchronisé', description: 'Production totale ×2.', cost: 2_500_000, effect: { kind: 'globalMult', factor: 2 }, unlock: { kind: 'earned', n: 1_000_000 } },
  { id: 'scheduler', name: 'Ordonnanceur intelligent', description: 'Production totale ×2.', cost: 500_000_000, effect: { kind: 'globalMult', factor: 2 }, unlock: { kind: 'earned', n: 200_000_000 } },
  { id: 'psu80', name: 'Alimentations 80 Plus', description: 'Consommation électrique −15 %.', cost: 2_000, effect: { kind: 'wattsMult', factor: 0.85 }, unlock: { kind: 'owned', machine: 'occasion', n: 5 } },
  { id: 'coldaisle', name: 'Allée froide', description: 'Refroidissement ×1,5.', cost: 40_000, effect: { kind: 'coolingMult', factor: 1.5 }, unlock: { kind: 'stage', n: 2 } },
  { id: 'darkfiber', name: 'Fibre noire', description: 'Liaison opérateur ×2.', cost: 400_000, effect: { kind: 'networkMult', factor: 2 }, unlock: { kind: 'stage', n: 3 } },
  { id: 'freecooling', name: 'Free cooling', description: 'Refroidissement ×2 grâce à l’air extérieur.', cost: 20_000_000, effect: { kind: 'coolingMult', factor: 2 }, unlock: { kind: 'stage', n: 4 } },
  { id: 'dc48v', name: 'Distribution 48 V', description: 'Consommation électrique −20 %.', cost: 50_000_000, effect: { kind: 'wattsMult', factor: 0.8 }, unlock: { kind: 'stage', n: 4 } },
  { id: 'oncall', name: 'Supervision 24/7', description: 'Les pics de trafic arrivent 25 % plus souvent.', cost: 100_000, effect: { kind: 'spikeInterval', factor: 0.75 }, unlock: { kind: 'spikes', n: 3 } },
  { id: 'autoscale', name: 'Autoscaling', description: 'Les rushs durent deux fois plus longtemps.', cost: 10_000_000, effect: { kind: 'rushDuration', factor: 2 }, unlock: { kind: 'spikes', n: 10 } },
  { id: 'standby', name: 'Astreinte technique', description: 'Les pannes se réparent seules deux fois plus vite.', cost: 15_000, effect: { kind: 'repairTime', factor: 0.5 }, unlock: { kind: 'incidents', n: 2 } },
  { id: 'bifacial', name: 'Panneaux bifaciaux', description: 'Production solaire ×1,5.', cost: 5_000_000, effect: { kind: 'solarMult', factor: 1.5 }, unlock: { kind: 'stage', n: 3 } },
  { id: 'redundancy', name: 'Redondance N+1', description: 'Une panne ne coûte plus que la moitié de la capacité perdue.', cost: 3_000_000, effect: { kind: 'incidentSeverity', factor: 0.5 }, unlock: { kind: 'stage', n: 3 } },
  ...machineTierUpgrades(),
];

/** Pics de trafic : l'équivalent des bonus cliquables des jeux incrémentaux. */
export const SPIKES = {
  firstDelay: [90, 180] as const,
  interval: [120, 300] as const,
  lifetime: 13,
  rush: { factor: 5, duration: 30 },
  /** Contrat éclair : min(part du solde, secondes de production) + plancher. */
  flash: { bankShare: 0.1, productionSeconds: 600, floor: 10 },
} as const;

export type AchievementId = string;

export interface AchievementDef {
  id: AchievementId;
  name: string;
  description: string;
}

export const EARNED_MILESTONES = [1e3, 1e5, 1e7, 1e9, 1e11, 1e13];
export const CLICK_MILESTONES = [100, 1_000, 10_000];
export const SPIKE_MILESTONES = [1, 10, 50];

export type IncidentKind = 'cooling' | 'power' | 'network';

/**
 * Pannes : une capacité chute jusqu'à la réparation (clics) ou l'intervention d'un technicien.
 * L'auto-réparation borne la perte quand le joueur est absent.
 */
export const INCIDENTS = {
  minStage: 1,
  firstDelay: [600, 1200] as const,
  interval: [900, 2100] as const,
  autoRepairSeconds: 300,
  repairClicks: 15,
  kinds: {
    cooling: { name: 'Panne de climatisation', short: 'Climatisation', loss: 0.5, infra: 'cooling' as const },
    power: { name: 'Disjoncteur déclenché', short: 'Électricité', loss: 0.4, infra: 'power' as const },
    network: { name: 'Fibre endommagée', short: 'Réseau', loss: 0.6, infra: 'network' as const },
  } satisfies Record<IncidentKind, { name: string; short: string; loss: number; infra: 'cooling' | 'power' | 'network' }>,
};

export type TariffId = 'off' | 'normal' | 'peak';

/**
 * Énergie et cycle jour/nuit.
 * Une heure de jeu dure 60 s réelles : une journée complète en 24 minutes. La carrière commence à 8 h.
 * La facture vaut billShare × la production de base des machines (sans améliorations), modulée par
 * le tarif de l'heure, l'efficacité électrique et le facteur de service. Le gain net reste positif.
 */
export const ENERGY = {
  secondsPerHour: 60,
  startHour: 8,
  billShare: 0.15,
  tariffs: {
    off: { name: 'Heures creuses', factor: 0.5 },
    normal: { name: 'Heures pleines', factor: 1 },
    peak: { name: 'Heure de pointe', factor: 1.6 },
  } satisfies Record<TariffId, { name: string; factor: number }>,
  /** Tarif de chaque heure, de 0 h à 23 h. */
  schedule: [
    'off', 'off', 'off', 'off', 'off', 'off',
    'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal',
    'peak', 'peak', 'peak', 'peak',
    'normal', 'off', 'off',
  ] as readonly TariffId[],
  /** Part de la puissance crête solaire produite à chaque heure (lever 7 h, coucher 19 h). */
  solarCurve: Array.from({ length: 24 }, (_, h) => (h >= 7 && h < 19 ? Math.round(Math.sin((Math.PI * (h + 0.5 - 7)) / 12) * 1000) / 1000 : 0)) as readonly number[],
  /** La batterie se vide ou se remplit en 4 heures de jeu. */
  batteryHours: 4,
};

/** Statistiques : un point par minute réelle, 24 heures conservées. */
export const STATS = { sampleEvery: 60, keep: 1440 } as const;

/** Part du prix de la dernière unité récupérée à la revente. */
export const RESALE_SHARE = 0.5;

/**
 * Missions des versions 0.2 à 0.5 (mode retiré en 0.6). Les records déjà obtenus restent valides
 * dans les sauvegardes et gardent leur bonus de production.
 */
export const LEGACY_MISSION_IDS = ['weekend'] as const;

/**
 * Équipe (v0.7) : chaque employé coûte un salaire par seconde, plus des frais d'embauche
 * égaux à `hireFeeSeconds` secondes de ce salaire. Le salaire du k-ième employé d'un rôle vaut
 * salary × salaryGrowth^k. Si le solde tombe à zéro, l'équipe cesse de travailler (salaires et
 * effets suspendus) jusqu'à ce que le solde couvre `resumeSeconds` secondes de salaires.
 */
export type RoleId = 'technician' | 'operator' | 'sales';

export interface RoleDef {
  id: RoleId;
  name: string;
  plural: string;
  description: string;
  salary: number;
  salaryGrowth: number;
  max: number;
}

export const TEAM = {
  minStage: 1,
  hireFeeSeconds: 60,
  resumeSeconds: 120,
  /** Technicien : durée des pannes ×0,8 et intervalle entre pannes +15 % chacun. */
  technicianRepair: 0.8,
  technicianInterval: 0.15,
  /** Opérateur : requêtes traitées par seconde. */
  operatorClicks: 1,
  /** Commercial : revenu des contrats +15 % et une offre de plus chacun. */
  salesRevenue: 0.15,
  roles: [
    { id: 'technician', name: 'Technicien', plural: 'Techniciens', description: 'Répare les pannes plus vite (−20 % de durée chacun) et les espace (+15 % d’intervalle).', salary: 2, salaryGrowth: 2, max: 5 },
    { id: 'operator', name: 'Opérateur', plural: 'Opérateurs', description: 'Traite une requête par seconde à ta place, comme un clic.', salary: 0.5, salaryGrowth: 1.5, max: 10 },
    { id: 'sales', name: 'Commercial', plural: 'Commerciaux', description: 'Négocie des contrats mieux payés (+15 % chacun) et apporte une offre de plus.', salary: 5, salaryGrowth: 3, max: 3 },
  ] as readonly RoleDef[],
} as const;

/**
 * Contrats clients (v0.7) : chaque contrat occupe une part du débit réseau pendant sa durée et
 * rapporte un revenu fixe par seconde. Pendant une panne ou une saturation, il ne paie que
 * `degradedPayout` × le facteur de service. À la fin, une prime de `bonusShare` × le revenu total
 * prévu est versée si la disponibilité atteint `slaTarget`.
 */
export const CONTRACTS = {
  minStage: 1,
  firstDelay: [60, 120] as const,
  /** Les offres sont renouvelées toutes les 10 minutes. */
  offerEvery: 600,
  baseOffers: 2,
  maxActive: 3,
  /** Durée d'un contrat (secondes). */
  duration: [900, 2700] as const,
  /** Débit demandé, en part du débit utilisé par les machines au moment de l'offre… */
  demandShare: [0.15, 0.4] as const,
  /** … et au moins cette part de la capacité réseau (premiers contrats). */
  minCapacityShare: 0.03,
  /** Prix du Mbit/s par rapport à ce que rapportent les machines par Mbit/s : chaque contrat vaut environ 10 à 50 % de la production. */
  premium: [0.6, 1.2] as const,
  /** Prix plancher du Mbit/s (€/s) quand les machines ne produisent encore rien. */
  floorPerMbps: 0.05,
  slaTarget: 0.999,
  degradedPayout: 0.5,
  bonusShare: 0.25,
  clients: [
    'Boulangerie Fournil & Co',
    'Club de foot des Tilleuls',
    'Studio Pixel Nord',
    'Mairie de Saint-Rack',
    'Librairie La Page',
    'Clinique vétérinaire Pattes',
    'Agence Voyages Horizon',
    'Start-up QuantiCloud',
    'Festival Les Ondes',
    'Coopérative agricole du Val',
    'École de musique Do Ré',
    'Plateforme de jeux Tempo',
  ] as readonly string[],
} as const;
