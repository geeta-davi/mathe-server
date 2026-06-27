import { PartialType } from '@nestjs/swagger';
import { CreateQuestionDto } from './create-question.dto';

/** All fields optional; the service re-validates the merged shape. */
export class UpdateQuestionDto extends PartialType(CreateQuestionDto) {}
