import { useEffect, useRef, useState } from 'react';
import { ENERGY } from '../../content/career';
import { batteryCapacity, careerRates, type CareerState } from '../../career/engine';
import { duration, money, percent, rate } from '../../career/format';
import { gameClock } from './clock';

type Window = 60 | 360 | 1440;

const H = 170;
const PAD = { l: 64, r: 12, t: 12, b: 24 };

function path(points: [number, number][]): string {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
}

/** Graphiques des dernières heures : production, facture, facteur de service et pannes. */
export function Stats({ world, onShowHardware }: { world: CareerState; onShowHardware(): void }) {
  const [span, setSpan] = useState<Window>(60);
  // Le viewBox suit la largeur réelle : le texte des axes reste à 12 px à l'écran.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(360);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const samples = world.stats.samples.slice(-span);
  const r = careerRates(world);
  const cap = batteryCapacity(world);

  const t0 = samples.length ? samples[0][0] : 0;
  const t1 = samples.length ? samples[samples.length - 1][0] : 1;
  const maxY = Math.max(1, ...samples.map((s) => s[1]));
  const x = (t: number) => PAD.l + ((t - t0) / Math.max(1, t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / maxY) * (H - PAD.t - PAD.b);
  const yf = (f: number) => PAD.t + (1 - f) * (60 - PAD.t - 8);

  const avg = (i: number) => (samples.length ? samples.reduce((a, s) => a + s[i], 0) / samples.length : 0);
  const incidentMinutes = samples.filter((s) => s[4] === 1).length;
  const saturatedMinutes = samples.filter((s) => s[3] < 0.999).length;

  return (
    <div className="stats" ref={box}>
      <div className="qty" role="group" aria-label="Période">
        {(
          [
            [60, '1 h'],
            [360, '6 h'],
            [1440, '24 h'],
          ] as [Window, string][]
        ).map(([v, label]) => (
          <button key={v} type="button" className={span === v ? 'qty-btn active' : 'qty-btn'} aria-pressed={span === v} onClick={() => setSpan(v)}>
            {label}
          </button>
        ))}
      </div>

      <dl className="specs small">
        <dt>Production moyenne</dt>
        <dd>{rate(avg(1))}</dd>
        <dt>Facture moyenne</dt>
        <dd>{rate(avg(2))}</dd>
        <dt>Facture payée (total)</dt>
        <dd>{money(world.energy.billPaid)}</dd>
        <dt>Économisé (solaire, batteries)</dt>
        <dd>{money(world.energy.saved)}</dd>
        <dt>Minutes saturées / en panne</dt>
        <dd>
          {saturatedMinutes} / {incidentMinutes}
        </dd>
        {cap > 0 && (
          <>
            <dt>Batteries</dt>
            <dd>
              {percent(world.energy.battery / cap)} · {r.batteryW > 0 ? 'en charge' : r.batteryW < 0 ? 'en décharge' : 'au repos'}
            </dd>
          </>
        )}
      </dl>

      {samples.length < 2 ? (
        <div className="empty">
          <h4>Pas encore d'historique</h4>
          <p className="muted">Un point est enregistré chaque minute : tu verras ici ta production, ta facture et tes pannes.</p>
          <button type="button" className="btn" onClick={onShowHardware}>
            Voir le matériel
          </button>
        </div>
      ) : (
        <>
          <h4>Production et facture</h4>
          <svg className="chart stats-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Production et facture sur les ${samples.length} dernières minutes`}>
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(maxY * f)} y2={y(maxY * f)} className="grid" />
                <text x={PAD.l - 4} y={y(maxY * f) + 4} textAnchor="end" className="axis">
                  {rate(maxY * f).replace(' €/s', '')}
                </text>
              </g>
            ))}
            {samples
              .filter((s) => s[4] === 1)
              .map((s) => (
                <rect key={s[0]} x={x(s[0])} y={PAD.t} width={Math.max(1, x(s[0] + 60) - x(s[0]))} height={H - PAD.t - PAD.b} className="stat-incident" />
              ))}
            <path d={path(samples.map((s) => [x(s[0]), y(s[1])]))} className="stat-prod" />
            <path d={path(samples.map((s) => [x(s[0]), y(s[2])]))} className="stat-bill" />
            <text x={PAD.l} y={H - 6} className="axis">
              il y a {duration(t1 - t0)}
            </text>
            <text x={W - PAD.r} y={H - 6} textAnchor="end" className="axis">
              maintenant ({gameClock(t1)})
            </text>
          </svg>
          <div className="legend">
            <span>
              <i className="legend-prod" /> Production
            </span>
            <span>
              <i className="legend-bill" /> Facture
            </span>
            <span>
              <i className="legend-incident" /> Panne
            </span>
          </div>

          <h4>Facteur de service</h4>
          <svg className="chart stats-chart" viewBox={`0 0 ${W} 60`} role="img" aria-label="Facteur de service">
            <line x1={PAD.l} x2={W - PAD.r} y1={yf(1)} y2={yf(1)} className="grid" />
            <text x={PAD.l - 4} y={yf(1) + 4} textAnchor="end" className="axis">
              100 %
            </text>
            <path d={path(samples.map((s) => [x(s[0]), yf(s[3])]))} className="stat-factor" />
          </svg>
        </>
      )}
      <p className="muted small">
        Durées en temps réel ; une heure de jeu dure une minute. Tarifs : {ENERGY.tariffs.off.name.toLowerCase()} (22 h – 6 h) ×
        {ENERGY.tariffs.off.factor.toLocaleString('fr-FR')}, {ENERGY.tariffs.normal.name.toLowerCase()} ×1, {ENERGY.tariffs.peak.name.toLowerCase()} (17 h – 21 h) ×
        {ENERGY.tariffs.peak.factor.toLocaleString('fr-FR')}.
      </p>
    </div>
  );
}
