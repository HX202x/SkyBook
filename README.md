# SkyBook

[![CI/CD](https://github.com/HX202x/SkyBook/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/HX202x/SkyBook/actions/workflows/ci-cd.yml)

**[Open the live SkyBook sandbox](https://skybook-sandbox-hx202x.onrender.com/)** · Use fictional passenger details. The first visit may take about a minute while the free instance wakes up.

SkyBook is a full-stack flight booking demo. It uses Duffel test offers to demonstrate search, passenger profiles, flight holds, simulated payments and demo e-ticket issuance. Demo tickets are generated locally and cannot be used for travel.

## What to try

1. Register and sign in.
2. Open **Passengers** and add a traveller with a fictional name, email and international phone number.
3. Use **Flights** to search for a future itinerary and open a **Demo-bookable** offer.
4. Select the required number of travellers and choose **Reserve in demo**.
5. Open the reservation in **My Bookings**. If it is held, choose **Pay in demo**.
6. After payment succeeds, choose **Issue demo tickets** to confirm the demo booking and see a ticket number for each traveller.

Offer availability and whether a hold is supported depend on Duffel. Mock payments require a Duffel test token.

## Architecture

| Layer | Responsibilities |
| --- | --- |
| Next.js, TypeScript, Tailwind CSS | Flight search and details, authentication, passenger profiles, bookings, payment results and demo tickets |
| FastAPI, Pydantic, SQLAlchemy | Authentication, resource ownership, validation, booking and payment state |
| Duffel test API | Flight offers and hold orders |
| SQLite or PostgreSQL | Users, passenger profiles, bookings and mock payment records |

The API rechecks price, expiry and passenger ownership before creating a hold. It records the booking before contacting Duffel so that an uncertain provider response can be shown separately from an outright failure.
