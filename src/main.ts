import { NestFactory } from '@nestjs/core';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import type { LogLevel } from '@nestjs/common';
import { AppModule } from './app.module.js';
import type { AppConfig } from './config/configuration.js';
import { StructuredLogger } from './common/logging/structured-logger.service.js';
import { correlationMiddleware } from '@cosmic-arcana/sdk';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const config = app.get(ConfigService);
  const logger = new StructuredLogger(
    config.getOrThrow<string>('serviceName'),
    config.getOrThrow<LogLevel>('logLevel'),
  );
  app.useLogger(logger);
  app.use(correlationMiddleware);
  app.enableShutdownHooks();

  const http = config.getOrThrow<AppConfig['http']>('http');
  const rpc = config.getOrThrow<AppConfig['rpc']>('rpc');
  app.connectMicroservice<MicroserviceOptions>(
    {
      transport: Transport.TCP,
      options: { host: rpc.host, port: rpc.port },
    },
    { inheritAppConfig: true },
  );
  await app.startAllMicroservices();
  await app.listen(http.port);

  logger.log('service started', {
    context: 'Bootstrap',
    httpPort: http.port,
    rpcPort: rpc.port,
    nodeEnv: config.getOrThrow<string>('nodeEnv'),
  });
}

void bootstrap();
