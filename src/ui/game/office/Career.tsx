/** Onglet Carrière : jalons, investissements, chantiers et succès (lot 7). */
import { useState, type ReactNode } from 'react';
import { ACHIEVEMENTS } from '../../../content/achievements';
import {
  INVESTMENTS,
  MEGAPROJECT_SLOTS,
  MEGAPROJECTS,
  MILESTONES,
  MILESTONE_GROUPS,
  type InvestmentDef,
  type MegaprojectDef,
  type MilestoneDef,
} from '../../../content/career';
import { AUDIENCES } from '../../../content/hardware';
import { careerSummary, type EarnedAchievements } from '../../../game/achievements';
import {
  buyInvestment,
  megaprojectInstallment,
  megaprojectLock,
  megaprojectsDone,
  pauseMegaproject,
  resumeMegaproject,
  startMegaproject,
  investmentLock,
  milestoneProgress,
  shortEur,
  shortNum,
  nextMilestone,
  rewardText,
  stopInvestment,
  weeklyUpkeep,
  dateLabel,
  eur,
  locationDef,
  num,
  type GameState,
  type Result,
} from '../../../game/engine';
import { ConfirmDialog } from '../../common/ConfirmDialog';
import { Icon } from '../../common/Icon';
import { Fold, ShortList } from '../Fold';
import type { GameSession } from '../useGameSession';
import { restLabel, score1 } from './format';
import { Need, GoalBar } from './parts';

/** Valeur d'un jalon dans son unité : euros, note, pourcentage ou nombre. */
function goalValue(def: MilestoneDef, v: number): string {
  if (def.group === 'argent') return shortEur(v);
  if (def.id === 'gamme-rep-8') return score1(v / 10);
  if (def.id === 'note-8' || def.id === 'note-9') return score1(v);
  if (def.id.startsWith('part-')) return `${v} %`;
  return shortNum(v);
}

function AudienceChallenge({ world }: { world: GameState }) {
  const reached = new Set(world.products.filter(p => p.releaseWeek !== null && (p.score ?? 0) >= 7).map(p => p.audience));
  const target = 3;
  const campus = locationDef('campus');
  const done = reached.size >= target;
  const title = <h3>Défi facultatif · Nouveaux publics {done && <span className="g-tag">Réussi</span>}</h3>;
  const body = (
    <>
      <p>Obtiens au moins 7/10 auprès de trois clientèles différentes. Essaie les salons pour attirer des fans et développe tes gammes les mieux notées.</p>
      <div className="g-chips">{AUDIENCES.map(a => <span className={`g-chip${reached.has(a.id) ? ' is-done' : ''}`} key={a.id}>
        {reached.has(a.id) && <><Icon name="check" size={14} /><span className="sr-only">Objectif atteint pour </span></>}{a.label}
      </span>)}</div>
      {world.location !== campus.id && <>
        <h4>Vers le campus</h4>
        <Need label="Fans" have={world.fans} need={campus.fans} fmt={shortNum} />
        <Need label="Trésorerie" have={world.cash} need={campus.price} fmt={shortEur} />
        {world.location !== 'usine' && <p className="g-sub">Déménage d’abord à l’usine pour accéder au campus.</p>}
      </>}
    </>
  );
  return done ? <Fold className="g-chart" title={title}>{body}</Fold> : <section className="g-chart">{title}{body}</section>;
}

