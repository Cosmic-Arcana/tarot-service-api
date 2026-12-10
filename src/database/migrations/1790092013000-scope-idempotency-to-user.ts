import { MigrationInterface, QueryRunner } from 'typeorm';

export class ScopeIdempotencyToUser1790092013000 implements MigrationInterface {
  name = 'ScopeIdempotencyToUser1790092013000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE spread DROP CONSTRAINT spread_idempotency_key_uq');
    await queryRunner.query(
      'ALTER TABLE spread ADD CONSTRAINT spread_user_idempotency_key_uq UNIQUE (user_id, idempotency_key)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE spread DROP CONSTRAINT spread_user_idempotency_key_uq');
    await queryRunner.query(
      'ALTER TABLE spread ADD CONSTRAINT spread_idempotency_key_uq UNIQUE (idempotency_key)',
    );
  }
}
