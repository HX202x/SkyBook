import type { FlightOffer, FlightSlice } from "@/types";

export type FlightSortOption =
  | "price-asc"
  | "price-desc"
  | "duration-asc"
  | "departure-asc"
  | "stops-asc";

export type StopFilter = "all" | "direct" | "one-stop" | "two-plus";

export interface FlightFilterState {
  airlines: string[];
  stops: StopFilter;
  maxPrice: number | null;
  holdOnly: boolean;
}

export const DEFAULT_FLIGHT_FILTERS: FlightFilterState = {
  airlines: [],
  stops: "all",
  maxPrice: null,
  holdOnly: false,
};

export function formatPrice(
  amount: string | number,
  currency: string
): string {
  const value = Number(amount);

  if (String(amount).trim() === "" || !Number.isFinite(value)) {
    return "Price unavailable";
  }

  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function formatFlightTime(value: string): string {
  return value?.match(/T(\d{2}:\d{2})/)?.[1] || "--:--";
}

export function formatFlightDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function parseDuration(duration?: string | null): number {
  if (!duration) return 0;

  const match = duration.match(
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/
  );

  if (!match) return 0;

  return (
    Number(match[1] || 0) * 1440 +
    Number(match[2] || 0) * 60 +
    Number(match[3] || 0) +
    Math.round(Number(match[4] || 0) / 60)
  );
}

export function formatDuration(duration?: string | null): string {
  const minutes = parseDuration(duration);
  if (!minutes) return "Duration unavailable";
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function getSliceStops(slice: FlightSlice): number {
  return Math.max(0, slice.segments.length - 1);
}

export function getOfferStops(offer: FlightOffer): number {
  return Math.max(0, ...offer.slices.map(getSliceStops));
}

export function formatStops(stops: number): string {
  if (stops === 0) return "Direct";
  return `${stops} ${stops === 1 ? "stop" : "stops"}`;
}

export function getTotalDuration(offer: FlightOffer): number {
  const durations = offer.slices.map(
    (slice) => parseDuration(slice.duration)
  );

  if (!durations.length || durations.some((value) => value <= 0)) {
    return Infinity;
  }

  return durations.reduce((sum, value) => sum + value, 0);
}

export function getArrivalDayOffset(
  departure: string,
  arrival: string
): number {
  const start = Date.parse(`${departure.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${arrival.slice(0, 10)}T00:00:00Z`);

  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;

  return Math.round((end - start) / 86400000);
}

export function getAirlineOptions(offers: FlightOffer[]) {
  const airlines = new Map<
    string,
    { code: string; name: string; count: number }
  >();

  for (const offer of offers) {
    const code = offer.owner.iata_code;
    const existing = airlines.get(code);

    if (existing) {
      existing.count += 1;
    } else {
      airlines.set(code, {
        code,
        name: offer.owner.name,
        count: 1,
      });
    }
  }

  return [...airlines.values()].sort(
    (a, b) => a.name.localeCompare(b.name)
  );
}

export function getPriceRange(offers: FlightOffer[]): {
  min: number;
  max: number;
  currency: string | null;
} {
  const currencies = new Set(offers.map((offer) => offer.total_currency));

  if (currencies.size !== 1) {
    return { min: 0, max: 0, currency: null };
  }

  const prices = offers
    .map((offer) => Number(offer.total_amount))
    .filter((price) => Number.isFinite(price) && price >= 0);

  if (!prices.length) {
    return { min: 0, max: 0, currency: null };
  }

  return {
    min: Math.floor(Math.min(...prices)),
    max: Math.ceil(Math.max(...prices)),
    currency: offers[0].total_currency,
  };
}

export function filterFlightOffers(
  offers: FlightOffer[],
  filters: FlightFilterState
): FlightOffer[] {
  const { currency } = getPriceRange(offers);

  return offers.filter((offer) => {
    const stops = getOfferStops(offer);

    if (
      filters.airlines.length &&
      !filters.airlines.includes(offer.owner.iata_code)
    ) return false;

    if (filters.stops === "direct" && stops !== 0) return false;
    if (filters.stops === "one-stop" && stops !== 1) return false;
    if (filters.stops === "two-plus" && stops < 2) return false;

    if (
      currency &&
      filters.maxPrice !== null &&
      Number(offer.total_amount) > filters.maxPrice
    ) return false;

    if (
      filters.holdOnly &&
      offer.payment_requirements?.requires_instant_payment !== false
    ) return false;

    return true;
  });
}

export function sortFlightOffers(
  offers: FlightOffer[],
  sort: FlightSortOption
): FlightOffer[] {
  const singleCurrency =
    new Set(offers.map((offer) => offer.total_currency)).size === 1;

  function comparePrice(a: FlightOffer, b: FlightOffer, descending = false) {
    if (!singleCurrency) return 0;

    const first = Number(a.total_amount);
    const second = Number(b.total_amount);

    if (!Number.isFinite(first)) return Number.isFinite(second) ? 1 : 0;
    if (!Number.isFinite(second)) return -1;

    return descending ? second - first : first - second;
  }

  return [...offers].sort((a, b) => {
    switch (sort) {
      case "price-asc":
        return comparePrice(a, b);

      case "price-desc":
        return comparePrice(a, b, true);

      case "duration-asc": {
        const first = getTotalDuration(a);
        const second = getTotalDuration(b);
        return first === second
          ? comparePrice(a, b)
          : first < second ? -1 : 1;
      }

      case "departure-asc":
        return (
          a.slices[0]?.segments[0]?.departing_at || "\uffff"
        ).localeCompare(
          b.slices[0]?.segments[0]?.departing_at || "\uffff"
        );

      case "stops-asc":
        return getOfferStops(a) - getOfferStops(b) || comparePrice(a, b);

      default:
        return 0;
    }
  });
}