import { useEffect, useState } from 'react';
import { CONTRACT_COLORS, CONTRACTS, type ContractId } from '../content/scenario';
import { availableSlots, type Draft } from '../game/commands';
import { BACKUP_TOTAL_MBIT, hasInstalled, RENDER_TOTAL_UNIT_MIN, type Rates } from '../game/engine';
import { formatEur, formatPercent } from '../game/format';
import { formatGameTime, formatHour } from '../game/time';
import type { GameState } from '../game/types';

interface ContractsProps {
  world: GameState;
  predicted: GameState;
  rates: Rates;
  draft: Draft | null;
  readOnly: boolean;
  onTry(d: Draft): void;
  onConfirm(d: Draft): void;
  onCancel(): void;
}

const STATUS: Record<string, string> = {
  offered: 'Offre',
  active: 'En cours',
  delivered: 'Livré',
  failed: 'Échoué',
  expired: 'Expiré',
  ended: 'Terminé',
};

function sameDraft(a: Draft | null, b: Draft): boolean {
  if (!a || a.kind !== b.kind) return false;
  if ('slot' in a && 'slot' in b) return a.slot === b.slot;
  return true;
}

function Actions({ draft, mine, onTry, onConfirm, onCancel, disabled, reason }: {
  draft: Draft | null;
  mine: Draft;
  onTry(d: Draft): void;
  onConfirm(d: Draft): void;
  onCancel(): void;
  disabled: boolean;
  reason?: string;
}) {
  const active = sameDraft(draft, mine);
  return (
    <div className="actions">
      <button type="button" className="btn" disabled={disabled} aria-pressed={active} onClick={() => onTry(mine)}>
        Essayer sur mon planning
      </button>
      <button type="button" className="btn btn-primary" disabled={disabled} onClick={() => onConfirm(mine)}>
        Confirmer
      </button>
      {draft && draft.kind === mine.kind && (
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Annuler
        </button>
      )}
      {reason && <p className="req">{reason}</p>}
    </div>
  );
}

function Card({ id, status, children }: { id: ContractId; status: string; children: React.ReactNode }) {
  const c = CONTRACTS[id];
  return (
    <article className={`contract contract-${status}`} style={{ ['--accent' as string]: CONTRACT_COLORS[id] }} aria-labelledby={`c-${id}`}>
      <header>
        <span className="chip" style={{ background: CONTRACT_COLORS[id] }} aria-hidden="true" />
        <h3 id={`c-${id}`}>{c.client}</h3>
        <span className={`status status-${status}`}>{STATUS[status]}</span>
      </header>
      <blockquote>« {c.quote} »</blockquote>
      {children}
    </article>
  );
}

function Progress({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label={label}>
      <span style={{ width: `${Math.min(100, value * 100)}%`, background: color }} />
    </div>
  );
}

