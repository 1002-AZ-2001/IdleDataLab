/** Onglet Entreprise : lieu, logistique, équipe et recrutement. */
import { useState } from 'react';
import { STAFF, type Role } from '../../../content/hardware';
import { ROUTES } from '../../../content/business';
import {
  closeRoute,
  openRoute,
  routeLock,
  routesUpkeep,
  candidates,
  eur,
  fire,
  hire,
  locationDef,
  moveLock,
  moveTo,
  nextLocation,
  num,
  weeklyCosts,
  type Employee,
} from '../../../game/engine';
import { ConfirmDialog } from '../../common/ConfirmDialog';
import { Icon } from '../../common/Icon';
import { Fold, ShortList } from '../Fold';
import type { GameSession } from '../useGameSession';
import { Bourse } from './Bourse';
import { restLabel } from './format';
import { Need, Skill } from './parts';

/** Logistique et export (lot 22) : routes ouvertes, coûts et bonus de ventes. */
function Logistics({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const [closing, setClosing] = useState<string | null>(null);
  const closeDef = ROUTES.find((r) => r.id === closing);
  const upkeep = routesUpkeep(s);
  const on = ROUTES.filter((r) => s.routes.includes(r.id));
  const locked = ROUTES.filter((r) => !on.includes(r) && routeLock(s, r.id));
  const ready = ROUTES.filter((r) => !on.includes(r) && !locked.includes(r));
  const row = (r: (typeof ROUTES)[number]) => {
    const on = s.routes.includes(r.id);
    const lock = routeLock(s, r.id);
    return (
      <li key={r.id} className={`g-row g-mrow g-invest${on ? ' is-on' : ''}`}>
        <span className="g-res-text g-invest-text">
          <strong className="g-goal-title">
            {on && <Icon name="check" size={14} />}
            {r.label}
          </strong>
          <span className="g-sub">
            {r.blurb} Ventes +{Math.round(r.bonus * 100)} %{r.delay ? ` à partir de la ${r.delay}e semaine de vente` : ''} · {eur(r.setup)} · {eur(r.weekly)}/sem.
          </span>
        </span>
        {on ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => setClosing(r.id)}>
            Fermer
          </button>
        ) : lock ? (
          <span className="g-sub g-res-lock">{lock}</span>
        ) : (
          <button type="button" className="btn" disabled={readOnly || s.cash < r.setup} onClick={() => session.run((w) => openRoute(w, r.id))}>
            Ouvrir
          </button>
        )}
      </li>
    );
  };
  return (
    <section className="g-chart">
      <h3>Logistique et export</h3>
      <p className="g-sub">Exporte tes produits pour vendre plus. Les bonus des routes ouvertes s’additionnent.</p>
      {ready.length > 0 && <ul className="g-list">{ready.map(row)}</ul>}
      {on.length + locked.length > 0 && (
        <Fold className="g-others" title={restLabel(on.length, 'ouverte', locked.length)}>
          <ul className="g-list">{[...on, ...locked].map(row)}</ul>
        </Fold>
      )}
      <p className="g-sub">{upkeep ? `Logistique : ${eur(upkeep)} par semaine.` : 'Aucune route ouverte : tu vends seulement dans ton pays.'}</p>
      <ConfirmDialog
        open={closeDef !== undefined}
        title={`Fermer ${closeDef?.label ?? ''} ?`}
        text="Le bonus et l’entretien s’arrêtent. La mise en place n’est pas remboursée : rouvrir la route coûtera le prix complet."
        confirmLabel={`Fermer ${closeDef?.label ?? ''}`}
        destructive
        onConfirm={() => closing && session.run((w) => closeRoute(w, closing))}
        onClose={() => setClosing(null)}
      />
    </section>
  );
}

