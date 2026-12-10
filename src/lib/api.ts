const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1";

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
};

export class ApiError extends Error {
  readonly status: number;
  readonly url: string;

  constructor(message: string, status: number, url: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.url = url;
  }
}

export function buildApiUrl(endpoint: string, query?: QueryParams) {
  const base = API_BASE_URL.replace(/\/+$/, "");
  const path = endpoint.replace(/^\/+/, "");
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }

  const queryString = search.toString();
  return queryString ? `${base}/${path}?${queryString}` : `${base}/${path}`;
}

const ERROR_MESSAGE_KEYS = ["message", "detail", "error", "title"] as const;

function extractErrorMessage(payload: unknown): string | null {
  if (typeof payload === "string") {
    return payload.trim() || null;
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }

  const record = payload as Record<string, unknown>;

  for (const key of ERROR_MESSAGE_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

async function readErrorMessage(response: Response) {
  const fallback =
    response.statusText || `Request failed with status ${response.status}`;

  let raw: string;

  try {
    raw = await response.text();
  } catch {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  try {
    const message = extractErrorMessage(JSON.parse(trimmed));
    return message ?? fallback;
  } catch {
    // The error body was not JSON; the body text itself is the message.
    return trimmed;
  }
}

async function requestWithStatus<T>(
  endpoint: string,
  { method = "GET", query, body, signal }: RequestOptions = {},
): Promise<{ data: T; status: number }> {
  const hasBody = body !== undefined;

  const response = await fetch(buildApiUrl(endpoint, query), {
    method,
    signal,
    headers: {
      Accept: "application/json",
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
    },
    ...(hasBody ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    throw new ApiError(
      await readErrorMessage(response),
      response.status,
      response.url,
    );
  }

  const status = response.status;

  if (response.status === 204 || response.status === 205) {
    return { data: undefined as T, status };
  }

  const responseBody = await response.text();

  if (responseBody.trim() === "") {
    return { data: undefined as T, status };
  }

  try {
    return { data: JSON.parse(responseBody) as T, status };
  } catch {
    throw new ApiError(
      "The server returned an invalid JSON response.",
      response.status,
      response.url,
    );
  }
}

/**
 * Identical GET requests that overlap in time share a single network call.
 *
 * React Strict Mode runs mount effects twice in development, and two components
 * can request the same data at the same time. Deduping in-flight GETs keeps
 * those from hitting the backend more than once. Entries are removed as soon as
 * the request settles, so later calls still fetch fresh data.
 */
const inFlightGets = new Map<string, Promise<unknown>>();

function request<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", signal } = options;

  // Requests with an abort signal belong to one caller, so do not share them.
  if (method !== "GET" || signal) {
    return requestWithStatus<T>(endpoint, options).then(({ data }) => data);
  }

  const url = buildApiUrl(endpoint, options.query);
  const existing = inFlightGets.get(url);

  if (existing) {
    return existing as Promise<T>;
  }

  const pending = requestWithStatus<T>(endpoint, options).then(
    ({ data }) => data,
  );
  inFlightGets.set(url, pending);

  const clear = () => {
    if (inFlightGets.get(url) === pending) {
      inFlightGets.delete(url);
    }
  };
  pending.then(clear, clear);

  return pending;
}

export const api = {
  get<T>(endpoint: string, query?: QueryParams, signal?: AbortSignal) {
    return request<T>(endpoint, { query, signal });
  },

  post<T>(
    endpoint: string,
    body?: unknown,
    query?: QueryParams,
    signal?: AbortSignal,
  ) {
    return request<T>(endpoint, { method: "POST", body, query, signal });
  },

  postWithStatus<T>(
    endpoint: string,
    body?: unknown,
    query?: QueryParams,
    signal?: AbortSignal,
  ) {
    // TEMP DEBUG: print the API base URL right before the request is sent.
    console.log(
      "[api] API_BASE_URL =",
      API_BASE_URL,
      "| POST",
      buildApiUrl(endpoint, query),
      "| body =",
      body,
    );

    return requestWithStatus<T>(endpoint, {
      method: "POST",
      body,
      query,
      signal,
    });
  },

  put<T>(
    endpoint: string,
    body?: unknown,
    query?: QueryParams,
    signal?: AbortSignal,
  ) {
    return request<T>(endpoint, { method: "PUT", body, query, signal });
  },

  patch<T>(
    endpoint: string,
    body?: unknown,
    query?: QueryParams,
    signal?: AbortSignal,
  ) {
    return request<T>(endpoint, { method: "PATCH", body, query, signal });
  },

  delete<T>(endpoint: string, query?: QueryParams, signal?: AbortSignal) {
    return request<T>(endpoint, { method: "DELETE", query, signal });
  },
};