export function Contracts({ world, predicted, rates, draft, readOnly, onTry, onConfirm, onCancel }: ContractsProps) {
  const g = world.contracts.gaming;
  const b = world.contracts.backup;
  const r = world.contracts.render;
  const slots = availableSlots(world);
  const [slot, setSlot] = useState<number | null>(b.slotStart ?? slots[0] ?? null);

  useEffect(() => {
    if (slot !== null && !slots.includes(slot)) setSlot(slots[0] ?? null);
  }, [slot, slots]);

  const pickSlot = (t: number) => {
    setSlot(t);
    // Changer de créneau pendant un essai recalcule immédiatement la prévision.
    if (draft && (draft.kind === 'backup' || draft.kind === 'backupSlot')) onTry({ ...draft, slot: t });
  };

  const serverOk = hasInstalled(world, 'server');
  const nasOk = hasInstalled(world, 'nas');
  const pt = predicted.contracts.gaming.tournament.status;

  return (
    <section className="panel contracts" aria-labelledby="contracts-title">
      <h2 id="contracts-title">Contrats</h2>

      <Card id="gaming" status={g.status}>
        <dl className="terms">
          <dt>Paiement</dt>
          <dd>2 € par heure servie à plein débit (au prorata), prime unique de 80 € si le tournoi est servi à 100 %.</dd>
          <dt>Travail</dt>
          <dd>Service continu : 4 unités de calcul et 12 Go de RAM ; 8 unités pendant le tournoi.</dd>
          <dt>Échéance</dt>
          <dd>Tournoi samedi de 20 h à 22 h · service jusqu'à lundi 07 h.</dd>
        </dl>
        {g.status === 'offered' ? (
          <Actions
            draft={draft}
            mine={{ kind: 'gaming' }}
            onTry={onTry}
            onConfirm={onConfirm}
            onCancel={onCancel}
            disabled={readOnly || !serverOk}
            reason={serverOk ? undefined : "Installe d'abord le serveur d'occasion dans la baie."}
          />
        ) : (
          <div className="live">
            <p>
              Servi en ce moment : <strong>{formatPercent(rates.gamingFraction)}</strong> · recettes {formatEur(g.revenue)}
            </p>
            <p>
              Tournoi :{' '}
              {g.tournament.status === 'won'
                ? 'prime acquise (+80 €)'
                : g.tournament.status === 'lost'
                  ? 'prime perdue'
                  : g.tournament.status === 'running'
                    ? `en cours${g.tournament.shortfallMinutes > 0 ? ' — déjà dégradé' : ' — 100 % pour l’instant'}`
                    : pt === 'won'
                      ? 'à venir — prévision : prime acquise'
                      : 'à venir — prévision : prime PERDUE (saturation)'}
            </p>
          </div>
        )}
      </Card>

      <Card id="backup" status={b.status}>
        <dl className="terms">
          <dt>Paiement</dt>
          <dd>110 € à la livraison dans le délai.</dd>
          <dt>Travail</dt>
          <dd>
            378 Go à transférer à 420 Mbit/s (2 h à plein débit), 378 Go réservés sur le NAS. Données disponibles samedi 18 h.
          </dd>
          <dt>Échéance</dt>
          <dd>Livraison au plus tard dimanche 07 h.</dd>
        </dl>
        {(b.status === 'offered' || (b.status === 'active' && b.startedAt === null)) && slots.length > 0 && (
          <fieldset className="slots" disabled={readOnly}>
            <legend>{b.status === 'offered' ? 'Créneau de départ' : `Créneau choisi : ${formatGameTime(b.slotStart ?? 0)} — le changer ?`}</legend>
            {CONTRACTS.backup.slots.map((t) => {
              const past = !slots.includes(t);
              return (
                <label key={t} className={past ? 'slot-past' : ''}>
                  <input type="radio" name="backup-slot" value={t} checked={slot === t} disabled={past} onChange={() => pickSlot(t)} />
                  {formatGameTime(t)} → fin à {formatHour(t + 120)} à plein débit{past ? ' (passé)' : ''}
                </label>
              );
            })}
          </fieldset>
        )}
        {b.status === 'offered' && slot !== null && (
          <Actions
            draft={draft}
            mine={{ kind: 'backup', slot }}
            onTry={onTry}
            onConfirm={onConfirm}
            onCancel={onCancel}
            disabled={readOnly || !nasOk}
            reason={nasOk ? undefined : 'Achète un NAS (60 €) et installe-le dans la baie pour pouvoir signer.'}
          />
        )}
        {b.status === 'active' && b.startedAt === null && slot !== null && slot !== b.slotStart && (
          <Actions draft={draft} mine={{ kind: 'backupSlot', slot }} onTry={onTry} onConfirm={onConfirm} onCancel={onCancel} disabled={readOnly} />
        )}
        {b.status === 'active' && (
          <div className="live">
            <Progress value={1 - b.remainingMbit / BACKUP_TOTAL_MBIT} color={CONTRACT_COLORS.backup} label="Progression de la sauvegarde" />
            <p>
              {Math.floor((1 - b.remainingMbit / BACKUP_TOTAL_MBIT) * 378)} / 378 Go
              {b.startedAt !== null ? ` · ${Math.round(rates.backupServed)} Mbit/s servis` : ` · départ ${formatGameTime(b.slotStart ?? 0)}`}
              {predicted.contracts.backup.deliveredAt !== null
                ? ` · livraison prévue ${formatGameTime(predicted.contracts.backup.deliveredAt)}`
                : ' · prévision : NON livrée à temps'}
            </p>
          </div>
        )}
        {b.status === 'delivered' && <p className="live">Livrée {formatGameTime(b.deliveredAt ?? 0)} · +110 €</p>}
        {b.status === 'failed' && <p className="live">Non livrée à l'échéance.</p>}
        {b.status === 'expired' && <p className="live">Offre expirée.</p>}
      </Card>

      <Card id="render" status={r.status}>
        <dl className="terms">
          <dt>Paiement</dt>
          <dd>40 € à la livraison à temps.</dd>
          <dt>Travail</dt>
          <dd>16 unités-heures de calcul, jusqu'à 4 unités libres ; pause automatique si aucune unité n'est libre.</dd>
          <dt>Échéance</dt>
          <dd>Dimanche 18 h. Exécutable dès l'acceptation.</dd>
        </dl>
        {r.status === 'offered' && (
          <Actions
            draft={draft}
            mine={{ kind: 'render' }}
            onTry={onTry}
            onConfirm={onConfirm}
            onCancel={onCancel}
            disabled={readOnly || !serverOk}
            reason={serverOk ? undefined : 'Installe le serveur pour accepter un rendu.'}
          />
        )}
        {r.status === 'active' && (
          <div className="live">
            <Progress value={1 - r.remainingUnitMin / RENDER_TOTAL_UNIT_MIN} color={CONTRACT_COLORS.render} label="Progression du rendu" />
            <p>
              {(16 - r.remainingUnitMin / 60).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} / 16 unités-heures ·{' '}
              {rates.cpuRender > 0 ? `${rates.cpuRender} unités en ce moment` : 'en pause'}
              {predicted.contracts.render.deliveredAt !== null ? ` · fin prévue ${formatGameTime(predicted.contracts.render.deliveredAt)}` : ' · prévision : en retard'}
            </p>
          </div>
        )}
        {r.status === 'delivered' && <p className="live">Livré {formatGameTime(r.deliveredAt ?? 0)} · +40 €</p>}
        {r.status === 'failed' && <p className="live">Non terminé à l'échéance.</p>}
        {r.status === 'expired' && <p className="live">Offre expirée.</p>}
      </Card>
    </section>
  );
}
