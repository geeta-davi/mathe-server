import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StaffAuth } from '../admin/decorators/staff-auth.decorator';
import { ApiErrorResponse } from '../common/swagger/api-error-response.decorator';
import { paginate } from '../common/types/pagination';
import { CreateQuestionDto } from './dto/create-question.dto';
import { QuestionsQueryDto } from './dto/questions-query.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { presentQuestion } from './question-view';
import { QuestionsService } from './questions.service';

/** Admin authoring CRUD for the question bank. Staff JWT only. */
@ApiTags('admin-questions')
@StaffAuth()
@Controller({ path: 'admin/questions', version: '1' })
export class AdminQuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  async list(@Query() query: QuestionsQueryDto) {
    const [rows, total] = await this.questions.list(query);
    return paginate(rows.map(presentQuestion), total, {
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  @Get(':id')
  @ApiErrorResponse({ status: 404, code: 'QUESTION_NOT_FOUND' })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return presentQuestion(await this.questions.getById(id));
  }

  @Post()
  @ApiErrorResponse({ status: 422, code: 'OPTIONS_REQUIRED' })
  @ApiErrorResponse({ status: 422, code: 'ANSWER_NOT_IN_OPTIONS' })
  @ApiErrorResponse({ status: 422, code: 'INVALID_BOOLEAN_ANSWER' })
  async create(@Body() dto: CreateQuestionDto) {
    return presentQuestion(await this.questions.create(dto));
  }

  @Patch(':id')
  @ApiErrorResponse({ status: 404, code: 'QUESTION_NOT_FOUND' })
  @ApiErrorResponse({ status: 422, code: 'ANSWER_NOT_IN_OPTIONS' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQuestionDto,
  ) {
    return presentQuestion(await this.questions.update(id, dto));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiErrorResponse({ status: 404, code: 'QUESTION_NOT_FOUND' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.questions.remove(id);
  }
}
