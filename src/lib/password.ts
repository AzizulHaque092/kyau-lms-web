// Mirrors the backend rule (auth.schema.ts): 8+ characters, at most 72 bytes for bcrypt.
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters";
  if (new TextEncoder().encode(password).length > 72) return "Password is too long";
  return null;
}
