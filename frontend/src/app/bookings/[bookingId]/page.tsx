"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";
import { formatFlightDate, formatFlightTime, formatPrice } from "@/lib/flight-utils";
import type { Booking, Payment, PaymentListResponse } from "@/types";

function BookingDetails({ id }: { id: string }) {
  const [booking, setBooking] = useState<Booking>();
  const [payments, setPayments] = useState<Payment[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"payment" | "tickets" | null>(null);
  const endpoint = `/api/v1/bookings/${encodeURIComponent(id)}`;
  const paid = payments?.some(({ status }) => status === "succeeded");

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
        "/api/v1/payments", { booking_id: booking.id }, { authenticated: true }
      );
      setPayments((current) => [payment, ...(current ?? [])]);
    } catch (error) {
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
      {!booking && !error && <p role="status">Loading booking��</p>}
      {booking && (
        <>
          <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-semibold">{booking.booking_reference}</h2>
            <p className="capitalize">{booking.status} �� {formatPrice(booking.total_amount, booking.currency)}</p>
            {booking.airline_reference && <p>Airline reference {booking.airline_reference}</p>}
            {booking.status === "unknown" && <p>The provider result is awaiting verification.</p>}
            {booking.status === "failed" && <p>The reservation could not be completed.</p>}
            <ul aria-label="Travellers">
              {booking.passenger_details.map((person, index) => (
                <li key={person.id ?? index}>{person.given_name} {person.family_name}</li>
              ))}
            </ul>
          </section>
          {!!booking.flight_details.slices?.length && (
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-xl font-semibold">Itinerary</h2>
              <ul className="space-y-3">
                {booking.flight_details.slices.flatMap((slice) => slice.segments).map((segment) => (
                  <li key={segment.id}>
                    <p className="font-medium">{segment.origin.iata_code} �� {segment.destination.iata_code}</p>
                    <p className="text-sm text-slate-600">
                      {formatFlightDate(segment.departing_at)} {formatFlightTime(segment.departing_at)} �� {formatFlightDate(segment.arriving_at)} {formatFlightTime(segment.arriving_at)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-semibold">Mock payment</h2>
            <p>Demo payments do not charge a card.</p>
            {booking.status === "held" && payments && !paid && (
              <button className="btn-primary" type="button" disabled={busy !== null} onClick={() => void pay()}>
                {busy === "payment" ? "Processing��" : "Pay in demo"}
              </button>
            )}
            {payments?.map((payment) => (
              <p key={payment.id} role="status">
                {payment.payment_reference} �� {payment.status} �� {formatPrice(payment.amount, payment.currency)}
                {payment.failure_reason && ` �� ${payment.failure_reason}`}
              </p>
            ))}
          </section>
          {(paid || booking.mock_ticket_issuance) && (
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-xl font-semibold">Demo e-tickets</h2>
              <p>For demonstration only. These tickets cannot be used for travel.</p>
              {booking.mock_ticket_issuance ? (
                <ul className="divide-y divide-slate-200" aria-label="Issued demo tickets">
                  {booking.mock_ticket_issuance.tickets.map((ticket) => (
                    <li key={ticket.ticket_number} className="py-3">
                      <p className="font-medium">{ticket.passenger_name}</p>
                      <p className="break-all font-mono text-sm text-slate-600">{ticket.ticket_number}</p>
                    </li>
                  ))}
                </ul>
              ) : booking.status === "held" && (
                <button className="btn-primary" type="button" disabled={busy !== null} onClick={() => void issueTickets()}>
                  {busy === "tickets" ? "Issuing��" : "Issue demo tickets"}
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
  return <Suspense fallback={<p role="status">Loading booking��</p>}><BookingRoute /></Suspense>;
}
