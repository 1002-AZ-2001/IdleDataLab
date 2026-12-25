/** Pièces partagées par les onglets du bureau : barres, jauges, points d’un employé. */
import { dateLabel, eur, num, type Product } from '../../../game/engine';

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

export function productBars(p: Product, startYear: number, last?: number): BarDatum[] {
  const h = last ? p.history.slice(-last) : p.history;
  return h.map((x) => ({ label: `${dateLabel(x.week, startYear)} : ${num(x.units)} vendu(s) · +${eur(x.revenue)} −${eur(x.cost)}`, pos: x.revenue, neg: x.cost }));
}

/** Jauge « valeur / objectif » d'un seuil de déménagement. */
export function Need({ label, have, need, fmt }: { label: string; have: number; need: number; fmt(v: number): string }) {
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

export function Skill({ tech, design, research: r = 0 }: { tech: number; design: number; research?: number }) {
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

export function GoalBar({ value, target }: { value: number; target: number }) {
  const pct = Math.max(0, Math.min(100, (value / target) * 100));
  return (
    <span className="g-share-bar g-goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}