/** Grands chantiers (lot 36) : payés chaque semaine, effet à la fin. */
export function Megaprojects({ world: s, readOnly, onRun }: { world: GameState; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }) {
  const active = s.megaprojects.filter((m) => m.status !== 'done').length;
  const row = (d: MegaprojectDef) => {
    const m = s.megaprojects.find((x) => x.id === d.id);
    const lock = m ? null : megaprojectLock(s, d);
    const step = megaprojectInstallment(d, m?.paid ?? 0);
    return (
      <li key={d.id} className={`g-row g-mrow g-invest${m?.status === 'done' ? ' is-on' : ''}`}>
        <span className="g-res-text g-invest-text">
          <strong className="g-goal-title">
            {m?.status === 'done' && <Icon name="check" size={14} />}
            {d.label}
            {m?.status === 'paused' && <span className="g-sub"> · en pause</span>}
          </strong>
          <span className="g-sub">
            {d.blurb} · {shortEur(d.cost)} sur {d.weeks} semaines ({shortEur(step)}/sem.)
          </span>
          {m && m.status !== 'done' && (
            <>
              <GoalBar value={m.paid} target={d.cost} />
              <span className="g-sub">
                {shortEur(m.paid)} / {shortEur(d.cost)}
              </span>
            </>
          )}
        </span>
        {m?.status === 'building' ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => onRun((w) => pauseMegaproject(w, d.id))}>
            Mettre en pause
          </button>
        ) : m?.status === 'paused' ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => onRun((w) => resumeMegaproject(w, d.id))}>
            Reprendre
          </button>
        ) : m ? null : lock ? (
          <span className="g-sub g-res-lock">{lock}</span>
        ) : (
          <button type="button" className="btn" disabled={readOnly} onClick={() => onRun((w) => startMegaproject(w, d.id))}>
            Lancer le chantier
          </button>
        )}
      </li>
    );
  };
  const done = MEGAPROJECTS.filter((d) => s.megaprojects.some((m) => m.id === d.id && m.status === 'done'));
  const locked = MEGAPROJECTS.filter((d) => !s.megaprojects.some((m) => m.id === d.id) && megaprojectLock(s, d));
  const open = MEGAPROJECTS.filter((d) => !done.includes(d) && !locked.includes(d));
  return (
    <section className="g-chart">
      <h3>
        Grands chantiers <span className="g-sub">· {megaprojectsDone(s).length} sur {MEGAPROJECTS.length} terminés, {active} sur {MEGAPROJECT_SLOTS} en cours</span>
      </h3>
      <p className="g-sub">Payés chaque semaine pendant plusieurs années. S’il manque de l’argent, le chantier se met en pause, sans dette.</p>
      {open.length > 0 && <ul className="g-list">{open.map(row)}</ul>}
      {done.length + locked.length > 0 && (
        <Fold className="g-others" title={restLabel(done.length, 'terminé', locked.length)}>
          <ul className="g-list">{[...done, ...locked].map(row)}</ul>
        </Fold>
      )}
    </section>
  );
}

