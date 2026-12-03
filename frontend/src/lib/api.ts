
import type {
  ApiRequestOptions,
  TokenResponse,
  ValidationErrorItem,
} from "@/types";


// ==========================================
// 1. API Configuration
// ==========================================

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000"
).replace(/\/+$/, "");

const DEFAULT_TIMEOUT = 30_000;

const ACCESS_TOKEN_KEY =
  "skybook_access_token";

const REFRESH_TOKEN_KEY =
  "skybook_refresh_token";

export const AUTH_SESSION_EXPIRED_EVENT =
  "skybook:session-expired";


// ==========================================
// 2. Custom API Error
// ==========================================

export class ApiError extends Error {
  public readonly status: number;

  public readonly detail: unknown;

  constructor(
    message: string,
    status: number,
    detail?: unknown
  ) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}


// ==========================================
// 3. Token Storage
// ==========================================

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

let sessionVersion = 0;

export const tokenStorage = {
  getAccessToken(): string | null {
    if (!isBrowser()) {
      return null;
    }

    return window.sessionStorage.getItem(
      ACCESS_TOKEN_KEY
    );
  },

  getRefreshToken(): string | null {
    if (!isBrowser()) {
      return null;
    }

    return window.sessionStorage.getItem(
      REFRESH_TOKEN_KEY
    );
  },

  setTokens(tokens: TokenResponse): void {
    if (!isBrowser()) {
      return;
    }

    window.sessionStorage.setItem(
      ACCESS_TOKEN_KEY,
      tokens.access_token
    );

    window.sessionStorage.setItem(
      REFRESH_TOKEN_KEY,
      tokens.refresh_token
    );

    sessionVersion += 1;
  },

  clearTokens(): void {
    sessionVersion += 1;

    if (!isBrowser()) {
      return;
    }

    window.sessionStorage.removeItem(
      ACCESS_TOKEN_KEY
    );

    window.sessionStorage.removeItem(
      REFRESH_TOKEN_KEY
    );
  },

  hasTokens(): boolean {
    return Boolean(
      this.getAccessToken() ||
      this.getRefreshToken()
    );
  },
};


// ==========================================
// 4. Session Expiration
// ==========================================

function expireSession(): void {
  tokenStorage.clearTokens();

  if (isBrowser()) {
    window.dispatchEvent(
      new Event(
        AUTH_SESSION_EXPIRED_EVENT
      )
    );
  }
}


// ==========================================
// 5. Error Message Extraction
// ==========================================

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isValidationError(
  value: unknown
): value is ValidationErrorItem {
  return (
    isRecord(value) &&
    typeof value.msg === "string" &&
    typeof value.type === "string" &&
    Array.isArray(value.loc)
  );
}

function getDefaultErrorMessage(
  status: number
): string {
  switch (status) {
    case 400:
      return "Invalid request.";

    case 401:
      return "Please log in to continue.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource was not found.";

    case 409:
      return "The request conflicts with the current resource state.";

    case 422:
      return "Please check your input.";

    case 429:
      return "Too many requests. Please try again later.";

    case 500:
      return "An internal server error occurred.";

    case 502:
      return "The external service is temporarily unavailable.";

    case 503:
      return "The service is temporarily unavailable.";

    case 504:
      return "The server took too long to respond.";

    default:
      return `Request failed with status ${status}.`;
  }
}

function extractErrorMessage(
  detail: unknown,
  status: number
): string {
  if (
    typeof detail === "string" &&
    detail.trim()
  ) {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .filter(isValidationError)
      .map((item) => {
        const field = item.loc
          .filter(
            (part) =>
              part !== "body" &&
              part !== "query" &&
              part !== "path"
          )
          .join(".");

        return field
          ? `${field}: ${item.msg}`
          : item.msg;
      });

    if (messages.length > 0) {
      return messages.join("; ");
    }
  }

  if (
    isRecord(detail) &&
    typeof detail.message === "string"
  ) {
    return detail.message;
  }

  return getDefaultErrorMessage(status);
}


// ==========================================
// 6. API URL Builder
// ==========================================

