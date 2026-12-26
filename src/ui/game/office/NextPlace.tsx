/** Carte « Prochain lieu » : conditions, déménagement, tournée et jalons proches (lot 51). */
import { useState } from 'react';
import { TOUR } from '../../../content/business';
import { eur, fanMilestones, locationDef, moveLock, moveTo, nextLocation, num, shortEur, startTour, tourLock, tourOffer } from '../../../game/engine';
import { ConfirmDialog } from '../../common/ConfirmDialog';
import type { GameSession } from '../useGameSession';
import { goalValue } from './format';
import { Need } from './parts';

/** Payer une tournée pour gagner des fans, à l'atelier. */
function Tour({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const offer = tourOffer(s);
  const lock = tourLock(s);
  return (
    <>
      <h4>Tournée de présentation</h4>
      <p className="g-sub">Un camion présente ton produit le mieux noté de ville en ville. Une seule tournée par produit, {TOUR.every} semaines entre deux départs.</p>
      <div className="actions">
        {offer && (
          <button type="button" className="btn" disabled={readOnly || !!lock} onClick={() => session.run((w) => startTour(w))}>
            Envoyer « {offer.product.name} » en tournée · {shortEur(offer.cost)} · +{num(offer.fans)} fans
          </button>
        )}
        {lock && <span className="g-sub">{lock}</span>}
      </div>
    </>
  );
}

export function NextPlace({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const [confirm, setConfirm] = useState(false);
  const next = nextLocation(s);
  if (!next) return null;
  const lock = moveLock(s, next);
  const near = s.fans < next.fans ? fanMilestones(s) : [];
  return (
    <section className="g-chart">
      <h3>Prochain lieu : {next.label}</h3>
      <p>{next.blurb}</p>
      <Need label="Fans" have={s.fans} need={next.fans} fmt={num} />
      <Need label="Trésorerie" have={s.cash} need={next.price} fmt={eur} />
      <p className="g-sub">
        Prix {eur(next.price)} · loyer {eur(next.rent)}/sem · {next.seats} postes{next.parallel > 1 ? ` · ${next.parallel} produits en parallèle` : ''}
        {next.fab < 1 ? ` · fabrication −${Math.round((1 - next.fab) * 100)} %` : ''}
      </p>
      <div className="actions">
        <button type="button" className="btn btn-primary" data-guide="atelier" disabled={readOnly || !!lock} onClick={() => setConfirm(true)}>
          Déménager pour {eur(next.price)}
        </button>
        {lock && <span className="g-sub">{lock}</span>}
      </div>
      {s.location === TOUR.location && s.fans < next.fans && <Tour session={session} readOnly={readOnly} />}
      {near.length > 0 && (
        <>
          <h4>Jalons proches qui rapportent des fans</h4>
          <ul className="g-list g-near">
            {near.map(({ def, value, target }) => (
              <li key={def.id} className="g-row">
                <span className="g-res-text">
                  <strong>{def.label}</strong>
                  <span className="g-sub">
                    {def.blurb} {target > 1 && `${goalValue(def, value)} / ${goalValue(def, target)}`}
                  </span>
                </span>
                <span className="g-sub">+{num(def.reward.fans ?? 0)} fans</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <ConfirmDialog
        open={confirm}
        title={`Déménager ${next.id === 'campus' ? 'au ' : 'à l’'}${next.label.toLowerCase()} ?`}
        text={`Tu paies ${eur(next.price)} maintenant, puis un loyer de ${eur(next.rent)} chaque semaine (au lieu de ${eur(locationDef(s.location).rent)}). On ne revient pas en arrière.`}
        confirmLabel={`Déménager pour ${eur(next.price)}`}
        onConfirm={() => {
          session.run((w) => moveTo(w, next.id));
          setConfirm(false);
        }}
        onClose={() => setConfirm(false)}
      />
    </section>
  );
}
