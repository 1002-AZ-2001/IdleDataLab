/** Lectures simples : produits en cours, lieux, employés, définitions du contenu. */
import {
  ARCHS,
  AUDIENCES,
  LOCATIONS,
  START_YEAR,
  type ArchDef,
  type ArchId,
  type AudienceDef,
  type AudienceId,
  type LocationDef,
  type LocationId,
} from '../../content/hardware';
import { INVESTMENTS, type InvestmentDef } from '../../content/career';
import { COMPANIES } from '../../content/rivals';
import { CLIENTS } from '../../content/business';
import type { ProductStatus, Product, GameState } from './state';
import { eur, num, dateOf, calYear, eraTech } from './format';

export function archDef(id: ArchId): ArchDef {
  return ARCHS.find((a) => a.id === id)!;
}

export function audienceDef(id: AudienceId): AudienceDef {
  return AUDIENCES.find((a) => a.id === id)!;
}

export const DEV: ProductStatus[] = ['conception', 'needHardware', 'prototype', 'needStyle', 'finitions', 'review'];

/** Premier produit en cours de développement. */
export function devProduct(s: GameState): Product | null {
  return s.products.find((p) => DEV.includes(p.status)) ?? null;
}

/** Produits en cours de développement (deux possibles à l'usine). */
export function devProducts(s: GameState): Product[] {
  return s.products.filter((p) => DEV.includes(p.status));
}

export function locationDef(id: LocationId): LocationDef {
  return LOCATIONS.find((l) => l.id === id)!;
}

/** Lieu suivant (null à l'usine). */
/** Rang d'un lieu (garage 0, atelier 1, usine 2, campus 3) : « au moins l'usine » vaut aussi pour le campus. */
export function locIndex(id: LocationId): number {
  return LOCATIONS.findIndex((l) => l.id === id);
}

/** « Il faut l’usine. », « Il faut le campus. » : article élidé devant une voyelle. */
export function needLocation(id: LocationId): string {
  const l = locationDef(id).label.toLowerCase();
  return /^[aeiouyhéè]/.test(l) ? `Il faut l’${l}.` : `Il faut le ${l}.`;
}

export function nextLocation(s: GameState): LocationDef | null {
  const i = LOCATIONS.findIndex((l) => l.id === s.location);
  return LOCATIONS[i + 1] ?? null;
}

/** Ce qui manque pour déménager (null si possible). */
export function moveLock(s: GameState, loc: LocationDef): string | null {
  if (loc.year && calYear(s) < loc.year) return `Disponible en ${loc.year}.`;
  const miss: string[] = [];
  if (s.fans < loc.fans) miss.push(`${num(loc.fans - s.fans)} fans`);
  if (s.cash < loc.price) miss.push(eur(loc.price - s.cash));
  return miss.length ? `Il manque ${miss.join(' et ')}.` : null;
}

/** Charges de la semaine : loyer du lieu et salaires. */
export function weeklyCosts(s: GameState): { rent: number; salaries: number } {
  return { rent: locationDef(s.location).rent, salaries: s.staff.reduce((a, e) => a + e.salary, 0) };
}

/** Points d'équipe par semaine (avant l'effet de la phase), partagés entre les produits en cours. */
export function staffPoints(s: GameState): { tech: number; design: number } {
  return { tech: s.staff.reduce((a, e) => a + e.tech, 0), design: s.staff.reduce((a, e) => a + e.design, 0) };
}

/** Multiplicateur d'époque d'un produit : le style et la conception valent plus quand la technique progresse. */
export function eraOf(s: GameState, p: Product): number {
  return eraTech(s.startYear + dateOf(p.startWeek).year - 1) / eraTech(START_YEAR);
}

/** Multiplicateur d'époque du moment (1 en 1970). */
export function eraNow(s: GameState): number {
  return eraTech(calYear(s)) / eraTech(START_YEAR);
}

export function clientDef(id: string) {
  return CLIENTS.find((c) => c.id === id)!;
}

export function companyDef(id: string) {
  return COMPANIES.find((c) => c.id === id)!;
}

export function investmentDef(id: string): InvestmentDef | undefined {
  return INVESTMENTS.find((i) => i.id === id);
}
