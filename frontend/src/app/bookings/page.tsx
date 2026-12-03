"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";
import { formatPrice } from "@/lib/flight-utils";
import type { BookingListResponse } from "@/types";

function BookingList() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<BookingListResponse>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get<BookingListResponse>(`/api/v1/bookings?page=${page}`, { authenticated: true, signal: controller.signal })
      .then(setResult)
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [page]);

  function navigate(next: number) {
    setResult(undefined);
    setError("");
    setPage(next);
  }

  return (
    <section className="container-custom max-w-4xl space-y-5 py-8">
      <h1 className="text-3xl font-bold">My Bookings</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {!result && !error && <p role="status">Loading bookings��</p>}
      {result?.total === 0 && <p>No bookings yet. <Link href="/flights">Search flights</Link></p>}
      <ul className="space-y-3">
        {result?.items.map((booking) => (
          <li key={booking.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <Link href={`/bookings/${booking.id}`} className="font-semibold">{booking.booking_reference}</Link>
            <p className="mt-1 text-slate-600">
              <span className="capitalize">{booking.status}</span> �� {formatPrice(booking.total_amount, booking.currency)}
            </p>
          </li>
        ))}
      </ul>
      {result && result.total > result.page_size && (
        <nav aria-label="Booking pages" className="flex items-center gap-4">
          <button type="button" disabled={page === 1} onClick={() => navigate(page - 1)}>Previous</button>
          <span>Page {page} of {Math.ceil(result.total / result.page_size)}</span>
          <button type="button" disabled={page * result.page_size >= result.total} onClick={() => navigate(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}

export default function Page() {
  return <ProtectedRoute><BookingList /></ProtectedRoute>;
}
