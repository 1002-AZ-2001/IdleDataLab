/** Onglet Recherche : arbre par famille et formation. */
import { useState } from 'react';
import { RESEARCH_FAMILIES, STAFF, UPGRADES } from '../../../content/hardware';
import { nextPartYear, num, research, researchItems, researchPerWeek, train, trainCost, type ResearchItem } from '../../../game/engine';
import { Icon, famStyle, type IconName } from '../../common/Icon';
import { Fold } from '../Fold';
import type { GameSession } from '../useGameSession';
import { othersLabel } from './format';
import { Skill } from './parts';

function ResearchRow({ it, rp, readOnly, onDo }: { it: ResearchItem; rp: number; readOnly: boolean; onDo(): void }) {
  const state = it.state === 'done' ? 'is-done' : it.state === 'locked' ? 'is-locked' : 'is-ready';
  return (
    <li className={`g-row g-res g-node ${state}`}>
      <span className="g-node-dot" aria-hidden="true">
        {it.state === 'done' ? <Icon name="check" size={12} /> : it.state === 'locked' ? <Icon name="lock" size={11} /> : null}
      </span>
      <span className="g-res-text">
        <strong>{it.label}</strong>
        <span className="g-sub">{it.blurb}</span>
      </span>
      {it.state === 'done' ? (
        <span className="g-res-done">Fait</span>
      ) : it.state === 'locked' ? (
        <span className="g-sub g-res-lock">{it.lock}</span>
      ) : (
        <button type="button" className="btn" disabled={readOnly || rp < it.cost} onClick={onDo}>
          Rechercher · {num(it.cost)} pts
        </button>
      )}
    </li>
  );
}

interface ResearchFamily {
  id: string;
  label: string;
  icon: IconName;
  items: ResearchItem[];
}

/** Famille d'une amélioration dans l'onglet Recherche (lot 23). */
function upFamily(itemId: string): string {
  const e = UPGRADES.find((u) => `up:${u.id}` === itemId)?.effect;
  if (e === 'routeCost' || e === 'shipDelay' || e === 'export') return 'logistique';
  if (e === 'audience') return 'etudes';
  if (e === 'catReview' || e === 'catSales' || e === 'catFab') return 'categories';
  if (e === 'patent') return 'brevets';
  if (e === 'slotTech' || e === 'slotCost') return 'materiel';
  return 'up';
}

