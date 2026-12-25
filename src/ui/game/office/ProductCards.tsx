import { useMemo } from 'react';
import { archDef, shortEur, productReport, productExpenses, eur, num, type GameState } from '../../../game/engine';
import { Icon, type IconName } from '../../common/Icon';
import { Bars, productBars } from './parts';

/** Cartes des produits en vente, en surimpression à droite du garage. */
export function ProductCards({ world, onOpen }: { world: GameState; onOpen(): void }) {
  const expenses = useMemo(() => productExpenses(world), [world]);
  const list = world.products.filter((p) => {
    if (p.status === 'market') return true;
    // Un retrait dès la sortie ne laisse aucune semaine dans l’historique.
    const lastWeek = p.history.at(-1)?.week ?? p.releaseWeek;
    return p.status === 'retired' && lastWeek != null && lastWeek >= world.week - 8;
  }).slice(-3).reverse();
  if (!list.length) return null;
  return (
    <aside className="g-products" aria-label="Produits en vente">
      {list.map((p) => {
        const t = productReport(p, expenses);
        const last = p.history.at(-1);
        return (
          <button key={p.id} type="button" className="g-product" onClick={onOpen} aria-label={`${p.name} : ${num(t.units)} vendus, bénéfice ${eur(t.net)}. Ouvrir les statistiques.`}>
            <span className="g-product-head">
              <Icon name={archDef(p.arch).icon as IconName} size={16} />
              <strong>{p.name}</strong>
              {p.discount > 0 && p.status === 'market' ? <span className="g-tag">−{p.discount} %</span> : null}
              <span className="g-sub">{p.score}/10</span>
            </span>
            <span className="g-product-line">
              {p.status === 'retired' ? 'Terminé' : `${num(last?.units ?? 0)}/sem`} · {num(t.units)} vendus
              <span className={t.net >= 0 ? 'pos' : 'neg'} title={eur(t.net)}>
                {t.net >= 0 ? '+' : '−'}
                {shortEur(Math.abs(t.net))}
              </span>
            </span>
            <Bars data={productBars(p, world.startYear, 20)} label={`Ventes de ${p.name}`} height={40} />
          </button>
        );
      })}
    </aside>
  );
}
