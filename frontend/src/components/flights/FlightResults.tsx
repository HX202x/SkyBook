"use client";

import { useState, useMemo, useEffect } from "react";
import { SearchX, RefreshCw, Info } from "lucide-react";

import FlightCard from "@/components/flights/FlightCard";
import FlightFilters from "@/components/flights/FlightFilters";
import FlightSort from "@/components/flights/FlightSort";

import {
  DEFAULT_FLIGHT_FILTERS,
  filterFlightOffers,
  sortFlightOffers,
  getPriceRange,
  type FlightFilterState,
  type FlightSortOption,
} from "@/lib/flight-utils";

import type { FlightOffer } from "@/types";

interface Props {
  offers: FlightOffer[];
  onRefresh: () => void;
}

const PAGE_SIZE = 20;

export default function FlightResults({
  offers,
  onRefresh,
}: Props) {
  const [filters, setFilters] = useState<FlightFilterState>({
    ...DEFAULT_FLIGHT_FILTERS,
    airlines: [],
  });

  const [sort, setSort] = useState<FlightSortOption>("price-asc");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const availableOffers = useMemo(() => {
    return offers.filter((offer) => {
      const expiresAt = Date.parse(offer.expires_at);

      return (
        offer.partial !== true &&
        Number.isFinite(expiresAt) &&
        (currentTime === null || expiresAt > currentTime)
      );
    });
  }, [offers, currentTime]);

  const priceSortingEnabled =
    getPriceRange(availableOffers).currency !== null;

  const effectiveSort: FlightSortOption =
    !priceSortingEnabled &&
    (sort === "price-asc" || sort === "price-desc")
      ? "duration-asc"
      : sort;

  const results = useMemo(() => {
    return sortFlightOffers(
      filterFlightOffers(availableOffers, filters),
      effectiveSort
    );
  }, [availableOffers, filters, effectiveSort]);

  function resetFilters() {
    setFilters({
      ...DEFAULT_FLIGHT_FILTERS,
      airlines: [],
    });
    setVisibleCount(PAGE_SIZE);
  }

  if (!availableOffers.length) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <SearchX size={44} className="mx-auto mb-4 text-slate-400" />

        <h2 className="text-xl font-bold text-slate-900">
          No available flights
        </h2>

        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          {offers.length
            ? "The available offers have expired. Search again to retrieve updated prices."
            : "No flights were found for this search. Try different airports, dates or cabin classes."}
        </p>

        <button
          type="button"
          onClick={onRefresh}
          className="btn-primary mx-auto mt-5 flex items-center justify-center gap-2"
        >
          <RefreshCw size={16} />
          Search again
        </button>
      </section>
    );
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <FlightFilters
        offers={availableOffers}
        filters={filters}
        onChange={(nextFilters) => {
          setFilters(nextFilters);
          setVisibleCount(PAGE_SIZE);
        }}
      />

      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
          <div aria-live="polite">
            <h2 className="text-lg font-bold text-slate-900">
              {results.length} flight {results.length === 1 ? "offer" : "offers"}
            </h2>

            <p className="text-xs text-slate-500">
              Showing {results.length} of {availableOffers.length} available offers
            </p>
          </div>

          <FlightSort
            value={effectiveSort}
            priceSortingEnabled={priceSortingEnabled}
            onChange={(nextSort) => {
              setSort(nextSort);
              setVisibleCount(PAGE_SIZE);
            }}
          />
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">
          <Info size={16} className="shrink-0" />
          <p>
            Prices are subject to availability and may change before
            booking. Only eligible hold offers support demo reservations.
            No real payments or tickets are issued.
          </p>
        </div>

        {!results.length ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <SearchX size={36} className="mx-auto mb-3 text-slate-400" />

            <h3 className="font-bold text-slate-900">
              No matching flights
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Try changing or resetting your filters.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="btn-secondary mt-4"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            {results.slice(0, visibleCount).map((offer) => (
              <FlightCard key={offer.id} offer={offer} />
            ))}

            {visibleCount < results.length && (
              <div className="py-4 text-center">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    setVisibleCount((previous) => previous + PAGE_SIZE)
                  }
                >
                  Show more flights
                </button>

                <p className="mt-2 text-xs text-slate-500">
                  Showing {Math.min(visibleCount, results.length)} of{" "}
                  {results.length}
                </p>
              </div>
            )}
          </>
        )}

        <button
          type="button"
          onClick={onRefresh}
          className="flex items-center gap-2 text-sm font-medium text-blue-600 hover:underline"
        >
          <RefreshCw size={15} />
          Refresh flight offers
        </button>
      </section>
    </div>
  );
}