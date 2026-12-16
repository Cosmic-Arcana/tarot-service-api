import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Spread } from '../../domain/spread.js';
import { ReadingGenerationUnavailableError } from '../../domain/reading-generation-unavailable.error.js';
import { LiveSpreadsHub } from '../../infrastructure/live-spreads.hub.js';
import { SpreadCreatedPublisher } from '../../infrastructure/spread-created.publisher.js';
import {
  SPREAD_GENERATOR,
  type GeneratedSpread,
  type SpreadGeneratorPort,
} from '../ports/spread-generator.port.js';
import { SPREAD_REPOSITORY, type SpreadRepositoryPort } from '../ports/spread-repository.port.js';
import { CreateTarotReadingCommand } from './create-tarot-reading.command.js';

@Injectable()
export class CreateTarotReadingCommandHandler {
  constructor(
    @Inject(SPREAD_REPOSITORY) private readonly spreads: SpreadRepositoryPort,
    @Inject(SPREAD_GENERATOR) private readonly generator: SpreadGeneratorPort,
    private readonly liveSpreads: LiveSpreadsHub,
    private readonly spreadCreatedPublisher: SpreadCreatedPublisher,
  ) {}

  async execute(command: CreateTarotReadingCommand, accessToken: string): Promise<Spread> {
    const askedAt = new Date();
    let generated: GeneratedSpread;
    try {
      generated = await this.generator.generate({
        accessToken,
        question: command.question,
        userId: command.sub,
        askedAt: askedAt.toISOString(),
      });
    } catch {
      throw new ReadingGenerationUnavailableError();
    }
    const spread: Spread = {
      id: randomUUID(),
      userId: command.sub,
      question: command.question,
      cards: generated.cards,
      prediction: generated.prediction,
      createdAt: askedAt,
    };

    await this.spreads.save(spread);
    this.spreadCreatedPublisher.publish(spread);

    this.liveSpreads.broadcastDrawn(spread);
    return spread;
  }
}
