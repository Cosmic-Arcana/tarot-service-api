import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { configuration, type AppConfig } from './config/configuration.js';
import { validationSchema } from './config/validation.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { SpreadsModule } from './spreads/spreads.module.js';
import { AUTH_GUARDS, AuthModule, RPC_CONTEXT_INTERCEPTORS } from '@cosmic-arcana/sdk';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      validationSchema,
      validationOptions: { libraryOptions: { abortEarly: false, allowUnknown: true } },
    }),
    // Must stay after ConfigModule.forRoot: it loads .env, which is read while this array is evaluated.
    AuthModule.forRoot({
      issuer: process.env.ISSUER_URL!,
      audiences: [process.env.AUTH_AUDIENCES!],
    }),
    DatabaseModule,
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: config.getOrThrow<AppConfig['redis']>('redis'),
      }),
    }),
    SpreadsModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
    ...AUTH_GUARDS,
    ...RPC_CONTEXT_INTERCEPTORS,
  ],
})
export class AppModule {}
