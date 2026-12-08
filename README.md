# Relay marketplace

This project uses the original Relay export for the UI. Offers, trade rooms, messages, and simulated wallet activity are shared through a local Node.js server and stored in SQLite.

## Run locally

Use Node.js 22.18 or later and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm build && pnpm start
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
