/**
 * Dossier d'un projet : brief → devis → plan → essais → lancement.
 * Chaque décision annonce son coût, sa durée et ce qu'elle engage.
 */
import { useState } from 'react';
import { EQUIPMENT, PROMISE_LABEL, SKILL_LABEL, STAFF } from '../../content/tycoon';
import {
  assign,
  blockedBy,
  declineProject,
  reserve,
  runTest,
  saveTemplate,
  signQuote,
  deposit,
  equipmentById,
  eur,
  freeUnits,
  lastProof,
  projectDef,
  projectPhase,
  projectReservations,
  quoteOf,
  slotDef,
  staffOn,
  validProof,
  type Phase,
  type Project,
  type TycoonState,
} from '../../tycoon/engine';
import { Icon } from '../career/Icon';
import type { TycoonSession } from './useTycoonSession';
import { OutcomeView } from './OutcomeView';

const PHASES: [Phase, string][] = [
  ['brief', 'Brief'],
  ['devis', 'Devis'],
  ['plan', 'Plan'],
  ['essais', 'Essais'],
  ['lancement', 'Lancement'],
];

export const STATUS_LABEL: Record<Project['status'], string> = {
  upcoming: 'À venir',
  brief: 'Brief à étudier',
  signed: 'En cours',
  correction: 'Correction',
  delivered: 'Livré',
  failed: 'Échec',
  declined: 'Décliné',
  expired: 'Expiré',
};

export function statusTone(p: Project): string {
  if (p.status === 'brief') return 'info';
  if (p.status === 'signed') return 'ok';
  if (p.status === 'correction' || p.status === 'failed') return 'danger';
  if (p.status === 'delivered') return p.outcome && p.outcome.rating >= 4 ? 'ok' : 'warn';
  return '';
}

interface Props {
  session: TycoonSession;
  project: Project;
  readOnly: boolean;
  onPreviewCut(on: boolean): void;
  previewCut: boolean;
  onGoTab(tab: 'materiel' | 'portefeuille'): void;
}

