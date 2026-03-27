import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import {
  ProvisioningStatus,
  TenantStatus,
} from '../../../database/database.enums';

export class ListTenantsQueryDto {
  @IsOptional()
  @IsUUID()
  systemId?: string;

  @IsOptional()
  @IsEnum(TenantStatus)
  status?: TenantStatus;

  @IsOptional()
  @IsEnum(ProvisioningStatus)
  provisioningStatus?: ProvisioningStatus;
}
