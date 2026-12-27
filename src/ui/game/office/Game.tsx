/** Onglet Partie : nom, sauvegardes, mises à jour et réglages. */
import { useRef, useState } from 'react';
import { dateLabel, logoOf, setIdentity } from '../../../game/engine';
import { Icon } from '../../common/Icon';
import { CompanyLogo } from '../../common/Logo';
import { UpdateSettings, type Updates } from '../../updates';
import { CompanyNameDialog } from '../Dialogs';
import type { GameSession } from '../useGameSession';
import { SceneSettings } from '../scene/SceneSettings';
import { SoundSettings } from '../SoundSettings';

export function Game({ session, updates, readOnly }: { session: GameSession; updates: Updates; readOnly: boolean }) {
  const [confirmNew, setConfirmNew] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const s = session.world;
  return (
    <div className="g-stack">
      <div className="g-row">
        <span className="g-company-id">
          <CompanyLogo logo={logoOf(s)} name={s.companyName} size={44} />
          <span>
            <span className="g-sub">Entreprise</span>
            <strong className="g-company-name">{s.companyName}</strong>
          </span>
        </span>
        <button type="button" className="btn btn-row" disabled={readOnly} onClick={() => setRenaming(true)}>
          <Icon name="pencil" size={16} /> Changer le nom ou le logo
        </button>
      </div>
      {renaming && (
        <CompanyNameDialog
          title="Nom et logo de l’entreprise"
          text="Ils s’affichent partout : en-tête, parts de marché, enseigne. C’est gratuit."
          initial={s.companyName}
          initialLogo={s.logo}
          confirmLabel="Enregistrer"
          onClose={() => setRenaming(false)}
          onConfirm={(name, logo) => {
            session.run((w) => setIdentity(w, name, logo));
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
      <h3>Son</h3>
      <SoundSettings />
      <h3>Mises à jour</h3>
      <UpdateSettings updates={updates} />
      {confirmNew && (
        <CompanyNameDialog
          title="Recommencer la partie ?"
          text="La partie en cours est remplacée par une nouvelle, au garage, semaine 1. Exporte-la d’abord si tu veux la garder."
          initial={s.companyName}
          initialLogo={s.logo}
          confirmLabel="Recommencer"
          destructive
          onConfirm={(name, logo) => {
            session.newGame(name, logo);
            setConfirmNew(false);
          }}
          onClose={() => setConfirmNew(false)}
        />
      )}
    </div>
  );
}
