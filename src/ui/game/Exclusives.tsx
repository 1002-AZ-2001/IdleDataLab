import { EXCLUSIVE } from '../../content/exclusives';
import { WEEKS_PER_YEAR } from '../../content/hardware';
import type { PlatformId } from '../../content/platforms';
import { dateLabel, passExclusive, shortEur, signExclusive, signLock, type Exclusive, type GameState, type Result } from '../../game/engine';
import { boostRange, currentExclusive, scoreBoost, studioDef, yearlyMargin } from '../../game/exclusives';
import { platformDef } from '../../game/platforms';
import { Fold } from './Fold';

const note = (x: number) => `${x.toLocaleString('fr-FR')}/10`;
const pct = (x: number) => (100 * x).toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Estimation à deux chiffres significatifs : la fourchette ne prétend pas être exacte. */
export function roughEur(cents: number): string {
  return shortEur(Number((cents / 100).toPrecision(2)) * 100);
}

/** « 35 à 160 M€ » : l'unité n'est écrite qu'une fois quand elle est la même. */
function range(low: number, high: number): string {
  const [a, b] = [roughEur(low), roughEur(high)];
  const unit = a.split(/\s/).at(-1)!;
  return `${b.split(/\s/).at(-1) === unit ? a.slice(0, -unit.length).trimEnd() : a} à ${b}`;
}

function Stars({ count }: { count: number }) {
  return (
    <>
      <span className="g-stars" aria-hidden="true">
        {'★'.repeat(count)}
        {'☆'.repeat(5 - count)}
      </span>
      <span className="sr-only">
        {count} étoile{count > 1 ? 's' : ''} sur 5
      </span>
    </>
  );
}

/** Lot 46 : offre d'un studio, exclusivité en cours et bilans d'une plateforme. */
export function ExclusivePanel({ world, platform, readOnly, onRun }: { world: GameState; platform: PlatformId; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }) {
  const offer = world.exclusiveOffers[platform];
  const current = currentExclusive(world, platform);
  const past = world.exclusives.filter((x) => x.platform === platform && x !== current).reverse();
  if (!offer && !current && !past.length) return null;
  return (
    <div className="g-exclu">
      {offer && <Offer world={world} platform={platform} readOnly={readOnly} onRun={onRun} />}
      {current && <Current world={world} deal={current} />}
      {past.length > 0 && (
        <Fold
          title={
            <>
              Tes exclusivités <span className="g-sub">{past.length}</span>
            </>
          }
        >
          <ul className="g-list is-dense">
            {past.map((x) => {
              const net = x.gain - x.price;
              return (
                <li key={x.id} className="g-row">
                  <span>
                    {x.title} <span className="g-sub">· {note(x.score ?? 0)} · {shortEur(x.price)}</span>
                  </span>{' '}
                  <strong className={net >= 0 ? 'pos' : 'neg'}>
                    {net >= 0 ? 'gagné' : 'perdu'} {roughEur(Math.abs(net))}
                  </strong>
                </li>
              );
            })}
          </ul>
        </Fold>
      )}
    </div>
  );
}

function Offer({ world, platform, readOnly, onRun }: { world: GameState; platform: PlatformId; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }) {
  const offer = world.exclusiveOffers[platform]!;
  const studio = studioDef(offer.studio);
  const lock = signLock(world, platform);
  const left = offer.week + EXCLUSIVE.offerWeeks - world.week;
  const years = EXCLUSIVE.weeks / WEEKS_PER_YEAR;
  const base = yearlyMargin(world, platform) * years;
  const { low, high } = boostRange(studio.stars);
  return (
    <section className="g-offer" aria-label={`Offre d’exclusivité : ${offer.title}`}>
      <p className="g-kicker">
        Offre d’exclusivité · encore {left} semaine{left > 1 ? 's' : ''}
      </p>
      <h5>{offer.title}</h5>
      <p>
        {studio.name} <Stars count={studio.stars} />
      </p>
      <p className="g-sub">
        Sort {EXCLUSIVE.delay / 4} mois après la signature, exclusif {years} ans. Avec tes ventes actuelles, rapporterait {range(base * low, base * high)}. Plus si tu sors un nouvel appareil d’ici là.
      </p>
      <div className="g-actions">
        <button type="button" className="btn btn-primary" disabled={readOnly || lock !== null} onClick={() => onRun((w) => signExclusive(w, platform, offer.id))}>
          Signer · {shortEur(offer.price)}
        </button>{' '}
        <button type="button" className="btn" disabled={readOnly} onClick={() => onRun((w) => passExclusive(w, platform, offer.id))}>
          Laisser passer
        </button>
      </div>
      {lock && <p className="g-sub">{lock}</p>}
    </section>
  );
}

function Current({ world, deal: x }: { world: GameState; deal: Exclusive }) {
  return (
    <section className="g-offer" aria-label={`Exclusivité : ${x.title}`}>
      <p className="g-kicker">Ton exclusivité</p>
      <h5>
        {x.title}
        {x.score !== null && ` · ${note(x.score)}`}
      </h5>
      {x.score === null ? (
        <p className="g-sub">
          {studioDef(x.studio).name} · sort en {dateLabel(x.releaseWeek, world.startYear)}. Sa note sera connue à la sortie.
        </p>
      ) : (
        <>
          <p>
            Ventes de tes {platformDef(x.platform).helps} <strong className="pos">+{pct(scoreBoost(x.score))} %</strong> jusqu’en {dateLabel(x.endWeek, world.startYear)}
          </p>
          <p className="g-sub">
            A rapporté {roughEur(x.gain)} sur {shortEur(x.price)} payés.
          </p>
        </>
      )}
    </section>
  );
}
