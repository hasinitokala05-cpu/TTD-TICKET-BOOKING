# DarshanEase local slot management

## Run locally

Start the local MongoDB replica set with `docker compose up -d mongodb`, then run `node backend/server.mjs` from the project root and open `http://127.0.0.1:4174/`. Set `MONGODB_URI` in `backend/.env`; the local Compose service uses a single-node replica set so MongoDB transactions are available. The server binds to loopback by default.

## Configure dates and capacities

Edit `backend/data/slot-seed.json` directly during development:

- `dates`: the exact booking dates to seed.
- `timeSlots`: configured local time windows and DarshanEase seat capacity per window.
- `templeIds`: the 9 catalog temple IDs receiving those local windows.

These are DarshanEase-configured windows and counts only. They are not official temple timings, seva quotas, or temple inventory. Seat counts are shared across the selected DarshanEase activity types, not separate official quotas.

On server start, seed configuration upserts configured slots without resetting booked counts, and deactivates future slots removed from the configuration. The server refuses to lower a slot's capacity below its existing booking count. Profiles, booking records, and capacity counters persist in MongoDB.

## Booking behavior

`GET /api/slots?templeId=<id>` returns remaining seats and `OPEN`/`FULL` status based on MongoDB slot records. `POST /api/bookings` uses a MongoDB transaction and a conditional capacity update to atomically reserve seats and insert a confirmed DarshanEase allocation. A unique per-user request key makes retries idempotent. Quantity is limited to 1–6. Over-capacity requests are rejected without changing the stored count. Cancellation updates the booking and releases capacity in the same transaction.

The frontend includes a simulated checkout step with a non-payable demo QR. It collects no payment credentials, calls no payment gateway, and processes no real charge; the database booking remains unpaid. These DarshanEase bookings do not confirm official availability, issue a temple ticket, or guarantee temple entry. They are stored with the `DARSHANEASE_MANAGED` provider and are never represented as TTD/temple-issued tickets. TTD's official booking portal is shown as a separate link on the temple page.

Run `npm --prefix backend run test:booking` to validate capacity limits, idempotent booking creation, confirmed status, cancellation, and capacity release against the configured MongoDB replica set.
