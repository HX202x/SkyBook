# SkyBook

SkyBook is a full-stack flight booking demo. It uses Duffel test offers to demonstrate search, passenger profiles, flight holds and simulated payments. The demo never charges a card or issues a ticket.

## What to try

1. Register and sign in.
2. Open **Passengers** and add a traveller with a fictional name, email and international phone number.
3. Use **Flights** to search for a future itinerary and open a **Demo-bookable** offer.
4. Select the required number of travellers and choose **Reserve in demo**.
5. Open the reservation in **My Bookings**. If it is held, choose **Run mock payment** and review the result.

Offer availability and whether a hold is supported depend on Duffel. Mock payments require a Duffel test token.

## Run locally

Use Node.js 22, Python 3.12 or 3.13, and a Duffel test access token. Copy `.env.example` to `.env` in the project root and set `DUFFEL_ACCESS_TOKEN`. The default SQLite setup requires no separate database. Set `SECRET_KEY` to a generated value if you want sessions to survive backend restarts.

In the backend directory, create a Python virtual environment and activate it:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

In another terminal, from the frontend directory:

```sh
npm ci
npm run dev
```

- Web app at [localhost:3000](http://localhost:3000)
- Interactive API documentation at [localhost:8000/docs](http://localhost:8000/docs)

Docker Compose can also start the frontend, API, PostgreSQL and Redis. Use a URL-safe value for `POSTGRES_PASSWORD` in `.env`, then run `docker compose up --build` from the project root.

## Architecture

| Layer | Responsibilities |
| --- | --- |
| Next.js, TypeScript, Tailwind CSS | Flight search and details, authentication, passenger profiles, bookings and payment results |
| FastAPI, Pydantic, SQLAlchemy | Authentication, resource ownership, validation, booking and payment state |
| Duffel test API | Flight offers and hold orders |
| SQLite or PostgreSQL | Users, passenger profiles, bookings and mock payment records |

The API rechecks price, expiry and passenger ownership before creating a hold. It records the booking before contacting Duffel so that an uncertain provider response can be shown separately from an outright failure.

## Checks

- Backend directory with the virtual environment active — `python -m pytest -q`
- Frontend directory — `npm run lint` and `npm run build`
