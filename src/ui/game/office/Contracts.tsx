/** Onglet Contrats. */
import { useState } from 'react';
import {
  abandonContract,
  acceptContract,
  activeContracts,
  clientDef,
  contractLock,
  contractWeeks,
  contractOffers,
  dateLabel,
  eur,
  locationDef,
  num,
  type Contract,
} from '../../../game/engine';
import { ConfirmDialog } from '../../common/ConfirmDialog';
import type { GameSession } from '../useGameSession';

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
export function Contracts({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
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
