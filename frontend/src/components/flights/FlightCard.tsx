"use client";

import Link from "next/link";
import { Plane, ArrowRight, Clock, Info } from "lucide-react";
import type { FlightOffer, FlightSlice } from "@/types";
import {
  formatPrice,
  formatFlightTime,
  formatFlightDate,
  formatDuration,
  getSliceStops,
  formatStops,
  getArrivalDayOffset,
} from "@/lib/flight-utils";

interface Props {
  offer: FlightOffer;
  isExpired?: boolean;
  showDetailsLink?: boolean;
}

function FlightSliceRow({ slice }: { slice: FlightSlice }) {
  const first = slice.segments[0];
  const last = slice.segments[slice.segments.length - 1];

  if (!first || !last) {
    return <p className="text-sm text-slate-500">Itinerary unavailable.</p>;
  }

  const stops = getSliceStops(slice);
  const dayOffset = getArrivalDayOffset(
    first.departing_at,
    last.arriving_at
  );

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-slate-500">
        {formatFlightDate(first.departing_at)}
      </p>

      <div className="grid grid-cols-[1fr_1.2fr_1fr] items-center gap-2">
        <div>
          <p className="text-xl font-bold text-slate-900 sm:text-2xl">
            {formatFlightTime(first.departing_at)}
          </p>
          <p className="font-semibold">{first.origin.iata_code}</p>
          <p className="text-xs text-slate-500">
            {first.origin.city_name || first.origin.name}
          </p>
        </div>

        <div className="text-center">
          <p className="text-xs text-slate-500">
            {formatDuration(slice.duration)}
          </p>

          <div className="my-2 flex items-center gap-1">
            <div className="h-px flex-1 bg-slate-300" />
            <Plane size={16} className="text-blue-600" />
            <div className="h-px flex-1 bg-slate-300" />
          </div>

          <p className={`text-xs font-medium ${
            stops === 0 ? "text-green-700" : "text-slate-600"
          }`}>
            {formatStops(stops)}
          </p>

          {stops > 0 && (
            <p className="text-xs text-slate-400">
              {slice.segments.slice(0, -1).map(
                (segment) => segment.destination.iata_code
              ).join(", ")}
            </p>
          )}
        </div>

        <div className="text-right">
          <p className="text-xl font-bold text-slate-900 sm:text-2xl">
            {formatFlightTime(last.arriving_at)}
            {dayOffset !== 0 && (
              <sup className="ml-1 text-xs text-blue-600">
                {dayOffset > 0 ? "+" : ""}{dayOffset}
              </sup>
            )}
          </p>
          <p className="font-semibold">{last.destination.iata_code}</p>
          <p className="text-xs text-slate-500">
            {last.destination.city_name || last.destination.name}
          </p>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        {slice.segments.map((segment) =>
          `${segment.marketing_carrier?.iata_code || ""}${segment.marketing_carrier_flight_number || ""}`
        ).filter(Boolean).join(" / ")}
      </p>
    </div>
  );
}

export default function FlightCard({
  offer,
  isExpired = false,
  showDetailsLink = true,
}: Props) {
  const supportsHold =
    offer.payment_requirements?.requires_instant_payment === false;

  const canSelect =
    !isExpired &&
    offer.partial !== true &&
    offer.slices.length > 0 &&
    offer.slices.every((slice) => slice.segments.length > 0);

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <Plane size={22} />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">
              {offer.owner.name}
            </h3>
            <p className="text-xs text-slate-500">
              {offer.slices.length === 2
                ? "Round trip"
                : offer.slices.length === 1
                  ? "One way"
                  : "Multi-city"}
              {" - "}{offer.passengers.length} traveller(s)
            </p>
          </div>
        </div>

        {supportsHold && !isExpired && (
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
            Demo-bookable
          </span>
        )}
      </div>

      <div className="grid lg:grid-cols-[1fr_210px]">
        <div className="divide-y divide-slate-100 px-5">
          {offer.slices.map((slice, index) => (
            <div key={slice.id || index} className="py-5">
              <FlightSliceRow slice={slice} />
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-center border-t border-slate-100 bg-slate-50 p-5 lg:border-l lg:border-t-0">
          <p className="text-xs text-slate-500">Total for all travellers</p>
          <p className="my-2 text-2xl font-bold text-slate-900">
            {formatPrice(offer.total_amount, offer.total_currency)}
          </p>

          {showDetailsLink && (canSelect ? (
            <Link
              href={`/flights/${encodeURIComponent(offer.id)}`}
              className="btn-primary flex items-center justify-center gap-2"
              style={{ color: "white" }}
            >
              View details <ArrowRight size={16} />
            </Link>
          ) : (
            <button
              disabled
              className="rounded-lg bg-slate-200 p-3 text-sm text-slate-500"
            >
              Unavailable
            </button>
          ))}

          {isExpired && (
            <p className="mt-3 flex items-center gap-1 text-xs text-red-600">
              <Clock size={14} /> Offer expired
            </p>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
        <Info size={15} className="shrink-0" />
        {supportsHold
          ? "Eligible for a test reservation, subject to availability."
          : "Instant payment required or hold unavailable. Demo booking is not supported."}
      </div>
    </article>
  );
}
