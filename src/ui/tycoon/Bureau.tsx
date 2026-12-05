/**
 * Le bureau : fiches de gestion ouvertes depuis le garage (bureau, baies, affiches).
 * Rien ici ne fait avancer le calendrier : seuls les achats, déplacements et offres changent l'état.
 */
import { useRef, useState } from 'react';
import {
  COHORTS,
  EQUIPMENT,
  FAMILY_LABEL,
  PROMISE_LABEL,
  RACK_PRICE,
  RECRUIT,
  REFERENCE_LABEL,
  SEASON_WEEKS,
  TIER_LABEL,
  WEEKLY,
  type EquipKind,
  type SlotId,
  type Tier,
} from '../../content/tycoon';
import {
  buyEquipment,
  circuitOf,
  createOffer,
  eur,
  freeUnits,
  hireRecruit,
  moveEquipment,
  offerStats,
  physicalCapacity,
  projectDef,
  quoteOf,
  rackReady,
  reliability,
  servicesOn,
  setOfferPrice,
  setRecruitPost,
  testValid,
  weeklyCosts,
  weeklyRevenue,
  type ProjectStatus,
} from '../../tycoon/engine';
import { ConfirmDialog, useModal } from '../career/ConfirmDialog';
import { Icon, type IconName } from '../career/Icon';
import { Voices } from './Decisions';
import { Stats } from './Lab';
import type { TycoonSession } from './useTycoonSession';

export type BureauTab = 'dossier' | 'stats' | 'catalogue' | 'portfolio' | 'equipe' | 'journal' | 'partie';

const TABS: { id: BureauTab; label: string; icon: IconName }[] = [
  { id: 'dossier', label: 'Dossier', icon: 'folder' },
  { id: 'stats', label: 'Statistiques', icon: 'chart' },
  { id: 'catalogue', label: 'Catalogue', icon: 'tag' },
  { id: 'portfolio', label: 'Portfolio', icon: 'trophy' },
  { id: 'equipe', label: 'Équipe et matériel', icon: 'rack' },
  { id: 'journal', label: 'Journal', icon: 'list' },
  { id: 'partie', label: 'Partie', icon: 'disk' },
];

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  upcoming: 'À venir',
  brief: 'Brief ouvert',
  active: 'En cours',
  correction: 'Correction',
  delivered: 'Livré',
  failed: 'Échec',
  declined: 'Décliné',
  expired: 'Expiré',
};

const PHASE_LABEL = { prep: 'Préparation', install: 'Installation', test: 'Essais', ready: 'Prêt pour le rendez-vous', done: 'Terminé' } as const;

