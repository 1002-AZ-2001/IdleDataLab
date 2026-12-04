/**
 * Fenêtres de décision : brief et devis, préparation, installation, essais, rendez-vous, semaine libre, bilans.
 * Touches 1 à 4 : choisir une option. Entrée : confirmer. Échap : fermer sans rien décider.
 */
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { EQUIPMENT, PROMISE_LABEL, RECRUIT, TOKENS, type PlanId, type TestId } from '../../content/tycoon';
import {
  briefsLostByFreeWeek,
  deposit,
  eur,
  freeWeekOptions,
  modelApplies,
  physicalCapacity,
  projectDef,
  quoteOf,
  quotePlan,
  reliability,
  seasonReport,
  testValid,
  type Activity,
  type InboxItem,
  type Project,
  type TycoonState,
  type Voice,
} from '../../tycoon/engine';
import { useModal } from '../career/ConfirmDialog';
import { Icon } from '../career/Icon';

export function Modal({
  open,
  title,
  kicker,
  onClose,
  onDigit,
  onSubmit,
  children,
  footer,
  className = '',
}: {
  open: boolean;
  title: string;
  kicker?: string;
  onClose(): void;
  onDigit?(n: number): void;
  onSubmit?(): void;
  children: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  const ref = useModal(open);
  const id = useId();
  const onKey = (ev: KeyboardEvent) => {
    const t = ev.target as HTMLElement;
    if (!onDigit || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
    if (/^[1-9]$/.test(ev.key)) {
      ev.preventDefault();
      onDigit(Number(ev.key));
    }
  };
  return (
    <dialog ref={ref} className={`dialog g-dialog ${className}`} onClose={onClose} aria-labelledby={id} onKeyDown={onKey}>
      <form
        method="dialog"
        onSubmit={(ev) => {
          ev.preventDefault();
          onSubmit?.();
        }}
      >
        <header className="g-dialog-head">
          {kicker && <p className="g-kicker">{kicker}</p>}
          <h2 id={id}>{title}</h2>
          <button type="button" className="g-close" aria-label="Fermer" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="g-dialog-body">{children}</div>
        <footer className="actions g-dialog-foot">{footer}</footer>
      </form>
    </dialog>
  );
}

export function Choice({ n, selected, disabled, title, meta, children, onPick }: { n: number; selected: boolean; disabled?: boolean; title: string; meta?: ReactNode; children?: ReactNode; onPick(): void }) {
  return (
    <button type="button" className="g-choice" aria-pressed={selected} disabled={disabled} onClick={onPick}>
      <span className="g-choice-head">
        <kbd aria-hidden="true">{n}</kbd>
        <strong>{title}</strong>
        {meta && <span className="g-choice-meta">{meta}</span>}
      </span>
      {children && <span className="g-choice-body">{children}</span>}
    </button>
  );
}

export function Voices({ voices }: { voices: Voice[] }) {
  return (
    <ul className="g-voices">
      {voices.map((v, i) => (
        <li key={i}>
          <span className="g-voice-who">{v.who}</span>
          <span>{v.text}</span>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ Brief et devis

export function BriefDialog({ world, project, onClose, onStart, onDecline, readOnly }: { world: TycoonState; project: Project | null; onClose(): void; onStart(name: string, quoteId: string): void; onDecline(): void; readOnly: boolean }) {
  const def = project ? projectDef(project.id) : null;
  const [name, setName] = useState(() => def?.title ?? '');
  const [quote, setQuote] = useState(() => def?.quotes[0].id ?? '');
  if (!project || !def) return null;
  const q = def.quotes.find((x) => x.id === quote) ?? def.quotes[0];
  const model = modelApplies(world, def);
  return (
    <Modal
      open
      kicker={`Nouveau brief · ${def.org}`}
      title={def.title}
      onClose={onClose}
      onDigit={(n) => def.quotes[n - 1] && setQuote(def.quotes[n - 1].id)}
      onSubmit={() => !readOnly && name.trim() && onStart(name, q.id)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly || !name.trim()}>
            Signer et démarrer
            <small>Acompte de {eur(deposit(def, q))} encaissé</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Plus tard
          </button>
          <button type="button" className="btn btn-ghost g-push" disabled={readOnly} onClick={onDecline}>
            Décliner
          </button>
        </>
      }
    >
      <p>{def.brief}</p>
      <p className="g-priority">
        <Icon name="flag" size={16} /> {def.priority}
      </p>
      <p className="muted small">
        Rendez-vous en semaine {def.eventWeek}. {model ? 'Plan déjà documenté : la préparation ne prendra pas de semaine.' : 'Trois semaines de chantier : préparation, installation, essais.'}
      </p>
      <label className="g-label" htmlFor="g-project-name">
        Nom du projet
      </label>
      <input id="g-project-name" className="g-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} disabled={readOnly} />
      <fieldset className="g-choices">
        <legend className="g-label">Devis</legend>
        {def.quotes.map((x, i) => (
          <Choice key={x.id} n={i + 1} selected={x.id === q.id} title={x.name} meta={eur(x.total)} onPick={() => setQuote(x.id)}>
            {x.summary}
            {x.fallback && <em className="g-fallback"> Si la promesse supplémentaire échoue : {eur(x.fallback.total)}.</em>}
          </Choice>
        ))}
      </fieldset>
    </Modal>
  );
}

// ------------------------------------------------------------------ Phases

export function PhaseDialog({
  world,
  project,
  onClose,
  onPrep,
  onInstall,
  onTest,
  readOnly,
}: {
  world: TycoonState;
  project: Project;
  onClose(): void;
  onPrep(cap: number): void;
  onInstall(plan: PlanId): void;
  onTest(test: TestId): void;
  readOnly: boolean;
}) {
  const def = projectDef(project.id);
  const q = quoteOf(project)!;
  const [cap, setCap] = useState(TOKENS - 1);
  const [plan, setPlan] = useState<PlanId>(def.plans[0].id);
  const [test, setTest] = useState<TestId>(def.tests[0].id);
  const weekCost = project.phase === 'prep' && project.modelUsed ? 'sans consommer de semaine' : '1 semaine';

  if (project.phase === 'prep') {
    const opts = [3, 2, 1, 0];
    return (
      <Modal
        open
        kicker={`${project.name} · phase 1 sur 3`}
        title="Préparation"
        onClose={onClose}
        onDigit={(n) => opts[n - 1] !== undefined && setCap(opts[n - 1])}
        onSubmit={() => !readOnly && onPrep(cap)}
        footer={
          <>
            <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly}>
              Confirmer la préparation
              <small>{weekCost}</small>
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Réfléchir encore
            </button>
          </>
        }
      >
        <p>
          Répartis {TOKENS} jetons. Chaque jeton <strong>Capacité</strong> prépare une {def.capacityUnit === 'volumes' ? 'unité de stockage' : 'unité de calcul'} de plus ; chaque jeton <strong>Fiabilité</strong> ajoute une vérification de finition.
        </p>
        <p className="muted small">
          Sans jeton : {def.baseCapacity} {def.capacityUnit} préparé{def.baseCapacity > 1 ? 's' : ''}. Le client en attend {q.load}.
        </p>
        <fieldset className="g-choices g-choices-4">
          <legend className="sr-only">Répartition des jetons</legend>
          {opts.map((c, i) => (
            <Choice key={c} n={i + 1} selected={cap === c} title={`${c} Capacité · ${TOKENS - c} Fiabilité`} onPick={() => setCap(c)}>
              <Tokens cap={c} />
              {def.baseCapacity + c} préparé{def.baseCapacity + c > 1 ? 's' : ''} pour {q.load} · finition {TOKENS - c}/{TOKENS}
            </Choice>
          ))}
        </fieldset>
      </Modal>
    );
  }

  if (project.phase === 'install') {
    return (
      <Modal
        open
        kicker={`${project.name} · phase 2 sur 3`}
        title="Installation"
        onClose={onClose}
        onDigit={(n) => def.plans[n - 1] && setPlan(def.plans[n - 1].id)}
        onSubmit={() => !readOnly && !quotePlan(world, project.id, plan).error && onInstall(plan)}
        footer={
          <>
            <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly || !!quotePlan(world, project.id, plan).error}>
              Installer ce plan
              <small>
                {eur(quotePlan(world, project.id, plan).price)} · {weekCost}
              </small>
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Réfléchir encore
            </button>
          </>
        }
      >
        <p>Choisis comment monter le service. Le matériel déjà présent avec assez de place est réutilisé.</p>
        <fieldset className="g-choices">
          <legend className="sr-only">Plans</legend>
          {def.plans.map((x, i) => {
            const pq = quotePlan(world, project.id, x.id);
            return (
              <Choice key={x.id} n={i + 1} selected={plan === x.id} title={x.name} meta={pq.price ? eur(pq.price) : 'déjà en place'} onPick={() => setPlan(x.id)}>
                {x.blurb}
                <span className="g-items">
                  {pq.items.map((it, k) => (
                    <span key={k} className={`g-item kind-${it.kind}`}>
                      {EQUIPMENT[it.kind].short} · {it.slot === 'A1' ? 'A' : 'B'} {it.reuse ? '(existant)' : `(${eur(EQUIPMENT[it.kind].price)})`}
                    </span>
                  ))}
                  {pq.rack && <span className="g-item">Baie B (900 €)</span>}
                </span>
                {pq.error && <span className="error small">{pq.error}</span>}
              </Choice>
            );
          })}
        </fieldset>
      </Modal>
    );
  }

  return (
    <Modal
      open
      kicker={`${project.name} · phase 3 sur 3`}
      title="Essais"
      onClose={onClose}
      onDigit={(n) => def.tests[n - 1] && setTest(def.tests[n - 1].id)}
      onSubmit={() => !readOnly && onTest(test)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly}>
            Lancer cet essai
            <small>1 semaine</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Réfléchir encore
          </button>
        </>
      }
    >
      <p>Un seul essai avant le rendez-vous. Il ne change rien chez le client : il révèle ou valide une partie du plan.</p>
      <p className="muted small">
        Préparé : {project.prepared} pour {q.load} · capacité des machines : {physicalCapacity(world, project.id)} · finition {reliability(project)}/4.
      </p>
      <fieldset className="g-choices">
        <legend className="sr-only">Essais</legend>
        {def.tests.map((x, i) => (
          <Choice key={x.id} n={i + 1} selected={test === x.id} title={x.name} onPick={() => setTest(x.id)}>
            {x.blurb}
          </Choice>
        ))}
      </fieldset>
    </Modal>
  );
}

function Tokens({ cap }: { cap: number }) {
  return (
    <span className="g-tokens" aria-hidden="true">
      {Array.from({ length: TOKENS }, (_, i) => (
        <i key={i} className={i < cap ? 'tok-cap' : 'tok-rel'} />
      ))}
    </span>
  );
}

export function EventDialog({ world, project, onClose, onLaunch, readOnly }: { world: TycoonState; project: Project; onClose(): void; onLaunch(): void; readOnly: boolean }) {
  const def = projectDef(project.id);
  const q = quoteOf(project)!;
  const ready = project.phase === 'ready';
  return (
    <Modal
      open
      kicker={`Semaine ${world.week} · ${def.client}`}
      title={def.eventLabel}
      onClose={onClose}
      onSubmit={() => !readOnly && onLaunch()}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly}>
            {def.eventLabel}
            <small>Le résultat est calculé maintenant</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Pas encore
          </button>
        </>
      }
    >
      <p>Le moment est venu. Promesses signées pour « {project.name} » :</p>
      <ul className="g-checks">
        {q.promises.map((p) => (
          <li key={p}>
            <Icon name="flag" size={14} /> {PROMISE_LABEL[p]}
          </li>
        ))}
      </ul>
      <p className="muted small">
        {ready ? '' : 'Le chantier n’est pas terminé : ce qui manque comptera. '}
        Préparé : {project.prepared} pour {q.load}. Essai : {project.test ? `${project.test.ok ? 'réussi' : 'échoué'}${project.test.ok && !testValid(world, project.id) ? ' mais périmé (plan modifié)' : ''}` : 'aucun'}.
      </p>
    </Modal>
  );
}

// ------------------------------------------------------------------ Semaine libre

export function FreeWeekDialog({ world, onClose, onPick, readOnly }: { world: TycoonState; onClose(): void; onPick(a: Activity): void; readOnly: boolean }) {
  const opts = freeWeekOptions(world);
  const [sel, setSel] = useState<Activity>(opts.find((o) => !o.disabled)?.id ?? 'support');
  const cur = opts.find((o) => o.id === sel);
  return (
    <Modal
      open
      kicker={`Semaine ${world.week}`}
      title="Semaine libre"
      onClose={onClose}
      onDigit={(n) => opts[n - 1] && !opts[n - 1].disabled && setSel(opts[n - 1].id)}
      onSubmit={() => !readOnly && cur && !cur.disabled && onPick(sel)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly || !cur || !!cur.disabled}>
            Passer la semaine
            <small>{cur?.label}</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
        </>
      }
    >
      <p>Pas de chantier cette semaine : à quoi passes-tu ton temps ?{world.recruit.hired ? ` ${RECRUIT.name} reste à son poste.` : ''}</p>
      {briefsLostByFreeWeek(world, sel).map((b) => (
        <p key={b.id} className="g-priority" role="alert">
          <Icon name="alert" size={16} /> Attention : la demande « {projectDef(b.id).title} » expirera. Il ne restera plus assez de semaines avant la semaine {projectDef(b.id).eventWeek}.
        </p>
      ))}
      <fieldset className="g-choices">
        <legend className="sr-only">Activités</legend>
        {opts.map((o, i) => (
          <Choice key={o.id} n={i + 1} selected={sel === o.id} disabled={!!o.disabled} title={o.label} onPick={() => setSel(o.id)}>
            {o.disabled ?? o.detail}
          </Choice>
        ))}
      </fieldset>
    </Modal>
  );
}

