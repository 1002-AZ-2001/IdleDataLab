/**
 * Fenêtres de décision : nouveau produit, matériel, style, sortie, messages.
 * Le temps est arrêté tant qu'une fenêtre est ouverte ; chaque choix est validé par le moteur.
 */
import { tabKeys } from './tabs';
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ARCHS, AUDIENCES, DEV_COST, PRICES, PHASES, TUNE, TUNES, keySlots, slotsOf, styleOf, type ArchId, type AudienceId, type CategoryId, type PriceId, type SlotId, type StyleOption, type Tune, type WarrantyYears } from '../../content/hardware';
import {
  styleOptions,
  partsShown,
  releaseUnitCost,
  dateOf,
  defaultWarranty,
  seasonFactor,
  warrantyDef,
  warrantyOptions,
  inkCostOf,
  priceDemand,
  productNameError,
  HYPE_WEEKS,
  hypeBoost,
  baseScore,
  perfBlocked,
  researchItems,
  affinityKnown,
  audienceSize,
  marketShareAt,
  marketTrend,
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
  phaseForecast,
  targetPoints,
  calYear,
  launchCost,
  shortEur,
  partCost,
  partsAvailable,
  prefillHardware,
  prefillStyle,
  unitPriceOf,
  recallCost,
  shortageFactor,
  shortageOf,
  type GameState,
  type InboxItem,
  type Product,
  type Style,
} from '../../game/engine';
import { HYPE, type StandId } from '../../content/business';
import { COMPANION } from '../../content/companion';
import { INK, INKS, type InkId } from '../../content/ink';
import { companionOf, companionSales } from '../../game/companion';
import { inkPerUnit } from '../../game/ink';
import { useModal } from '../common/ConfirmDialog';
import { LOGO_COLORS, LOGO_SHAPES, autoLogo, type Logo } from '../../content/logos';
import { CompanyLogo, RivalLogo } from '../common/Logo';
import { Icon, famStyle, type IconName } from '../common/Icon';
import { Preview } from './Preview';
import { SalesReview } from './SalesReview';
import { archGroups, soonLine } from './archPicker';

const ic = (n: string) => n as IconName;

export function Modal({
  title,
  kicker,
  onClose,
  onDigit,
  onSubmit,
  children,
  footer,
  bar,
  className = '',
}: {
  title: string;
  kicker?: string;
  onClose(): void;
  onDigit?(n: number): void;
  onSubmit?(): void;
  children: ReactNode;
  footer: ReactNode;
  /** Bandeau fixe sous l'en-tête : il ne défile pas avec le contenu (lot 17). */
  bar?: ReactNode;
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
        {bar && <div className="g-dialog-bar">{bar}</div>}
        <div className="g-dialog-body">{children}</div>
        <footer className="actions g-dialog-foot">{footer}</footer>
      </form>
    </dialog>
  );
}

