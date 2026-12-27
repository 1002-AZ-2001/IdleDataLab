/** Onglet Statistiques : revenus, dépenses et fiche de chaque produit. */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { WEEKS_PER_YEAR, PRICES } from '../../../content/hardware';
import { INK } from '../../../content/ink';
import { CANNIBAL, COMPANIES } from '../../../content/rivals';
import { FLAW } from '../../../content/events';
import {
  projectLock,
  cannibalizedBy,
  discountProduct,
  retireProduct,
  salePrice,
  activeContracts,
  archDef,
  calYear,
  audienceDef,
  shortEur,
  dateLabel,
  productReport,
  productExpenses,
  incomeSources,
  devProducts,
  eur,
  locationDef,
  marketShare,
  num,
  productTotals,
  inkCostOf,
  weekLedger,
  type GameState,
  type Product,
} from '../../../game/engine';
import { inkClients, inkWeek } from '../../../game/ink';
import { ConfirmDialog } from '../../common/ConfirmDialog';
import { Icon, type IconName } from '../../common/Icon';
import { RivalLogo } from '../../common/Logo';
import { Modal } from '../Dialogs';
import { Fold } from '../Fold';
import { SalesReview } from '../SalesReview';
import type { GameSession } from '../useGameSession';
import { score1, weeklyAverage, yearAt } from './format';
import { Bars, productBars } from './parts';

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
    ['Produits', sources.products], ['Encre', sources.ink], ['Commissions', sources.platforms], ['Brevets', sources.patents], ['Contrats', sources.contracts],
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
                    <RivalLogo company={x.company} />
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
                {p.arch === INK.arch && (
                  <>
                    <div>
                      <dt>Encre depuis la sortie</dt>
                      <dd className="pos">{eur(t.ink)}</dd>
                    </div>
                    <div>
                      <dt>Encre, dernière semaine</dt>
                      <dd>{eur(inkWeek(p, inkCostOf(p), world.week - 1))}</dd>
                    </div>
                    <div>
                      <dt>Clients d’encre</dt>
                      <dd>{num(Math.round(inkClients(p, world.week)))}</dd>
                    </div>
                  </>
                )}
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
