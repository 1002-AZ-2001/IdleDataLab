/**
 * Labo : concevoir un serveur ou une offre d'hébergement en trois phases (points à répartir sur trois axes),
 * publier, puis suivre les ventes en barres vertes (entrées) et rouges (coûts), semaine après semaine.
 */
import { useState } from 'react';
import { LAB, PRICES, SEGMENTS, STAGES, type PriceId, type ProductKind, type SegmentId } from '../../content/lab';
import {
  briefsLostByFreeWeek,
  eur,
  fame,
  hostedSubs,
  hostingCapacity,
  kindLock,
  labBusy,
  productTotals,
  projectDef,
  segmentDef,
  segmentLock,
  unitPrice,
  weekLedger,
  type Product,
  type TycoonState,
} from '../../tycoon/engine';
import { Icon, type IconName } from '../career/Icon';
import { Choice, Modal } from './Decisions';

const ic = (n: string) => n as IconName;
const KIND_LABEL: Record<ProductKind, string> = { server: 'Serveur', hosting: 'Hébergement' };
const KIND_ICON: Record<ProductKind, IconName> = { server: 'server', hosting: 'globe' };

export const STAGE_STEPS = (kind: ProductKind) => [...STAGES[kind].map((s) => s.label), 'Publication'];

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

function productBars(p: Product, last?: number): BarDatum[] {
  const h = last ? p.history.slice(-last) : p.history;
  return h.map((x) => ({
    label: `Semaine ${x.week} : ${p.kind === 'server' ? `${x.units} vendu(s)` : `${x.subs} abonné(s), +${x.units}`} · ${eur(x.revenue)} − ${eur(x.cost)}`,
    pos: x.revenue,
    neg: x.cost,
  }));
}

function productLine(p: Product): string {
  const t = productTotals(p);
  if (p.status === 'dev') return `Phase ${p.stage + 1}/3 · ${STAGES[p.kind][p.stage].label}`;
  if (p.status === 'ready') return `Prêt · ${p.note}/10`;
  if (p.kind === 'server') return `${t.units} vendu${t.units > 1 ? 's' : ''}${p.status === 'retired' ? ' · retiré' : ''}`;
  return `${p.subs} abonné${p.subs > 1 ? 's' : ''}`;
}

/** Cartes des produits, en surimpression à droite du garage. */
export function ProductCards({ world, onOpen }: { world: TycoonState; onOpen(): void }) {
  const list = world.products.filter((p) => p.status === 'market' || p.status === 'retired').slice(-3).reverse();
  if (!list.length) return null;
  return (
    <aside className="g-products" aria-label="Produits">
      {list.map((p) => {
        const t = productTotals(p);
        return (
          <button key={p.id} type="button" className="g-product" onClick={onOpen} aria-label={`${p.name} : ${productLine(p)}, bénéfice ${eur(t.profit)}. Ouvrir les statistiques.`}>
            <span className="g-product-head">
              <Icon name={KIND_ICON[p.kind]} size={16} />
              <strong>{p.name}</strong>
            </span>
            <span className="g-product-line">
              {productLine(p)}
              <span className={t.profit >= 0 ? 'pos' : 'neg'}>
                {t.profit >= 0 ? '+' : '−'}
                {eur(Math.abs(t.profit))}
              </span>
            </span>
            <Bars data={productBars(p, 16)} label={`Ventes de ${p.name}`} height={40} />
          </button>
        );
      })}
    </aside>
  );
}

// ------------------------------------------------------------------ Nouveau produit

