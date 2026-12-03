import api, { ApiError } from "@/lib/api";
import type {
  CabinClass,
  FlightSearchRequest,
  FlightSearchResponse,
  FlightOfferResponse,
  FlightOffer,
} from "@/types";

export const FLIGHT_ENDPOINTS = {
  SEARCH: "/api/v1/flights/search",
  OFFER: "/api/v1/flights/offers",
} as const;

const CABINS: CabinClass[] = [
  "economy",
  "premium_economy",
  "business",
  "first",
];

function getLocalToday(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function normalizeFlightSearchRequest(
  request: FlightSearchRequest
): FlightSearchRequest {
  return {
    origin: request.origin.trim().toUpperCase(),
    destination: request.destination.trim().toUpperCase(),
    departure_date: request.departure_date.trim(),
    return_date: request.return_date?.trim() || null,
    adults: request.adults,
    cabin_class: request.cabin_class,
  };
}

export function validateFlightSearchRequest(
  request: FlightSearchRequest
): void {
  if (
    !/^[A-Z]{3}$/.test(request.origin) ||
    !/^[A-Z]{3}$/.test(request.destination)
  ) {
    throw new ApiError("Enter valid three-letter airport codes.", 422);
  }

  if (request.origin === request.destination) {
    throw new ApiError("Departure and destination must be different.", 422);
  }

  if (
    !isValidDate(request.departure_date) ||
    request.departure_date < getLocalToday()
  ) {
    throw new ApiError("Enter a valid future departure date.", 422);
  }

  if (
    request.return_date &&
    (!isValidDate(request.return_date) ||
      request.return_date < request.departure_date)
  ) {
    throw new ApiError("Return date cannot precede departure.", 422);
  }

  if (
    !Number.isInteger(request.adults) ||
    request.adults < 1 ||
    request.adults > 9
  ) {
    throw new ApiError("Select between 1 and 9 travellers.", 422);
  }

  if (!CABINS.includes(request.cabin_class)) {
    throw new ApiError("Invalid cabin class.", 422);
  }
}

function isValidOffer(offer: FlightOffer): boolean {
  return Boolean(
    offer &&
    typeof offer.id === "string" &&
    typeof offer.total_amount === "string" &&
    offer.total_amount.trim() !== "" &&
    Number.isFinite(Number(offer.total_amount)) &&
    Number(offer.total_amount) >= 0 &&
    typeof offer.total_currency === "string" &&
    offer.owner?.name &&
    offer.owner?.iata_code &&
    Array.isArray(offer.passengers) &&
    Array.isArray(offer.slices) &&
    offer.slices.length > 0 &&
    offer.slices.every(
      (slice) =>
        slice &&
        Array.isArray(slice.segments) &&
        slice.segments.length > 0 &&
        slice.segments.every(
          (segment) =>
            segment &&
            segment.origin?.iata_code &&
            segment.destination?.iata_code &&
            typeof segment.departing_at === "string" &&
            typeof segment.arriving_at === "string"
        )
    )
  );
}

export async function searchFlights(
  request: FlightSearchRequest,
  signal?: AbortSignal
): Promise<FlightSearchResponse> {
  const normalized = normalizeFlightSearchRequest(request);
  validateFlightSearchRequest(normalized);

  const response = await api.post<FlightSearchResponse>(
    FLIGHT_ENDPOINTS.SEARCH,
    normalized,
    {
      authenticated: false,
      retryOnUnauthorized: false,
      timeoutMs: 90000,
      signal,
    }
  );

  if (
    response?.success !== true ||
    typeof response.data?.id !== "string" ||
    !Array.isArray(response.data.offers)
  ) {
    throw new ApiError("Invalid flight search response.", 502);
  }

  return {
    ...response,
    data: {
      ...response.data,
      offers: response.data.offers.filter(isValidOffer),
    },
  };
}

export async function getFlightOffer(
  offerId: string,
  signal?: AbortSignal
): Promise<FlightOfferResponse> {
  const id = offerId.trim();

  if (!/^off_[a-zA-Z0-9]+$/.test(id)) {
    throw new ApiError("Invalid flight offer ID.", 422);
  }

  const response = await api.get<FlightOfferResponse>(
    `${FLIGHT_ENDPOINTS.OFFER}/${encodeURIComponent(id)}`,
    {
      authenticated: false,
      retryOnUnauthorized: false,
      timeoutMs: 30000,
      signal,
    }
  );

  if (
    response?.success !== true ||
    response.data?.id !== id ||
    !isValidOffer(response.data)
  ) {
    throw new ApiError("Invalid flight offer response.", 502);
  }

  return response;
}

export function isFlightOfferExpired(offer: FlightOffer): boolean {
  const expiresAt = Date.parse(offer.expires_at);
  return Number.isNaN(expiresAt) || expiresAt <= Date.now();
}

export function getAvailableFlightOffers(
  offers: FlightOffer[]
): FlightOffer[] {
  return offers.filter(
    (offer) => offer.partial !== true && !isFlightOfferExpired(offer)
  );
}

export const flightService = {
  searchFlights,
  getFlightOffer,
  normalizeFlightSearchRequest,
  validateFlightSearchRequest,
  isFlightOfferExpired,
  getAvailableFlightOffers,
};

export default flightService;