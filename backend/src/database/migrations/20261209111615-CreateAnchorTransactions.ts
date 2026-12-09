import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAnchorTransactions${timestamp} implements MigrationInterface {
  name = 'CreateAnchorTransactions${timestamp}';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "anchor_transactions" (
        "id" varchar PRIMARY KEY NOT NULL,
        "stellar_account" varchar NOT NULL,
        "user_id" varchar,
        "kind" varchar(16) NOT NULL,
        "asset_code" varchar NOT NULL,
        "amount_in" varchar,
        "amount_out" varchar,
        "status" varchar(32) NOT NULL DEFAULT 'incomplete',
        "message" text,
        "dest" varchar,
        "dest_extra" varchar,
        "external_tx_id" varchar,
        "stellar_transaction_id" varchar,
        "interactive_url" text,
        "destination_verified" boolean NOT NULL DEFAULT (0),
        "started_at" datetime NOT NULL DEFAULT (datetime('now')),
        "updated_at" datetime NOT NULL DEFAULT (datetime('now'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_anchor_transactions_stellar_account" ON "anchor_transactions" ("stellar_account")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_anchor_transactions_kind_status" ON "anchor_transactions" ("kind", "status")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_anchor_transactions_kind_status"`);
    await queryRunner.query(`DROP INDEX "IDX_anchor_transactions_stellar_account"`);
    await queryRunner.query(`DROP TABLE "anchor_transactions"`);
  }
}
