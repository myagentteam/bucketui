import { UserRole } from '../../../database/database.enums';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}
