
"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

import authService from "@/lib/auth";

import {
  ApiError,
  AUTH_SESSION_EXPIRED_EVENT,
} from "@/lib/api";

import type {
  User,
  LoginRequest,
  RegisterRequest,
  AuthContextType,
} from "@/types";


// ==========================================
// 1. Create Authentication Context
// ==========================================

const AuthContext =
  createContext<AuthContextType | undefined>(
    undefined
  );


// ==========================================
// 2. Provider Props
// ==========================================

interface AuthProviderProps {
  children: ReactNode;
}


// ==========================================
// 3. Authentication Provider
// ==========================================

export function AuthProvider({
  children,
}: AuthProviderProps) {

  // ----------------------------------------
  // Authentication State
  // ----------------------------------------

  const [user, setUser] =
    useState<User | null>(null);

  const [isLoading, setIsLoading] =
    useState<boolean>(true);

  const mountedRef = useRef(false);

  const operationRef = useRef(0);


  // ----------------------------------------
  // Operation Tracking
  // ----------------------------------------

  const isCurrentOperation = useCallback(
    (operation: number): boolean => {
      return (
        mountedRef.current &&
        operationRef.current === operation
      );
    },
    []
  );


  // ========================================
  // 4. Restore Authentication Session
  // ========================================

  useEffect(() => {
    mountedRef.current = true;

    const operation =
      ++operationRef.current;

    async function initializeAuth() {
      try {
        const restoredUser =
          await authService.restoreSession();

        if (isCurrentOperation(operation)) {
          setUser(restoredUser);
        }

      } catch {
        if (isCurrentOperation(operation)) {
          setUser(null);
        }

      } finally {
        if (isCurrentOperation(operation)) {
          setIsLoading(false);
        }
      }
    }

    // --------------------------------------
    // Handle Expired Authentication Session
    // --------------------------------------

    function handleSessionExpired() {
      operationRef.current += 1;

      authService.logout();

      if (mountedRef.current) {
        setUser(null);
        setIsLoading(false);
      }
    }

    window.addEventListener(
      AUTH_SESSION_EXPIRED_EVENT,
      handleSessionExpired
    );

    void initializeAuth();

    // --------------------------------------
    // Cleanup
    // --------------------------------------

    return () => {
      mountedRef.current = false;

      operationRef.current += 1;

      window.removeEventListener(
        AUTH_SESSION_EXPIRED_EVENT,
        handleSessionExpired
      );
    };

  }, [isCurrentOperation]);


  // ========================================
  // 5. Login
  // ========================================

  const login = useCallback(
    async (
      credentials: LoginRequest
    ): Promise<void> => {

      const operation =
        ++operationRef.current;

      setIsLoading(true);

      setUser(null);

      try {
        const authenticatedUser =
          await authService.login(
            credentials
          );

        if (!isCurrentOperation(operation)) {
          throw new ApiError(
            "The login operation was cancelled.",
            0
          );
        }

        setUser(authenticatedUser);

      } catch (error) {
        if (isCurrentOperation(operation)) {
          setUser(null);
        }

        throw error;

      } finally {
        if (isCurrentOperation(operation)) {
          setIsLoading(false);
        }
      }
    },
    [isCurrentOperation]
  );


  // ========================================
  // 6. Register
  // ========================================

  const register = useCallback(
    async (
      data: RegisterRequest
    ): Promise<void> => {

      if (authService.hasSession()) {
        throw new ApiError(
          "Please log out before creating another account.",
          409
        );
      }

      const operation =
        ++operationRef.current;

      setIsLoading(true);

      try {
        await authService.register(data);

        if (!isCurrentOperation(operation)) {
          throw new ApiError(
            "The registration operation was cancelled.",
            0
          );
        }

        // Registration does not
        // automatically log in the user.

      } finally {
        if (isCurrentOperation(operation)) {
          setIsLoading(false);
        }
      }
    },
    [isCurrentOperation]
  );


  // ========================================
  // 7. Logout
  // ========================================

  const logout = useCallback((): void => {

    // Invalidate pending operations.

    operationRef.current += 1;

    authService.logout();

    setUser(null);

    setIsLoading(false);

  }, []);


  // ========================================
  // 8. Refresh Current User
  // ========================================

  const refreshUser = useCallback(
    async (): Promise<void> => {

      const operation =
        ++operationRef.current;

      setIsLoading(true);

      try {
        const currentUser =
          await authService.restoreSession();

        if (isCurrentOperation(operation)) {
          setUser(currentUser);
        }

      } catch (error) {
        if (
          isCurrentOperation(operation) &&
          error instanceof ApiError &&
          (
            error.status === 401 ||
            error.status === 403
          )
        ) {
          authService.logout();

          setUser(null);
        }

        throw error;

      } finally {
        if (isCurrentOperation(operation)) {
          setIsLoading(false);
        }
      }
    },
    [isCurrentOperation]
  );


  // ========================================
  // 9. Authentication Status
  // ========================================

  const isAuthenticated =
    user !== null;


  // ========================================
  // 10. Memoized Context Value
  // ========================================

  const contextValue =
    useMemo<AuthContextType>(
      () => ({
        user,

        isAuthenticated,

        isLoading,

        login,

        register,

        logout,

        refreshUser,
      }),
      [
        user,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
      ]
    );


  // ========================================
  // 11. Render Provider
  // ========================================

  return (
    <AuthContext.Provider
      value={contextValue}
    >
      {children}
    </AuthContext.Provider>
  );
}


// ==========================================
// 12. Custom Authentication Hook
// ==========================================

export function useAuth(): AuthContextType {

  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error(
      "useAuth must be used within an AuthProvider."
    );
  }

  return context;
}
