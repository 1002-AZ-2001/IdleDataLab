import { useEffect, useRef } from 'react';
import { CONTRACT_COLORS, CONTRACTS } from '../content/scenario';
import type { Draft } from '../game/commands';
import { objectives, totalExpenses, totalRevenue } from '../game/engine';
import { formatEur, formatSignedEur } from '../game/format';
import type { AbsenceReport, ForecastSummary } from '../game/forecast';
import { formatDuration, formatGameTime, formatGameTimeCap } from '../game/time';
import type { GameState } from '../game/types';

// ---------------------------------------------------------------------------
// Comparaison avant / après essai
// ---------------------------------------------------------------------------

export function draftLabel(d: Draft): string {
  switch (d.kind) {
    case 'gaming':
      return 'signer la communauté gaming';
    case 'backup':
      return `sauvegarde avec départ ${formatGameTime(d.slot)}`;
    case 'backupSlot':
      return `déplacer la sauvegarde à ${formatGameTime(d.slot)}`;
    case 'render':
      return 'accepter le rendu du studio d’animation';
    case 'link':
      return 'liaison à 2 500 Mbit/s pour 100 €';
  }
}

function tournamentText(s: ForecastSummary): string {
  return s.tournament === 'won' ? 'acquise' : s.tournament === 'lost' ? 'perdue' : 'non concernée';
}

function backupText(s: ForecastSummary): string {
  if (s.backup.status === 'delivered' && s.backup.deliveredAt !== null) return `livrée ${formatGameTime(s.backup.deliveredAt)}`;
  if (s.backup.status === 'failed') return 'non livrée à temps';
  if (s.backup.status === 'offered' || s.backup.status === 'expired') return 'non signée';
  return 'en cours';
}

