import { useState, type CSSProperties, type ReactNode } from 'react';

/** Pli natif (lot 45). `open` n'est que l'état de départ : ensuite le joueur décide, même si le parent se redessine. */
export function Fold({ title, children, open = false, className = '', style }: { title: ReactNode; children?: ReactNode; open?: boolean; className?: string; style?: CSSProperties }) {
  const [start] = useState(open);
  return (
    <details className={`g-fold ${className}`.trim()} open={start} style={style}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}

/** Liste limitée à `limit` lignes, avec un bouton pour tout voir. `more` complète « Voir les 57 … ». `ordered` : numérotée à rebours. */
export function ShortList<T>({ items, limit = 5, more, render, className = 'g-list', ordered = false }: { items: readonly T[]; limit?: number; more: string; render(item: T, index: number): ReactNode; className?: string; ordered?: boolean }) {
  const [all, setAll] = useState(false);
  const rows = (all ? items : items.slice(0, limit)).map((item, i) => render(item, i));
  return (
    <>
      {ordered ? <ol className={className} reversed start={items.length}>{rows}</ol> : <ul className={className}>{rows}</ul>}
      {items.length > limit && (
        <button type="button" className="btn g-more" aria-expanded={all} onClick={() => setAll((x) => !x)}>
          {all ? 'Réduire' : `Voir les ${items.length} ${more}`}
        </button>
      )}
    </>
  );
}