/** Lieu, déménagement, équipe et recrutement. */
export function Company({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const loc = locationDef(s.location);
  const next = nextLocation(s);
  const lock = next ? moveLock(s, next) : null;
  const costs = weeklyCosts(s);
  const [confirmMove, setConfirmMove] = useState(false);
  const [leaving, setLeaving] = useState<Employee | null>(null);
  const [role, setRole] = useState<Role>('ingenieur');
  const cands = candidates(s, role);
  const full = s.staff.length >= loc.seats;
  return (
    <div className="g-stack">
      <section className="g-chart">
        <h3>
          <Icon name="building" size={16} /> {loc.label}
        </h3>
        <p>{loc.blurb}</p>
        <dl className="g-mini">
          <div>
            <dt>Loyer</dt>
            <dd className="neg">{eur(loc.rent)}/sem</dd>
          </div>
          <div>
            <dt>Salaires</dt>
            <dd className="neg">{eur(costs.salaries)}/sem</dd>
          </div>
          <div>
            <dt>Postes</dt>
            <dd>
              {s.staff.length} / {loc.seats}
            </dd>
          </div>
          <div>
            <dt>Produits en parallèle</dt>
            <dd>{loc.parallel}</dd>
          </div>
          <div>
            <dt>Fabrication</dt>
            <dd>{loc.fab < 1 ? `−${Math.round((1 - loc.fab) * 100)} %` : 'prix normal'}</dd>
          </div>
        </dl>
      </section>

      {next && (
        <section className="g-chart">
          <h3>
            Prochain lieu : {next.label}
          </h3>
          <p>{next.blurb}</p>
          <Need label="Fans" have={s.fans} need={next.fans} fmt={num} />
          <Need label="Trésorerie" have={s.cash} need={next.price} fmt={eur} />
          <p className="g-sub">
            Prix {eur(next.price)} · loyer {eur(next.rent)}/sem · {next.seats} postes{next.parallel > 1 ? ` · ${next.parallel} produits en parallèle` : ''}
            {next.fab < 1 ? ` · fabrication −${Math.round((1 - next.fab) * 100)} %` : ''}
          </p>
          <div className="actions">
            <button type="button" className="btn btn-primary" data-guide="atelier" disabled={readOnly || !!lock} onClick={() => setConfirmMove(true)}>
              Déménager pour {eur(next.price)}
            </button>
            {lock && <span className="g-sub">{lock}</span>}
          </div>
        </section>
      )}

      <Logistics session={session} readOnly={readOnly} />
      <Bourse world={s} readOnly={readOnly} onRun={(cmd) => session.run(cmd)} />

      <section className="g-chart">
        <h3>
          <Icon name="users" size={16} /> Équipe{' '}
          {s.staff.length > 0 && (
            <span className="g-sub">
              · {s.staff.length} sur {loc.seats} postes · {eur(costs.salaries)}/sem
            </span>
          )}
        </h3>
        {s.staff.length === 0 ? (
          <p className="g-sub">{loc.seats ? 'Personne pour l’instant : recrute un premier talent ci-dessous.' : 'Le garage n’a pas de place : déménage dans un atelier pour recruter.'}</p>
        ) : (
          <ShortList
            items={s.staff}
            more="employés"
            render={(e) => (
              <li key={e.id}>
                <Fold
                  className="g-staff"
                  title={
                    <>
                      <span className="g-staff-text">
                        <strong>{e.name}</strong>
                        <span className="g-sub">
                          {e.role === 'chercheur' ? `Chercheur · Recherche ${e.research}` : `Ingénieur · Technique ${e.tech} · Design ${e.design}`}
                        </span>
                      </span>
                      <span className="neg g-staff-pay">{eur(e.salary)}/sem</span>
                    </>
                  }
                >
                  <button type="button" className="btn" disabled={readOnly} onClick={() => setLeaving(e)}>
                    Licencier
                  </button>
                </Fold>
              </li>
            )}
          />
        )}
        <p className="g-sub">
          Les ingénieurs renforcent tes produits, les chercheurs rapportent des points de recherche.
        </p>
      </section>

      {loc.seats > 0 && (
        <section className="g-chart">
          <h3>Candidats</h3>
          <div className="g-seg" role="group" aria-label="Rôle recherché">
            {(['ingenieur', 'chercheur'] as const).map((r) => (
              <button key={r} type="button" className="g-pill" aria-pressed={role === r} onClick={() => setRole(r)}>
                {r === 'ingenieur' ? 'Ingénieurs' : 'Chercheurs'}
              </button>
            ))}
          </div>
          {full ? (
            <p className="g-sub">Tous les postes sont pris. {next ? `Le prochain lieu en offre ${next.seats}.` : ''}</p>
          ) : (
            <ul className="g-cands">
              {cands.map((c, i) => {
                const fee = c.salary * STAFF.feeWeeks;
                return (
                  <li key={`${c.name}-${i}`} className="g-cand">
                    <strong>{c.name}</strong>
                    <Skill tech={c.tech} design={c.design} research={c.research} />
                    <span className="g-sub">
                      Salaire {eur(c.salary)}/sem · recrutement {eur(fee)}
                    </span>
                    <button type="button" className="btn" data-guide="employe" disabled={readOnly || s.cash < fee} onClick={() => session.run((w) => hire(w, i, role))}>
                      Recruter {c.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {next && (
        <ConfirmDialog
          open={confirmMove}
          title={`Déménager dans un ${next.label.toLowerCase()} ?`}
          text={`Tu paies ${eur(next.price)} maintenant, puis un loyer de ${eur(next.rent)} chaque semaine (au lieu de ${eur(loc.rent)}). On ne revient pas en arrière.`}
          confirmLabel={`Déménager pour ${eur(next.price)}`}
          onConfirm={() => {
            session.run((w) => moveTo(w, next.id));
            setConfirmMove(false);
          }}
          onClose={() => setConfirmMove(false)}
        />
      )}
      <ConfirmDialog
        open={!!leaving}
        title={`Licencier ${leaving?.name ?? ''} ?`}
        text={`${leaving?.name ?? ''} quitte l’équipe tout de suite : son salaire n’est plus payé, ses points ne s’ajoutent plus. Les frais de recrutement ne sont pas rendus.`}
        confirmLabel="Licencier"
        destructive
        onConfirm={() => {
          if (leaving) session.run((w) => fire(w, leaving.id));
          setLeaving(null);
        }}
        onClose={() => setLeaving(null)}
      />
    </div>
  );
}
