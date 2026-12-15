export type Role = "viewer" | "operator" | "admin";

export interface User {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  disabled: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Response of POST /auth/login and /auth/refresh. */
export interface SessionResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  expires_at: string;
  user: User;
}

export interface ApiError {
  error: { code: string; message: string };
}

const rank: Record<Role, number> = { viewer: 1, operator: 2, admin: 3 };

/** Mirrors the server's Role.AtLeast. The server still checks every request. */
export const roleAtLeast = (r: Role | undefined, min: Role) => !!r && rank[r] >= rank[min];

export const roleLabel: Record<Role, string> = {
  viewer: "ผู้ชม",
  operator: "ผู้ควบคุม",
  admin: "ผู้ดูแล",
};
