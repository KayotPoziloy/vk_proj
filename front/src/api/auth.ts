import { api } from "./client";

export interface User {
  id?: string;
  email?: string;
  role?: "organizer" | "player";
}

export interface AuthResult {
  token?: string;
  user?: User;
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const { data } = await api.post<{ token: string }>("/auth/login", {
    email,
    password,
  });
  return { token: data.token };
}

export async function register(
  email: string,
  password: string,
  role: "organizer" | "player",
): Promise<AuthResult> {
  const { data } = await api.post<{ user: User }>("/auth/register", {
    email,
    password,
    role,
  });
  return { user: data.user };
}
