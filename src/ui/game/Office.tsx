/**
 * Le bureau : statistiques (ventes en barres vertes et rouges), entreprise (lieu, équipe, recrutement), journal et partie.
 * Ouvrir le bureau met le temps en pause ; rien ici ne fait avancer le calendrier.
 */
import { tabKeys } from './tabs';
import { useModal } from '../common/ConfirmDialog';
import { Icon, famStyle, type IconName } from '../common/Icon';
import type { Updates } from '../updates';
import type { GameSession } from './useGameSession';
import { Career } from './office/Career';
import { Company } from './office/Company';
import { Contracts } from './office/Contracts';
import { Game } from './office/Game';
import { Journal } from './office/Journal';
import { Market } from './office/Market';
import { Research } from './office/Research';
import { Stats } from './office/Stats';

export type OfficeTab = 'stats' | 'entreprise' | 'contrats' | 'marche' | 'carriere' | 'recherche' | 'journal' | 'partie';

/** Onglets ; `fam` = teinte de l'icône (jetons --fam-*). */
const TABS: { id: OfficeTab; label: string; icon: IconName; fam: string }[] = [
  { id: 'stats', label: 'Statistiques', icon: 'chart', fam: 'cpu' },
  { id: 'entreprise', label: 'Entreprise', icon: 'building', fam: 'board' },
  { id: 'contrats', label: 'Contrats', icon: 'briefcase', fam: 'storage' },
  { id: 'marche', label: 'Marché', icon: 'trophy', fam: 'gpu' },
  { id: 'carriere', label: 'Carrière', icon: 'star', fam: 'psu' },
  { id: 'recherche', label: 'Recherche', icon: 'test', fam: 'ram' },
  { id: 'journal', label: 'Journal', icon: 'list', fam: 'screen' },
  { id: 'partie', label: 'Partie', icon: 'folder', fam: 'io' },
];

/** Lot 43 : onglets qui mènent à une étape du guide « Premiers pas ». */
const TAB_GUIDE: Partial<Record<OfficeTab, string>> = { contrats: 'contrat', recherche: 'recherche', entreprise: 'atelier employe' };

export function Office({
  session,
  updates,
  tab,
  onTab,
  onClose,
  onNew,
  onSuccessor,
}: {
  session: GameSession;
  updates: Updates;
  tab: OfficeTab | null;
  onTab(t: OfficeTab): void;
  onClose(): void;
  onNew(): void;
  onSuccessor(pid: string): void;
}) {
  const ref = useModal(tab !== null);
  const readOnly = session.role !== 'writer';
  return (
    <dialog ref={ref} className="dialog g-bureau" onClose={e => {
      // Échap dans un bilan ou une confirmation ne ferme que la fenêtre au premier plan.
      if (e.target === e.currentTarget) onClose();
    }} aria-labelledby="g-bureau-title">
      <header className="g-dialog-head">
        <p className="g-kicker">Bureau · le temps est en pause</p>
        <h2 id="g-bureau-title">{TABS.find((t) => t.id === tab)?.label ?? 'Bureau'}</h2>
        <button type="button" className="g-close" aria-label="Fermer le bureau" onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="g-tabs" role="tablist" aria-label="Fiches du bureau" onKeyDown={(e) => tab && tabKeys(e, TABS.map((t) => t.id), tab, onTab, (id) => `gtab-${id}`)}>
        {TABS.map((t) => (
          <button key={t.id} id={`gtab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} aria-controls="g-tabpanel" className="g-tab" data-guide={TAB_GUIDE[t.id]} style={famStyle(t.fam)} onClick={() => onTab(t.id)}>
            <Icon name={t.icon} size={16} /> <span>{t.label}</span>
          </button>
        ))}
      </div>
      {tab && session.notice && <div role={session.notice.kind === 'error' ? 'alert' : 'status'} className={`notice notice-${session.notice.kind}`}>
        <span>{session.notice.text}</span>
        <button type="button" className="g-icon" aria-label="Fermer le message" onClick={session.dismissNotice}>✕</button>
      </div>}
      {/* Clé par onglet : chaque page s'ouvre en haut, sans garder le défilement de la précédente. */}
      <div key={tab ?? 'ferme'} className="g-tabpanel" id="g-tabpanel" role="tabpanel" aria-labelledby={`gtab-${tab}`}>
        {tab === 'stats' && <Stats session={session} onNew={onNew} onSuccessor={onSuccessor} readOnly={readOnly} />}
        {tab === 'entreprise' && <Company session={session} readOnly={readOnly} />}
        {tab === 'contrats' && <Contracts session={session} readOnly={readOnly} />}
        {tab === 'marche' && <Market session={session} readOnly={readOnly} />}
        {tab === 'carriere' && <Career session={session} readOnly={readOnly} />}
        {tab === 'recherche' && <Research session={session} readOnly={readOnly} />}
        {tab === 'journal' && <Journal session={session} />}
        {tab === 'partie' && <Game session={session} updates={updates} readOnly={readOnly} />}
      </div>
    </dialog>
  );
}
