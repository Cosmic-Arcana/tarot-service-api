import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { SPREAD_CREATED_EVENT, SPREAD_CREATED_QUEUE } from '@cosmic-arcana/contracts';
import type { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { getCorrelationId } from '../../common/correlation/correlation.storage.js';
import type { Spread } from '../domain/spread.js';
import { spreadCreatedMessage } from '../application/spread-created.message.js';

@Injectable()
export class SpreadCreatedPublisher {
  constructor(@InjectQueue(SPREAD_CREATED_QUEUE) private readonly queue: Queue) {}

  publish(spread: Spread): void {
    const message = spreadCreatedMessage(spread, getCorrelationId() ?? randomUUID());
    try {
      void this.queue.add(SPREAD_CREATED_EVENT, message).catch(() => undefined);
    } catch {
      // Event delivery is best effort until a durable event mechanism is introduced.
    }
  }
}
