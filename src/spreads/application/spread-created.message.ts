import type { EventEnvelope, SpreadCreatedV1 } from '@cosmic-arcana/contracts';
import type { Spread } from '../domain/spread.js';

export const spreadCreatedMessage = (
  spread: Spread,
  correlationId: string,
): EventEnvelope<SpreadCreatedV1> => {
  const event: SpreadCreatedV1 = {
    version: 1,
    eventId: spread.id,
    spreadId: spread.id,
    userId: spread.userId,
    occurredAt: spread.createdAt.toISOString(),
  };

  return { meta: { correlationId, producer: 'tarot-service-api' }, data: event };
};
