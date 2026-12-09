import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * SEP-24 transaction kinds.
 * Mirrors the existing Sep24TxKind for consistency.
 */
export enum AnchorTxKind {
  DEPOSIT = 'deposit',
  WITHDRAW = 'withdraw',
}

/**
 * SEP-24 transaction statuses (state machine).
 * https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0024.md
 */
export enum AnchorTxStatus {
  INCOMPLETE = 'incomplete',
  PENDING_ANCHOR = 'pending_anchor',
  PENDING_EXTERNAL = 'pending_external',
  PENDING_STELLAR = 'pending_stellar',
  PENDING_USER = 'pending_user',
  PENDING_USER_TRANSFER_START = 'pending_user_transfer_start',
  PENDING_TRUST = 'pending_trust',
  COMPLETED = 'completed',
  ERROR = 'error',
  REFUNDED = 'refunded',
  EXPIRED = 'expired',
}

/**
 * Terminal statuses that no longer accept updates.
 */
export const TERMINAL_ANCHOR_STATUSES = new Set([
  AnchorTxStatus.COMPLETED,
  AnchorTxStatus.ERROR,
  AnchorTxStatus.REFUNDED,
  AnchorTxStatus.EXPIRED,
]);

/**
 * Persists an anchor transaction (SEP-24) with a status state machine.
 * This entity is intentionally separate from the existing `sep24_transactions`
 * table to keep the new `anchors` module self-contained and to allow the
 * anchor integration to evolve independently.
 */
@Entity('anchor_transactions')
export class AnchorTransaction {
  @PrimaryColumn()
  id: string;

  @Column({ name: 'stellar_account' })
  stellarAccount: string;

  @Column({ name: 'user_id', nullable: true })
  userId: string | null;

  @Column({ type: 'varchar', length: 16 })
  kind: AnchorTxKind;

  @Column({ name: 'asset_code' })
  assetCode: string;

  @Column({ name: 'amount_in', type: 'varchar', nullable: true })
  amountIn: string | null;

  @Column({ name: 'amount_out', type: 'varchar', nullable: true })
  amountOut: string | null;

  @Column({ type: 'varchar', length: 32, default: AnchorTxStatus.INCOMPLETE })
  status: AnchorTxStatus;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  @Column({ type: 'varchar', nullable: true })
  dest: string | null;

  @Column({ name: 'dest_extra', type: 'varchar', nullable: true })
  destExtra: string | null;

  @Column({ name: 'external_tx_id', type: 'varchar', nullable: true })
  externalTxId: string | null;

  @Column({ name: 'stellar_transaction_id', type: 'varchar', nullable: true })
  stellarTransactionId: string | null;

  @Column({ name: 'interactive_url', type: 'text', nullable: true })
  interactiveUrl: string | null;

  @Column({ name: 'destination_verified', type: 'boolean', default: false })
  destinationVerified: boolean;

  @CreateDateColumn({ name: 'started_at' })
  startedAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
