/**
 * Mode Tycoon : salle au centre, dossier et gestion à droite, calendrier et avance en bas.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COHORTS,
  EQUIPMENT,
  FAMILY_LABEL,
  RACK_PRICE,
  REFERENCE_LABEL,
  SEASON_WEEKS,
  SKILL_LABEL,
  SLOTS,
  STAFF,
  TIER_LABEL,
  type EquipKind,
  type Family,
  type SlotId,
  type Tier,
} from '../../content/tycoon';
import {
  ack,
  advanceLabel,
  advanceWeek,
  assign,
  blockedBy,
  blockingItem,
  buyEquipment,
  buyRack,
  canPlace,
  cancelMove,
  circuitOf,
  createOffer,
  deadlines,
  equipmentById,
  eur,
  freeUnits,
  moveEquipment,
  offerStats,
  projectDef,
  seasonReport,
  servicesOn,
  setOfferPrice,
  simulateEvent,
  staffName,
  subscriberReservations,
  weeklyCosts,
  weeklyRevenue,
  type InboxItem,
  type Post,
  type TycoonState,
} from '../../tycoon/engine';
import { Icon, type IconName } from '../career/Icon';
import { ConfirmDialog, useModal } from '../career/ConfirmDialog';
import type { Updates } from '../updates';
import { ProjectDossier, STATUS_LABEL, statusTone } from './ProjectDossier';
import { OutcomeView, Stars, Voices } from './OutcomeView';
import { KIND_ICON, SitePlan } from './SitePlan';
import type { TycoonSession } from './useTycoonSession';

type Tab = 'projets' | 'equipe' | 'materiel' | 'portefeuille' | 'portfolio' | 'journal';

const TABS: [Tab, string, IconName][] = [
  ['projets', 'Projets', 'briefcase'],
  ['equipe', 'Équipe', 'users'],
  ['materiel', 'Matériel', 'server'],
  ['portefeuille', 'Offres', 'tag'],
  ['portfolio', 'Portfolio', 'trophy'],
  ['journal', 'Journal', 'list'],
];

interface Props {
  session: TycoonSession;
  updates: Updates;
  onHome(): void;
}

function postLabel(s: TycoonState, p: Post): string {
  if (!p) return 'Libre';
  if (p.type === 'sales') return 'Vente';
  if (p.type === 'support') return 'Support';
  return s.tasks.find((t) => t.id === p.taskId)?.label ?? 'Tâche';
}

export function TycoonApp({ session, onHome }: Props) {
  const s = session.world;
  const readOnly = session.role !== 'writer';
  const [tab, setTab] = useState<Tab>('projets');
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [selectedEquip, setSelectedEquip] = useState<string | null>(null);
  const [cut, setCut] = useState(false);
  const [templateForOffer, setTemplateForOffer] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const visible = s.projects.filter((p) => p.status !== 'upcoming');
  const current = visible.find((p) => p.id === selectedProject) ?? visible.find((p) => p.status === 'signed' || p.status === 'correction' || p.status === 'brief') ?? visible[visible.length - 1];
  const blocking = blockingItem(s);
  const briefs = s.inbox.filter((i) => i.kind === 'brief').length;
  const costs = weeklyCosts(s);
  const revenue = weeklyRevenue(s);
  const next = deadlines(s)[0];
  const idle = s.staff.filter((x) => !x.post).map((x) => staffName(x.id));

  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [tab]);

  // L'aperçu de coupure ne survit pas au passage d'une semaine.
  useEffect(() => setCut(false), [s.week]);

  const cutNote = useMemo(() => {
    if (!cut || !current || projectDef(current.id).family !== 'event' || !current.quoteId) return null;
    const sim = simulateEvent(s, current.id);
    return sim.cutFacts.slice(1).join(' ') || null;
  }, [cut, current, s]);

  const goTab = (t: Tab) => setTab(t);

  return (
    <div className="tycoon">
      <header className="t-top">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            <Icon name="rack" size={22} />
          </span>
          <div>
            <h1>IdleDataLab</h1>
            <p className="muted small">Ton hébergeur · saison pilote</p>
          </div>
        </div>
        <dl className="t-kpis">
          <div>
            <dt>Semaine</dt>
            <dd>
              <strong>{s.week > SEASON_WEEKS ? `${s.week}` : `${s.week}/${SEASON_WEEKS}`}</strong>
            </dd>
          </div>
          <div>
            <dt>Trésorerie</dt>
            <dd>
              <strong className={s.cash < 0 ? 'neg' : ''}>{eur(s.cash)}</strong>
              <span className="muted small">
                {revenue - costs.total >= 0 ? '+' : '−'}
                {eur(Math.abs(revenue - costs.total))}/sem
              </span>
            </dd>
          </div>
          <div>
            <dt>Prochaine échéance</dt>
            <dd>{next ? <span>{`S${next.week} · ${next.label}`}</span> : <span className="muted">Aucune</span>}</dd>
          </div>
          <div>
            <dt>Équipe</dt>
            <dd className="t-team">
              {s.staff.map((x) => (
                <span key={x.id} className={`chip ${x.post ? 'chip-ok' : 'chip-warn'}`}>
                  {staffName(x.id)} · {x.post?.type === 'task' ? 'Tâche' : postLabel(s, x.post)}
                </span>
              ))}
            </dd>
          </div>
        </dl>
        <div className="t-top-actions">
          <button type="button" className="icon-btn tip-below" aria-label="Accueil" data-tip="Accueil" onClick={onHome}>
            <Icon name="home" />
          </button>
        </div>
      </header>

      {session.role === 'reader' && (
        <p className="banner" role="status">
          L’entreprise est ouverte dans un autre onglet. Cet onglet est en lecture seule et prendra le relais quand l’autre sera fermé.
        </p>
      )}
      {session.persistence === 'unavailable' && (
        <p className="banner" role="status">
          Sauvegarde du navigateur indisponible : exporte ta partie depuis le journal pour la garder.
        </p>
      )}
      {session.notice && (
        <div className={`notice notice-${session.notice.kind}`} role={session.notice.kind === 'error' ? 'alert' : 'status'}>
          <span>{session.notice.text}</span>
          <button type="button" className="icon-btn" aria-label="Fermer le message" onClick={session.dismissNotice}>
            ✕
          </button>
        </div>
      )}

      <main className="t-main">
        <section className="t-site panel" aria-labelledby="t-site-title">
          <div className="t-site-head">
            <h2 id="t-site-title">Ta salle</h2>
            <p className="muted small">
              Deux circuits électriques. Les machines d’un même circuit perdent leur alimentation ensemble.
            </p>
          </div>
          <SitePlan
            world={s}
            selected={selectedEquip}
            onSelect={setSelectedEquip}
            onBuyRack={() => session.run(buyRack)}
            cut={cut}
            cutNote={cutNote}
            readOnly={readOnly}
          />
          <Legend s={s} />
          {selectedEquip && equipmentById(s, selectedEquip) && <EquipDetail session={session} eid={selectedEquip} readOnly={readOnly} onClose={() => setSelectedEquip(null)} />}
        </section>

        <aside className="t-side panel" aria-label="Gestion">
          <div className="t-tabs" role="tablist" aria-label="Sections">
            {TABS.map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`ttab-${id}`}
                aria-selected={tab === id}
                aria-controls="t-panel"
                className={`tab${tab === id ? ' active' : ''}`}
                onClick={() => setTab(id)}
              >
                <span className="tab-icon">
                  <Icon name={icon} size={18} />
                  {id === 'projets' && briefs > 0 && <span className="badge" aria-hidden="true">{briefs}</span>}
                </span>
                <span className="tab-label">{label}</span>
                {id === 'projets' && briefs > 0 && <span className="sr-only">, {briefs} brief{briefs > 1 ? 's' : ''} à étudier</span>}
              </button>
            ))}
          </div>
          <div className="t-panel" id="t-panel" role="tabpanel" aria-labelledby={`ttab-${tab}`} ref={panel} tabIndex={-1}>
            {tab === 'projets' && (
              <>
                <h2 className="sr-only">Projets</h2>
                <ul className="project-list">
                  {visible.map((p) => (
                    <li key={p.id}>
                      <button type="button" className={`project-pick${current?.id === p.id ? ' active' : ''}`} aria-pressed={current?.id === p.id} onClick={() => setSelectedProject(p.id)}>
                        <span>{projectDef(p.id).title}</span>
                        <span className={`chip chip-${statusTone(p)}`}>{STATUS_LABEL[p.status]}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {current && (
                  <ProjectDossier
                    key={current.id}
                    session={session}
                    project={current}
                    readOnly={readOnly}
                    previewCut={cut}
                    onPreviewCut={setCut}
                    onGoTab={(t) => {
                      if (t === 'portefeuille') setTemplateForOffer(s.templates.find((x) => x.fromProject === current.id)?.id ?? null);
                      goTab(t);
                    }}
                  />
                )}
              </>
            )}
            {tab === 'equipe' && <TeamPanel session={session} readOnly={readOnly} />}
            {tab === 'materiel' && <HardwarePanel session={session} readOnly={readOnly} />}
            {tab === 'portefeuille' && <OffersPanel session={session} readOnly={readOnly} templateId={templateForOffer} />}
            {tab === 'portfolio' && (
              <PortfolioPanel
                s={s}
                onVariant={(tid) => {
                  setTemplateForOffer(tid);
                  goTab('portefeuille');
                }}
              />
            )}
            {tab === 'journal' && <JournalPanel session={session} readOnly={readOnly} />}
          </div>
        </aside>
      </main>

      <footer className="t-bottom panel">
        <ol className="weeks" aria-label="Calendrier de la saison">
          {Array.from({ length: Math.max(SEASON_WEEKS, s.week) }, (_, i) => i + 1).map((w) => {
            const evs = deadlines(s).filter((d) => d.week === w);
            return (
              <li key={w} className={`${w < s.week ? 'past' : ''}${w === s.week ? ' now' : ''}${evs.length ? ' has-ev' : ''}`} aria-current={w === s.week ? 'date' : undefined} title={evs.map((e) => e.label).join(' · ') || undefined}>
                <span className="week-n">S{w}</span>
                {evs.length > 0 && <i className="ev-dot" aria-hidden="true" />}
                {evs.length > 0 && <span className="sr-only">: {evs.map((e) => e.label).join(', ')}</span>}
              </li>
            );
          })}
        </ol>
        <div className="advance">
          <p className="muted small">
            Cette semaine : {eur(revenue)} d’abonnements, {eur(costs.total)} de charges.
            {idle.length > 0 && ` ${idle.join(' et ')} ${idle.length > 1 ? 'n’ont' : 'n’a'} pas de poste.`}
          </p>
          <button type="button" className="btn btn-primary btn-advance" disabled={readOnly || !!blocking} onClick={() => session.run(advanceWeek)}>
            <span className="btn-line">
              <Icon name="forward" size={18} /> {advanceLabel(s)}
            </span>
          </button>
        </div>
      </footer>

      <InboxDialog session={session} item={blocking} readOnly={readOnly} />
    </div>
  );
}

function Legend({ s }: { s: TycoonState }) {
  const projects = s.projects.filter((p) => s.reservations.some((r) => r.owner.kind === 'project' && r.owner.id === p.id));
  return (
    <ul className="legend t-legend" aria-label="Légende des réservations">
      {projects.map((p) => (
        <li key={p.id}>
          <i className={`tone-p-${p.id}`} /> {projectDef(p.id).title}
        </li>
      ))}
      <li>
        <i className="tone-sub" /> Abonnés
      </li>
      <li>
        <i className="tone-free" /> Libre
      </li>
    </ul>
  );
}

function EquipDetail({ session, eid, readOnly, onClose }: { session: TycoonSession; eid: string; readOnly: boolean; onClose(): void }) {
  const s = session.world;
  const e = equipmentById(s, eid)!;
  const def = EQUIPMENT[e.kind];
  const services = servicesOn(s, eid);
  const circuit = circuitOf(e);
  const together = s.equipment.filter((x) => x.id !== e.id && circuitOf(x) === circuit && x.status === 'online').map((x) => x.label);
  const other = SLOTS.find((x) => x.id !== e.slot)!;
  const moveWhy = e.status !== 'online' ? 'Installation en attente.' : canPlace(s, e.kind, other.id);
  const free = freeUnits(s, e);
  return (
    <section className="equip-detail" aria-labelledby="equip-title">
      <header>
        <h3 id="equip-title">
          <Icon name={KIND_ICON[e.kind]} size={18} /> {e.label} · {def.name}
        </h3>
        <button type="button" className="icon-btn" aria-label="Fermer la fiche" onClick={onClose}>
          ✕
        </button>
      </header>
      <p className="small">
        Circuit {circuit} · {e.status === 'online' ? 'en service' : 'commandé, en attente d’installation'} · {free}/{def.capacity} {def.unit} libres.
      </p>
      <p className="small">{def.blurb}</p>
      <p className="small">{services.length ? `Sert : ${services.join(', ')}.` : 'Ne sert encore aucun service.'}</p>
      <p className="small">
        {together.length
          ? `Si le circuit ${circuit} tombe, ${together.length > 1 ? 'ces machines perdront' : 'cette machine perdra'} aussi l’alimentation : ${together.join(', ')}.`
          : `Seule machine en service sur le circuit ${circuit}.`}
      </p>
      <div className="actions">
        {e.moveTo ? (
          <button type="button" className="btn btn-small" disabled={readOnly} onClick={() => session.run((w) => cancelMove(w, eid))}>
            Annuler le déplacement
          </button>
        ) : (
          <button type="button" className="btn btn-small" disabled={readOnly || !!moveWhy} onClick={() => session.run((w) => moveEquipment(w, eid, other.id))}>
            Déplacer vers le circuit {other.circuit}
            <small>{moveWhy ?? (services.length ? 'Fenêtre de maintenance : une semaine sans service' : '1 semaine de Malik')}</small>
          </button>
        )}
      </div>
    </section>
  );
}

function TeamPanel({ session, readOnly }: { session: TycoonSession; readOnly: boolean }) {
  const s = session.world;
  const tickets = s.subscribers.filter((x) => x.status === 'active' && x.ticket === 'open').length;
  return (
    <div className="stack">
      <h2>Équipe</h2>
      <p className="muted small">Une personne occupe un seul poste par semaine. Une tâche avance d’une semaine quand tu avances le calendrier.</p>
      {STAFF.map((d) => {
        const st = s.staff.find((x) => x.id === d.id)!;
        const value = !st.post ? '' : st.post.type === 'task' ? `task:${st.post.taskId}` : st.post.type;
        const tasks = s.tasks.filter((t) => d.skills.includes(t.skill));
        return (
          <div key={d.id} className="person">
            <div className="person-head">
              <span className="item-icon" aria-hidden="true">
                <Icon name="users" size={20} />
              </span>
              <div>
                <h3>{d.name}</h3>
                <p className="muted small">
                  {d.title} · {d.skills.map((k) => SKILL_LABEL[k]).join(', ')}
                </p>
              </div>
            </div>
            <label htmlFor={`post-${d.id}`} className="small">
              Poste cette semaine
            </label>
            <select
              id={`post-${d.id}`}
              value={value}
              disabled={readOnly}
              onChange={(ev) => {
                const v = ev.target.value;
                const p: Post = v === '' ? null : v === 'sales' ? { type: 'sales' } : v === 'support' ? { type: 'support' } : { type: 'task', taskId: v.slice(5) };
                session.run((w) => assign(w, d.id, p));
              }}
            >
              <option value="">Libre</option>
              {d.skills.includes('sales') && <option value="sales">Vente : tous les prospects étudient tes offres</option>}
              {d.skills.includes('support') && <option value="support">Support : jusqu’à 3 demandes ({tickets} ouverte{tickets > 1 ? 's' : ''})</option>}
              {tasks.map((t) => {
                const other = s.staff.find((x) => x.id !== d.id && x.post?.type === 'task' && x.post.taskId === t.id);
                const block = blockedBy(s, t);
                return (
                  <option key={t.id} value={`task:${t.id}`} disabled={!!other || !!block}>
                    {t.label} · {t.weeksLeft} sem.{other ? ` (déjà ${staffName(other.id)})` : block ? ` (${block})` : ''}
                  </option>
                );
              })}
            </select>
          </div>
        );
      })}
      {s.tasks.length > 0 && (
        <>
          <h3>Tâches ouvertes</h3>
          <ul className="plain-list">
            {s.tasks.map((t) => {
              const who = s.staff.find((x) => x.post?.type === 'task' && x.post.taskId === t.id);
              return (
                <li key={t.id}>
                  {t.label} · <span className="muted">{SKILL_LABEL[t.skill]}</span> · {who ? staffName(who.id) : <span className="warn-text">personne</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function HardwarePanel({ session, readOnly }: { session: TycoonSession; readOnly: boolean }) {
  const s = session.world;
  return (
    <div className="stack">
      <h2>Matériel</h2>
      <p className="muted small">Le prix est payé à la commande. Malik installe une machine par semaine ; la baie B et sa première machine forment un seul chantier.</p>
      {s.rackB === 'none' && (
        <div className="shop-item">
          <span className="item-icon" aria-hidden="true">
            <Icon name="rack" size={20} />
          </span>
          <div>
            <h3>Baie équipée sur B</h3>
            <p className="muted small">8U sur le second circuit : de quoi survivre à une coupure de A.</p>
          </div>
          <button type="button" className="btn" disabled={readOnly || s.cash < RACK_PRICE} onClick={() => session.run(buyRack)}>
            Commander
            <small>{eur(RACK_PRICE)}</small>
          </button>
        </div>
      )}
      {(Object.keys(EQUIPMENT) as EquipKind[]).map((k) => {
        const d = EQUIPMENT[k];
        return (
          <div key={k} className="shop-item">
            <span className="item-icon" aria-hidden="true">
              <Icon name={KIND_ICON[k]} size={20} />
            </span>
            <div>
              <h3>{d.name}</h3>
              <p className="muted small">
                {d.blurb} {d.capacity} {d.unit}, {d.u}U.
              </p>
            </div>
            <div className="buy-col">
              {SLOTS.map((slot) => {
                const why = canPlace(s, k, slot.id as SlotId) ?? (s.cash < d.price ? `Il manque ${eur(d.price - s.cash)}.` : null);
                return (
                  <button key={slot.id} type="button" className="btn btn-small" disabled={readOnly || !!why} title={why ?? undefined} onClick={() => session.run((w) => buyEquipment(w, k, slot.id))}>
                    Sur {slot.circuit} · {eur(d.price)}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <h3>Chantiers</h3>
      {s.tasks.filter((t) => t.skill === 'install').length === 0 ? (
        <p className="muted small">Aucun chantier en attente.</p>
      ) : (
        <ul className="plain-list">
          {s.tasks
            .filter((t) => t.skill === 'install')
            .map((t) => {
              const who = s.staff.find((x) => x.post?.type === 'task' && x.post.taskId === t.id);
              const block = blockedBy(s, t);
              return (
                <li key={t.id} className="row-between">
                  <span>
                    {t.label}
                    {block && <span className="muted small"> · {block}</span>}
                  </span>
                  {who ? (
                    <span className="chip chip-ok">{staffName(who.id)}</span>
                  ) : (
                    <button type="button" className="btn btn-small" disabled={readOnly || !!block} onClick={() => session.run((w) => assign(w, 'malik', { type: 'task', taskId: t.id }))}>
                      Confier à Malik
                    </button>
                  )}
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}

function euros(v: string): number {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

function OffersPanel({ session, readOnly, templateId }: { session: TycoonSession; readOnly: boolean; templateId: string | null }) {
  const s = session.world;
  const tpl = s.templates.find((t) => t.id === templateId) ?? null;
  const [name, setName] = useState(tpl ? tpl.name : '');
  const [family, setFamily] = useState<Family>(tpl?.family ?? 'event');
  const [tier, setTier] = useState<Tier>(tpl?.tier ?? 'standard');
  const [price, setPrice] = useState('90');
  const [template, setTemplate] = useState<string>(tpl?.id ?? '');
  const [prices, setPrices] = useState<Record<string, string>>({});
  const tplOptions = s.templates.filter((t) => t.family === family);
  const costs = weeklyCosts(s);
  const subs = s.subscribers;
  return (
    <div className="stack">
      <h2>Offres et abonnés</h2>
      <div className="week-bill">
        <h3>Semaine type</h3>
        <dl className="specs">
          <dt>Abonnements</dt>
          <dd>{eur(weeklyRevenue(s))}</dd>
          <dt>Salaires</dt>
          <dd>−{eur(costs.salaries)}</dd>
          <dt>Local</dt>
          <dd>−{eur(costs.rent)}</dd>
          <dt>Consommation</dt>
          <dd>−{eur(costs.power)}</dd>
          <dt>Support</dt>
          <dd>−{eur(costs.support)}</dd>
        </dl>
      </div>

      {s.offers.map((o) => {
        const st = offerStats(s, o.id);
        const machines = new Set(subs.filter((x) => x.offerId === o.id && x.status === 'active').flatMap((x) => subscriberReservations(s, x.id).map((r) => equipmentById(s, r.equipId)?.label)));
        return (
          <article key={o.id} className="offer">
            <header className="row-between">
              <h3>{o.name}</h3>
              <span className={`chip ${o.status === 'published' ? 'chip-ok' : 'chip-warn'}`}>{o.status === 'published' ? 'Publiée' : 'En conception'}</span>
            </header>
            <p className="muted small">
              {FAMILY_LABEL[o.family]} · {o.family === 'event' ? TIER_LABEL[o.tier] : 'copie distincte'} · {eur(o.price)}/semaine
            </p>
            <dl className="specs">
              <dt>Abonnés actifs</dt>
              <dd>{st.active}</dd>
              <dt>Revenu encaissé</dt>
              <dd>{eur(st.revenue)}</dd>
              {st.gone > 0 && (
                <>
                  <dt>Partis</dt>
                  <dd>{st.gone}</dd>
                </>
              )}
              <dt>Machines</dt>
              <dd>{machines.size ? [...machines].join(', ') : 'aucune pour l’instant'}</dd>
            </dl>
            {s.receptions[o.id] && <Voices voices={s.receptions[o.id].slice(0, 1)} />}
            <form
              className="inline-form"
              onSubmit={(ev) => {
                ev.preventDefault();
                const v = euros(prices[o.id] ?? String(o.price / 100));
                session.run((w) => setOfferPrice(w, o.id, v));
              }}
            >
              <label htmlFor={`price-${o.id}`}>Tarif hebdomadaire (€)</label>
              <div className="inline-row">
                <input id={`price-${o.id}`} inputMode="decimal" value={prices[o.id] ?? String(o.price / 100)} onChange={(e) => setPrices({ ...prices, [o.id]: e.target.value })} disabled={readOnly} />
                <button type="submit" className="btn btn-small" disabled={readOnly}>
                  Changer
                </button>
              </div>
            </form>
          </article>
        );
      })}

      <form
        className="offer-form"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (session.run((w) => createOffer(w, { name, family, tier, price: euros(price), templateId: template || null }))) setName('');
        }}
      >
        <h3>Nouvelle offre</h3>
        <label htmlFor="offer-name">Nom de l’offre</label>
        <input id="offer-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} disabled={readOnly} required />
        <label htmlFor="offer-family">Famille</label>
        <select
          id="offer-family"
          value={family}
          disabled={readOnly}
          onChange={(e) => {
            setFamily(e.target.value as Family);
            setTemplate('');
          }}
        >
          {(Object.keys(FAMILY_LABEL) as Family[]).map((f) => (
            <option key={f} value={f}>
              {FAMILY_LABEL[f]}
            </option>
          ))}
        </select>
        {family === 'event' && (
          <fieldset>
            <legend>Niveau de service</legend>
            {(Object.keys(TIER_LABEL) as Tier[]).map((t) => (
              <label key={t} className="check">
                <input type="radio" name="tier" value={t} checked={tier === t} onChange={() => setTier(t)} disabled={readOnly} /> {TIER_LABEL[t]}
              </label>
            ))}
          </fieldset>
        )}
        <label htmlFor="offer-price">Tarif hebdomadaire (€)</label>
        <input id="offer-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} disabled={readOnly} required />
        <label htmlFor="offer-tpl">Point de départ</label>
        <select id="offer-tpl" value={template} onChange={(e) => setTemplate(e.target.value)} disabled={readOnly}>
          <option value="">Conception vierge (1 semaine d’Inès)</option>
          {tplOptions.map((t) => (
            <option key={t.id} value={t.id}>
              Modèle « {t.name} » (publiée tout de suite)
            </option>
          ))}
        </select>
        <p className="muted small">
          Segments :{' '}
          {COHORTS.filter((c) => c.family === family)
            .map((c) => `${c.label.toLowerCase()} (plafond ${eur(c.maxPrice)}${c.needsTier ? ', niveau continuité' : ''}${c.needsRef ? `, ${REFERENCE_LABEL[c.needsRef].toLowerCase()}` : ''})`)
            .join(' ; ')}
          . Ce que pensent les prospects se découvre après publication.
        </p>
        <button type="submit" className="btn btn-primary" disabled={readOnly || !name.trim()}>
          {template ? 'Publier l’offre' : 'Lancer la conception'}
        </button>
      </form>

      <h3>Abonnés</h3>
      {subs.length === 0 ? (
        <p className="muted small">Aucun abonné pour l’instant.</p>
      ) : (
        <ul className="plain-list">
          {subs.map((x) => (
            <li key={x.id}>
              <strong>{x.name}</strong> · {eur(x.price)}/sem · {x.status === 'active' ? `${x.served}/${x.term} semaines` : 'parti'}
              {x.ticket === 'open' && <span className="chip chip-warn">Demande de support</span>}
              {x.goneReason && <span className="muted small"> · {x.goneReason}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PortfolioPanel({ s, onVariant }: { s: TycoonState; onVariant(tid: string): void }) {
  const done = s.projects.filter((p) => p.outcome);
  return (
    <div className="stack">
      <h2>Portfolio</h2>
      {s.refs.length > 0 && (
        <p className="small">
          Références : {s.refs.map((r) => REFERENCE_LABEL[r]).join(', ')}.
        </p>
      )}
      {done.length === 0 && <p className="muted small">Ton premier projet livré apparaîtra ici, avec son plan et l’avis du client.</p>}
      {done.map((p) => {
        const def = projectDef(p.id);
        const tpl = s.templates.find((t) => t.fromProject === p.id);
        return (
          <article key={p.id} className="portfolio-item">
            <header className="row-between">
              <h3>{def.title}</h3>
              <Stars n={p.outcome!.rating} />
            </header>
            <p className="muted small">
              {def.org} · devis {projectDef(p.id).quotes.find((q) => q.id === p.quoteId)?.name} · semaine {p.outcome!.week}
            </p>
            <p className="small">{p.outcome!.voices[0].text}</p>
            {tpl ? (
              <div className="tpl">
                <p className="small">
                  Modèle « {tpl.name} » · {tpl.recipe.join(' · ')}
                </p>
                <button type="button" className="btn btn-small" onClick={() => onVariant(tpl.id)}>
                  Lancer une variante en offre
                </button>
              </div>
            ) : null}
            {s.subscribers.some((x) => s.offers.find((o) => o.id === x.offerId)?.templateId === tpl?.id && tpl) && (
              <p className="muted small">
                Abonnements issus de ce projet : {s.subscribers.filter((x) => tpl && s.offers.find((o) => o.id === x.offerId)?.templateId === tpl.id).length}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function JournalPanel({ session, readOnly }: { session: TycoonSession; readOnly: boolean }) {
  const s = session.world;
  const [confirmNew, setConfirmNew] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const ledger = s.ledger.slice(-14).reverse();
  return (
    <div className="stack">
      <h2>Journal</h2>
      <ol className="journal" reversed>
        {s.journal
          .slice()
          .reverse()
          .slice(0, 40)
          .map((j, i) => (
            <li key={i}>
              <span className="muted small">S{j.week}</span> {j.text}
            </li>
          ))}
      </ol>
      <h3>Dernières écritures</h3>
      <ul className="plain-list ledger">
        {ledger.map((e) => (
          <li key={e.id} className="row-between">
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
      <h3>Partie</h3>
      <div className="actions">
        <button type="button" className="btn" onClick={session.exportSave}>
          Exporter (JSON)
        </button>
        <button type="button" className="btn" disabled={readOnly} onClick={() => file.current?.click()}>
          Importer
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

function InboxDialog({ session, item, readOnly }: { session: TycoonSession; item: InboxItem | null; readOnly: boolean }) {
  const s = session.world;
  const ref = useModal(!!item && !readOnly);
  const p = item?.kind === 'debrief' ? s.projects.find((x) => x.id === item.ref) : null;
  const report = item?.kind === 'season' ? seasonReport(s) : null;
  return (
    <dialog ref={ref} className="dialog t-dialog" aria-labelledby="inbox-title" onCancel={(e) => e.preventDefault()}>
      {item && (
        <>
          <h2 id="inbox-title">{item.title}</h2>
          {p && p.outcome && <OutcomeView s={s} p={p} />}
          {item.kind === 'reception' && item.ref && s.receptions[item.ref] && <Voices voices={s.receptions[item.ref]} />}
          {report && (
            <div className="season">
              <dl className="specs">
                <dt>Trésorerie</dt>
                <dd>{eur(report.cash)}</dd>
                <dt>Catalogue</dt>
                <dd>
                  {eur(report.catalogueRevenue)} encaissés, {eur(report.catalogueCost)} de support
                </dd>
                <dt>Meilleur témoignage</dt>
                <dd>{report.bestReview ? `${report.bestReview.project} : ${report.bestReview.text}` : 'aucun'}</dd>
                <dt>Promesse manquée</dt>
                <dd>{report.missed ?? 'aucune'}</dd>
                <dt>Prospects perdus</dt>
                <dd>
                  {report.refused.price} pour le tarif, {report.refused.tier} pour le niveau, {report.refused.ref} faute de référence, {report.refused.waiting} faute de place
                </dd>
              </dl>
              <h3>Objectif de découverte</h3>
              <ul className="results">
                <li className={report.goals.custom ? 'ok' : 'ko'}>
                  <Icon name={report.goals.custom ? 'check' : 'alert'} size={16} /> Livrer un projet sur mesure
                </li>
                <li className={report.goals.subscriber ? 'ok' : 'ko'}>
                  <Icon name={report.goals.subscriber ? 'check' : 'alert'} size={16} /> Exploiter une offre avec au moins un abonné actif
                </li>
                <li className={report.goals.positive ? 'ok' : 'ko'}>
                  <Icon name={report.goals.positive ? 'check' : 'alert'} size={16} /> Finir avec une trésorerie positive
                </li>
              </ul>
              <p className="muted small">La partie reste ouverte : tu peux continuer à exploiter ton site.</p>
            </div>
          )}
          <div className="actions">
            <button type="button" className="btn btn-primary" data-autofocus onClick={() => session.run((w) => ack(w, item.id))}>
              {item.kind === 'season' ? 'Continuer à exploiter' : 'Continuer'}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}


