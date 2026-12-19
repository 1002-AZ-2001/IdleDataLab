import { useState } from 'react';
import { dateLabel } from '../../game/engine';
import { ConfirmDialog } from '../common/ConfirmDialog';
import type { GameSession } from './useGameSession';

/** Aucun jeu ni minuteur n'est monté tant que la lecture a échoué. */
export function Recovery({ session }: { session: GameSession }) {
  const [choice, setChoice] = useState<'new' | 'backup' | File | null>(null);
  const [busy, setBusy] = useState(false);
  if (!session.recovery) return null;
  const { backup, raw, reason } = session.recovery;
  const confirm = async () => {
    if (!choice || busy) return;
    setBusy(true);
    try {
      if (typeof choice === 'string') await session.recover(choice);
      else await session.importSave(choice);
    } finally { setBusy(false); }
  };
  return (
    <main className="g-recovery g-stack">
      <span className="g-kicker">IdleDataLab · Récupération</span>
      <h1>La partie est protégée</h1>
      <p role="alert">Chargement interrompu. {reason}</p>
      <p>Le jeu est en pause et la sauvegarde automatique est suspendue. Garde une copie du fichier d’origine avant de le remplacer.</p>
      {session.notice && <p role="alert" className="notice notice-error">{session.notice.text}</p>}
      <div className="actions">
        {raw !== undefined && <button className="btn" onClick={session.exportSave}>Exporter les données d’origine</button>}
        <button className="btn" onClick={() => window.location.reload()}>Réessayer</button>
      </div>
      {session.role !== 'writer' ? <p>La récupération est disponible dans l’onglet principal.</p> : (
        <fieldset disabled={busy} className="g-stack">
          <legend>Reprendre la partie</legend>
          {backup && <>
            <p><strong>{backup.world.companyName}</strong> · {dateLabel(backup.world.week, backup.world.startYear)}</p>
            <button type="button" className="btn btn-primary" onClick={() => setChoice('backup')}>Restaurer la copie de secours</button>
          </>}
          <label>Importer une sauvegarde JSON
            <input type="file" accept="application/json,.json" onChange={e => {
              setChoice(e.target.files?.[0] ?? null);
              e.target.value = '';
            }} />
          </label>
          <button type="button" className="btn btn-danger" onClick={() => setChoice('new')}>Nouvelle partie</button>
        </fieldset>
      )}
      <ConfirmDialog open={choice !== null} title="Remplacer les données d’origine ?"
        text={choice === 'new' ? 'Tu repartiras du garage en semaine 1.' : 'La partie sélectionnée remplacera les données locales après vérification.'}
        destructive confirmLabel={choice === 'new' ? 'Recommencer' : 'Restaurer'} onConfirm={confirm} onClose={() => setChoice(null)} />
    </main>
  );
}
