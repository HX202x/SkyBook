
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
  UserRound,
  UserRoundPlus,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Circle,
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

interface RegisterFormData {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

type RegisterFormErrors = Partial<
  Record<keyof RegisterFormData, string>
>;

interface PasswordRequirement {
  label: string;
  passed: boolean;
}


// ==========================================
// 2. Password Requirements
// ==========================================

const MIN_PASSWORD_LENGTH = 12;
const SIGN_IN_DELAY_SECONDS = 7;

function getPasswordRequirements(
  password: string
): PasswordRequirement[] {
  return [
    {
      label: `At least ${MIN_PASSWORD_LENGTH} characters`,
      passed: Array.from(password).length >= MIN_PASSWORD_LENGTH,
    },
    {
      label: "At least one uppercase letter",
      passed: /[A-Z]/.test(password),
    },
    {
      label: "At least one lowercase letter",
      passed: /[a-z]/.test(password),
    },
    {
      label: "At least one number",
      passed: /[0-9]/.test(password),
    },
    {
      label: "At least one special character",
      passed: /[^A-Za-z0-9\s]/.test(password),
    },
  ];
}


// ==========================================
// 3. Password Strength Indicator
// ==========================================

function getPasswordStrength(
  password: string
) {
  const requirements =
    getPasswordRequirements(password);

  const score = requirements.filter(
    (requirement) => requirement.passed
  ).length;

  if (!password) {
    return {
      score: 0,
      label: "",
      color: "bg-slate-200",
      textColor: "text-muted",
    };
  }

  if (score <= 2 || !requirements[0].passed) {
    return {
      score: Math.min(score, 2),
      label: "Weak password",
      color: "bg-red-500",
      textColor: "text-red-600",
    };
  }

  if (score === 3) {
    return {
      score,
      label: "Fair password",
      color: "bg-amber-500",
      textColor: "text-amber-600",
    };
  }

  if (score === 4) {
    return {
      score,
      label: "Good password",
      color: "bg-blue-500",
      textColor: "text-blue-600",
    };
  }

  return {
    score,
    label: "Strong password",
    color: "bg-green-500",
    textColor: "text-green-600",
  };
}


// ==========================================
// 4. Register Page
// ==========================================

export default function RegisterPage() {
  const router = useRouter();

  const {
    register,
    isAuthenticated,
    isLoading,
  } = useAuth();


  // ========================================
  // 5. Form State
  // ========================================

  const [formData, setFormData] =
    useState<RegisterFormData>({
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    });

  const [formErrors, setFormErrors] =
    useState<RegisterFormErrors>({});

  const [serverError, setServerError] =
    useState("");
  const [canTrySignIn, setCanTrySignIn] = useState(false);
  const serverErrorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (serverError) serverErrorRef.current?.focus();
  }, [serverError]);

  const [showPassword, setShowPassword] =
    useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  const [isSubmitting, setIsSubmitting] =
    useState(false);

  const [isSuccess, setIsSuccess] =
    useState(false);

  const submittingRef = useRef(false);

  const fullNameRef =
    useRef<HTMLInputElement>(null);

  const emailRef =
    useRef<HTMLInputElement>(null);

  const passwordRef =
    useRef<HTMLInputElement>(null);

  const confirmPasswordRef =
    useRef<HTMLInputElement>(null);


  // ========================================
  // 6. Derived Password State
  // ========================================

  const passwordRequirements =
    getPasswordRequirements(
      formData.password
    );

  const passwordStrength =
    getPasswordStrength(
      formData.password
    );

  const passwordsMatch =
    formData.confirmPassword.length > 0 &&
    formData.password ===
      formData.confirmPassword;


  // ========================================
  // 7. Redirect Authenticated Users
  // ========================================

  useEffect(() => {
    if (
      !isLoading &&
      isAuthenticated
    ) {
      router.replace("/");
    }
  }, [
    isLoading,
    isAuthenticated,
    router,
  ]);


  // ========================================
  // 8. Redirect After Registration
  // ========================================

  useEffect(() => {
    if (!isSuccess) {
      return;
    }

    const timeoutId = window.setTimeout(
      () => {
        router.replace("/login");
      },
      SIGN_IN_DELAY_SECONDS * 1000
    );

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isSuccess, router]);


  // ========================================
  // 9. Handle Input Changes
  // ========================================

  function handleChange(
    field: keyof RegisterFormData,
    value: string
  ) {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    setFormErrors((previous) => ({
      ...previous,
      [field]: undefined,

      ...(field === "password"
        ? { confirmPassword: undefined }
        : {}),
    }));

    setServerError("");
    setCanTrySignIn(false);
  }


  // ========================================
  // 10. Form Validation
  // ========================================

  function validateForm():
    RegisterFormErrors {

    const errors: RegisterFormErrors = {};

    const fullName =
      formData.fullName.trim();

    const email =
      formData.email.trim();

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


    // Full Name

    if (!fullName) {
      errors.fullName =
        "Full name is required.";

    } else if (fullName.length < 2) {
      errors.fullName =
        "Full name must contain at least 2 characters.";

    } else if (fullName.length > 100) {
      errors.fullName =
        "Full name must not exceed 100 characters.";
    }


    // Email Address

    if (!email) {
      errors.email =
        "Email address is required.";

    } else if (!emailPattern.test(email)) {
      errors.email =
        "Please enter a valid email address.";

    } else if (email.length > 254) {
      errors.email =
        "Email address is too long.";
    }


    // Password

    if (!formData.password) {
      errors.password =
        "Password is required.";

    } else if (
      Array.from(formData.password).length < MIN_PASSWORD_LENGTH
    ) {
      errors.password =
        `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`;

    } else if (
      new TextEncoder().encode(
        formData.password
      ).length > 72
    ) {
      errors.password =
        "Password must not exceed 72 UTF-8 bytes.";
    }


    // Confirm Password

    if (!formData.confirmPassword) {
      errors.confirmPassword =
        "Please confirm your password.";

    } else if (
      formData.password !==
      formData.confirmPassword
    ) {
      errors.confirmPassword =
        "Passwords do not match.";
    }

    return errors;
  }


  // ========================================
  // 11. Focus First Invalid Field
  // ========================================

  function focusFirstError(
    errors: RegisterFormErrors
  ) {
    if (errors.fullName) {
      fullNameRef.current?.focus();

    } else if (errors.email) {
      emailRef.current?.focus();

    } else if (errors.password) {
      passwordRef.current?.focus();

    } else if (errors.confirmPassword) {
      confirmPasswordRef.current?.focus();
    }
  }


  // ========================================
  // 12. Handle Registration
  // ========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      submittingRef.current ||
      isLoading ||
      isAuthenticated ||
      isSuccess
    ) {
      return;
    }

    setServerError("");
    setCanTrySignIn(false);

    const errors = validateForm();

    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);

      return;
    }

    submittingRef.current = true;

    setIsSubmitting(true);

    try {
      await register({
        full_name:
          formData.fullName.trim(),

        email:
          formData.email
            .trim()
            .toLowerCase(),

        password:
          formData.password,
      });

      // Remove sensitive form data.

      setFormData({
        fullName: "",
        email: "",
        password: "",
        confirmPassword: "",
      });

      setFormErrors({});

      setShowPassword(false);

      setShowConfirmPassword(false);

      setIsSuccess(true);

    } catch (error) {
      const status = error instanceof ApiError ? error.status : null;
      const unconfirmed = status === 408 || status === 0;
      setCanTrySignIn(status === 409 || unconfirmed);
      setServerError(unconfirmed
        ? "We couldn't confirm whether your account was created. Try signing in with these details, or submit the form again."
        : getErrorMessage(error));

    } finally {
      submittingRef.current = false;

      setIsSubmitting(false);
    }
  }


  // ========================================
  // 13. Session Initialization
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
  // 14. Registration Success Screen
  // ========================================

  if (isSuccess) {
    return (
      <section className="flex min-h-[75vh] items-center justify-center bg-linear-to-b from-primary-light to-background px-4 py-16">

        <div className="w-full max-w-md rounded-3xl border border-border bg-white p-8 text-center shadow-lg sm:p-10">

          <div
            role="status"
            aria-live="polite"
          >

            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-100">

              <CheckCircle2
                className="h-10 w-10 text-green-600"
                aria-hidden="true"
              />

            </div>

            <h1 className="text-2xl font-bold text-navy">
              Account created!
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-muted">
              Your SkyBook account has been
              successfully created.
              You can now sign in and start
              exploring flights.
            </p>

            <p className="mt-5 text-xs text-muted">
              Taking you to the sign-in page in {SIGN_IN_DELAY_SECONDS} seconds.
            </p>

          </div>

          <Link
            href="/login"
            className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold transition-colors hover:bg-primary-hover"
            style={{ color: "#ffffff" }}
          >
            Continue to sign in

            <ArrowRight
              className="h-5 w-5"
              aria-hidden="true"
            />
          </Link>

        </div>

      </section>
    );
  }


  // ========================================
  // 15. Register Page Layout
  // ========================================

  return (
    <section className="min-h-[75vh] bg-linear-to-b from-primary-light to-background px-4 py-12 sm:px-6 sm:py-16">

      <div className="mx-auto w-full max-w-lg">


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


        {/* Registration Card */}

        <div className="rounded-3xl border border-border bg-white p-6 shadow-lg sm:p-10">


          {/* Page Header */}

          <div className="mb-8 text-center">

            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light">

              <UserRoundPlus
                className="h-8 w-8 text-primary"
                aria-hidden="true"
              />

            </div>

            <h1 className="text-3xl font-bold tracking-tight text-navy">
              Create your account
            </h1>

            <p className="mt-2 text-sm text-muted">
              Start your journey with SkyBook
            </p>

          </div>


          {/* Server Error */}

          {serverError && (
            <div
              ref={serverErrorRef}
              role="alert"
              tabIndex={-1}
              className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />

              <div className="min-w-0 space-y-2 wrap-break-word">
                <p>{serverError}</p>
                {canTrySignIn && (
                  <Link href="/login" className="font-semibold underline">Go to sign in</Link>
                )}
              </div>
            </div>
          )}


          {/* Registration Form */}

          <form
            onSubmit={handleSubmit}
            noValidate
            aria-busy={isSubmitting}
            className="space-y-5"
          >


            {/* Full Name */}

            <div>

              <label
                htmlFor="fullName"
                className="form-label"
              >
                Full name
              </label>

              <div className="relative">

                <UserRound
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />

                <input
                  ref={fullNameRef}
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="John Smith"
                  maxLength={100}
                  value={formData.fullName}
                  onChange={(event) =>
                    handleChange(
                      "fullName",
                      event.target.value
                    )
                  }
                  disabled={isSubmitting}
                  required
                  aria-invalid={
                    Boolean(formErrors.fullName)
                  }
                  aria-describedby={
                    formErrors.fullName
                      ? "fullName-error"
                      : undefined
                  }
                  className={`w-full rounded-xl border bg-white py-3 pr-4 pl-11 text-base text-navy outline-none transition focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 ${
                    formErrors.fullName
                      ? "border-red-500"
                      : "border-border focus:border-primary"
                  }`}
                />

              </div>

              {formErrors.fullName && (
                <p
                  id="fullName-error"
                  className="form-error"
                  role="alert"
                >
                  {formErrors.fullName}
                </p>
              )}

            </div>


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
                  maxLength={254}
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={(event) =>
                    handleChange(
                      "email",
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
                  autoComplete="new-password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={(event) =>
                    handleChange(
                      "password",
                      event.target.value
                    )
                  }
                  disabled={isSubmitting}
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  maxLength={72}
                  aria-invalid={
                    Boolean(formErrors.password)
                  }
                  aria-describedby={
                    formErrors.password
                      ? "password-error password-requirements"
                      : "password-requirements"
                  }
                  className={`w-full rounded-xl border bg-white py-3 pr-12 pl-11 text-base text-navy outline-none transition focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 ${
                    formErrors.password
                      ? "border-red-500"
                      : "border-border focus:border-primary"
                  }`}
                />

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


              {/* Password Strength */}

              {formData.password && (
                <div className="mt-3">

                  <div
                    className="flex gap-1.5"
                    role="meter"
                    aria-label="Password strength"
                    aria-valuemin={0}
                    aria-valuemax={5}
                    aria-valuenow={
                      passwordStrength.score
                    }
                    aria-valuetext={
                      passwordStrength.label
                    }
                  >
                    {Array.from(
                      { length: 5 },
                      (_, index) => (
                        <div
                          key={index}
                          className={`h-1.5 flex-1 rounded-full transition-colors ${
                            index <
                            passwordStrength.score
                              ? passwordStrength.color
                              : "bg-slate-200"
                          }`}
                        />
                      )
                    )}
                  </div>

                  <p
                    className={`mt-2 text-xs font-medium ${passwordStrength.textColor}`}
                  >
                    {passwordStrength.label}
                  </p>

                </div>
              )}


              {/* Password Recommendations */}

              <div
                id="password-requirements"
                className="mt-3 rounded-xl bg-slate-50 p-3"
              >

                <p className="mb-2 text-xs font-semibold text-navy">
                  Password recommendations
                </p>

                <ul className="space-y-1.5">

                  {passwordRequirements.map(
                    (requirement) => (
                      <li
                        key={requirement.label}
                        className="flex items-center gap-2 text-xs"
                      >

                        {requirement.passed ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0 text-green-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="h-3.5 w-3.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}

                        <span className="sr-only">
                          {requirement.passed
                            ? "Met: "
                            : "Not met: "}
                        </span>

                        <span
                          className={
                            requirement.passed
                              ? "text-green-700"
                              : "text-muted"
                          }
                        >
                          {requirement.label}
                        </span>

                      </li>
                    )
                  )}

                </ul>

              </div>

            </div>


            {/* Confirm Password */}

            <div>

              <label
                htmlFor="confirmPassword"
                className="form-label"
              >
                Confirm password
              </label>

              <div className="relative">

                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />

                <input
                  ref={confirmPasswordRef}
                  id="confirmPassword"
                  name="confirmPassword"
                  type={
                    showConfirmPassword
                      ? "text"
                      : "password"
                  }
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  value={
                    formData.confirmPassword
                  }
                  onChange={(event) =>
                    handleChange(
                      "confirmPassword",
                      event.target.value
                    )
                  }
                  disabled={isSubmitting}
                  required
                  maxLength={72}
                  aria-invalid={
                    Boolean(
                      formErrors.confirmPassword
                    )
                  }
                  aria-describedby={
                    formErrors.confirmPassword
                      ? "confirmPassword-error"
                      : passwordsMatch
                        ? "password-match"
                        : undefined
                  }
                  className={`w-full rounded-xl border bg-white py-3 pr-12 pl-11 text-base text-navy outline-none transition focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 ${
                    formErrors.confirmPassword
                      ? "border-red-500"
                      : passwordsMatch
                        ? "border-green-500"
                        : "border-border focus:border-primary"
                  }`}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(
                      (previous) => !previous
                    )
                  }
                  disabled={isSubmitting}
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirmed password"
                      : "Show confirmed password"
                  }
                  className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-slate-100 hover:text-primary"
                >
                  {showConfirmPassword ? (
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

              {formErrors.confirmPassword && (
                <p
                  id="confirmPassword-error"
                  className="form-error"
                  role="alert"
                >
                  {formErrors.confirmPassword}
                </p>
              )}

              {passwordsMatch && (
                <div
                  id="password-match"
                  className="mt-2 flex items-center gap-1.5 text-xs text-green-700"
                >

                  <CheckCircle2
                    className="h-4 w-4"
                    aria-hidden="true"
                  />

                  Passwords match

                </div>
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

                  Creating account...
                </>
              ) : (
                <>
                  Create account

                  <ArrowRight
                    className="h-5 w-5"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
              {isSubmitting && (
                <p role="status" className="mt-2 text-sm text-muted">
                  Waiting for the server to confirm your account.
                </p>
              )}

          </form>


          {/* Login Link */}

          <div className="mt-7 text-center text-sm text-muted">

            Already have an account?{" "}

            <Link
              href="/login"
              className="font-semibold hover:underline"
              style={{
                color: "var(--primary)",
              }}
            >
              Sign in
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
              project. Please use test account
              information. Flight reservations
              use Duffel test mode. No real
              payments or ticket issuance are
              supported.
            </p>

          </div>

        </div>

      </div>

    </section>
  );
}
