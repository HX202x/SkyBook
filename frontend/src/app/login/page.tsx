
"use client";

import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
} from "react";

import Link from "next/link";

import { useRouter } from "next/navigation";

import {
  Plane,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  ShieldCheck,
  LoaderCircle,
  Info,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";

import {
  ApiError,
  getErrorMessage,
} from "@/lib/api";


// ==========================================
// 1. Form Types
// ==========================================

interface LoginFormErrors {
  email?: string;
  password?: string;
}


// ==========================================
// 2. Login Page
// ==========================================

export default function LoginPage() {
  const router = useRouter();

  const {
    login,
    isAuthenticated,
    isLoading,
  } = useAuth();


  // ========================================
  // 3. Form State
  // ========================================

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [isSubmitting, setIsSubmitting] =
    useState(false);

  const [formErrors, setFormErrors] =
    useState<LoginFormErrors>({});

  const [serverError, setServerError] =
    useState("");

  const submittingRef = useRef(false);

  const emailRef =
    useRef<HTMLInputElement>(null);

  const passwordRef =
    useRef<HTMLInputElement>(null);


  // ========================================
  // 4. Redirect Authenticated Users
  // ========================================

  useEffect(() => {
    if (
      !isLoading &&
      isAuthenticated
    ) {
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && /^\/flights\/off_[A-Za-z0-9]+$/.test(next) ? next : "/");
    }
  }, [
    isLoading,
    isAuthenticated,
    router,
  ]);


  // ========================================
  // 5. Form Validation
  // ========================================

  function validateForm():
    LoginFormErrors {

    const errors: LoginFormErrors = {};

    const normalizedEmail =
      email.trim();

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!normalizedEmail) {
      errors.email =
        "Email address is required.";

    } else if (
      !emailPattern.test(normalizedEmail)
    ) {
      errors.email =
        "Please enter a valid email address.";
    }

    if (!password) {
      errors.password =
        "Password is required.";
    }

    return errors;
  }


  // ========================================
  // 6. Handle Login Submission
  // ========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      submittingRef.current ||
      isLoading ||
      isAuthenticated
    ) {
      return;
    }

    setServerError("");

    const errors = validateForm();

    setFormErrors(errors);

    if (errors.email) {
      emailRef.current?.focus();

      return;
    }

    if (errors.password) {
      passwordRef.current?.focus();

      return;
    }

    submittingRef.current = true;

    setIsSubmitting(true);

    try {
      await login({
        email: email
          .trim()
          .toLowerCase(),

        password,
      });

      setPassword("");

      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && /^\/flights\/off_[A-Za-z0-9]+$/.test(next) ? next : "/");

    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401
      ) {
        setServerError(
          "Invalid email address or password. Please try again."
        );

      } else {
        setServerError(
          getErrorMessage(error)
        );
      }

    } finally {
      submittingRef.current = false;

      setIsSubmitting(false);
    }
  }


  // ========================================
  // 7. Handle Email Change
  // ========================================

  function handleEmailChange(
    value: string
  ) {
    setEmail(value);

    setServerError("");

    setFormErrors((previous) => ({
      ...previous,
      email: undefined,
    }));
  }


  // ========================================
  // 8. Handle Password Change
  // ========================================

  function handlePasswordChange(
    value: string
  ) {
    setPassword(value);

    setServerError("");

    setFormErrors((previous) => ({
      ...previous,
      password: undefined,
    }));
  }


  // ========================================
  // 9. Session Initialization
  // ========================================

  if (
    (isLoading && !isSubmitting) ||
    isAuthenticated
  ) {
    return (
      <section
        className="flex min-h-[65vh] items-center justify-center px-4 py-16"
        aria-busy="true"
      >
        <div
          className="flex flex-col items-center gap-4"
          role="status"
        >
          <LoaderCircle
            className="h-9 w-9 animate-spin text-primary"
            aria-hidden="true"
          />

          <p className="text-sm text-muted">
            {isAuthenticated
              ? "Redirecting..."
              : "Checking your session..."}
          </p>
        </div>
      </section>
    );
  }


  // ========================================
  // 10. Login Page Layout
  // ========================================

  return (
    <section className="min-h-[75vh] bg-linear-to-b from-primary-light to-background px-4 py-12 sm:px-6 sm:py-16">

      <div className="mx-auto w-full max-w-md">

        {/* Back to Home */}

        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-primary"
        >
          <ArrowLeft
            className="h-4 w-4"
            aria-hidden="true"
          />

          Back to home
        </Link>


        {/* Login Card */}

        <div className="rounded-3xl border border-border bg-white p-6 shadow-lg sm:p-10">


          {/* Page Header */}

          <div className="mb-8 text-center">

            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light">

              <Plane
                className="h-8 w-8 text-primary"
                aria-hidden="true"
              />

            </div>

            <h1 className="text-3xl font-bold tracking-tight text-navy">
              Welcome back
            </h1>

            <p className="mt-2 text-sm text-muted">
              Sign in to your SkyBook account
            </p>

          </div>


          {/* Server Error */}

          {serverError && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />

              <p className="min-w-0 wrap-break-word">
                {serverError}
              </p>
            </div>
          )}


          {/* Login Form */}

          <form
            onSubmit={handleSubmit}
            noValidate
            aria-busy={isSubmitting}
            className="space-y-5"
          >


            {/* Email Address */}

            <div>

              <label
                htmlFor="email"
                className="form-label"
              >
                Email address
              </label>

              <div className="relative">

                <Mail
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />

                <input
                  ref={emailRef}
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) =>
                    handleEmailChange(
                      event.target.value
                    )
                  }
                  disabled={isSubmitting}
                  required
                  aria-invalid={
                    Boolean(formErrors.email)
                  }
                  aria-describedby={
                    formErrors.email
                      ? "email-error"
                      : undefined
                  }
                  className={`w-full rounded-xl border bg-white py-3 pr-4 pl-11 text-base text-navy outline-none transition focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 ${
                    formErrors.email
                      ? "border-red-500"
                      : "border-border focus:border-primary"
                  }`}
                />

              </div>

              {formErrors.email && (
                <p
                  id="email-error"
                  className="form-error"
                  role="alert"
                >
                  {formErrors.email}
                </p>
              )}

            </div>


            {/* Password */}

            <div>

              <label
                htmlFor="password"
                className="form-label"
              >
                Password
              </label>

              <div className="relative">

                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />

                <input
                  ref={passwordRef}
                  id="password"
                  name="password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) =>
                    handlePasswordChange(
                      event.target.value
                    )
                  }
                  disabled={isSubmitting}
                  required
                  aria-invalid={
                    Boolean(formErrors.password)
                  }
                  aria-describedby={
                    formErrors.password
                      ? "password-error"
                      : undefined
                  }
                  className={`w-full rounded-xl border bg-white py-3 pr-12 pl-11 text-base text-navy outline-none transition focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 ${
                    formErrors.password
                      ? "border-red-500"
                      : "border-border focus:border-primary"
                  }`}
                />


                {/* Show / Hide Password */}

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(
                      (previous) => !previous
                    )
                  }
                  disabled={isSubmitting}
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-slate-100 hover:text-primary"
                >
                  {showPassword ? (
                    <EyeOff
                      className="h-5 w-5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Eye
                      className="h-5 w-5"
                      aria-hidden="true"
                    />
                  )}
                </button>

              </div>

              {formErrors.password && (
                <p
                  id="password-error"
                  className="form-error"
                  role="alert"
                >
                  {formErrors.password}
                </p>
              )}

            </div>


            {/* Submit Button */}

            <button
              type="submit"
              disabled={
                isSubmitting || isLoading
              }
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle
                    className="h-5 w-5 animate-spin"
                    aria-hidden="true"
                  />

                  Signing in...
                </>
              ) : (
                <>
                  Sign in

                  <ArrowRight
                    className="h-5 w-5"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>

          </form>


          {/* Registration Link */}

          <div className="mt-7 text-center text-sm text-muted">

            Don&apos;t have an account?{" "}

            <Link
              href="/register"
              className="font-semibold hover:underline"
              style={{
                color: "var(--primary)",
              }}
            >
              Create account
            </Link>

          </div>


          {/* Authentication Information */}

          <div className="mt-8 border-t border-border pt-5">

            <div className="flex items-center justify-center gap-2 text-xs text-muted">

              <ShieldCheck
                className="h-4 w-4 text-success"
                aria-hidden="true"
              />

              JWT-based authentication

            </div>

          </div>

        </div>


        {/* Demo Project Notice */}

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">

          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-primary"
            aria-hidden="true"
          />

          <div className="text-xs leading-relaxed text-slate-600">

            <p className="mb-1 font-semibold text-navy">
              SkyBook Demo
            </p>

            <p>
              This is a portfolio demonstration
              project. Flight reservations use
              Duffel test mode. No real payments
              or ticket issuance are supported.
            </p>

          </div>

        </div>

      </div>

    </section>
  );
}
