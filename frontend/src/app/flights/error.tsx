"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function FlightError({ reset }: Props) {
  return (
    <div className="container-custom flex min-h-[60vh] items-center justify-center py-12">
      <section
        role="alert"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50">
          <AlertTriangle size={32} className="text-amber-600" />
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Something went wrong
        </h1>

        <p className="mt-3 text-sm text-slate-500">
          We could not load the flight search page.
          Please try again or return to the homepage.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="btn-primary flex items-center gap-2"
          >
            <RefreshCw size={16} />
            Try again
          </button>

          <Link
            href="/"
            className="btn-secondary flex items-center gap-2"
          >
            <Home size={16} />
            Back to home
          </Link>
        </div>
      </section>
    </div>
  );
}