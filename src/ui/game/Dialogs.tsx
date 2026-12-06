/**
 * Fenêtres de décision : nouveau produit, matériel, style, sortie, messages.
 * Le temps est arrêté tant qu'une fenêtre est ouverte ; chaque choix est validé par le moteur.
 */
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ARCHS, AUDIENCES, EFFORT, PRICES, PHASES, effortTotal, slotsOf, styleOf, type ArchId, type AudienceId, type PriceId, type StyleOption } from '../../content/hardware';
import {
  styleOptions,
  researchItems,
  affinityKnown,
  announcedRivals,
  archDef,
  companyDef,
  dateLabel,
  lineEffect,
  linesFor,
  nextLineName,
  campaignsFor,
  showOf,
  standsFor,
  archLock,
  locationDef,
  phaseWeeks,
  audienceDef,
  eur,
  modulesCost,
  num,
  calYear,
  eraOf,
  nextPartYear,
  partCost,
  partsAvailable,
  phasePoints,
  unitCostOf,
  unitPriceOf,
  type GameState,
  type InboxItem,
  type Product,
  type Style,
} from '../../game/engine';
import { HYPE, type StandId } from '../../content/business';
import { useModal } from '../common/ConfirmDialog';
import { Icon, famStyle, type IconName } from '../common/Icon';

const ic = (n: string) => n as IconName;

