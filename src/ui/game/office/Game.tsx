/** Onglet Partie : nom, sauvegardes, mises à jour et réglages. */
import { useRef, useState } from 'react';
import { setIdentity, dateLabel } from '../../../game/engine';
import { Icon } from '../../common/Icon';
import { UpdateSettings, type Updates } from '../../updates';
import { CompanyNameDialog } from '../Dialogs';
import type { GameSession } from '../useGameSession';
import { SceneSettings } from '../scene/SceneSettings';

export function Game({ session, updates, readOnly }: { session: GameSession; updates: Updates; readOnly: boolean }) {
  const [confirmNew, setConfirmNew] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const s = session.world;
  return (
    <div className="g-stack">
      <div className="g-row">
        <span>
          <span className="g-sub">Entreprise</span>
          <strong className="g-company-name">{s.companyName}</strong>
        </span>
        <button type="button" className="btn btn-row" disabled={readOnly} onClick={() => setRenaming(true)}>
          <Icon name="pencil" size={16} /> Renommer
        </button>
      </div>
      {renaming && (
        <CompanyNameDialog
          title="Renommer l’entreprise"
          text="Le nouveau nom s’affiche partout : en-tête, parts de marché, journal. C’est gratuit."
          initial={s.companyName}
          confirmLabel="Renommer"
          onClose={() => setRenaming(false)}
          onConfirm={(name) => {
            session.run((w) => setIdentity(w, name, w.logo));
            setRenaming(false);
          }}
        />
      )}
      <p>
        {dateLabel(s.week, s.startYear)}. Le temps s’arrête quand tu fermes le jeu, ouvres une fenêtre ou mets en pause : rien n’avance hors ligne.
      </p>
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
        <button type="button" className="btn btn-danger" disabled={readOnly} onClick={() => setConfirmNew(true)}>
          Recommencer
        </button>
      </div>
      {session.guideHidden && (
        <>
          <h3>Premiers pas</h3>
          <div className="g-row">
            <span className="g-sub">Le guide de première partie est masqué.</span>
            <button type="button" className="btn" onClick={() => session.setGuideHidden(false)}>
              Afficher le guide
            </button>
          </div>
        </>
      )}
      <h3>Affichage</h3>
      <SceneSettings />
      <h3>Mises à jour</h3>
      <UpdateSettings updates={updates} />
      {confirmNew && (
        <CompanyNameDialog
          title="Recommencer la partie ?"
          text="La partie en cours est remplacée par une nouvelle, au garage, semaine 1. Exporte-la d’abord si tu veux la garder."
          initial={session.world.companyName}
          confirmLabel="Recommencer"
          destructive
          onConfirm={(name) => {
            session.newGame(name);
            setConfirmNew(false);
          }}
          onClose={() => setConfirmNew(false)}
        />
      )}
    </div>
  );
}
