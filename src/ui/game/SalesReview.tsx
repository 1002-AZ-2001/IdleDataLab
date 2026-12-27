import { useMemo, useState, type KeyboardEvent } from 'react';
import { archDef, audienceDef, dateOf, eur, num, productExpenses, type GameState, type Product } from '../../game/engine';
import { comparisonPartner, salesSummary, salesTimeline, type SalesMetric, type SalesPoint } from '../../game/sales';
import { Preview } from './Preview';
import './sales.css';

type Summary = ReturnType<typeof salesSummary>;

const value = (metric: SalesMetric, n: number) => metric === 'units' ? num(n) : eur(n);
const yearOf = (p: Product, start: number) => start + dateOf(p.releaseWeek!).year - 1;
const units = (n: number) => num(n) + (n === 1 ? ' unité' : ' unités');

function SalesChart({ a, b }: { a: Product; b?: Product }) {
  const { rows, common, left, right } = useMemo(() => salesTimeline(a, b), [a, b]);
  const [metric, setMetric] = useState<SalesMetric>('units');
  const [selected, setSelected] = useState<number | null>(null);
  if (!rows.length) return <p className="g-sub">Aucune semaine de vente enregistrée.</p>;

  const high = (row: SalesPoint) => Math.max(row.a?.[metric] ?? 0, row.b?.[metric] ?? 0);
  const peak = rows.reduce((best, row) => high(row) > high(best) ? row : best);
  const ceiling = high(peak) || 1;
  const active = rows.find(row => row.week === selected) ?? peak;
  const index = rows.indexOf(active);
  const describe = (row: SalesPoint, key: 'a' | 'b') => row[key] ? value(metric, row[key][metric]) : '—';
  const diff = left[metric] - right[metric];
  const best = Math.max(left[metric], right[metric]);
  const least = Math.min(left[metric], right[metric]);
  function navigate(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: rows.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    e.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
  }
  return (
    <section className="g-sales-plot" aria-label="Ventes par semaine depuis la sortie">
      <div className="g-sales-toolbar">
        <h3>Depuis la sortie</h3>
        <div role="group" aria-label="Mesure du graphique">
          {(['units', 'revenue'] as const).map(key => (
            <button type="button" className="btn" key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>
              {key === 'units' ? 'Unités' : 'Recettes'}
            </button>
          ))}
        </div>
      </div>
      <div className="g-sales-bars" role="group" aria-label="Choisir une semaine avec les flèches">
        {rows.map((row, i) => (
          <button type="button" key={row.week}
            aria-label={`Semaine ${row.week}, ${a.name} ${describe(row, 'a')}${b ? ', ' + b.name + ' ' + describe(row, 'b') : ''}`}
            aria-pressed={row === active} tabIndex={row === active ? 0 : -1}
            onKeyDown={e => navigate(e, i)} onClick={() => setSelected(row.week)} onFocus={() => setSelected(row.week)}>
            {(['a', 'b'] as const).map(key => {
              if (key === 'b' && !b) return null;
              const n = row[key]?.[metric] ?? 0;
              return <i key={key} className={'series-' + key} style={{ height: n ? Math.max(2, n / ceiling * 100) + '%' : 0 }} />;
            })}
            {(i === 0 || row.week % 5 === 0) && <small aria-hidden="true">{row.week}</small>}
          </button>
        ))}
      </div>
      <div className="g-sales-step">
        <button type="button" className="btn" aria-label="Semaine précédente" disabled={index === 0} onClick={() => setSelected(rows[index - 1].week)}>‹</button>
        <div className="g-sales-readout" aria-live="polite" aria-atomic="true">
          <span>Semaine {active.week}</span>
          <strong className="series-a">A · {describe(active, 'a')}</strong>
          {b && <strong className="series-b">B · {describe(active, 'b')}</strong>}
        </div>
        <button type="button" className="btn" aria-label="Semaine suivante" disabled={index === rows.length - 1} onClick={() => setSelected(rows[index + 1].week)}>›</button>
      </div>
      {b && <p className="g-sales-lead" aria-live="polite">
        {!common ? 'La comparaison commence dès que chaque produit a une semaine de vente.' :
          <>Après {common === 1 ? 'une semaine' : common + ' semaines'} de vente, {diff === 0
            ? 'les deux produits sont à égalité.'
            : <><strong>{diff > 0 ? a.name : b.name}</strong> a {metric === 'units'
              ? 'vendu ' + units(Math.abs(diff)) : 'généré ' + eur(Math.abs(diff)) + ' de recettes'} de plus
              {' '}({value(metric, best)} contre {value(metric, least)}).</>}</>}
      </p>}
    </section>
  );
}

