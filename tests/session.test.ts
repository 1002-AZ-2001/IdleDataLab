// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { createGame, tick } from '../src/game/engine';
import { makeSave } from '../src/game/save';
import { openDb, readKey, writeKey } from '../src/storage/idb';
import { BACKUP_KEY, GAME_KEY, useGameSession, type GameSession } from '../src/ui/game/useGameSession';

let root: Root;
let session: GameSession;
function Probe() {
  session = useGameSession();
  return null;
}

async function mount() {
  const previous = session;
  root = createRoot(document.createElement('div'));
  root.render(createElement(StrictMode, null, createElement(Probe)));
  await vi.waitFor(() => {
    expect(session).not.toBe(previous);
    expect(session?.role).toBe('writer');
  });
}

afterEach(() => root.unmount());

it('préserve une partie refusée après deux lectures et exige une restauration explicite', async () => {
  const db = await openDb();
  const valid = makeSave(createGame('Secours'), 123);
  const bad = structuredClone(valid);
  bad.world.cash++;
  await writeKey(db, GAME_KEY, bad, { key: BACKUP_KEY, value: valid });
  for (let i = 0; i < 2; i++) {
    if (i) root.unmount();
    await mount();
    expect(session.recovery?.raw).toEqual(bad);
    expect(session.run(tick)).toBe(false);
    session.newGame();
    expect(await session.flush()).toBe(false);
    expect(await readKey(db, GAME_KEY)).toEqual(bad);
    expect(await readKey(db, BACKUP_KEY)).toEqual(valid);
  }
  await session.recover('backup');
  await vi.waitFor(() => expect(session.recovery).toBeNull());
  expect(session.world).toEqual(valid.world);
  expect(await readKey(db, GAME_KEY)).toMatchObject({ world: valid.world });
  expect(await readKey(db, BACKUP_KEY)).toEqual(valid);
  db.close();
});

it('sauvegarde chaque semaine et garde une copie avant un nouveau départ', async () => {
  const db = await openDb();
  const initial = makeSave(createGame('Première'), 1);
  await writeKey(db, GAME_KEY, initial);
  await mount();
  await vi.waitFor(() => expect(session.world.companyName).toBe('Première'));
  for (let week = 2; week <= 5; week++) {
    expect(session.run(tick)).toBe(true);
    expect(await readKey(db, GAME_KEY)).toMatchObject({ world: { week } });
    expect(await readKey(db, BACKUP_KEY)).toMatchObject({ world: { week: week === 5 ? 5 : 1 } });
  }
  expect(session.run(tick)).toBe(true);
  session.newGame('Seconde');
  expect(await readKey(db, GAME_KEY)).toMatchObject({ world: { week: 1, companyName: 'Seconde' } });
  expect(await readKey(db, BACKUP_KEY)).toMatchObject({ world: { week: 6, companyName: 'Première' } });
  db.close();
});

it('propose le secours si seule la clé principale a disparu', async () => {
  const db = await openDb();
  const valid = makeSave(createGame('Dernière copie'), 1);
  await writeKey(db, BACKUP_KEY, valid);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('saves', 'readwrite');
    tx.objectStore('saves').delete(GAME_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  await mount();
  expect(session.recovery?.backup).toEqual(valid);
  expect(await session.flush()).toBe(false);
  expect(await readKey(db, GAME_KEY)).toBeUndefined();
  await session.recover('new');
  expect(await readKey(db, GAME_KEY)).toMatchObject({ world: createGame() });
  expect(await readKey(db, BACKUP_KEY)).toEqual(valid);
  db.close();
});

it('garde les succès d’une partie à l’autre, hors de la sauvegarde', async () => {
  const { ACHIEVEMENTS_KEY } = await import('../src/ui/game/useGameSession');
  await mount();
  const week1990 = (1990 - 1970) * 48 + 1;
  expect(session.run((s) => ({ ok: true, state: { ...s, week: week1990 } }))).toBe(true);
  await vi.waitFor(() => expect(session.achievements['sans-tache']).toMatchObject({ year: 1990 }));
  const db = await openDb();
  await vi.waitFor(async () => expect(await readKey(db, ACHIEVEMENTS_KEY)).toMatchObject({ 'sans-tache': { year: 1990 } }));
  expect(JSON.stringify(await readKey(db, GAME_KEY))).not.toContain('sans-tache');
  session.newGame();
  await vi.waitFor(() => expect(session.world.week).toBe(1));
  expect(session.achievements['sans-tache']).toBeDefined();
  root.unmount();
  await mount();
  await vi.waitFor(() => expect(session.achievements['sans-tache']).toBeDefined());
});

it('garde le guide masqué entre deux ouvertures', async () => {
  const { GUIDE_KEY } = await import('../src/ui/game/useGameSession');
  await mount();
  expect(session.guideHidden).toBe(false);
  session.setGuideHidden(true);
  await vi.waitFor(() => expect(session.guideHidden).toBe(true));
  const db = await openDb();
  await vi.waitFor(async () => expect(await readKey(db, GUIDE_KEY)).toEqual({ hidden: true }));
  db.close();
  root.unmount();
  await mount();
  await vi.waitFor(() => expect(session.guideHidden).toBe(true));
});

it('ignore un guide-v1 illisible', async () => {
  const { GUIDE_KEY } = await import('../src/ui/game/useGameSession');
  const db = await openDb();
  await writeKey(db, GUIDE_KEY, 'oops');
  db.close();
  await mount();
  await new Promise((r) => setTimeout(r, 20));
  expect(session.guideHidden).toBe(false);
});
