import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { RPC_CORRELATION_ID_METADATA_KEY } from '@cosmic-arcana/contracts';
import { getCorrelationId, resolveCorrelationId, runWithCorrelationId } from '@cosmic-arcana/sdk';

import type { Spread } from '../domain/spread.js';

export type LiveSpreadDrawnV1 = {
  type: 'spread.drawn';
  spreadId: string;
  cards: Array<{ positionKey: string; cardId: string; reversed: boolean }>;
  createdAt: string;
  /** The id of the request that drew the spread, so a client can quote it in a bug report. */
  correlationId?: string;
};

export const liveSpreadDrawnPayload = (spread: Spread): LiveSpreadDrawnV1 => ({
  type: 'spread.drawn',
  spreadId: spread.id,
  cards: spread.cards.map((card) => ({
    positionKey: card.positionKey,
    cardId: card.cardId,
    reversed: card.reversed,
  })),
  createdAt: spread.createdAt.toISOString(),
  correlationId: getCorrelationId() ?? undefined,
});

@Injectable()
export class LiveSpreadsHub implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LiveSpreadsHub.name);
  private wss: WebSocketServer | null = null;

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  onModuleInit(): void {
    // The adapter is transport agnostic and returns `any`; under express it is a node server.
    const server = this.httpAdapterHost.httpAdapter.getHttpServer() as Server;
    this.wss = new WebSocketServer({ noServer: true });
    // A browser cannot set headers on a websocket, so most connections get a fresh id; a caller that
    // sends one keeps it.
    this.wss.on('connection', (_socket, request: IncomingMessage) => {
      const correlationId = resolveCorrelationId(request.headers[RPC_CORRELATION_ID_METADATA_KEY]);
      runWithCorrelationId(correlationId, () =>
        this.logger.log('live client connected', { context: 'LiveSpreadsHub' }),
      );
    });
    server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const path = request.url?.split('?')[0] ?? '';
      if (path !== '/live') {
        return;
      }
      this.wss?.handleUpgrade(request, socket, head, (ws) => {
        this.wss?.emit('connection', ws, request);
      });
    });
    this.logger.log('live websocket attached', { context: 'LiveSpreadsHub' });
  }

  onModuleDestroy(): void {
    this.wss?.close();
    this.wss = null;
  }

  broadcastDrawn(spread: Spread): void {
    if (!this.wss) {
      return;
    }
    const payload = JSON.stringify(liveSpreadDrawnPayload(spread));
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }
}
