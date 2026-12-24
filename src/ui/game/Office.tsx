/**
 * Le bureau : statistiques (ventes en barres vertes et rouges), entreprise (lieu, équipe, recrutement), journal et partie.
 * Ouvrir le bureau met le temps en pause ; rien ici ne fait avancer le calendrier.
 */
import { tabKeys } from './tabs';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BOURSE } from '../../content/finance';
import { ACHIEVEMENTS } from '../../content/achievements';
import { careerSummary, type EarnedAchievements } from '../../game/achievements';
import { INVESTMENTS, MEGAPROJECT_SLOTS, MEGAPROJECTS, MILESTONES, MILESTONE_GROUPS, type InvestmentDef, type MegaprojectDef, type MilestoneDef } from '../../content/career';
import { ARCHS, AUDIENCES, WEEKS_PER_YEAR, CATEGORIES, PRICES, RESEARCH_FAMILIES, STAFF, UPGRADES, type Role } from '../../content/hardware';
import { CANNIBAL, COMPANIES } from '../../content/rivals';
import { FLAW } from '../../content/events';
import {
  renameCompany,
  projectLock,
  cannibalizedBy,
  discountProduct,
  retireProduct,
  salePrice,
  abandonContract,
  acceptContract,
  activeContracts,
  announcedRivals,
  archDef,
  closeRoute,
  openRoute,
  routeLock,
  routesUpkeep,
  marketShareAt,
  marketTrend,
  companyDef,
  acquire,
  acquireLock,
  acquirePrice,
  calYear,
  companyShares,
  subsidiaryIncome,
  audienceDef,
  buyInvestment,
  buyBack,
  buyBackCost,
  capitalisation,
  goPublic,
  ipoLock,
  raiseCapital,
  raiseLock,
  revenue12,
  megaprojectInstallment,
  megaprojectLock,
  megaprojectsDone,
  pauseMegaproject,
  resumeMegaproject,
  startMegaproject,
  investmentLock,
  milestoneProgress,
  shortEur,
  shortNum,
  nextMilestone,
  rewardText,
  stopInvestment,
  weeklyUpkeep,
  candidates,
  clientDef,
  contractLock,
  contractWeeks,
  contractOffers,
  dateLabel,
  nextPartYear,
  productReport,
  productExpenses,
  incomeSources,
  readAllNews,
  isNews,
  devProducts,
  eur,
  fire,
  hire,
  linesFor,
  locationDef,
  marketShare,
  moveLock,
  moveTo,
  nextLocation,
  num,
  productTotals,
  releasedRivals,
  research,
  researchItems,
  researchPerWeek,
  train,
  trainCost,
  weekLedger,
  weeklyCosts,
  type Contract,
  type Employee,
  type GameState,
  type Result,
  type Product,
  type ResearchItem,
  activeEvents,
  eventEffect,
} from '../../game/engine';
import { ConfirmDialog, useModal } from '../common/ConfirmDialog';
import { ROUTES } from '../../content/business';
import { Icon, famStyle, type IconName } from '../common/Icon';
import { UpdateSettings, type Updates } from '../updates';
import { CompanyNameDialog, Modal } from './Dialogs';
import { Fold, ShortList } from './Fold';
import { Platforms } from './Platforms';
import { SalesReview } from './SalesReview';
import type { GameSession } from './useGameSession';
import { SceneSettings } from './scene/SceneSettings';

export type OfficeTab = 'stats' | 'entreprise' | 'contrats' | 'marche' | 'carriere' | 'recherche' | 'journal' | 'partie';

/** Onglets ; `fam` = teinte de l'icône (jetons --fam-*). */
const TABS: { id: OfficeTab; label: string; icon: IconName; fam: string }[] = [
  { id: 'stats', label: 'Statistiques', icon: 'chart', fam: 'cpu' },
  { id: 'entreprise', label: 'Entreprise', icon: 'building', fam: 'board' },
  { id: 'contrats', label: 'Contrats', icon: 'briefcase', fam: 'storage' },
  { id: 'marche', label: 'Marché', icon: 'trophy', fam: 'gpu' },
  { id: 'carriere', label: 'Carrière', icon: 'star', fam: 'psu' },
  { id: 'recherche', label: 'Recherche', icon: 'test', fam: 'ram' },
  { id: 'journal', label: 'Journal', icon: 'list', fam: 'screen' },
  { id: 'partie', label: 'Partie', icon: 'folder', fam: 'io' },
];
/** Lot 43 : onglets qui mènent à une étape du guide « Premiers pas ». */
const TAB_GUIDE: Partial<Record<OfficeTab, string>> = { contrats: 'contrat', recherche: 'recherche', entreprise: 'atelier employe' };

// ------------------------------------------------------------------ Graphique en barres

export interface BarDatum {
  label: string;
  pos: number;
  neg: number;
}

