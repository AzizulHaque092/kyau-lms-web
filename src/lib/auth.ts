import { api } from "./api";
import type { AdminUser, Credential, Role, User, UserList, UserStatus } from "./types";

// One function per backend endpoint, so pages never build URLs themselves.

export const authApi = {
  me: () => api<{ user: User }>("GET", "/auth/me").then((r) => r.user),
  login: (identifier: string, password: string) =>
    api<{ user: User }>("POST", "/auth/login", { identifier, password }).then((r) => r.user),
  logout: () => api("POST", "/auth/logout"),
  forgotPassword: (email: string) => api("POST", "/auth/forgot-password", { email }),
  resetPassword: (token: string, password: string) => api("POST", "/auth/reset-password", { token, password }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api("POST", "/auth/change-password", { currentPassword, newPassword }),
  updateProfile: (data: { phone: string | null }) =>
    api<{ user: User }>("PATCH", "/auth/me", data).then((r) => r.user),
  uploadPhoto: (file: File) => {
    const form = new FormData();
    form.append("photo", file);
    return api<{ user: User }>("PUT", "/auth/me/photo", form).then((r) => r.user);
  },
  deletePhoto: () => api("DELETE", "/auth/me/photo"),
};

export type UserFilters = {
  search?: string;
  role?: Role | "";
  status?: UserStatus | "";
  departmentId?: string;
  page?: number;
  limit?: number;
};

export type UserInput = {
  name: string;
  email: string;
  universityId: string | null;
  role: Role;
  phone: string | null;
  /** Required for every role except Super Admin; a Department Admin's users always get theirs. */
  departmentId: string | null;
};

export const usersApi = {
  list: (filters: UserFilters) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    return api<UserList>("GET", `/users?${params}`);
  },
  create: (data: UserInput) => api<{ user: AdminUser; temporaryPassword: string }>("POST", "/users", data),
  update: (id: string, data: Partial<UserInput> & { status?: UserStatus }) =>
    api<{ user: AdminUser }>("PATCH", `/users/${encodeURIComponent(id)}`, data).then((r) => r.user),
  issueTemporaryPassword: (id: string) =>
    api<{ temporaryPassword: string }>("POST", `/users/${encodeURIComponent(id)}/temporary-password`).then(
      (r) => r.temporaryPassword,
    ),
  import: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<{ imported: number; credentials: Credential[] }>("POST", "/users/import", form);
  },
};
