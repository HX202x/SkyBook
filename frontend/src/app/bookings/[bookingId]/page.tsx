"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import api, { ApiError } from "@/lib/api";
import { formatDuration, formatFlightDate, formatFlightTime, formatPrice } from "@/lib/flight-utils";
import type { Booking, FlightSlice, Payment, PaymentListResponse } from "@/types";

function BookingItinerary({ slices }: { slices: FlightSlice[] }) {
  return (
    <ul className="divide-y divide-slate-200">
      {slices.flatMap((slice) => slice.segments).map((segment) => {
        const flightNumber = segment.marketing_carrier?.iata_code && segment.marketing_carrier_flight_number
          ? `${segment.marketing_carrier.iata_code}${segment.marketing_carrier_flight_number}`
          : null;

        return (
          <li key={segment.id} className="space-y-2 py-3 text-sm">
            {(flightNumber || segment.duration) && (
              <p className="flex flex-wrap gap-x-3 text-slate-600">
                {flightNumber && <span className="font-semibold">{flightNumber}</span>}
                {segment.duration && <span>Flight time {formatDuration(segment.duration)}</span>}
              </p>
            )}
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="font-semibold">Departure · {segment.origin.iata_code}</dt>
                <dd>{formatFlightDate(segment.departing_at)} · {formatFlightTime(segment.departing_at)}</dd>
                <dd className="text-slate-600">
                  Local time{segment.origin.time_zone && ` · ${segment.origin.time_zone.replaceAll("_", " ")}`}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Arrival · {segment.destination.iata_code}</dt>
                <dd>{formatFlightDate(segment.arriving_at)} · {formatFlightTime(segment.arriving_at)}</dd>
                <dd className="text-slate-600">
                  Local time{segment.destination.time_zone && ` · ${segment.destination.time_zone.replaceAll("_", " ")}`}
                </dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function BookingDetails({ id }: { id: string }) {
  const [booking, setBooking] = useState<Booking>();
  const [payments, setPayments] = useState<Payment[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"payment" | "tickets" | null>(null);
  const endpoint = `/api/v1/bookings/${encodeURIComponent(id)}`;
  const paid = payments?.some(({ status }) => status === "succeeded");
  const issuance = booking?.mock_ticket_issuance;

  useEffect(() => {
    const controller = new AbortController();
    const options = { authenticated: true, signal: controller.signal };
    Promise.all([
      api.get<Booking>(endpoint, options),
      api.get<PaymentListResponse>(`/api/v1/payments?booking_id=${encodeURIComponent(id)}`, options),
    ]).then(([booking, payments]) => {
      setBooking(booking);
      setPayments(payments.items);
    }).catch((error: Error) => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [id, endpoint]);

  async function pay() {
    if (!booking || busy) return;
    setBusy("payment");
    setError("");
    try {
      const payment = await api.post<Payment>(
        "/api/v1/payments",
        {
          booking_id: booking.id,
          expected_amount: booking.total_amount,
          expected_currency: booking.currency,
        },
        { authenticated: true }
      );
      setPayments((current) => [payment, ...(current ?? [])]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const detail = error.detail;
        if (
          detail && typeof detail === "object" &&
          "code" in detail && detail.code === "duffel_price_changed" &&
          "total_amount" in detail && typeof detail.total_amount === "string" &&
          "currency" in detail && typeof detail.currency === "string"
        ) {
          setBooking({ ...booking, total_amount: detail.total_amount, currency: detail.currency });
        }
      }
      setError(error instanceof Error ? error.message : "Could not complete the mock payment.");
    } finally {
      setBusy(null);
    }
  }

  async function issueTickets() {
    if (!booking || busy) return;
    setBusy("tickets");
    setError("");
    try {
      setBooking(await api.post<Booking>(`${endpoint}/mock-tickets`, {}, { authenticated: true }));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not issue mock tickets.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="container-custom max-w-4xl space-y-5 py-8">
      <Link href="/bookings">Back to My Bookings</Link>
      <h1 className="text-3xl font-bold">Booking details</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {!booking && !error && <p role="status">Loading booking…</p>}
      {booking && (
        <>
          <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-semibold">{booking.booking_reference}</h2>
            <p className="capitalize">{booking.status} · {formatPrice(booking.total_amount, booking.currency)}</p>
            {booking.airline_reference && <p>Airline reference {booking.airline_reference}</p>}
            {booking.status === "unknown" && <p>The provider result is awaiting verification.</p>}
            {booking.status === "failed" && (
              <p>
                The reservation could not be completed. Please try another flight.{" "}
                <Link href="/flights">Search flights</Link>
              </p>
            )}
            <ul aria-label="Travellers">
              {booking.passenger_details.map((person, index) => (
                <li key={person.id ?? index}>{person.given_name} {person.family_name}</li>
              ))}
            </ul>
          </section>
          {!!booking.flight_details.slices?.length && (
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-xl font-semibold">Itinerary</h2>
              <BookingItinerary slices={booking.flight_details.slices} />
            </section>
          )}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-semibold">Mock payment</h2>
            <p>Demo payments do not charge a card.</p>
            {booking.status === "held" && payments && !paid && (
              <button className="btn-primary" type="button" disabled={busy !== null} onClick={() => void pay()}>
                {busy === "payment" ? "Processing…" : "Pay in demo"}
              </button>
            )}
            {payments?.map((payment) => (
              <p key={payment.id} role="status">
                {payment.payment_reference} · {payment.status} · {formatPrice(payment.amount, payment.currency)}
                {payment.failure_reason && ` · ${payment.failure_reason}`}
              </p>
            ))}
          </section>
          {(paid || issuance) && (
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-xl font-semibold">Demo e-tickets</h2>
              <p>For demonstration only. These tickets cannot be used for travel.</p>
              {issuance ? (
                <ul className="space-y-4" aria-label="Issued demo tickets">
                  {issuance.tickets.map((ticket) => (
                    <li key={ticket.ticket_number}>
                      <article className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-white sm:px-5">
                          <h3 className="font-semibold">SkyBook demo e-ticket</h3>
                          <span className="text-sm text-slate-200">Issued {formatFlightDate(issuance.issued_at)}</span>
                        </div>
                        <dl className="grid gap-3 p-4 text-sm sm:grid-cols-2 sm:p-5">
                          <div>
                            <dt className="text-slate-600">Traveller</dt>
                            <dd className="font-semibold">{ticket.passenger_name}</dd>
                          </div>
                          <div>
                            <dt className="text-slate-600">Ticket number</dt>
                            <dd className="break-all font-mono">{ticket.ticket_number}</dd>
                          </div>
                          <div>
                            <dt className="text-slate-600">Booking reference</dt>
                            <dd className="break-all font-mono">{booking.booking_reference}</dd>
                          </div>
                          {booking.airline_reference && (
                            <div>
                              <dt className="text-slate-600">Airline reference</dt>
                              <dd className="break-all font-mono">{booking.airline_reference}</dd>
                            </div>
                          )}
                        </dl>
                        {!!booking.flight_details.slices?.length && (
                          <div className="border-t border-dashed border-slate-300 px-4 sm:px-5">
                            <BookingItinerary slices={booking.flight_details.slices} />
                          </div>
                        )}
                      </article>
                    </li>
                  ))}
                </ul>
              ) : booking.status === "held" && (
                <button className="btn-primary" type="button" disabled={busy !== null} onClick={() => void issueTickets()}>
                  {busy === "tickets" ? "Issuing…" : "Issue demo tickets"}
                </button>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}

function BookingRoute() {
  const { bookingId } = useParams<{ bookingId: string }>();
  return <ProtectedRoute><BookingDetails key={bookingId} id={bookingId} /></ProtectedRoute>;
}

export default function Page() {
  return <Suspense fallback={<p role="status">Loading booking…</p>}><BookingRoute /></Suspense>;
}
