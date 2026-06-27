import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminModule } from '../admin/admin.module';
import { AdminPapersController } from './admin-papers.controller';
import { AdminQuestionsController } from './admin-questions.controller';
import { Paper } from './entities/paper.entity';
import { Question } from './entities/question.entity';
import { PapersService } from './papers.service';
import { QuestionsService } from './questions.service';

/**
 * Question + Paper catalog (admin-authored content). Hosts its own admin CRUD
 * routes behind `@StaffAuth()` — AdminModule exports the staff guard + Passport.
 * (End-user / battle consumption endpoints come in later passes.)
 */
@Module({
  imports: [TypeOrmModule.forFeature([Question, Paper]), AdminModule],
  controllers: [AdminQuestionsController, AdminPapersController],
  providers: [QuestionsService, PapersService],
  // Export the repos + services so future modules (battle) can use them.
  exports: [TypeOrmModule, QuestionsService, PapersService],
})
export class QuestionsModule {}
