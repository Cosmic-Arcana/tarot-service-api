import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { AI_SERVICE_CLIENT } from './ai-spread-generator.js';

@Injectable()
export class AiServiceClientLifecycle implements OnApplicationShutdown {
  constructor(@Inject(AI_SERVICE_CLIENT) private readonly client: ClientProxy) {}

  onApplicationShutdown(): void {
    this.client.close();
  }
}