export function DraftCompare({
  draft,
  before,
  after,
  error,
  immediateCost,
  onConfirm,
  onCancel,
}: {
  draft: Draft;
  before: ForecastSummary;
  after: ForecastSummary | null;
  error: string | null;
  immediateCost: number;
  onConfirm(): void;
  onCancel(): void;
}) {
  const rows: [string, string, string, boolean][] = after
    ? [
        ['Bénéfice prévu lundi 07 h', formatEur(before.profit), formatEur(after.profit), after.profit > before.profit + 0.005],
        ['Coût immédiat', '—', immediateCost > 0 ? formatEur(immediateCost) : 'aucun', false],
        ['Prime du tournoi', tournamentText(before), tournamentText(after), after.tournament === 'won' && before.tournament !== 'won'],
        ['Sauvegarde', backupText(before), backupText(after), false],
        ['Saturation totale', formatDuration(before.saturationMinutes), formatDuration(after.saturationMinutes), after.saturationMinutes < before.saturationMinutes],
        ['Objectifs atteints', `${before.objectivesMet} / 3`, `${after.objectivesMet} / 3`, after.objectivesMet > before.objectivesMet],
      ]
    : [];
  return (
    <section className="panel draft-compare" aria-labelledby="draft-title">
      <h2 id="draft-title">Essai : {draftLabel(draft)}</h2>
      {error ? (
        <p className="error">{error}</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Prévision</th>
              <th scope="col">Actuelle</th>
              <th scope="col">Avec l'essai</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, a, b, better]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td>{a}</td>
                <td className={better ? 'better' : ''}>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="actions">
        <button type="button" className="btn btn-primary" disabled={!!error} onClick={onConfirm}>
          Confirmer
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------------

export function Journal({ world }: { world: GameState }) {
  const entries = [...world.journal].reverse();
  return (
    <section className="panel journal" aria-labelledby="journal-title">
      <h2 id="journal-title">Journal</h2>
      {entries.length === 0 ? (
        <p className="muted">Rien pour l'instant. Installe le serveur pour commencer.</p>
      ) : (
        <ol>
          {entries.map((e) => (
            <li key={e.id}>
              <time>{formatGameTimeCap(e.t)}</time>
              <span className="who">
                {e.client ? (
                  <>
                    <span className="chip" style={{ background: CONTRACT_COLORS[e.client] }} aria-hidden="true" />
                    {CONTRACTS[e.client].client}
                  </>
                ) : (
                  'Baie'
                )}
              </span>
              <span className="what">
                {e.text}
                {e.amount !== undefined && <strong className={e.amount >= 0 ? 'plus' : 'minus'}> {formatSignedEur(e.amount)}</strong>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Bilan
// ---------------------------------------------------------------------------

export function Ledger({ world }: { world: GameState }) {
  const r = world.ledger.revenue;
  return (
    <table className="ledger">
      <tbody>
        <tr>
          <th scope="row">
            <span className="chip" style={{ background: CONTRACT_COLORS.gaming }} aria-hidden="true" /> Gaming (heures servies)
          </th>
          <td>{formatEur(r.gaming)}</td>
        </tr>
        <tr>
          <th scope="row">
            <span className="chip" style={{ background: CONTRACT_COLORS.gaming }} aria-hidden="true" /> Prime du tournoi
          </th>
          <td>{formatEur(r.tournamentBonus)}</td>
        </tr>
        <tr>
          <th scope="row">
            <span className="chip" style={{ background: CONTRACT_COLORS.backup }} aria-hidden="true" /> Sauvegarde
          </th>
          <td>{formatEur(r.backup)}</td>
        </tr>
        <tr>
          <th scope="row">
            <span className="chip" style={{ background: CONTRACT_COLORS.render }} aria-hidden="true" /> Rendu
          </th>
          <td>{formatEur(r.render)}</td>
        </tr>
        <tr className="total">
          <th scope="row">Recettes</th>
          <td>{formatEur(totalRevenue(world))}</td>
        </tr>
        <tr>
          <th scope="row">Achats de matériel</th>
          <td>{world.ledger.purchases > 0 ? '−' : ''}{formatEur(world.ledger.purchases)}</td>
        </tr>
        <tr>
          <th scope="row">Mise à niveau de la liaison</th>
          <td>{world.ledger.upgrades > 0 ? '−' : ''}{formatEur(world.ledger.upgrades)}</td>
        </tr>
        <tr>
          <th scope="row">Énergie ({world.ledger.energyKWh.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kWh à 0,25 €)</th>
          <td>{world.ledger.energy > 0 ? '−' : ''}{formatEur(world.ledger.energy)}</td>
        </tr>
        <tr className="total">
          <th scope="row">Bénéfice du scénario</th>
          <td>{formatEur(totalRevenue(world) - totalExpenses(world))}</td>
        </tr>
      </tbody>
    </table>
  );
}

export function Bilan({ world, readOnly, onReplay }: { world: GameState; readOnly: boolean; onReplay(): void }) {
  const objs = objectives(world);
  const deliveries = world.journal.filter((e) => e.kind === 'backup-delivered' || e.kind === 'render-delivered' || e.kind === 'tournament-won');
  return (
    <section className="panel bilan" aria-labelledby="bilan-title">
      <h2 id="bilan-title">Bilan du lundi 07:00</h2>
      <ul className="objectives">
        {objs.map((o) => (
          <li key={o.id} className={o.met ? 'met' : 'missed'}>
            <span className="mark" aria-hidden="true">
              {o.met ? '✔' : '✘'}
            </span>
            <div>
              <strong>
                {o.label} — {o.met ? 'atteint' : 'manqué'}
              </strong>
              <p>{o.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <Ledger world={world} />
      <p>
        Saturation : {world.stats.saturationMinutes > 0 ? `${Math.round(world.stats.saturationMinutes)} min sur ${world.stats.saturationEpisodes} épisode(s)` : 'aucune'}.
        {deliveries.length > 0 && ` Livraisons : ${deliveries.map((d) => `${formatGameTime(d.t)} (${d.client ? CONTRACTS[d.client].shortName : ''})`).join(', ')}.`}
      </p>
      <button type="button" className="btn btn-primary" disabled={readOnly} onClick={onReplay}>
        Rejouer le week-end
      </button>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Boîtes de dialogue
// ---------------------------------------------------------------------------

function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal?.();
      // Focus par défaut sur l'action sûre (React ne transmet pas autofocus au DOM).
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return ref;
}

export function AbsenceDialog({ report, onClose }: { report: AbsenceReport | null; onClose(): void }) {
  const ref = useModal(report !== null);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="absence-title">
      {report && (
        <>
          <h2 id="absence-title">Retour au garage</h2>
          <p className="muted">
            De {formatGameTime(report.from)} à {formatGameTime(report.to)}.
          </p>
          {report.sentences.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
          <table className="ledger">
            <tbody>
              <tr>
                <th scope="row">Recettes pendant l'absence</th>
                <td>{formatEur(report.revenue)}</td>
              </tr>
              <tr>
                <th scope="row">Dépenses (énergie)</th>
                <td>{report.expenses > 0 ? '−' : ''}{formatEur(report.expenses)}</td>
              </tr>
              <tr className="total">
                <th scope="row">Bénéfice de la période</th>
                <td>{formatSignedEur(report.profitDelta)}</td>
              </tr>
            </tbody>
          </table>
          <form method="dialog">
            <button className="btn btn-primary" data-autofocus>
              Reprendre
            </button>
          </form>
        </>
      )}
    </dialog>
  );
}

export function ConfirmDialog({ open, title, text, confirmLabel, onConfirm, onClose, destructive = false }: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  /** Action irréversible : bouton en couleur de danger. */
  destructive?: boolean;
  onConfirm(): void;
  onClose(): void;
}) {
  const ref = useModal(open);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="confirm-title">
      <h2 id="confirm-title">{title}</h2>
      <p>{text}</p>
      <div className="actions">
        <button
          type="button"
          className={destructive ? 'btn btn-danger' : 'btn btn-primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose} data-autofocus>
          Annuler
        </button>
      </div>
    </dialog>
  );
}
