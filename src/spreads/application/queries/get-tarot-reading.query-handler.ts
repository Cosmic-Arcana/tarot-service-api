import { Inject, Injectable } from '@nestjs/common';
import type { Spread } from '../../domain/spread.js';
import { SPREAD_REPOSITORY, type SpreadRepositoryPort } from '../ports/spread-repository.port.js';
import { GetTarotReadingQuery } from './get-tarot-reading.query.js';

@Injectable()
export class GetTarotReadingQueryHandler {
  constructor(@Inject(SPREAD_REPOSITORY) private readonly spreads: SpreadRepositoryPort) {}

  execute(query: GetTarotReadingQuery): Promise<Spread | null> {
    return this.spreads.findById(query.sub, query.readingId);
  }
}
