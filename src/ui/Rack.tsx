import { useEffect, useState } from 'react';
import { CATALOG, CONTRACT_COLORS, CONTRACTS, SCENARIO, type ContractId, type DeviceModelId } from '../content/scenario';
import { canPlace, deviceAtU } from '../game/commands';
import type { Rates } from '../game/engine';
import { formatEur } from '../game/format';
import type { GameState, InstalledDevice } from '../game/types';

export interface InstallMode {
  uid: string;
  model: DeviceModelId;
}

interface RackProps {
  world: GameState;
  rates: Rates;
  install: InstallMode | null;
  selected: string | null;
  onSelect(uid: string | null): void;
  onInstall(startU: number): void;
  onCancelInstall(): void;
}

const ROW_COUNT = SCENARIO.rackUnits;

function rowOf(topU: number): number {
  return ROW_COUNT - topU + 1;
}

/** Durée d'un clignotement selon la charge (0 = éteint). */
function blink(load: number): string | undefined {
  if (load <= 0) return undefined;
  const ms = Math.round(1400 - Math.min(1, load) * 1150);
  return `${ms}ms`;
}

export function Rack({ world, rates, install, selected, onSelect, onInstall, onCancelInstall }: RackProps) {
  const [hoverU, setHoverU] = useState<number | null>(null);
  const height = install ? CATALOG[install.model].heightU : 0;

  useEffect(() => {
    if (!install) setHoverU(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && install) onCancelInstall();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [install, onCancelInstall]);

  const preview = install && hoverU !== null ? canPlace(world, hoverU, height) : null;
  const previewTop = hoverU !== null ? Math.min(ROW_COUNT, hoverU + height - 1) : 0;

  const emptyUs: number[] = [];
  for (let u = ROW_COUNT; u >= 1; u--) if (!deviceAtU(world, u)) emptyUs.push(u);

  return (
    <div className="rack-wrap">
      <div
        className="rack"
        onKeyDown={(e) => {
          const t = e.target as HTMLElement;
          if (!t.dataset.u || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
          e.preventDefault();
          const slots = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('.rack-slot'));
          const i = slots.indexOf(t as HTMLButtonElement);
          const next = slots[e.key === 'ArrowUp' ? i - 1 : i + 1];
          next?.focus();
        }}
        role="group" aria-label={`Baie ${ROW_COUNT}U, vue de face`} style={{ gridTemplateRows: `repeat(${ROW_COUNT}, var(--u-height))` }}>
        {Array.from({ length: ROW_COUNT }, (_, i) => {
          const u = ROW_COUNT - i;
          return (
            <div key={`label-${u}`} className="rack-label" style={{ gridRow: i + 1 }} aria-hidden="true">
              U{u}
            </div>
          );
        })}
        {Array.from({ length: ROW_COUNT }, (_, i) => (
          <div key={`rail-${i}`} className="rack-rail" style={{ gridRow: i + 1 }} aria-hidden="true" />
        ))}

        {emptyUs.map((u) => {
          const p = install ? canPlace(world, u, height) : null;
          const span = height > 1 ? `U${u} à U${u + height - 1}` : `U${u}`;
          const label = install
            ? p?.ok
              ? `Installer ${CATALOG[install.model].name} en ${span}`
              : `U${u} : ${p && !p.ok ? p.reason : ''}`
            : `U${u} libre`;
          return (
            <button
              key={`slot-${u}`}
              type="button"
              data-u={u}
              className={`rack-slot ${install ? (p?.ok ? 'slot-valid' : 'slot-invalid') : ''}`}
              style={{ gridRow: rowOf(u) }}
              aria-label={label}
              title={label}
              aria-disabled={!install || !p?.ok}
              tabIndex={install ? 0 : -1}
              onMouseEnter={() => install && setHoverU(u)}
              onMouseLeave={() => setHoverU(null)}
              onFocus={() => install && setHoverU(u)}
              onBlur={() => setHoverU(null)}
              onClick={() => {
                if (install && p?.ok) onInstall(u);
              }}
            >
              <span className="slot-text">{install ? (p?.ok ? `Installer ici · ${span}` : `U${u}`) : ''}</span>
            </button>
          );
        })}

        {install && hoverU !== null && (
          <div
            className={`rack-ghost ${preview?.ok ? 'ghost-ok' : 'ghost-bad'}`}
            style={{ gridRow: `${rowOf(previewTop)} / span ${previewTop - hoverU + 1}` }}
            aria-hidden="true"
          >
            {preview?.ok ? `${CATALOG[install.model].name} · ${height} U` : preview && !preview.ok ? preview.reason : ''}
          </div>
        )}

        {world.rack.map((d) => (
          <Device key={d.uid} device={d} rates={rates} world={world} selected={selected === d.uid} onSelect={onSelect} />
        ))}
      </div>
      {install && (
        <p className="rack-help" role="status">
          Choisis l'emplacement de départ : {CATALOG[install.model].name} occupe {height} U contiguës vers le haut.
          Tab ou flèches haut/bas pour parcourir, Entrée pour installer, Échap pour annuler.
        </p>
      )}
    </div>
  );
}

interface DeviceProps {
  device: InstalledDevice;
  rates: Rates;
  world: GameState;
  selected: boolean;
  onSelect(uid: string | null): void;
}

function Device({ device, rates, world, selected, onSelect }: DeviceProps) {
  const model = CATALOG[device.model];
  const top = device.startU + model.heightU - 1;
  const span = model.heightU > 1 ? `U${device.startU}–U${top}` : `U${device.startU}`;
  const netLoad = rates.capMbps > 0 ? (rates.gamingServed + rates.backupServed) / rates.capMbps : 0;
  const status = describeLoad(device, rates);
  return (
    <button
      type="button"
      className={`device device-${device.model} ${selected ? 'device-selected' : ''}`}
      style={{ gridRow: `${rowOf(top)} / span ${model.heightU}` }}
      aria-pressed={selected}
      aria-label={`${model.name}, ${span}, ${model.watts} W. ${status}`}
      onClick={() => onSelect(selected ? null : device.uid)}
    >
      {device.model === 'switch' && <SwitchFace rates={rates} load={netLoad} />}
      {device.model === 'server' && <ServerFace rates={rates} />}
      {device.model === 'nas' && <NasFace rates={rates} world={world} />}
      <span className="device-name">{model.name}</span>
    </button>
  );
}

function describeLoad(device: InstalledDevice, r: Rates): string {
  switch (device.model) {
    case 'switch':
      return `Trafic ${Math.round(r.gamingServed + r.backupServed)} sur ${r.capMbps} Mbit/s.`;
    case 'server':
      return `Calcul ${r.cpuGaming + r.cpuRender} sur ${r.cpuCap} unités.`;
    case 'nas':
      return r.backupServed > 0 ? `Transfert ${Math.round(r.backupServed)} Mbit/s.` : 'Au repos.';
  }
}

function Led({ color, period, label }: { color: string; period?: string; label?: string }) {
  return (
    <span
      className={`led ${period ? 'led-blink' : ''}`}
      style={{ ['--led' as string]: color, ['--blink' as string]: period ?? '0ms' }}
      aria-hidden={label ? undefined : true}
      title={label}
    />
  );
}

function SwitchFace({ rates, load }: { rates: Rates; load: number }) {
  // Port 1 : liaison opérateur, port 2 : serveur, port 3 : NAS.
  const ports = Array.from({ length: 8 }, (_, i) => {
    let active = 0;
    let color = '#3a4250';
    if (i === 0) {
      active = load;
      color = rates.saturated ? '#ff5d5d' : '#7ee787';
    } else if (i === 1 && rates.gamingServed > 0) {
      active = rates.gamingServed / Math.max(1, rates.capMbps);
      color = CONTRACT_COLORS.gaming;
    } else if (i === 2 && rates.backupServed > 0) {
      active = rates.backupServed / Math.max(1, rates.capMbps);
      color = CONTRACT_COLORS.backup;
    }
    return { active, color };
  });
  return (
    <span className="face face-switch" aria-hidden="true">
      <span className="badge">SW-8</span>
      <span className="ports">
        {ports.map((p, i) => (
          <span key={i} className="port">
            <Led color={p.active > 0 ? p.color : '#2a313c'} period={blink(p.active)} />
          </span>
        ))}
      </span>
      <Led color="#7ee787" />
    </span>
  );
}

function ServerFace({ rates }: { rates: Rates }) {
  const cells = Array.from({ length: rates.cpuCap || 8 }, (_, i) => {
    if (i < rates.cpuGaming) return CONTRACT_COLORS.gaming;
    if (i < rates.cpuGaming + rates.cpuRender) return CONTRACT_COLORS.render;
    return '#262c36';
  });
  const load = rates.cpuCap > 0 ? (rates.cpuGaming + rates.cpuRender) / rates.cpuCap : 0;
  return (
    <span className="face face-server" aria-hidden="true">
      <span className="bays">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="bay" />
        ))}
      </span>
      <span className="cpu-cells">
        {cells.map((c, i) => (
          <span key={i} className="cpu-cell" style={{ background: c }} />
        ))}
      </span>
      <span className="leds">
        <Led color="#7ee787" />
        <Led color="#79c0ff" period={blink(load)} />
      </span>
    </span>
  );
}

