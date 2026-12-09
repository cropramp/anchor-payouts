import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PinoLogger } from 'nestjs-pino';
import { randomBytes } from 'crypto';
import { StellarToml } from '@stellar/stellar-sdk';
import {
  AnchorTransaction,
  AnchorTxKind,
  AnchorTxStatus,
  TERMINAL_ANCHOR_STATUSES,
} from './entities/anchor-transaction.entity';
import { User } from '../auth/entities/user.entity';
import { InitiateDepositDto } from './dto/initiate-deposit.dto';
import { InitiateWithdrawDto } from './dto/initiate-withdraw.dto';

/**
 * SEP-1: fetch and parse an anchor's stellar.toml.
 * Returns the parsed TOML object. Caches the result for 5 minutes.
 */
export interface StellarTomlData {
  TRANSFER_SERVER_SEP0024?: string;
  WEB_AUTH_ENDPOINT?: string;
  SIGNING_KEY?: string;
  [key: string]: unknown;
}

@Injectable()
export class AnchorsService {
  private readonly homeDomain: string;
  private readonly interactiveBaseUrl: string;
  private readonly feePercent: number;
  private readonly feeFixed: number;

  /** In-memory TOML cache: key = homeDomain, value = { data, fetchedAt } */
  private readonly tomlCache = new Map<
    string,
    { data: StellarTomlData; fetchedAt: number }
  >();
  private readonly TOML_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

