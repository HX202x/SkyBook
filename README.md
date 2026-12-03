# SkyBook

[![CI/CD](https://github.com/HX202x/SkyBook/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/HX202x/SkyBook/actions/workflows/ci-cd.yml)

**[Open the live SkyBook sandbox](https://skybook-sandbox-hx202x.onrender.com/)** �� Use fictional passenger details. The first visit may take about a minute while the free instance wakes up.

SkyBook is a full-stack flight booking demo. It uses Duffel test offers to demonstrate search, passenger profiles, flight holds, simulated payments and demo e-ticket issuance. Demo tickets are generated locally and cannot be used for travel.

## What to try

1. Register and sign in.
2. Open **Passengers** and add a traveller with a fictional name, email and international phone number.
3. Use **Flights** to search for a future itinerary and open a **Demo-bookable** offer.
4. Select the required number of travellers and choose **Reserve in demo**.
5. Open the reservation in **My Bookings**. If it is held, choose **Pay in demo**.
6. After payment succeeds, choose **Issue demo tickets** to confirm the demo booking and see a ticket number for each traveller.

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
| Next.js, TypeScript, Tailwind CSS | Flight search and details, authentication, passenger profiles, bookings, payment results and demo tickets |
| FastAPI, Pydantic, SQLAlchemy | Authentication, resource ownership, validation, booking and payment state |
| Duffel test API | Flight offers and hold orders |
| SQLite or PostgreSQL | Users, passenger profiles, bookings and mock payment records |

The API rechecks price, expiry and passenger ownership before creating a hold. It records the booking before contacting Duffel so that an uncertain provider response can be shown separately from an outright failure.

## Checks

- Backend directory with the virtual environment active �� `python -m pytest -q`
- Frontend directory �� `npm run lint` and `npm run build`

## CI/CD

Pull requests to `main` run the backend test suite, frontend lint and the production frontend build. After those checks pass on `main`, GitHub Actions builds both container images, checks that the API and frontend start, and publishes them to GitHub Container Registry.

| Image | Tag |
| --- | --- |
| `ghcr.io/hx202x/skybook-backend` | Full Git commit SHA |
| `ghcr.io/hx202x/skybook-frontend` | Full Git commit SHA |

Use the same commit tag for both images. The frontend image uses `http://localhost:8000` by default. To build for a hosted API, set the repository Actions variable `NEXT_PUBLIC_API_URL` before running the workflow. Container publishing uses the built-in GitHub Actions token.

## Hosted sandbox

The Render Blueprint runs Next.js and FastAPI in one web service. Browser requests use the same public origin, and the container accepts a Duffel test token only.

Create a Render Blueprint from this repository and set `DUFFEL_ACCESS_TOKEN` in Render's environment settings. Render generates the signing key. The free instance uses temporary SQLite storage, so demo accounts and bookings can be lost when the service restarts.