/** Succès de carrière (lot 41) : gardés d'une partie à l'autre, sans récompense. */
export function AchievementsGrid({ earned }: { earned: EarnedAchievements }) {
  const count = ACHIEVEMENTS.filter((a) => earned[a.id]).length;
  return (
    <Fold
      className="g-chart"
      title={
        <h3>
          Succès <span className="g-sub">· {count} sur {ACHIEVEMENTS.length}, gardés d’une partie à l’autre</span>
        </h3>
      }
    >
      <ul className="g-list g-achievements">
        {ACHIEVEMENTS.map((a) => {
          const got = earned[a.id];
          return (
            <li key={a.id} className={`g-row g-achievement${got ? ' is-done' : ''}`}>
              <span className="g-res-text">
                <strong className="g-goal-title">
                  {got && <Icon name="check" size={14} />}
                  {a.label}
                </strong>
                <span className="g-sub">{got ? `Obtenu en ${got.year} (partie), le ${new Date(got.at).toLocaleDateString('fr-FR')}.` : a.blurb}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Fold>
  );
}

/** Récapitulatif de la partie en cours (lot 41). */
export function CareerSummaryCard({ world }: { world: GameState }) {
  const r = careerSummary(world);
  const LABEL: Record<string, string> = { atelier: 'atelier', usine: 'usine', campus: 'campus' };
  return (
    <Fold className="g-chart" title={<h3>Récapitulatif de la partie</h3>}>
      {r.released === 0 ? (
        <p className="g-sub">Aucun produit sorti pour l’instant.</p>
      ) : (
        <ul className="g-list is-dense">
          <li className="g-row"><span>Premier produit</span><span>{r.firstRelease}</span></li>
          {r.best && <li className="g-row"><span>Meilleur produit</span><span>{r.best.name} · {r.best.score.toLocaleString('fr-FR')}/10 ({r.best.year})</span></li>}
          <li className="g-row"><span>Produits sortis</span><span>{num(r.released)}</span></li>
          <li className="g-row"><span>Unités vendues</span><span>{shortNum(r.units)}</span></li>
          <li className="g-row"><span>Chiffre d’affaires des produits</span><span>{shortEur(r.revenue)}</span></li>
          <li className="g-row"><span>Fans</span><span>{shortNum(r.fans)}</span></li>
          <li className="g-row"><span>Jalons atteints</span><span>{r.milestones} sur {MILESTONES.length}</span></li>
          {r.moves.map((m) => (
            <li key={m.location} className="g-row"><span>Installation : {LABEL[m.location] ?? m.location}</span><span>{m.year}</span></li>
          ))}
        </ul>
      )}
    </Fold>
  );
}

export function Career({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const [stopping, setStopping] = useState<string | null>(null);
  const next = nextMilestone(s);
  const reached = new Map(s.milestones.map((m) => [m.id, m]));
  const upkeep = weeklyUpkeep(s);
  const stopDef = INVESTMENTS.find((i) => i.id === stopping);
  const todo = MILESTONES.filter((m) => !reached.has(m.id) && m.id !== next?.def.id);
  const active = INVESTMENTS.filter((i) => s.investments.includes(i.id));
  const locked = INVESTMENTS.filter((i) => !active.includes(i) && investmentLock(s, i));
  const buyable = INVESTMENTS.filter((i) => !active.includes(i) && !locked.includes(i));
  /** Jalons d'un pli, groupés par thème ; un thème vide n'apparaît pas. */
  const byGroup = (pick: (m: MilestoneDef) => boolean, list: (ms: MilestoneDef[]) => ReactNode) => (
    <div className="g-goal-cols">
      {MILESTONE_GROUPS.map((g) => ({ g, ms: MILESTONES.filter((m) => m.group === g.id && pick(m)) }))
        .filter((x) => x.ms.length > 0)
        .map(({ g, ms }) => (
          <div key={g.id} className="g-goal-group">
            <h4>{g.label}</h4>
            {list(ms)}
          </div>
        ))}
    </div>
  );
  const doneList = (ms: MilestoneDef[]) => (
    <ul className="g-chips">
      {ms.map((m) => {
        const got = reached.get(m.id)!;
        const when = `${dateLabel(got.week, s.startYear)}${got.retro ? ' (avant la 0.16)' : ''}`;
        return (
          <li key={m.id} className="g-chip is-done" title={`${m.blurb} Atteint : ${when}.`}>
            <Icon name="check" size={13} />
            {m.label}
            <span className="sr-only">, atteint {when}</span>
          </li>
        );
      })}
    </ul>
  );
  const todoList = (ms: MilestoneDef[]) => (
    <ul className="g-list g-goal-todo">
      {ms.map((m) => {
        const p = milestoneProgress(s, m.id);
        const tip = `${m.blurb}${rewardText(m) ? ` ${rewardText(m)}.` : ''}`;
        return (
          <li key={m.id} className="g-row g-goal" title={tip}>
            <strong className="g-goal-title">{m.label}</strong>
            <GoalBar value={p.value} target={p.target} />
            <span className="g-sub g-goal-num">
              {goalValue(m, p.value)} / {goalValue(m, p.target)}
            </span>
            <span className="sr-only">{tip}</span>
          </li>
        );
      })}
    </ul>
  );
  const investRow = (i: InvestmentDef) => {
    const on = s.investments.includes(i.id);
    const lock = investmentLock(s, i);
    return (
      <li key={i.id} className={`g-row g-mrow g-invest${on ? ' is-on' : ''}`}>
        <span className="g-res-text g-invest-text">
          <strong className="g-goal-title">
            {on && <Icon name="check" size={14} />}
            {i.label}
          </strong>
          <span className="g-sub">
            {i.blurb} · {eur(i.price)} · {eur(i.upkeep)}/sem.
          </span>
        </span>
        {on ? (
          <button type="button" className="btn" disabled={readOnly} onClick={() => setStopping(i.id)}>
            Arrêter
          </button>
        ) : lock ? (
          <span className="g-sub g-res-lock">{lock}</span>
        ) : (
          <button type="button" className="btn" disabled={readOnly || s.cash < i.price} onClick={() => session.run((w) => buyInvestment(w, i.id))}>
            Investir
          </button>
        )}
      </li>
    );
  };
  return (
    <div className="g-stack">
      <AudienceChallenge world={s} />
      <section className="g-chart">
        <h3>
          Jalons <span className="g-sub">· {s.milestones.length} sur {MILESTONES.length} atteints, chacun rapporte une petite récompense</span>
        </h3>
        {next && (
          <div className="g-goal g-goal-next" aria-label="Prochain jalon">
            <span className="g-res-text">
              <strong>Prochain : {next.def.label}</strong>
              <span className="g-sub">
                {next.def.blurb} {rewardText(next.def) && `Récompense : ${rewardText(next.def)}.`}
              </span>
            </span>
            <GoalBar value={next.value} target={next.target} />
            <span className="g-sub g-goal-num">
              {goalValue(next.def, next.value)} / {goalValue(next.def, next.target)}
            </span>
          </div>
        )}
        {todo.length > 0 && (
          <Fold className="g-others" title={`${todo.length} autre${todo.length > 1 ? 's' : ''} à atteindre`}>
            {byGroup((m) => todo.includes(m), todoList)}
          </Fold>
        )}
        {reached.size > 0 && (
          <Fold className="g-others" title={`${reached.size} atteint${reached.size > 1 ? 's' : ''}`}>
            {byGroup((m) => reached.has(m.id), doneList)}
          </Fold>
        )}
      </section>

      <section className="g-chart">
        <h3>Investissements</h3>
        <p className="g-sub">Un bonus permanent, contre un entretien chaque semaine.</p>
        {buyable.length ? (
          <ShortList items={buyable} limit={3} more="investissements" render={investRow} />
        ) : (
          locked.length > 0 && <p className="g-sub">Rien à acheter pour l’instant.</p>
        )}
        {active.length + locked.length > 0 && (
          <Fold className="g-others" title={restLabel(active.length, 'actif', locked.length)}>
            <ul className="g-list">{[...active, ...locked].map(investRow)}</ul>
          </Fold>
        )}
        <p className="g-sub">{upkeep ? `Entretien total : ${eur(upkeep)} par semaine.` : 'Aucun investissement actif.'}</p>
      </section>

      <Megaprojects world={s} readOnly={readOnly} onRun={(cmd) => session.run(cmd)} />

      <AchievementsGrid earned={session.achievements} />

      <CareerSummaryCard world={s} />

      <ConfirmDialog
        open={stopDef !== undefined}
        title={`Arrêter ${stopDef?.label ?? ''} ?`}
        text="Le bonus et l’entretien s’arrêtent. Le prix payé n’est pas remboursé : le reprendre plus tard coûtera le prix complet."
        confirmLabel={`Arrêter ${stopDef?.label ?? ''}`}
        destructive
        onConfirm={() => stopping && session.run((w) => stopInvestment(w, stopping))}
        onClose={() => setStopping(null)}
      />
    </div>
  );
}