  constructor(
    @InjectRepository(AnchorTransaction)
    private readonly txRepo: Repository<AnchorTransaction>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AnchorsService.name);
    this.homeDomain = this.config.get(
      'ANCHOR_HOME_DOMAIN',
      'testanchor.stellar.org',
    );
    this.interactiveBaseUrl = this.config.get(
      'SEP24_INTERACTIVE_BASE_URL',
      'http://localhost:3000/sep24/interactive',
    );
    this.feePercent = this.config.get('SEP24_FEE_PERCENT', 1);
    this.feeFixed = this.config.get('SEP24_FEE_FIXED', 0);
  }

  // ─────────────────────────────────────────────────────────────
  // SEP-1: stellar.toml
  // ─────────────────────────────────────────────────────────────

  /**
   * Fetch and parse the anchor's stellar.toml via SEP-1.
   * Results are cached for 5 minutes.
   */
  async fetchStellarToml(
    homeDomain?: string,
  ): Promise<StellarTomlData> {
    const domain = homeDomain ?? this.homeDomain;
    const cached = this.tomlCache.get(domain);
    if (cached && Date.now() - cached.fetchedAt < this.TOML_CACHE_TTL_MS) {
      return cached.data;
    }

    try {
      const toml = await StellarToml.Api.resolve(domain);
      const data: StellarTomlData = {
        TRANSFER_SERVER_SEP0024: toml.TRANSFER_SERVER_SEP0024,
        WEB_AUTH_ENDPOINT: toml.WEB_AUTH_ENDPOINT,
        SIGNING_KEY: toml.SIGNING_KEY,
        ...toml,
      };
      this.tomlCache.set(domain, { data, fetchedAt: Date.now() });
      this.logger.info({ domain }, 'Fetched stellar.toml');
      return data;
    } catch (err) {
      this.logger.error({ err, domain }, 'Failed to fetch stellar.toml');
      throw new BadRequestException(
        `Could not fetch stellar.toml for ${domain}: ${(err as Error).message}`,
      );
    }
  }

  // ─────────────────────────────────────────────────────────────
  // SEP-24: interactive deposit / withdraw
  // ─────────────────────────────────────────────────────────────

  async initiateDepositInteractive(
    dto: InitiateDepositDto,
    userId: string | null,
  ): Promise<{ id: string; url: string; type: string }> {
    const toml = await this.fetchStellarToml();
    const transferServer = toml.TRANSFER_SERVER_SEP0024;
    if (!transferServer) {
      throw new BadRequestException(
        'Anchor does not expose TRANSFER_SERVER_SEP0024',
      );
    }

    const transactionId = this.generateTransactionId('dep');
    const interactiveUrl = `${this.interactiveBaseUrl}?transaction_id=${transactionId}&asset_code=${dto.asset_code}&account=${dto.account}`;

    const tx = this.txRepo.create({
      id: transactionId,
      stellarAccount: dto.account,
      userId,
      kind: AnchorTxKind.DEPOSIT,
      assetCode: dto.asset_code,
      amountIn: dto.amount ?? null,
      status: AnchorTxStatus.INCOMPLETE,
      interactiveUrl,
    });
    await this.txRepo.save(tx);

    this.logger.info(
      { transactionId, userId, kind: 'deposit' },
      'Initiated interactive deposit',
    );
    return {
      id: transactionId,
      url: interactiveUrl,
      type: 'interactive_customer_info_needed',
    };
  }

  async initiateWithdrawInteractive(
    dto: InitiateWithdrawDto,
    userId: string | null,
  ): Promise<{ id: string; url: string; type: string }> {
    const toml = await this.fetchStellarToml();
    const transferServer = toml.TRANSFER_SERVER_SEP0024;
    if (!transferServer) {
      throw new BadRequestException(
        'Anchor does not expose TRANSFER_SERVER_SEP0024',
      );
    }

    const transactionId = this.generateTransactionId('wdr');
    const interactiveUrl = `${this.interactiveBaseUrl}?transaction_id=${transactionId}&asset_code=${dto.asset_code}&account=${dto.account}`;

    const tx = this.txRepo.create({
      id: transactionId,
      stellarAccount: dto.account,
      userId,
      kind: AnchorTxKind.WITHDRAW,
      assetCode: dto.asset_code,
      amountIn: dto.amount ?? null,
      dest: dto.dest ?? null,
      destExtra: dto.dest_extra ?? null,
      status: AnchorTxStatus.INCOMPLETE,
      interactiveUrl,
    });
    await this.txRepo.save(tx);

    this.logger.info(
      { transactionId, userId, kind: 'withdraw' },
      'Initiated interactive withdraw',
    );
    return {
      id: transactionId,
      url: interactiveUrl,
      type: 'interactive_customer_info_needed',
    };
  }

  async getTransaction(
    id: string,
    userId: string | null,
  ): Promise<AnchorTransaction> {
    const tx = await this.txRepo.findOne({ where: { id } });
    if (!tx) {
      throw new NotFoundException(`Anchor transaction ${id} not found`);
    }
    // Enforce ownership when a user is authenticated.
    if (userId && tx.userId && tx.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to view this transaction',
      );
    }
    return tx;
  }

  /**
   * Idempotent status update. Silently ignores updates to terminal states
   * and updates that would move the transaction backwards (not implemented
   * here – the anchor is the source of truth for forward-only transitions).
   */
  async updateTransactionStatus(
    id: string,
    status: AnchorTxStatus,
    extra?: Partial<AnchorTransaction>,
  ): Promise<AnchorTransaction | null> {
    const tx = await this.txRepo.findOne({ where: { id } });
    if (!tx) return null;
    if (TERMINAL_ANCHOR_STATUSES.has(tx.status)) {
      this.logger.warn(
        { id, current: tx.status, attempted: status },
        'Ignoring status update for terminal transaction',
      );
      return tx;
    }
    Object.assign(tx, { status, ...extra });
    return this.txRepo.save(tx);
  }

  // ─────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────

  private generateTransactionId(prefix: string): string {
    return `${prefix}-${randomBytes(8).toString('hex')}`;
  }

  /**
   * Ensures the `account` field matches the authenticated user's wallet.
   * (Mirrors the existing SEP-24 controller logic.)
   */
  assertAccountMatchesWallet(
    account: string,
    walletAddress: string | null,
  ): void {
    if (!walletAddress || account !== walletAddress) {
      throw new ForbiddenException('Account does not match authenticated wallet');
    }
  }
}
