/** Onglet Marché : parts, concurrents et rachats (lot 6). */
import { useState } from 'react';
import { ARCHS, CATEGORIES } from '../../../content/hardware';
import type { Logo } from '../../../content/logos';
import { COMPANIES } from '../../../content/rivals';
import {
  announcedRivals,
  archDef,
  marketShareAt,
  marketTrend,
  companyDef,
  acquire,
  acquireLock,
  acquirePrice,
  calYear,
  companyShares,
  dateLabel,
  eur,
  linesFor,
  logoOf,
  releasedRivals,
  activeEvents,
  eventEffect,
} from '../../../game/engine';
import { ConfirmDialog } from '../../common/ConfirmDialog';
import { CompanyLogo, RivalLogo } from '../../common/Logo';
import { ShortList } from '../Fold';
import { Platforms } from '../Platforms';
import type { GameSession } from '../useGameSession';
import { score1, weeklyAverage, yearAt } from './format';

/** Concurrents rachetables (lot 16) : prix, raison d'un refus, confirmation. */
function Acquisitions({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const year = calYear(s);
  const [target, setTarget] = useState<string | null>(null);
  const active = COMPANIES.filter((c) => c.from <= year && (c.to === null || year <= c.to));
  const owned = new Set(s.subsidiaries.map((x) => x.company));
  const t = target ? COMPANIES.find((c) => c.id === target)! : null;
  return (
    <section className="g-chart">
      <h3>Concurrents</h3>
      <p className="g-sub">Dès l’usine, rachète un concurrent : il garde sa marque et ses modèles, ne te fait plus concurrence et te reverse 30 % de ses ventes chaque semaine.</p>
      <ul className="g-list">
        {active.map((c) => {
          if (owned.has(c.id)) {
            const since = yearAt(s, s.subsidiaries.find((x) => x.company === c.id)!.week);
            return (
              <li key={c.id} className="g-row">
                <span>
                  <RivalLogo company={c.id} />
                  <strong>{c.label}</strong>
                  <span className="g-sub"> · Ta filiale depuis {since}</span>
                </span>
              </li>
            );
          }
          const lock = acquireLock(s, c.id);
          const price = acquirePrice(s, c.id);
          return (
            <li key={c.id} className="g-row g-acq">
              <span>
                <RivalLogo company={c.id} />
                <strong>{c.label}</strong>
                {lock && <span className="g-sub"> · {lock}</span>}
              </span>
              <button type="button" className="btn" disabled={readOnly || lock !== null} onClick={() => setTarget(c.id)}>
                Racheter · {eur(price)}
              </button>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={t !== null}
        logo={t && <RivalLogo company={t.id} size={32} />}
        title={`Racheter ${t?.label ?? ''} ?`}
        text={t ? `Racheter ${t.label} pour ${eur(acquirePrice(s, t.id))} ? Elle te reversera environ ${eur(weeklyAverage(s, t.id))} par semaine.` : ''}
        confirmLabel={`Racheter ${t?.label ?? ''}`}
        onConfirm={() => target && session.run((w) => acquire(w, target))}
        onClose={() => setTarget(null)}
      />
    </section>
  );
}

/** Parts de marché des 12 dernières semaines ; un message quand personne n'a encore vendu (lot 34). */
export function MarketShares({ shares, logo }: { shares: { id: string; label: string; share: number }[]; logo: Logo }) {
  if (shares.every((x) => x.share === 0)) return <p className="g-sub">Aucune vente connue sur les 12 dernières semaines.</p>;
  const top = Math.max(0.0001, ...shares.map((x) => x.share));
  return (
    <ul className="g-shares">
      {shares.map((x) => (
        <li key={x.id} className={`g-share${x.id === 'toi' ? ' is-me' : ''}`}>
          <span className="g-share-name">
            {x.id === 'toi' ? <CompanyLogo logo={logo} name={x.label} size={20} /> : <RivalLogo company={x.id} />}
            {x.label}
          </span>
          <span className="g-share-bar" aria-hidden="true">
            <span style={{ width: `${(x.share / top) * 100}%` }} />
          </span>
          <span className="g-share-pct">{(x.share * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</span>
        </li>
      ))}
    </ul>
  );
}

export function Market({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const shares = companyShares(s).slice(0, 8);
  const soon = announcedRivals(s);
  const recent = releasedRivals(s).slice(0, 10);
  // Les mieux notées d'abord ; sans réputation, en dernier.
  const lines = linesFor(s)
    .filter((l) => l.count > 1 || l.reputation !== null)
    .sort((a, b) => (b.reputation ?? -1) - (a.reputation ?? -1));
  const events = activeEvents(s);
  return (
    <div className="g-stack">
      <p className="g-sub">
        Les concurrents sortent leurs produits sur les mêmes architectures que toi. Un produit concurrent en vente prend une part de tes ventes, plus fort s’il est mieux noté. Les sorties sont annoncées 4 semaines avant.
      </p>

      <section className="g-chart">
        <h3>Conjoncture</h3>
        {events.length ? (
          <ul className="g-lines">
            {events.map((e) => (
              <li key={e.id}>
                <strong>{e.title}</strong> · {eventEffect(e)} · {e.end - s.week} semaine{e.end - s.week > 1 ? 's' : ''} restante{e.end - s.week > 1 ? 's' : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p className="g-sub">Marché calme.</p>
        )}
      </section>

      <Platforms world={s} readOnly={readOnly} onRun={(cmd) => session.run(cmd)} />

      <section className="g-chart">
        <h3>Marchés de l’année</h3>
        <p className="g-sub">Part de chaque produit dans le marché total cette année. Chaque marché monte, atteint un pic, puis peut décliner.</p>
        {CATEGORIES.map((c) => {
          const list = ARCHS.filter((a) => a.category === c.id && a.year <= calYear(s));
          if (!list.length) return null;
          const best = Math.max(...ARCHS.map((a) => marketShareAt(s, a.id)), 0.01);
          return (
            <div key={c.id} className="g-cat">
              <h4 className="g-cat-title">{c.label}</h4>
              <ul className="g-shares">
                {list.map((a) => {
                  const sh = marketShareAt(s, a.id);
                  const tr = marketTrend(s, a.id);
                  return (
                    <li key={a.id} className="g-share">
                      <span className="g-share-name">{a.label}</span>
                      <span className="g-share-bar" aria-hidden="true">
                        <span style={{ width: `${(sh / best) * 100}%` }} />
                      </span>
                      <span className="g-share-pct" title={tr === 'up' ? 'En croissance' : tr === 'down' ? 'En déclin' : 'Stable'}>
                        {(sh * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % {tr === 'up' ? '↗' : tr === 'down' ? '↘' : '→'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="g-chart">
        <h3>Parts du marché</h3>
        <p className="g-sub">Ventes entre les marques connues, toutes architectures, sur les 12 dernières semaines.</p>
        <MarketShares shares={shares} logo={logoOf(s)} />
      </section>

      <Acquisitions session={session} readOnly={readOnly} />

      <section className="g-chart">
        <h3>Annoncés</h3>
        {soon.length === 0 ? (
          <p className="g-sub">Aucune sortie annoncée pour l’instant.</p>
        ) : (
          <ul className="g-list">
            {soon.map((r) => (
              <li key={r.id} className="g-row g-mrow">
                <RivalLogo company={r.company} size={28} />
                <span className="g-res-text">
                  <strong>{r.name}</strong>
                  <span className="g-sub">
                    {companyDef(r.company).label} · {archDef(r.arch).label}
                  </span>
                </span>
                <span className="g-sub">{dateLabel(r.week, s.startYear)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="g-chart">
        <h3>Dernières sorties</h3>
        {recent.length === 0 ? (
          <p className="g-sub">Aucune sortie concurrente pour l’instant.</p>
        ) : (
          <ShortList
            items={recent}
            more="sorties"
            render={(r) => (
              <li key={r.id} className="g-row g-mrow">
                <RivalLogo company={r.company} size={28} />
                <span className="g-res-text">
                  <strong>{r.name}</strong>
                  <span className="g-sub">
                    {companyDef(r.company).label} · {archDef(r.arch).label} · {dateLabel(r.week, s.startYear)}
                  </span>
                </span>
                <strong className={r.score >= 8 ? 'neg' : ''}>{score1(r.score)}/10</strong>
              </li>
            )}
          />
        )}
      </section>

      <section className="g-chart">
        <h3>
          Tes gammes {lines.length > 5 && <span className="g-sub">· les mieux notées d’abord</span>}
        </h3>
        {lines.length === 0 ? (
          <p className="g-sub">Pas encore de gamme. À la création d’un produit, choisis une gamme existante pour lui faire profiter de la réputation des précédents.</p>
        ) : (
          <ShortList
            items={lines}
            more="gammes"
            render={(l) => (
              <li key={l.line} className="g-row g-mrow">
                <span className="g-res-text">
                  <strong>{l.line}</strong>
                  <span className="g-sub">
                    {archDef(l.arch).label} · {l.count} produit{l.count > 1 ? 's' : ''}
                  </span>
                </span>
                <strong>{l.reputation === null ? '—' : `${score1(l.reputation)}/10`}</strong>
              </li>
            )}
          />
        )}
      </section>
    </div>
  );
}
