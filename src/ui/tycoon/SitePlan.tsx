/**
 * Plan 2D de la salle : deux circuits, leurs baies, les machines et leurs réservations.
 * Fonctionne sans WebGL et au clavier : chaque machine est un bouton.
 */
import { EQUIPMENT, RACK_PRICE, SLOTS, type EquipKind } from '../../content/tycoon';
import { eur, freeUnits, projectDef, rackReady, usedU, type Equipment, type Reservation, type TycoonState } from '../../tycoon/engine';
import { Icon, type IconName } from '../career/Icon';

export const KIND_ICON: Record<EquipKind, IconName> = { host: 'server', nas: 'disk', copy: 'box' };

/** Couleur d'une réservation : un projet a sa teinte, les abonnés sont en vert. */
export function ownerTone(r: Reservation): string {
  if (r.owner.kind === 'sub') return 'sub';
  return `p-${r.owner.id}`;
}

export function ownerLabel(s: TycoonState, r: Reservation): string {
  if (r.owner.kind === 'project') return projectDef(r.owner.id).title;
  return s.subscribers.find((x) => x.id === r.owner.id)?.name ?? 'Abonné';
}

interface Props {
  world: TycoonState;
  selected: string | null;
  onSelect(id: string | null): void;
  onBuyRack(): void;
  /** Aperçu de coupure du circuit A. */
  cut: boolean;
  cutNote: string | null;
  readOnly: boolean;
}

function Unit({ world, e }: { world: TycoonState; e: Equipment }) {
  const def = EQUIPMENT[e.kind];
  const res = world.reservations.filter((r) => r.equipId === e.id);
  const cells: { tone: string; title: string }[] = [];
  for (const r of res) for (let i = 0; i < r.units; i++) cells.push({ tone: ownerTone(r), title: ownerLabel(world, r) });
  while (cells.length < def.capacity) cells.push({ tone: 'free', title: 'Libre' });
  return (
    <span className="cap" aria-hidden="true">
      {cells.map((c, i) => (
        <i key={i} className={`cap-cell tone-${c.tone}`} title={c.title} />
      ))}
    </span>
  );
}

export function SitePlan({ world, selected, onSelect, onBuyRack, cut, cutNote, readOnly }: Props) {
  return (
    <div className="plan" role="group" aria-label="Plan de la salle">
      {SLOTS.map((slot) => {
        const rack = rackReady(world, slot.id);
        const here = world.equipment.filter((e) => e.slot === slot.id);
        const incoming = world.equipment.filter((e) => e.moveTo === slot.id);
        const free = slot.units - usedU(world, slot.id);
        const down = cut && slot.circuit === 'A';
        return (
          <section key={slot.id} className={`circuit${down ? ' is-cut' : ''}`} aria-labelledby={`circuit-${slot.id}`}>
            <header className="circuit-head">
              <span className={`breaker${down ? ' off' : ''}`} aria-hidden="true">
                <Icon name="bolt" size={16} />
              </span>
              <div>
                <h3 id={`circuit-${slot.id}`}>Circuit {slot.circuit}</h3>
                <p className="muted small">
                  {down ? 'Disjoncteur coupé (essai)' : rack === 'none' ? 'Emplacement libre, alimentable' : rack === 'ordered' ? 'Baie commandée' : `Baie ${slot.units}U · ${free}U libres`}
                </p>
              </div>
            </header>

            {rack === 'none' ? (
              <div className="rack rack-empty">
                <p>Pas encore de baie sur ce circuit.</p>
                <button type="button" className="btn" onClick={onBuyRack} disabled={readOnly || world.cash < RACK_PRICE}>
                  Commander une baie
                  <small>{eur(RACK_PRICE)} · 1 semaine de chantier</small>
                </button>
              </div>
            ) : (
              <ol className={`rack${rack === 'ordered' ? ' rack-ordered' : ''}`} style={{ ['--u' as string]: slot.units }} aria-label={`Baie du circuit ${slot.circuit}`}>
                {[...here, ...incoming].map((e) => {
                  const def = EQUIPMENT[e.kind];
                  const arriving = e.moveTo === slot.id;
                  const leaving = e.slot === slot.id && e.moveTo;
                  const state = arriving ? `arrive du circuit ${SLOTS.find((x) => x.id === e.slot)!.circuit}` : leaving ? `part vers ${SLOTS.find((x) => x.id === e.moveTo)!.circuit}` : e.status === 'ordered' ? 'commandé' : 'en service';
                  const free = freeUnits(world, e);
                  return (
                    <li key={`${e.id}-${arriving ? 'in' : 'here'}`} style={{ ['--h' as string]: def.u }}>
                      <button
                        type="button"
                        className={`machine kind-${e.kind}${e.status === 'ordered' || arriving ? ' ghost' : ''}${selected === e.id ? ' selected' : ''}`}
                        aria-pressed={selected === e.id}
                        onClick={() => onSelect(selected === e.id ? null : e.id)}
                      >
                        <Icon name={KIND_ICON[e.kind]} size={18} />
                        <span className="machine-name">{e.label}</span>
                        <span className="machine-state">{state}</span>
                        <Unit world={world} e={e} />
                        <span className="sr-only">
                          {def.name}, {free} {free > 1 ? def.unit : def.unitOne} libre{free > 1 ? 's' : ''} sur {def.capacity}.
                        </span>
                      </button>
                    </li>
                  );
                })}
                {free > 0 && (
                  <li className="rack-free" style={{ ['--h' as string]: free }} aria-label={`${free}U libres`}>
                    <span>{free}U libres</span>
                  </li>
                )}
              </ol>
            )}
            {cut && slot.circuit === 'B' && cutNote && (
              <p className="takeover" role="status">
                <Icon name="forward" size={16} /> {cutNote}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