/** Points de recherche : arbre par famille (architectures, composants, améliorations) et formation. */
export function Research({ session, readOnly }: { session: GameSession; readOnly: boolean }) {
  const s = session.world;
  const items = researchItems(s);
  const per = researchPerWeek(s);
  const next = nextPartYear(s);
  const [filter, setFilter] = useState<string>('todo');
  const doIt = (id: string) => session.run((w) => research(w, id));
  const fams: ResearchFamily[] = [
    { id: 'arch', label: 'Architectures', icon: 'cube' as IconName, items: items.filter((x) => x.kind === 'arch') },
    ...RESEARCH_FAMILIES.map((sl) => ({ id: sl.id, label: sl.label, icon: sl.icon as IconName, items: items.filter((x) => x.slot === sl.id) })),
    { id: 'up', label: 'Améliorations', icon: 'wrench' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'up') },
    // Lot 23 : nouvelles familles de recherche.
    { id: 'logistique', label: 'Logistique', icon: 'box' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'logistique') },
    { id: 'etudes', label: 'Études de marché', icon: 'users' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'etudes') },
    { id: 'categories', label: 'Technologies par catégorie', icon: 'cpu' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'categories') },
    { id: 'brevets', label: 'Brevets', icon: 'flag' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'brevets') },
    { id: 'materiel', label: 'Matériel', icon: 'cpu' as IconName, items: items.filter((x) => x.kind === 'upgrade' && upFamily(x.id) === 'materiel') },
  ].filter((f) => f.items.length > 0);
  const ready = (f: ResearchFamily) => f.items.filter((x) => x.state === 'ready').length;
  const todo = fams.filter((f) => ready(f) > 0);
  const shown = filter === 'todo' ? todo : filter === 'all' ? fams : fams.filter((f) => f.id === filter);
  const chip = (id: string, label: string, icon?: IconName, count?: number) => (
    <button key={id} type="button" className="g-chip" aria-pressed={filter === id} onClick={() => setFilter(id)} style={icon ? famStyle(id) : undefined}>
      {icon && <Icon name={icon} size={14} />}
      {label}
      {count ? <b>{count}</b> : null}
    </button>
  );
  return (
    <div className="g-stack">
      <dl className="g-kpis">
        <div>
          <dt>
            <Icon name="test" size={16} /> Points de recherche
          </dt>
          <dd>{num(s.rp)}</dd>
        </div>
        <div>
          <dt>Cette semaine</dt>
          <dd>
            +{num(per.dev + per.staff + per.contracts)}
            <small>
              {' '}
              · dév. {per.dev} · chercheurs {per.staff} · contrats {per.contracts}
            </small>
          </dd>
        </div>
      </dl>
      <p className="g-sub">Le développement et tes chercheurs rapportent des points chaque semaine.</p>

      <div className="g-chips" role="group" aria-label="Filtrer la recherche">
        {chip('todo', 'À rechercher', undefined, todo.reduce((a, f) => a + ready(f), 0))}
        {chip('all', 'Tout')}
        {fams.filter((f) => ready(f) > 0 || filter === f.id).map((f) => chip(f.id, f.label, f.icon, ready(f)))}
      </div>

      {shown.length === 0 ? (
        <p className="g-sub">{next ? `Rien à rechercher pour l’instant. Prochains composants en ${next}.` : 'Tout est recherché.'}</p>
      ) : (
        shown.map((f) => {
          const doneN = f.items.filter((x) => x.state === 'done').length;
          const rows = (list: ResearchItem[]) => (
            <ul className="g-list g-tree-list">
              {list.map((it) => (
                <ResearchRow key={it.id} it={it} rp={s.rp} readOnly={readOnly} onDo={() => doIt(it.id)} />
              ))}
            </ul>
          );
          const others = f.items.filter((x) => x.state !== 'ready');
          return (
            <Fold
              key={`${filter}:${f.id}`}
              className="g-chart g-tree"
              open={filter !== 'all' || ready(f) > 0}
              style={famStyle(f.id)}
              title={
                <>
                  <span className="g-fam is-sm">
                    <Icon name={f.icon} size={15} />
                  </span>
                  <span className="g-tree-title">{f.label}</span>
                  <span className="g-sub">
                    {doneN}/{f.items.length}
                    {ready(f) ? ` · ${ready(f)} à rechercher` : ''}
                  </span>
                </>
              }
            >
              {ready(f) > 0 ? (
                <>
                  {rows(f.items.filter((x) => x.state === 'ready'))}
                  {others.length > 0 && (
                    <Fold className="g-others" title={othersLabel(doneN, others.length - doneN)}>
                      {rows(others)}
                    </Fold>
                  )}
                </>
              ) : (
                rows(f.items)
              )}
            </Fold>
          );
        })
      )}

      {s.staff.length === 0 ? (
        <section className="g-chart">
          <h3>Formation</h3>
          <p className="g-sub">Recrute une équipe (onglet Entreprise) pour la former : +{STAFF.train.gain} sur une compétence, salaire ajusté.</p>
        </section>
      ) : (
        <Fold
          className="g-chart"
          title={
            <>
              <strong>Formation</strong>
              <span className="g-sub">
                {s.staff.length} employé{s.staff.length > 1 ? 's' : ''}
              </span>
            </>
          }
        >
          <ul className="g-list">
            {s.staff.map((e) => {
              const cost = trainCost(e);
              const stats = e.role === 'chercheur' ? (['research'] as const) : (['tech', 'design'] as const);
              return (
                <li key={e.id} className="g-row g-person">
                  <span>
                    <strong>{e.name}</strong>
                    <Skill tech={e.tech} design={e.design} research={e.research} />
                  </span>
                  <span className="g-person-end">
                    {stats.map((st) => (
                      <button key={st} type="button" className="btn" disabled={readOnly || s.rp < cost} onClick={() => session.run((w) => train(w, e.id, st))}>
                        +{STAFF.train.gain} {st === 'tech' ? 'Technique' : st === 'design' ? 'Design' : 'Recherche'} · {cost} pts
                      </button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </Fold>
      )}
    </div>
  );
}
