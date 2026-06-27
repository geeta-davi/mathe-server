import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, In, Repository } from 'typeorm';
import { AppException } from '../common/exceptions/app.exception';
import { CreatePaperDto } from './dto/create-paper.dto';
import { PapersQueryDto } from './dto/papers-query.dto';
import { UpdatePaperDto } from './dto/update-paper.dto';
import { Paper } from './entities/paper.entity';
import { Question } from './entities/question.entity';

@Injectable()
export class PapersService {
  constructor(
    @InjectRepository(Paper) private readonly papers: Repository<Paper>,
    @InjectRepository(Question)
    private readonly questions: Repository<Question>,
  ) {}

  /** Paginated list (newest first) with optional title search. */
  list(query: PapersQueryDto): Promise<[Paper[], number]> {
    const where: FindOptionsWhere<Paper> = {};
    if (query.search) where.title = ILike(`%${query.search}%`);
    return this.papers.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: query.skip,
      take: query.take,
    });
  }

  async getById(id: string): Promise<Paper> {
    const paper = await this.papers.findOne({ where: { id } });
    if (!paper) {
      throw new AppException(
        { code: 'PAPER_NOT_FOUND', message: 'Paper not found' },
        404,
      );
    }
    return paper;
  }

  /** A paper plus its member questions, ordered to match `questionIds`.
   *  Member questions that were since deleted are silently dropped. */
  async getDetail(
    id: string,
  ): Promise<{ paper: Paper; questions: Question[] }> {
    const paper = await this.getById(id);
    if (paper.questionIds.length === 0) return { paper, questions: [] };
    const found = await this.questions.findBy({ id: In(paper.questionIds) });
    const byId = new Map(found.map((q) => [q.id, q]));
    const questions = paper.questionIds
      .map((qid) => byId.get(qid))
      .filter((q): q is Question => q !== undefined);
    return { paper, questions };
  }

  async create(dto: CreatePaperDto): Promise<Paper> {
    await this.assertQuestionsExist(dto.questionIds);
    return this.papers.save(
      this.papers.create({
        title: dto.title,
        questionIds: dto.questionIds,
      }),
    );
  }

  async update(id: string, dto: UpdatePaperDto): Promise<Paper> {
    const paper = await this.getById(id);
    if (dto.questionIds !== undefined) {
      await this.assertQuestionsExist(dto.questionIds);
      paper.questionIds = dto.questionIds;
    }
    if (dto.title !== undefined) paper.title = dto.title;
    return this.papers.save(paper);
  }

  async remove(id: string): Promise<void> {
    const paper = await this.getById(id);
    await this.papers.softRemove(paper);
  }

  /** Reject the request if any referenced question id doesn't exist. */
  private async assertQuestionsExist(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const unique = [...new Set(ids)];
    const count = await this.questions.countBy({ id: In(unique) });
    if (count !== unique.length) {
      throw new AppException(
        {
          code: 'UNKNOWN_QUESTION_IDS',
          message: 'One or more questionIds do not exist',
        },
        422,
      );
    }
  }
}
