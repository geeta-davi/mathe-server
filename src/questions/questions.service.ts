import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { AppException } from '../common/exceptions/app.exception';
import { CreateQuestionDto } from './dto/create-question.dto';
import { QuestionsQueryDto } from './dto/questions-query.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { Question, QuestionType } from './entities/question.entity';

/** The fields whose validity depends on `type`. */
interface AnswerShape {
  type: QuestionType;
  options?: string[] | null;
  answer: string;
}

@Injectable()
export class QuestionsService {
  constructor(
    @InjectRepository(Question)
    private readonly questions: Repository<Question>,
  ) {}

  /** Paginated list (newest first) with optional search/type/level filters. */
  list(query: QuestionsQueryDto): Promise<[Question[], number]> {
    const where: FindOptionsWhere<Question> = {};
    if (query.search) where.prompt = ILike(`%${query.search}%`);
    if (query.type) where.type = query.type;
    if (query.level !== undefined) where.level = query.level;
    return this.questions.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: query.skip,
      take: query.take,
    });
  }

  async getById(id: string): Promise<Question> {
    const question = await this.questions.findOne({ where: { id } });
    if (!question) {
      throw new AppException(
        { code: 'QUESTION_NOT_FOUND', message: 'Question not found' },
        404,
      );
    }
    return question;
  }

  async create(dto: CreateQuestionDto): Promise<Question> {
    const { options, answer } = this.normalize(dto);
    return this.questions.save(
      this.questions.create({
        prompt: dto.prompt,
        type: dto.type,
        level: dto.level,
        options,
        answer,
        solution: dto.solution ?? null,
        trickId: dto.trickId ?? null,
      }),
    );
  }

  async update(id: string, dto: UpdateQuestionDto): Promise<Question> {
    const question = await this.getById(id);
    // Re-validate the merged shape so a partial update can't reach an invalid state.
    const { options, answer } = this.normalize({
      type: dto.type ?? question.type,
      options: dto.options ?? question.options,
      answer: dto.answer ?? question.answer,
    });

    if (dto.prompt !== undefined) question.prompt = dto.prompt;
    if (dto.type !== undefined) question.type = dto.type;
    if (dto.level !== undefined) question.level = dto.level;
    if (dto.solution !== undefined) question.solution = dto.solution;
    if (dto.trickId !== undefined) question.trickId = dto.trickId;
    question.options = options;
    question.answer = answer;

    return this.questions.save(question);
  }

  async remove(id: string): Promise<void> {
    const question = await this.getById(id);
    await this.questions.softRemove(question);
  }

  /**
   * Enforce the per-type rules and normalize `options`/`answer`:
   *  - option: ≥2 options, answer must be one of them.
   *  - true_false: answer ∈ {true,false}; no options.
   *  - input: free answer; no options.
   */
  private normalize(shape: AnswerShape): {
    options: string[] | null;
    answer: string;
  } {
    const answer = shape.answer.trim();

    if (shape.type === QuestionType.OPTION) {
      const options = (shape.options ?? [])
        .map((o) => o.trim())
        .filter((o) => o.length > 0);
      if (options.length < 2) {
        throw new AppException(
          {
            code: 'OPTIONS_REQUIRED',
            message: 'An option question needs at least 2 options',
          },
          422,
        );
      }
      if (!options.includes(answer)) {
        throw new AppException(
          {
            code: 'ANSWER_NOT_IN_OPTIONS',
            message: 'The answer must be one of the options',
          },
          422,
        );
      }
      return { options, answer };
    }

    if (shape.type === QuestionType.TRUE_FALSE) {
      const normalized = answer.toLowerCase();
      if (normalized !== 'true' && normalized !== 'false') {
        throw new AppException(
          {
            code: 'INVALID_BOOLEAN_ANSWER',
            message: 'A true/false question answer must be "true" or "false"',
          },
          422,
        );
      }
      return { options: null, answer: normalized };
    }

    // INPUT
    return { options: null, answer };
  }
}
