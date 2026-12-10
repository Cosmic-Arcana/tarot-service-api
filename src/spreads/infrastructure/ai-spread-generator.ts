import { Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { catchError, firstValueFrom, throwError, timeout } from 'rxjs';
import {
  authenticatedRpcEnvelope,
  attachCorrelationMetadata,
  toRpcCallError,
  RpcCallError,
} from '@cosmic-arcana/sdk';
import {
  AI_MESSAGE_PATTERNS,
  type DrawTarotCardsResponseV1,
  type InterpretTarotReadingResponseV1,
} from '@cosmic-arcana/contracts';
import { getCorrelationId } from '../../common/correlation/correlation.storage';
import type {
  GeneratedSpread,
  GenerateSpreadRequest,
  SpreadGeneratorPort,
} from '../application/ports/spread-generator.port';

export const AI_SERVICE_CLIENT = Symbol('AI_SERVICE_CLIENT');

/** Message patterns owned by ai-service-api. */
const DRAW_CARDS = AI_MESSAGE_PATTERNS.drawCards;
const INTERPRET_READING = AI_MESSAGE_PATTERNS.interpretReading;

/** The only spread the product offers today. */
const SPREAD_ID = 'three-card';
const DRAW_TIMEOUT_MS = 5_000;

/**
 * Real generation: ai-service-api draws the cards and writes the reading. Two calls rather than one
 * because the draw is deterministic and cheap while the interpretation is the part that will one day
 * cost money — keeping them apart lets the interpretation be retried or swapped without redrawing.
 */
@Injectable()
export class AiSpreadGenerator implements SpreadGeneratorPort {
  constructor(
    @Inject(AI_SERVICE_CLIENT) private readonly client: ClientProxy,
    private readonly timeoutMs: number,
  ) {}

  async generate({
    accessToken,
    question,
    userId,
    askedAt,
  }: GenerateSpreadRequest): Promise<GeneratedSpread> {
    const draw = await this.send<DrawTarotCardsResponseV1>(
      DRAW_CARDS,
      {
        userId,
        question,
        spreadId: SPREAD_ID,
        askedAt,
      },
      accessToken,
      DRAW_TIMEOUT_MS,
    );
    const reading = await this.send<InterpretTarotReadingResponseV1>(
      INTERPRET_READING,
      {
        question,
        cards: draw.cards,
        cosmic: null,
      },
      accessToken,
    );

    return {
      cards: draw.cards.map(({ positionKey, cardId, reversed }) => ({
        positionKey,
        cardId,
        reversed,
      })),
      prediction: reading.interpretation,
    };
  }

  private async send<T>(
    pattern: string,
    data: unknown,
    accessToken: string,
    timeoutMs = this.timeoutMs,
  ): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      const envelope = authenticatedRpcEnvelope(data, accessToken, {
        issuedAt: new Date().toISOString(),
        origin: 'tarot-service-api',
      });
      try {
        return await firstValueFrom(
          this.client.send<T>(pattern, envelope).pipe(
            timeout(timeoutMs),
            catchError((error: unknown) =>
              throwError(() => toRpcCallError(error, getCorrelationId() ?? undefined)),
            ),
          ),
        );
      } catch (error) {
        if (attempt >= 2 || !isPreDispatchConnectionFailure(error)) throw error;
        this.client.close();
        await new Promise((resolve) => setTimeout(resolve, 100 * 2 ** attempt));
      }
    }
  }
}

const isPreDispatchConnectionFailure = (error: unknown): boolean => {
  if (error instanceof RpcCallError) error = error.originalError;
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; message?: unknown };
  return (
    ['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'ENOTFOUND'].includes(String(record.code)) ||
    (typeof record.message === 'string' &&
      /ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|ENOTFOUND/.test(record.message))
  );
};
