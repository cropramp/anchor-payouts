import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnchorsService } from './anchors.service';
import { AnchorsController } from './anchors.controller';
import { AnchorTransaction } from './entities/anchor-transaction.entity';
import { User } from '../auth/entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AnchorTransaction, User])],
  controllers: [AnchorsController],
  providers: [AnchorsService],
  exports: [AnchorsService],
})
export class AnchorsModule {}