export function LabStartDialog({ world, readOnly, onClose, onStart }: { world: TycoonState; readOnly: boolean; onClose(): void; onStart(kind: ProductKind, seg: SegmentId, name: string): void }) {
  const firstOpen = (k: ProductKind) => SEGMENTS.find((d) => d.kind === k && !segmentLock(world, d))?.id ?? null;
  const [kind, setKind] = useState<ProductKind>('server');
  const [seg, setSeg] = useState<SegmentId | null>(() => firstOpen('server'));
  const defName = (id: SegmentId | null) => (id ? `${segmentDef(id).label} ${world.products.filter((p) => p.segment === id).length + 1}` : '');
  const [name, setName] = useState(() => defName(seg));
  const busy = labBusy(world);
  const segs = SEGMENTS.filter((d) => d.kind === kind);
  const pickKind = (k: ProductKind) => {
    setKind(k);
    const f = firstOpen(k);
    setSeg(f);
    setName(defName(f));
  };
  const pickSeg = (id: SegmentId) => {
    setSeg(id);
    setName(defName(id));
  };
  const cost = LAB.stageCost[kind] * STAGES[kind].length;
  const can = !readOnly && !busy && seg !== null && name.trim().length > 0;
  return (
    <Modal
      open
      kicker="Labo"
      title="Nouveau produit"
      className="g-lab"
      onClose={onClose}
      onDigit={(n) => {
        const d = segs[n - 1];
        if (d && !segmentLock(world, d)) pickSeg(d.id);
      }}
      onSubmit={() => can && onStart(kind, seg!, name.trim())}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={!can}>
            Lancer
            <small>
              3 semaines · {eur(cost)}
            </small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
        </>
      }
    >
      {busy && (
        <p className="g-priority" role="alert">
          <Icon name="alert" size={16} /> {busy}
        </p>
      )}
      <div className="g-kinds" role="group" aria-label="Type de produit">
        {(['server', 'hosting'] as const).map((k) => {
          const lock = kindLock(world, k);
          return (
            <button key={k} type="button" className="g-kind" aria-pressed={kind === k} disabled={!!lock} onClick={() => pickKind(k)} title={lock ?? KIND_LABEL[k]}>
              <Icon name={lock ? 'lock' : KIND_ICON[k]} size={26} />
              <span>{KIND_LABEL[k]}</span>
            </button>
          );
        })}
      </div>
      <fieldset className="g-choices">
        <legend className="sr-only">Marché visé</legend>
        {segs.map((d, i) => {
          const lock = segmentLock(world, d);
          return (
            <Choice
              key={d.id}
              n={i + 1}
              selected={seg === d.id}
              disabled={!!lock}
              title={d.label}
              meta={
                <>
                  <Icon name={lock ? 'lock' : ic(d.icon)} size={16} /> {eur(d.price)}
                  {d.kind === 'hosting' ? '/sem' : ''}
                </>
              }
              onPick={() => pickSeg(d.id)}
            >
              {lock ?? d.blurb}
            </Choice>
          );
        })}
      </fieldset>
      {kind === 'hosting' && (
        <p className={`g-sub${hostingCapacity(world) ? '' : ' g-priority'}`}>
          <Icon name="rack" size={16} /> Place : {hostingCapacity(world) - hostedSubs(world)} abonné(s) ({world.equipment.length} machine{world.equipment.length > 1 ? 's' : ''} × {LAB.subsPerMachine}).
          {hostingCapacity(world) ? '' : ' Achète des machines, sinon les clients repartent.'}
        </p>
      )}
      <label className="g-label" htmlFor="g-product-name">
        Nom
      </label>
      <input id="g-product-name" className="g-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} disabled={readOnly} />
      {briefsLostByFreeWeek(world, undefined, STAGES[kind].length).map((b) => (
        <p key={b.id} className="g-priority" role="alert">
          <Icon name="alert" size={16} /> La demande « {projectDef(b.id).title} » expirera pendant le développement.
        </p>
      ))}
    </Modal>
  );
}

// ------------------------------------------------------------------ Phase de développement

