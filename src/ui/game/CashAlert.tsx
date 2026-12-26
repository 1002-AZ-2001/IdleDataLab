/** Argent à court (lot 50) : bandeau d'alerte, conseils et demande de redressement. */
import { useEffect, useRef, useState } from 'react';
import { DISTRESS } from '../../content/business';
import { cashAdvice, cashAlert, type AdviceId } from '../../game/distress';
import { activeContracts, devProducts, eur, fixedCosts, num, restructureCash, restructureKeeps, restructureLock, routesUpkeep, shortEur, weeklyCosts, weeklyUpkeep, type GameState } from '../../game/engine';
import { Modal } from './Dialogs';
import type { OfficeTab } from './Office';

const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n > 1 ? many : one}`;

export function CashBanner({ world, onOpen }: { world: GameState; onOpen(): void }) {
  const a = cashAlert(world);
  if (!a) return null;
  const text = a.weeks === null ? `En dette de ${shortEur(a.debt)}.` : `Argent à court : la caisse couvre ${a.weeks ? plural(a.weeks, 'semaine') : 'moins d’une semaine'} de charges.`;
  return (
    <div className="notice g-cash" role="status">
      <span>{text}</span>
      <button type="button" className="btn" onClick={onOpen}>
        Voir quoi faire
      </button>
    </div>
  );
}

const ADVICE: Record<AdviceId, { text(amount: string): string; button: string; tab: OfficeTab }> = {
  salaires: { text: (x) => `Ton équipe coûte ${x} par semaine. Licencier baisse les charges tout de suite.`, button: 'Voir l’équipe', tab: 'entreprise' },
  contrat: { text: (x) => `Un contrat que tu peux livrer à temps rapporte ${x} par semaine.`, button: 'Voir les contrats', tab: 'contrats' },
  entretien: { text: (x) => `L’entretien de tes investissements coûte ${x} par semaine.`, button: 'Voir les investissements', tab: 'carriere' },
  logistique: { text: (x) => `Tes routes d’export coûtent ${x} par semaine.`, button: 'Voir les routes', tab: 'entreprise' },
};

/** Ce que le redressement retire et laisse. */
export function RestructureTerms({ world }: { world: GameState }) {
  const deals = activeContracts(world).length;
  const devs = devProducts(world);
  const lost = [
    world.location !== 'garage' && 'tes locaux : retour au garage',
    world.staff.length > 0 && `ton équipe : ${plural(world.staff.length, 'employé')}`,
    world.investments.length > 0 && plural(world.investments.length, 'investissement'),
    world.routes.length > 0 && `${plural(world.routes.length, 'route')} d’export`,
    deals > 0 && `${plural(deals, 'contrat')} en cours, sans pénalité`,
    devs.length > 1 && `${plural(devs.length - 1, 'projet')} en développement (« ${restructureKeeps(world)!.name} » continue)`,
    world.fans > 0 && `${num(world.fans - Math.round(world.fans * (1 - DISTRESS.fans)))} fans, soit un quart`,
  ].filter((x): x is string => !!x);
  return (
    <div className="g-terms">
      {lost.length > 0 && (
        <section>
          <h3>Tu perds</h3>
          <ul className="g-lines">
            {lost.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>Tu gardes</h3>
        <ul className="g-lines">
          <li>tes produits en vente et tes gammes</li>
          <li>ta recherche, tes jalons et tes succès</li>
          <li>tes filiales, tes plateformes et ta place en bourse</li>
        </ul>
      </section>
      <p>
        La dette est effacée. Tu repars avec <strong>{eur(restructureCash(world))}</strong>.
      </p>
    </div>
  );
}

export function CashDialog({ world, readOnly, onTab, onRestructure, onClose }: { world: GameState; readOnly: boolean; onTab(t: OfficeTab): void; onRestructure(): void; onClose(): void }) {
  const [asking, setAsking] = useState(false);
  const lock = restructureLock(world);
  const c = weeklyCosts(world);
  const rows = [
    ['Loyer', c.rent],
    ['Salaires', c.salaries],
    ['Entretien', weeklyUpkeep(world)],
    ['Logistique', routesUpkeep(world)],
  ].filter((r): r is [string, number] => (r[1] as number) > 0);
  if (asking)
    return (
      <Modal
        kicker="Redressement"
        title="Effacer la dette ?"
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-danger" disabled={readOnly || !!lock} onClick={onRestructure}>
              Effacer la dette
            </button>
            <button type="button" className="btn" data-autofocus onClick={() => setAsking(false)}>
              Retour
            </button>
          </>
        }
      >
        <RestructureTerms world={world} />
      </Modal>
    );
  return (
    <Modal
      kicker={world.cash < 0 ? `Dette : ${eur(-world.cash)}` : `Caisse : ${eur(world.cash)}`}
      title="Argent à court"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary" data-autofocus onClick={onClose}>
          Reprendre la partie
        </button>
      }
    >
      <dl className="g-costs">
        {rows.map(([label, amount]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{eur(amount)}</dd>
          </div>
        ))}
        <div>
          <dt>Total par semaine</dt>
          <dd>{eur(fixedCosts(world))}</dd>
        </div>
      </dl>
      <ul className="g-advice">
        {cashAdvice(world).map((x) => (
          <li key={x.id}>
            <span>{ADVICE[x.id].text(shortEur(x.amount))}</span>
            <button type="button" className="btn" onClick={() => onTab(ADVICE[x.id].tab)}>
              {ADVICE[x.id].button}
            </button>
          </li>
        ))}
      </ul>
      <section>
        <h3>Redressement</h3>
        <p className="g-sub">La dette est effacée, mais tu repars du garage, sans équipe et avec moins de fans.</p>
        {lock ? (
          <p className="g-sub">{lock}</p>
        ) : (
          <button type="button" className="btn" disabled={readOnly} onClick={() => setAsking(true)}>
            Demander un redressement
          </button>
        )}
      </section>
    </Modal>
  );
}

/** Plus rien à vendre et pas de quoi lancer un produit : redressement ou nouvelle partie. */
export function BankruptDialog({ world, readOnly, onRestructure, onRestart, onExport }: { world: GameState; readOnly: boolean; onRestructure(): void; onRestart(): void; onExport(): void }) {
  return (
    <Modal
      kicker="Plus aucune rentrée d’argent"
      title="Faillite"
      onClose={() => undefined}
      footer={
        <>
          <button type="button" className="btn btn-primary" data-autofocus disabled={readOnly} onClick={onRestructure}>
            Demander un redressement
          </button>
          <button type="button" className="btn" disabled={readOnly} onClick={onRestart}>
            Recommencer au garage
          </button>
          <button type="button" className="btn" onClick={onExport}>
            Exporter la partie
          </button>
        </>
      }
    >
      <p>
        Trésorerie : <strong className="neg">{eur(world.cash)}</strong>. Plus aucun produit en vente ni en développement : impossible de payer le loyer.
      </p>
      <p className="g-sub">
        Un redressement efface la dette et la partie continue.
      </p>
      <RestructureTerms world={world} />
    </Modal>
  );
}

/** Ouvre la fenêtre une seule fois par passage du seuil, dès que rien d'autre n'est ouvert. */
export function useCashOffer(offer: boolean, free: boolean, open: () => void): void {
  const asked = useRef(false);
  useEffect(() => {
    if (!offer) asked.current = false;
    else if (free && !asked.current) {
      asked.current = true;
      open();
    }
  }, [offer, free, open]);
}
