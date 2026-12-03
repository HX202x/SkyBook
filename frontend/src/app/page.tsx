
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  Plane,
  PlaneTakeoff,
  PlaneLanding,
  ArrowLeftRight,
  ArrowRight,
  Search,
  CalendarDays,
  Users,
  Armchair,
  Globe2,
  ShieldCheck,
  Ticket,
  MapPin,
  CheckCircle2,
  Info,
} from "lucide-react";


// ==========================================
// Types
// ==========================================

type TripType = "round-trip" | "one-way";

type CabinClass =
  | "economy"
  | "premium_economy"
  | "business"
  | "first";


// ==========================================
// Airport Configuration
// ==========================================

const airports = [
  { code: "FRA", name: "Frankfurt" },
  { code: "CGN", name: "Cologne Bonn" },
  { code: "DUS", name: "Düsseldorf" },
  { code: "MUC", name: "Munich" },
  { code: "BER", name: "Berlin" },
  { code: "HAM", name: "Hamburg" },
  { code: "LHR", name: "London Heathrow" },
  { code: "CDG", name: "Paris Charles de Gaulle" },
  { code: "AMS", name: "Amsterdam" },
  { code: "BCN", name: "Barcelona" },
  { code: "MAD", name: "Madrid" },
  { code: "FCO", name: "Rome" },
  { code: "VIE", name: "Vienna" },
  { code: "ZRH", name: "Zurich" },
  { code: "JFK", name: "New York" },
  { code: "DXB", name: "Dubai" },
  { code: "SIN", name: "Singapore" },
  { code: "HND", name: "Tokyo Haneda" },
];


// ==========================================
// Popular Destinations
// ==========================================

const destinations = [
  {
    city: "London",
    country: "United Kingdom",
    code: "LHR",
    description: "History, culture and iconic landmarks.",
    gradient: "from-blue-900 to-blue-500",
  },
  {
    city: "Paris",
    country: "France",
    code: "CDG",
    description: "Art, architecture and timeless elegance.",
    gradient: "from-rose-900 to-rose-400",
  },
  {
    city: "New York",
    country: "United States",
    code: "JFK",
    description: "Experience the city that never sleeps.",
    gradient: "from-indigo-900 to-indigo-400",
  },
  {
    city: "Dubai",
    country: "United Arab Emirates",
    code: "DXB",
    description: "Modern skylines and desert adventures.",
    gradient: "from-amber-800 to-amber-400",
  },
];


// ==========================================
// Platform Features
// ==========================================

const features = [
  {
    icon: Globe2,
    title: "Global Flight Search",
    description:
      "Explore international flight offers through our integrated flight search platform.",
  },
  {
    icon: ShieldCheck,
    title: "Account Protection",
    description:
      "Manage your personal travel information through authenticated user accounts.",
  },
  {
    icon: Ticket,
    title: "Easy Booking Management",
    description:
      "Keep your reservations, passenger details and mock payment history in one place.",
  },
];


// ==========================================
// Date Helper
// ==========================================

function getLocalToday(): string {
  const date = new Date();

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}


// ==========================================
// Home Page
// ==========================================