export function LabStageDialog({ world, product, readOnly, onClose, onConfirm }: { world: TycoonState; product: Product; readOnly: boolean; onClose(): void; onConfirm(points: number[]): void }) {
  const stage = STAGES[product.kind][product.stage];
  const [pts, setPts] = useState<number[]>([2, 2, 2]);
  const used = pts.reduce((a, v) => a + v, 0);
  const left = LAB.points - used;
  const known = world.known[product.segment] ?? [];
  const ideal = segmentDef(product.segment).ideal[product.stage];
  const cost = LAB.stageCost[product.kind];
  const set = (i: number, v: number) =>
    setPts((p) => {
      const next = [...p];
      const target = v === p[i] ? v - 1 : v;
      next[i] = Math.max(0, Math.min(LAB.maxAxis, target, p[i] + (LAB.points - p.reduce((a, x) => a + x, 0))));
      return next;
    });
  const can = !readOnly && left === 0 && world.cash >= cost;
  return (
    <Modal
      open
      kicker={`${product.name} · phase ${product.stage + 1}/3`}
      title={stage.label}
      className="g-lab"
      onClose={onClose}
      onSubmit={() => can && onConfirm(pts)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={!can}>
            Valider
            <small>1 semaine · {eur(cost)}</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Plus tard
          </button>
        </>
      }
    >
      <p className="g-points" aria-live="polite">
        {Array.from({ length: LAB.points }, (_, i) => (
          <i key={i} className={i < used ? 'on' : ''} aria-hidden="true" />
        ))}
        <span>{left ? `${left} point${left > 1 ? 's' : ''} à placer` : 'Tous les points sont placés'}</span>
      </p>
      <div className="g-axes">
        {stage.axes.map((a, i) => {
          const k = known.includes(a.id);
          return (
            <div key={a.id} className="g-axis">
              <Icon name={ic(a.icon)} size={28} />
              <strong>{a.label}</strong>
              <div className="g-pips" role="group" aria-label={`${a.label} : ${pts[i]} point${pts[i] > 1 ? 's' : ''}`}>
                {Array.from({ length: LAB.maxAxis }, (_, j) => LAB.maxAxis - j).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`g-pip${v <= pts[i] ? ' on' : ''}${k && v === ideal[i] ? ' target' : ''}`}
                    aria-label={`${a.label} : ${v} point${v > 1 ? 's' : ''}`}
                    aria-pressed={v <= pts[i]}
                    disabled={readOnly}
                    onClick={() => set(i, v)}
                  />
                ))}
              </div>
              <span className="g-axis-val">{pts[i]}</span>
              {k && (
                <span className="g-axis-known" title="Attente du marché connue">
                  <Icon name="flag" size={12} /> {ideal[i]}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {world.cash < cost && (
        <p className="g-priority" role="alert">
          <Icon name="alert" size={16} /> Il manque {eur(cost - world.cash)}.
        </p>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Publication

export function ReleaseDialog({ product, readOnly, onClose, onRelease }: { product: Product; readOnly: boolean; onClose(): void; onRelease(price: PriceId): void }) {
  const [price, setPrice] = useState<PriceId>('juste');
  const d = segmentDef(product.segment);
  const note = product.note ?? 1;
  return (
    <Modal
      open
      kicker={`${KIND_LABEL[product.kind]} · ${d.label}`}
      title={`${product.name} est prêt !`}
      className="g-lab"
      onClose={onClose}
      onDigit={(n) => PRICES[n - 1] && setPrice(PRICES[n - 1].id)}
      onSubmit={() => !readOnly && onRelease(price)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly}>
            Publier
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Plus tard
          </button>
        </>
      }
    >
      <div className="g-score">
        <span className={`g-note ${note >= 7 ? 'ok' : note >= 5 ? '' : 'ko'}`} aria-label={`Note ${note} sur 10`}>
          {note}
          <small>/10</small>
        </span>
        <ul className="g-hints">
          {product.hints.length === 0 && <li>Le marché attendait exactement ça.</li>}
          {product.hints.map((h) => (
            <li key={h}>
              <Icon name="flag" size={14} /> {h}
            </li>
          ))}
        </ul>
      </div>
      <fieldset className="g-choices g-prices">
        <legend className="sr-only">Prix</legend>
        {PRICES.map((p, i) => (
          <Choice key={p.id} n={i + 1} selected={price === p.id} title={p.label} meta={`${eur(unitPrice(d, p.id))}${product.kind === 'hosting' ? '/sem' : ''}`} onPick={() => setPrice(p.id)}>
            {p.icon} · demande ×{p.demand.toLocaleString('fr-FR')}
          </Choice>
        ))}
      </fieldset>
    </Modal>
  );
}

// ------------------------------------------------------------------ Statistiques (bureau)

export function Stats({ world, onLab }: { world: TycoonState; onLab(): void }) {
  const weeks = weekLedger(world).slice(-24);
  const pub = world.products.filter((p) => p.status === 'market' || p.status === 'retired').reverse();
  const sold = world.products.filter((p) => p.kind === 'server').reduce((a, p) => a + productTotals(p).units, 0);
  const best = pub.reduce((a, p) => Math.max(a, p.note ?? 0), 0);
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
            <Icon name="server" size={16} /> Serveurs vendus
          </dt>
          <dd>{sold}</dd>
        </div>
        <div>
          <dt>
            <Icon name="globe" size={16} /> Abonnés hébergés
          </dt>
          <dd>
            {hostedSubs(world)}
            <small> / {hostingCapacity(world)}</small>
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="trophy" size={16} /> Notoriété
          </dt>
          <dd>
            ×{fame(world).toLocaleString('fr-FR')}
            {best ? <small> · meilleure note {best}/10</small> : null}
          </dd>
        </div>
      </dl>
      <section className="g-chart">
        <h3>Entrées et sorties par semaine</h3>
        {weeks.length ? (
          <Bars
            data={weeks.map((w) => ({ label: `Semaine ${w.week} : +${eur(w.income)} −${eur(w.spend)} · caisse ${eur(w.cash)}`, pos: w.income, neg: w.spend }))}
            line={weeks.map((w) => w.cash)}
            label={`Entrées en vert, sorties en rouge, trésorerie en ligne, sur ${weeks.length} semaines.`}
            height={110}
          />
        ) : (
          <p className="g-sub">Rien encore : passe une première semaine.</p>
        )}
        <p className="g-legend" aria-hidden="true">
          <i className="pos" /> Entrées <i className="neg" /> Sorties <i className="line" /> Trésorerie
        </p>
      </section>
      {pub.length === 0 ? (
        <div className="g-empty">
          <Icon name="test" size={28} />
          <p>Aucun produit publié. Conçois ton premier serveur au labo pour voir ses ventes ici.</p>
          <button type="button" className="btn btn-primary" onClick={onLab}>
            <Icon name="test" size={16} /> Ouvrir le labo
          </button>
        </div>
      ) : (
        pub.map((p) => {
          const t = productTotals(p);
          const d = segmentDef(p.segment);
          return (
            <section key={p.id} className="g-chart">
              <h3>
                <Icon name={KIND_ICON[p.kind]} size={16} /> {p.name}
                <span className="g-sub">
                  {' '}
                  · {d.label} · {p.note}/10 · {PRICES.find((x) => x.id === p.price)?.label.toLowerCase()}
                </span>
              </h3>
              <Bars data={productBars(p)} label={`${p.name} : recettes en vert, coûts en rouge, par semaine.`} height={80} />
              <dl className="g-mini">
                <div>
                  <dt>{p.kind === 'server' ? 'Vendus' : 'Abonnés'}</dt>
                  <dd>{p.kind === 'server' ? t.units : `${p.subs} (pic ${t.best})`}</dd>
                </div>
                <div>
                  <dt>Recettes</dt>
                  <dd className="pos">{eur(t.revenue)}</dd>
                </div>
                <div>
                  <dt>Coûts</dt>
                  <dd className="neg">{eur(t.cost)}</dd>
                </div>
                <div>
                  <dt>Bénéfice</dt>
                  <dd className={t.profit >= 0 ? 'pos' : 'neg'}>{eur(t.profit)}</dd>
                </div>
              </dl>
              {p.history.some((h) => h.missed) && (
                <p className="g-priority">
                  <Icon name="alert" size={16} /> {p.history.reduce((a, h) => a + h.missed, 0)} clients refusés faute de machines : achète du matériel (bureau, Équipe et matériel).
                </p>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