/** Nom et logo de l'entreprise : les changer (gratuit) ou les choisir à la création d'une partie. */
export function CompanyNameDialog({
  title,
  kicker,
  text,
  initial,
  initialLogo,
  confirmLabel,
  destructive = false,
  onClose,
  onConfirm,
}: {
  title: string;
  kicker?: string;
  text?: string;
  initial: string;
  /** `null` : logo tiré du nom. */
  initialLogo: Logo | null;
  confirmLabel: string;
  destructive?: boolean;
  onClose(): void;
  onConfirm(name: string, logo: Logo | null): void;
}) {
  const [name, setName] = useState(initial);
  const [logo, setLogo] = useState(initialLogo);
  const [touched, setTouched] = useState(false);
  const id = useId();
  const v = name.trim();
  const valid = v.length >= 1 && v.length <= 30;
  const shown = logo ?? autoLogo(v);
  const error = touched && !valid ? 'Le nom doit faire 1 à 30 caractères.' : null;
  return (
    <Modal
      kicker={kicker}
      title={title}
      className="g-name"
      onClose={onClose}
      onSubmit={() => {
        setTouched(true);
        if (valid) onConfirm(v, logo);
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
      <div className="g-logo-pick">
        <span className="g-logo-preview">
          <CompanyLogo logo={shown} name={v} size={72} />
        </span>
        <button type="button" className="btn btn-row" aria-pressed={logo === null} onClick={() => setLogo(null)}>
          Automatique
        </button>
        <fieldset className="g-opts g-colors">
          <legend>Forme du logo</legend>
          {LOGO_SHAPES.map((x) => (
            <button key={x.id} type="button" className="g-logo-shape" aria-pressed={logo?.shape === x.id} aria-label={x.label} title={x.label} onClick={() => setLogo({ ...shown, shape: x.id })}>
              <CompanyLogo logo={{ ...shown, shape: x.id }} name={v} size={34} />
            </button>
          ))}
        </fieldset>
        <fieldset className="g-opts g-colors">
          <legend>Couleur du logo</legend>
          {LOGO_COLORS.map((x) => (
            <button key={x.id} type="button" className="g-swatch" aria-pressed={logo?.color === x.id} aria-label={x.label} title={x.label} onClick={() => setLogo({ ...shown, color: x.id })}>
              <i style={{ background: x.hex }} />
            </button>
          ))}
        </fieldset>
      </div>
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

/** Successeur d'un produit sorti (lot 11) : fenêtre préremplie. */
export type ProductPreset = { arch: ArchId; audience: AudienceId; name: string; line: string; prev: string; prevName: string };

export function NewProductDialog({
  world,
  readOnly,
  preset,
  onClose,
  onStart,
}: {
  world: GameState;
  readOnly: boolean;
  preset?: ProductPreset;
  onClose(): void;
  onStart(arch: ArchId, audience: AudienceId, name: string, line?: string, prev?: string): void;
}) {
  // Dernière architecture utilisée si elle est toujours disponible, sinon la plus récente débloquée.
  const first = ((): ArchId => {
    if (preset) return preset.arch;
    const last = world.products.at(-1)?.arch;
    if (last && !archLock(world, archDef(last))) return last;
    return [...ARCHS].reverse().find((d) => !archLock(world, d))?.id ?? 'calc';
  })();
  const [arch, setArch] = useState<ArchId>(first);
  const groups = archGroups(world);
  const [tab, setTab] = useState<CategoryId>(archDef(first).category);
  const group = groups.find((g) => g.id === tab) ?? groups[0];
  const [aud, setAud] = useState<AudienceId | null>(preset?.audience ?? null);
  const defName = (a: ArchId) => `${archDef(a).label} ${world.products.filter((p) => p.arch === a).length + 1}`;
  const [name, setName] = useState(() => preset?.name ?? defName(first));
  const [touched, setTouched] = useState(!!preset);
  const [line, setLine] = useState(preset?.line ?? '');
  // Le lien de succession tient tant que l'architecture et la gamme restent celles du prédécesseur.
  const prev = preset && arch === preset.arch && line.toLowerCase() === preset.line.toLowerCase() ? preset.prev : undefined;
  const a = archDef(arch);
  const cost = launchCost(world, arch);
  const year = calYear(world);
  const lines = linesFor(world, arch);
  const picked = lines.find((l) => l.line === line);
  const effect = lineEffect(picked?.reputation ?? null);
  const soon = announcedRivals(world).filter((r) => r.arch === arch);
  const nameInput = useRef<HTMLInputElement>(null);
  const nameError = productNameError(world, name, line || undefined);
  const visible = group.open.some(d => d.id === arch);
  const can = !readOnly && visible && aud !== null && name.trim().length > 0 && world.cash >= cost;
  const start = () => {
    if (!can || !aud) return;
    if (nameError) {
      nameInput.current?.focus();
      nameInput.current?.select();
      // Sur petit écran, le pied de la fenêtre peut masquer l’erreur sous le champ.
      nameInput.current?.scrollIntoView?.({ block: 'center' });
      return;
    }
    onStart(arch, aud, name.trim(), line || undefined, prev);
  };
  const weeks = PHASES.reduce((x, _, i) => x + Math.round(PHASES[i].weeks * a.weeksMult), 0);
  return (
    <Modal
      kicker={locationDef(world.location).label}
      title={prev ? `Successeur de « ${preset!.prevName} »` : 'Nouveau produit'}
      className="g-new"
      onClose={onClose}
      onDigit={(n) => visible && AUDIENCES[n - 1] && setAud(AUDIENCES[n - 1].id)}
      onSubmit={start}
      footer={
        <>
          <button type="submit" className="btn btn-primary" data-autofocus disabled={!can}>
            Lancer le développement
            <small>
              {visible ? `${a.label} · ${weeks} semaines · ${shortEur(cost)}` : 'Choisis une architecture disponible'}
            </small>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
        </>
      }
    >
      <h3 className="g-step">1. Architecture</h3>
      <div className="g-tabs g-cattabs" role="tablist" aria-label="Catégories de produits" onKeyDown={(e) => tabKeys(e, groups.map((g) => g.id), group.id, setTab, (id) => `gcat-${id}`)}>
        {groups.map((g) => (
          <button
            key={g.id}
            id={`gcat-${g.id}`}
            type="button"
            role="tab"
            aria-selected={group.id === g.id}
            tabIndex={group.id === g.id ? 0 : -1}
            aria-controls="g-catpanel"
            className="g-tab"
            onClick={() => setTab(g.id)}
          >
            {g.label}
            <span className="g-tab-count">{g.open.length}</span>
          </button>
        ))}
      </div>
      <div id="g-catpanel" role="tabpanel" aria-labelledby={`gcat-${group.id}`} className="g-catpanel">
        {group.open.length > 0 && (
          <div className="g-archs" role="group" aria-label={`Architecture : ${group.label}`}>
            {group.open.map((d) => {
              const trend = marketTrend(world, d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  className="g-arch"
                  aria-pressed={arch === d.id}
                  onClick={() => {
                    setArch(d.id);
                    setLine('');
                    if (!touched) setName(defName(d.id));
                  }}
                >
                  <Icon name={ic(d.icon)} size={20} />
                  <span className="g-arch-text">
                    <strong>{d.label}</strong>
                    <span className="g-arch-share" title={trend === 'up' ? 'Marché en croissance' : trend === 'down' ? 'Marché en déclin' : 'Marché stable'}>
                      {shortEur(launchCost(world, d.id))} · {Math.round(marketShareAt(world, d.id) * 100)} % {trend === 'up' ? '↗' : trend === 'down' ? '↘' : '→'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {year >= DEV_COST.from && year < DEV_COST.to && <p className="g-soon">Développer coûte plus cher chaque année, jusqu’en {DEV_COST.to}.</p>}
        {soonLine(group) && <p className="g-soon">{soonLine(group)}</p>}
      </div>
      {visible && <>
      <p className="g-sub">{a.blurb}</p>
      {soon.map((r) => (
        <p key={r.id} className="g-sub g-rival-warn">
          <Icon name="alert" size={14} />
          <RivalLogo company={r.company} size={16} />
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
            >
              {known ? `Public ${['très petit', 'petit', 'moyen', 'grand'][af]} · ventes ×${audienceSize(arch, d.id).toLocaleString('fr-FR')}` : 'Public : ?'}
            </Choice>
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
        ref={nameInput}
        aria-invalid={!!nameError}
        aria-describedby={nameError ? 'g-name-error' : undefined}
        className="g-input"
        value={name}
        maxLength={32}
        onChange={(e) => {
          setName(e.target.value);
          setTouched(true);
        }}
        disabled={readOnly}
      />
      {nameError && <p className="g-priority" id="g-name-error" role="alert">{nameError}</p>}
      {world.cash < cost && (
        <p className="g-priority" role="alert">
          <Icon name="alert" size={16} /> Il manque {eur(cost - world.cash)}.
        </p>
      )}
      </>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Matériel

/** Jauges Technique et Design : points gagnés, ce que la phase ajoutera et ce que visent les testeurs (lot 17). */
function PointsBar({ world, product, phase, extra }: { world: GameState; product: Product; phase: number; extra?: ReactNode }) {
  const goal = targetPoints(world, product);
  const add = phaseForecast(world, product, phase);
  const rows = [
    { key: 'tech', label: 'Technique', have: product.tech, plus: add.tech, want: goal.tech },
    { key: 'design', label: 'Design', have: product.design, plus: add.design, want: goal.design },
  ];
  return (
    <div className="g-pbar">
      {rows.map((r) => {
        const total = r.have + r.plus;
        const max = Math.max(r.want * 1.25, total, 1);
        const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
        return (
          <div key={r.key} className={`g-gauge is-${r.key}`}>
            <span className="g-gauge-label">{r.label}</span>
            <span className="g-gauge-track" role="meter" aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={total} aria-label={`${r.label} : ${num(total)} sur ${num(r.want)} visés`}>
              <span className="g-gauge-have" style={{ width: pct(r.have) }} />
              <span className="g-gauge-plus" style={{ left: pct(r.have), width: pct(r.plus) }} />
              <span className="g-gauge-goal" style={{ left: pct(r.want) }} />
            </span>
            <span className="g-gauge-num">
              <strong>{num(total)}</strong> / {num(r.want)}
              <span className="g-gauge-unit"> visés</span>
            </span>
          </div>
        );
      })}
      {extra && <div className="g-pbar-extra">{extra}</div>}
    </div>
  );
}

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
  onConfirm(parts: string[], tune: Tune[]): void;
  /** Recherche un composant depuis la fenêtre (vrai si c'est fait). */
  onResearch?(id: string): boolean;
}) {
  const slots = slotsOf(product.arch);
  const sw = archDef(product.arch).software;
  const [init] = useState(() => prefillHardware(world, product));
  const [parts, setParts] = useState<string[]>(init.parts);
  const [tune, setTune] = useState<Tune[]>(init.tune);
  const keys = keySlots(product.arch, product.audience);
  const who = AUDIENCES.find((x) => x.id === product.audience)!.label;
  const year = calYear(world);
  const locks = new Map(researchItems(world).map((x) => [x.id, x.state === 'locked' ? x.lock : null]));
  // Par emplacement : les composants montrés (lot 27 : ceux qui attendent une autre recherche sont masqués).
  const shown = slots.map((_, i) => partsShown(world, product.arch, i));
  const draft = { ...product, parts, tune, style: null };
  const mods = modulesCost(product.arch, parts, tune);
  const unit = releaseUnitCost(world, draft);
  const can = !readOnly && (mods === 0 || world.cash >= mods);
  const free = slots.map((_, i) => partsAvailable(world, product.arch, i).find(c => c.cost === 0)?.id);
  return (
    <Modal
      kicker={`${product.name} · ${archDef(product.arch).label}`}
      title={sw ? 'Modules du système' : 'Composants'}
      className="g-hw"
      bar={
        <PointsBar
          world={world}
          product={draft}
          phase={1}
          extra={
            <span className="g-sub">{sw ? `Modules ${eur(mods)}` : `${eur(unit)}/unité hors esthétique${shortageFactor(world, draft) > 1 ? ' · pénurie incluse' : ''}`}</span>
          }
        />
      }
      onClose={onClose}
      onSubmit={() => can && onConfirm(parts, tune)}
      footer={
        <>
          {sw && mods > world.cash && mods > 0 && free.every(Boolean) &&
            <button type="button" className="btn" disabled={readOnly} onClick={() => setParts(free.map(String))}>Choisir les modules gratuits</button>}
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
      <p className="g-sub">
        Choisis un {sw ? 'module' : 'composant'} par emplacement et son réglage (Perf sur {TUNE.maxPerf} emplacements au plus). <span className="g-key">★</span> : les {who} y tiennent, Perf y améliore la note, Éco la baisse.
      </p>
      <div className="g-slots">
        {slots.map((sl, i) => (
          <section key={sl.id} className="g-slot" aria-label={sl.label}>
            <h3>
              <span className="g-fam is-sm" style={famStyle(sl.id)}>
                <Icon name={ic(sl.icon)} size={15} />
              </span>
              {sl.label}
              {keys.includes(sl.id) && (
                <span className="g-key" title={`Les ${who} y tiennent`}>
                  ★<span className="sr-only"> clé pour les {who}</span>
                </span>
              )}
              {!sw && shortageOf(world, sl.id as SlotId) > 0 && <span className="g-tag g-tag-warn">Pénurie +{Math.round(shortageOf(world, sl.id as SlotId) * 100)} %</span>}
            </h3>
            <div className="g-parts" role="group" aria-label={`${sl.label} : choix`}>
              {shown[i].map((c) => {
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
            <div className="g-tune" role="radiogroup" aria-label={`Réglage : ${sl.label}`}>
              {TUNES.map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={tune[i] === v}
                  className="g-tune-opt"
                  disabled={readOnly || (v === 'perf' && perfBlocked(tune, i))}
                  title={v === 'perf' && perfBlocked(tune, i) ? `Perf sur ${TUNE.maxPerf} emplacements au plus` : undefined}
                  onClick={() => setTune((x) => x.map((y, k) => (k === i ? v : y)))}
                >
                  {TUNE_LABEL[v]}
                </button>
              ))}
              <span className="g-sub g-tune-fx">{tuneEffect(tune[i], sw)}</span>
            </div>
          </section>
        ))}
      </div>
      {mods > 0 && world.cash < mods && (
        <p className="g-priority" role="alert">
          <Icon name="alert" size={16} /> Il manque {eur(mods - world.cash)}.
        </p>
      )}
    </Modal>
  );
}

const TUNE_LABEL: Record<Tune, string> = { eco: 'Éco', normal: 'Normal', perf: 'Perf' };

/** Effet d'un réglage : « Tech +15 % · +30 % €/u » (pour un OS, sur le coût des modules). */
function tuneEffect(t: Tune, software: boolean): string {
  if (t === 'normal') return 'Sans effet';
  const pct = (x: number) => `${x > 1 ? '+' : '−'}${Math.round(Math.abs(x - 1) * 100)} %`;
  return `Tech ${pct(TUNE[t].tech)} · ${pct(TUNE[t].cost)} ${software ? 'modules' : '€/u'}`;
}

// ------------------------------------------------------------------ Style

/** Fenêtre Esthétique : options propres au produit, aperçu dessiné (Preview.tsx) et goûts de la clientèle. */
export function StyleDialog({ world, product, readOnly, onClose, onConfirm }: { world: GameState; product: Product; readOnly: boolean; onClose(): void; onConfirm(style: Style): void }) {
  const st = styleOptions(world, product.arch);
  const all = styleOf(product.arch);
  const aud = audienceDef(product.audience);
  const [style, setStyle] = useState<Style>(() => prefillStyle(world, product));
  const year = calYear(world);
  /** Options qui sortiront plus tard (affichées grisées, pour donner envie). */
  const soon = (list: StyleOption[]) => list.filter((o) => !o.hidden && (o.year ?? 0) > year).slice(0, 1);
  const draft = { ...product, style };
  const sw = archDef(product.arch).software;
  const tastes = world.products.some((p) => p.audience === product.audience && (p.status === 'market' || p.status === 'retired'));
  const label = (list: { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label.toLowerCase();
  return (
    <Modal
      kicker={`${product.name} · ${aud.label}`}
      title={sw ? 'Interface et boîte' : 'Esthétique'}
      className="g-style"
      bar={<PointsBar world={world} product={draft} phase={2} extra={<span className="g-sub">{eur(releaseUnitCost(world, draft))}/unité{shortageFactor(world, draft) > 1 && ' · pénurie incluse'}</span>} />}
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
          <p className="g-tastes small">
            {tastes
              ? `La clientèle ${aud.label} aime : ${label(all.shapes, aud.shape)}, ${label(all.finishes, aud.finish)}, ${aud.colors.map((c) => label(all.colors, c)).join(' ou ')}, détail ${label(all.details, aud.detail)}.`
              : `Goûts de la clientèle ${aud.label} inconnus : sors-lui un premier produit pour les découvrir.`}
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
                    <span className="nowrap">Design {o.design}{o.cost ? ' ·' : ''}</span>
                    {o.cost ? <> <span className="nowrap">{eur(o.cost)}/u</span></> : null}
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

function reviewAdvice(world: GameState, product: Product): string {
  const { parts } = baseScore(world, product);
  const goals = targetPoints(world, product);
  const tech = goals.tech - product.tech;
  const design = goals.design - product.design;
  const weakest = Math.min(parts.quality, parts.balance, parts.style, parts.fit);
  if (weakest >= 1) return 'Les attentes sont remplies. Essaie de conserver cette note avec une meilleure marge.';
  if (weakest === parts.fit) return 'Cette architecture plaît peu à ce public. Compare les affinités lors du prochain lancement.';
  if (weakest === parts.style) return 'Revois le style du successeur en suivant les goûts de ce public.';
  if (Math.max(tech, design) > 0) return `Pour le prochain modèle, vise ${num(Math.max(tech, design))} points de ${tech > design ? 'Technique' : 'Design'} en plus pour atteindre la cible actuelle.`;
  return `Rééquilibre le prochain modèle en favorisant ${product.tech / (product.tech + product.design) > audienceDef(product.audience).tech ? 'le Design' : 'la Technique'}.`;
}

export function ReleaseDialog({
  product,
  world,
  rivals = [],
  readOnly,
  onClose,
  onRelease,
}: {
  product: Product;
  world: GameState;
  /** Concurrents récents en vente sur la même architecture. */ rivals?: string[];
  readOnly: boolean;
  onClose(): void;
  onRelease(price: PriceId, warranty: WarrantyYears, ink: InkId): void;
}) {
  const [price, setPrice] = useState<PriceId>('juste');
  const [warranty, setWarranty] = useState<WarrantyYears>(() => defaultWarranty(world));
  const [ink, setInk] = useState<InkId>('normal');
  const score = product.score ?? 1;
  const draftCost = Math.round(releaseUnitCost(world, product) * (1 + warrantyDef(warranty).cost));
  const month = dateOf(world.week).month;
  const season = seasonFactor(world.week);
  const prior = world.products.find(p => p.id === product.prev);
  const advice = reviewAdvice(world, product);
  const link = companionOf(product.arch);
  const companion = companionSales(world, product.arch);
  return (
    <Modal
      kicker={`${archDef(product.arch).label} · ${audienceDef(product.audience).label}`}
      title={`${product.name} est prêt !`}
      className="g-release"
      onClose={onClose}
      onDigit={(n) => PRICES[n - 1] && setPrice(PRICES[n - 1].id)}
      onSubmit={() => !readOnly && onRelease(price, warranty, ink)}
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
      <p className="g-coach">{advice}</p>
      {prior && <p className="g-sub">Comparaison avec {prior.name} · {prior.score?.toLocaleString('fr-FR')}/10 et {eur(prior.unitPrice - prior.unitCost)} de marge initiale par unité. Ce modèle atteint {score.toLocaleString('fr-FR')}/10 et {eur(unitPriceOf(product, price) - draftCost)} par unité au prix choisi.</p>}
      {shortageFactor(world, product) > 1 && <p className="g-tag g-tag-warn">Les marges incluent la pénurie actuelle.</p>}
      <p className="g-sub">{rivals.length ? `En vente face à toi : ${rivals.join(', ')}.` : 'Aucun concurrent récent sur cette architecture.'}</p>
      {link && (
        <p className="g-sub">
          {companion >= 0.005
            ? `Tes ${link.owned} des 3 dernières années : ventes +${Math.round(companion * 100)} %.`
            : `Vends aussi des ${link.owned} : jusqu’à +${Math.round(COMPANION.max * 100)} % de ventes pour tes ${link.gains}.`}
        </p>
      )}
      <p className="g-sub">
        Saison : {MONTH_NAMES[month - 1]} · ventes ×{season.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}. Les fêtes (novembre et décembre) font vendre davantage, janvier moins.
      </p>
      <fieldset className="g-choices g-prices">
        <legend>Prix de vente</legend>
        {PRICES.map((p, i) => {
          const u = unitPriceOf(product, p.id);
          return (
            <Choice key={p.id} n={i + 1} selected={price === p.id} title={p.label} meta={eur(u)} onPick={() => setPrice(p.id)}>
              Marge {eur(u - draftCost)}/u · demande ×{priceDemand({ ...product, ink }, p.id).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}
            </Choice>
          );
        })}
      </fieldset>
      {product.arch === INK.arch && (
        <fieldset className="g-choices g-prices">
          <legend>Prix de l’encre</legend>
          <p className="g-sub">Montant d’encre vendu en {INK.years} ans pour chaque imprimante. Ce choix est définitif.</p>
          {INKS.map((x) => (
            <Choice key={x.id} selected={ink === x.id} title={x.label} meta={`${eur(inkPerUnit(inkCostOf(product), x.id))}/u`} onPick={() => setInk(x.id)}>
              {x.sales ? `Ventes ${x.sales > 0 ? '+' : '−'}${Math.round(Math.abs(x.sales) * 100)} % · ` : ''}
              {Math.round(x.leave * 100)} % de clients perdus par an
            </Choice>
          ))}
        </fieldset>
      )}
      <fieldset className="g-choices g-prices">
        <legend>Garantie</legend>
        {warrantyOptions(world).map((y) => {
          const w = warrantyDef(y);
          return (
            <Choice key={y} selected={warranty === y} title={y === 1 ? '1 an' : `${y} ans`} meta={w.cost ? `+${Math.round(w.cost * 100)} %/u` : 'sans surcoût'} onPick={() => setWarranty(y)}>
              {w.sales ? `Ventes +${Math.round(w.sales * 100)} %` : 'Garantie minimale'}
              {w.scandal < 1 ? ' · scandale moitié moins coûteux en fans' : ''}
            </Choice>
          );
        })}
      </fieldset>
    </Modal>
  );
}

const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// ------------------------------------------------------------------ Messages

export function InboxDialog({
  item,
  world,
  readOnly,
  onAck,
  onRecall,
  onIgnore,
}: {
  item: InboxItem;
  world: GameState;
  readOnly: boolean;
  onAck(): void;
  onRecall(): void;
  onIgnore(): void;
}) {
  const deal = item.kind === 'report' && !!item.ref?.startsWith('c');
  const report = item.kind === 'report' && (!deal || item.title === 'Contrat livré');
  const retired = report && !deal ? world.products.find(p => p.id === item.ref && p.status === 'retired') : undefined;
  const flawed = item.kind === 'recall' ? world.products.find((p) => p.id === item.ref && p.flaw === 'found') : undefined;
  const cost = flawed ? recallCost(flawed) : 0;
  const poor = !!flawed && world.cash < cost;
  const kicker =
    item.kind === 'rival'
      ? 'Concurrent'
      : item.kind === 'milestone'
        ? 'Jalon'
        : item.kind === 'line'
          ? 'Gamme'
          : item.kind === 'event'
            ? item.ref?.startsWith('chantier:') ? 'Chantier' : 'Marché'
            : item.kind === 'recall'
              ? 'Défaut'
              : item.kind === 'scandal'
                ? 'Scandale'
                : deal
                  ? 'Contrat'
                  : report
                    ? 'Fin de vie'
                    : 'Nouveauté';
  return (
    <Modal
      kicker={retired ? 'Bilan des ventes' : kicker}
      title={item.title}
      className={retired ? 'g-inbox g-sales-dialog' : 'g-inbox'}
      onClose={onAck}
      onSubmit={() => (flawed ? !readOnly && !poor && onRecall() : onAck())}
      footer={
        flawed ? (
          <>
            <button type="submit" className="btn btn-primary" data-autofocus disabled={readOnly || poor}>
              Rappeler (−{eur(cost)})
            </button>
            <button type="button" className="btn" disabled={readOnly} onClick={onIgnore}>
              Ignorer
            </button>
          </>
        ) : (
          <button type="submit" className="btn btn-primary" data-autofocus>
            {readOnly ? 'Fermer' : 'Continuer'}
          </button>
        )
      }
    >
      {retired && <SalesReview world={world} product={retired} fromInbox />}
      {report && !retired && (
        <p className="g-done" aria-hidden="true">
          <Icon name="trophy" size={28} />
        </p>
      )}
      {!retired && <ul className="g-lines">
        {item.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>}
      {poor && <p className="g-sub">Pas assez d’argent pour rappeler.</p>}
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
  const growth = Array.from({ length: Math.ceil(HYPE_WEEKS) }, (_, age) => (hypeBoost(product, age) - 1) * 100);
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
        La hype soutient les ventes pendant {growth.length} semaines. À partir de {HYPE.letdownHype} de hype, une note sous {HYPE.letdownScore} fait perdre des fans.
      </p>
      {product.hype > 0 && <div className="g-hype-chart" role="group" aria-label="Bonus de demande par semaine">
        {growth.map((v, i) => <span key={i}>
          <i style={{ height: `${Math.round(30 * v / growth[0])}px` }} />
          <small>S{i + 1}</small>+{v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %
        </span>)}
      </div>}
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