export default function HomePage() {
  const router = useRouter();

  const [tripType, setTripType] =
    useState<TripType>("round-trip");

  const [origin, setOrigin] =
    useState("FRA");

  const [destination, setDestination] =
    useState("LHR");

  const [departureDate, setDepartureDate] =
    useState("");

  const [returnDate, setReturnDate] =
    useState("");

  const [adults, setAdults] =
    useState(1);

  const [cabinClass, setCabinClass] =
    useState<CabinClass>("economy");

  const [error, setError] =
    useState("");

  const [minimumDate, setMinimumDate] =
    useState("");


  // ========================================
  // Swap Airports
  // ========================================

  function swapAirports() {
    setOrigin(destination);
    setDestination(origin);
    setError("");
  }


  // ========================================
  // Select Popular Destination
  // ========================================

  function selectDestination(code: string) {
    setDestination(code);
    setError("");

    document
      .getElementById("flight-search")
      ?.scrollIntoView({
        block: "start",
      });

    document
      .getElementById("destination")
      ?.focus({
        preventScroll: true,
      });
  }


  // ========================================
  // Search Form Submission
  // ========================================

  function handleSearch(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");

    const normalizedOrigin =
      origin.trim().toUpperCase();

    const normalizedDestination =
      destination.trim().toUpperCase();

    const airportPattern = /^[A-Z]{3}$/;

    if (
      !airportPattern.test(normalizedOrigin) ||
      !airportPattern.test(normalizedDestination)
    ) {
      setError(
        "Please enter valid three-letter airport codes."
      );

      return;
    }

    if (
      normalizedOrigin === normalizedDestination
    ) {
      setError(
        "Departure and destination airports must be different."
      );

      return;
    }

    if (!departureDate) {
      setError(
        "Please select a departure date."
      );

      return;
    }

    const today = getLocalToday();

    if (departureDate < today) {
      setError(
        "Departure date cannot be in the past."
      );

      return;
    }

    if (tripType === "round-trip") {
      if (!returnDate) {
        setError(
          "Please select a return date."
        );

        return;
      }

      if (returnDate < departureDate) {
        setError(
          "Return date cannot be before departure date."
        );

        return;
      }
    }

    if (
      !Number.isInteger(adults) ||
      adults < 1 ||
      adults > 9
    ) {
      setError(
        "Please select between 1 and 9 adult passengers."
      );

      return;
    }

    const params = new URLSearchParams({
      origin: normalizedOrigin,
      destination: normalizedDestination,
      departure_date: departureDate,
      adults: String(adults),
      cabin_class: cabinClass,
    });

    if (tripType === "round-trip") {
      params.set(
        "return_date",
        returnDate
      );
    }

    router.push(
      `/flights?${params.toString()}`
    );
  }


  return (
    <>

      {/* ==================================
          Hero Section
          ================================== */}

      <section className="hero-gradient relative overflow-hidden text-white">

        {/* Decorative Background */}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/10 blur-3xl"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-48 -left-32 h-96 w-96 rounded-full bg-sky-400/20 blur-3xl"
        />

        <div className="container-custom relative py-16 md:py-24">

          {/* Hero Heading */}

          <div className="mx-auto mb-10 max-w-3xl text-center">

            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm">

              <Globe2
                size={17}
                aria-hidden="true"
              />

              Explore the world with SkyBook

            </div>

            <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-6xl">

              Your journey
              <br />

              <span className="text-sky-300">
                starts here.
              </span>

            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-blue-100 md:text-lg">

              Discover flights, explore new
              destinations, and plan your next
              adventure with confidence.

            </p>

          </div>


          {/* ==================================
              Flight Search Card
              ================================== */}

          <div
            id="flight-search"
            className="mx-auto max-w-6xl scroll-mt-32 rounded-3xl bg-white p-5 text-navy shadow-2xl md:p-8"
          >

            <form
              onSubmit={handleSearch}
              noValidate
              onFocus={() =>
                setMinimumDate(getLocalToday())
              }
            >

              {/* Trip Type */}

              <fieldset className="mb-6">

                <legend className="sr-only">
                  Trip type
                </legend>

                <div className="flex flex-wrap gap-3">

                  <button
                    type="button"
                    aria-pressed={
                      tripType === "round-trip"
                    }
                    onClick={() => {
                      setTripType("round-trip");
                      setError("");
                    }}
                    className={`
                      flex items-center gap-2
                      rounded-full border px-5 py-2
                      text-sm font-semibold
                      transition-colors
                      ${
                        tripType === "round-trip"
                          ? "border-primary bg-primary-light text-primary"
                          : "border-border text-muted hover:bg-slate-50"
                      }
                    `}
                  >

                    <ArrowLeftRight
                      size={16}
                      aria-hidden="true"
                    />

                    Round trip

                  </button>

                  <button
                    type="button"
                    aria-pressed={
                      tripType === "one-way"
                    }
                    onClick={() => {
                      setTripType("one-way");
                      setReturnDate("");
                      setError("");
                    }}
                    className={`
                      flex items-center gap-2
                      rounded-full border px-5 py-2
                      text-sm font-semibold
                      transition-colors
                      ${
                        tripType === "one-way"
                          ? "border-primary bg-primary-light text-primary"
                          : "border-border text-muted hover:bg-slate-50"
                      }
                    `}
                  >

                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                    />

                    One way

                  </button>

                </div>

              </fieldset>


              {/* Airport Selection */}

              <div className="grid items-end gap-4 md:grid-cols-[1fr_auto_1fr]">

                {/* Origin */}

                <div>

                  <label
                    htmlFor="origin"
                    className="form-label"
                  >

                    <span className="flex items-center gap-2">

                      <PlaneTakeoff
                        size={17}
                        className="text-primary"
                        aria-hidden="true"
                      />

                      From

                    </span>

                  </label>

                  <input
                    id="origin"
                    type="text"
                    list="airport-options"
                    value={origin}
                    onChange={(event) =>
                      setOrigin(
                        event.target.value.toUpperCase()
                      )
                    }
                    placeholder="e.g. FRA"
                    autoComplete="off"
                    maxLength={3}
                    className="form-input uppercase"
                    required
                  />

                  <p className="mt-1 text-xs text-muted">

                    {
                      airports.find(
                        (airport) =>
                          airport.code === origin
                      )?.name ||
                      "Enter departure airport code"
                    }

                  </p>

                </div>


                {/* Swap Button */}

                <div className="flex justify-center md:pb-5">

                  <button
                    type="button"
                    onClick={swapAirports}
                    aria-label="Swap departure and destination airports"
                    title="Swap airports"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-white text-primary transition-colors hover:bg-primary-light"
                  >

                    <ArrowLeftRight
                      size={20}
                      aria-hidden="true"
                    />

                  </button>

                </div>


                {/* Destination */}

                <div>

                  <label
                    htmlFor="destination"
                    className="form-label"
                  >

                    <span className="flex items-center gap-2">

                      <PlaneLanding
                        size={17}
                        className="text-primary"
                        aria-hidden="true"
                      />

                      To

                    </span>

                  </label>

                  <input
                    id="destination"
                    type="text"
                    list="airport-options"
                    value={destination}
                    onChange={(event) =>
                      setDestination(
                        event.target.value.toUpperCase()
                      )
                    }
                    placeholder="e.g. LHR"
                    autoComplete="off"
                    maxLength={3}
                    className="form-input uppercase"
                    required
                  />

                  <p className="mt-1 text-xs text-muted">

                    {
                      airports.find(
                        (airport) =>
                          airport.code === destination
                      )?.name ||
                      "Enter destination airport code"
                    }

                  </p>

                </div>


                {/* Airport Suggestions */}

                <datalist id="airport-options">

                  {airports.map((airport) => (

                    <option
                      key={airport.code}
                      value={airport.code}
                    >
                      {airport.name}
                    </option>

                  ))}

                </datalist>

              </div>


              {/* Travel Details */}

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

                {/* Departure Date */}

                <div>

                  <label
                    htmlFor="departure-date"
                    className="form-label"
                  >

                    <span className="flex items-center gap-2">

                      <CalendarDays
                        size={17}
                        className="text-primary"
                        aria-hidden="true"
                      />

                      Departure

                    </span>

                  </label>

                  <input
                    id="departure-date"
                    type="date"
                    min={minimumDate || undefined}
                    value={departureDate}
                    onChange={(event) => {
                      const value =
                        event.target.value;

                      setDepartureDate(value);

                      if (
                        returnDate &&
                        returnDate < value
                      ) {
                        setReturnDate("");
                      }
                    }}
                    className="form-input"
                    required
                  />

                </div>


                {/* Return Date */}

                <div>

                  <label
                    htmlFor="return-date"
                    className="form-label"
                  >

                    <span className="flex items-center gap-2">

                      <CalendarDays
                        size={17}
                        className="text-primary"
                        aria-hidden="true"
                      />

                      Return

                    </span>

                  </label>

                  <input
                    id="return-date"
                    type="date"
                    min={
                      departureDate ||
                      minimumDate ||
                      undefined
                    }
                    value={returnDate}
                    onChange={(event) =>
                      setReturnDate(
                        event.target.value
                      )
                    }
                    disabled={
                      tripType === "one-way"
                    }
                    required={
                      tripType === "round-trip"
                    }
                    className="form-input"
                  />

                </div>


                {/* Passengers */}

                <div>

                  <label
                    htmlFor="passengers"
                    className="form-label"
                  >

                    <span className="flex items-center gap-2">

                      <Users
                        size={17}
                        className="text-primary"
                        aria-hidden="true"
                      />

                      Passengers

                    </span>

                  </label>

                  <select
                    id="passengers"
                    value={adults}
                    onChange={(event) =>
                      setAdults(
                        Number(event.target.value)
                      )
                    }
                    className="form-input"
                  >

                    {Array.from(
                      { length: 9 },
                      (_, index) => index + 1
                    ).map((count) => (

                      <option
                        key={count}
                        value={count}
                      >

                        {count}{" "}
                        {count === 1
                          ? "Adult"
                          : "Adults"}

                      </option>

                    ))}

                  </select>

                </div>


                {/* Cabin Class */}

                <div>

                  <label
                    htmlFor="cabin-class"
                    className="form-label"
                  >

                    <span className="flex items-center gap-2">

                      <Armchair
                        size={17}
                        className="text-primary"
                        aria-hidden="true"
                      />

                      Cabin class

                    </span>

                  </label>

                  <select
                    id="cabin-class"
                    value={cabinClass}
                    onChange={(event) =>
                      setCabinClass(
                        event.target.value as CabinClass
                      )
                    }
                    className="form-input"
                  >

                    <option value="economy">
                      Economy
                    </option>

                    <option value="premium_economy">
                      Premium Economy
                    </option>

                    <option value="business">
                      Business
                    </option>

                    <option value="first">
                      First Class
                    </option>

                  </select>

                </div>

              </div>


              {/* Validation Error */}

              {error && (

                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >

                  <Info
                    size={18}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />

                  {error}

                </div>

              )}


              {/* Search Button */}

              <div className="mt-7 flex flex-col items-center justify-between gap-4 md:flex-row">

                <div className="flex items-center gap-2 text-sm text-muted">

                  <ShieldCheck
                    size={18}
                    className="shrink-0 text-primary"
                    aria-hidden="true"
                  />

                  Test-mode flight search

                </div>

                <button
                  type="submit"
                  className="btn-primary min-h-13 w-full md:w-auto md:min-w-56"
                >

                  <Search
                    size={20}
                    aria-hidden="true"
                  />

                  Search Flights

                  <ArrowRight
                    size={18}
                    aria-hidden="true"
                  />

                </button>

              </div>

            </form>

          </div>


          {/* Platform Highlights */}

          <div className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm text-blue-100">

            {[
              "International flight search",
              "Easy booking management",
              "Mock payment experience",
            ].map((item) => (

              <div
                key={item}
                className="flex items-center gap-2"
              >

                <CheckCircle2
                  size={17}
                  className="text-sky-300"
                  aria-hidden="true"
                />

                {item}

              </div>

            ))}

          </div>

        </div>

      </section>


      {/* ==================================
          Popular Destinations
          ================================== */}

      <section className="section-padding">

        <div className="container-custom">

          <div className="mb-8">

            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">

              Find your inspiration

            </p>

            <h2 className="text-3xl font-bold tracking-tight text-navy md:text-4xl">

              Popular destinations

            </h2>

            <p className="mt-3 text-muted">

              Explore some of the world&apos;s
              most exciting cities.

            </p>

          </div>


          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">

            {destinations.map((item) => (

              <article
                key={item.code}
                className="card-hover overflow-hidden rounded-2xl border border-border bg-white shadow-sm"
              >

                {/* Destination Cover */}

                <div
                  className={`
                    relative flex h-44 flex-col
                    justify-end overflow-hidden
                    bg-linear-to-br p-5 text-white
                    ${item.gradient}
                  `}
                >

                  <Plane
                    size={110}
                    strokeWidth={1}
                    className="absolute -right-4 -top-4 rotate-[-20deg] text-white/15"
                    aria-hidden="true"
                  />

                  <span className="absolute right-4 top-4 rounded-full bg-black/20 px-3 py-1 text-xs font-semibold">

                    {item.code}

                  </span>

                  <h3 className="relative text-2xl font-bold">

                    {item.city}

                  </h3>

                  <p className="relative mt-1 flex items-center gap-1 text-sm text-white/90">

                    <MapPin
                      size={14}
                      aria-hidden="true"
                    />

                    {item.country}

                  </p>

                </div>


                {/* Destination Information */}

                <div className="p-5">

                  <p className="min-h-12 text-sm text-muted">

                    {item.description}

                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      selectDestination(item.code)
                    }
                    className="mt-4 flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                  >

                    Explore flights

                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                    />

                  </button>

                </div>

              </article>

            ))}

          </div>

        </div>

      </section>


      {/* ==================================
          Why SkyBook
          ================================== */}

      <section className="section-padding border-y border-border bg-white">

        <div className="container-custom">

          <div className="mx-auto mb-12 max-w-2xl text-center">

            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">

              Designed for travellers

            </p>

            <h2 className="text-3xl font-bold tracking-tight text-navy md:text-4xl">

              Why choose SkyBook?

            </h2>

            <p className="mt-4 text-muted">

              A modern flight booking experience
              designed to make travel planning
              simpler.

            </p>

          </div>


          <div className="grid gap-6 md:grid-cols-3">

            {features.map((feature) => {

              const Icon = feature.icon;

              return (

                <article
                  key={feature.title}
                  className="card-custom card-hover text-center"
                >

                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light text-primary">

                    <Icon
                      size={30}
                      aria-hidden="true"
                    />

                  </div>

                  <h3 className="mb-3 text-lg font-bold text-navy">

                    {feature.title}

                  </h3>

                  <p className="text-sm leading-relaxed text-muted">

                    {feature.description}

                  </p>

                </article>

              );

            })}

          </div>

        </div>

      </section>


      {/* ==================================
          Call to Action
          ================================== */}

      <section className="section-padding">

        <div className="container-custom">

          <div className="hero-gradient rounded-3xl px-6 py-12 text-center text-white md:px-12 md:py-16">

            <Plane
              size={42}
              className="mx-auto mb-5 text-sky-300"
              aria-hidden="true"
            />

            <h2 className="text-3xl font-bold md:text-4xl">

              Ready for your next adventure?

            </h2>

            <p className="mx-auto mt-4 max-w-xl text-blue-100">

              Start exploring flight options
              and experience a modern travel
              booking platform.

            </p>

            <a
              href="#flight-search"
              className="mt-7 inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3 font-semibold transition-colors hover:bg-blue-50"
              style={{ color: "var(--primary)" }}
            >

              Find your flight

              <ArrowRight
                size={18}
                aria-hidden="true"
              />

            </a>

          </div>

        </div>

      </section>

    </>
  );
}
