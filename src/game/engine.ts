/**
 * Moteur pur : concevoir du hardware (architecture, matériel, style), le sortir, le vendre semaine après semaine.
 * Le temps avance par `tick` (une semaine) ; l'interface l'appelle à intervalle régulier et s'arrête aux décisions.
 * Fermer le jeu met la partie en pause : rien n'avance hors ligne.
 * Montants en centimes. Chaque mouvement de caisse est une écriture unique ; chaque semaine n'est traitée qu'une fois.
 * Le « hasard » (bulles, écarts entre testeurs) est tiré d'une graine fixe : recharger ne change jamais un résultat.
 *
 * Ce fichier ne contient que la liste publique du moteur. Le code est rangé par thème dans `engine/` (lot 69),
 * où chaque fichier importe ses voisins directement, sans passer par ici.
 */
export type {
  ProductStatus,
  Style,
  Review,
  SalesWeek,
  Product,
  FlawState,
  MarketEvent,
  Subsidiary,
  RivalRelease,
  ContractStatus,
  Contract,
  ShowBooking,
  LedgerEntry,
  BourseState,
  InboxItem,
  Employee,
  PlatformState,
  ExclusiveOffer,
  Exclusive,
  GameState,
  Result,
} from './engine/state';
export { eur, hudEur, num, shortNum, shortEur, dateOf, dateLabel, calYear, eraTech, seeded } from './engine/format';
export {
  archDef,
  audienceDef,
  devProduct,
  devProducts,
  locationDef,
  locIndex,
  needLocation,
  nextLocation,
  moveLock,
  weeklyCosts,
  staffPoints,
  eraOf,
  clientDef,
  companyDef,
  investmentDef,
} from './engine/lookup';
export { archiveLedger } from './engine/archive';
export { OPENING_MESSAGE, createGame, logoOf, setIdentity } from './engine/create';
export type { Candidate, TrainStat } from './engine/people';
export { candidates, trainCost, train, hire, fire } from './engine/people';
export { bonus, megaprojectDef, megaprojectsDone, bonusFor, slotTechOf, slotCostOf, fabOf, fundamentalLevel, fundamentalCost } from './engine/bonus';
export { megaprojectInstallment, megaprojectLock, startMegaproject, pauseMegaproject, resumeMegaproject } from './engine/projects';
export { revenue12, capitalisation, ipoLock, goPublic, raiseLock, raiseCapital, buyBackCost, buyBack } from './engine/bourse';
export { platformFeeLock, setPlatformFee, signLock, signExclusive, passExclusive } from './engine/platform';
export type { ResearchKind, ResearchItem } from './engine/research';
export { researchPerWeek, partCost, researchItems, RESEARCH_IDS, knownResearch, research } from './engine/research';
export { phaseWeeks, phaseIndex, firstProjectPending, waitingDecision } from './engine/phases';
export {
  devCostAt,
  launchCost,
  archLock,
  partsAvailable,
  nextPartYear,
  partsToResearch,
  partById,
  affinityKnown,
  unitCostOf,
  inkCostOf,
  unitPriceOf,
  modulesCost,
  perfBlocked,
} from './engine/parts';
export {
  expectedTotal,
  phasePoints,
  partsShown,
  tuneReview,
  phaseForecast,
  targetPoints,
  baseScore,
  productNameError,
  startProduct,
  chooseHardware,
  successorName,
  prefillHardware,
  prefillStyle,
  styleOptions,
  chooseStyle,
} from './engine/develop';
export { releaseProduct, salePrice, cannibalizedBy, discountProduct, retireProduct } from './engine/sale';
export { flawChance, warrantyDef, warrantyOptions, defaultWarranty, manufacturingCostOf, releaseUnitCost, recallCost, recallProduct, ignoreFlaw } from './engine/flaws';
export type { NextAction } from './engine/stats';
export {
  recallSpent,
  productExpenses,
  productReport,
  incomeSources,
  devCostOf,
  productTotals,
  marketShare,
  weekLedger,
  lastWeekNet,
  nextAction,
  fixedCosts,
} from './engine/stats';
export {
  seasonFactor,
  priceDemand,
  fanBoost,
  fanBuyers,
  marketStart,
  marketCurve,
  marketShareAt,
  marketTrend,
  audienceSize,
  HYPE_WEEKS,
  hypeBoost,
} from './engine/market';
export { isNews, readAllNews, ack, rivalNews, milestoneNews } from './engine/news';
export { moveTo } from './engine/move';
export { tick } from './engine/tick';
export { money, contractOffers, activeContracts, projectCount, projectLock, contractWeeks, contractLock, acceptContract, abandonContract } from './engine/contracts';
export { campaignsFor, buyCampaign, showWeek, showOf, standsFor, bookShow, tourOffer, tourLock, startTour } from './engine/shows';
export {
  isSubsidiary,
  subsidiaryIncome,
  acquirePrice,
  acquireLock,
  acquire,
  rivalPressure,
  rivalUnits,
  announcedRivals,
  releasedRivals,
  companyShares,
  lineReputation,
  lineEffect,
  linesFor,
  nextLineName,
} from './engine/rivals';
export type { EventDraft } from './engine/events';
export { eventEffect, drawEvents, activeEvents, marketMult, shortageOf, shortageFactor } from './engine/events';
export {
  archShares,
  milestoneDef,
  milestoneProgress,
  milestoneReached,
  rewardText,
  retroMilestones,
  investmentLock,
  routeLock,
  openRoute,
  closeRoute,
  routesUpkeep,
  exportBoost,
  patentIncome,
  weeklyUpkeep,
  buyInvestment,
  stopInvestment,
  nextMilestone,
  fanMilestones,
} from './engine/career';
export { restructureLock, restructureCash, restructureKeeps, restructure, bankrupt } from './engine/distress';
