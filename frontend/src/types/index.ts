
// ==========================================
// SkyBook �� Global TypeScript Types
// ==========================================


// ==========================================
// 1. Common Types
// ==========================================

export type ISODate = string;

export type ISODateTime = string;

export type CurrencyCode = string;

export type DecimalAmount = string;

export type CabinClass =
  | "economy"
  | "premium_economy"
  | "business"
  | "first";

export type TripType =
  | "round-trip"
  | "one-way";


// ==========================================
// 2. User and Authentication
// ==========================================

export interface User {
  id: number;
  full_name: string;
  email: string;
  is_active?: boolean;
  is_admin?: boolean;
  created_at?: ISODateTime;
  updated_at?: ISODateTime;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type?: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (
    credentials: LoginRequest
  ) => Promise<void>;

  register: (
    data: RegisterRequest
  ) => Promise<void>;

  logout: () => void;

  refreshUser: () => Promise<void>;
}


// ==========================================
// 3. Flight Search
// ==========================================

export interface FlightSearchRequest {
  origin: string;
  destination: string;
  departure_date: ISODate;
  return_date?: ISODate | null;
  adults: number;
  cabin_class: CabinClass;
}


// ==========================================
// 4. Airport and Airline
// ==========================================

export interface Airport {
  id?: string;
  iata_code: string;
  icao_code?: string | null;
  name: string;
  city_name?: string | null;
  iata_city_code?: string | null;
  iata_country_code?: string | null;
  time_zone?: string | null;
}

export interface Airline {
  id?: string;
  name: string;
  iata_code: string;
  logo_symbol_url?: string | null;
  logo_lockup_url?: string | null;
}

export interface Aircraft {
  id?: string;
  name: string;
  iata_code?: string | null;
}


// ==========================================
// 5. Flight Segments and Slices
// ==========================================

export interface FlightSegment {
  id: string;

  origin: Airport;
  destination: Airport;

  departing_at: ISODateTime;
  arriving_at: ISODateTime;

  duration?: string | null;

  marketing_carrier: Airline;

  marketing_carrier_flight_number: string;

  operating_carrier?: Airline | null;

  operating_carrier_flight_number?:
    | string
    | null;

  aircraft?: Aircraft | null;

  origin_terminal?: string | null;

  destination_terminal?: string | null;
}

export interface FlightSlice {
  id: string;

  origin: Airport;
  destination: Airport;

  duration?: string | null;

  segments: FlightSegment[];

  fare_brand_name?: string | null;
}


// ==========================================
// 6. Duffel Offer Types
// ==========================================

export interface OfferPassenger {
  id: string;
  type?: string | null;
  age?: number | null;
}

export interface PaymentRequirements {
  requires_instant_payment: boolean;

  payment_required_by?:
    | ISODateTime
    | null;

  price_guarantee_expires_at?:
    | ISODateTime
    | null;
}

export interface FlightOffer {
  id: string;

  owner: Airline;

  total_amount: DecimalAmount;
  total_currency: CurrencyCode;

  base_amount?: DecimalAmount | null;
  base_currency?: CurrencyCode | null;

  tax_amount?: DecimalAmount | null;
  tax_currency?: CurrencyCode | null;

  created_at?: ISODateTime;
  expires_at: ISODateTime;

  live_mode?: boolean;

  slices: FlightSlice[];

  passengers: OfferPassenger[];

  payment_requirements:
    PaymentRequirements;

  partial?: boolean;
}

export interface OfferRequestData {
  id: string;

  cabin_class?: CabinClass;

  offers: FlightOffer[];

  passengers?: OfferPassenger[];

  live_mode?: boolean;

  created_at?: ISODateTime;
}

export interface FlightSearchResponse {
  success: boolean;
  provider: string;
  data: OfferRequestData;
}

export interface FlightOfferResponse {
  success: boolean;
  provider: string;
  data: FlightOffer;
}


// ==========================================
// 7. Passenger Management
// ==========================================

export type PassengerTitle =
  | "mr"
  | "mrs"
  | "ms"
  | "miss"
  | "dr";

export type PassengerGender =
  | "m"
  | "f";

export interface PassengerCreateRequest {
  given_name: string;
  family_name: string;

