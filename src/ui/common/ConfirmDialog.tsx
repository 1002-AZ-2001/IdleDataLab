import { useEffect, useRef, type ReactNode } from 'react';

/** Ouvre ou ferme une boîte <dialog> modale native (focus piégé, Échap, retour du focus). */
export function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal?.();
      // Focus par défaut sur l'action sûre (React ne transmet pas autofocus au DOM).
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return ref;
}

/** Confirmation d'une action ; `destructive` met le bouton en couleur de danger. */
export function ConfirmDialog({ open, logo, title, text, confirmLabel, onConfirm, onClose, destructive = false }: {
  open: boolean;
  /** Dessin décoratif devant le titre. */
  logo?: ReactNode;
  title: string;
  text: string;
  confirmLabel: string;
  /** Action irréversible : bouton en couleur de danger. */
  destructive?: boolean;
  onConfirm(): void;
  onClose(): void;
}) {
  const ref = useModal(open);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="confirm-title">
      <h2 id="confirm-title">
        {logo}
        {title}
      </h2>
      <p>{text}</p>
      <div className="actions">
        <button
          type="button"
          className={destructive ? 'btn btn-danger' : 'btn btn-primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose} data-autofocus>
          Annuler
        </button>
      </div>
    </dialog>
  );
}
