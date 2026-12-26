import type { FieldError, RowError } from "./types";

// The API must be on the same *site* as this app (e.g. localhost:3000 and localhost:4000,
// or lms.kyau.edu.bd and api.lms.kyau.edu.bd): its cookies are SameSite=Strict.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
const BASE = `${API_URL}/api/v1`;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: FieldError[],
    public rows?: RowError[],
  ) {
    super(message);
  }

  /** The server's message for one form field, if it sent one. */
  field(name: string) {
    return this.details?.find((d) => d.field === name)?.message;
  }
}

/** Absolute URL for a path the API returned, such as user.photoUrl. */
export const apiAsset = (path: string) => `${API_URL}${path}`;

// ---- CSRF -----------------------------------------------------------------
// The token is tied to the csrf_sid cookie and reused by the server, so one fetch per
// page load is enough. It is fetched again only if the server rejects it.

let csrfPromise: Promise<string> | null = null;

function csrfToken(fresh = false) {
  if (!csrfPromise || fresh) {
    csrfPromise = fetch(`${BASE}/auth/csrf-token`, { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new ApiError(res.status, "Could not reach the server");
        return ((await res.json()) as { csrfToken: string }).csrfToken;
      })
      .catch((err) => {
        csrfPromise = null;
        throw err instanceof ApiError ? err : new ApiError(0, "Could not reach the server");
      });
  }
  return csrfPromise;
}

// ---- Refresh --------------------------------------------------------------
// A refresh token works once; sending the same one twice ends the session. So only one
// refresh may run at a time — in this tab (shared promise) and across tabs (Web Lock).

let refreshPromise: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  const res = await rawRequest("POST", "/auth/refresh");
  return res.ok;
}

async function lockedRefresh(): Promise<boolean> {
  const run = () => doRefresh().catch(() => false);
  // navigator.locks needs a secure context (https or localhost).
  if (typeof navigator !== "undefined" && navigator.locks) {
    return await navigator.locks.request("kyau-lms-refresh", run);
  }
  return run();
}

function refreshSession(): Promise<boolean> {
  refreshPromise ??= lockedRefresh().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

// ---- Requests -------------------------------------------------------------

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

async function rawRequest(method: Method, path: string, body?: unknown, freshCsrf = false) {
  const headers: Record<string, string> = {};
  if (method !== "GET") headers["x-csrf-token"] = await csrfToken(freshCsrf);

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body; // the browser sets the multipart boundary
  } else if (body !== undefined) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }

  try {
    return await fetch(`${BASE}${path}`, { method, headers, body: payload, credentials: "include", cache: "no-store" });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection");
  }
}

// These answer 401 for reasons a refresh can't fix.
const NO_REFRESH = new Set(["/auth/login", "/auth/refresh", "/auth/logout"]);

/** Called when the session can't be renewed; the auth provider signs the user out. */
let onSessionEnded: (() => void) | null = null;
export const setSessionEndedHandler = (fn: (() => void) | null) => {
  onSessionEnded = fn;
};

/** Sends a request, retrying once with a fresh CSRF token or after renewing the session. */
async function send(method: Method, path: string, body?: unknown): Promise<Response> {
  let res = await rawRequest(method, path, body);

  if (res.status === 403 && method !== "GET" && (await peekError(res)) === "Invalid CSRF token") {
    res = await rawRequest(method, path, body, true);
  }

  if (res.status === 401 && !NO_REFRESH.has(path)) {
    if (await refreshSession()) {
      res = await rawRequest(method, path, body);
    } else {
      onSessionEnded?.();
    }
  }

  if (!res.ok) throw await toError(res);
  return res;
}

export async function api<T = void>(method: Method, path: string, body?: unknown): Promise<T> {
  const res = await send(method, path, body);
  if (res.status === 204 || !res.headers.get("content-type")?.includes("json")) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Downloads a file the API serves only to signed-in users and saves it as `fileName`.
 * A plain link can't renew an expired session; this can.
 */
export async function download(path: string, fileName: string) {
  const blob = await (await send("GET", path)).blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function peekError(res: Response) {
  try {
    return ((await res.clone().json()) as { error?: string }).error;
  } catch {
    return undefined;
  }
}

async function toError(res: Response) {
  let data: { error?: string; details?: FieldError[]; rows?: RowError[] } = {};
  try {
    data = await res.json();
  } catch {
    // not JSON (e.g. a proxy error page)
  }
  const fallback = res.status === 429 ? "Too many requests. Try again later" : "Something went wrong";
  return new ApiError(res.status, data.error ?? fallback, data.details, data.rows);
}

/** Message to show for any error thrown by api(). */
export const errorMessage = (err: unknown) =>
  err instanceof ApiError ? err.message : "Something went wrong. Please try again";