/** Barres vertes vers le haut (entrées), rouges vers le bas (coûts) ; courbe facultative (trésorerie). */
export function Bars({ data, label, height = 64, line }: { data: BarDatum[]; label: string; height?: number; line?: number[] }) {
  const w = Math.max(data.length, 8) * 10;
  const max = Math.max(1, ...data.map((d) => Math.max(d.pos, d.neg)));
  const hasNeg = data.some((d) => d.neg > 0);
  const mid = hasNeg ? height * 0.62 : height - 2;
  const upH = mid - 2;
  const downH = height - mid - 2;
  let path = '';
  if (line && line.length > 1) {
    const lo = Math.min(...line);
    const hi = Math.max(...line);
    const span = hi - lo || 1;
    path = line.map((v, i) => `${i ? 'L' : 'M'}${i * 10 + 5},${(2 + (1 - (v - lo) / span) * (height - 4)).toFixed(1)}`).join(' ');
  }
  return (
    <svg className="g-bars" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <line x1="0" x2={w} y1={mid} y2={mid} className="g-bars-axis" />
      {data.map((d, i) => (
        <g key={i}>
          <title>{d.label}</title>
          {d.pos > 0 && <rect className="g-bar-pos" x={i * 10 + 1.5} width="7" y={mid - (d.pos / max) * upH} height={Math.max(1, (d.pos / max) * upH)} rx="1" />}
          {d.neg > 0 && <rect className="g-bar-neg" x={i * 10 + 1.5} width="7" y={mid} height={Math.max(1, (d.neg / max) * downH)} rx="1" />}
        </g>
      ))}
      {path && <path d={path} className="g-bars-line" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

function productBars(p: Product, startYear: number, last?: number): BarDatum[] {
  const h = last ? p.history.slice(-last) : p.history;
  return h.map((x) => ({ label: `${dateLabel(x.week, startYear)} : ${num(x.units)} vendu(s) · +${eur(x.revenue)} −${eur(x.cost)}`, pos: x.revenue, neg: x.cost }));
}

/** Cartes des produits en vente, en surimpression à droite du garage. */
export function ProductCards({ world, onOpen }: { world: GameState; onOpen(): void }) {
  const expenses = useMemo(() => productExpenses(world), [world]);
  const list = world.products.filter((p) => {
    if (p.status === 'market') return true;
    // Un retrait dès la sortie ne laisse aucune semaine dans l’historique.
    const lastWeek = p.history.at(-1)?.week ?? p.releaseWeek;
    return p.status === 'retired' && lastWeek != null && lastWeek >= world.week - 8;
  }).slice(-3).reverse();
  if (!list.length) return null;
  return (
    <aside className="g-products" aria-label="Produits en vente">
      {list.map((p) => {
        const t = productReport(p, expenses);
        const last = p.history.at(-1);
        return (
          <button key={p.id} type="button" className="g-product" onClick={onOpen} aria-label={`${p.name} : ${num(t.units)} vendus, bénéfice ${eur(t.net)}. Ouvrir les statistiques.`}>
            <span className="g-product-head">
              <Icon name={archDef(p.arch).icon as IconName} size={16} />
              <strong>{p.name}</strong>
              {p.discount > 0 && p.status === 'market' ? <span className="g-tag">−{p.discount} %</span> : null}
              <span className="g-sub">{p.score}/10</span>
            </span>
            <span className="g-product-line">
              {p.status === 'retired' ? 'Terminé' : `${num(last?.units ?? 0)}/sem`} · {num(t.units)} vendus
              <span className={t.net >= 0 ? 'pos' : 'neg'} title={eur(t.net)}>
                {t.net >= 0 ? '+' : '−'}
                {shortEur(Math.abs(t.net))}
              </span>
            </span>
            <Bars data={productBars(p, world.startYear, 20)} label={`Ventes de ${p.name}`} height={40} />
          </button>
        );
      })}
    </aside>
  );
}

// ------------------------------------------------------------------ Bureau

export function Office({
  session,
  updates,
  tab,
  onTab,
  onClose,
  onNew,
  onSuccessor,
}: {
  session: GameSession;
  updates: Updates;
  tab: OfficeTab | null;
  onTab(t: OfficeTab): void;
  onClose(): void;
  onNew(): void;
  onSuccessor(pid: string): void;
}) {
  const ref = useModal(tab !== null);
  const readOnly = session.role !== 'writer';
  return (
    <dialog ref={ref} className="dialog g-bureau" onClose={e => {
      // Échap dans un bilan ou une confirmation ne ferme que la fenêtre au premier plan.
      if (e.target === e.currentTarget) onClose();
    }} aria-labelledby="g-bureau-title">
      <header className="g-dialog-head">
        <p className="g-kicker">Bureau · le temps est en pause</p>
        <h2 id="g-bureau-title">{TABS.find((t) => t.id === tab)?.label ?? 'Bureau'}</h2>
        <button type="button" className="g-close" aria-label="Fermer le bureau" onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="g-tabs" role="tablist" aria-label="Fiches du bureau" onKeyDown={(e) => tab && tabKeys(e, TABS.map((t) => t.id), tab, onTab, (id) => `gtab-${id}`)}>
        {TABS.map((t) => (
          <button key={t.id} id={`gtab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} aria-controls="g-tabpanel" className="g-tab" data-guide={TAB_GUIDE[t.id]} style={famStyle(t.fam)} onClick={() => onTab(t.id)}>
            <Icon name={t.icon} size={16} /> <span>{t.label}</span>
          </button>
        ))}
      </div>
      {tab && session.notice && <div role={session.notice.kind === 'error' ? 'alert' : 'status'} className={`notice notice-${session.notice.kind}`}>
        <span>{session.notice.text}</span>
        <button type="button" className="g-icon" aria-label="Fermer le message" onClick={session.dismissNotice}>✕</button>
      </div>}
      {/* Clé par onglet : chaque page s'ouvre en haut, sans garder le défilement de la précédente. */}
      <div key={tab ?? 'ferme'} className="g-tabpanel" id="g-tabpanel" role="tabpanel" aria-labelledby={`gtab-${tab}`}>
        {tab === 'stats' && <Stats session={session} onNew={onNew} onSuccessor={onSuccessor} readOnly={readOnly} />}
        {tab === 'entreprise' && <Company session={session} readOnly={readOnly} />}
        {tab === 'contrats' && <Contracts session={session} readOnly={readOnly} />}
        {tab === 'marche' && <Market session={session} readOnly={readOnly} />}
        {tab === 'carriere' && <Career session={session} readOnly={readOnly} />}
        {tab === 'recherche' && <Research session={session} readOnly={readOnly} />}
        {tab === 'journal' && <Journal session={session} />}
        {tab === 'partie' && <Game session={session} updates={updates} readOnly={readOnly} />}
      </div>
    </dialog>
  );
}

function SalesHistory({ product, startYear }: { product: Product; startYear: number }) {
  const [open, setOpen] = useState(false);
  if (!product.history.length) return <p className="g-sub">Aucune semaine de vente enregistrée.</p>;
  return (
    <details className="g-sales-history" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>Ventes par semaine · {product.history.length} sem.</summary>
      {open && <Bars data={productBars(product, startYear)} label={`${product.name}, recettes en vert et fabrication en rouge par semaine.`} height={80} />}
    </details>
  );
}

function Income({ world }: { world: GameState }) {
  const sources = useMemo(() => incomeSources(world), [world]);
  const rows = [
    ['Produits', sources.products], ['Commissions', sources.platforms], ['Brevets', sources.patents], ['Contrats', sources.contracts],
    ['Filiales', sources.subsidiaries], ['Jalons', sources.milestones],
  ] as const;
  const sum = rows.reduce((a, [, value]) => a + value, 0);
  if (!sum) return null;
  return (
    <section className="g-chart">
      <h3>Origine des recettes <span className="g-sub">· {Math.min(world.week - 1, WEEKS_PER_YEAR)} sem. écoulées</span></h3>
      <dl className="g-income">
        {rows.map(([label, amount]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd title={eur(amount)}>{shortEur(amount)} <span className="g-sub">{Math.round(100 * amount / sum)} %</span></dd>
            <i aria-hidden="true" style={{ width: `${100 * amount / sum}%` }} />
          </div>
        ))}
      </dl>
    </section>
  );
}

const ARCHIVE_PAGE = 10;

/** Titre d'une fiche produit repliée : ce qui permet de choisir laquelle ouvrir, alertes comprises. */
function ProductTitle({ world, product: p, net }: { world: GameState; product: Product; net: number }) {
  const last = p.history.at(-1);
  const alert = p.flaw === 'scandal' ? 'Scandale' : p.flaw === 'recalled' ? 'Rappelé' : p.status === 'market' && cannibalizedBy(world, p) ? 'Remplacé' : null;
  return (
    <span className="g-pf">
      <span className="g-pf-name">
        <h3>
          <Icon name={archDef(p.arch).icon as IconName} size={16} /> {p.name}
        </h3>{' '}
        {alert && <span className={`g-tag${p.flaw === 'recalled' ? '' : ' g-tag-warn'}`}>{alert}</span>}
      </span>{' '}
      <span className="g-pf-facts">
        <span>{score1(p.score ?? 0)}/10</span> <span>{p.status === 'retired' ? 'terminé' : last ? `${num(last.units)}/sem` : 'en vente'}</span>{' '}
        <strong className={net >= 0 ? 'pos' : 'neg'}>
          {net >= 0 ? '+' : ''}
          {shortEur(net)}
        </strong>
      </span>
    </span>
  );
}

export function Stats({ session, onNew, onSuccessor, readOnly }: { session: GameSession; onNew(): void; onSuccessor(pid: string): void; readOnly: boolean }) {
  const world = session.world;
  const [retiring, setRetiring] = useState<Product | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (reviewId === null) {
      reviewButton.current?.focus({ preventScroll: true });
      reviewButton.current = null;
    }
  }, [reviewId]);
  const lock = projectLock(world);
  const weeks = useMemo(() => weekLedger(world, 32), [world]);
  const expenses = useMemo(() => productExpenses(world), [world]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const pub = world.products.filter((p) => p.status === 'market' || p.status === 'retired').reverse();
  const review = pub.find(p => p.id === reviewId);
  const term = query.trim().toLowerCase();
  const matches = pub.filter(p => !term || `${p.name} ${p.line} ${yearAt(world, p.releaseWeek!)}`.toLowerCase().includes(term));
  const retired = matches.filter(p => p.status === 'retired')
    .sort((a, b) => (b.history.at(-1)?.week ?? b.releaseWeek!) - (a.history.at(-1)?.week ?? a.releaseWeek!));
  const pages = Math.ceil(retired.length / ARCHIVE_PAGE);
  const current = Math.max(0, Math.min(page, pages - 1));
  const visible = [...matches.filter(p => p.status === 'market'), ...retired.slice(current * ARCHIVE_PAGE, (current + 1) * ARCHIVE_PAGE)];
  const sold = world.products.reduce((a, p) => a + productTotals(p).units, 0);
  const best = pub.reduce((a, p) => Math.max(a, p.score ?? 0), 0);
  // Ouvert au départ : le produit en vente le plus récent, ou le seul produit.
  const first = pub.length === 1 ? pub[0].id : matches.find((p) => p.status === 'market')?.id;
  return (
    <div className="g-stats">
      <dl className="g-kpis">
        <div>
          <dt>
            <Icon name="chart" size={16} /> Trésorerie
          </dt>
          <dd className={world.cash < 0 ? 'neg' : ''}>{eur(world.cash)}</dd>
        </div>
        <div>
          <dt>
            <Icon name="box" size={16} /> Unités vendues
          </dt>
          <dd>{num(sold)}</dd>
        </div>
        <div>
          <dt>
            <Icon name="heart" size={16} /> Fans
          </dt>
          <dd>{num(world.fans)}</dd>
        </div>
        <div>
          <dt>
            <Icon name="trophy" size={16} /> Part de marché
          </dt>
          <dd>
            {(marketShare(world) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %{best ? <small> · meilleure note {best}/10</small> : null}
          </dd>
        </div>
      </dl>
      <section className="g-chart">
        <h3>Entrées et sorties par semaine</h3>
        {weeks.length ? (
          <Bars
            data={weeks.map((w) => ({ label: `${dateLabel(w.week, world.startYear)} : +${eur(w.income)} −${eur(w.spend)} · caisse ${eur(w.cash)}`, pos: w.income, neg: w.spend }))}
            line={weeks.map((w) => w.cash)}
            label={`Entrées en vert, sorties en rouge, trésorerie en ligne, sur ${weeks.length} semaines.`}
            height={110}
          />
        ) : (
          <p className="g-sub">Rien encore : laisse passer une première semaine.</p>
        )}
        <p className="g-legend" aria-hidden="true">
          <i className="pos" /> Entrées <i className="neg" /> Sorties <i className="line" /> Trésorerie
        </p>
      </section>
      <Income world={world} />
      {world.subsidiaries.length > 0 && (
        <Fold
          className="g-chart"
          title={
            <>
              <h3>Filiales</h3>
              <span className="g-sub">{world.subsidiaries.length} · {shortEur(world.subsidiaries.reduce((t, x) => t + weeklyAverage(world, x.company), 0))}/sem</span>
            </>
          }
        >
          <ul className="g-list">
            {world.subsidiaries.map((x) => {
              const co = COMPANIES.find((c) => c.id === x.company)!;
              const closed = co.to !== null && calYear(world) > co.to;
              return (
                <li key={x.company} className="g-row">
                  <span>
                    <strong>{co.label}</strong>
                    <span className="g-sub"> · rachetée en {yearAt(world, x.week)} pour {eur(x.price)}</span>
                  </span>
                  <span>{closed ? `Fermée en ${co.to}` : `${eur(weeklyAverage(world, x.company))} / sem.`}</span>
                </li>
              );
            })}
          </ul>
        </Fold>
      )}
      {pub.length > ARCHIVE_PAGE && (
        <div className="g-catalog-tools">
          <input className="g-input" type="search" aria-label="Filtrer le catalogue" placeholder="Produit, gamme ou année de sortie" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} />
          <span className="g-sub" role="status">{matches.length} résultat{matches.length === 1 ? '' : 's'}</span>
          {pages > 1 && <div className="g-archive-nav" role="group" aria-label="Archives">
            <button type="button" className="btn" aria-label="Retraits plus récents" disabled={!current} onClick={() => setPage(current - 1)}>‹</button>
            <span>Retraits {current + 1}/{pages}</span>
            <button type="button" className="btn" aria-label="Retraits plus anciens" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>›</button>
          </div>}
        </div>
      )}
      {pub.length === 0 ? (
        <div className="g-empty">
          <Icon name="cube" size={28} />
          <p>{devProducts(world).length ? `Aucun produit sorti. « ${devProducts(world)[0].name} » est en développement : ses ventes s’afficheront ici.` : 'Aucun produit sorti. Conçois une calculatrice pour voir ses ventes ici.'}</p>
          {lock && <p className="g-sub">{activeContracts(world).length && locationDef(world.location).parallel === 1 ? 'Le contrat occupe le seul poste disponible.' : lock}</p>}
          <button type="button" className="btn btn-primary" disabled={readOnly || !!lock} onClick={onNew}>
            Nouveau produit
          </button>
        </div>
      ) : (
        visible.map((p) => {
          const t = productReport(p, expenses);
          const { dev, recall } = t;
          const previous = p.prev ? world.products.find(x => x.id === p.prev) : undefined;
          return (
            <Fold key={p.id} className="g-chart g-product-fold" open={p.id === first} title={<ProductTitle world={world} product={p} net={t.net} />}>
              <p className="g-sub">
                  {yearAt(world, p.releaseWeek!)} · {audienceDef(p.audience).label} · {PRICES.find((x) => x.id === p.price)?.label.toLowerCase()}{' '}
                  {p.discount ? (
                    <>
                      <s>{eur(p.unitPrice)}</s> {eur(salePrice(p))} (−{p.discount} %)
                    </>
                  ) : (
                    eur(p.unitPrice)
                  )}
              </p>
              {p.flaw === 'scandal' && <p className="g-tag g-tag-warn">Scandale : ventes −{Math.round((1 - FLAW.scandalSales) * 100)} %</p>}
              {p.status === 'market' && cannibalizedBy(world, p) && <p className="g-tag g-tag-warn">Remplacé par « {cannibalizedBy(world, p)!.name} » : ventes −{Math.round((1 - CANNIBAL) * 100)} %</p>}
              <div className="g-product-actions">
                <button type="button" className="btn" aria-label={pub.length > 1 ? `Comparer ${p.name}` : `Bilan des ventes de ${p.name}`}
                  onClick={e => { reviewButton.current = e.currentTarget; setReviewId(p.id); }}>
                  <Icon name="chart" size={16} /> {pub.length > 1 ? 'Comparer' : 'Bilan des ventes'}
                </button>
                <button type="button" className="btn" disabled={readOnly || !!lock} title={lock ?? undefined} onClick={() => onSuccessor(p.id)}>
                  <Icon name="forward" size={16} /> Créer un successeur
                </button>
                {p.status === 'market' && p.discount < 40 && (
                  <button type="button" className="btn" disabled={readOnly} onClick={() => session.run((w) => discountProduct(w, p.id))}>
                    Solder −{p.discount ? 40 : 20} %
                  </button>
                )}
                {p.status === 'market' && (
                  <button type="button" className="btn btn-ghost" disabled={readOnly} onClick={() => setRetiring(p)}>
                    Retirer
                  </button>
                )}
              </div>
              {previous && <p className="g-coach">Face à {previous.name} · note de {previous.score}/10 à {p.score}/10 · marge unitaire au tarif initial de {eur(previous.unitPrice - previous.unitCost)} à {eur(p.unitPrice - p.unitCost)}.</p>}
              <SalesHistory product={p} startYear={world.startYear} />
              <dl className="g-mini">
                <div>
                  <dt>Vendus</dt>
                  <dd>{num(t.units)}</dd>
                </div>
                <div>
                  <dt>Achetés par tes fans</dt>
                  <dd>{num(p.fanUnits)}</dd>
                </div>
                <div>
                  <dt>Part de marché</dt>
                  <dd>{(t.share * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</dd>
                </div>
                <div>
                  <dt>Recettes</dt>
                  <dd className="pos">{eur(t.revenue)}</dd>
                </div>
                <div>
                  <dt>Fabrication + dév.</dt>
                  <dd className="neg">{eur(t.cost + dev)}</dd>
                </div>
                {recall > 0 && (
                  <div>
                    <dt>Rappel</dt>
                    <dd className="neg">{eur(recall)}</dd>
                  </div>
                )}
                <div>
                  <dt>Bénéfice</dt>
                  <dd className={t.net >= 0 ? 'pos' : 'neg'}>{eur(t.net)}</dd>
                </div>
                <div>
                  <dt>Fans gagnés</dt>
                  <dd>+{num(p.fansGained)}</dd>
                </div>
              </dl>
            </Fold>
          );
        })
      )}
      {review && <Modal
        kicker="Statistiques"
        title={pub.length > 1 ? 'Comparer les produits' : 'Bilan des ventes'}
        className="g-sales-dialog"
        onClose={() => setReviewId(null)}
        onSubmit={() => setReviewId(null)}
        footer={<button type="submit" className="btn btn-primary">Retour au catalogue</button>}
      >
        <SalesReview world={world} product={review} expenses={expenses} />
      </Modal>}
      <ConfirmDialog
        open={retiring !== null}
        title={`Retirer « ${retiring?.name ?? ''} » ?`}
        text="Les ventes s’arrêtent tout de suite. Le produit ne revient pas en vente."
        confirmLabel={`Retirer « ${retiring?.name ?? ''} »`}
        destructive
        onConfirm={() => retiring && session.run((w) => retireProduct(w, retiring.id))}
        onClose={() => setRetiring(null)}
      />
    </div>
  );
}

/** Jauge « valeur / objectif » d'un seuil de déménagement. */
function Need({ label, have, need, fmt }: { label: string; have: number; need: number; fmt(v: number): string }) {
  const pct = have >= need ? 100 : Math.floor(100 * Math.max(0, have) / need);
  return (
    <div className="g-need">
      <span>
        {label} <strong>{fmt(Math.max(0, have))}</strong> / {fmt(need)}
      </span>
      <span className="g-meter" role="progressbar" aria-label={`${label} : ${pct} %`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i className={pct >= 100 ? 'is-full' : ''} style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

function Skill({ tech, design, research: r = 0 }: { tech: number; design: number; research?: number }) {
  if (r > 0 && tech + design === 0)
    return (
      <span className="g-pills">
        <span className="g-stat g-stat-research">
          Recherche <strong>{r}</strong>
        </span>
      </span>
    );
  return (
    <span className="g-pills">
      <span className="g-stat g-stat-tech">
        Technique <strong>{tech}</strong>
      </span>
      <span className="g-stat g-stat-design">
        Design <strong>{design}</strong>
      </span>
    </span>
  );
}

/** Lieu, déménagement, équipe et recrutement. */
/** Logistique et export (lot 22) : routes ouvertes, coûts et bonus de ventes. */
function Logistics({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const [closing, setClosing] = useState<string | null>(null);
  const closeDef = ROUTES.find((r) => r.id === closing);
  const upkeep = routesUpkeep(s);
  const on = ROUTES.filter((r) => s.routes.includes(r.id));
  const locked = ROUTES.filter((r) => !on.includes(r) && routeLock(s, r.id));
  const ready = ROUTES.filter((r) => !on.includes(r) && !locked.includes(r));
  const row = (r: (typeof ROUTES)[number]) => {
    const on = s.routes.includes(r.id);
    const lock = routeLock(s, r.id);
    return (
      <li key={r.id} className={`g-row g-mrow g-invest${on ? ' is-on' : ''}`}>
        <span className="g-res-text g-invest-text">
          <strong className="g-goal-title">
            {on && <Icon name="check" size={14} />}
            {r.label}
          </strong>
          <span className="g-sub">
            {r.blurb} Ventes +{Math.round(r.bonus * 100)} %{r.delay ? ` à partir de la ${r.delay}e semaine de vente` : ''} · {eur(r.setup)} · {eur(r.weekly)}/sem.
          </span>
        </span>
        {on ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => setClosing(r.id)}>
            Fermer
          </button>
        ) : lock ? (
          <span className="g-sub g-res-lock">{lock}</span>
        ) : (
          <button type="button" className="btn" disabled={readOnly || s.cash < r.setup} onClick={() => session.run((w) => openRoute(w, r.id))}>
            Ouvrir
          </button>
        )}
      </li>
    );
  };
  return (
    <section className="g-chart">
      <h3>Logistique et export</h3>
      <p className="g-sub">Exporte tes produits pour vendre plus. Les bonus des routes ouvertes s’additionnent.</p>
      {ready.length > 0 && <ul className="g-list">{ready.map(row)}</ul>}
      {on.length + locked.length > 0 && (
        <Fold className="g-others" title={restLabel(on.length, 'ouverte', locked.length)}>
          <ul className="g-list">{[...on, ...locked].map(row)}</ul>
        </Fold>
      )}
      <p className="g-sub">{upkeep ? `Logistique : ${eur(upkeep)} par semaine.` : 'Aucune route ouverte : tu vends seulement dans ton pays.'}</p>
      <ConfirmDialog
        open={closeDef !== undefined}
        title={`Fermer ${closeDef?.label ?? ''} ?`}
        text="Le bonus et l’entretien s’arrêtent. La mise en place n’est pas remboursée : rouvrir la route coûtera le prix complet."
        confirmLabel={`Fermer ${closeDef?.label ?? ''}`}
        destructive
        onConfirm={() => closing && session.run((w) => closeRoute(w, closing))}
        onClose={() => setClosing(null)}
      />
    </section>
  );
}

/** Bourse (lot 40) : entrée, objectif annuel des actionnaires, levées et rachats. */
export function Bourse({ world: s, readOnly, onRun }: { world: GameState; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }) {
  const b = s.bourse;
  const revenue = revenue12(s);
  const points = (p: number) => `${(p / 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} points`;
  if (!b?.listed) {
    const lock = ipoLock(s);
    return (
      <section className="g-chart">
        <h3>Bourse</h3>
        {b ? (
          <p className="g-sub">Tu as racheté toutes tes actions : l’entreprise n’est plus cotée.</p>
        ) : (
          <>
            <p className="g-sub">
              Vends {BOURSE.ipoShare} % du capital pour lever des fonds tout de suite. En échange, les actionnaires attendent +{Math.round(BOURSE.growth * 100)} % de chiffre d’affaires chaque année.
            </p>
            {lock ? (
              <p className="g-sub g-res-lock">{lock}</p>
            ) : (
              <button type="button" className="btn btn-primary" disabled={readOnly} onClick={() => onRun((w) => goPublic(w))}>
                Entrer en bourse · {shortEur(Math.round((capitalisation(s, BOURSE.startPrice) * BOURSE.ipoShare) / 100))}
              </button>
            )}
          </>
        )}
      </section>
    );
  }
  const raise = raiseLock(s);
  const partial = Math.min(10, 100 - b.stake);
  return (
    <section className="g-chart">
      <h3>
        Bourse <span className="g-sub">· tu détiens {b.stake} % · cours {points(b.price)}</span>
      </h3>
      <p className="g-sub">
        Objectif de l’année : {shortEur(b.target)} de chiffre d’affaires sur 12 mois ({shortEur(revenue)} aujourd’hui).
      </p>
      <GoalBar value={revenue} target={b.target} />
      {b.history.length > 0 && (
        <ul className="g-list is-dense">
          {b.history.slice(-5).reverse().map((h) => (
            <li key={h.year} className="g-row">
              <span>{h.year} : {h.met ? 'objectif atteint' : 'objectif raté'}</span>
              <span className={h.met ? 'pos' : 'neg'}>{points(h.price)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="g-actions">
        <button type="button" className="btn" disabled={readOnly || raise !== null} onClick={() => onRun((w) => raiseCapital(w))}>
          Lever {BOURSE.raiseShare} % · {shortEur(Math.round((capitalisation(s, b.price) * BOURSE.raiseShare) / 100))}
        </button>
        <button type="button" className="btn" disabled={readOnly || s.cash < buyBackCost(s, partial)} onClick={() => onRun((w) => buyBack(w, partial))}>
          Racheter {partial} % · {shortEur(buyBackCost(s, partial))}
        </button>
        <button type="button" className="btn" disabled={readOnly || s.cash < buyBackCost(s, 100 - b.stake)} onClick={() => onRun((w) => buyBack(w, 100 - b.stake))}>
          Tout racheter · {shortEur(buyBackCost(s, 100 - b.stake))}
        </button>
      </div>
      {raise && <p className="g-sub">{raise}</p>}
    </section>
  );
}

export function Company({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const loc = locationDef(s.location);
  const next = nextLocation(s);
  const lock = next ? moveLock(s, next) : null;
  const costs = weeklyCosts(s);
  const [confirmMove, setConfirmMove] = useState(false);
  const [leaving, setLeaving] = useState<Employee | null>(null);
  const [role, setRole] = useState<Role>('ingenieur');
  const cands = candidates(s, role);
  const full = s.staff.length >= loc.seats;
  return (
    <div className="g-stack">
      <section className="g-chart">
        <h3>
          <Icon name="building" size={16} /> {loc.label}
        </h3>
        <p>{loc.blurb}</p>
        <dl className="g-mini">
          <div>
            <dt>Loyer</dt>
            <dd className="neg">{eur(loc.rent)}/sem</dd>
          </div>
          <div>
            <dt>Salaires</dt>
            <dd className="neg">{eur(costs.salaries)}/sem</dd>
          </div>
          <div>
            <dt>Postes</dt>
            <dd>
              {s.staff.length} / {loc.seats}
            </dd>
          </div>
          <div>
            <dt>Produits en parallèle</dt>
            <dd>{loc.parallel}</dd>
          </div>
          <div>
            <dt>Fabrication</dt>
            <dd>{loc.fab < 1 ? `−${Math.round((1 - loc.fab) * 100)} %` : 'prix normal'}</dd>
          </div>
        </dl>
      </section>

      {next && (
        <section className="g-chart">
          <h3>
            Prochain lieu : {next.label}
          </h3>
          <p>{next.blurb}</p>
          <Need label="Fans" have={s.fans} need={next.fans} fmt={num} />
          <Need label="Trésorerie" have={s.cash} need={next.price} fmt={eur} />
          <p className="g-sub">
            Prix {eur(next.price)} · loyer {eur(next.rent)}/sem · {next.seats} postes{next.parallel > 1 ? ` · ${next.parallel} produits en parallèle` : ''}
            {next.fab < 1 ? ` · fabrication −${Math.round((1 - next.fab) * 100)} %` : ''}
          </p>
          <div className="actions">
            <button type="button" className="btn btn-primary" data-guide="atelier" disabled={readOnly || !!lock} onClick={() => setConfirmMove(true)}>
              Déménager pour {eur(next.price)}
            </button>
            {lock && <span className="g-sub">{lock}</span>}
          </div>
        </section>
      )}

      <Logistics session={session} readOnly={readOnly} />
      <Bourse world={s} readOnly={readOnly} onRun={(cmd) => session.run(cmd)} />

      <section className="g-chart">
        <h3>
          <Icon name="users" size={16} /> Équipe{' '}
          {s.staff.length > 0 && (
            <span className="g-sub">
              · {s.staff.length} sur {loc.seats} postes · {eur(costs.salaries)}/sem
            </span>
          )}
        </h3>
        {s.staff.length === 0 ? (
          <p className="g-sub">{loc.seats ? 'Personne pour l’instant : recrute un premier talent ci-dessous.' : 'Le garage n’a pas de place : déménage dans un atelier pour recruter.'}</p>
        ) : (
          <ShortList
            items={s.staff}
            more="employés"
            render={(e) => (
              <li key={e.id}>
                <Fold
                  className="g-staff"
                  title={
                    <>
                      <span className="g-staff-text">
                        <strong>{e.name}</strong>
                        <span className="g-sub">
                          {e.role === 'chercheur' ? `Chercheur · Recherche ${e.research}` : `Ingénieur · Technique ${e.tech} · Design ${e.design}`}
                        </span>
                      </span>
                      <span className="neg g-staff-pay">{eur(e.salary)}/sem</span>
                    </>
                  }
                >
                  <button type="button" className="btn" disabled={readOnly} onClick={() => setLeaving(e)}>
                    Licencier
                  </button>
                </Fold>
              </li>
            )}
          />
        )}
        <p className="g-sub">
          Les ingénieurs renforcent tes produits, les chercheurs rapportent des points de recherche.
        </p>
      </section>

      {loc.seats > 0 && (
        <section className="g-chart">
          <h3>Candidats</h3>
          <div className="g-seg" role="group" aria-label="Rôle recherché">
            {(['ingenieur', 'chercheur'] as const).map((r) => (
              <button key={r} type="button" className="g-pill" aria-pressed={role === r} onClick={() => setRole(r)}>
                {r === 'ingenieur' ? 'Ingénieurs' : 'Chercheurs'}
              </button>
            ))}
          </div>
          {full ? (
            <p className="g-sub">Tous les postes sont pris. {next ? `Le prochain lieu en offre ${next.seats}.` : ''}</p>
          ) : (
            <ul className="g-cands">
              {cands.map((c, i) => {
                const fee = c.salary * STAFF.feeWeeks;
                return (
                  <li key={`${c.name}-${i}`} className="g-cand">
                    <strong>{c.name}</strong>
                    <Skill tech={c.tech} design={c.design} research={c.research} />
                    <span className="g-sub">
                      Salaire {eur(c.salary)}/sem · recrutement {eur(fee)}
                    </span>
                    <button type="button" className="btn" data-guide="employe" disabled={readOnly || s.cash < fee} onClick={() => session.run((w) => hire(w, i, role))}>
                      Recruter {c.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {next && (
        <ConfirmDialog
          open={confirmMove}
          title={`Déménager dans un ${next.label.toLowerCase()} ?`}
          text={`Tu paies ${eur(next.price)} maintenant, puis un loyer de ${eur(next.rent)} chaque semaine (au lieu de ${eur(loc.rent)}). On ne revient pas en arrière.`}
          confirmLabel={`Déménager pour ${eur(next.price)}`}
          onConfirm={() => {
            session.run((w) => moveTo(w, next.id));
            setConfirmMove(false);
          }}
          onClose={() => setConfirmMove(false)}
        />
      )}
      <ConfirmDialog
        open={!!leaving}
        title={`Licencier ${leaving?.name ?? ''} ?`}
        text={`${leaving?.name ?? ''} quitte l’équipe tout de suite : son salaire n’est plus payé, ses points ne s’ajoutent plus. Les frais de recrutement ne sont pas rendus.`}
        confirmLabel="Licencier"
        destructive
        onConfirm={() => {
          if (leaving) session.run((w) => fire(w, leaving.id));
          setLeaving(null);
        }}
        onClose={() => setLeaving(null)}
      />
    </div>
  );
}

function ResearchRow({ it, rp, readOnly, onDo }: { it: ResearchItem; rp: number; readOnly: boolean; onDo(): void }) {
  const state = it.state === 'done' ? 'is-done' : it.state === 'locked' ? 'is-locked' : 'is-ready';
  return (
    <li className={`g-row g-res g-node ${state}`}>
      <span className="g-node-dot" aria-hidden="true">
        {it.state === 'done' ? <Icon name="check" size={12} /> : it.state === 'locked' ? <Icon name="lock" size={11} /> : null}
      </span>
      <span className="g-res-text">
        <strong>{it.label}</strong>
        <span className="g-sub">{it.blurb}</span>
      </span>
      {it.state === 'done' ? (
        <span className="g-res-done">Fait</span>
      ) : it.state === 'locked' ? (
        <span className="g-sub g-res-lock">{it.lock}</span>
      ) : (
        <button type="button" className="btn" disabled={readOnly || rp < it.cost} onClick={onDo}>
          Rechercher · {num(it.cost)} pts
        </button>
      )}
    </li>
  );
}

interface ResearchFamily {
  id: string;
  label: string;
  icon: IconName;
  items: ResearchItem[];
}

/** Points de recherche : arbre par famille (architectures, composants, améliorations) et formation. */
/** Famille d'une amélioration dans l'onglet Recherche (lot 23). */
function upFamily(itemId: string): string {
  const e = UPGRADES.find((u) => `up:${u.id}` === itemId)?.effect;
  if (e === 'routeCost' || e === 'shipDelay' || e === 'export') return 'logistique';
  if (e === 'audience') return 'etudes';
  if (e === 'catReview' || e === 'catSales' || e === 'catFab') return 'categories';
  if (e === 'patent') return 'brevets';
  if (e === 'slotTech' || e === 'slotCost') return 'materiel';
  return 'up';
}

/** « 4 ouvertes, 1 à venir », sans jamais écrire de zéro. */
function restLabel(done: number, word: string, locked: number): string {
  return [done ? `${done} ${word}${done > 1 ? 's' : ''}` : '', locked ? `${locked} à venir` : ''].filter(Boolean).join(', ');
}

/** « 15 autres : 12 acquises, 3 à venir ». */
function othersLabel(done: number, locked: number): string {
  const total = done + locked;
  return `${total} autre${total > 1 ? 's' : ''} : ${restLabel(done, 'acquise', locked)}`;
}

export function Research({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const items = researchItems(s);
  const per = researchPerWeek(s);
  const next = nextPartYear(s);
  const [filter, setFilter] = useState<string>('todo');
  const doIt = (id: string) => session.run((w) => research(w, id));
  const fams: ResearchFamily[] = [
    { id: 'arch', label: 'Architectures', icon: 'cube' as IconName, items: items.filter((x) => x.kind === 'arch') },
    ...RESEARCH_FAMILIES.map((sl) => ({ id: sl.id, label: sl.label, icon: sl.icon as IconName, items: items.filter((x) => x.slot === sl.id) })),
    { id: 'up', label: 'Améliorations', icon: 'wrench' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'up') },
    // Lot 23 : nouvelles familles de recherche.
    { id: 'logistique', label: 'Logistique', icon: 'box' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'logistique') },
    { id: 'etudes', label: 'Études de marché', icon: 'users' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'etudes') },
    { id: 'categories', label: 'Technologies par catégorie', icon: 'cpu' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'categories') },
    { id: 'brevets', label: 'Brevets', icon: 'flag' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'brevets') },
    { id: 'materiel', label: 'Matériel', icon: 'cpu' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'materiel') },
  ].filter((f) => f.items.length > 0);
  const ready = (f: ResearchFamily) => f.items.filter((x) => x.state === 'ready').length;
  const todo = fams.filter((f) => ready(f) > 0);
  const shown = filter === 'todo' ? todo : filter === 'all' ? fams : fams.filter((f) => f.id === filter);
  const chip = (id: string, label: string, icon?: IconName, count?: number) => (
    <button key={id} type="button" className="g-chip" aria-pressed={filter === id} onClick={() => setFilter(id)} style={icon ? famStyle(id) : undefined}>
      {icon && <Icon name={icon} size={14} />}
      {label}
      {count ? <b>{count}</b> : null}
    </button>
  );
  return (
    <div className="g-stack">
      <dl className="g-kpis">
        <div>
          <dt>
            <Icon name="test" size={16} /> Points de recherche
          </dt>
          <dd>{num(s.rp)}</dd>
        </div>
        <div>
          <dt>Cette semaine</dt>
          <dd>
            +{num(per.dev + per.staff + per.contracts)}
            <small>
              {' '}
              · dév. {per.dev} · chercheurs {per.staff} · contrats {per.contracts}
            </small>
          </dd>
        </div>
      </dl>
      <p className="g-sub">Le développement et tes chercheurs rapportent des points chaque semaine.</p>

      <div className="g-chips" role="group" aria-label="Filtrer la recherche">
        {chip('todo', 'À rechercher', undefined, todo.reduce((a, f) => a + ready(f), 0))}
        {chip('all', 'Tout')}
        {fams.filter((f) => ready(f) > 0 || filter === f.id).map((f) => chip(f.id, f.label, f.icon, ready(f)))}
      </div>

      {shown.length === 0 ? (
        <p className="g-sub">{next ? `Rien à rechercher pour l’instant. Prochains composants en ${next}.` : 'Tout est recherché.'}</p>
      ) : (
        shown.map((f) => {
          const doneN = f.items.filter((x) => x.state === 'done').length;
          const rows = (list: ResearchItem[]) => (
            <ul className="g-list g-tree-list">
              {list.map((it) => (
                <ResearchRow key={it.id} it={it} rp={s.rp} readOnly={readOnly} onDo={() => doIt(it.id)} />
              ))}
            </ul>
          );
          const others = f.items.filter((x) => x.state !== 'ready');
          return (
            <Fold
              key={`${filter}:${f.id}`}
              className="g-chart g-tree"
              open={filter !== 'all' || ready(f) > 0}
              style={famStyle(f.id)}
              title={
                <>
                  <span className="g-fam is-sm">
                    <Icon name={f.icon} size={15} />
                  </span>
                  <span className="g-tree-title">{f.label}</span>
                  <span className="g-sub">
                    {doneN}/{f.items.length}
                    {ready(f) ? ` · ${ready(f)} à rechercher` : ''}
                  </span>
                </>
              }
            >
              {ready(f) > 0 ? (
                <>
                  {rows(f.items.filter((x) => x.state === 'ready'))}
                  {others.length > 0 && (
                    <Fold className="g-others" title={othersLabel(doneN, others.length - doneN)}>
                      {rows(others)}
                    </Fold>
                  )}
                </>
              ) : (
                rows(f.items)
              )}
            </Fold>
          );
        })
      )}

      {s.staff.length === 0 ? (
        <section className="g-chart">
          <h3>Formation</h3>
          <p className="g-sub">Recrute une équipe (onglet Entreprise) pour la former : +{STAFF.train.gain} sur une compétence, salaire ajusté.</p>
        </section>
      ) : (
        <Fold
          className="g-chart"
          title={
            <>
              <strong>Formation</strong>
              <span className="g-sub">
                {s.staff.length} employé{s.staff.length > 1 ? 's' : ''}
              </span>
            </>
          }
        >
          <ul className="g-list">
            {s.staff.map((e) => {
              const cost = trainCost(e);
              const stats = e.role === 'chercheur' ? (['research'] as const) : (['tech', 'design'] as const);
              return (
                <li key={e.id} className="g-row g-person">
                  <span>
                    <strong>{e.name}</strong>
                    <Skill tech={e.tech} design={e.design} research={e.research} />
                  </span>
                  <span className="g-person-end">
                    {stats.map((st) => (
                      <button key={st} type="button" className="btn" disabled={readOnly || s.rp < cost} onClick={() => session.run((w) => train(w, e.id, st))}>
                        +{STAFF.train.gain} {st === 'tech' ? 'Technique' : st === 'design' ? 'Design' : 'Recherche'} · {cost} pts
                      </button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </Fold>
      )}
    </div>
  );
}

/** Barre d'avancement d'un contrat (Technique ou Design). */
function DealBar({ label, done, need, kind }: { label: string; done: number; need: number; kind: 'tech' | 'design' }) {
  const pct = Math.min(100, Math.round((done / Math.max(1, need)) * 100));
  return (
    <span className={`g-deal-bar g-deal-${kind}`}>
      <span className="g-sub">
        {label} {num(Math.min(done, need))}/{num(need)}
      </span>
      <span className="g-deal-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}

const SIZE_LABEL: Record<Contract['size'], string> = { petit: 'petit contrat', moyen: 'contrat moyen', grand: 'grand contrat' };

function dealText(c: Contract): string {
  const cl = clientDef(c.client);
  return `${cl.job.charAt(0).toUpperCase()}${cl.job.slice(1)} · Technique ${num(c.tech)} · Design ${num(c.design)} · ${c.weeks} semaines`;
}

/** Commandes de développement : offres du trimestre, contrat en cours et derniers contrats finis. */
function Contracts({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const offers = contractOffers(s);
  const recommended = offers.filter(c => !contractLock(s, c) && contractWeeks(s, c) <= c.weeks)
    .sort((a, b) => contractWeeks(s, a) - contractWeeks(s, b))[0];
  const active = activeContracts(s);
  const ended = s.contracts.filter((c) => c.status === 'done' || c.status === 'failed').slice(-5).reverse();
  const next = s.week + ((12 - ((s.week - 1) % 12)) % 12 || 12);
  const [drop, setDrop] = useState<Contract | null>(null);
  return (
    <div className="g-stack">
      <p className="g-sub">
        Un client commande des points de Technique et de Design avant une date. Un contrat prend la place d’un produit : {locationDef(s.location).parallel > 1 ? `${locationDef(s.location).parallel} projets à la fois ici` : 'un seul projet à la fois ici'}. Payé à la livraison ; raté ou abandonné, il coûte une pénalité.
      </p>

      {active.length > 0 && (
        <section className="g-chart">
          <h3>En cours</h3>
          <ul className="g-list">
            {active.map((c) => {
              const cl = clientDef(c.client);
              const left = Math.max(0, (c.dueWeek ?? s.week) - s.week);
              return (
                <li key={c.id} className="g-row g-deal">
                  <span className="g-res-text">
                    <strong>{cl.label}</strong>
                    <span className="g-sub">
                      {dealText(c)} · encore {left} semaine{left > 1 ? 's' : ''}
                    </span>
                    <DealBar label="Technique" done={c.techDone} need={c.tech} kind="tech" />
                    <DealBar label="Design" done={c.designDone} need={c.design} kind="design" />
                  </span>
                  <span className="g-deal-end">
                    <strong className="pos">{eur(c.pay)}</strong>
                    <button type="button" className="btn" disabled={readOnly} onClick={() => setDrop(c)}>
                      Abandonner
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="g-chart">
        <h3>Offres du trimestre</h3>
        <p className="g-sub">Nouvelles offres le {dateLabel(next, s.startYear)}.</p>
        {offers.length === 0 ? (
          <p className="g-sub">Plus d’offre ce trimestre.</p>
        ) : (
          <ul className="g-list">
            {offers.map((c) => {
              const cl = clientDef(c.client);
              const lock = contractLock(s, c);
              const need = contractWeeks(s, c);
              return (
                <li key={c.id} className={`g-row g-deal${c === recommended ? ' is-recommended' : ''}`}>
                  <span className="g-res-text">
                    {c === recommended && <span className="g-tag">Conseillé avec ton équipe</span>}
                    <strong>
                      {cl.label} <span className="g-sub">· {SIZE_LABEL[c.size]}</span>
                    </strong>
                    <span className="g-sub">{dealText(c)}</span>
                    <span className={`g-sub${need > c.weeks ? ' neg' : ''}`}>
                      {need > c.weeks ? `Trop juste : ~${need} semaines avec ton équipe actuelle` : `Faisable en ~${need} semaine${need > 1 ? 's' : ''}`} · pénalité si raté : {eur(c.penalty)}
                    </span>
                  </span>
                  <span className="g-deal-end">
                    <strong className="pos">{eur(c.pay)}</strong>
                    {lock && <span className="g-sub g-res-lock">{lock}</span>}
                    <button type="button" className="btn btn-primary" disabled={readOnly || !!lock} onClick={() => session.run((w) => acceptContract(w, c.id))}>
                      Accepter
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {ended.length > 0 && (
        <section className="g-chart">
          <h3>Derniers contrats</h3>
          <ul className="g-list">
            {ended.map((c) => (
              <li key={c.id} className="g-row">
                <span>
                  <strong>{clientDef(c.client).label}</strong> <span className="g-sub">· {clientDef(c.client).job}</span>
                </span>
                <span className={c.status === 'done' ? 'pos' : 'neg'}>{c.status === 'done' ? `Livré · +${eur(c.pay)}` : `Raté · −${eur(c.penalty)}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ConfirmDialog
        open={drop !== null}
        title="Abandonner le contrat ?"
        text={drop ? `${clientDef(drop.client).label} ne paiera pas et réclamera une pénalité de ${eur(drop.penalty)}. Le travail déjà fait est perdu.` : ''}
        confirmLabel={drop ? `Abandonner (pénalité ${eur(drop.penalty)})` : 'Abandonner'}
        destructive
        onClose={() => setDrop(null)}
        onConfirm={() => {
          if (drop) session.run((w) => abandonContract(w, drop.id));
          setDrop(null);
        }}
      />
    </div>
  );
}

export function Journal({ session }: { session: GameSession }) {
  const world = session.world;
  const news = world.inbox.filter(isNews).reverse();
  const entries = world.journal.slice(-60).reverse();
  return (
    <div className="g-stack">
      {news.length > 0 && <section className="g-chart">
        <h3>Actualités · {news.length}</h3>
        <button type="button" className="btn" disabled={session.role !== 'writer'} onClick={() => session.run(readAllNews)}>Tout marquer comme lu</button>
        <ShortList
          items={news}
          more="actualités"
          render={(item) => (
            <li key={item.id}>
              <details className="g-sales-history">
                <summary>{item.title}</summary>
                {item.lines.map((line, i) => <p key={i}>{line}</p>)}
              </details>
            </li>
          )}
        />
      </section>}
      <h3>Journal de l’entreprise</h3>
      <ShortList
        ordered
        className="g-journal"
        items={entries}
        limit={10}
        more="entrées"
        render={(j, i) => (
          <li key={entries.length - i}>
            <span className="muted small">{dateLabel(j.week, world.startYear)}</span> {j.text}
          </li>
        )}
      />
      <h3>Dernières écritures</h3>
      <ShortList
        className="g-list is-dense"
        items={world.ledger.slice(-16).reverse()}
        limit={6}
        more="écritures"
        render={(e) => (
          <li key={e.id} className="g-row">
            <span>
              <span className="muted small">S{e.week}</span> {e.label}
            </span>
            <span className={e.amount < 0 ? 'neg' : 'pos'}>
              {e.amount < 0 ? '−' : '+'}
              {eur(Math.abs(e.amount))}
            </span>
          </li>
        )}
      />
    </div>
  );
}

function Game({ session, updates, readOnly }: { session: GameSession; updates: Updates; readOnly: boolean }) {
  const [confirmNew, setConfirmNew] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const s = session.world;
  return (
    <div className="g-stack">
      <div className="g-row">
        <span>
          <span className="g-sub">Entreprise</span>
          <strong className="g-company-name">{s.companyName}</strong>
        </span>
        <button type="button" className="btn" disabled={readOnly} onClick={() => setRenaming(true)}>
          <Icon name="pencil" size={16} /> Renommer
        </button>
      </div>
      {renaming && (
        <CompanyNameDialog
          title="Renommer l’entreprise"
          text="Le nouveau nom s’affiche partout : en-tête, parts de marché, journal. C’est gratuit."
          initial={s.companyName}
          confirmLabel="Renommer"
          onClose={() => setRenaming(false)}
          onConfirm={(name) => {
            session.run((w) => renameCompany(w, name));
            setRenaming(false);
          }}
        />
      )}
      <p>
        {dateLabel(s.week, s.startYear)}. Le temps s’arrête quand tu fermes le jeu, ouvres une fenêtre ou mets en pause : rien n’avance hors ligne.
      </p>
      <div className="actions">
        <button type="button" className="btn" onClick={session.exportSave}>
          Exporter la partie (JSON)
        </button>
        <button type="button" className="btn" disabled={readOnly} onClick={() => file.current?.click()}>
          Importer une partie
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void session.importSave(f);
            e.target.value = '';
          }}
        />
        <button type="button" className="btn btn-danger" disabled={readOnly} onClick={() => setConfirmNew(true)}>
          Recommencer
        </button>
      </div>
      {session.guideHidden && (
        <>
          <h3>Premiers pas</h3>
          <div className="g-row">
            <span className="g-sub">Le guide de première partie est masqué.</span>
            <button type="button" className="btn" onClick={() => session.setGuideHidden(false)}>
              Afficher le guide
            </button>
          </div>
        </>
      )}
      <h3>Affichage</h3>
      <SceneSettings />
      <h3>Mises à jour</h3>
      <UpdateSettings updates={updates} />
      {confirmNew && (
        <CompanyNameDialog
          title="Recommencer la partie ?"
          text="La partie en cours est remplacée par une nouvelle, au garage, semaine 1. Exporte-la d’abord si tu veux la garder."
          initial={session.world.companyName}
          confirmLabel="Recommencer"
          destructive
          onConfirm={(name) => {
            session.newGame(name);
            setConfirmNew(false);
          }}
          onClose={() => setConfirmNew(false)}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Marché (lot 6)

const score1 = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Revenu moyen d'une filiale sur les 12 dernières semaines (estimation du rachat ou suivi). */
function weeklyAverage(s: GameState, company: string): number {
  let t = 0;
  for (let w = Math.max(1, s.week - 12); w < s.week; w++) t += subsidiaryIncome(s, company, w);
  return Math.round(t / 12);
}

/** Année de la semaine `week` dans la partie. */
const yearAt = (s: GameState, week: number) => calYear({ ...s, week });

/** Concurrents rachetables (lot 16) : prix, raison d'un refus, confirmation. */
function Acquisitions({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const year = calYear(s);
  const [target, setTarget] = useState<string | null>(null);
  const active = COMPANIES.filter((c) => c.from <= year && (c.to === null || year <= c.to));
  const owned = new Set(s.subsidiaries.map((x) => x.company));
  const t = target ? COMPANIES.find((c) => c.id === target)! : null;
  return (
    <section className="g-chart">
      <h3>Concurrents</h3>
      <p className="g-sub">Dès l’usine, rachète un concurrent : il garde sa marque et ses modèles, ne te fait plus concurrence et te reverse 30 % de ses ventes chaque semaine.</p>
      <ul className="g-list">
        {active.map((c) => {
          if (owned.has(c.id)) {
            const since = yearAt(s, s.subsidiaries.find((x) => x.company === c.id)!.week);
            return (
              <li key={c.id} className="g-row">
                <span>
                  <strong>{c.label}</strong>
                  <span className="g-sub"> · Ta filiale depuis {since}</span>
                </span>
              </li>
            );
          }
          const lock = acquireLock(s, c.id);
          const price = acquirePrice(s, c.id);
          return (
            <li key={c.id} className="g-row g-acq">
              <span>
                <strong>{c.label}</strong>
                {lock && <span className="g-sub"> · {lock}</span>}
              </span>
              <button type="button" className="btn" disabled={readOnly || lock !== null} onClick={() => setTarget(c.id)}>
                Racheter · {eur(price)}
              </button>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={t !== null}
        title={`Racheter ${t?.label ?? ''} ?`}
        text={t ? `Racheter ${t.label} pour ${eur(acquirePrice(s, t.id))} ? Elle te reversera environ ${eur(weeklyAverage(s, t.id))} par semaine.` : ''}
        confirmLabel={`Racheter ${t?.label ?? ''}`}
        onConfirm={() => target && session.run((w) => acquire(w, target))}
        onClose={() => setTarget(null)}
      />
    </section>
  );
}

/** Parts de marché des 12 dernières semaines ; un message quand personne n'a encore vendu (lot 34). */
export function MarketShares({ shares }: { shares: { id: string; label: string; share: number }[] }) {
  if (shares.every((x) => x.share === 0)) return <p className="g-sub">Aucune vente connue sur les 12 dernières semaines.</p>;
  const top = Math.max(0.0001, ...shares.map((x) => x.share));
  return (
    <ul className="g-shares">
      {shares.map((x) => (
        <li key={x.id} className={`g-share${x.id === 'toi' ? ' is-me' : ''}`}>
          <span className="g-share-name">{x.label}</span>
          <span className="g-share-bar" aria-hidden="true">
            <span style={{ width: `${(x.share / top) * 100}%` }} />
          </span>
          <span className="g-share-pct">{(x.share * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</span>
        </li>
      ))}
    </ul>
  );
}

export function Market({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const shares = companyShares(s).slice(0, 8);
  const soon = announcedRivals(s);
  const recent = releasedRivals(s).slice(0, 10);
  // Les mieux notées d'abord ; sans réputation, en dernier.
  const lines = linesFor(s)
    .filter((l) => l.count > 1 || l.reputation !== null)
    .sort((a, b) => (b.reputation ?? -1) - (a.reputation ?? -1));
  const events = activeEvents(s);
  return (
    <div className="g-stack">
      <p className="g-sub">
        Les concurrents sortent leurs produits sur les mêmes architectures que toi. Un produit concurrent en vente prend une part de tes ventes, plus fort s’il est mieux noté. Les sorties sont annoncées 4 semaines avant.
      </p>

      <section className="g-chart">
        <h3>Conjoncture</h3>
        {events.length ? (
          <ul className="g-lines">
            {events.map((e) => (
              <li key={e.id}>
                <strong>{e.title}</strong> · {eventEffect(e)} · {e.end - s.week} semaine{e.end - s.week > 1 ? 's' : ''} restante{e.end - s.week > 1 ? 's' : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p className="g-sub">Marché calme.</p>
        )}
      </section>

      <Platforms world={s} readOnly={readOnly} onRun={(cmd) => session.run(cmd)} />

      <section className="g-chart">
        <h3>Marchés de l’année</h3>
        <p className="g-sub">Part de chaque produit dans le marché total cette année. Chaque marché monte, atteint un pic, puis peut décliner.</p>
        {CATEGORIES.map((c) => {
          const list = ARCHS.filter((a) => a.category === c.id && a.year <= calYear(s));
          if (!list.length) return null;
          const best = Math.max(...ARCHS.map((a) => marketShareAt(s, a.id)), 0.01);
          return (
            <div key={c.id} className="g-cat">
              <h4 className="g-cat-title">{c.label}</h4>
              <ul className="g-shares">
                {list.map((a) => {
                  const sh = marketShareAt(s, a.id);
                  const tr = marketTrend(s, a.id);
                  return (
                    <li key={a.id} className="g-share">
                      <span className="g-share-name">{a.label}</span>
                      <span className="g-share-bar" aria-hidden="true">
                        <span style={{ width: `${(sh / best) * 100}%` }} />
                      </span>
                      <span className="g-share-pct" title={tr === 'up' ? 'En croissance' : tr === 'down' ? 'En déclin' : 'Stable'}>
                        {(sh * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % {tr === 'up' ? '↗' : tr === 'down' ? '↘' : '→'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="g-chart">
        <h3>Parts du marché</h3>
        <p className="g-sub">Ventes entre les marques connues, toutes architectures, sur les 12 dernières semaines.</p>
        <MarketShares shares={shares} />
      </section>

      <Acquisitions session={session} readOnly={readOnly} />

      <section className="g-chart">
        <h3>Annoncés</h3>
        {soon.length === 0 ? (
          <p className="g-sub">Aucune sortie annoncée pour l’instant.</p>
        ) : (
          <ul className="g-list">
            {soon.map((r) => (
              <li key={r.id} className="g-row g-mrow">
                <span className="g-res-text">
                  <strong>{r.name}</strong>
                  <span className="g-sub">
                    {companyDef(r.company).label} · {archDef(r.arch).label}
                  </span>
                </span>
                <span className="g-sub">{dateLabel(r.week, s.startYear)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="g-chart">
        <h3>Dernières sorties</h3>
        {recent.length === 0 ? (
          <p className="g-sub">Aucune sortie concurrente pour l’instant.</p>
        ) : (
          <ShortList
            items={recent}
            more="sorties"
            render={(r) => (
              <li key={r.id} className="g-row g-mrow">
                <span className="g-res-text">
                  <strong>{r.name}</strong>
                  <span className="g-sub">
                    {companyDef(r.company).label} · {archDef(r.arch).label} · {dateLabel(r.week, s.startYear)}
                  </span>
                </span>
                <strong className={r.score >= 8 ? 'neg' : ''}>{score1(r.score)}/10</strong>
              </li>
            )}
          />
        )}
      </section>

      <section className="g-chart">
        <h3>
          Tes gammes {lines.length > 5 && <span className="g-sub">· les mieux notées d’abord</span>}
        </h3>
        {lines.length === 0 ? (
          <p className="g-sub">Pas encore de gamme. À la création d’un produit, choisis une gamme existante pour lui faire profiter de la réputation des précédents.</p>
        ) : (
          <ShortList
            items={lines}
            more="gammes"
            render={(l) => (
              <li key={l.line} className="g-row g-mrow">
                <span className="g-res-text">
                  <strong>{l.line}</strong>
                  <span className="g-sub">
                    {archDef(l.arch).label} · {l.count} produit{l.count > 1 ? 's' : ''}
                  </span>
                </span>
                <strong>{l.reputation === null ? '—' : `${score1(l.reputation)}/10`}</strong>
              </li>
            )}
          />
        )}
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ Carrière (lot 7)

/** Valeur d'un jalon dans son unité : euros, note, pourcentage ou nombre. */
function goalValue(def: MilestoneDef, v: number): string {
  if (def.group === 'argent') return shortEur(v);
  if (def.id === 'gamme-rep-8') return score1(v / 10);
  if (def.id === 'note-8' || def.id === 'note-9') return score1(v);
  if (def.id.startsWith('part-')) return `${v} %`;
  return shortNum(v);
}

function GoalBar({ value, target }: { value: number; target: number }) {
  const pct = Math.max(0, Math.min(100, (value / target) * 100));
  return (
    <span className="g-share-bar g-goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

function AudienceChallenge({ world }: { world: GameState }) {
  const reached = new Set(world.products.filter(p => p.releaseWeek !== null && (p.score ?? 0) >= 7).map(p => p.audience));
  const target = 3;
  const campus = locationDef('campus');
  const done = reached.size >= target;
  const title = <h3>Défi facultatif · Nouveaux publics {done && <span className="g-tag">Réussi</span>}</h3>;
  const body = (
    <>
      <p>Obtiens au moins 7/10 auprès de trois clientèles différentes. Essaie les salons pour attirer des fans et développe tes gammes les mieux notées.</p>
      <div className="g-chips">{AUDIENCES.map(a => <span className={`g-chip${reached.has(a.id) ? ' is-done' : ''}`} key={a.id}>
        {reached.has(a.id) && <><Icon name="check" size={14} /><span className="sr-only">Objectif atteint pour </span></>}{a.label}
      </span>)}</div>
      {world.location !== campus.id && <>
        <h4>Vers le campus</h4>
        <Need label="Fans" have={world.fans} need={campus.fans} fmt={shortNum} />
        <Need label="Trésorerie" have={world.cash} need={campus.price} fmt={shortEur} />
        {world.location !== 'usine' && <p className="g-sub">Déménage d’abord à l’usine pour accéder au campus.</p>}
      </>}
    </>
  );
  return done ? <Fold className="g-chart" title={title}>{body}</Fold> : <section className="g-chart">{title}{body}</section>;
}

/** Grands chantiers (lot 36) : payés chaque semaine, effet à la fin. */
export function Megaprojects({ world: s, readOnly, onRun }: { world: GameState; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }) {
  const active = s.megaprojects.filter((m) => m.status !== 'done').length;
  const row = (d: MegaprojectDef) => {
    const m = s.megaprojects.find((x) => x.id === d.id);
    const lock = m ? null : megaprojectLock(s, d);
    const step = megaprojectInstallment(d, m?.paid ?? 0);
    return (
      <li key={d.id} className={`g-row g-mrow g-invest${m?.status === 'done' ? ' is-on' : ''}`}>
        <span className="g-res-text g-invest-text">
          <strong className="g-goal-title">
            {m?.status === 'done' && <Icon name="check" size={14} />}
            {d.label}
            {m?.status === 'paused' && <span className="g-sub"> · en pause</span>}
          </strong>
          <span className="g-sub">
            {d.blurb} · {shortEur(d.cost)} sur {d.weeks} semaines ({shortEur(step)}/sem.)
          </span>
          {m && m.status !== 'done' && (
            <>
              <GoalBar value={m.paid} target={d.cost} />
              <span className="g-sub">
                {shortEur(m.paid)} / {shortEur(d.cost)}
              </span>
            </>
          )}
        </span>
        {m?.status === 'building' ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => onRun((w) => pauseMegaproject(w, d.id))}>
            Mettre en pause
          </button>
        ) : m?.status === 'paused' ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => onRun((w) => resumeMegaproject(w, d.id))}>
            Reprendre
          </button>
        ) : m ? null : lock ? (
          <span className="g-sub g-res-lock">{lock}</span>
        ) : (
          <button type="button" className="btn" disabled={readOnly} onClick={() => onRun((w) => startMegaproject(w, d.id))}>
            Lancer le chantier
          </button>
        )}
      </li>
    );
  };
  const done = MEGAPROJECTS.filter((d) => s.megaprojects.some((m) => m.id === d.id && m.status === 'done'));
  const locked = MEGAPROJECTS.filter((d) => !s.megaprojects.some((m) => m.id === d.id) && megaprojectLock(s, d));
  const open = MEGAPROJECTS.filter((d) => !done.includes(d) && !locked.includes(d));
  return (
    <section className="g-chart">
      <h3>
        Grands chantiers <span className="g-sub">· {megaprojectsDone(s).length} sur {MEGAPROJECTS.length} terminés, {active} sur {MEGAPROJECT_SLOTS} en cours</span>
      </h3>
      <p className="g-sub">Payés chaque semaine pendant plusieurs années. S’il manque de l’argent, le chantier se met en pause, sans dette.</p>
      {open.length > 0 && <ul className="g-list">{open.map(row)}</ul>}
      {done.length + locked.length > 0 && (
        <Fold className="g-others" title={restLabel(done.length, 'terminé', locked.length)}>
          <ul className="g-list">{[...done, ...locked].map(row)}</ul>
        </Fold>
      )}
    </section>
  );
}

/** Succès de carrière (lot 41) : gardés d'une partie à l'autre, sans récompense. */
export function AchievementsGrid({ earned }: { earned: EarnedAchievements }) {
  const count = ACHIEVEMENTS.filter((a) => earned[a.id]).length;
  return (
    <Fold
      className="g-chart"
      title={
        <h3>
          Succès <span className="g-sub">· {count} sur {ACHIEVEMENTS.length}, gardés d’une partie à l’autre</span>
        </h3>
      }
    >
      <ul className="g-list g-achievements">
        {ACHIEVEMENTS.map((a) => {
          const got = earned[a.id];
          return (
            <li key={a.id} className={`g-row g-achievement${got ? ' is-done' : ''}`}>
              <span className="g-res-text">
                <strong className="g-goal-title">
                  {got && <Icon name="check" size={14} />}
                  {a.label}
                </strong>
                <span className="g-sub">{got ? `Obtenu en ${got.year} (partie), le ${new Date(got.at).toLocaleDateString('fr-FR')}.` : a.blurb}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Fold>
  );
}

/** Récapitulatif de la partie en cours (lot 41). */
export function CareerSummaryCard({ world }: { world: GameState }) {
  const r = careerSummary(world);
  const LABEL: Record<string, string> = { atelier: 'atelier', usine: 'usine', campus: 'campus' };
  return (
    <Fold className="g-chart" title={<h3>Récapitulatif de la partie</h3>}>
      {r.released === 0 ? (
        <p className="g-sub">Aucun produit sorti pour l’instant.</p>
      ) : (
        <ul className="g-list is-dense">
          <li className="g-row"><span>Premier produit</span><span>{r.firstRelease}</span></li>
          {r.best && <li className="g-row"><span>Meilleur produit</span><span>{r.best.name} · {r.best.score.toLocaleString('fr-FR')}/10 ({r.best.year})</span></li>}
          <li className="g-row"><span>Produits sortis</span><span>{num(r.released)}</span></li>
          <li className="g-row"><span>Unités vendues</span><span>{shortNum(r.units)}</span></li>
          <li className="g-row"><span>Chiffre d’affaires des produits</span><span>{shortEur(r.revenue)}</span></li>
          <li className="g-row"><span>Fans</span><span>{shortNum(r.fans)}</span></li>
          <li className="g-row"><span>Jalons atteints</span><span>{r.milestones} sur {MILESTONES.length}</span></li>
          {r.moves.map((m) => (
            <li key={m.location} className="g-row"><span>Installation : {LABEL[m.location] ?? m.location}</span><span>{m.year}</span></li>
          ))}
        </ul>
      )}
    </Fold>
  );
}

export function Career({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const [stopping, setStopping] = useState<string | null>(null);
  const next = nextMilestone(s);
  const reached = new Map(s.milestones.map((m) => [m.id, m]));
  const upkeep = weeklyUpkeep(s);
  const stopDef = INVESTMENTS.find((i) => i.id === stopping);
  const todo = MILESTONES.filter((m) => !reached.has(m.id) && m.id !== next?.def.id);
  const active = INVESTMENTS.filter((i) => s.investments.includes(i.id));
  const locked = INVESTMENTS.filter((i) => !active.includes(i) && investmentLock(s, i));
  const buyable = INVESTMENTS.filter((i) => !active.includes(i) && !locked.includes(i));
  /** Jalons d'un pli, groupés par thème ; un thème vide n'apparaît pas. */
  const byGroup = (pick: (m: MilestoneDef) => boolean, list: (ms: MilestoneDef[]) => ReactNode) => (
    <div className="g-goal-cols">
      {MILESTONE_GROUPS.map((g) => ({ g, ms: MILESTONES.filter((m) => m.group === g.id && pick(m)) }))
        .filter((x) => x.ms.length > 0)
        .map(({ g, ms }) => (
          <div key={g.id} className="g-goal-group">
            <h4>{g.label}</h4>
            {list(ms)}
          </div>
        ))}
    </div>
  );
  const doneList = (ms: MilestoneDef[]) => (
    <ul className="g-chips">
      {ms.map((m) => {
        const got = reached.get(m.id)!;
        const when = `${dateLabel(got.week, s.startYear)}${got.retro ? ' (avant la 0.16)' : ''}`;
        return (
          <li key={m.id} className="g-chip is-done" title={`${m.blurb} Atteint : ${when}.`}>
            <Icon name="check" size={13} />
            {m.label}
            <span className="sr-only">, atteint {when}</span>
          </li>
        );
      })}
    </ul>
  );
  const todoList = (ms: MilestoneDef[]) => (
    <ul className="g-list g-goal-todo">
      {ms.map((m) => {
        const p = milestoneProgress(s, m.id);
        const tip = `${m.blurb}${rewardText(m) ? ` ${rewardText(m)}.` : ''}`;
        return (
          <li key={m.id} className="g-row g-goal" title={tip}>
            <strong className="g-goal-title">{m.label}</strong>
            <GoalBar value={p.value} target={p.target} />
            <span className="g-sub g-goal-num">
              {goalValue(m, p.value)} / {goalValue(m, p.target)}
            </span>
            <span className="sr-only">{tip}</span>
          </li>
        );
      })}
    </ul>
  );
  const investRow = (i: InvestmentDef) => {
    const on = s.investments.includes(i.id);
    const lock = investmentLock(s, i);
    return (
      <li key={i.id} className={`g-row g-mrow g-invest${on ? ' is-on' : ''}`}>
        <span className="g-res-text g-invest-text">
          <strong className="g-goal-title">
            {on && <Icon name="check" size={14} />}
            {i.label}
          </strong>
          <span className="g-sub">
            {i.blurb} · {eur(i.price)} · {eur(i.upkeep)}/sem.
          </span>
        </span>
        {on ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => setStopping(i.id)}>
            Arrêter
          </button>
        ) : lock ? (
          <span className="g-sub g-res-lock">{lock}</span>
        ) : (
          <button type="button" className="btn" disabled={readOnly || s.cash < i.price} onClick={() => session.run((w) => buyInvestment(w, i.id))}>
            Investir
          </button>
        )}
      </li>
    );
  };
  return (
    <div className="g-stack">
      <AudienceChallenge world={s} />
      <section className="g-chart">
        <h3>
          Jalons <span className="g-sub">· {s.milestones.length} sur {MILESTONES.length} atteints, chacun rapporte une petite récompense</span>
        </h3>
        {next && (
          <div className="g-goal g-goal-next" aria-label="Prochain jalon">
            <span className="g-res-text">
              <strong>Prochain : {next.def.label}</strong>
              <span className="g-sub">
                {next.def.blurb} {rewardText(next.def) && `Récompense : ${rewardText(next.def)}.`}
              </span>
            </span>
            <GoalBar value={next.value} target={next.target} />
            <span className="g-sub g-goal-num">
              {goalValue(next.def, next.value)} / {goalValue(next.def, next.target)}
            </span>
          </div>
        )}
        {todo.length > 0 && (
          <Fold className="g-others" title={`${todo.length} autre${todo.length > 1 ? 's' : ''} à atteindre`}>
            {byGroup((m) => todo.includes(m), todoList)}
          </Fold>
        )}
        {reached.size > 0 && (
          <Fold className="g-others" title={`${reached.size} atteint${reached.size > 1 ? 's' : ''}`}>
            {byGroup((m) => reached.has(m.id), doneList)}
          </Fold>
        )}
      </section>

      <section className="g-chart">
        <h3>Investissements</h3>
        <p className="g-sub">Un bonus permanent, contre un entretien chaque semaine.</p>
        {buyable.length ? (
          <ShortList items={buyable} limit={3} more="investissements" render={investRow} />
        ) : (
          locked.length > 0 && <p className="g-sub">Rien à acheter pour l’instant.</p>
        )}
        {active.length + locked.length > 0 && (
          <Fold className="g-others" title={restLabel(active.length, 'actif', locked.length)}>
            <ul className="g-list">{[...active, ...locked].map(investRow)}</ul>
          </Fold>
        )}
        <p className="g-sub">{upkeep ? `Entretien total : ${eur(upkeep)} par semaine.` : 'Aucun investissement actif.'}</p>
      </section>

      <Megaprojects world={s} readOnly={readOnly} onRun={(cmd) => session.run(cmd)} />

      <AchievementsGrid earned={session.achievements} />

      <CareerSummaryCard world={s} />

      <ConfirmDialog
        open={stopDef !== undefined}
        title={`Arrêter ${stopDef?.label ?? ''} ?`}
        text="Le bonus et l’entretien s’arrêtent. Le prix payé n’est pas remboursé : le reprendre plus tard coûtera le prix complet."
        confirmLabel={`Arrêter ${stopDef?.label ?? ''}`}
        destructive
        onConfirm={() => stopping && session.run((w) => stopInvestment(w, stopping))}
        onClose={() => setStopping(null)}
      />
    </div>
  );
}
