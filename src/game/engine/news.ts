/** Messages reçus : lesquels sont des nouvelles, et leur lecture. */
import { type InboxItem, type GameState, type Result, fail, done, clone } from './state';

export function isNews(item: InboxItem): boolean {
  return item.kind === 'rival' || item.kind === 'milestone' || item.kind === 'event';
}

/** Seules les actualités passives peuvent être lues en bloc. */
export function readAllNews(s: GameState): Result {
  const n = clone(s);
  n.inbox = n.inbox.filter(item => !isNews(item));
  return done(n);
}

export function ack(s: GameState, iid: string): Result {
  const item = s.inbox.find((i) => i.id === iid);
  if (!item) return fail('Rien à confirmer.');
  if (item.kind === 'review') return fail('Choisis d’abord le prix de sortie.');
  if (item.kind === 'recall') return fail('Choisis : rappeler ou ignorer.');
  const n = clone(s);
  n.inbox = n.inbox.filter((i) => i.id !== iid);
  return done(n);
}

/** Nouvelles des concurrents (non bloquantes), la plus récente d'abord. */
export function rivalNews(s: GameState): InboxItem[] {
  return s.inbox.filter((i) => i.kind === 'rival').reverse();
}

/** Nouvelles de jalon (non bloquantes), la plus récente d'abord. */
export function milestoneNews(s: GameState): InboxItem[] {
  return s.inbox.filter((i) => i.kind === 'milestone').reverse();
}
