import { BOURSE } from '../../../content/finance';
import {
  buyBack,
  buyBackCost,
  capitalisation,
  goPublic,
  ipoLock,
  raiseCapital,
  raiseLock,
  revenue12,
  shortEur,
  type GameState,
  type Result,
} from '../../../game/engine';
import { GoalBar } from './parts';

/** Bourse (lot 40) : entrée, objectif annuel des actionnaires, levées et rachats. */
export function Bourse({ world: s, readOnly, onRun }: { world: GameState; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }) {
  const b = s.bourse;
  const revenue = revenue12(s);
  const points = (p: number) => `${(p / 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} points`;
  if (!b?.listed) {
    const lock = ipoLock(s);
    return (
      <section className="g-chart">
        <h3>Bourse</h3>
        {b ? (
          <p className="g-sub">Tu as racheté toutes tes actions : l’entreprise n’est plus cotée.</p>
        ) : (
          <>
            <p className="g-sub">
              Vends {BOURSE.ipoShare} % du capital pour lever des fonds tout de suite. En échange, les actionnaires attendent +{Math.round(BOURSE.growth * 100)} % de chiffre d’affaires chaque année.
            </p>
            {lock ? (
              <p className="g-sub g-res-lock">{lock}</p>
            ) : (
              <button type="button" className="btn btn-primary" disabled={readOnly} onClick={() => onRun((w) => goPublic(w))}>
                Entrer en bourse · {shortEur(Math.round((capitalisation(s, BOURSE.startPrice) * BOURSE.ipoShare) / 100))}
              </button>
            )}
          </>
        )}
      </section>
    );
  }
  const raise = raiseLock(s);
  const partial = Math.min(10, 100 - b.stake);
  return (
    <section className="g-chart">
      <h3>
        Bourse <span className="g-sub">· tu détiens {b.stake} % · cours {points(b.price)}</span>
      </h3>
      <p className="g-sub">
        Objectif de l’année : {shortEur(b.target)} de chiffre d’affaires sur 12 mois ({shortEur(revenue)} aujourd’hui).
      </p>
      <GoalBar value={revenue} target={b.target} />
      {b.history.length > 0 && (
        <ul className="g-list is-dense">
          {b.history.slice(-5).reverse().map((h) => (
            <li key={h.year} className="g-row">
              <span>{h.year} : {h.met ? 'objectif atteint' : 'objectif raté'}</span>
              <span className={h.met ? 'pos' : 'neg'}>{points(h.price)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="g-actions">
        <button type="button" className="btn" disabled={readOnly || raise !== null} onClick={() => onRun((w) => raiseCapital(w))}>
          Lever {BOURSE.raiseShare} % · {shortEur(Math.round((capitalisation(s, b.price) * BOURSE.raiseShare) / 100))}
        </button>
        <button type="button" className="btn" disabled={readOnly || s.cash < buyBackCost(s, partial)} onClick={() => onRun((w) => buyBack(w, partial))}>
          Racheter {partial} % · {shortEur(buyBackCost(s, partial))}
        </button>
        <button type="button" className="btn" disabled={readOnly || s.cash < buyBackCost(s, 100 - b.stake)} onClick={() => onRun((w) => buyBack(w, 100 - b.stake))}>
          Tout racheter · {shortEur(buyBackCost(s, 100 - b.stake))}
        </button>
      </div>
      {raise && <p className="g-sub">{raise}</p>}
    </section>
  );
}
