/** Onglet Journal. */
import { dateLabel, readAllNews, isNews, eur } from '../../../game/engine';
import { ShortList } from '../Fold';
import type { GameSession } from '../useGameSession';

export function Journal({ session }: { session: GameSession }) {
  const world = session.world;
  const news = world.inbox.filter(isNews).reverse();
  const entries = world.journal.slice(-60).reverse();
  return (
    <div className="g-stack">
      {news.length > 0 && <section className="g-chart">
        <h3>Actualités · {news.length}</h3>
        <button type="button" className="btn" disabled={session.role !== 'writer'} onClick={() => session.run(readAllNews)}>Tout marquer comme lu</button>
        <ShortList
          items={news}
          more="actualités"
          render={(item) => (
            <li key={item.id}>
              <details className="g-sales-history">
                <summary>{item.title}</summary>
                {item.lines.map((line, i) => <p key={i}>{line}</p>)}
              </details>
            </li>
          )}
        />
      </section>}
      <h3>Journal de l’entreprise</h3>
      <ShortList
        ordered
        className="g-journal"
        items={entries}
        limit={10}
        more="entrées"
        render={(j, i) => (
          <li key={entries.length - i}>
            <span className="muted small">{dateLabel(j.week, world.startYear)}</span> {j.text}
          </li>
        )}
      />
      <h3>Dernières écritures</h3>
      <ShortList
        className="g-list is-dense"
        items={world.ledger.slice(-16).reverse()}
        limit={6}
        more="écritures"
        render={(e) => (
          <li key={e.id} className="g-row">
            <span>
              <span className="muted small">S{e.week}</span> {e.label}
            </span>
            <span className={e.amount < 0 ? 'neg' : 'pos'}>
              {e.amount < 0 ? '−' : '+'}
              {eur(Math.abs(e.amount))}
            </span>
          </li>
        )}
      />
    </div>
  );
}
