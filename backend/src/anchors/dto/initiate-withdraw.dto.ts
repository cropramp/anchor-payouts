import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsNotEmpty } from 'class-validator';

export class InitiateWithdrawDto {
  @ApiProperty({ example: 'USDC', description: 'Asset code to withdraw' })
  @IsString()
  @IsNotEmpty()
  asset_code: string;

  @ApiProperty({
    example: 'GXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
    description: 'Stellar account to withdraw from',
  })
  @IsString()
  @IsNotEmpty()
  account: string;

  @ApiProperty({
    example: '100.00',
    description: 'Amount to withdraw (optional)',
    required: false,
  })
  @IsString()
  @IsOptional()
  amount?: string;

  @ApiProperty({
    example: 'GDEST...',
    description: 'Destination Stellar account (optional)',
    required: false,
  })
  @IsString()
  @IsOptional()
  dest?: string;

  @ApiProperty({
    example: '123456',
    description: 'Destination memo (optional)',
    required: false,
  })
  @IsString()
  @IsOptional()
  dest_extra?: string;
}
