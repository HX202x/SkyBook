
import {
  api,
  ApiError,
  tokenStorage,
  refreshAccessToken,
} from "@/lib/api";

import type {
  User,
  RegisterRequest,
  LoginRequest,
  TokenResponse,
} from "@/types";


// ==========================================
// 1. Authentication Endpoints
// ==========================================

const AUTH_ENDPOINTS = {
  register: "/api/v1/auth/register",
  login: "/api/v1/auth/login",
  me: "/api/v1/auth/me",
} as const;


// ==========================================
// 2. Authentication Session Tracking
// ==========================================

let authOperationVersion = 0;


// ==========================================
// 3. Token Response Validation
// ==========================================

function isValidTokenResponse(
  value: unknown
): value is TokenResponse {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const tokens =
    value as Record<string, unknown>;

  return (
    typeof tokens.access_token === "string" &&
    tokens.access_token.trim().length > 0 &&
    typeof tokens.refresh_token === "string" &&
    tokens.refresh_token.trim().length > 0
  );
}


// ==========================================
// 4. User Response Validation
// ==========================================

function isValidUser(
  value: unknown
): value is User {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const user =
    value as Record<string, unknown>;

  return (
    typeof user.id === "number" &&
    Number.isInteger(user.id) &&
    user.id > 0 &&
    typeof user.full_name === "string" &&
    typeof user.email === "string"
  );
}


// ==========================================
// 5. Authentication Operation Validation
// ==========================================

function ensureCurrentOperation(
  version: number
): void {
  if (version !== authOperationVersion) {
    throw new ApiError(
      "The authentication operation was cancelled.",
      0
    );
  }
}


// ==========================================
// 6. Register User
// ==========================================

export async function register(
  data: RegisterRequest
): Promise<User> {
  const payload: RegisterRequest = {
    full_name: data.full_name.trim(),

    email: data.email
      .trim()
      .toLowerCase(),

    password: data.password,
  };

  const user = await api.post<unknown>(
    AUTH_ENDPOINTS.register,
    payload,
    {
      authenticated: false,
      retryOnUnauthorized: false,
    }
  );

  if (!isValidUser(user)) {
    throw new ApiError(
      "The server returned an invalid registration response.",
      0
    );
  }

  return user;
}


// ==========================================
// 7. Get Current User
// ==========================================

export async function getCurrentUser():
  Promise<User> {
  const user = await api.get<unknown>(
    AUTH_ENDPOINTS.me,
    {
      authenticated: true,
      retryOnUnauthorized: true,
    }
  );

  if (!isValidUser(user)) {
    throw new ApiError(
      "The server returned invalid user information.",
      0
    );
  }

  return user;
}


// ==========================================
// 8. Login User
// ==========================================

export async function login(
  credentials: LoginRequest
): Promise<User> {
  const operationVersion =
    ++authOperationVersion;

  // Clear any previous local session.
  tokenStorage.clearTokens();

  const payload: LoginRequest = {
    email: credentials.email
      .trim()
      .toLowerCase(),

    password: credentials.password,
  };

  try {
    const tokens = await api.post<unknown>(
      AUTH_ENDPOINTS.login,
      payload,
      {
        authenticated: false,
        retryOnUnauthorized: false,
      }
    );

    ensureCurrentOperation(
      operationVersion
    );

    if (!isValidTokenResponse(tokens)) {
      throw new ApiError(
        "The server returned an invalid authentication response.",
        0
      );
    }

    // Store access and refresh tokens.
    tokenStorage.setTokens(tokens);

    // Retrieve the authenticated user.
    const user = await getCurrentUser();

    ensureCurrentOperation(
      operationVersion
    );

    return user;

  } catch (error) {
    // Do not clear tokens belonging to
    // a newer authentication operation.

    if (
      operationVersion ===
      authOperationVersion
    ) {
      tokenStorage.clearTokens();
    }

    throw error;
  }
}


// ==========================================
// 9. Refresh Authentication Session
// ==========================================

export async function refreshSession():
  Promise<User> {
  const operationVersion =
    authOperationVersion;

  const accessToken =
    await refreshAccessToken();

  ensureCurrentOperation(
    operationVersion
  );

  if (!accessToken) {
    throw new ApiError(
      "Your session has expired. Please log in again.",
      401
    );
  }

  const user = await getCurrentUser();

  ensureCurrentOperation(
    operationVersion
  );

  return user;
}


// ==========================================
// 10. Restore Authentication Session
// ==========================================

export async function restoreSession():
  Promise<User | null> {
  const operationVersion =
    authOperationVersion;

  if (!tokenStorage.hasTokens()) {
    return null;
  }

  try {
    const user = await getCurrentUser();

    if (
      operationVersion !==
      authOperationVersion
    ) {
      return null;
    }

    return user;

  } catch (error) {
    if (
      operationVersion !==
      authOperationVersion
    ) {
      return null;
    }

    if (
      error instanceof ApiError &&
      (
        error.status === 401 ||
        error.status === 403
      )
    ) {
      tokenStorage.clearTokens();

      return null;
    }

    // Preserve tokens during temporary
    // network or server failures.

    throw error;
  }
}


// ==========================================
// 11. Logout User
// ==========================================

export function logout(): void {
  // Invalidate pending authentication
  // operations before clearing tokens.

  authOperationVersion += 1;

  tokenStorage.clearTokens();
}


// ==========================================
// 12. Local Session Helpers
// ==========================================

export function hasSession(): boolean {
  return tokenStorage.hasTokens();
}


// ==========================================
// 13. Authentication Service
// ==========================================

export const authService = {
  register,

  login,

  getCurrentUser,

  refreshSession,

  restoreSession,

  logout,

  hasSession,
};

export default authService;