function euros(v: string): number {
  const n = Number(v.replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export function readFirstMs(): number | null {
  try {
    const v = window.localStorage.getItem('idledatalab-tycoon-first-ms');
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export function Bureau({ session, tab, offerFrom, onTab, onClose, onHome, onLab }: { session: TycoonSession; tab: BureauTab | null; offerFrom: string | null; onTab(t: BureauTab): void; onClose(): void; onHome(): void; onLab(): void }) {
  const ref = useModal(tab !== null);
  const readOnly = session.role !== 'writer';
  return (
    <dialog ref={ref} className="dialog g-bureau" onClose={onClose} aria-labelledby="g-bureau-title">
      <header className="g-dialog-head">
        <p className="g-kicker">Bureau</p>
        <h2 id="g-bureau-title">{TABS.find((t) => t.id === tab)?.label ?? 'Bureau'}</h2>
        <button type="button" className="g-close" aria-label="Fermer le bureau" onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="g-tabs" role="tablist" aria-label="Fiches du bureau">
        {TABS.map((t) => (
          <button key={t.id} id={`gtab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} aria-controls="g-tabpanel" className="g-tab" onClick={() => onTab(t.id)}>
            <Icon name={t.icon} size={16} /> <span>{t.label}</span>
          </button>
        ))}
      </div>
      <div className="g-tabpanel" id="g-tabpanel" role="tabpanel" aria-labelledby={`gtab-${tab}`}>
        {tab === 'dossier' && <Dossier session={session} />}
        {tab === 'stats' && <Stats world={session.world} onLab={onLab} />}
        {tab === 'catalogue' && <Catalogue key={offerFrom ?? ''} session={session} readOnly={readOnly} from={offerFrom} />}
        {tab === 'portfolio' && <Portfolio session={session} onOffer={() => onTab('catalogue')} />}
        {tab === 'equipe' && <Team session={session} readOnly={readOnly} />}
        {tab === 'journal' && <Journal session={session} />}
        {tab === 'partie' && <Game session={session} readOnly={readOnly} onHome={onHome} />}
      </div>
    </dialog>
  );
}

function Dossier({ session }: { session: TycoonSession }) {
  const s = session.world;
  const visible = s.projects.filter((p) => p.status !== 'upcoming');
  const next = s.projects.find((p) => p.status === 'upcoming');
  return (
    <div className="g-stack">
      {visible.length === 0 && <p className="muted">Aucun dossier ouvert.</p>}
      {visible.map((p) => {
        const def = projectDef(p.id);
        const q = quoteOf(p);
        return (
          <article key={p.id} className="g-sheet">
            <header className="g-row">
              <h3>{p.name}</h3>
              <span className={`g-chip st-${p.status}`}>{STATUS_LABEL[p.status]}</span>
            </header>
            <p className="muted small">
              {def.client} · {def.org} · rendez-vous en semaine {def.eventWeek}
            </p>
            {q ? (
              <dl className="g-bill">
                <dt>Devis</dt>
                <dd>
                  {q.name} · {eur(q.total)}
                </dd>
                <dt>Promesses</dt>
                <dd>{q.promises.map((x) => PROMISE_LABEL[x]).join(' · ')}</dd>
                {p.status === 'active' && (
                  <>
                    <dt>Phase</dt>
                    <dd>{PHASE_LABEL[p.phase]}</dd>
                    <dt>Charge préparée</dt>
                    <dd>
                      {p.prepared || '—'} pour {q.load}
                      {p.plan ? ` · ${physicalCapacity(s, p.id)} possibles sur les machines` : ''}
                    </dd>
                    <dt>Finition</dt>
                    <dd>{reliability(p)}/4</dd>
                    <dt>Plan</dt>
                    <dd>{p.plan ? `${def.plans.find((x) => x.id === p.plan)!.name} · ${p.equipIds.map((id) => s.equipment.find((e) => e.id === id)?.label).join(', ')}` : 'pas encore installé'}</dd>
                    <dt>Essai</dt>
                    <dd>{p.test ? `${p.test.detail}${p.test.ok && !testValid(s, p.id) ? ' (périmé : le plan a changé)' : ''}` : 'aucun'}</dd>
                  </>
                )}
                {p.outcome && (
                  <>
                    <dt>Note</dt>
                    <dd>{p.outcome.note}/10</dd>
                    <dt>Piste</dt>
                    <dd>{p.outcome.hint}</dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="small">{def.brief}</p>
            )}
          </article>
        );
      })}
      {next && <p className="muted small">Prochaine demande attendue vers la semaine {projectDef(next.id).briefWeek}.</p>}
    </div>
  );
}

function Catalogue({ session, readOnly, from }: { session: TycoonSession; readOnly: boolean; from: string | null }) {
  const s = session.world;
  const delivered = s.projects.filter((p) => p.status === 'delivered');
  const [src, setSrc] = useState(from ?? delivered[0]?.id ?? '');
  const srcP = delivered.find((p) => p.id === src);
  const family = srcP ? projectDef(srcP.id).family : 'event';
  const [name, setName] = useState(srcP ? `Formule ${srcP.name}` : '');
  const [tier, setTier] = useState<Tier>(srcP && quoteOf(srcP)?.promises.includes('cutA') ? 'continuity' : 'standard');
  const [price, setPrice] = useState(family === 'backup' ? '70' : '90');
  const [prices, setPrices] = useState<Record<string, string>>({});
  const costs = weeklyCosts(s);
  return (
    <div className="g-stack">
      <dl className="g-bill">
        <dt>Abonnements par semaine</dt>
        <dd>{eur(weeklyRevenue(s))}</dd>
        <dt>Charges par semaine</dt>
        <dd>−{eur(costs.total)}</dd>
      </dl>
      {s.offers.map((o) => {
        const st = offerStats(s, o.id);
        return (
          <article key={o.id} className="g-sheet">
            <header className="g-row">
              <h3>{o.name}</h3>
              <span className="g-chip">{eur(o.price)}/sem</span>
            </header>
            <p className="muted small">
              {FAMILY_LABEL[o.family]} · {o.family === 'event' ? TIER_LABEL[o.tier] : 'copie distincte'} · {st.active} abonné(s) actif(s), {eur(st.revenue)} encaissés
            </p>
            {s.receptions[o.id] && <Voices voices={s.receptions[o.id].slice(0, 1)} />}
            <form
              className="g-inline"
              onSubmit={(ev) => {
                ev.preventDefault();
                session.run((w) => setOfferPrice(w, o.id, euros(prices[o.id] ?? String(o.price / 100))));
              }}
            >
              <label htmlFor={`gp-${o.id}`}>Mon prix (€/semaine)</label>
              <input id={`gp-${o.id}`} className="g-input" inputMode="decimal" value={prices[o.id] ?? String(o.price / 100)} onChange={(e) => setPrices({ ...prices, [o.id]: e.target.value })} disabled={readOnly} />
              <button type="submit" className="btn" disabled={readOnly}>
                Changer
              </button>
            </form>
          </article>
        );
      })}
      {delivered.length === 0 ? (
        <p className="muted">Livre un premier projet : son plan pourra devenir une offre à ton prix.</p>
      ) : (
        <form
          className="g-sheet g-form"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (session.run((w) => createOffer(w, { name, fromProject: src, tier, price: euros(price) }))) setName('');
          }}
        >
          <h3>Nouvelle offre</h3>
          <label htmlFor="g-offer-src">À partir du projet</label>
          <select id="g-offer-src" className="g-input" value={src} onChange={(e) => setSrc(e.target.value)} disabled={readOnly}>
            {delivered.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({FAMILY_LABEL[projectDef(p.id).family]})
              </option>
            ))}
          </select>
          <label htmlFor="g-offer-name">Nom de l’offre</label>
          <input id="g-offer-name" className="g-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} disabled={readOnly} required />
          {family === 'event' && (
            <fieldset className="g-radios">
              <legend>Niveau de service</legend>
              {(Object.keys(TIER_LABEL) as Tier[]).map((t) => (
                <label key={t}>
                  <input type="radio" name="g-tier" checked={tier === t} onChange={() => setTier(t)} disabled={readOnly} /> {TIER_LABEL[t]}
                </label>
              ))}
            </fieldset>
          )}
          <label htmlFor="g-offer-price">Mon prix (€/semaine)</label>
          <input id="g-offer-price" className="g-input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} disabled={readOnly} required />
          <p className="muted small">
            Segments :{' '}
            {COHORTS.filter((c) => c.family === family)
              .map((c) => `${c.label.toLowerCase()}${c.needsTier ? ' (niveau continuité)' : ''}${c.needsRef ? ` (${REFERENCE_LABEL[c.needsRef].toLowerCase()})` : ''}`)
              .join(' ; ')}
            . Leur plafond se découvre à la réception de l’offre.
          </p>
          <button type="submit" className="btn btn-primary" disabled={readOnly || !name.trim()}>
            Publier l’offre
          </button>
        </form>
      )}
      <h3>Abonnés</h3>
      {s.subscribers.length === 0 ? (
        <p className="muted small">Aucun abonné pour l’instant.</p>
      ) : (
        <ul className="g-list">
          {s.subscribers.map((x) => (
            <li key={x.id}>
              <strong>{x.name}</strong> · {eur(x.price)}/sem · {x.status === 'active' ? `${x.served}/${x.term} semaines` : 'parti'}
              {x.ticket === 'open' && <span className="g-chip st-correction">Demande de support</span>}
              {x.goneReason && <span className="muted small"> · {x.goneReason}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Portfolio({ session, onOffer }: { session: TycoonSession; onOffer(): void }) {
  const s = session.world;
  const done = s.projects.filter((p) => p.outcome);
  return (
    <div className="g-stack">
      <p>
        Références :{' '}
        {s.refs.length ? s.refs.map((r) => REFERENCE_LABEL[r]).join(', ') : <span className="muted">aucune pour l’instant (une promesse difficile tenue en recette en donne une).</span>}
      </p>
      {done.length === 0 && <p className="muted">Les affiches de tes projets livrés apparaîtront ici et sur le mur du garage.</p>}
      <div className="g-posters">
        {done.map((p, i) => (
          <article key={p.id} className={`g-poster poster-${i % 3}`}>
            <span className="g-poster-note">{p.outcome!.note}/10</span>
            <h3>{p.name}</h3>
            <p className="small">{projectDef(p.id).client}</p>
            <p className="small">{p.outcome!.comment}</p>
            <span className={`g-chip st-${p.status}`}>{STATUS_LABEL[p.status]}</span>
          </article>
        ))}
      </div>
      {done.some((p) => p.status === 'delivered') && (
        <button type="button" className="btn" onClick={onOffer}>
          Transformer un projet en offre
        </button>
      )}
    </div>
  );
}

function Team({ session, readOnly }: { session: TycoonSession; readOnly: boolean }) {
  const s = session.world;
  const costs = weeklyCosts(s);
  const canHire = s.projects.some((p) => p.outcome);
  const buy = (kind: EquipKind, slot: SlotId) => session.run((w) => buyEquipment(w, kind, slot));
  return (
    <div className="g-stack">
      <section className="g-sheet">
        <h3>Équipe</h3>
        <ul className="g-list">
          <li>
            <strong>Toi</strong> · fondateur · chantier, support, recherche ou prospection selon la semaine
          </li>
          <li>
            {s.recruit.hired ? (
              <>
                <strong>{RECRUIT.name}</strong> · {RECRUIT.title} · {eur(WEEKLY.recruit)}/sem
                <span className="g-seg" role="group" aria-label={`Poste de ${RECRUIT.name}`}>
                  <button type="button" className="btn" aria-pressed={s.recruit.post === 'support'} disabled={readOnly} onClick={() => session.run((w) => setRecruitPost(w, 'support'))}>
                    Support
                  </button>
                  <button type="button" className="btn" aria-pressed={s.recruit.post === 'sales'} disabled={readOnly} onClick={() => session.run((w) => setRecruitPost(w, 'sales'))}>
                    Prospection
                  </button>
                </span>
              </>
            ) : (
              <>
                <span className="muted">Second bureau libre.</span>{' '}
                <button type="button" className="btn" disabled={readOnly || !canHire} onClick={() => session.run(hireRecruit)}>
                  Recruter {RECRUIT.name}
                  <small>{canHire ? `${RECRUIT.title} · ${eur(WEEKLY.recruit)}/semaine` : 'Après ton premier bilan'}</small>
                </button>
              </>
            )}
          </li>
        </ul>
        <dl className="g-bill">
          <dt>Local et fondateur</dt>
          <dd>−{eur(costs.base)}</dd>
          <dt>Salaire de la recrue</dt>
          <dd>−{eur(costs.recruit)}</dd>
          <dt>Consommation ({s.equipment.length} machine(s))</dt>
          <dd>−{eur(costs.power)}</dd>
          <dt>Outillage de support</dt>
          <dd>−{eur(costs.support)}</dd>
        </dl>
      </section>
      <section className="g-sheet">
        <h3>Matériel</h3>
        {s.equipment.length === 0 ? (
          <p className="muted small">La baie A est vide. Le matériel s’achète au moment de l’installation d’un projet, ou ici pour le catalogue.</p>
        ) : (
          <ul className="g-list">
            {s.equipment.map((e) => {
              const other: SlotId = e.slot === 'A1' ? 'B1' : 'A1';
              const services = servicesOn(s, e.id);
              return (
                <li key={e.id} className="g-row">
                  <span>
                    <strong>{e.label}</strong> · circuit {circuitOf(e)} · {freeUnits(s, e)}/{EQUIPMENT[e.kind].capacity} {EQUIPMENT[e.kind].unit} libres
                    {services.length > 0 && <span className="muted small"> · {services.join(', ')}</span>}
                  </span>
                  <button type="button" className="btn" disabled={readOnly || !rackReady(s, other)} onClick={() => session.run((w) => moveEquipment(w, e.id, other))}>
                    Déplacer sur {other === 'A1' ? 'A' : 'B'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <h4>Acheter (installé tout de suite)</h4>
        <div className="g-buy">
          {(Object.keys(EQUIPMENT) as EquipKind[]).flatMap((k) =>
            (['A1', 'B1'] as SlotId[]).map((slot) => (
              <button key={`${k}${slot}`} type="button" className="btn" disabled={readOnly} onClick={() => buy(k, slot)}>
                {EQUIPMENT[k].name} sur {slot === 'A1' ? 'A' : 'B'}
                <small>
                  {eur(EQUIPMENT[k].price)}
                  {!rackReady(s, slot) ? ` + baie ${eur(RACK_PRICE)}` : ''}
                </small>
              </button>
            )),
          )}
        </div>
      </section>
    </div>
  );
}

function Journal({ session }: { session: TycoonSession }) {
  const s = session.world;
  return (
    <div className="g-stack">
      <ol className="g-journal" reversed>
        {s.journal
          .slice()
          .reverse()
          .slice(0, 60)
          .map((j, i) => (
            <li key={i}>
              <span className="muted small">S{j.week}</span> {j.text}
            </li>
          ))}
      </ol>
      <h3>Dernières écritures</h3>
      <ul className="g-list">
        {s.ledger
          .slice(-16)
          .reverse()
          .map((e) => (
            <li key={e.id} className="g-row">
              <span>
                <span className="muted small">S{e.week}</span> {e.label}
              </span>
              <span className={e.amount < 0 ? 'neg' : 'pos'}>
                {e.amount < 0 ? '−' : '+'}
                {eur(Math.abs(e.amount))}
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}

function Game({ session, readOnly, onHome }: { session: TycoonSession; readOnly: boolean; onHome(): void }) {
  const [confirmNew, setConfirmNew] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const first = readFirstMs();
  const s = session.world;
  return (
    <div className="g-stack">
      <p>
        Semaine {Math.min(s.week, SEASON_WEEKS)} sur {SEASON_WEEKS}
        {s.week > SEASON_WEEKS ? ' (saison terminée, le garage continue)' : ''}. Le calendrier n’avance que lorsque tu confirmes une semaine : fermer le jeu le suspend.
      </p>
      {first !== null && (
        <p className="muted small">
          Premier projet bouclé en {Math.floor(first / 60000)} min {Math.round((first % 60000) / 1000)} s (mesuré sur cet appareil, jamais envoyé).
        </p>
      )}
      <div className="actions">
        <button type="button" className="btn" onClick={session.exportSave}>
          Exporter la partie (JSON)
        </button>
        <button type="button" className="btn" disabled={readOnly} onClick={() => file.current?.click()}>
          Importer une partie
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void session.importSave(f);
            e.target.value = '';
          }}
        />
        <button type="button" className="btn" onClick={onHome}>
          Retour à l’accueil
        </button>
        <button type="button" className="btn btn-danger" disabled={readOnly} onClick={() => setConfirmNew(true)}>
          Recommencer l’entreprise
        </button>
      </div>
      <ConfirmDialog
        open={confirmNew}
        title="Recommencer l’entreprise ?"
        text="La partie en cours est remplacée par une nouvelle entreprise en semaine 1. Exporte-la d’abord si tu veux la garder. L’ancienne carrière idle n’est pas touchée."
        confirmLabel="Recommencer"
        destructive
        onConfirm={session.newCompany}
        onClose={() => setConfirmNew(false)}
      />
    </div>
  );
}
