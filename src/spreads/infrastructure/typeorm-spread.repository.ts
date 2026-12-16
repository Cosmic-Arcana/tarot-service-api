import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type FindOptionsWhere } from 'typeorm';
import type { SpreadRepositoryPort } from '../application/ports/spread-repository.port.js';
import type { Spread } from '../domain/spread.js';
import { SpreadCardEntity } from './spread-card.entity.js';
import { SpreadEntity } from './spread.entity.js';

@Injectable()
export class TypeOrmSpreadRepository implements SpreadRepositoryPort {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  findById(userId: string, spreadId: string): Promise<Spread | null> {
    return this.findOne({ id: spreadId, userId });
  }

  async save(spread: Spread): Promise<void> {
    await this.dataSource.getRepository(SpreadEntity).save({
      id: spread.id,
      userId: spread.userId,
      question: spread.question,
      prediction: spread.prediction,
      idempotencyKey: randomUUID(),
      createdAt: spread.createdAt,
    });
    if (spread.cards.length > 0) {
      await this.dataSource
        .getRepository(SpreadCardEntity)
        .save(spread.cards.map((card, ordinal) => ({ spreadId: spread.id, ordinal, ...card })));
    }
  }

  private async findOne(where: FindOptionsWhere<SpreadEntity>): Promise<Spread | null> {
    const entity = await this.dataSource.getRepository(SpreadEntity).findOne({
      where,
      relations: { cards: true },
      order: { cards: { ordinal: 'ASC' } },
    });
    return entity ? toSpread(entity) : null;
  }
}

const toSpread = (entity: SpreadEntity): Spread => ({
  id: entity.id,
  userId: entity.userId,
  question: entity.question,
  cards: entity.cards.map(({ positionKey, cardId, reversed }) => ({
    positionKey,
    cardId,
    reversed,
  })),
  prediction: entity.prediction,
  createdAt: entity.createdAt,
});
