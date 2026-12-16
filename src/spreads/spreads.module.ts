import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { ClientProxy, ClientProxyFactory, Transport } from '@nestjs/microservices';
import type { AppConfig } from '../config/configuration.js';
import { SPREAD_GENERATOR } from './application/ports/spread-generator.port.js';
import { SPREAD_REPOSITORY } from './application/ports/spread-repository.port.js';
import { CreateTarotReadingCommandHandler } from './application/commands/create-tarot-reading.command-handler.js';
import { GetTarotReadingQueryHandler } from './application/queries/get-tarot-reading.query-handler.js';
import { AI_SERVICE_CLIENT, AiSpreadGenerator } from './infrastructure/ai-spread-generator.js';
import { AiServiceClientLifecycle } from './infrastructure/ai-service-client.lifecycle.js';
import { StubSpreadGenerator } from './infrastructure/stub-spread-generator.js';
import { LiveSpreadsHub } from './infrastructure/live-spreads.hub.js';
import { SpreadCreatedPublisher } from './infrastructure/spread-created.publisher.js';
import { TypeOrmSpreadRepository } from './infrastructure/typeorm-spread.repository.js';
import { TarotReadingsController } from './controllers/tarot-readings.controller.js';
import { attachCorrelationMetadata, SPREAD_CREATED_QUEUE } from '@cosmic-arcana/sdk';

@Module({
  imports: [BullModule.registerQueue({ name: SPREAD_CREATED_QUEUE })],
  controllers: [TarotReadingsController],
  providers: [
    LiveSpreadsHub,
    AiServiceClientLifecycle,
    SpreadCreatedPublisher,
    CreateTarotReadingCommandHandler,
    GetTarotReadingQueryHandler,
    StubSpreadGenerator,
    { provide: SPREAD_REPOSITORY, useClass: TypeOrmSpreadRepository },
    {
      provide: AI_SERVICE_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const ai = config.getOrThrow<AppConfig['aiService']>('aiService');
        const client = ClientProxyFactory.create({
          transport: Transport.TCP,
          options: { host: ai.host, port: ai.port },
        });
        attachCorrelationMetadata(client);
        return client;
      },
    },
    {
      // One switch decides where a reading comes from, so a developer without ai-service-api running
      // still gets a complete, deterministic flow.
      provide: SPREAD_GENERATOR,
      inject: [ConfigService, AI_SERVICE_CLIENT, StubSpreadGenerator],
      useFactory: (config: ConfigService, client: ClientProxy, stub: StubSpreadGenerator) => {
        const ai = config.getOrThrow<AppConfig['aiService']>('aiService');
        return ai.generator === 'ai-service' ? new AiSpreadGenerator(client, ai.timeoutMs) : stub;
      },
    },
  ],
})
export class SpreadsModule {}