function Results({ summaries }: { summaries: Summary[] }) {
  const money = (v: number | null) => v === null ? '—' : eur(v || 0);
  const rows: [string, (s: Summary) => string][] = [
    ['Semaines de vente', s => num(s.product.history.length)],
    ['Unités vendues', s => num(s.units)],
    ['Dont achats des fans', s => num(s.product.fanUnits)],
    ['Meilleure semaine', s => s.peak ? 'S' + s.peak.week + ' · ' + units(s.peak.units) : '—'],
    ['Fans gagnés', s => '+' + num(s.product.fansGained)],
    ['Prix moyen', s => money(s.averagePrice)],
    ['Marge brute par unité', s => money(s.averageMargin)],
    ['Recettes', s => eur(s.revenue)],
    ...(summaries.some(s => s.ink > 0) ? [['Encre', (s: Summary) => money(s.ink)] as [string, (s: Summary) => string]] : []),
    ['Fabrication', s => money(-s.cost)],
    ['Développement et publicité', s => money(-s.dev)],
  ];
  if (summaries.some(s => s.recall > 0)) rows.push(['Rappel', s => money(-s.recall)]);
  return (
    <table className="g-sales-totals">
      <thead><tr>
        <th scope="col">Bilan complet</th>
        {summaries.map(s => <th scope="col" key={s.product.id}>{s.product.name}</th>)}
      </tr></thead>
      <tbody>
        {rows.map(([label, display]) => <tr key={label}>
          <th scope="row">{label}</th>
          {summaries.map(s => <td key={s.product.id}>{display(s)}</td>)}
        </tr>)}
      </tbody>
      <tfoot><tr>
        <th scope="row">Bénéfice</th>
        {summaries.map(s => <td key={s.product.id} className={s.net < 0 ? 'neg' : 'pos'}>{eur(s.net)}</td>)}
      </tr></tfoot>
    </table>
  );
}

/** Bilan de fin de vente et comparateur du bureau. Les sélections ne modifient pas la partie. */
export function SalesReview({ world, product, expenses, fromInbox = false }: {
  world: GameState;
  product: Product;
  expenses?: ReturnType<typeof productExpenses>;
  fromInbox?: boolean;
}) {
  const catalogue = useMemo(() => world.products.filter(p => p.status === 'market' || p.status === 'retired')
    .sort((x, y) => y.releaseWeek! - x.releaseWeek!), [world.products]);
  const costs = useMemo(() => expenses ?? productExpenses(world), [expenses, world]);
  const [first, setFirst] = useState(product.id);
  const [second, setSecond] = useState(() => fromInbox ? '' : comparisonPartner(product, catalogue)?.id ?? '');
  const a = catalogue.find(p => p.id === first) ?? product;
  const b = catalogue.find(p => p.id === second && p.id !== a.id);
  const summaries = (b ? [a, b] : [a]).map(p => salesSummary(p, costs));

  function picker(primary: boolean) {
    const p = primary ? a : b;
    const summary = summaries[primary ? 0 : 1];
    const letter = primary ? 'A' : 'B';
    const choose = primary ? setFirst : setSecond;
    const other = primary ? b : a;
    return (
      <div className={'g-sales-model series-' + letter.toLowerCase()}>
        <div className="g-sales-pick">
          <b aria-hidden="true">{letter}</b>
          {primary && (fromInbox || catalogue.length === 1) ? <strong>{a.name}</strong> :
            <select className="g-input" aria-label={primary ? 'Produit A' : 'Produit B'} value={p?.id ?? ''} onChange={e => choose(e.target.value)}>
              {!primary && <option value="">{p ? 'Sans comparaison' : 'Comparer avec…'}</option>}
              {catalogue.filter(q => q !== other).map(q => (
                <option key={q.id} value={q.id}>{q.name} · {yearOf(q, world.startYear)}</option>
              ))}
            </select>}
        </div>
        {p ? <div className="g-sales-model-info">
          {p.style && <Preview arch={p.arch} style={p.style} />}
          <div>
            <strong>{archDef(p.arch).label} · {audienceDef(p.audience).label}</strong>
            <small>{p.score?.toLocaleString('fr-FR') ?? '—'}/10 · {p.status === 'market' ? 'En vente' : 'Terminé'}</small>
            <small>{units(summary.units)} · +{num(p.fansGained)} fans</small>
            <strong className={'g-sales-net ' + (summary.net < 0 ? 'neg' : 'pos')}>Bénéfice {eur(summary.net)}</strong>
          </div>
        </div> : <p className="g-sub">Choisis un autre produit pour comparer les deux lancements.</p>}
      </div>
    );
  }
  return (
    <div className="g-sales-review">
      <div className="g-sales-models">
        {picker(true)}
        {catalogue.length > 1 && picker(false)}
      </div>
      <SalesChart key={JSON.stringify([a.id, b?.id])} a={a} b={b} />
      <Results summaries={summaries} />
      <p className="g-sub">La marge brute déduit la fabrication des recettes. Le bénéfice tient aussi compte de l’encre des imprimantes, du développement, des modules, des campagnes et des rappels. Les charges communes de l’entreprise restent à part.</p>
    </div>
  );
}
