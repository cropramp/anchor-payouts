import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { AnchorsService } from './anchors.service';
import { User } from '../auth/entities/user.entity';
import { InitiateDepositDto } from './dto/initiate-deposit.dto';
import { InitiateWithdrawDto } from './dto/initiate-withdraw.dto';
import { GetTransactionDto } from './dto/get-transaction.dto';

/**
 * SEP-1 (stellar.toml) and SEP-24 (interactive deposit/withdraw) endpoints.
 * Exposed at /anchors (version-neutral) to keep the new module self-contained.
 */
@ApiTags('anchors')
@Controller({ path: 'anchors', version: VERSION_NEUTRAL })
export class AnchorsController {
  constructor(private readonly anchorsService: AnchorsService) {}

  // ─────────────────────────────────────────────────────────────
  // SEP-1: stellar.toml
  // ─────────────────────────────────────────────────────────────

  @Get('stellar-toml')
  @ApiOperation({ summary: 'SEP-1: fetch and parse the anchor stellar.toml' })
  @ApiResponse({ status: 200, description: 'Parsed stellar.toml' })
  @ApiResponse({ status: 400, description: 'Could not fetch stellar.toml' })
  async getStellarToml(@Query('home_domain') homeDomain?: string) {
    return this.anchorsService.fetchStellarToml(homeDomain);
  }

  // ─────────────────────────────────────────────────────────────
  // SEP-24: interactive deposit
  // ─────────────────────────────────────────────────────────────

  @Post('transactions/deposit/interactive')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('jwt')
  @ApiOperation({ summary: 'SEP-24: initiate an interactive deposit (fiat → USDC)' })
  @ApiResponse({ status: 200, description: 'Interactive flow URL returned' })
  @ApiResponse({ status: 400, description: 'Invalid request parameters' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Account mismatch' })
  async depositInteractive(
    @Body() body: InitiateDepositDto,
    @Req() req: Request,
  ) {
    const user = req.user as User;
    this.anchorsService.assertAccountMatchesWallet(
      body.account,
      user.walletAddress,
    );
    return this.anchorsService.initiateDepositInteractive(body, user.id);
  }

  // ─────────────────────────────────────────────────────────────
  // SEP-24: interactive withdraw
  // ─────────────────────────────────────────────────────────────

  @Post('transactions/withdraw/interactive')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('jwt')
  @ApiOperation({ summary: 'SEP-24: initiate an interactive withdraw (USDC → fiat)' })
  @ApiResponse({ status: 200, description: 'Interactive flow URL returned' })
  @ApiResponse({ status: 400, description: 'Invalid request parameters' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Account mismatch' })
  async withdrawInteractive(
    @Body() body: InitiateWithdrawDto,
    @Req() req: Request,
  ) {
    const user = req.user as User;
    this.anchorsService.assertAccountMatchesWallet(
      body.account,
      user.walletAddress,
    );
    return this.anchorsService.initiateWithdrawInteractive(body, user.id);
  }

  // ─────────────────────────────────────────────────────────────
  // SEP-24: transaction status
  // ─────────────────────────────────────────────────────────────

  @Get('transaction')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth('jwt')
  @ApiOperation({ summary: 'SEP-24: get a single anchor transaction by ID' })
  @ApiResponse({ status: 200, description: 'Transaction details' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  async getTransaction(
    @Query() query: GetTransactionDto,
    @Req() req: Request,
  ) {
    const user = req.user as User;
    return this.anchorsService.getTransaction(query.id, user.id);
  }
}
