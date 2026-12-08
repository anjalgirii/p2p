# Relay marketplace

This project uses the original Relay export for the UI. Offers, trade rooms, messages, and simulated wallet activity are shared through a local Node.js server and stored in SQLite.

## Run locally

Use Node.js 22.18 or later and npm.

```sh
npm ci
npm run build && npm start
```

Open http://127.0.0.1:4220. The server binds to localhost. Set `PORT` to change the port and `RELAY_DB` to change the SQLite file, which defaults to `relay.sqlite` in this folder. Back up the database using SQLite's backup facilities while the server is running.

## Try a shared trade

1. Register two accounts in separate browser profiles. Use the private setup link printed on first startup to set branding, provision the administrator and select a starting dataset. Sign in as that administrator, open Administration → Accounts and enable selling for one account.
2. In the seller's session, create a sell offer for BTC or USDT. Choose an amount the demo balance covers.
3. In the buyer's session, go to **Buy** and accept the offer. In the seller's session, open the new trade under **My trades**. Changes appear within about two seconds.
4. The seller marks the demo escrow funded, the buyer marks the demo payment sent, then the seller confirms simulated receipt. Both participants can send messages and see the final status.
5. To try a dispute, start a second trade and open the dispute after payment is marked. A dispute records the reason and stops completion. An administrator can refund or release the simulated funds in Administration → Disputes. Cancel is available before payment is marked.

Sample offers have an automated demo counterparty you can advance through the UI. Offers from another browser session require that participant's actions. All balances and payments are simulated. Signed-in sessions expire after seven days. Password recovery is not included.

## Administration

The operations panel includes date-range volume and completion analytics, dispute review with a recorded reason, role management, account suspension and reactivation, offer moderation, a new-trade pause switch, and CSV exports for trades, accounts, offers, and the audit log. Suspending an account revokes its active sessions and pauses its offers. Reactivation intentionally leaves offers paused for staff review. Pausing new trades does not interrupt open trades. Staff actions are recorded in the audit log.

This is a self-hosted demo script, not a custody or payment processing service. It does not provide production escrow, KYC, fiat rails, or a multi-instance database; deploy those only after replacing the simulated ledger and adding the necessary operational and compliance controls.

## Configure the port

Copy `.env.example` to `.env` in the application directory and set `PORT`. Run `npm start`. A `PORT` supplied by the hosting panel takes precedence. The default is `4220` on loopback.

## Hosting configuration

Set `RELAY_PUBLIC_URL` to the exact external origin, for example
`https://demo.example.com`. Open the private setup link printed after startup
on that origin. HTTPS public URLs enable Secure login cookies by default.

Use `RELAY_BIND_HOST=127.0.0.1` behind a reverse proxy running on the same server.
Use `RELAY_BIND_HOST=0.0.0.0` when a hosting platform routes traffic directly
to the app in a container. Point the router at `PORT`. Keep `RELAY_DB` on a
writable persistent volume. The CodeCanyon installer also needs the author's
`RELAY_ENVATO_VERIFIER_URL`. Set the marketplace name and wordmark in the wizard.

## Run with Docker Compose

From the application directory, copy `.env.example` to `.env`. For a public
deployment, set `RELAY_PUBLIC_URL=https://demo.yourdomain.com` and point
aaPanel's HTTPS reverse proxy at `http://127.0.0.1:4220`. Set
`RELAY_HOST_PORT=4221` and update the proxy target if port 4220 is occupied.
For local access on a custom port, set `RELAY_PUBLIC_URL` to the matching
localhost URL. For the CodeCanyon edition, set the author-supplied
`RELAY_ENVATO_VERIFIER_URL` before setup.

```sh
docker compose up -d --build
docker compose ps
docker compose logs relay
```

Open the private setup link printed in the logs. The container runs as a
non-root user and stores SQLite in the named `relay-data` volume. The port
is published only on the server's loopback interface for the reverse proxy.
Use `docker compose down` to stop it while retaining the database. The
`-v` option deletes the database volume.
