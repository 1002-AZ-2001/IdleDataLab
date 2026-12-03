/** Onglets Équipe et Clients (v0.7) : embauches, offres, contrats en cours et disponibilité. */
import { CONTRACTS, STAGES, TEAM } from '../../content/career';
import { fire, hire, hireFee, signContract } from '../../career/commands';
import { availability, careerRates, nominalPayroll, resumeThreshold, salaryOf, type CareerState } from '../../career/engine';
import { bandwidth, duration, money, rate } from '../../career/format';
import { sfx } from './sound';
import type { CareerSession } from './useCareerSession';

/** Disponibilité avec deux décimales : 99,95 %. */
export function availabilityText(a: number): string {
  return `${(Math.floor(a * 10000) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
}

function Locked({ what, stage }: { what: string; stage: number }) {
  return (
    <p className="muted small">
      {what} à partir du palier « {STAGES[stage].name} ».
    </p>
  );
}

export function TeamTab({ world, readOnly, session }: { world: CareerState; readOnly: boolean; session: CareerSession }) {
  if (world.stage < TEAM.minStage) return <Locked what="Tu pourras embaucher" stage={TEAM.minStage} />;
  const payroll = nominalPayroll(world);
  return (
    <div>
      <p className="muted small">
        Chaque employé coûte un salaire par seconde, plus des frais d’embauche égaux à {TEAM.hireFeeSeconds} s de salaire. Si le solde tombe à zéro, l’équipe
        s’arrête jusqu’à ce que la caisse couvre {Math.round(TEAM.resumeSeconds / 60)} min de salaires.
      </p>
      {world.team.unpaid && (
        <p className="warn small" role="status">
          Salaires suspendus : l’équipe reprend quand le solde atteint {money(resumeThreshold(world))}.
        </p>
      )}
      <p className="small">
        Salaires : <strong>{rate(payroll)}</strong>
        {world.team.unpaid && ' (suspendus)'}
      </p>
      <ul className="shop-list">
        {TEAM.roles.map((r) => {
          const n = world.team.staff[r.id];
          const full = n >= r.max;
          const fee = hireFee(world, r.id);
          return (
            <li key={r.id} className="shop-item stacked">
              <div>
                <strong>{r.plural}</strong>{' '}
                <span className="muted small">
                  {n} / {r.max}
                </span>
                <p className="muted small">{r.description}</p>
                {!full && <p className="stats-line small">Prochain salaire : {rate(salaryOf(r.id, n))}</p>}
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn btn-buy"
                  disabled={readOnly || full || world.money < fee}
                  onClick={() => session.run((s) => hire(s, r.id)) && sfx.buy()}
                >
                  {full ? 'Équipe au complet' : `Embaucher · ${money(fee)}`}
                </button>
                {n > 0 && (
                  <button type="button" className="btn btn-ghost" disabled={readOnly} onClick={() => session.run((s) => fire(s, r.id))}>
                    Supprimer un poste
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ClientsTab({ world, readOnly, session }: { world: CareerState; readOnly: boolean; session: CareerSession }) {
  if (world.stage < CONTRACTS.minStage) return <Locked what="Les premiers clients arrivent" stage={CONTRACTS.minStage} />;
  const ct = world.contracts;
  const rates = careerRates(world);
  const full = ct.active.length >= CONTRACTS.maxActive;
  const target = availabilityText(CONTRACTS.slaTarget);
  return (
    <div>
      <p className="muted small">
        Un contrat occupe du débit réseau et rapporte un revenu fixe. Pendant une panne ou une saturation, il ne paie que{' '}
        {Math.round(CONTRACTS.degradedPayout * 100)} % du service rendu. Disponibilité d’au moins {target} à la fin : prime de{' '}
        {Math.round(CONTRACTS.bonusShare * 100)} % du revenu prévu.
      </p>

      <h3 className="h-small">Contrats en cours ({ct.active.length} / {CONTRACTS.maxActive})</h3>
      {ct.active.length === 0 ? (
        <p className="muted small">Aucun contrat en cours : signe une offre ci-dessous.</p>
      ) : (
        <ul className="shop-list">
          {ct.active.map((c) => {
            const a = availability(c, world.time);
            const ok = a >= CONTRACTS.slaTarget;
            return (
              <li key={c.id} className="shop-item">
                <div>
                  <strong>{c.client}</strong>
                  <p className="stats-line small">
                    <span>{bandwidth(c.mbps)}</span>
                    <span>{rate(c.revenue)}</span>
                    <span>reste {duration(c.endsAt - world.time)}</span>
                  </p>
                </div>
                <div className="sla">
                  <span className={ok ? 'small' : 'warn small'}>Disponibilité {availabilityText(a)}</span>
                  <span className="muted small">{ok ? 'SLA tenu pour l’instant' : 'SLA manqué : pas de prime'}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {rates.degraded && ct.active.length > 0 && (
        <p className="warn small" role="status">
          Service dégradé ({world.incidents.active ? 'panne' : 'saturation'}) : les contrats paient moins et leur disponibilité baisse.
        </p>
      )}

      <h3 className="h-small">Offres</h3>
      {ct.offers.length === 0 ? (
        <p className="muted small">Nouvelles offres dans {duration(Math.max(0, ct.nextOffersAt - world.time))}.</p>
      ) : (
        <>
          <p className="muted small">Renouvelées dans {duration(Math.max(0, ct.nextOffersAt - world.time))}.</p>
          <ul className="shop-list">
            {ct.offers.map((o) => {
              const free = rates.networkCap - rates.mbps;
              return (
                <li key={o.id} className="shop-item">
                  <div>
                    <strong>{o.client}</strong>
                    <p className="stats-line small">
                      <span>{bandwidth(o.mbps)}</span>
                      <span>{rate(o.revenue)}</span>
                      <span>{duration(o.duration)}</span>
                    </p>
                    {o.mbps > free && <p className="warn small">Débit libre insuffisant ({bandwidth(Math.max(0, free))}) : le réseau saturera.</p>}
                  </div>
                  <button type="button" className="btn btn-buy" disabled={readOnly || full} onClick={() => session.run((s) => signContract(s, o.id)) && sfx.buy()}>
                    {full ? 'Contrats au complet' : 'Signer'}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="muted small">
        SLA tenus : {ct.kept} · manqués : {ct.failed}
      </p>
    </div>
  );
}
