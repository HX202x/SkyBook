
"use client";

import { useState } from "react";

import Link from "next/link";

import { usePathname, useRouter } from "next/navigation";

import {
  Plane,
  House,
  Ticket,
  Users,
  Menu,
  X,
  LogIn,
  UserPlus,
  LogOut,
  Info,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";


// ==========================================
// 1. Navigation Types
// ==========================================

interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
  requiresAuth?: boolean;
}


// ==========================================
// 2. Navigation Configuration
// ==========================================

const navigationItems: NavigationItem[] = [
  {
    label: "Home",
    href: "/",
    icon: House,
  },
  {
    label: "Flights",
    href: "/flights",
    icon: Plane,
  },
  {
    label: "My Bookings",
    href: "/bookings",
    icon: Ticket,
    requiresAuth: true,
  },
  {
    label: "Passengers",
    href: "/passengers",
    icon: Users,
    requiresAuth: true,
  },
];


// ==========================================
// 3. User Avatar Helper
// ==========================================

function getUserInitials(fullName: string): string {
  const names = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (names.length === 0) {
    return "U";
  }

  if (names.length === 1) {
    return Array.from(names[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  return (
    Array.from(names[0])[0] +
    Array.from(names[names.length - 1])[0]
  ).toUpperCase();
}


// ==========================================
// 4. Navbar Component
// ==========================================

export default function Navbar() {
  const pathname = usePathname();

  const router = useRouter();

  const {
    user,
    isAuthenticated,
    isLoading,
    logout,
  } = useAuth();

  const [isMobileMenuOpen, setIsMobileMenuOpen] =
    useState(false);


  // ========================================
  // 5. Authentication State
  // ========================================

  const isSignedIn =
    !isLoading &&
    isAuthenticated &&
    user !== null;

  const visibleNavigationItems =
    navigationItems.filter(
      (item) =>
        !item.requiresAuth || isSignedIn
    );


  // ========================================
  // 6. Navigation Helpers
  // ========================================

  function isActive(href: string): boolean {
    if (href === "/") {
      return pathname === "/";
    }

    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  function closeMobileMenu(): void {
    setIsMobileMenuOpen(false);
  }

  function toggleMobileMenu(): void {
    setIsMobileMenuOpen(
      (previous) => !previous
    );
  }


  // ========================================
  // 7. Logout Handler
  // ========================================

  function handleLogout(): void {
    closeMobileMenu();

    logout();

    router.replace("/login");
  }


  // ========================================
  // 8. Render Navbar
  // ========================================

  return (
    <header
      className="sticky top-0 z-40 border-b border-border bg-white shadow-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          closeMobileMenu();
        }
      }}
    >

      {/* Main Navigation */}

      <div className="container-custom">

        <div className="flex min-h-20 items-center justify-between gap-4">


          {/* Brand Logo */}

          <Link
            href="/"
            onClick={closeMobileMenu}
            aria-label="SkyBook homepage"
            className="flex shrink-0 items-center gap-3"
          >

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">

              <Plane
                className="h-6 w-6"
                aria-hidden="true"
              />

            </div>

            <div>

              <span className="block text-xl font-bold tracking-tight text-navy">
                SkyBook
              </span>

              <span className="hidden text-xs text-muted sm:block">
                Your journey starts here
              </span>

            </div>

          </Link>


          {/* Desktop Navigation */}

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 lg:flex"
          >

            {visibleNavigationItems.map((item) => {
              const Icon = item.icon;

              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={
                    active ? "page" : undefined
                  }
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary-light"
                      : "hover:bg-slate-100"
                  }`}
                  style={{
                    color: active
                      ? "var(--primary)"
                      : "var(--muted)",
                  }}
                >

                  <Icon
                    className="h-4 w-4"
                    aria-hidden="true"
                  />

                  {item.label}

                </Link>
              );
            })}

          </nav>


          {/* Desktop Authentication */}

          <div className="hidden shrink-0 items-center gap-3 lg:flex">

            {isLoading ? (

              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 text-sm text-muted"
              >

                <LoaderCircle
                  className="h-5 w-5 animate-spin text-primary"
                  aria-hidden="true"
                />

                <span>Checking session...</span>

              </div>

            ) : isSignedIn && user ? (

              <>

                {/* User Profile */}

                <div className="flex items-center gap-2 border-l border-border pl-3">

                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light text-sm font-bold text-primary"
                    aria-hidden="true"
                  >
                    {getUserInitials(user.full_name)}
                  </div>

                  <div className="min-w-0 max-w-32">

                    <p
                      className="truncate text-sm font-semibold text-navy"
                      title={user.full_name}
                    >
                      {user.full_name}
                    </p>

                    <p className="text-xs text-muted">
                      Signed in
                    </p>

                  </div>

                </div>


                {/* Logout Button */}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-red-200 px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                >

                  <LogOut
                    className="h-4 w-4"
                    aria-hidden="true"
                  />

                  Logout

                </button>

              </>

            ) : (

              <>

                {/* Login Link */}

                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-primary-light"
                  style={{
                    color: "var(--primary)",
                  }}
                >

                  <LogIn
                    className="h-4 w-4"
                    aria-hidden="true"
                  />

                  Login

                </Link>


                {/* Register Link */}

                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-primary-hover"
                  style={{
                    color: "#ffffff",
                  }}
                >

                  <UserPlus
                    className="h-4 w-4"
                    aria-hidden="true"
                  />

                  Register

                </Link>

              </>

            )}

          </div>


          {/* Mobile Header Controls */}

          <div className="flex items-center gap-3 lg:hidden">

            {isLoading && (

              <LoaderCircle
                className="h-5 w-5 animate-spin text-primary"
                aria-hidden="true"
              />

            )}

            {isSignedIn && user && (

              <div
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-light text-sm font-bold text-primary"
                aria-label={`Signed in as ${user.full_name}`}
              >
                {getUserInitials(user.full_name)}
              </div>

            )}

            <button
              type="button"
              onClick={toggleMobileMenu}
              aria-label={
                isMobileMenuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-border text-navy transition-colors hover:bg-slate-100"
            >

              {isMobileMenuOpen ? (

                <X
                  className="h-6 w-6"
                  aria-hidden="true"
                />

              ) : (

                <Menu
                  className="h-6 w-6"
                  aria-hidden="true"
                />

              )}

            </button>

          </div>

        </div>

      </div>


      {/* Mobile Navigation Panel */}

      <div
        id="mobile-navigation"
        hidden={!isMobileMenuOpen}
        className="max-h-[70vh] overflow-y-auto border-t border-border bg-white lg:hidden"
      >

        <div className="container-custom space-y-4 py-4">


          {/* Mobile User Profile */}

          {isSignedIn && user && (

            <div className="flex items-center gap-3 rounded-xl bg-primary-light p-4">

              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-white"
                aria-hidden="true"
              >
                {getUserInitials(user.full_name)}
              </div>

              <div className="min-w-0">

                <p className="break-words font-semibold text-navy">
                  {user.full_name}
                </p>

                <p className="break-all text-sm text-muted">
                  {user.email}
                </p>

              </div>

            </div>

          )}


          {/* Mobile Navigation Links */}

          <nav
            aria-label="Mobile navigation"
            className="space-y-1"
          >

            {visibleNavigationItems.map((item) => {
              const Icon = item.icon;

              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMobileMenu}
                  aria-current={
                    active ? "page" : undefined
                  }
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary-light"
                      : "hover:bg-slate-100"
                  }`}
                  style={{
                    color: active
                      ? "var(--primary)"
                      : "var(--navy)",
                  }}
                >

                  <Icon
                    className="h-5 w-5"
                    aria-hidden="true"
                  />

                  {item.label}

                </Link>
              );
            })}

          </nav>


          {/* Mobile Authentication */}

          <div className="space-y-3 border-t border-border pt-4">

            {isLoading ? (

              <div
                role="status"
                className="flex items-center justify-center gap-2 py-3 text-sm text-muted"
              >

                <LoaderCircle
                  className="h-5 w-5 animate-spin text-primary"
                  aria-hidden="true"
                />

                Checking session...

              </div>

            ) : isSignedIn ? (

              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-600 transition-colors hover:bg-red-100"
              >

                <LogOut
                  className="h-5 w-5"
                  aria-hidden="true"
                />

                Logout

              </button>

            ) : (

              <>

                <Link
                  href="/login"
                  onClick={closeMobileMenu}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-primary px-4 py-3 font-semibold transition-colors hover:bg-primary-light"
                  style={{
                    color: "var(--primary)",
                  }}
                >

                  <LogIn
                    className="h-5 w-5"
                    aria-hidden="true"
                  />

                  Login

                </Link>

                <Link
                  href="/register"
                  onClick={closeMobileMenu}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold transition-colors hover:bg-primary-hover"
                  style={{
                    color: "#ffffff",
                  }}
                >

                  <UserPlus
                    className="h-5 w-5"
                    aria-hidden="true"
                  />

                  Register

                </Link>

              </>

            )}

          </div>

        </div>

      </div>


      {/* Demo Environment Banner */}

      <div className="border-t border-blue-100 bg-primary-light">

        <div className="container-custom flex items-center justify-center gap-2 py-2">

          <Info
            className="h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />

          <p className="text-center text-xs leading-relaxed text-primary">

            Demo environment · Duffel test mode ·
            No real payments or ticket issuance

          </p>

        </div>

      </div>

    </header>
  );
}
