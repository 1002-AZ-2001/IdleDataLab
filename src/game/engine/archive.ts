/** Archives du grand livre : les vieilles écritures de chaque semaine sont regroupées. */
import { LEDGER } from '../../content/hardware';
import type { LedgerEntry, GameState } from './state';
import { megaprojectDef } from './bonus';

const WEEKLY_ENTRY = /^(?:(.+):w(\d+):(vente|fab)|w(\d+):(charges|salaires|entretien|logistique|chantier-[a-z-]+)|(filiales|brevets|plateformes|encre):(\d+))$/;
const ARCHIVE_LABEL: Record<string, string> = {
  charges: 'Loyers',
  salaires: 'Salaires',
  entretien: 'Entretien',
  logistique: 'Logistique',
  filiales: 'Filiales',
  brevets: 'Brevets',
  plateformes: 'Commissions',
  encre: 'Encre',
};

/** Identifiant d'archive d'une écriture hebdomadaire antérieure à `cut`, ou null si elle reste détaillée. */
function archiveKey(e: LedgerEntry, cut: number): string | null {
  const m = WEEKLY_ENTRY.exec(e.id);
  if (!m) return null;
  const week = Number(m[2] ?? m[4] ?? m[7]);
  if (week >= cut) return null;
  return m[1] !== undefined ? `${m[1]}:archive:${m[3]}` : `archive:${m[5] ?? m[6]}`;
}

/**
 * Regroupe les écritures hebdomadaires de plus de LEDGER.keep semaines (lot 34) :
 * une archive par produit (ventes, fabrication) et par type de charge ou de recette.
 * La trésorerie et les statistiques récentes ne changent pas. Mute `n` (déjà cloné).
 */
export function archiveLedger(n: GameState): void {
  const cut = n.week - LEDGER.keep;
  if (cut <= n.ledgerCut) return;
  const totals = new Map<string, { amount: number; kind: LedgerEntry['kind'] }>();
  const rest: LedgerEntry[] = [];
  for (const e of n.ledger) {
    const key = e.id.includes(':archive:') || e.id.startsWith('archive:') ? e.id : archiveKey(e, cut);
    if (key === null) {
      rest.push(e);
      continue;
    }
    const t = totals.get(key) ?? { amount: 0, kind: e.kind };
    t.amount += e.amount;
    totals.set(key, t);
  }
  const names = new Map(n.products.map((p) => [p.id, p.name]));
  const archives: LedgerEntry[] = [];
  for (const [id, t] of totals) {
    if (t.amount === 0) continue;
    const [owner, , what] = id.split(':');
    const type = id.slice(8);
    const label = owner === 'archive' ? `${ARCHIVE_LABEL[type] ?? `Chantier · ${megaprojectDef(type.replace(/^chantier-/, ''))?.label ?? type}`} (archives)` : `${what === 'vente' ? 'Ventes' : 'Fabrication'} · ${names.get(owner) ?? owner} (archives)`;
    archives.push({ id, week: cut - 1, amount: t.amount, kind: t.kind, label });
  }
  n.ledger = [...archives, ...rest];
  n.ledgerCut = cut;
}
