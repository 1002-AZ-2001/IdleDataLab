/** Équipe : candidats, embauche, départ et formation. */
import { STAFF, type Role } from '../../content/hardware';
import { type Employee, type GameState, type Result, fail, done, clone, newId, log, post } from './state';
import { eur, num, dateOf, seeded } from './format';
import { locationDef } from './lookup';
import { checkMilestones } from './career';

/** Candidats du moment : tirés d'une graine (semaine, embauches) ; recharger ne les change pas. */
export type Candidate = Omit<Employee, 'id' | 'hiredWeek' | 'trained'>;

/** Candidats du moment pour un rôle : tirés d'une graine (semaine, embauches) ; recharger ne les change pas. */
export function candidates(s: GameState, role: Role = 'ingenieur'): Candidate[] {
  const year = dateOf(s.week).year;
  const used = new Set(s.staff.map((e) => e.name));
  const pool = STAFF.names.filter((x) => !used.has(x));
  const tag = role === 'ingenieur' ? '' : `${role}:`;
  return Array.from({ length: STAFF.candidates }, (_, i) => {
    const r = (k: string) => seeded(`cand:${tag}${s.week}:${s.hires}:${i}:${k}`);
    const total = Math.round(STAFF.base + STAFF.perYear * (year - 1)) + Math.floor(r('t') * (STAFF.spread + 1));
    const salary = Math.round((total * STAFF.salaryPerPoint * (0.85 + 0.3 * r('p'))) / 100) * 100;
    const name = pool.length ? pool[Math.floor(r('n') * pool.length)] : `Recrue ${s.hires + i + 1}`;
    if (role === 'chercheur') return { name, role, tech: 0, design: 0, research: total, salary };
    const share = 0.2 + 0.6 * r('s');
    const tech = Math.round(total * share);
    return { name, role, tech, design: total - tech, research: 0, salary };
  });
}

export type TrainStat = 'tech' | 'design' | 'research';

export function trainCost(e: Employee): number {
  return STAFF.train.base + STAFF.train.step * e.trained;
}

/** Formation : +2 sur une stat, payée en points de recherche ; le salaire suit. */
export function train(s: GameState, eid: string, stat: TrainStat): Result {
  const e0 = s.staff.find((x) => x.id === eid);
  if (!e0) return fail('Employé inconnu.');
  if ((e0.role === 'chercheur') !== (stat === 'research')) return fail(e0.role === 'chercheur' ? 'Un chercheur se forme en Recherche.' : 'Un ingénieur se forme en Technique ou en Design.');
  const cost = trainCost(e0);
  if (s.rp < cost) return fail(`Il manque ${num(cost - s.rp)} points de recherche.`);
  const n = clone(s);
  const e = n.staff.find((x) => x.id === eid)!;
  e[stat] += STAFF.train.gain;
  e.trained += 1;
  e.salary += STAFF.train.gain * STAFF.salaryPerPoint;
  n.rp -= cost;
  const name = stat === 'tech' ? 'Technique' : stat === 'design' ? 'Design' : 'Recherche';
  log(n, `${e.name} suit une formation : ${name} +${STAFF.train.gain}.`);
  return done(n, `${e.name} : ${name} +${STAFF.train.gain}.`);
}

export function hire(s: GameState, index: number, role: Role = 'ingenieur'): Result {
  const loc = locationDef(s.location);
  if (s.staff.length >= loc.seats) return fail(loc.seats ? `Plus de place : ${loc.seats} postes au maximum.` : 'Pas de place au garage : déménage dans un atelier.');
  const c = candidates(s, role)[index];
  if (!c) return fail('Candidat inconnu.');
  const fee = c.salary * STAFF.feeWeeks;
  if (s.cash < fee) return fail(`Il manque ${eur(fee - s.cash)} pour les frais de recrutement.`);
  const n = clone(s);
  const id = newId(n, 'e');
  n.staff.push({ id, name: c.name, role: c.role, tech: c.tech, design: c.design, research: c.research, trained: 0, salary: c.salary, hiredWeek: n.week });
  n.hires += 1;
  post(n, `${id}:recrutement`, -fee, 'charges', `Recrutement · ${c.name}`);
  log(n, c.role === 'chercheur' ? `${c.name} rejoint l’équipe comme chercheur (Recherche ${c.research}).` : `${c.name} rejoint l’équipe (Technique ${c.tech}, Design ${c.design}).`);
  checkMilestones(n);
  return done(n, `${c.name} rejoint l’équipe.`);
}

export function fire(s: GameState, eid: string): Result {
  const e = s.staff.find((x) => x.id === eid);
  if (!e) return fail('Employé inconnu.');
  const n = clone(s);
  n.staff = n.staff.filter((x) => x.id !== eid);
  log(n, `${e.name} quitte l’équipe.`);
  return done(n, `${e.name} quitte l’équipe.`);
}
