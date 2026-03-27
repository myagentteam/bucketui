export interface User {
  id: string;
  email: string;
  name: string;
  role: "admin" | "tenant";
  tenantId?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}
