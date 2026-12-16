import type { Spread } from '../../domain/spread.js';

export const SPREAD_REPOSITORY = Symbol('SPREAD_REPOSITORY');

export interface SpreadRepositoryPort {
  findById(userId: string, spreadId: string): Promise<Spread | null>;
  save(spread: Spread): Promise<void>;
}
