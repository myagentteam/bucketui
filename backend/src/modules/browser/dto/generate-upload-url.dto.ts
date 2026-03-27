import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

const normalizeString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class GenerateUploadUrlDto {
  @Transform(normalizeString)
  @IsString()
  @MaxLength(1024)
  objectKey!: string;

  @Transform(normalizeString)
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  prefix?: string;

  @Transform(normalizeString)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/^[\w!#$&.+^`|~-]+\/[\w!#$&.+^`|~-]+$/)
  contentType?: string;

  @IsInt()
  @Min(1)
  contentLength!: number;
}
