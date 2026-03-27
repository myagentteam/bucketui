import { BadRequestException } from '@nestjs/common';
import { ProvisioningStatus } from '../../database/database.enums';

const transitions: Record<ProvisioningStatus, ProvisioningStatus[]> = {
  [ProvisioningStatus.PENDING]: [
    ProvisioningStatus.APPLYING,
    ProvisioningStatus.FAILED,
    ProvisioningStatus.DELETING,
  ],
  [ProvisioningStatus.APPLYING]: [
    ProvisioningStatus.ACTIVE,
    ProvisioningStatus.FAILED,
    ProvisioningStatus.DELETING,
  ],
  [ProvisioningStatus.ACTIVE]: [
    ProvisioningStatus.FAILED,
    ProvisioningStatus.DELETING,
  ],
  [ProvisioningStatus.FAILED]: [
    ProvisioningStatus.PENDING,
    ProvisioningStatus.APPLYING,
    ProvisioningStatus.DELETING,
  ],
  [ProvisioningStatus.DELETING]: [],
};

export const assertProvisioningTransition = (
  current: ProvisioningStatus,
  next: ProvisioningStatus,
) => {
  if (current === next) {
    return;
  }

  if (!transitions[current].includes(next)) {
    throw new BadRequestException(
      `Invalid provisioning status transition: ${current} -> ${next}`,
    );
  }
};