function buildUrl(endpoint: string): string {
  if (
    !endpoint.startsWith("/") ||
    endpoint.startsWith("//") ||
    endpoint.includes("\\")
  ) {
    throw new ApiError(
      "Invalid API endpoint.",
      0
    );
  }

  const baseUrl = API_BASE_URL || window.location.origin;
  const url = new URL(`${baseUrl}${endpoint}`);
  const base = new URL(baseUrl);

  if (url.origin !== base.origin) {
    throw new ApiError(
      "Invalid API origin.",
      0
    );
  }

  return url.toString();
}


// ==========================================
// 7. HTTP Transport
// ==========================================

interface HttpResult {
  response: Response;
  data: unknown;
}

async function executeFetch(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<HttpResult> {
  const controller =
    new AbortController();

  const externalSignal =
    options.signal;

  let timedOut = false;

  function handleExternalAbort() {
    controller.abort();
  }

  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener(
      "abort",
      handleExternalAbort,
      { once: true }
    );
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,

      signal: controller.signal,

      cache: "no-store",

      redirect: "error",
    });

    let data: unknown = undefined;

    if (
      response.status !== 204 &&
      response.status !== 205 &&
      options.method?.toUpperCase() !== "HEAD"
    ) {
      const contentType =
        response.headers.get(
          "content-type"
        ) || "";

      const body = await response.text();

      if (body) {
        if (
          contentType.includes("application/json") ||
          contentType.includes("+json")
        ) {
          try {
            data = JSON.parse(body);
          } catch {
            if (response.ok) {
              throw new ApiError(
                "The server returned invalid JSON.",
                response.status
              );
            }
          }
        } else {
          data = body;
        }
      }
    }

    return {
      response,
      data,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (timedOut) {
      throw new ApiError(
        "The request timed out. Please try again.",
        408
      );
    }

    if (controller.signal.aborted) {
      throw new ApiError(
        "The request was cancelled.",
        0
      );
    }

    throw new ApiError(
      "Unable to connect to the server. Please check your connection.",
      0
    );
  } finally {
    clearTimeout(timeoutId);

    externalSignal?.removeEventListener(
      "abort",
      handleExternalAbort
    );
  }
}


// ==========================================
// 8. Response Error Handling
// ==========================================

function createResponseError(
  response: Response,
  data: unknown
): ApiError {
  const detail = isRecord(data)
    ? data.detail
    : undefined;

  return new ApiError(
    extractErrorMessage(
      detail,
      response.status
    ),
    response.status,
    detail
  );
}


// ==========================================
// 9. Token Response Validation
// ==========================================

function isTokenResponse(
  value: unknown
): value is TokenResponse {
  return (
    isRecord(value) &&
    typeof value.access_token === "string" &&
    value.access_token.length > 0 &&
    typeof value.refresh_token === "string" &&
    value.refresh_token.length > 0
  );
}


// ==========================================
// 10. Refresh Access Token
// ==========================================

let refreshPromise:
  | Promise<string | null>
  | null = null;

let refreshVersion = -1;

async function performTokenRefresh(
  version: number
): Promise<string | null> {
  const refreshToken =
    tokenStorage.getRefreshToken();

  if (!refreshToken) {
    if (sessionVersion === version) {
      expireSession();
    }

    return null;
  }

  const { response, data } =
    await executeFetch(
      buildUrl("/api/v1/auth/refresh"),
      {
        method: "POST",

        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          refresh_token: refreshToken,
        }),
      },
      DEFAULT_TIMEOUT
    );

  // Ignore responses from an old session.
  if (sessionVersion !== version) {
    return null;
  }

  if (!response.ok) {
    if (
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403 ||
      response.status === 422
    ) {
      expireSession();

      return null;
    }

    throw createResponseError(
      response,
      data
    );
  }

  if (!isTokenResponse(data)) {
    throw new ApiError(
      "Invalid token refresh response.",
      response.status
    );
  }

  tokenStorage.setTokens(data);

  return data.access_token;
}

export function refreshAccessToken():
  Promise<string | null> {
  const version = sessionVersion;

  if (
    refreshPromise &&
    refreshVersion === version
  ) {
    return refreshPromise;
  }

  refreshVersion = version;

  const promise =
    performTokenRefresh(version);

  refreshPromise = promise;

  function cleanup() {
    if (refreshPromise === promise) {
      refreshPromise = null;
      refreshVersion = -1;
    }
  }

  void promise.then(
    cleanup,
    cleanup
  );

  return promise;
}


