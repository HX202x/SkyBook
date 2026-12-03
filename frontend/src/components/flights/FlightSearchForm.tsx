"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeftRight, Search, LoaderCircle } from "lucide-react";
import { getErrorMessage } from "@/lib/api";
import {
  normalizeFlightSearchRequest,
  validateFlightSearchRequest,
} from "@/lib/flights";
import type { CabinClass, FlightSearchRequest, TripType } from "@/types";

interface Props {
  initialValues?: FlightSearchRequest;
  isLoading?: boolean;
  onSearch: (request: FlightSearchRequest) => void;
}

const AIRPORTS = [
  ["FRA", "Frankfurt"],
  ["MUC", "Munich"],
  ["BER", "Berlin"],
  ["DUS", "Dusseldorf"],
  ["CGN", "Cologne"],
  ["HAM", "Hamburg"],
  ["LHR", "London Heathrow"],
  ["LGW", "London Gatwick"],
  ["CDG", "Paris"],
  ["AMS", "Amsterdam"],
  ["MAD", "Madrid"],
  ["BCN", "Barcelona"],
  ["FCO", "Rome"],
  ["ZRH", "Zurich"],
  ["VIE", "Vienna"],
  ["JFK", "New York"],
  ["DXB", "Dubai"],
  ["SIN", "Singapore"],
];

export default function FlightSearchForm({
  initialValues,
  isLoading = false,
  onSearch,
}: Props) {
  const [tripType, setTripType] = useState<TripType>(
    initialValues?.return_date ? "round-trip" : "one-way"
  );
  const [origin, setOrigin] = useState(initialValues?.origin || "");
  const [destination, setDestination] = useState(
    initialValues?.destination || ""
  );
  const [departure, setDeparture] = useState(
    initialValues?.departure_date || ""
  );
  const [returnDate, setReturnDate] = useState(
    initialValues?.return_date || ""
  );
  const [adults, setAdults] = useState(initialValues?.adults || 1);
  const [cabin, setCabin] = useState<CabinClass>(
    initialValues?.cabin_class || "economy"
  );
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      if (tripType === "round-trip" && !returnDate) {
        throw new Error("Please select a return date.");
      }

      const request = normalizeFlightSearchRequest({
        origin,
        destination,
        departure_date: departure,
        return_date: tripType === "round-trip" ? returnDate : null,
        adults,
        cabin_class: cabin,
      });

      validateFlightSearchRequest(request);
      onSearch(request);
    } catch (err) {
      setError(err instanceof Error ? err.message : getErrorMessage(err));
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 className="mb-4 text-xl font-bold text-slate-900">
        Find your next flight
      </h2>

      <fieldset disabled={isLoading} className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {(["round-trip", "one-way"] as const).map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={tripType === type}
              onClick={() => setTripType(type)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${
                tripType === type
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {type === "round-trip" ? "Round trip" : "One way"}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
          <label className="block">
            <span className="form-label">From</span>
            <input
              className="form-input w-full"
              list="skybook-airports"
              placeholder="FRA"
              maxLength={3}
              value={origin}
              onChange={(e) => setOrigin(e.target.value.toUpperCase())}
              required
            />
          </label>

          <button
            type="button"
            aria-label="Swap airports"
            onClick={() => {
              setOrigin(destination);
              setDestination(origin);
            }}
            className="rounded-lg border border-slate-200 p-3"
          >
            <ArrowLeftRight size={18} />
          </button>

          <label className="block">
            <span className="form-label">To</span>
            <input
              className="form-input w-full"
              list="skybook-airports"
              placeholder="LHR"
              maxLength={3}
              value={destination}
              onChange={(e) => setDestination(e.target.value.toUpperCase())}
              required
            />
          </label>
        </div>

        <datalist id="skybook-airports">
          {AIRPORTS.map(([code, city]) => (
            <option key={code} value={code}>{city}</option>
          ))}
        </datalist>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            <span className="form-label">Departure</span>
            <input
              type="date"
              className="form-input w-full"
              value={departure}
              onChange={(e) => {
                const value = e.target.value;
                setDeparture(value);
                if (returnDate && returnDate < value) setReturnDate("");
              }}
              required
            />
          </label>

          {tripType === "round-trip" && (
            <label>
              <span className="form-label">Return</span>
              <input
                type="date"
                className="form-input w-full"
                min={departure || undefined}
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                required
              />
            </label>
          )}

          <label>
            <span className="form-label">Travellers</span>
            <select
              className="form-input w-full"
              value={adults}
              onChange={(e) => setAdults(Number(e.target.value))}
            >
              {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "adult" : "adults"}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="form-label">Cabin class</span>
            <select
              className="form-input w-full"
              value={cabin}
              onChange={(e) => setCabin(e.target.value as CabinClass)}
            >
              <option value="economy">Economy</option>
              <option value="premium_economy">Premium economy</option>
              <option value="business">Business</option>
              <option value="first">First class</option>
            </select>
          </label>
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn-primary flex w-full items-center justify-center gap-2 disabled:opacity-60 sm:w-auto"
        >
          {isLoading ? (
            <LoaderCircle size={18} className="animate-spin" />
          ) : (
            <Search size={18} />
          )}
          {isLoading ? "Searching flights..." : "Search flights"}
        </button>
      </fieldset>
    </form>
  );
}