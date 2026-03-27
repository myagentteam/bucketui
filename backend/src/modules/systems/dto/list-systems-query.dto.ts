import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) => {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'string') {
    if (value === 'true') {
      return true;
    }

    if (value === 'false') {
      return false;
    }
  }

  return value;
};

export class ListSystemsQueryDto {
  @Transform(toBoolean)
  @IsOptional()
  @IsBoolean()
  isMultiTenant?: boolean;
}
