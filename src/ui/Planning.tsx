import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CONTRACT_COLORS, DAY_NAMES, SCENARIO, type DayIndex } from '../content/scenario';
import { formatMbps } from '../game/format';
import { dayStart, formatClock, formatGameTime, formatHour } from '../game/time';
import type { JournalEntry, Segment } from '../game/types';

interface PlanningProps {
  segments: Segment[];
  journal: JournalEntry[];
  /** Segments de référence (avant essai), tracés en pointillés. */
  baseline: Segment[] | null;
  now: number;
  started: boolean;
  day: DayIndex;
  onDay(d: DayIndex): void;
  draftLabel: string | null;
}

const W = 760;
const H = 250;
const ML = 58;
const MR = 14;
const MT = 26;
const MB = 30;
const PW = W - ML - MR;
const PH = H - MT - MB;
const CPU_H = 96;
const CPU_PH = CPU_H - 16 - 22;

function clip(segs: Segment[], from: number, to: number): Segment[] {
  const out: Segment[] = [];
  for (const s of segs) {
    if (s.to <= from || s.from >= to) continue;
    out.push({ ...s, from: Math.max(from, s.from), to: Math.min(to, s.to) });
  }
  return out;
}

function niceMax(v: number): number {
  const step = v > 2000 ? 500 : 250;
  return Math.ceil(v / step) * step;
}

