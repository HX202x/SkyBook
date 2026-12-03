
"use client";

import {
  useEffect,
  type ReactNode,
} from "react";

import Link from "next/link";

import { useRouter } from "next/navigation";

import {
  LoaderCircle,
  ShieldAlert,
  ArrowLeft,
  LogIn,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";


// ==========================================
// 1. Protected Route Props
// ==========================================

interface ProtectedRouteProps {
  children: ReactNode;

  requireAdmin?: boolean;
}


// ==========================================
// 2. Authentication Loading Screen
// ==========================================

interface LoadingScreenProps {
  message: string;
}

function LoadingScreen({
  message,
}: LoadingScreenProps) {
  return (
    <section
      className="flex min-h-[65vh] items-center justify-center px-4 py-16"
      aria-busy="true"
    >
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-4 text-center"
      >
        <LoaderCircle
          className="h-10 w-10 animate-spin text-primary"
          aria-hidden="true"
        />

        <h2 className="text-lg font-semibold text-navy">
          Please wait
        </h2>

        <p className="text-sm text-muted">
          {message}
        </p>
      </div>
    </section>
  );
}


// ==========================================
// 3. Authentication Required Screen
// ==========================================

function AuthenticationRequired() {
  return (
    <section className="flex min-h-[65vh] items-center justify-center px-4 py-16">

      <div className="w-full max-w-md rounded-3xl border border-border bg-white p-8 text-center shadow-sm">

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light">

          <LogIn
            className="h-8 w-8 text-primary"
            aria-hidden="true"
          />

        </div>

        <h1 className="text-2xl font-bold text-navy">
          Sign in required
        </h1>

        <p
          role="status"
          className="mt-3 text-sm leading-relaxed text-muted"
        >
          Please sign in to your SkyBook
          account to access this page.
          Redirecting to sign in...
        </p>

        <Link
          href="/login"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold transition-colors hover:bg-primary-hover"
          style={{ color: "#ffffff" }}
        >
          <LogIn
            className="h-5 w-5"
            aria-hidden="true"
          />

          Sign in
        </Link>

      </div>

    </section>
  );
}


// ==========================================
// 4. Access Denied Screen
// ==========================================

function AccessDenied() {
  return (
    <section className="flex min-h-[65vh] items-center justify-center px-4 py-16">

      <div className="w-full max-w-md rounded-3xl border border-border bg-white p-8 text-center shadow-sm">

        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-red-50">

          <ShieldAlert
            className="h-10 w-10 text-red-600"
            aria-hidden="true"
          />

        </div>

        <p className="mb-2 text-sm font-semibold text-red-600">
          403 — Forbidden
        </p>

        <h1 className="text-2xl font-bold text-navy">
          Access denied
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-muted">
          You do not have permission to
          access this page.
          Administrator privileges are required.
        </p>

        <Link
          href="/"
          className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold transition-colors hover:bg-primary-hover"
          style={{ color: "#ffffff" }}
        >
          <ArrowLeft
            className="h-5 w-5"
            aria-hidden="true"
          />

          Back to home
        </Link>

      </div>

    </section>
  );
}


// ==========================================
// 5. Protected Route Component
// ==========================================

export default function ProtectedRoute({
  children,

  requireAdmin = false,
}: ProtectedRouteProps) {

  const router = useRouter();

  const {
    user,
    isAuthenticated,
    isLoading,
  } = useAuth();


  // ========================================
  // 6. Redirect Unauthenticated Users
  // ========================================

  useEffect(() => {
    if (
      !isLoading &&
      (!isAuthenticated || !user)
    ) {
      router.replace("/login");
    }
  }, [
    isLoading,
    isAuthenticated,
    user,
    router,
  ]);


  // ========================================
  // 7. Wait for Authentication
  // ========================================

  if (isLoading) {
    return (
      <LoadingScreen
        message="Checking your authentication session..."
      />
    );
  }


  // ========================================
  // 8. Require Authentication
  // ========================================

  if (!isAuthenticated || !user) {
    return <AuthenticationRequired />;
  }


  // ========================================
  // 9. Require Administrator Privileges
  // ========================================

  if (
    requireAdmin &&
    user.is_admin !== true
  ) {
    return <AccessDenied />;
  }


  // ========================================
  // 10. Render Protected Content
  // ========================================

  return <>{children}</>;
}