// ==========================================
// 11. Main API Request Function
// ==========================================

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    authenticated = false,
    retryOnUnauthorized = true,
    timeoutMs = DEFAULT_TIMEOUT,
    ...fetchOptions
  } = options;

  const headers = new Headers(
    fetchOptions.headers
  );

  if (!headers.has("Accept")) {
    headers.set(
      "Accept",
      "application/json"
    );
  }

  if (
    typeof fetchOptions.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  const originalRefreshToken =
    authenticated
      ? tokenStorage.getRefreshToken()
      : null;

  let accessToken: string | null = null;

  if (authenticated) {
    accessToken =
      tokenStorage.getAccessToken();

    if (!accessToken) {
      accessToken =
        await refreshAccessToken();
    }

    if (!accessToken) {
      throw new ApiError(
        "Your session has expired. Please log in again.",
        401
      );
    }

    headers.set(
      "Authorization",
      `Bearer ${accessToken}`
    );
  }

  const url = buildUrl(endpoint);

  const requestVersion = sessionVersion;

  const requestOptions: RequestInit = {
    ...fetchOptions,
    headers,
  };

  let { response, data } =
    await executeFetch(
      url,
      requestOptions,
      timeoutMs
    );

  // Automatically retry an authenticated
  // request once after a 401 response.

  if (
    response.status === 401 &&
    authenticated &&
    retryOnUnauthorized
  ) {
    const currentToken =
      tokenStorage.getAccessToken();

    const currentRefreshToken =
      tokenStorage.getRefreshToken();

    let newAccessToken: string | null;

    if (sessionVersion !== requestVersion) {
      // A concurrent request may have
      // refreshed the token already.
      // Do not retry under a new login.

      if (
        currentToken &&
        currentToken !== accessToken &&
        originalRefreshToken &&
        currentRefreshToken === originalRefreshToken
      ) {
        newAccessToken = currentToken;
      } else {
        throw new ApiError(
          "The authentication session has changed.",
          401
        );
      }
    } else {
      newAccessToken =
        await refreshAccessToken();
    }

    if (!newAccessToken) {
      throw new ApiError(
        "Your session has expired. Please log in again.",
        401
      );
    }

    const retryVersion = sessionVersion;

    const retryHeaders =
      new Headers(headers);

    retryHeaders.set(
      "Authorization",
      `Bearer ${newAccessToken}`
    );

    const retryResult =
      await executeFetch(
        url,
        {
          ...requestOptions,
          headers: retryHeaders,
        },
        timeoutMs
      );

    response = retryResult.response;
    data = retryResult.data;

    if (
      response.status === 401 &&
      sessionVersion === retryVersion
    ) {
      expireSession();
    }
  }

  if (!response.ok) {
    throw createResponseError(
      response,
      data
    );
  }

  return data as T;
}


// ==========================================
// 12. HTTP Method Helpers
// ==========================================

export const api = {
  get<T>(
    endpoint: string,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    return apiRequest<T>(endpoint, {
      ...options,
      method: "GET",
    });
  },

  post<T>(
    endpoint: string,
    body?: unknown,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    return apiRequest<T>(endpoint, {
      ...options,
      method: "POST",

      body:
        body === undefined
          ? undefined
          : JSON.stringify(body),
    });
  },

  put<T>(
    endpoint: string,
    body?: unknown,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    return apiRequest<T>(endpoint, {
      ...options,
      method: "PUT",

      body:
        body === undefined
          ? undefined
          : JSON.stringify(body),
    });
  },

  patch<T>(
    endpoint: string,
    body?: unknown,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    return apiRequest<T>(endpoint, {
      ...options,
      method: "PATCH",

      body:
        body === undefined
          ? undefined
          : JSON.stringify(body),
    });
  },

  delete<T = void>(
    endpoint: string,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    return apiRequest<T>(endpoint, {
      ...options,
      method: "DELETE",
    });
  },
};


// ==========================================
// 13. Public Error Message Helper
// ==========================================

export function getErrorMessage(
  error: unknown
): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  return "An unexpected error occurred. Please try again.";
}

export default api;
