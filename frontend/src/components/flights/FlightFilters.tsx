"use client";

import { SlidersHorizontal, RotateCcw } from "lucide-react";
import type { FlightOffer } from "@/types";
import {
  DEFAULT_FLIGHT_FILTERS,
  getAirlineOptions,
  getPriceRange,
  formatPrice,
  type FlightFilterState,
  type StopFilter,
} from "@/lib/flight-utils";

interface Props {
  offers: FlightOffer[];
  filters: FlightFilterState;
  onChange: (filters: FlightFilterState) => void;
}

const STOPS: { value: StopFilter; label: string }[] = [
  { value: "all", label: "Any number of stops" },
  { value: "direct", label: "Direct only" },
  { value: "one-stop", label: "1 stop" },
  { value: "two-plus", label: "2 or more stops" },
];

export default function FlightFilters({
  offers,
  filters,
  onChange,
}: Props) {
  const airlines = getAirlineOptions(offers);
  const price = getPriceRange(offers);

  function toggleAirline(code: string) {
    const selected = filters.airlines.includes(code)
      ? filters.airlines.filter((item) => item !== code)
      : [...filters.airlines, code];

    onChange({ ...filters, airlines: selected });
  }

  return (
    <aside className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-slate-900">
          <SlidersHorizontal size={18} />
          Filters
        </h2>

        <button
          type="button"
          onClick={() => onChange({
            ...DEFAULT_FLIGHT_FILTERS,
            airlines: [],
          })}
          className="flex items-center gap-1 text-xs font-medium text-blue-600"
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-3 text-sm font-semibold">Stops</legend>

        {STOPS.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="flight-stops"
              checked={filters.stops === option.value}
              onChange={() => onChange({
                ...filters,
                stops: option.value,
              })}
              className="accent-blue-600"
            />
            {option.label}
          </label>
        ))}
      </fieldset>

      <div className="border-t border-slate-100 pt-5">
        <h3 className="mb-3 text-sm font-semibold">Maximum price</h3>

        {price.currency ? (
          <>
            <p className="mb-2 text-sm font-semibold text-blue-600">
              {formatPrice(
                filters.maxPrice ?? price.max,
                price.currency
              )}
            </p>

            <input
              type="range"
              aria-label="Maximum flight price"
              min={price.min}
              max={price.max}
              step={1}
              value={filters.maxPrice ?? price.max}
              disabled={price.min === price.max}
              onChange={(e) => onChange({
                ...filters,
                maxPrice: Number(e.target.value),
              })}
              className="w-full accent-blue-600"
            />

            <div className="flex justify-between gap-2 text-xs text-slate-500">
              <span>{formatPrice(price.min, price.currency)}</span>
              <span>{formatPrice(price.max, price.currency)}</span>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-500">
            Price filtering requires offers in a single currency.
          </p>
        )}
      </div>

      <fieldset className="space-y-3 border-t border-slate-100 pt-5">
        <legend className="mb-3 text-sm font-semibold">Airlines</legend>

        <p className="text-xs text-slate-500">
          No selection includes all airlines.
        </p>

        {airlines.map((airline) => (
          <label key={airline.code} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={filters.airlines.includes(airline.code)}
              onChange={() => toggleAirline(airline.code)}
              className="accent-blue-600"
            />
            <span className="flex-1">{airline.name}</span>
            <span className="text-xs text-slate-400">
              {airline.count}
            </span>
          </label>
        ))}

        {!airlines.length && (
          <p className="text-xs text-slate-500">No airlines available.</p>
        )}
      </fieldset>

      <div className="border-t border-slate-100 pt-5">
        <h3 className="mb-3 text-sm font-semibold">Booking options</h3>

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={filters.holdOnly}
            onChange={(e) => onChange({
              ...filters,
              holdOnly: e.target.checked,
            })}
            className="mt-1 accent-blue-600"
          />
          <span>Demo-bookable offers only</span>
        </label>

        <p className="mt-2 text-xs text-slate-500">
          Show offers that support reservations without instant payment.
        </p>
      </div>
    </aside>
  );
}