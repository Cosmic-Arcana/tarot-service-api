import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AppConfig } from '../config/configuration.js';
import { OutboxEntity } from '../outbox/outbox.entity.js';
import { SpreadCardEntity } from '../spreads/infrastructure/spread-card.entity.js';
import { SpreadEntity } from '../spreads/infrastructure/spread.entity.js';
import { CreateSpreadAndOutbox1790092012000 } from './migrations/1790092012000-create-spread-and-outbox.js';
import { ScopeIdempotencyToUser1790092013000 } from './migrations/1790092013000-scope-idempotency-to-user.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const database = config.getOrThrow<AppConfig['database']>('database');
        return {
          type: 'postgres',
          url: database.url,
          entities: [SpreadEntity, SpreadCardEntity, OutboxEntity],
          migrations: [CreateSpreadAndOutbox1790092012000, ScopeIdempotencyToUser1790092013000],
          migrationsRun: database.runMigrations,
          synchronize: false,
          // TypeORM's logger writes to the console, which bypasses the structured logger.
          logging: false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
