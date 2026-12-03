"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  Plane,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  Search,
} from "lucide-react";

import FlightSearchForm from "@/components/flights/FlightSearchForm";
import FlightResults from "@/components/flights/FlightResults";
import FlightSkeleton from "@/components/flights/FlightSkeleton";

import {
  searchFlights,
  getAvailableFlightOffers,
  normalizeFlightSearchRequest,
  validateFlightSearchRequest,
} from "@/lib/flights";

import { getErrorMessage } from "@/lib/api";
import { formatFlightDate } from "@/lib/flight-utils";

import type {
  CabinClass,
  FlightOffer,
  FlightSearchRequest,
} from "@/types";

type SearchState =
  | {
      status: "success";
      key: string;
      offers: FlightOffer[];
    }
  | {
      status: "error";
      key: string;
      message: string;
    };

function parseSearchQuery(query: string): FlightSearchRequest | null {
  const params = new URLSearchParams(query);

  if (
    !params.has("origin") &&
    !params.has("destination") &&
    !params.has("departure_date")
  ) {
    return null;
  }

  return normalizeFlightSearchRequest({
    origin: params.get("origin") || "",
    destination: params.get("destination") || "",
    departure_date: params.get("departure_date") || "",
    return_date: params.get("return_date") || null,
    adults: Number(params.get("adults") ?? "1"),
    cabin_class: (
      params.get("cabin_class") || "economy"
    ) as CabinClass,
  });
}

function createSearchQuery(request: FlightSearchRequest): string {
  const params = new URLSearchParams();

  params.set("origin", request.origin);
  params.set("destination", request.destination);
  params.set("departure_date", request.departure_date);
  params.set("adults", String(request.adults));
  params.set("cabin_class", request.cabin_class);

  if (request.return_date) {
    params.set("return_date", request.return_date);
  }

  return params.toString();
}

function FlightsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SearchState | null>(null);

  const request = useMemo(() => parseSearchQuery(query), [query]);

  const searchKey = `${query}:${attempt}`;

  const currentResult =
    result?.key === searchKey ? result : null;

  const isLoading =
    request !== null && currentResult === null;

  useEffect(() => {
    if (!request) return;

    const controller = new AbortController();
    let active = true;

    async function runSearch(searchRequest: FlightSearchRequest) {
      try {
        validateFlightSearchRequest(searchRequest);

        const response = await searchFlights(
          searchRequest,
          controller.signal
        );

        if (!active || controller.signal.aborted) return;

        setResult({
          status: "success",
          key: searchKey,
          offers: getAvailableFlightOffers(response.data.offers),
        });
      } catch (error) {
        if (!active || controller.signal.aborted) return;

        setResult({
          status: "error",
          key: searchKey,
          message: getErrorMessage(error),
        });
      }
    }

    // Defer execution so development-mode effect cleanup
    // can cancel the first invocation before a request is sent.
    const timer = window.setTimeout(() => {
      void runSearch(request);
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [request, searchKey]);

  function handleSearch(values: FlightSearchRequest) {
    const normalized = normalizeFlightSearchRequest(values);
    const nextQuery = createSearchQuery(normalized);

    if (nextQuery === query) {
      setAttempt((previous) => previous + 1);
    } else {
      router.push(`/flights?${nextQuery}`);
    }
  }

  function refreshSearch() {
    setAttempt((previous) => previous + 1);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="bg-slate-900 py-10 text-white">
        <div className="container-custom">
          <nav
            aria-label="Breadcrumb"
            className="mb-5 flex items-center gap-2 text-sm text-slate-300"
          >
            <Link href="/">Home</Link>
            <ChevronRight size={14} />
            <span aria-current="page">Flights</span>
          </nav>

          <div className="flex items-center gap-3">
            <Plane size={32} className="text-blue-400" />

            <h1 className="text-3xl font-bold sm:text-4xl">
              {request?.origin && request?.destination
                ? `${request.origin} to ${request.destination}`
                : "Search flights"}
            </h1>
          </div>

          <p className="mt-3 text-sm text-slate-300">
            {request?.departure_date
              ? `${formatFlightDate(request.departure_date)}${
                  request.return_date
                    ? ` - ${formatFlightDate(request.return_date)}`
                    : ""
                } | ${request.adults} adult(s) | ${request.cabin_class.replaceAll("_", " ")}`
              : "Compare available flights and find your next journey."}
          </p>
        </div>
      </section>

      <div className="container-custom space-y-6 py-6 sm:py-8">
        <FlightSearchForm
          key={query}
          initialValues={request ?? undefined}
          isLoading={isLoading}
          onSearch={handleSearch}
        />

        {!request && (
          <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <Search size={40} className="mx-auto mb-4 text-blue-500" />

            <h2 className="text-xl font-bold text-slate-900">
              Where would you like to go?
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Enter your departure airport, destination and travel dates
              to search for available flights.
            </p>
          </section>
        )}

        {isLoading && <FlightSkeleton />}

        {currentResult?.status === "error" && (
          <section
            role="alert"
            className="rounded-2xl border border-red-200 bg-white p-6"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                size={24}
                className="shrink-0 text-red-600"
              />

              <div>
                <h2 className="font-bold text-slate-900">
                  Unable to search flights
                </h2>

                <p className="mt-2 text-sm text-slate-600">
                  {currentResult.message}
                </p>

                <button
                  type="button"
                  onClick={refreshSearch}
                  className="btn-primary mt-4 flex items-center gap-2"
                >
                  <RefreshCw size={16} />
                  Try again
                </button>
              </div>
            </div>
          </section>
        )}

        {currentResult?.status === "success" && (
          <FlightResults
            key={searchKey}
            offers={currentResult.offers}
            onRefresh={refreshSearch}
          />
        )}
      </div>
    </div>
  );
}

export default function FlightsPage() {
  return (
    <Suspense
      fallback={
        <div className="container-custom py-10">
          <FlightSkeleton />
        </div>
      }
    >
      <FlightsPageContent />
    </Suspense>
  );
}