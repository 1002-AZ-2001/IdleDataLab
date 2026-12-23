import { WEEKS_PER_YEAR } from '../../content/hardware';
import { FEES, PLATFORM, PLATFORMS, type PlatformDef, type PlatformFee } from '../../content/platforms';
import { platformFeeLock, setPlatformFee, shortNum, type GameState, type Result } from '../../game/engine';
import { ExclusivePanel, roughEur } from './Exclusives';
import { Fold } from './Fold';
import { catalogueTarget, platformBase, weeklyCommission } from '../../game/platforms';

type Run = (cmd: (w: GameState) => Result) => void;

/** Lot 44 : plateformes. Une commission basse fait grandir le catalogue, une haute rapporte tout de suite. */
export function Platforms({ world, readOnly, onRun }: { world: GameState; readOnly: boolean; onRun: Run }) {
  const open = PLATFORMS.filter((d) => world.platforms[d.id].openWeek !== null);
  const closed = PLATFORMS.filter((d) => world.platforms[d.id].openWeek === null);
  return (
    <section className="g-chart">
      <h3>Plateformes</h3>
      <p className="g-sub">
        D’autres studios vendent leurs jeux et applications à tes clients, et tu touches une commission. Basse, elle attire les studios : le catalogue grandit et tes appareils se vendent mieux. Haute, elle rapporte vite, mais le catalogue recule.
      </p>
      {open.map((d) => (
        <PlatformCard key={d.id} def={d} alone={open.length === 1} world={world} readOnly={readOnly} onRun={onRun} />
      ))}
      {closed.length > 0 && (
        <ul className="g-lines">
          {closed.map((d) => (
            <li key={d.id}>
              <strong>{d.label}</strong> · ouvre {d.need}.
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PlatformCard({ def, alone, world, readOnly, onRun }: { def: PlatformDef; alone: boolean; world: GameState; readOnly: boolean; onRun: Run }) {
  const p = world.platforms[def.id];
  const base = platformBase(world, def.id);
  const target = catalogueTarget(def, base, p.fee);
  const now = Math.round(p.catalogue);
  const goal = Math.round(target);
  const trend = now === goal ? 'stable' : `${goal > now ? 'monte' : 'baisse'} vers ${goal}`;
  const lock = platformFeeLock(world, def.id);
  const yearly = (catalogue: number, fee: PlatformFee) => roughEur(weeklyCommission(base, catalogue, fee) * WEEKS_PER_YEAR);
  const sales = (PLATFORM.sales * p.catalogue).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return (
    <Fold
      className="g-platform"
      open={alone}
      title={
        <span className="g-pf">
          <span className="g-pf-name">
            <h4>{def.label}</h4> {world.exclusiveOffers[def.id] && <span className="g-tag g-tag-offer">Offre</span>}
          </span>{' '}
          <span className="g-pf-facts">
            <span>{p.fee} %</span>{' '}
            <span>
              catalogue {now} {now === goal ? '→' : goal > now ? '↗' : '↘'}
            </span>{' '}
            <strong>{yearly(p.catalogue, p.fee)}/an</strong>
          </span>
        </span>
      }
    >
      <div className="g-platform-body">
        {/* En tête : une offre est limitée dans le temps, la commission ne l'est pas. */}
        <ExclusivePanel world={world} platform={def.id} readOnly={readOnly} onRun={onRun} />
        <div className="g-row">
          <span>Clients sur 3 ans</span>
          <strong>{shortNum(base)}</strong>
        </div>
        <div className="g-row">
          <span>Catalogue</span>
          <span>
            <strong>{now}/100</strong> <span className="g-sub">· {trend}</span>
          </span>
        </div>
        <span className="g-share-bar g-goal-bar" role="progressbar" aria-label={`Catalogue ${def.label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={now}>
          <span style={{ width: `${p.catalogue}%` }} />
        </span>
        <dl className="g-platform-facts">
          <div>
            <dt>Ventes de tes {def.helps}</dt>
            <dd className="pos">+{sales} %</dd>
          </div>
          <div>
            <dt>Commissions au rythme actuel</dt>
            <dd>{yearly(p.catalogue, p.fee)}/an</dd>
          </div>
        </dl>
        <div className="g-platform-fees" role="group" aria-label={`Commission de la plateforme ${def.label}`}>
          {FEES.map((fee) => {
            const t = catalogueTarget(def, base, fee);
            return (
              <button key={fee} type="button" className="g-platform-fee" aria-pressed={p.fee === fee} disabled={readOnly || lock !== null} onClick={() => p.fee !== fee && onRun((w) => setPlatformFee(w, def.id, fee))}>
                <strong>{fee} %</strong> <span>catalogue {Math.round(t)}</span> <span>{yearly(p.catalogue, fee)} d’abord</span> <span>{yearly(t, fee)} ensuite</span>
              </button>
            );
          })}
        </div>
        <p className="g-sub">{lock ?? 'Commissions par an, avec tes clients actuels : d’abord avec le catalogue du moment, ensuite avec le catalogue visé. Un an d’attente entre deux changements.'}</p>
      </div>
    </Fold>
  );
}
