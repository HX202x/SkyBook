"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import FlightCard from "@/components/flights/FlightCard";
import { useAuth } from "@/contexts/AuthContext";
import api, { ApiError } from "@/lib/api";
import { getFlightOffer, isFlightOfferExpired } from "@/lib/flights";
import type { Booking, BookingCreateRequest, FlightOffer, Passenger, PassengerGender, PassengerTitle } from "@/types";

function ReservationForm({ offer, onRefresh }: { offer: FlightOffer; onRefresh: () => void }) {
  const router = useRouter();
  const [passengers, setPassengers] = useState<Passenger[]>();
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [refreshRequired, setRefreshRequired] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get<Passenger[]>("/api/v1/passengers", { authenticated: true, signal: controller.signal })
      .then(setPassengers)
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, []);

  async function reserve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || refreshRequired || selected.length !== offer.passengers.length) return;
    if (isFlightOfferExpired(offer)) {
      setRefreshRequired(true);
      setError("This offer has expired. Refresh the offer or search again.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const passengerRequirements: NonNullable<BookingCreateRequest["passenger_requirements"]> = {};
    for (const person of passengers ?? []) {
      if (!selected.includes(person.id) || (person.title && person.gender)) continue;
      const title = person.title ?? form.get(`title-${person.id}`) as PassengerTitle | null;
      const gender = person.gender ?? form.get(`gender-${person.id}`) as PassengerGender | null;
      if (!title || !gender) {
        setError("Select the required booking details for each traveller.");
        return;
      }
      passengerRequirements[person.id] = { title, gender };
    }

    setSubmitting(true);
    setError("");
    try {
      const booking = await api.post<Booking>("/api/v1/bookings", {
        offer_id: offer.id,
        passenger_ids: selected,
        passenger_requirements: passengerRequirements,
        expected_amount: offer.total_amount,
        expected_currency: offer.total_currency,
      }, { authenticated: true, timeoutMs: 90000 });
      router.push(`/bookings/${booking.id}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not create the reservation.");
      setRefreshRequired(error instanceof ApiError && error.status === 409);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={reserve} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-semibold">Select travellers</h2>
      <Link href="/passengers">Manage passenger profiles</Link>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {!passengers && !error && <p role="status">Loading passengers��</p>}
      {passengers && (
        <fieldset disabled={submitting || refreshRequired} className="space-y-2">
          <legend className="mb-2">Select {offer.passengers.length} traveller(s) with email and phone.</legend>
          {passengers.length === 0 && <p>Add a passenger profile to continue.</p>}
          {passengers.map((person) => {
            const checked = selected.includes(person.id);
            return (
              <div key={person.id} className="space-y-2">
              <label className="flex items-center gap-3">
                <input type="checkbox" checked={checked}
                  disabled={!person.email || !person.phone_number || (!checked && selected.length >= offer.passengers.length)}
                  onChange={(event) => {
                    if (event.target.checked) setSelected([...selected, person.id]);
                    else setSelected(selected.filter((id) => id !== person.id));
                  }}
                />
                {person.given_name} {person.family_name}
                {(!person.email || !person.phone_number) && " (contact details required)"}
              </label>
              {checked && (!person.title || !person.gender) && (
                <div className="flex flex-wrap gap-3 pl-6">
                  {!person.title && (
                    <label className="text-sm">
                      Title for {person.given_name}
                      <select name={`title-${person.id}`} defaultValue="" required className="ml-2 rounded border border-slate-300 p-1">
                        <option value="" disabled>Select title</option>
                        <option value="mr">Mr</option>
                        <option value="mrs">Mrs</option>
                        <option value="ms">Ms</option>
                        <option value="miss">Miss</option>
                        <option value="dr">Dr</option>
                      </select>
                    </label>
                  )}
                  {!person.gender && (
                    <label className="text-sm">
                      Gender for {person.given_name}
                      <select name={`gender-${person.id}`} defaultValue="" required className="ml-2 rounded border border-slate-300 p-1">
                        <option value="" disabled>Select gender</option>
                        <option value="f">Female</option>
                        <option value="m">Male</option>
                      </select>
                    </label>
                  )}
                  <p className="w-full text-sm text-slate-600">These details are used for this reservation only.</p>
                </div>
              )}
              </div>
            );
          })}
        </fieldset>
      )}
      {refreshRequired ? (
        <div className="flex gap-4">
          <button type="button" className="btn-primary" onClick={onRefresh}>Refresh offer</button>
          <Link href="/bookings">Check My Bookings</Link>
        </div>
      ) : (
        <button className="btn-primary" disabled={submitting || selected.length !== offer.passengers.length}>
          {submitting ? "Reserving��" : "Reserve in demo"}
        </button>
      )}
    </form>
  );
}

function OfferDetails({ offerId }: { offerId: string }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [result, setResult] = useState<{ offer: FlightOffer } | { error: string }>();
  const [request, setRequest] = useState(0);

  function refresh() {
    setResult(undefined);
    setRequest(request + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    getFlightOffer(offerId, controller.signal)
      .then(({ data }) => setResult({ offer: data }))
      .catch((error: Error) => {
        if (!controller.signal.aborted) setResult({ error: error.message });
      });
    return () => controller.abort();
  }, [offerId, request]);

  const offer = result && "offer" in result ? result.offer : undefined;
  const expired = offer ? isFlightOfferExpired(offer) : false;
  return (
    <section className="container-custom max-w-4xl space-y-5 py-8">
      <Link href="/flights">Search flights</Link>
      <h1 className="text-3xl font-bold">Flight details</h1>
      {!result && <p role="status">Loading flight��</p>}
      {result && "error" in result && (
        <div className="space-y-3">
          <p role="alert" className="text-red-700">{result.error}</p>
          <button className="btn-primary" onClick={refresh}>Try again</button>
        </div>
      )}
      {offer && (
        <>
          <FlightCard offer={offer} isExpired={expired} showDetailsLink={false} />
          {!expired && !offer.partial && offer.passengers.length > 0 &&
            offer.payment_requirements?.requires_instant_payment === false && !isLoading && (
              isAuthenticated
                ? <ReservationForm offer={offer} onRefresh={refresh} />
                : <Link href={`/login?next=${encodeURIComponent(`/flights/${offer.id}`)}`}>Sign in to reserve</Link>
          )}
        </>
      )}
    </section>
  );
}

function OfferRoute() {
  const { offerId } = useParams<{ offerId: string }>();
  return <OfferDetails key={offerId} offerId={offerId} />;
}

export default function Page() {
  return <Suspense fallback={<p role="status">Loading flight��</p>}><OfferRoute /></Suspense>;
}
