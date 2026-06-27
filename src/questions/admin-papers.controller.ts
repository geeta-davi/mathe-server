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
import { CreatePaperDto } from './dto/create-paper.dto';
import { PapersQueryDto } from './dto/papers-query.dto';
import { UpdatePaperDto } from './dto/update-paper.dto';
import { presentPaperDetail, presentPaperList } from './paper-view';
import { PapersService } from './papers.service';

/** Admin authoring CRUD for papers (ordered sets of questions). Staff JWT only. */
@ApiTags('admin-papers')
@StaffAuth()
@Controller({ path: 'admin/papers', version: '1' })
export class AdminPapersController {
  constructor(private readonly papers: PapersService) {}

  @Get()
  async list(@Query() query: PapersQueryDto) {
    const [rows, total] = await this.papers.list(query);
    return paginate(rows.map(presentPaperList), total, {
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  @Get(':id')
  @ApiErrorResponse({ status: 404, code: 'PAPER_NOT_FOUND' })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    const { paper, questions } = await this.papers.getDetail(id);
    return presentPaperDetail(paper, questions);
  }

  @Post()
  @ApiErrorResponse({ status: 422, code: 'UNKNOWN_QUESTION_IDS' })
  async create(@Body() dto: CreatePaperDto) {
    return presentPaperList(await this.papers.create(dto));
  }

  @Patch(':id')
  @ApiErrorResponse({ status: 404, code: 'PAPER_NOT_FOUND' })
  @ApiErrorResponse({ status: 422, code: 'UNKNOWN_QUESTION_IDS' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaperDto,
  ) {
    return presentPaperList(await this.papers.update(id, dto));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiErrorResponse({ status: 404, code: 'PAPER_NOT_FOUND' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.papers.remove(id);
  }
}