export function Modal({
  title,
  kicker,
  onClose,
  onDigit,
  onSubmit,
  children,
  footer,
  className = '',
}: {
  title: string;
  kicker?: string;
  onClose(): void;
  onDigit?(n: number): void;
  onSubmit?(): void;
  children: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  const ref = useModal(true);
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

/** Nom de l'entreprise : renommer (gratuit) ou choisir à la création d'une partie. */
export function CompanyNameDialog({
  title,
  kicker,
  text,
  initial,
  confirmLabel,
  destructive = false,
  onClose,
  onConfirm,
}: {
  title: string;
  kicker?: string;
  text?: string;
  initial: string;
  confirmLabel: string;
  destructive?: boolean;
  onClose(): void;
  onConfirm(name: string): void;
}) {
  const [name, setName] = useState(initial);
  const [touched, setTouched] = useState(false);
  const id = useId();
  const v = name.trim();
  const valid = v.length >= 1 && v.length <= 30;
  const error = touched && !valid ? 'Le nom doit faire 1 à 30 caractères.' : null;
  return (
    <Modal
      kicker={kicker}
      title={title}
      className="g-name"
      onClose={onClose}
      onSubmit={() => {
        setTouched(true);
        if (valid) onConfirm(v);
      }}
      footer={
        <>
          <button type="submit" className={destructive ? 'btn btn-danger' : 'btn btn-primary'}>
            {confirmLabel}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
        </>
      }
    >
      {text && <p>{text}</p>}
      <label className="g-field" htmlFor={id}>
        Nom de l’entreprise
      </label>
      <input
        id={id}
        className="g-input"
        type="text"
        value={name}
        maxLength={30}
        autoComplete="organization"
        data-autofocus
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => {
          setName(e.target.value.replace(/[\r\n]/g, ''));
          if (touched && e.target.value.trim()) setTouched(false);
        }}
        onBlur={() => setTouched(true)}
      />
      {error && (
        <p id={`${id}-err`} className="g-field-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}

export function Choice({ n, selected, disabled, title, meta, children, onPick }: { n?: number; selected: boolean; disabled?: boolean; title: string; meta?: ReactNode; children?: ReactNode; onPick(): void }) {
  return (
    <button type="button" className="g-choice" aria-pressed={selected} disabled={disabled} onClick={onPick}>
      <span className="g-choice-head">
        {n !== undefined && <kbd aria-hidden="true">{n}</kbd>}
        <strong>{title}</strong>
        {meta && <span className="g-choice-meta">{meta}</span>}
      </span>
      {children && <span className="g-choice-body">{children}</span>}
    </button>
  );
}

const AFF_LABEL = ['−', '+', '++', '+++'];
const AFF_TEXT = ['à éviter', 'moyen', 'bon', 'excellent'];

// ------------------------------------------------------------------ Nouveau produit

export function NewProductDialog({ world, readOnly, onClose, onStart }: { world: GameState; readOnly: boolean; onClose(): void; onStart(arch: ArchId, audience: AudienceId, name: string, line?: string): void }) {
  // Dernière architecture utilisée si elle est toujours disponible, sinon la plus récente débloquée.
  const first = ((): ArchId => {
    const last = world.products.at(-1)?.arch;
    if (last && !archLock(world, archDef(last))) return last;
    return [...ARCHS].reverse().find((d) => !archLock(world, d))?.id ?? 'calc';
  })();
  const [arch, setArch] = useState<ArchId>(first);
  const [aud, setAud] = useState<AudienceId | null>(null);
  const defName = (a: ArchId) => `${archDef(a).label} ${world.products.filter((p) => p.arch === a).length + 1}`;
  const [name, setName] = useState(() => defName(first));
  const [touched, setTouched] = useState(false);
  const [line, setLine] = useState('');
  const a = archDef(arch);
  const lines = linesFor(world, arch);
  const picked = lines.find((l) => l.line === line);
  const effect = lineEffect(picked?.reputation ?? null);
  const soon = announcedRivals(world).filter((r) => r.arch === arch);
  const can = !readOnly && aud !== null && name.trim().length > 0 && world.cash >= a.devCost;
  const weeks = PHASES.reduce((x, _, i) => x + Math.round(PHASES[i].weeks * a.weeksMult), 0);
  return (
    <Modal
      kicker={locationDef(world.location).label}
      title="Nouveau produit"
      className="g-new"
      onClose={onClose}
      onDigit={(n) => AUDIENCES[n - 1] && setAud(AUDIENCES[n - 1].id)}
      onSubmit={() => can && onStart(arch, aud!, name.trim(), line || undefined)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={!can}>
            Lancer le développement
            <small>
              {weeks} semaines · {eur(a.devCost)}
            </small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
        </>
      }
    >
      <h3 className="g-step">1. Architecture</h3>
      <div className="g-archs" role="group" aria-label="Architecture">
        {ARCHS.map((d) => {
          const lock = archLock(world, d);
          return (
            <button
              key={d.id}
              type="button"
              className="g-arch"
              aria-pressed={arch === d.id}
              disabled={!!lock}
              onClick={() => {
                setArch(d.id);
                setLine('');
                if (!touched) setName(defName(d.id));
              }}
            >
              <Icon name={lock ? 'lock' : ic(d.icon)} size={28} />
              <strong>{d.label}</strong>
              <span className="g-arch-cost">{lock ?? eur(d.devCost)}</span>
              {!lock && <span className="g-arch-share">Marché : {Math.round(d.marketShare * 100)} %</span>}
            </button>
          );
        })}
      </div>
      <p className="g-sub">{a.blurb}</p>
      {soon.map((r) => (
        <p key={r.id} className="g-sub g-rival-warn">
          <Icon name="alert" size={14} />
          {companyDef(r.company).label} annonce {r.name} : sortie prévue {dateLabel(r.week, world.startYear)}.
        </p>
      ))}
      <h3 className="g-step">2. Clientèle</h3>
      <fieldset className="g-choices g-auds">
        <legend className="sr-only">Clientèle visée</legend>
        {AUDIENCES.map((d, i) => {
          const known = affinityKnown(world, arch, d.id);
          const af = a.affinity[d.id];
          return (
            <Choice
              key={d.id}
              n={i + 1}
              selected={aud === d.id}
              title={d.label}
              meta={
                <span className={`g-aff${known ? ` g-aff-${af}` : ''}`} title={known ? `Affinité ${AFF_TEXT[af]}` : 'Affinité inconnue : sors un produit pour la découvrir'}>
                  {known ? AFF_LABEL[af] : '?'}
                </span>
              }
              onPick={() => setAud(d.id)}
            />
          );
        })}
      </fieldset>
      <h3 className="g-step">
        <label htmlFor="g-product-line">3. Gamme</label>
      </h3>
      <div className="g-line-pick">
        <select
          id="g-product-line"
          className="g-input"
          value={line}
          disabled={readOnly}
          onChange={(e) => {
            setLine(e.target.value);
            if (!touched) setName(e.target.value ? nextLineName(world, e.target.value) : defName(arch));
          }}
        >
          <option value="">Nouvelle gamme</option>
          {lines.map((l) => (
            <option key={l.line} value={l.line}>
              {l.line} · {l.reputation === null ? 'pas encore de note' : `réputation ${l.reputation.toLocaleString('fr-FR')}/10`}
            </option>
          ))}
        </select>
        <p className="g-sub">
          {!line
            ? 'Le produit commence une gamme à son nom. Ses suivants profiteront de sa réputation.'
            : picked?.reputation == null
              ? 'Cette gamme n’a pas encore de produit sorti : pas d’effet pour l’instant.'
              : `Ventes ${effect.sales >= 1 ? '+' : '−'}${Math.round(Math.abs(effect.sales - 1) * 100)} %${effect.hype ? `, hype de départ +${effect.hype}` : ''}. Un produit mal noté abîme la gamme.`}
        </p>
      </div>
      <h3 className="g-step">
        <label htmlFor="g-product-name">4. Nom</label>
      </h3>
      <input
        id="g-product-name"
        className="g-input"
        value={name}
        maxLength={32}
        onChange={(e) => {
          setName(e.target.value);
          setTouched(true);
        }}
        disabled={readOnly}
      />
      {world.cash < a.devCost && (
        <p className="g-priority" role="alert">
          <Icon name="alert" size={16} /> Il manque {eur(a.devCost - world.cash)}.
        </p>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Matériel

export function HardwareDialog({
  world,
  product,
  readOnly,
  onClose,
  onConfirm,
  onResearch,
}: {
  world: GameState;
  product: Product;
  readOnly: boolean;
  onClose(): void;
  onConfirm(parts: string[], effort: number[]): void;
  /** Recherche un composant depuis la fenêtre (vrai si c'est fait). */
  onResearch?(id: string): boolean;
}) {
  const slots = slotsOf(product.arch);
  const sw = archDef(product.arch).software;
  const [parts, setParts] = useState<string[]>(() => slots.map((_, i) => partsAvailable(world, product.arch, i).at(-1)!.id));
  const total = effortTotal(slots.length);
  const [effort, setEffort] = useState<number[]>(() => slots.map(() => EFFORT.perSlot));
  const year = calYear(world);
  const next = nextPartYear(world);
  const locks = new Map(researchItems(world).map((x) => [x.id, x.state === 'locked' ? x.lock : null]));
  // Par emplacement : les 3 meilleurs composants disponibles, ceux à rechercher et ceux de la prochaine sortie.
  const shown = slots.map((sl, i) => {
    const avail = partsAvailable(world, product.arch, i).slice(-3);
    return new Set([...avail, ...sl.parts.filter((c) => !partsAvailable(world, product.arch, i).includes(c) && (c.year <= year || c.year === next))].map((c) => c.id));
  });
  const used = effort.reduce((a, v) => a + v, 0);
  const left = total - used;
  const draft = { ...product, parts, effort, style: null };
  const tech = phasePoints(draft, 1, eraOf(world, draft)).tech;
  const mods = modulesCost(product.arch, parts);
  const unit = sw ? 0 : unitCostOf(draft);
  const set = (i: number, v: number) =>
    setEffort((e) => {
      const next = [...e];
      const target = v === e[i] ? v - 1 : v;
      next[i] = Math.max(0, Math.min(EFFORT.max, target, e[i] + (total - e.reduce((a, x) => a + x, 0))));
      return next;
    });
  const can = !readOnly && left === 0 && (mods === 0 || world.cash >= mods);
  return (
    <Modal
      kicker={`${product.name} · ${archDef(product.arch).label}`}
      title={sw ? 'Modules du système' : 'Composants'}
      className="g-hw"
      onClose={onClose}
      onSubmit={() => can && onConfirm(parts, effort)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={!can}>
            Lancer le prototype
            <small>
              {phaseWeeks(product, 1)} semaines{mods ? ` · ${eur(mods)}` : ''}
            </small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Plus tard
          </button>
        </>
      }
    >
      <p className="g-sub">Choisis un {sw ? 'module' : 'composant'} par emplacement, puis répartis l’effort de l’équipe.</p>
      <div className="g-slots">
        {slots.map((sl, i) => (
          <section key={sl.id} className="g-slot" aria-label={sl.label}>
            <h3>
              <span className="g-fam is-sm" style={famStyle(sl.id)}>
                <Icon name={ic(sl.icon)} size={15} />
              </span>
              {sl.label}
            </h3>
            <div className="g-parts" role="group" aria-label={`${sl.label} : choix`}>
              {slotsOf(product.arch)[i]
                .parts.filter((c) => shown[i].has(c.id))
                .map((c) => {
                const ok = partsAvailable(world, product.arch, i).some((x) => x.id === c.id);
                const lock = locks.get(`part:${c.id}`) ?? null;
                const toResearch = !ok && c.year <= year && !lock;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="g-part"
                    aria-pressed={parts[i] === c.id}
                    disabled={readOnly || (!ok && !(toResearch && onResearch && world.rp >= partCost(c)))}
                    onClick={() => {
                      if (!ok && !onResearch?.(`part:${c.id}`)) return;
                      setParts((p) => p.map((x, k) => (k === i ? c.id : x)));
                    }}
                    title={ok ? undefined : toResearch ? (world.rp >= partCost(c) ? `Rechercher pour ${partCost(c)} points` : `Il faut ${partCost(c)} points de recherche (tu en as ${world.rp})`) : (lock ?? `Sort en ${c.year}`)}
                  >
                    <strong>{c.label}</strong>
                    <span>{ok ? `Tech ${c.tech} · ${sw ? (c.cost ? eur(c.cost) : 'gratuit') : `${eur(c.cost)}/u`}` : toResearch ? `Rechercher · ${partCost(c)} pts` : c.year <= year && lock ? lock.replace('Il faut d’abord : ', 'Après ') : `Sort en ${c.year}`}</span>
                  </button>
                );
              })}
            </div>
            <div className="g-effort">
              <span className="g-sub">Effort</span>
              <div className="g-pips" role="group" aria-label={`Effort ${sl.label} : ${effort[i]} cran${effort[i] > 1 ? 's' : ''}`}>
                {Array.from({ length: EFFORT.max }, (_, j) => j + 1).map((v) => (
                  <button key={v} type="button" className={`g-pip${v <= effort[i] ? ' on' : ''}`} aria-label={`${sl.label} : effort ${v}`} aria-pressed={v <= effort[i]} disabled={readOnly} onClick={() => set(i, v)} />
                ))}
              </div>
              <span className="g-axis-val">×{EFFORT.mult[effort[i]].toLocaleString('fr-FR')}</span>
            </div>
          </section>
        ))}
      </div>
      <p className="g-points" aria-live="polite">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < used ? 'on' : ''} aria-hidden="true" />
        ))}
        <span>{left ? `${left} cran${left > 1 ? 's' : ''} à placer` : 'Tout l’effort est réparti'}</span>
      </p>
      <dl className="g-mini">
        <div>
          <dt>Technique (prototype)</dt>
          <dd className="g-tech">+{tech}</dd>
        </div>
        <div>
          <dt>{sw ? 'Coût des modules' : 'Coût des composants'}</dt>
          <dd>{sw ? eur(mods) : `${eur(unit)}/unité`}</dd>
        </div>
      </dl>
      {mods > 0 && world.cash < mods && (
        <p className="g-priority" role="alert">
          <Icon name="alert" size={16} /> Il manque {eur(mods - world.cash)}.
        </p>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Style

/** Aperçu du produit : boîtier de face (forme, couleur, finition, détail) ou écran d'accueil pour un OS. */
export function Preview({ arch, style }: { arch: ArchId; style: Style }) {
  const st = styleOf(arch);
  const hex = st.colors.find((c) => c.id === style.color)?.hex ?? '#9aa1a9';
  const finish = style.finish;
  const detail = style.detail ?? 'aucun';
  const gid = `g-fin-${arch}-${finish}`;
  const detailLabel = detail !== 'aucun' ? `, ${st.details.find((d) => d.id === detail)?.label.toLowerCase()}` : '';
  const label = `Aperçu : ${st.shapes.find((s) => s.id === style.shape)?.label}, ${st.colors.find((c) => c.id === style.color)?.label.toLowerCase()}, ${st.finishes.find((f) => f.id === finish)?.label.toLowerCase()}${detailLabel}.`;
  if (arch === 'os') {
    const radius = style.shape === 'compact' ? 10 : style.shape === 'tour' ? 18 : style.shape === 'plat' ? 0 : 2;
    return (
      <svg className="g-preview" viewBox="0 0 160 120" role="img" aria-label={label}>
        <rect x={20} y={16} width={120} height={80} rx={6} fill="#2b2a33" />
        <rect x={26} y={22} width={108} height={64} rx={2} fill={hex} />
        <rect x={34} y={30} width={50} height={34} rx={radius / 3} fill="#fffaf1" opacity={style.shape === 'verre' ? 0.6 : 0.92} />
        <rect x={34} y={30} width={50} height={7} rx={radius / 3} fill="#2b2a33" opacity={style.shape === 'plat' ? 0.1 : 0.25} />
        {style.shape === 'verre' && <rect x={60} y={44} width={50} height={30} rx={4} fill="#ffffff" opacity={0.45} stroke="#ffffff" strokeOpacity={0.8} />}
        {style.shape === 'tour' && <circle cx={110} cy={52} r={12} fill="#ffd23f" />}
        {detail === 'bandes' && <circle cx={118} cy={36} r={7} fill="#ffd23f" stroke="#2b2a33" strokeWidth={1.5} />}
        {detail === 'logo' && <path d="M112 34v8 M116 31v14 M120 34v8" stroke="#fffaf1" strokeWidth={2} strokeLinecap="round" />}
        {detail === 'led' && <path d="M30 82h100" stroke="#5ee0ff" strokeWidth={3} strokeLinecap="round" />}
        <rect x={26} y={78} width={108} height={8} fill="#2b2a33" opacity={0.35} />
        <rect x={70} y={96} width={20} height={8} fill="#2b2a33" />
        <rect x={56} y={104} width={48} height={4} rx={2} fill="#2b2a33" />
        <text x={80} y={117} textAnchor="middle" fontSize={7} fill="#655c50">
          {st.finishes.find((f) => f.id === finish)?.label}
        </text>
      </svg>
    );
  }
  const sizes: Record<string, [number, number]> = { tour: [56, 100], compact: [70, 64], rack: [124, 34], toutenun: [104, 74], mini: [52, 40], ultrafin: [120, 18] };
  const [w, h] = sizes[style.shape] ?? sizes.tour;
  const x = 80 - w / 2;
  const y = (style.shape === 'toutenun' ? 100 : 112) - h;
  const rx = style.shape === 'compact' || style.shape === 'mini' ? 10 : style.shape === 'ultrafin' ? 6 : 4;
  const clear = finish === 'translucide';
  return (
    <svg className="g-preview" viewBox="0 0 160 120" role="img" aria-label={label}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          {finish === 'alu' || finish === 'verre' ? (
            <>
              <stop offset="0" stopColor="#ffffff" stopOpacity={finish === 'verre' ? 0.75 : 0.55} />
              <stop offset="0.45" stopColor="#ffffff" stopOpacity={0.05} />
              <stop offset="0.6" stopColor="#ffffff" stopOpacity={finish === 'verre' ? 0.5 : 0.35} />
              <stop offset="1" stopColor="#000000" stopOpacity={0.15} />
            </>
          ) : finish === 'metal' || finish === 'carbone' ? (
            <>
              <stop offset="0" stopColor="#ffffff" stopOpacity={0.25} />
              <stop offset="1" stopColor="#000000" stopOpacity={finish === 'carbone' ? 0.45 : 0.2} />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#ffffff" stopOpacity={0.08} />
              <stop offset="1" stopColor="#ffffff" stopOpacity={0.08} />
            </>
          )}
        </linearGradient>
        {finish === 'carbone' && (
          <pattern id={`${gid}-weave`} width={6} height={6} patternUnits="userSpaceOnUse">
            <path d="M0 0h3v3H0z M3 3h3v3H3z" fill="#000000" opacity={0.22} />
          </pattern>
        )}
      </defs>
      <ellipse cx={80} cy={114} rx={w / 2 + 10} ry={4} fill="#00000018" />
      {style.shape === 'toutenun' && (
        <>
          <rect x={72} y={100} width={16} height={9} fill={hex} stroke="#00000055" />
          <rect x={58} y={108} width={44} height={4} rx={2} fill={hex} stroke="#00000055" />
        </>
      )}
      <rect x={x} y={y} width={w} height={h} rx={rx} fill={hex} fillOpacity={clear ? 0.55 : 1} stroke="#00000055" />
      {clear && <rect x={x + 8} y={y + 8} width={w - 16} height={Math.max(4, h - 16)} rx={2} fill="#2b7a4b" opacity={0.45} />}
      <rect x={x} y={y} width={w} height={h} rx={rx} fill={`url(#${gid})`} />
      {finish === 'carbone' && <rect x={x} y={y} width={w} height={h} rx={rx} fill={`url(#${gid}-weave)`} />}
      {finish === 'metal' &&
        Array.from({ length: Math.floor(h / 6) }, (_, i) => <line key={i} x1={x + 3} x2={x + w - 3} y1={y + 4 + i * 6} y2={y + 4 + i * 6} stroke="#ffffff" strokeOpacity={0.12} />)}
      {finish === 'bois' &&
        Array.from({ length: Math.max(2, Math.floor(h / 9)) }, (_, i) => (
          <path key={i} d={`M${x + 3} ${y + 5 + i * 9} q ${w / 4} 3 ${w / 2} 0 t ${w / 2 - 6} 0`} fill="none" stroke="#5a3a1a" strokeOpacity={0.28} />
        ))}
      {style.shape === 'toutenun' ? (
        <rect x={x + 7} y={y + 7} width={w - 14} height={h - 20} rx={2} fill="#1d2430" />
      ) : style.shape === 'rack' || style.shape === 'ultrafin' ? (
        <>
          <rect x={x + 8} y={y + h / 2 - 2} width={40} height={4} rx={2} fill="#00000040" />
          <circle cx={x + w - 12} cy={y + h / 2} r={3} fill="#3ddc84" />
        </>
      ) : (
        <>
          <rect x={x + w / 2 - 12} y={y + 10} width={24} height={4} rx={2} fill="#00000040" />
          <circle cx={x + w / 2} cy={y + h - 14} r={Math.min(5, h / 8)} fill="none" stroke="#00000055" strokeWidth={2} />
          <circle cx={x + w / 2} cy={y + h - 14} r={1.6} fill="#3ddc84" />
        </>
      )}
      {detail === 'bandes' && (
        <>
          <rect x={x + 5} y={y + 2} width={3} height={h - 4} fill="#ffffff" opacity={0.75} />
          <rect x={x + 10} y={y + 2} width={3} height={h - 4} fill="#ffffff" opacity={0.75} />
        </>
      )}
      {detail === 'logo' && <circle cx={x + w - 9} cy={y + 9} r={4} fill="none" stroke="#00000066" strokeWidth={1.5} />}
      {detail === 'led' && (
        <>
          <rect x={x + 4} y={y + h - 4} width={w - 8} height={3} rx={1.5} fill="#5ee0ff" opacity={0.35} transform={`translate(0 1)`} />
          <rect x={x + 6} y={y + h - 4} width={w - 12} height={1.6} rx={0.8} fill="#a8f2ff" />
        </>
      )}
    </svg>
  );
}

export function StyleDialog({ world, product, readOnly, onClose, onConfirm }: { world: GameState; product: Product; readOnly: boolean; onClose(): void; onConfirm(style: Style): void }) {
  const st = styleOptions(world, product.arch);
  const all = styleOf(product.arch);
  const aud = audienceDef(product.audience);
  const [style, setStyle] = useState<Style>({ shape: st.shapes[0].id, finish: st.finishes[0].id, color: st.colors[0].id, detail: st.details[0].id });
  const year = calYear(world);
  /** Options qui sortiront plus tard (affichées grisées, pour donner envie). */
  const soon = (list: StyleOption[]) => list.filter((o) => (o.year ?? 0) > year).slice(0, 1);
  const draft = { ...product, style };
  const design = phasePoints(draft, 2, eraOf(world, draft)).design;
  const sw = archDef(product.arch).software;
  const tastes = world.products.some((p) => p.audience === product.audience && (p.status === 'market' || p.status === 'retired'));
  const label = (list: { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label.toLowerCase();
  return (
    <Modal
      kicker={`${product.name} · ${aud.label}`}
      title={sw ? 'Interface et boîte' : 'Esthétique'}
      className="g-style"
      onClose={onClose}
      onSubmit={() => !readOnly && onConfirm(style)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly}>
            Lancer les finitions
            <small>{phaseWeeks(product, 2)} semaines</small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Plus tard
          </button>
        </>
      }
    >
      <div className="g-style-grid">
        <div className="g-style-preview">
          <Preview arch={product.arch} style={style} />
          <p className="g-sub">
            Design <strong className="g-design">+{design}</strong>
            {!sw && <> · {eur(unitCostOf(draft))}/unité</>}
          </p>
          <p className="g-tastes small">
            {tastes
              ? `Les ${aud.label.toLowerCase()} aiment : ${label(all.shapes, aud.shape)}, ${label(all.finishes, aud.finish)}, ${aud.colors.map((c) => label(all.colors, c)).join(' ou ')}, détail ${label(all.details, aud.detail)}.`
              : `Goûts des ${aud.label.toLowerCase()} inconnus : sors un premier produit pour eux pour les découvrir.`}
          </p>
        </div>
        <div className="g-style-opts">
          {(
            [
              ['shape', sw ? 'Thème' : 'Forme', st.shapes, all.shapes],
              ['finish', sw ? 'Boîte' : 'Finition', st.finishes, all.finishes],
              ['detail', 'Détail', st.details, all.details],
            ] as const
          ).map(([key, legend, list, every]) => (
            <fieldset key={key} className="g-opts">
              <legend>{legend}</legend>
              {list.map((o) => (
                <button key={o.id} type="button" className="g-opt" aria-pressed={style[key] === o.id} disabled={readOnly} onClick={() => setStyle({ ...style, [key]: o.id })}>
                  <strong>{o.label}</strong>
                  <span>
                    Design {o.design}
                    {o.cost ? ` · ${eur(o.cost)}/u` : ''}
                  </span>
                </button>
              ))}
              {soon(every).map((o) => (
                <button key={o.id} type="button" className="g-opt" disabled title={`Apparaît en ${o.year}`}>
                  <strong>{o.label}</strong>
                  <span>Apparaît en {o.year}</span>
                </button>
              ))}
            </fieldset>
          ))}
          <fieldset className="g-opts g-colors">
            <legend>Couleur</legend>
            {st.colors.map((c) => (
              <button key={c.id} type="button" className="g-swatch" aria-pressed={style.color === c.id} aria-label={c.label} title={c.label} disabled={readOnly} onClick={() => setStyle({ ...style, color: c.id })}>
                <i style={{ background: c.hex }} />
              </button>
            ))}
          </fieldset>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Testeurs et sortie

export function ReleaseDialog({
  product,
  fab = 1,
  rivals = [],
  readOnly,
  onClose,
  onRelease,
}: {
  product: Product;
  /** Remise de fabrication du lieu (usine). */ fab?: number;
  /** Concurrents récents en vente sur la même architecture. */ rivals?: string[];
  readOnly: boolean;
  onClose(): void;
  onRelease(price: PriceId): void;
}) {
  const [price, setPrice] = useState<PriceId>('juste');
  const score = product.score ?? 1;
  const draftCost = unitCostOf(product, fab);
  return (
    <Modal
      kicker={`${archDef(product.arch).label} · ${audienceDef(product.audience).label}`}
      title={`${product.name} est prêt !`}
      className="g-release"
      onClose={onClose}
      onDigit={(n) => PRICES[n - 1] && setPrice(PRICES[n - 1].id)}
      onSubmit={() => !readOnly && onRelease(price)}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly}>
            Sortir le produit
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Plus tard
          </button>
        </>
      }
    >
      <ul className="g-reviews">
        {product.reviews.map((r, i) => (
          <li key={r.reviewer} className="g-review" style={{ animationDelay: `${i * 180}ms` }}>
            <span className={`g-note ${r.score >= 7 ? 'ok' : r.score >= 5 ? '' : 'ko'}`} aria-label={`${r.score} sur 10`}>
              {r.score}
            </span>
            <span>
              <strong>{r.reviewer}</strong>
              <span className="g-sub">{r.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="g-avg">
        Moyenne <strong>{score.toLocaleString('fr-FR')}/10</strong> · Technique {product.tech} · Design {product.design}
      </p>
      <p className="g-sub">{rivals.length ? `En vente face à toi : ${rivals.join(', ')}.` : 'Aucun concurrent récent sur cette architecture.'}</p>
      <fieldset className="g-choices g-prices">
        <legend>Prix de vente</legend>
        {PRICES.map((p, i) => {
          const u = unitPriceOf(product, p.id);
          return (
            <Choice key={p.id} n={i + 1} selected={price === p.id} title={p.label} meta={eur(u)} onPick={() => setPrice(p.id)}>
              Marge {eur(u - draftCost)}/u · demande ×{p.demand.toLocaleString('fr-FR')}
            </Choice>
          );
        })}
      </fieldset>
    </Modal>
  );
}

// ------------------------------------------------------------------ Messages

export function InboxDialog({ item, readOnly, onAck }: { item: InboxItem; readOnly: boolean; onAck(): void }) {
  const deal = item.kind === 'report' && !!item.ref?.startsWith('c');
  const report = item.kind === 'report' && (!deal || item.title === 'Contrat livré');
  return (
    <Modal
      kicker={item.kind === 'rival' ? 'Concurrent' : item.kind === 'milestone' ? 'Jalon' : deal ? 'Contrat' : report ? 'Fin de vie' : 'Nouveauté'}
      title={item.title}
      className="g-inbox"
      onClose={onAck}
      onSubmit={onAck}
      footer={
        <button type="submit" className="btn btn-primary" data-autofocus>
          {readOnly ? 'Fermer' : 'Continuer'}
        </button>
      }
    >
      {report && (
        <p className="g-done" aria-hidden="true">
          <Icon name="trophy" size={28} />
        </p>
      )}
      <ul className="g-lines">
        {item.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </Modal>
  );
}

export function BankruptDialog({ world, readOnly, onRestart, onExport }: { world: GameState; readOnly: boolean; onRestart(): void; onExport(): void }) {
  return (
    <Modal
      kicker="Fin de partie"
      title="Faillite"
      className="g-inbox"
      onClose={() => undefined}
      onSubmit={() => !readOnly && onRestart()}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly}>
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
        {num(world.products.length)} produit(s) conçu(s), {num(world.fans)} fans.
      </p>
    </Modal>
  );
}


// ------------------------------------------------------------------ Marketing et salons

/** Jauge de hype (0 à 100). */
export function HypeMeter({ hype, label = 'Hype' }: { hype: number; label?: string }) {
  return (
    <div className="g-hype">
      <span className="g-hype-label">
        <Icon name="megaphone" size={16} /> {label} <strong>{hype}</strong>/{HYPE.max}
      </span>
      <span className="g-hype-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={HYPE.max} aria-valuenow={hype}>
        <i style={{ width: `${(hype / HYPE.max) * 100}%` }} />
      </span>
    </div>
  );
}

export function MarketingDialog({ world, product, readOnly, onClose, onBuy }: { world: GameState; product: Product; readOnly: boolean; onClose(): void; onBuy(id: string): void }) {
  const list = campaignsFor(world, product);
  return (
    <Modal
      kicker={`${product.name} · ${archDef(product.arch).label}`}
      title="Marketing"
      className="g-marketing"
      onClose={onClose}
      onDigit={(n) => {
        const c = list[n - 1];
        if (c && !c.lock && !readOnly) onBuy(c.def.id);
      }}
      footer={
        <button type="button" className="btn btn-primary" data-autofocus onClick={onClose}>
          Fermer
        </button>
      }
    >
      <HypeMeter hype={product.hype} />
      <p className="g-sub">
        La hype augmente les ventes des {HYPE.weeks} premières semaines. Attention : un produit très attendu (hype {HYPE.letdownHype} ou plus) mais noté sous {HYPE.letdownScore} déçoit et fait perdre des fans.
      </p>
      <ul className="g-list">
        {list.map((c, i) => {
          const owned = product.campaigns.includes(c.def.id);
          return (
            <li key={c.def.id} className={`g-row g-res${owned ? ' is-done' : ''}`}>
              <span className="g-res-text">
                <strong>
                  <kbd aria-hidden="true">{i + 1}</kbd> {c.def.label} <span className="g-sub">· hype +{c.def.hype}</span>
                </strong>
                <span className="g-sub">{c.def.blurb}</span>
              </span>
              {owned ? (
                <span className="g-res-done">
                  <Icon name="check" size={16} /> Faite
                </span>
              ) : c.lock && c.lock.startsWith('Apparaît') ? (
                <span className="g-sub g-res-lock">{c.lock}</span>
              ) : (
                <button type="button" className="btn" disabled={readOnly || !!c.lock} title={c.lock ?? undefined} onClick={() => onBuy(c.def.id)}>
                  Lancer · {eur(c.cost)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

export function ShowDialog({ world, item, readOnly, onBook, onSkip }: { world: GameState; item: InboxItem; readOnly: boolean; onBook(stand: StandId): void; onSkip(): void }) {
  const sh = item.ref ? showOf(world, item.ref) : null;
  const stands = standsFor(world);
  const first = [...stands].reverse().find((x) => !x.lock)?.def.id ?? null;
  const [pick, setPick] = useState<StandId | null>(first);
  const dev = world.products.filter((p) => ['conception', 'needHardware', 'prototype', 'needStyle', 'finitions', 'review'].includes(p.status));
  return (
    <Modal
      kicker="Salon"
      title={item.title}
      className="g-show"
      onClose={onSkip}
      onSubmit={() => pick && !readOnly && onBook(pick)}
      onDigit={(n) => {
        const st = stands[n - 1];
        if (st && !st.lock) setPick(st.def.id);
      }}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly || !pick}>
            Réserver le stand
          </button>
          <button type="button" className="btn" onClick={onSkip}>
            Ne pas y aller
          </button>
        </>
      }
    >
      <ul className="g-lines">
        {item.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <p className="g-sub">
        {dev.length ? `Produit${dev.length > 1 ? 's' : ''} qui en profitera${dev.length > 1 ? 'ont' : ''} : ${dev.map((p) => `« ${p.name} »`).join(' et ')}.` : 'Aucun produit en développement : le stand ne rapportera que des fans.'}
        {sh ? '' : ' Ce salon est passé.'}
      </p>
      <div className="g-choices g-prices" role="group" aria-label="Stand">
        {stands.map((st, i) => (
          <Choice key={st.def.id} n={i + 1} selected={pick === st.def.id} disabled={!!st.lock} title={st.def.label} meta={eur(st.cost)} onPick={() => setPick(st.def.id)}>
            {st.lock ?? `Hype +${st.def.hype} · +${num(st.def.fans)} fans`}
          </Choice>
        ))}
      </div>
    </Modal>
  );
}
