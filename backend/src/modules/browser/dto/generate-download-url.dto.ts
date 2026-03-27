import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

const normalizeString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class GenerateDownloadUrlDto {
  @Transform(normalizeString)
  @IsString()
  @MaxLength(1024)
  objectKey!: string;

  @Transform(normalizeString)
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  prefix?: string;
}
