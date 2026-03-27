import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  IsDateString,
} from 'class-validator';

const normalizeString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizeSlug = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const normalizeNumericString = ({ value }: { value: unknown }) => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(Math.trunc(value));
  }

  if (typeof value === 'string') {
    return value.trim();
  }

  return value;
};

export class CreateTenantDto {
  @IsUUID()
  systemId!: string;

  @Transform(normalizeString)
  @IsString()
  @MaxLength(120)
  name!: string;

  @Transform(normalizeSlug)
  @IsString()
  @MaxLength(63)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @Transform(normalizeNumericString)
  @IsOptional()
  @Matches(/^\d+$/)
  quotaBytes?: string;

  @Transform(normalizeString)
  @IsOptional()
  @IsString()
  @MaxLength(63)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  bucketPurpose?: string;

  @IsOptional()
  @IsUUID()
  policyTemplateId?: string;

  @IsUUID()
  createdByUserId!: string;

  @Transform(normalizeString)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  accessKeyDescription?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
