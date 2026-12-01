import { CATALOG, SCENARIO } from '../content/scenario';
import { hasRoomFor, type Draft } from '../game/commands';
import { formatEur } from '../game/format';
import type { GameState } from '../game/types';
import type { InstallMode } from './Rack';

interface ShopProps {
  world: GameState;
  install: InstallMode | null;
  draft: Draft | null;
  readOnly: boolean;
  onInstallMode(m: InstallMode | null): void;
  onBuyNas(): void;
  onTry(d: Draft): void;
  onConfirm(d: Draft): void;
  onCancel(): void;
}

export function Shop({ world, install, draft, readOnly, onInstallMode, onBuyNas, onTry, onConfirm, onCancel }: ShopProps) {
  const nas = CATALOG.nas;
  const ownsNas = world.rack.some((d) => d.model === 'nas') || world.inventory.some((d) => d.model === 'nas');
  const up = SCENARIO.linkUpgrade;
  const linkDraft = draft?.kind === 'link';
  return (
    <section className="panel shop" aria-labelledby="shop-title">
      <h2 id="shop-title">Inventaire et achats</h2>
      {world.inventory.length > 0 ? (
        <ul className="inventory">
          {world.inventory.map((item) => {
            const m = CATALOG[item.model];
            const room = hasRoomFor(world, m.heightU);
            const selected = install?.uid === item.uid;
            return (
              <li key={item.uid}>
                <span>
                  <strong>{m.name}</strong> · {m.heightU} U · {m.watts} W
                </span>
                <button
                  type="button"
                  className={selected ? 'btn btn-primary' : 'btn'}
                  aria-pressed={selected}
                  disabled={readOnly || !room}
                  onClick={() => onInstallMode(selected ? null : { uid: item.uid, model: item.model })}
                >
                  {selected ? 'Choisis un emplacement…' : 'Installer'}
                </button>
                {!room && <p className="req">Plus de {m.heightU} U contiguës libres dans la baie.</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">Inventaire vide.</p>
      )}

      <div className="offer-card">
        <h3>
          {nas.name} <span className="price">{formatEur(nas.cost ?? 0)}</span>
        </h3>
        <p>2 U · 1 To utile · 35 W. Nécessaire pour signer la sauvegarde de la photographe.</p>
        <button
          type="button"
          className="btn"
          disabled={readOnly || ownsNas || world.money < (nas.cost ?? 0) || world.finished}
          onClick={onBuyNas}
        >
          {ownsNas ? 'Déjà acheté' : `Acheter pour ${formatEur(nas.cost ?? 0)}`}
        </button>
        {!ownsNas && world.money < (nas.cost ?? 0) && <p className="req">Fonds insuffisants.</p>}
      </div>

      <div className="offer-card">
        <h3>
          Liaison {up.mbps.toLocaleString('fr-FR')} Mbit/s <span className="price">{formatEur(up.cost)}</span>
        </h3>
        <p>
          Achat unique pour ce scénario : le plafond passe de {world.linkUpgraded ? up.mbps.toLocaleString('fr-FR') : world.linkMbps.toLocaleString('fr-FR')} à{' '}
          {up.mbps.toLocaleString('fr-FR')} Mbit/s, immédiatement.
        </p>
        {world.linkUpgraded ? (
          <p className="live">Liaison déjà améliorée.</p>
        ) : (
          <div className="actions">
            <button type="button" className="btn" aria-pressed={linkDraft} disabled={readOnly || world.finished} onClick={() => onTry({ kind: 'link' })}>
              Essayer sur mon planning
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={readOnly || world.money < up.cost || world.finished}
              onClick={() => onConfirm({ kind: 'link' })}
            >
              Acheter pour {formatEur(up.cost)}
            </button>
            {linkDraft && (
              <button type="button" className="btn btn-ghost" onClick={onCancel}>
                Annuler
              </button>
            )}
            {world.money < up.cost && <p className="req">Fonds insuffisants : solde {formatEur(world.money)}.</p>}
          </div>
        )}
      </div>
    </section>
  );
}