// ------------------------------------------------------------------ Bilans

const VERDICT: Record<string, string> = {
  reussi: 'Recette réussie',
  partiel: 'Recette partielle',
  correction: 'Correction demandée',
  rattrape: 'Rattrapé',
  echec: 'Échec',
};

export function InboxDialog({ world, item, onAck, onOffer }: { world: TycoonState; item: InboxItem; onAck(): void; onOffer(pid: string): void }) {
  if (item.kind === 'debrief') {
    const p = world.projects.find((x) => x.id === item.ref)!;
    const o = p.outcome!;
    const dep = world.ledger.find((e) => e.id === `${p.id}:acompte`)?.amount ?? 0;
    const sol = world.ledger.find((e) => e.id === `${p.id}:solde`)?.amount ?? 0;
    const canOffer = p.status === 'delivered' && !world.offers.some((x) => x.fromProject === p.id);
    return (
      <Modal
        open
        className="g-debrief"
        kicker={`Bilan · semaine ${o.week}`}
        title={p.name}
        onClose={onAck}
        onSubmit={onAck}
        footer={
          <>
            <button type="submit" className="btn btn-primary" data-autofocus>
              Continuer
            </button>
            {canOffer && (
              <button type="button" className="btn" onClick={() => onOffer(p.id)}>
                Publier en offre
              </button>
            )}
          </>
        }
      >
        <div className="g-score">
          <span className={`g-note note-${o.note >= 8 ? 'high' : o.note >= 5 ? 'mid' : 'low'}`}>
            {o.note}
            <small>/10</small>
          </span>
          <div>
            <strong>{VERDICT[o.verdict]}</strong>
            <ul className="g-checks">
              {o.results.map((r) => (
                <li key={r.promise} className={r.ok ? 'ok' : 'ko'}>
                  <Icon name={r.ok ? 'check' : 'alert'} size={14} /> {PROMISE_LABEL[r.promise]}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <h3>Ce qui s’est passé</h3>
        <ul className="g-facts">
          {o.facts.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
        <Voices voices={o.voices} />
        <dl className="g-bill">
          <dt>Acompte</dt>
          <dd>{eur(dep)}</dd>
          <dt>Solde</dt>
          <dd>{sol ? eur(sol) : p.status === 'correction' ? `en attente (correction avant S${p.correctionWeek})` : '0 €'}</dd>
          <dt>Matériel acheté</dt>
          <dd>−{eur(p.spent)}</dd>
          <dt>Gain net du projet</dt>
          <dd className={dep + sol - p.spent >= 0 ? 'pos' : 'neg'}>{eur(dep + sol - p.spent)}</dd>
        </dl>
        <p className="g-hint">
          <Icon name="forward" size={16} /> <span>{o.hint}</span>
        </p>
      </Modal>
    );
  }
  if (item.kind === 'season') {
    const r = seasonReport(world);
    return (
      <Modal open kicker="Fin de saison" title="Saison pilote terminée" onClose={onAck} onSubmit={onAck} footer={<button type="submit" className="btn btn-primary" data-autofocus>Continuer à exploiter le garage</button>}>
        <dl className="g-bill">
          <dt>Trésorerie</dt>
          <dd>{eur(r.cash)}</dd>
          <dt>Abonnements encaissés</dt>
          <dd>{eur(r.catalogueRevenue)}</dd>
          <dt>Coût du support</dt>
          <dd>−{eur(r.catalogueCost)}</dd>
        </dl>
        <ul className="g-checks">
          <li className={r.goals.custom ? 'ok' : 'ko'}>Un projet sur mesure livré</li>
          <li className={r.goals.subscriber ? 'ok' : 'ko'}>Au moins un abonné actif</li>
          <li className={r.goals.positive ? 'ok' : 'ko'}>Trésorerie positive</li>
        </ul>
        {r.best && (
          <p>
            Meilleur souvenir : « {r.best.project} », {r.best.note}/10. {r.best.text}
          </p>
        )}
        {r.missed && <p className="muted">À retravailler : {r.missed}.</p>}
      </Modal>
    );
  }
  const offer = world.offers.find((x) => x.id === item.ref);
  return (
    <Modal open kicker={offer ? 'Catalogue' : 'Recherche'} title={item.title} onClose={onAck} onSubmit={onAck} footer={<button type="submit" className="btn btn-primary" data-autofocus>Continuer</button>}>
      {offer ? (
        <Voices voices={world.receptions[offer.id] ?? []} />
      ) : (
        <p>Tes plans livrés sont documentés. Pour un projet de la même famille, la préparation se confirme sans consommer de semaine : il suffit alors de deux semaines de chantier.</p>
      )}
    </Modal>
  );
}
