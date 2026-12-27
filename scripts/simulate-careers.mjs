/**
 * IdleDataLab • Trois carrières reproductibles, en mémoire.
 * Depuis la racine du jeu, avec Node 24 et les dépendances de npm ci,
 * exécuter node scripts/simulate-careers.mjs
 * Option --until 2090 : poursuivre après 2020, où arrivent les générations de composants.
 * Le script n’ouvre aucun profil de navigateur et n’écrit aucune sauvegarde.
 */
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
const game = await vite.ssrLoadModule('/src/game/engine.ts');
const { makeSave, validateSave } = await vite.ssrLoadModule('/src/game/save.ts');
await vite.close();

function apply(result) {
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function readNews(world) {
  for (const item of world.inbox) {
    if (item.kind === 'review' || game.isNews(item)) continue;
    if (item.kind === 'show' && withShows) {
      const offer = game.standsFor(world).filter(x => !x.lock && x.cost < world.cash / 10).at(-1);
      if (offer) {
        world = apply(game.bookShow(world, item.id, offer.def.id));
        continue;
      }
    }
    world = apply(item.kind === 'recall' ? game.ignoreFlaw(world, item.ref) : game.ack(world, item.id));
  }
  return world;
}

function advance(world, weeks) {
  for (let i = 0; i < weeks; i++) world = readNews(apply(game.tick(world)));
  return world;
}

const priorities = [
  'outils', 'simulation', 'sav', 'marketing', 'chaine', 'brevet-ordinateurs', 'brevet-jeu',
  'brevet-mobile', 'qualite', 'cms', 'jat', 'communaute', 'labo', 'etude-bureau', 'distrib', 'puces',
].map(id => 'up:' + id);

function prepare(world, diversify) {
  const next = game.nextLocation(world);
  if (next && world.cash >= next.price * 1.6 && !game.moveLock(world, next)) {
    world = readNews(apply(game.moveTo(world, next.id)));
  }
  if (world.staff.length < game.locationDef(world.location).seats && world.cash > 1_500_000_000) {
    world = apply(game.hire(world, 0, world.staff.length % 3 === 0 ? 'chercheur' : 'ingenieur'));
  }
  for (let j = 0; j < 8; j++) {
    const ready = game.researchItems(world).filter(item =>
      item.state === 'ready' && item.cost <= world.rp && (priorities.includes(item.id) ||
        (item.kind === 'part' && ['cpu', 'ram', 'screen', 'battery'].includes(item.slot))));
    if (!ready.length) break;
    const id = priorities.find(key => ready.some(item => item.id === key)) ?? ready[0].id;
    world = apply(game.research(world, id));
  }
  if (diversify && game.calYear(world) >= 2007 && !world.archs.includes('mobile')) {
    const r = game.research(world, 'arch:mobile');
    if (r.ok) world = r.state;
  }
  return world;
}

function quarter(world, diversify) {
  const start = world.week;
  world = prepare(world, diversify);
  const arch = !diversify ? 'calc' : world.archs.includes('mobile') ? 'mobile' : world.archs.includes('pc') ? 'pc' : 'calc';
  const previous = withShows ? world.products.findLast(p => p.arch === arch) : null;
  world = apply(game.startProduct(world, arch, 'bureau', 'B' + (world.products.length + 1), previous?.line, previous?.id));
  const p = world.products.at(-1);
  world = advance(world, game.phaseWeeks(p, 0));
  const { parts, tune } = game.prefillHardware(world, p);
  world = apply(game.chooseHardware(world, p.id, parts, tune));
  world = advance(world, game.phaseWeeks(p, 1));
  world = apply(game.chooseStyle(world, p.id, { shape: 'compact', finish: 'alu', color: 'blanc', detail: 'logo' }));
  world = advance(world, game.phaseWeeks(p, 2));
  world = readNews(apply(game.releaseProduct(world, p.id, 'premium')));
  if (world.week > start + 12) throw new Error('Un projet dépasse le trimestre.');
  return advance(world, start + 12 - world.week);
}

// Les mesures sont facultatives. Chaque essai part du même état et n’est
// jamais réinjecté dans la simulation. Les durées excluent le rendu et IndexedDB.
function medianMs(action) {
  for (let i = 0; i < 5; i++) action();
  const times = Array.from({ length: 31 }, () => {
    const start = performance.now();
    action();
    return performance.now() - start;
  });
  return Number(times.sort((a, b) => a - b)[15].toFixed(3));
}

const benchmark = process.argv.includes('--benchmark');
const until = process.argv.includes('--until') ? Number(process.argv[process.argv.indexOf('--until') + 1]) : 2020;
if (!Number.isInteger(until) || until < 1970 || until > 2200) throw new Error('--until attend une année entre 1970 et 2200.');
const meanScore = (world) => {
  const last = world.products.filter(p => p.score !== null).slice(-8);
  return (last.reduce((sum, p) => sum + p.score, 0) / last.length).toFixed(1);
};
let withShows = false;
for (const strategy of ['calc', 'diversification', 'salons']) {
  withShows = strategy === 'salons';
  const diversify = strategy !== 'calc';
  console.log(withShows ? 'Diversification avec gammes et salons' : diversify ? 'Calculatrice, PC et smartphone' : 'Calculatrice uniquement');
  let s = game.createGame();
  for (let year = 1970; year <= until; year++) {
    for (let i = 0; i < 4; i++) s = quarter(s, diversify);
    const check = validateSave(makeSave(s, year));
    if (!check.ok) throw new Error(`${strategy} en ${year} · ${check.error}`);
    s = check.save.world;
    if (year % 10 === 0) console.log(year, s.location, s.products.length, game.eur(s.cash), s.fans, 'note', meanScore(s));
  }
  if (benchmark) {
    console.log('Médianes du moteur sur 31 essais en ms', {
      semaine: medianMs(() => apply(game.tick(s))),
      renommage: medianMs(() => apply(game.setIdentity(s, 'Pixel', null))),
      gammes: medianMs(() => game.linesFor(s)),
      prochainJalon: medianMs(() => game.nextMilestone(s)),
    });
  }
  const income = game.incomeSources(s);
  console.log({
    jalons: s.milestones.length, salons: s.ledger.filter(e => e.id.endsWith(':stand')).length, semaine: s.week, ecritures: s.ledger.length,
    produits: Object.fromEntries(['calc','pc','mobile'].map(id => [id, s.products.filter(p => p.arch === id).length])),
    ventes: game.eur(income.products),
    brevets: game.eur(income.patents),
  });
}