  born_on: ISODate;

  title?: PassengerTitle | null;
  gender?: PassengerGender | null;

  email?: string | null;
  phone_number?: string | null;
}

export type PassengerUpdateRequest =
  Partial<PassengerCreateRequest>;

export interface Passenger
  extends PassengerCreateRequest {
  id: number;
  user_id: number;

  created_at: ISODateTime;
  updated_at: ISODateTime;
}


// ==========================================
// 8. Booking Management
// ==========================================

export type BookingStatus =
  | "pending"
  | "processing"
  | "held"
  | "confirmed"
  | "unknown"
  | "failed"
  | "expired"
  | "cancelled";

export interface BookingCreateRequest {
  offer_id: string;

  passenger_ids: number[];

  passenger_requirements?: Record<number, { title: PassengerTitle; gender: PassengerGender }>;

  expected_amount: DecimalAmount;

  expected_currency: CurrencyCode;
}

export interface BookingPassengerDetails {
  id?: number;
  passenger_id?: number;

  given_name: string;
  family_name: string;

  born_on?: ISODate;
  title?: PassengerTitle;
  gender?: PassengerGender;

  email?: string | null;
  phone_number?: string | null;
}

export interface BookingFlightDetails {
  slices?: FlightSlice[];

  owner?: Airline;

  [key: string]: unknown;
}

export interface BookingSummary {
  id: number;

  booking_reference: string;

  airline_reference: string | null;

  status: BookingStatus;

  total_amount: DecimalAmount;
  currency: CurrencyCode;

  created_at: ISODateTime;
}

export interface Booking
  extends BookingSummary {
  user_id: number;

  offer_id: string;

  duffel_order_id: string | null;

  passenger_details:
    BookingPassengerDetails[];

  flight_details:
    BookingFlightDetails;

  error_message?: string | null;

  mock_ticket_issuance?: {
    issued_at: ISODateTime;
    tickets: Array<{ ticket_number: string; passenger_name: string }>;
  } | null;

  updated_at: ISODateTime;
}


// ==========================================
// 9. Booking Price Change
// ==========================================

export interface PriceChangeDetail {
  message: string;

  total_amount: DecimalAmount;

  currency: CurrencyCode;
}


// ==========================================
// 10. Mock Payment
// ==========================================

export type PaymentStatus =
  | "pending"
  | "succeeded"
  | "failed";

export type PaymentMethod = "mock";

export interface PaymentCreateRequest {
  booking_id: number;

  simulate_failure?: boolean;
}

export interface Payment {
  id: number;

  payment_reference: string;

  booking_id: number;
  user_id: number;

  amount: DecimalAmount;

  currency: CurrencyCode;

  payment_method: PaymentMethod;

  status: PaymentStatus;

  failure_reason: string | null;

  created_at: ISODateTime;

  updated_at: ISODateTime;
}


// ==========================================
// 11. Pagination
// ==========================================

export interface PaginationParams {
  page?: number;
  page_size?: number;
}

export interface PaginatedResponse<T> {
  items: T[];

  total: number;

  page: number;

  page_size: number;
}

export type BookingListResponse =
  PaginatedResponse<BookingSummary>;

export type PaymentListResponse =
  PaginatedResponse<Payment>;

export interface PaymentListParams
  extends PaginationParams {
  booking_id?: number;
}


// ==========================================
// 12. API Error Handling
// ==========================================

export interface ValidationErrorItem {
  loc: Array<string | number>;

  msg: string;

  type: string;

  input?: unknown;

  ctx?: Record<string, unknown>;
}

export type ApiErrorDetail =
  | string
  | ValidationErrorItem[]
  | Record<string, unknown>;

export interface ApiErrorResponse {
  detail: ApiErrorDetail;
}


// ==========================================
// 13. API Client Configuration
// ==========================================

export interface ApiRequestOptions
  extends RequestInit {
  authenticated?: boolean;

  retryOnUnauthorized?: boolean;

  timeoutMs?: number;
}


// ==========================================
// 14. System Health
// ==========================================

export interface HealthResponse {
  status: string;

  service: string;
}

export interface ApiRootResponse {
  name: string;

  status: string;
}
