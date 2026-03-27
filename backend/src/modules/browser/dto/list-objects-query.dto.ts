import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

const normalizeString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ListObjectsQueryDto {
  @Transform(normalizeString)
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  prefix?: string;

  @Transform(normalizeString)
  @IsOptional()
  @IsString()
  @MaxLength(8)
  delimiter?: string;
}