function NasFace({ rates, world }: { rates: Rates; world: GameState }) {
  const b = world.contracts.backup;
  const reservedGb = b.status === 'active' || b.status === 'delivered' ? CONTRACTS.backup.sizeGb : 0;
  const active = rates.backupServed > 0;
  return (
    <span className="face face-nas" aria-hidden="true">
      <span className="nas-bays">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="nas-bay">
            <Led color={active ? CONTRACT_COLORS.backup : '#2a313c'} period={active ? `${380 + i * 90}ms` : undefined} />
          </span>
        ))}
      </span>
      <span className="nas-meter" title={`${reservedGb} Go réservés sur 1 000`}>
        <span style={{ width: `${(reservedGb / 1000) * 100}%`, background: CONTRACT_COLORS.backup }} />
      </span>
      <Led color="#7ee787" />
    </span>
  );
}

/** Fiche de l'appareil sélectionné. */
export function DeviceDetail({ world, uid, rates }: { world: GameState; uid: string; rates: Rates }) {
  const d = world.rack.find((x) => x.uid === uid);
  if (!d) return null;
  const m = CATALOG[d.model];
  const top = d.startU + m.heightU - 1;
  const dependents: ContractId[] =
    d.model === 'switch' ? ['gaming', 'backup', 'render'] : d.model === 'server' ? ['gaming', 'render'] : ['backup'];
  const statusText: Record<string, string> = {
    offered: 'offre en attente',
    active: 'en cours',
    delivered: 'livré',
    failed: 'échoué',
    expired: 'expiré',
    ended: 'terminé',
  };
  const costPerHour = (m.watts / 1000) * SCENARIO.electricityEurPerKWh;
  return (
    <section className="device-detail" aria-label={`Fiche ${m.name}`}>
      <h3>{m.name}</h3>
      <p>{m.role}</p>
      <dl className="specs">
        <dt>Position</dt>
        <dd>{m.heightU > 1 ? `U${d.startU} à U${top}` : `U${d.startU}`} ({m.heightU} U)</dd>
        <dt>Consommation</dt>
        <dd>
          {m.watts} W · {formatEur(costPerHour)} par heure ({costPerHour.toLocaleString('fr-FR', { maximumFractionDigits: 4 })} €)
        </dd>
        {m.cpuUnits !== undefined && (
          <>
            <dt>Calcul</dt>
            <dd>
              {rates.cpuGaming + rates.cpuRender} / {m.cpuUnits} unités utilisées · {m.ramGb} Go de RAM
            </dd>
          </>
        )}
        {m.storageGb !== undefined && (
          <>
            <dt>Stockage</dt>
            <dd>
              {world.contracts.backup.status === 'active' || world.contracts.backup.status === 'delivered' ? CONTRACTS.backup.sizeGb : 0} Go réservés
              sur {m.storageGb.toLocaleString('fr-FR')} Go
            </dd>
          </>
        )}
        {m.ports !== undefined && (
          <>
            <dt>Réseau</dt>
            <dd>
              {m.ports} ports à {m.portGbps?.toLocaleString('fr-FR')} Gbit/s · liaison opérateur {world.linkMbps.toLocaleString('fr-FR')} Mbit/s
            </dd>
          </>
        )}
      </dl>
      <h4>Clients qui en dépendent</h4>
      <ul className="dependents">
        {dependents.map((c) => {
          const st = world.contracts[c].status;
          return (
            <li key={c}>
              <span className="chip" style={{ background: CONTRACT_COLORS[c] }} aria-hidden="true" />
              {CONTRACTS[c].client} — {statusText[st]}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
