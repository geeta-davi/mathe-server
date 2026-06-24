import { IsIn, IsOptional } from 'class-validator';

export class CreateAvatarUploadUrlDto {
  @IsIn(['image/png', 'image/jpeg', 'image/webp'])
  contentType!: string;

  @IsOptional()
  @IsIn(['png', 'jpg', 'jpeg', 'webp'])
  ext?: string;
}
