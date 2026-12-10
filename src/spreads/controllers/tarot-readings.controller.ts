import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MessagePattern, Payload, RpcException } from '@nestjs/microservices';
import {
  CurrentUser,
  CurrentAccessToken,
  RequireScopes,
  SpreadScope,
} from '@cosmic-arcana/sdk';
import {
  TAROT_MESSAGE_PATTERNS,
  type CreateTarotReadingRequestV1,
  CreateTarotReadingRpcDto,
  GetTarotReadingRpcDto,
  type GetTarotReadingRequestV1,
  type SpreadDetailsV1,
} from '@cosmic-arcana/contracts';
import { CreateTarotReadingCommandHandler } from '../application/commands/create-tarot-reading.command-handler';
import { CreateTarotReadingCommand } from '../application/commands/create-tarot-reading.command';
import { GetTarotReadingQueryHandler } from '../application/queries/get-tarot-reading.query-handler';
import { GetTarotReadingQuery } from '../application/queries/get-tarot-reading.query';
import { CreateSpreadDto } from '../http/create-spread.dto';
import { toSpreadDetailsV1 } from '../http/spread-details.mapper';
import { ReadingGenerationUnavailableError } from '../domain/reading-generation-unavailable.error';

@Controller('spreads')
export class TarotReadingsController {
  constructor(
    private readonly createReadingHandler: CreateTarotReadingCommandHandler,
    private readonly getReadingHandler: GetTarotReadingQueryHandler,
  ) {}

  @RequireScopes([SpreadScope.CREATE])
  @Post()
  async createHttp(
    @CurrentUser() sub: string,
    @CurrentAccessToken() accessToken: string,
    @Body() body: CreateSpreadDto,
  ): Promise<SpreadDetailsV1> {
    try {
      return await this.createReading(sub, accessToken, this.createInput(body));
    } catch (error) {
      if (error instanceof ReadingGenerationUnavailableError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }

  @RequireScopes([SpreadScope.READ])
  @Get(':readingId')
  async getHttp(
    @CurrentUser() sub: string,
    @Param('readingId', new ParseUUIDPipe()) readingId: string,
  ): Promise<SpreadDetailsV1> {
    return this.getReading(sub, { readingId });
  }

  @RequireScopes([SpreadScope.CREATE])
  @MessagePattern(TAROT_MESSAGE_PATTERNS.createReading)
  async createRpc(
    @CurrentUser() sub: string,
    @CurrentAccessToken() accessToken: string,
    @Payload() envelope: CreateTarotReadingRpcDto,
  ): Promise<SpreadDetailsV1> {
    const input = this.createInput(envelope.data);
    try {
      return await this.createReading(sub, accessToken, input);
    } catch (error) {
      if (error instanceof ReadingGenerationUnavailableError) {
        throw new RpcException({ code: 'reading_generation_unavailable', message: error.message });
      }
      throw error;
    }
  }

  @RequireScopes([SpreadScope.READ])
  @MessagePattern(TAROT_MESSAGE_PATTERNS.getReading)
  async getRpc(
    @CurrentUser() sub: string,
    @Payload() envelope: GetTarotReadingRpcDto,
  ): Promise<SpreadDetailsV1> {
    try {
      return await this.getReading(sub, { readingId: envelope.data.readingId });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new RpcException({ code: 'reading_not_found', message: 'reading not found' });
      }
      throw error;
    }
  }

  private async createReading(
    sub: string,
    accessToken: string,
    input: CreateTarotReadingRequestV1,
  ): Promise<SpreadDetailsV1> {
    const spread = await this.createReadingHandler.execute(
      new CreateTarotReadingCommand(sub, input.question),
      accessToken,
    );
    return toSpreadDetailsV1(spread);
  }

  private async getReading(sub: string, input: GetTarotReadingRequestV1): Promise<SpreadDetailsV1> {
    const spread = await this.getReadingHandler.execute(
      new GetTarotReadingQuery(sub, input.readingId),
    );
    if (!spread) throw new NotFoundException('reading not found');
    return toSpreadDetailsV1(spread);
  }

  private createInput(body: unknown): CreateTarotReadingRequestV1 {
    if (typeof body !== 'object' || body === null || !('question' in body)) {
      throw new BadRequestException('question is required');
    }
    const question = (body as { question: unknown }).question;
    if (typeof question !== 'string' || question.trim().length === 0 || question.length > 1_000) {
      throw new BadRequestException('question must contain 1-1000 characters');
    }
    return { question: question.trim() };
  }

}