export function Planning({ segments, journal, baseline, now, started, day, onDay, draftLabel }: PlanningProps) {
  const ws = dayStart(day);
  const we = ws + 1440;
  const segs = useMemo(() => clip(segments, ws, we), [segments, ws, we]);
  const base = useMemo(() => (baseline ? clip(baseline, ws, we) : null), [baseline, ws, we]);
  const [cursor, setCursor] = useState<number | null>(null);

  const peak = segs.reduce<Segment | null>((best, s) => {
    const d = s.gamingDemand + s.backupDemand;
    return !best || d > best.gamingDemand + best.backupDemand + 1e-9 ? s : best;
  }, null);
  const peakDemand = peak ? peak.gamingDemand + peak.backupDemand : 0;
  const maxCap = segs.reduce<number>((m, s) => Math.max(m, s.capMbps), SCENARIO.linkBaseMbps);
  const yMax = niceMax(Math.max(maxCap * 1.12, peakDemand * 1.12, 1200));

  const x = (t: number) => ML + ((t - ws) / 1440) * PW;
  const y = (v: number) => MT + PH - (v / yMax) * PH;
  const yc = (v: number) => 16 + CPU_PH - (v / 8) * CPU_PH;

  const scenarioFrom = Math.max(ws, 0);
  const scenarioTo = Math.min(we, SCENARIO.durationMin);
  const showNow = started && now >= ws && now <= we;

  const satMinutes = segs.reduce((m, s) => (s.gamingDemand + s.backupDemand > s.capMbps + 1e-9 ? m + (s.to - s.from) : m), 0);
  const dayEvents = journal.filter((e) => e.t >= ws && e.t < we && e.kind !== 'install' && e.kind !== 'purchase');

  const cursorSeg = cursor !== null ? segs.find((s) => s.from <= cursor && cursor < s.to) ?? null : null;

  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const t = ws + ((px - ML) / PW) * 1440;
    setCursor(t >= scenarioFrom && t < scenarioTo ? t : null);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const start = cursor ?? (showNow ? now : scenarioFrom);
    const step = e.key === 'ArrowRight' ? 60 : -60;
    const t = Math.floor(start / 60) * 60 + step;
    setCursor(Math.min(scenarioTo - 1, Math.max(scenarioFrom, t)));
  };

  const hours = Array.from({ length: 13 }, (_, i) => i * 2);
  const tickStep = [250, 500, 1000].find((st) => yMax / st <= 6) ?? 1000;
  const yTicks = Array.from({ length: Math.floor(yMax / tickStep) + 1 }, (_, i) => i * tickStep);

  // Contour de la demande de référence (avant essai).
  const basePath = base
    ? base.map((s) => `M${x(s.from)},${y(s.gamingDemand + s.backupDemand)}H${x(s.to)}`).join('')
    : '';
  const capPath = segs.map((s) => `M${x(s.from)},${y(s.capMbps)}H${x(s.to)}`).join('');

  return (
    <section className="panel planning" aria-labelledby="planning-title">
      <div className="panel-head">
        <h2 id="planning-title">Planning réseau</h2>
        <div className="day-tabs" role="group" aria-label="Choisir le jour">
          {DAY_NAMES.map((name, i) => (
            <button key={name} type="button" aria-pressed={day === i} className={day === i ? 'tab active' : 'tab'} onClick={() => onDay(i as DayIndex)}>
              {name.charAt(0).toUpperCase() + name.slice(1)}
            </button>
          ))}
        </div>
      </div>
      {draftLabel && (
        <p className="draft-banner" role="status">
          Essai non confirmé : {draftLabel}. Le contour pointillé montre la demande actuelle.
        </p>
      )}

      <div className="chart-scroll">
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Demande réseau du ${DAY_NAMES[day]}`}
        tabIndex={0}
        onPointerMove={onPointer}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={onKey}
        onBlur={() => setCursor(null)}
      >
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--danger-bg)" />
            <rect width="3" height="6" fill="var(--danger)" />
          </pattern>
        </defs>
        {/* Hors scénario */}
        {ws < 0 && <rect x={x(ws)} y={MT} width={x(0) - x(ws)} height={PH} className="out-of-scenario" />}
        {we > SCENARIO.durationMin && (
          <rect x={x(SCENARIO.durationMin)} y={MT} width={x(we) - x(SCENARIO.durationMin)} height={PH} className="out-of-scenario" />
        )}
        {ws < 0 && (
          <text x={(x(ws) + x(0)) / 2} y={MT + PH / 2} className="muted-label" textAnchor="middle">
            avant le scénario
          </text>
        )}
        {we > SCENARIO.durationMin && (
          <text x={(x(SCENARIO.durationMin) + x(we)) / 2} y={MT + PH / 2} className="muted-label" textAnchor="middle">
            après le bilan
          </text>
        )}

        {/* Grille */}
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={ML} x2={W - MR} y1={y(v)} y2={y(v)} className="grid" />
            <text x={ML - 6} y={y(v) + 4} textAnchor="end" className="axis">
              {v.toLocaleString('fr-FR')}
            </text>
          </g>
        ))}
        <text x={8} y={MT - 10} className="axis">
          Mbit/s
        </text>
        {hours.map((h) => (
          <text key={h} x={x(ws + h * 60)} y={H - 10} textAnchor="middle" className="axis">
            {String(h % 24).padStart(2, '0')} h
          </text>
        ))}

        {/* Demandes empilées */}
        {segs.map((s, i) => (
          <g key={i} shapeRendering="crispEdges">
            {s.gamingDemand > 0 && (
              <rect x={x(s.from)} width={Math.max(0, x(s.to) - x(s.from))} y={y(s.gamingDemand)} height={y(0) - y(s.gamingDemand)} fill={CONTRACT_COLORS.gaming} opacity={0.85} />
            )}
            {s.backupDemand > 0 && (
              <rect
                x={x(s.from)}
                width={Math.max(0, x(s.to) - x(s.from))}
                y={y(s.gamingDemand + s.backupDemand)}
                height={y(s.gamingDemand) - y(s.gamingDemand + s.backupDemand)}
                fill={CONTRACT_COLORS.backup}
                opacity={0.9}
              />
            )}
            {s.gamingDemand + s.backupDemand > s.capMbps + 1e-9 && (
              <rect
                x={x(s.from)}
                width={Math.max(0, x(s.to) - x(s.from))}
                y={y(s.gamingDemand + s.backupDemand)}
                height={y(s.capMbps) - y(s.gamingDemand + s.backupDemand)}
                fill="url(#hatch)"
              />
            )}
          </g>
        ))}

        {/* Prévision : voile sur le futur */}
        {started && now < scenarioTo && (
          <rect x={x(Math.max(now, scenarioFrom))} y={MT} width={Math.max(0, x(scenarioTo) - x(Math.max(now, scenarioFrom)))} height={PH} className="future-veil" />
        )}

        {base && <path d={basePath} className="baseline" />}
        <path d={capPath} className="cap-line" />
        {segs.length > 0 && (
          <text x={x(segs[0].from) + 6} y={y(segs[0].capMbps) - 6} textAnchor="start" className="cap-label">
            Plafond {formatMbps(segs[0].capMbps)}
          </text>
        )}

        {/* Pic du jour */}
        {peak && peakDemand > 0 && (
          <g className="peak">
            <circle cx={(x(peak.from) + x(peak.to)) / 2} cy={y(peakDemand)} r={4} />
            <text x={Math.min(W - 180, Math.max(ML + 4, (x(peak.from) + x(peak.to)) / 2 - 60))} y={Math.max(14, y(Math.max(peakDemand, peak.capMbps)) - 10)} className="peak-label">
              {peakDemand > peak.capMbps + 1e-9
                ? `Dépassement +${Math.round(peakDemand - peak.capMbps)} à ${formatHour(peak.from)}`
                : `Pic ${formatHour(peak.from)} : ${formatMbps(peakDemand)}`}
            </text>
          </g>
        )}

        {showNow && (
          <g>
            <line x1={x(now)} x2={x(now)} y1={MT - 4} y2={MT + PH} className="now-line" />
            <text x={x(now) + 4} y={MT - 8} className="now-label">
              maintenant
            </text>
          </g>
        )}
        {cursor !== null && <line x1={x(cursor)} x2={x(cursor)} y1={MT} y2={MT + PH} className="cursor-line" />}
      </svg>
      </div>

      <p className="chart-readout" aria-live="polite">
        {cursorSeg && cursor !== null ? (
          <Readout t={cursor} s={cursorSeg} />
        ) : (
          <span className="muted">Survole le graphe ou utilise ←/→ après l'avoir sélectionné pour lire chaque heure.</span>
        )}
      </p>

      <div className="legend">
        <span>
          <i style={{ background: CONTRACT_COLORS.gaming }} /> Joueurs (demande)
        </span>
        <span>
          <i style={{ background: CONTRACT_COLORS.backup }} /> Sauvegarde (demande)
        </span>
        <span>
          <i className="legend-hatch" /> Dépassement (demande non servie)
        </span>
        <span>
          <i className="legend-cap" /> Plafond du lien
        </span>
      </div>

      <details className="rule">
        <summary>Comment le débit est-il partagé en cas de saturation ?</summary>
        <p>
          Toutes les demandes actives sont multipliées par le même facteur : min(1, capacité ÷ demande totale). À 20 h avec 1 140 Mbit/s demandés
          sur 1 000, chaque client reçoit 87,7 % de sa demande. Une sauvegarde ralentie continue après son créneau jusqu'à la fin du transfert ou
          l'échéance.
        </p>
      </details>

      <h3 className="sub">Calcul (unités CPU)</h3>
      <div className="chart-scroll">
      <svg className="chart cpu" viewBox={`0 0 ${W} ${CPU_H}`} role="img" aria-label={`Utilisation du calcul le ${DAY_NAMES[day]}`}>
        <line x1={ML} x2={W - MR} y1={yc(8)} y2={yc(8)} className="grid" />
        <line x1={ML} x2={W - MR} y1={yc(0)} y2={yc(0)} className="grid" />
        <text x={ML - 6} y={yc(8) + 4} textAnchor="end" className="axis">
          8
        </text>
        <text x={ML - 6} y={yc(0) + 4} textAnchor="end" className="axis">
          0
        </text>
        {segs.map((s, i) => (
          <g key={i} shapeRendering="crispEdges">
            {s.cpuGaming > 0 && <rect x={x(s.from)} width={Math.max(0, x(s.to) - x(s.from))} y={yc(s.cpuGaming)} height={yc(0) - yc(s.cpuGaming)} fill={CONTRACT_COLORS.gaming} opacity={0.85} />}
            {s.cpuRender > 0 && (
              <rect x={x(s.from)} width={Math.max(0, x(s.to) - x(s.from))} y={yc(s.cpuGaming + s.cpuRender)} height={yc(s.cpuGaming) - yc(s.cpuGaming + s.cpuRender)} fill={CONTRACT_COLORS.render} opacity={0.9} />
            )}
          </g>
        ))}
        {showNow && <line x1={x(now)} x2={x(now)} y1={10} y2={yc(0)} className="now-line" />}
        {hours.map((h) => (
          <text key={h} x={x(ws + h * 60)} y={CPU_H - 4} textAnchor="middle" className="axis">
            {String(h % 24).padStart(2, '0')} h
          </text>
        ))}
      </svg>
      </div>
      <div className="legend">
        <span>
          <i style={{ background: CONTRACT_COLORS.gaming }} /> Serveur de jeu
        </span>
        <span>
          <i style={{ background: CONTRACT_COLORS.render }} /> Rendu
        </span>
      </div>
      <details className="rule">
        <summary>Comment le calcul est-il partagé ?</summary>
        <p>
          Le serveur de jeu est servi en premier (4 unités, 8 pendant le tournoi). Le rendu prend le reliquat, jusqu'à 4 unités. À zéro unité
          libre il se met en pause, puis reprend exactement le travail restant.
        </p>
      </details>

      <div className="day-summary">
        <h3 className="sub">Résumé du {DAY_NAMES[day]}</h3>
        <ul>
          {peak && peakDemand > 0 ? (
            <li>
              Pic à {formatHour(peak.from)} : {formatMbps(peakDemand)} demandés, {formatMbps(peak.gamingServed + peak.backupServed)} servis, plafond{' '}
              {formatMbps(peak.capMbps)}
              {peakDemand > peak.capMbps + 1e-9
                ? ` — dépassement de ${formatMbps(peakDemand - peak.capMbps)}.`
                : ` — marge de ${formatMbps(peak.capMbps - peakDemand)}.`}
            </li>
          ) : (
            <li>Aucune demande prévue ce jour-là.</li>
          )}
          <li>{satMinutes > 0 ? `Saturation prévue : ${Math.round(satMinutes)} min.` : 'Aucune saturation prévue.'}</li>
          {dayEvents.map((e) => (
            <li key={e.id} className={e.t > now && started ? 'forecast-item' : ''}>
              {e.client && <span className="chip" style={{ background: CONTRACT_COLORS[e.client] }} aria-hidden="true" />}
              <strong>{formatClock(e.t)}</strong> {e.text} {e.t > now && started ? <em>(prévu)</em> : null}
            </li>
          ))}
        </ul>
        <details>
          <summary>Tableau heure par heure</summary>
          <HourTable segs={segs} ws={ws} />
        </details>
      </div>
    </section>
  );
}

function Readout({ t, s }: { t: number; s: Segment }) {
  const demand = s.gamingDemand + s.backupDemand;
  const served = s.gamingServed + s.backupServed;
  return (
    <span>
      <strong>{formatGameTime(t)}</strong> · Joueurs {Math.round(s.gamingDemand)} (servi {Math.round(s.gamingServed)}) · Sauvegarde{' '}
      {Math.round(s.backupDemand)} (servi {Math.round(s.backupServed)}) · {demand > s.capMbps + 1e-9 ? 'demande' : 'total'} {formatMbps(demand)},
      servi {formatMbps(served)} / plafond {formatMbps(s.capMbps)} · CPU {s.cpuGaming} jeu + {s.cpuRender} rendu
    </span>
  );
}

function HourTable({ segs, ws }: { segs: Segment[]; ws: number }) {
  const rows = [];
  for (let h = 0; h < 24; h++) {
    const t = ws + h * 60;
    const s = segs.find((x) => x.from <= t && t < x.to);
    if (!s) continue;
    rows.push({ h, s });
  }
  return (
    <table className="hour-table">
      <thead>
        <tr>
          <th scope="col">Heure</th>
          <th scope="col">Joueurs</th>
          <th scope="col">Sauvegarde</th>
          <th scope="col">Demande</th>
          <th scope="col">Servi</th>
          <th scope="col">Plafond</th>
          <th scope="col">CPU jeu / rendu</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ h, s }) => {
          const d = s.gamingDemand + s.backupDemand;
          return (
            <tr key={h} className={d > s.capMbps + 1e-9 ? 'row-sat' : ''}>
              <td>{String(h).padStart(2, '0')} h</td>
              <td>{Math.round(s.gamingDemand)}</td>
              <td>{Math.round(s.backupDemand)}</td>
              <td>{Math.round(d)}</td>
              <td>{Math.round(s.gamingServed + s.backupServed)}</td>
              <td>{s.capMbps}</td>
              <td>
                {s.cpuGaming} / {s.cpuRender}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
