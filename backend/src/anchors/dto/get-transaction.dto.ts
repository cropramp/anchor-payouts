import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class GetTransactionDto {
  @ApiProperty({ example: 'txn-123', description: 'Anchor transaction ID' })
  @IsString()
  @IsNotEmpty()
  id: string;
}