export function ProjectDossier({ session, project: p, readOnly, onPreviewCut, previewCut, onGoTab }: Props) {
  const s = session.world;
  const def = projectDef(p.id);
  const phase = projectPhase(s, p);
  const q = quoteOf(p);
  const [tplName, setTplName] = useState('');
  const weeksTo = def.eventWeek - s.week;

  return (
    <article className="dossier" aria-labelledby={`dossier-${p.id}`}>
      <header className="dossier-head">
        <div>
          <p className="muted small">
            {def.segment} · {def.org}
          </p>
          <h3 id={`dossier-${p.id}`}>{def.title}</h3>
        </div>
        <span className={`chip chip-${statusTone(p)}`}>{STATUS_LABEL[p.status]}</span>
      </header>

      <ol className="phases" aria-label="Avancement du projet">
        {PHASES.map(([id, label], i) => {
          const at = PHASES.findIndex(([x]) => x === phase);
          return (
            <li key={id} className={i < at ? 'past' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
              {i < at && <Icon name="check" size={14} />}
              {label}
            </li>
          );
        })}
      </ol>

      <section className="d-block">
        <h4>Brief de {def.client}</h4>
        <p>{def.brief}</p>
        <p className="muted small">
          <Icon name="calendar" size={14} /> Recette en fin de semaine {def.eventWeek}
          {p.status === 'brief' || p.status === 'signed' ? (weeksTo > 0 ? ` (dans ${weeksTo} semaine${weeksTo > 1 ? 's' : ''})` : ' (cette semaine)') : ''}.
        </p>
      </section>

      {p.status === 'brief' && (
        <section className="d-block">
          <h4>Devis</h4>
          <div className="quotes">
            {def.quotes.map((x) => (
              <div key={x.id} className="quote">
                <p className="quote-name">{x.name}</p>
                <p className="quote-total">{eur(x.total)}</p>
                <p className="muted small">Acompte à la signature : {eur(deposit(def, x))}</p>
                <ul className="promises">
                  {x.promises.map((pr) => (
                    <li key={pr}>{PROMISE_LABEL[pr]}</li>
                  ))}
                </ul>
                <p className="small">{x.summary}</p>
                {x.fallback && <p className="muted small">Si seule la promesse de base tient : {eur(x.fallback.total)} au total.</p>}
                <button type="button" className="btn btn-primary" disabled={readOnly} onClick={() => session.run((w) => signQuote(w, p.id, x.id))}>
                  Signer ce devis
                </button>
              </div>
            ))}
          </div>
          <div className="actions">
            <button type="button" className="btn btn-ghost" disabled={readOnly} onClick={() => session.run((w) => declineProject(w, p.id))}>
              Décliner le brief
            </button>
          </div>
        </section>
      )}

      {(p.status === 'signed' || p.status === 'correction') && q && (
        <>
          <section className="d-block">
            <h4>Devis signé : {q.name}</h4>
            <p className="small">
              {eur(q.total)}, dont {eur(deposit(def, q))} d’acompte encaissé.{p.usedTemplate ? ` Conception reprise du modèle « ${p.usedTemplate} ».` : ''}
            </p>
            <ul className="promises">
              {q.promises.map((pr) => (
                <li key={pr}>{PROMISE_LABEL[pr]}</li>
              ))}
            </ul>
            {p.status === 'correction' && <p className="warn-text">Correction attendue avant la fin de la semaine {p.correctionWeek}. Le solde est en attente.</p>}
          </section>

          <Tasks session={session} p={p} readOnly={readOnly} />
          <Placement session={session} p={p} readOnly={readOnly} onGoTab={onGoTab} />

          <section className="d-block">
            <h4>Essai</h4>
            <p className="muted small">
              {def.family === 'event'
                ? 'Simule le service puis la coupure du circuit A. Ne coûte rien et ne fait pas avancer le calendrier.'
                : 'Efface le volume de travail puis chronomètre la restauration. Simulation sans risque pour la session réelle.'}
            </p>
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={readOnly}
                onClick={() => {
                  if (session.run((w) => runTest(w, p.id)) && def.family === 'event') onPreviewCut(true);
                }}
              >
                <span className="btn-line">
                  <Icon name="test" size={16} /> Lancer l’essai
                </span>
              </button>
              {def.family === 'event' && (
                <button type="button" className="btn btn-ghost" aria-pressed={previewCut} onClick={() => onPreviewCut(!previewCut)}>
                  {previewCut ? 'Rétablir A sur le plan' : 'Voir la coupure sur le plan'}
                </button>
              )}
            </div>
            <ProofView s={s} pid={p.id} />
          </section>
        </>
      )}

      {p.outcome && (
        <section className="d-block">
          <h4>Lancement</h4>
          <OutcomeView s={s} p={p} />
          {p.status === 'delivered' && !s.templates.some((t) => t.fromProject === p.id) && (
            <form
              className="inline-form"
              onSubmit={(ev) => {
                ev.preventDefault();
                if (session.run((w) => saveTemplate(w, p.id, tplName))) setTplName('');
              }}
            >
              <label htmlFor={`tpl-${p.id}`}>Enregistrer cette architecture comme modèle</label>
              <div className="inline-row">
                <input id={`tpl-${p.id}`} value={tplName} maxLength={40} onChange={(e) => setTplName(e.target.value)} placeholder="ex. Direct secouru" disabled={readOnly} />
                <button type="submit" className="btn" disabled={readOnly || !tplName.trim()}>
                  Enregistrer
                </button>
              </div>
              <p className="muted small">Un modèle ne crée aucun serveur : il évite une semaine de conception sur une offre ou un projet du même type.</p>
            </form>
          )}
          {s.templates.some((t) => t.fromProject === p.id) && (
            <div className="actions">
              <button type="button" className="btn" onClick={() => onGoTab('portefeuille')}>
                Créer une offre depuis ce modèle
              </button>
            </div>
          )}
        </section>
      )}
    </article>
  );
}

function Tasks({ session, p, readOnly }: { session: TycoonSession; p: Project; readOnly: boolean }) {
  const s = session.world;
  const def = projectDef(p.id);
  const rows = def.tasks.filter((t) => !t.quotes || (p.quoteId && t.quotes.includes(p.quoteId)));
  return (
    <section className="d-block">
      <h4>Tâches</h4>
      <ul className="tasks">
        {rows.map((t) => {
          const isDone = p.done.includes(t.step);
          const task = s.tasks.find((x) => x.ref.type === 'project' && x.ref.projectId === p.id && x.ref.step === t.step);
          const who = task ? staffOn(s, task.id) : null;
          const block = task ? blockedBy(s, task) : null;
          const able = STAFF.filter((x) => x.skills.includes(t.skill));
          return (
            <li key={t.step} className={isDone ? 'done' : ''}>
              <span className="task-state" aria-hidden="true">
                {isDone ? <Icon name="check" size={16} /> : <i className={who ? 'dot dot-busy' : 'dot'} />}
              </span>
              <div className="task-body">
                <p>
                  {t.label}
                  {t.optional && <span className="muted"> (facultatif)</span>}
                </p>
                <p className="muted small">
                  {isDone
                    ? 'Fait'
                    : !task
                      ? 'Non prévue'
                      : who
                        ? `${SKILL_LABEL[t.skill]} · ${STAFF.find((x) => x.id === who)!.name} y travaille cette semaine (${task.weeksLeft} sem.)`
                        : `${SKILL_LABEL[t.skill]} · ${t.weeks} semaine${t.weeks > 1 ? 's' : ''}${block ? ` · ${block}` : ''}`}
                  {t.hint && !isDone ? ` ${t.hint}` : ''}
                </p>
              </div>
              {task && !isDone && !who && (
                <div className="task-actions">
                  {able.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className="btn btn-small"
                      disabled={readOnly || !!block}
                      onClick={() => session.run((w) => assign(w, a.id, { type: 'task', taskId: task.id }))}
                    >
                      Confier à {a.name}
                    </button>
                  ))}
                </div>
              )}
              {task && who && (
                <div className="task-actions">
                  <button type="button" className="btn btn-small btn-ghost" disabled={readOnly} onClick={() => session.run((w) => assign(w, who, null))}>
                    Libérer {STAFF.find((x) => x.id === who)!.name}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Placement({ session, p, readOnly, onGoTab }: { session: TycoonSession; p: Project; readOnly: boolean; onGoTab(tab: 'materiel'): void }) {
  const s = session.world;
  const def = projectDef(p.id);
  const q = quoteOf(p)!;
  const mine = projectReservations(s, p.id);
  const eligible = s.equipment.filter((e) => (def.family === 'event' ? e.kind === 'host' : true));
  const max = def.family === 'event' ? q.load : 1;
  const order = mine.map((r) => r.equipId);
  return (
    <section className="d-block">
      <h4>Plan : réservations</h4>
      <p className="muted small">
        {def.family === 'event'
          ? `Réserve ${q.load} unités de calcul. Le premier hôte réservé porte le service ; un hôte sur l’autre circuit peut servir de secours${q.promises.includes('cutA') ? ' (bascule à configurer)' : ''}.`
          : 'Réserve un volume de travail sur un NAS, puis une protection : une cible de copie distincte ou une réplique sur un hôte.'}
      </p>
      {eligible.length === 0 ? (
        <div className="actions">
          <p className="small">Aucune machine adaptée.</p>
          <button type="button" className="btn btn-small" onClick={() => onGoTab('materiel')}>
            Commander du matériel
          </button>
        </div>
      ) : (
        <ul className="reserve-list">
          {eligible.map((e) => {
            const r = mine.find((x) => x.equipId === e.id);
            const units = r?.units ?? 0;
            const room = freeUnits(s, e) + units;
            const role = def.family === 'event' ? (r ? (order.indexOf(e.id) === 0 ? 'principal' : 'secours') : null) : r ? (e.kind === 'nas' ? 'volume de travail' : e.kind === 'copy' ? 'copie distincte' : 'réplique') : null;
            const eq = equipmentById(s, e.id)!;
            return (
              <li key={e.id}>
                <div>
                  <p>
                    {eq.label} <span className="muted">· {EQUIPMENT[e.kind].name} · circuit {slotDef(e.slot).circuit}</span>
                    {e.status === 'ordered' && <span className="chip chip-warn">commandé</span>}
                    {role && <span className="chip chip-info">{role}</span>}
                  </p>
                  <p className="muted small">
                    {room} {room > 1 ? EQUIPMENT[e.kind].unit : EQUIPMENT[e.kind].unitOne} disponible{room > 1 ? 's' : ''} pour ce projet
                  </p>
                </div>
                <div className="stepper" role="group" aria-label={`Réservation sur ${eq.label}`}>
                  <button type="button" className="icon-btn" aria-label={`Retirer une unité sur ${eq.label}`} disabled={readOnly || units === 0} onClick={() => session.run((w) => reserve(w, p.id, e.id, units - 1))}>
                    −
                  </button>
                  <output aria-live="polite">{units}</output>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Ajouter une unité sur ${eq.label}`}
                    disabled={readOnly || units >= Math.min(max, room)}
                    onClick={() => session.run((w) => reserve(w, p.id, e.id, units + 1))}
                  >
                    +
                  </button>
                  {def.family === 'event' && units < Math.min(max, room) && (
                    <button
                      type="button"
                      className="btn btn-small btn-ghost"
                      aria-label={`Réserver ${Math.min(max, room)} unités sur ${eq.label}`}
                      disabled={readOnly}
                      onClick={() => session.run((w) => reserve(w, p.id, e.id, Math.min(max, room)))}
                    >
                      Tout ({Math.min(max, room)})
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ProofView({ s, pid }: { s: TycoonState; pid: string }) {
  const last = lastProof(s, pid);
  if (!last) return <p className="muted small">Aucun essai pour l’instant.</p>;
  const valid = validProof(s, pid);
  return (
    <div className={`proof ${last.ok ? 'proof-ok' : 'proof-ko'}${valid ? '' : ' proof-stale'}`} role="status">
      <p>
        <strong>{last.ok ? 'Essai réussi' : 'Essai échoué'}</strong> · semaine {last.week}
        {!valid && <span className="chip chip-warn">Périmé : le plan a changé depuis</span>}
      </p>
      <p className="small">{last.detail}</p>
    </div>
  );
}
