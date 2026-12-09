import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsNotEmpty } from 'class-validator';

export class InitiateDepositDto {
  @ApiProperty({ example: 'USDC', description: 'Asset code to deposit' })
  @IsString()
  @IsNotEmpty()
  asset_code: string;

  @ApiProperty({
    example: 'GXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
    description: 'Stellar account to receive the deposit',
  })
  @IsString()
  @IsNotEmpty()
  account: string;

  @ApiProperty({
    example: '100.00',
    description: 'Amount to deposit (optional)',
    required: false,
  })
  @IsString()
  @IsOptional()
  amount?: string;
}
