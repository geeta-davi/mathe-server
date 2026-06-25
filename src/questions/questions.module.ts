import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Paper } from './entities/paper.entity';
import { Question } from './entities/question.entity';

/**
 * Question + Paper catalog (admin-authored content). Entities only for now —
 * services/controllers (admin authoring, battle consumption) come in later passes.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Question, Paper])],
  // Export the repos so future modules (admin authoring, battle) can use them.
  exports: [TypeOrmModule],
})
export class QuestionsModule {}
