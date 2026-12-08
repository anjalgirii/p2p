import { allowsOrigin, config } from "./config.ts";
import { verifyPurchase } from "./purchase.ts";
import { metrics } from "./metrics.ts";
import { accounts, Rejection, type Viewer } from "./accounts.ts";
import { createHash, randomBytes, randomUUID, scryptSync } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  conversions,
  initialBalance,
  isFinished,
  precision,
  seedOffers,
  tradeWindow,
  unitsFor,
} from "../src/market.ts";
import type { Asset, Currency, Entry, Message, Offer, Trade } from "../src/market.ts";

type Input = Record<string, unknown>;
type SavedOffer = { owner: string; offer: Offer };
type StoredMessage = Message & { author?: string };
type SharedTrade = Omit<Trade, "messages" | "feedback"> & {
  buyer: string;
  seller: string;
  offerId: string;
  messages: StoredMessage[];
  feedback: Record<string, string>;
};
type Session = Viewer;
const db = new DatabaseSync(process.env.RELAY_DB ?? "relay.sqlite");
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 3000;
  CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, name TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS offers (id TEXT PRIMARY KEY, owner TEXT NOT NULL, json TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS trades (id TEXT PRIMARY KEY, offer_id TEXT NOT NULL, buyer TEXT NOT NULL, seller TEXT NOT NULL, json TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS trades_buyer ON trades(buyer);
  CREATE INDEX IF NOT EXISTS trades_seller ON trades(seller);
  CREATE INDEX IF NOT EXISTS trades_offer ON trades(offer_id);
  CREATE TABLE IF NOT EXISTS entries (owner TEXT NOT NULL, json TEXT NOT NULL);
`);

const purchaseRequired = existsSync(new URL("../envato-edition", import.meta.url));
const identity = accounts(db, !purchaseRequired);
db.exec(
  "CREATE TABLE IF NOT EXISTS installation (id INTEGER PRIMARY KEY CHECK(id=1),name TEXT NOT NULL,wordmark TEXT NOT NULL,samples INTEGER NOT NULL)",
);
db.exec("CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
db.prepare("INSERT OR IGNORE INTO app_settings VALUES ('trading_enabled','1')").run();
const tradingEnabled = () =>
  db.prepare("SELECT value FROM app_settings WHERE key='trading_enabled'").get()?.value === "1";
function setupStatus() {
  const row = db.prepare("SELECT name,wordmark,samples FROM installation WHERE id=1").get();
  return {
    purchaseRequired,
    installed: Boolean(row || db.prepare("SELECT 1 FROM accounts WHERE role='admin'").get()),
    name: String(row?.name ?? "Relay"),
    wordmark: String(row?.wordmark ?? "relay"),
    samples: row ? Boolean(row.samples) : true,
  };
}
const setupKey = setupStatus().installed ? "" : randomBytes(24).toString("hex");
function authorizeSetup(input: Input) {
  requireValue(!setupStatus().installed, "Installation is already complete.", 409);
  requireValue(
    setupKey && input.key === setupKey,
    "Use the setup link or key from the server terminal.",
    403,
  );
}
function install(input: Input) {
  authorizeSetup(input);
  const name = text(input.name),
    wordmark = text(input.wordmark),
    email = text(input.email).toLowerCase();
  const password = input.password;
  requireValue(
    name && name.length <= 48 && wordmark && wordmark.length <= 24,
    "Enter a name and a short wordmark.",
  );
  requireValue(
    email.length <= 254 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      typeof password === "string" &&
      password.length >= 12 &&
      password.length <= 200,
    "Enter a valid email and a password of 12–200 characters.",
  );
  requireValue(typeof input.samples === "boolean", "Choose a starting dataset.");
  requireValue(
    !db.prepare("SELECT id FROM accounts WHERE email=?").get(email),
    "Choose an unused administrator email.",
    409,
  );
  const id = randomUUID(),
    salt = randomBytes(16).toString("hex");
  const digest = scryptSync(password, salt, 64).toString("hex");
  db.prepare("INSERT INTO sessions VALUES (?,?)").run(id, "Administrator");
  db.prepare("INSERT INTO accounts(id,email,role,salt,digest) VALUES (?,?,?,?,?)").run(
    id,
    email,
    "admin",
    salt,
    digest,
  );
  db.prepare("INSERT INTO installation VALUES (1,?,?,?)").run(
    name,
    wordmark,
    Number(input.samples),
  );
  if (input.samples)
    adminAction("/api/admin/samples", {}, { id, name: "Administrator", role: "admin", email });
  return {};
}
function requireValue(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new Rejection(message, status);
}
const json = <T>(row: Record<string, unknown>): T => JSON.parse(String(row.json));
const dollars = (value: number) => Math.round(value * 100) / 100;
const digits = (value: unknown) =>
  typeof value === "number"
    ? value
    : typeof value === "string" && value.trim()
      ? Number(value)
      : NaN;
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const assetOf = (value: unknown): Asset => {
  requireValue(value === "BTC" || value === "USDT", "Choose BTC or USDT.");
  return value;
};

const tradeRows = (id: string) =>
  db
    .prepare("SELECT json FROM trades WHERE buyer=? OR seller=?")
    .all(id, id)
    .map(json<SharedTrade>);
const forOffer = (id: string) =>
  db
    .prepare("SELECT json FROM trades WHERE offer_id=?")
    .all(id)
    .map(json<SharedTrade>);
const entriesFor = (id: string) =>
  db
    .prepare("SELECT json FROM entries WHERE owner=?")
    .all(id)
    .map(json<Entry>)
    .sort((a, b) => b.time - a.time);
const storeEntry = (owner: string, entry: Entry) =>
  db.prepare("INSERT INTO entries VALUES (?,?)").run(owner, JSON.stringify(entry));
function saveTrade(trade: SharedTrade) {
  db.prepare(
    "INSERT INTO trades VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json",
  ).run(trade.id, trade.offerId, trade.buyer, trade.seller, JSON.stringify(trade));
}
function refresh(trade: SharedTrade) {
  if (
    !["Awaiting escrow", "Awaiting payment"].includes(trade.status) ||
    Date.now() < trade.created + tradeWindow
  )
    return trade;
  trade.status = "Expired";
  trade.messages.push({ text: "The payment window expired.", time: Date.now() });
  saveTrade(trade);
  return trade;
}
function offerRecord(id: string): SavedOffer | undefined {
  const row = db.prepare("SELECT owner,json FROM offers WHERE id=?").get(id);
  if (row) return { owner: String(row.owner), offer: json<Offer>(row) };
  if (!setupStatus().samples) return undefined;
  const offer = seedOffers.find((candidate) => candidate.id === id);
  return offer && { owner: "", offer };
}
function offerView(record: SavedOffer, viewer: Session): Offer {
  const { owner, offer } = record;
  if (!owner) return offer;
  const accountStatus = db.prepare("SELECT status FROM accounts WHERE id=?").get(owner)?.status;
  const used = forOffer(offer.id)
    .map(refresh)
    .filter((t) => !["Canceled", "Expired"].includes(t.status))
    .reduce((sum, t) => sum + t.units, 0);
  const remaining = Math.max(0, (offer.capacity ?? 0) - used);
  const max = Math.min(offer.max, Math.floor((remaining * offer.price + 1e-8) * 100) / 100);
  return {
    ...offer,
    merchantId: createHash("sha256").update(owner).digest("hex").slice(0, 24),
    own: owner === viewer.id,
    max: owner === viewer.id ? offer.max : max,
    paused:
      offer.paused || accountStatus === "suspended" || (owner !== viewer.id && max < offer.min),
  };
}
function tradeView(trade: SharedTrade, viewer: string): Trade {
  const {
    offer,
    id,
    amount,
    units,
    status,
    created,
    seller,
    buyer,
    messages,
    feedback,
    simulated,
  } = trade;
  const isBuyer = buyer === viewer;
  const peer = db.prepare("SELECT name FROM sessions WHERE id=?").get(isBuyer ? seller : buyer);
  const name = peer ? String(peer.name) : offer.name;
  const initials = peer
    ? name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : offer.initials;
  return {
    id,
    amount,
    units,
    status,
    created,
    simulated,
    feedback: feedback[viewer],
    offer: { ...offer, name, initials, side: isBuyer ? "Buy" : "Sell" },
    messages: messages.map(({ text, time, author }) => ({
      text,
      time,
      ...(author ? { own: author === viewer } : {}),
    })),
  };
}
function state(viewer: Session) {
  const trades = tradeRows(viewer.id)
    .map(refresh)
    .sort((a, b) => b.created - a.created);
  const offers = db
    .prepare("SELECT owner,json FROM offers ORDER BY rowid DESC")
    .all()
    .map((row) => offerView({ owner: String(row.owner), offer: json<Offer>(row) }, viewer))
    .filter((offer) => offer.own || !offer.paused);
  return {
    role: viewer.role,
    email: viewer.email,
    name: viewer.name,
    offers: [...offers, ...(setupStatus().samples ? seedOffers : [])],
    trades: trades.map((t) => tradeView(t, viewer.id)),
    entries: entriesFor(viewer.id),
  };
}
function available(id: string, asset: Asset) {
  const used = tradeRows(id)
    .map(refresh)
    .filter((t) => t.seller === id && t.offer.asset === asset && !isFinished(t.status))
    .reduce((sum, t) => sum + t.units, 0);
  return (
    initialBalance(asset) +
    entriesFor(id)
      .filter((e) => e.asset === asset)
      .reduce((sum, e) => sum + e.units, 0) -
    used
  );
}

function publish(input: Input, viewer: Session) {
  const editId = text(input.id);
  const existing = editId ? offerRecord(editId) : undefined;
  requireValue(!editId || existing?.owner === viewer.id, "Offer not found.", 404);
  const asset = assetOf(input.asset);
  const side = input.side === "Sell" ? "Buy" : "Sell";
  requireValue(input.side === "Buy" || input.side === "Sell", "Choose a trading direction.");
  const method = text(input.method);
  requireValue(
    ["Bank transfer", "Wise", "PayPal", "Revolut"].includes(method),
    "Choose a supported demo payment method.",
  );
  const min = digits(input.min),
    max = digits(input.max),
    capacity = digits(input.available),
    margin = digits(input.margin);
  const terms = text(input.terms);
  requireValue(
    Number.isFinite(margin) &&
      Math.abs(margin) <= 50 &&
      min >= 0.01 &&
      max >= min &&
      max <= 1_000_000 &&
      dollars(min) === min &&
      dollars(max) === max &&
      capacity > 0 &&
      capacity <= 1_000_000 &&
      terms.length > 0 &&
      terms.length <= 1000,
    "Enter valid limits, availability, margin and terms.",
  );
  if (existing && forOffer(editId).length)
    requireValue(
      existing.offer.asset === asset && existing.offer.side === side,
      "Publish a new offer to change the asset or direction of an offer with trades.",
    );
  const price = (asset === "BTC" ? 67000 : 1) * (1 + margin / 100);
  requireValue(capacity * price >= min, "Available crypto must cover the minimum trade.");
  const id = editId || randomUUID();
  const offer: Offer = {
    id,
    name: viewer.name,
    initials: viewer.name
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase(),
    color: "#e2efe8",
    trades: 0,
    rating: 0,
    method,
    asset,
    side,
    currency: "USD",
    price,
    min,
    max,
    capacity,
    terms,
    paused: existing?.offer.paused,
    version: (existing?.offer.version ?? 0) + 1,
  };
  db.prepare(
    "INSERT INTO offers VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json",
  ).run(id, viewer.id, JSON.stringify(offer));
  return { id };
}
function startTrade(input: Input, viewer: Session) {
  requireValue(tradingEnabled(), "New trades are temporarily paused by marketplace staff.", 503);
  const requestId = text(input.requestId);
  requireValue(/^[0-9a-f-]{36}$/.test(requestId), "Open the offer again before starting a trade.");
  const id = `RL-${createHash("sha256")
    .update(viewer.id + requestId)
    .digest("hex")
    .slice(0, 24)}`;
  if (db.prepare("SELECT id FROM trades WHERE id=?").get(id)) return { id };
  const record = offerRecord(text(input.id));
  requireValue(record && record.owner !== viewer.id, "This offer is unavailable.", 404);
  const offer = offerView(record, viewer);
  requireValue(
    offer.side !== "Sell" || viewer.role === "seller" || viewer.role === "admin",
    "Seller access required.",
    403,
  );
  requireValue(
    !offer.paused && input.version === offer.version,
    "This offer changed. Reopen it and review the latest quote.",
    409,
  );
  const currency = text(input.currency) as Currency;
  requireValue(
    Object.prototype.hasOwnProperty.call(conversions, currency) && input.accepted === true,
    "Choose a supported currency and accept the terms.",
  );
  const rate = conversions[currency];
  const amount = digits(input.amount);
  const min = Math.ceil(offer.min * rate * 100 - 1e-8) / 100;
  const max = Math.floor(offer.max * rate * 100 + 1e-8) / 100;
  requireValue(
    amount >= min && amount <= max && dollars(amount) === amount,
    "Amount is outside the available offer limits.",
  );
  const units = unitsFor(amount, offer.price * rate, offer.asset);
  requireValue(units > 0, "Amount is too small.");
  const buyer = offer.side === "Buy" ? viewer.id : record.owner;
  const seller = offer.side === "Sell" ? viewer.id : record.owner;
  if (seller)
    requireValue(
      units <= available(seller, offer.asset) + 1e-10,
      "The seller has insufficient available demo balance.",
      409,
    );
  saveTrade({
    id,
    buyer,
    seller,
    offerId: offer.id,
    simulated: !record.owner,
    amount,
    units,
    status: "Awaiting escrow",
    created: Date.now(),
    offer: { ...offer, currency, price: offer.price * rate, min, max },
    messages: [{ text: "Demo trade created. Use simulated payment only.", time: Date.now() }],
    feedback: {},
  });
  return { id };
}
function settle(trade: SharedTrade, now: number) {
  const asset = trade.offer.asset;
  const received = Math.floor(trade.units * precision(asset) * 0.995) / precision(asset);
  if (trade.seller)
    storeEntry(trade.seller, {
      id: trade.id,
      asset,
      units: -trade.units,
      label: "Sell trade completed",
      time: now,
    });
  if (trade.buyer)
    storeEntry(trade.buyer, {
      id: trade.id,
      asset,
      units: received,
      label: "Buy trade completed",
      time: now,
    });
}
function tradeAction(input: Input, viewer: Session) {
  const row = db
    .prepare("SELECT json FROM trades WHERE id=? AND (buyer=? OR seller=?)")
    .get(text(input.id), viewer.id, viewer.id);
  requireValue(row, "Trade not found.", 404);
  const trade = refresh(json<SharedTrade>(row));
  const action = input.action;
  const now = Date.now();
  if (action === "message") {
    const message = text(input.message);
    requireValue(
      message.length > 0 && message.length <= 1000,
      "Enter a message of up to 1,000 characters.",
    );
    trade.messages.push({ text: message, time: now, author: viewer.id });
  } else if (action === "feedback") {
    const value = text(input.value);
    requireValue(
      trade.status === "Completed" && ["Positive", "Negative"].includes(value),
      "Feedback is available after completion.",
    );
    trade.feedback[viewer.id] = value;
  } else {
    const actor = (id: string) => id === viewer.id || (trade.simulated && id === "");
    const allowed =
      (action === "fund" && trade.status === "Awaiting escrow" && actor(trade.seller)) ||
      (action === "paid" && trade.status === "Awaiting payment" && actor(trade.buyer)) ||
      (action === "complete" && trade.status === "Payment sent" && actor(trade.seller)) ||
      (action === "cancel" && ["Awaiting escrow", "Awaiting payment"].includes(trade.status)) ||
      (action === "dispute" && trade.status === "Payment sent");
    requireValue(allowed, "This action is unavailable for the current trade status or role.", 409);
    if (action === "fund") trade.status = "Awaiting payment";
    if (action === "paid") trade.status = "Payment sent";
    if (action === "cancel") trade.status = "Canceled";
    if (action === "dispute") {
      const reason = text(input.reason);
      requireValue(
        reason.length > 0 && reason.length <= 1000,
        "Enter a dispute reason of up to 1,000 characters.",
      );
      trade.status = "Disputed";
      trade.messages.push({ text: `Demo dispute: ${reason}`, time: now, author: viewer.id });
    }
    if (action === "complete") {
      trade.status = "Completed";
      settle(trade, now);
    }
    trade.messages.push({ text: `Demo trade status: ${trade.status}`, time: now });
  }
  saveTrade(trade);
  return {};
}
function audit(viewer: Session, action: string, subject: string, detail: string) {
  db.prepare("INSERT INTO audit VALUES (?,?,?,?,?)").run(
    Date.now(),
    viewer.email ?? viewer.name,
    action,
    subject,
    detail,
  );
}
function adminOverview(days: number) {
  const trades = db
    .prepare("SELECT json FROM trades ORDER BY rowid DESC")
    .all()
    .map(json<SharedTrade>)
    .map(refresh);
  return {
    stats: metrics(trades, days),
    trades: trades
      .sort((a, b) => b.created - a.created)
      .map((t) => ({
        id: t.id,
        status: t.status,
        created: t.created,
        amount: t.amount,
        currency: t.offer.currency,
        asset: t.offer.asset,
        method: t.offer.method,
        messages:
          t.status === "Disputed"
            ? t.messages.map((m) => ({
                text: m.text,
                time: m.time,
                from: !m.author ? "System" : m.author === t.buyer ? "Buyer" : "Seller",
              }))
            : [],
      })),
    users: db
      .prepare(
        "SELECT a.email,a.role,a.status,s.name FROM accounts a JOIN sessions s ON s.id=a.id ORDER BY a.email",
      )
      .all(),
    offers: db
      .prepare(
        "SELECT o.id,o.owner,o.json,a.email,a.status,s.name FROM offers o JOIN accounts a ON a.id=o.owner JOIN sessions s ON s.id=o.owner ORDER BY o.rowid DESC",
      )
      .all()
      .map((row) => {
        const offer = json<Offer>(row);
        return {
          id: String(row.id),
          owner: String(row.email),
          name: String(row.name),
          asset: offer.asset,
          side: offer.side,
          price: offer.price,
          min: offer.min,
          max: offer.max,
          capacity: offer.capacity,
          method: offer.method,
          paused: Boolean(offer.paused) || row.status === "suspended",
        };
      }),
    tradingEnabled: tradingEnabled(),
    audit: db.prepare("SELECT * FROM audit ORDER BY rowid DESC LIMIT 100").all(),
  };
}
function adminAction(path: string, input: Input, viewer: Session) {
  if (path === "/api/admin/trading") {
    requireValue(typeof input.enabled === "boolean", "Choose whether new trades are enabled.");
    db.prepare("UPDATE app_settings SET value=? WHERE key='trading_enabled'").run(
      input.enabled ? "1" : "0",
    );
    audit(
      viewer,
      input.enabled ? "Resume new trades" : "Pause new trades",
      "Marketplace",
      input.enabled
        ? "New trade starts are enabled."
        : "Only new trade starts are paused; existing trades can continue.",
    );
    return {};
  }
  if (path === "/api/admin/account-status") {
    const email = text(input.email),
      status = text(input.status);
    const target = db.prepare("SELECT id,role,status FROM accounts WHERE email=?").get(email);
    requireValue(
      target && target.role !== "admin" && ["active", "suspended"].includes(status),
      "Choose a non-admin account and a valid status.",
    );
    db.prepare("UPDATE accounts SET status=? WHERE email=?").run(status, email);
    if (status === "suspended") {
      db.prepare("DELETE FROM logins WHERE account=?").run(String(target.id));
      for (const row of db
        .prepare("SELECT id,json FROM offers WHERE owner=?")
        .all(String(target.id))) {
        const offer = json<Offer>(row);
        offer.paused = true;
        offer.version = (offer.version ?? 0) + 1;
        db.prepare("UPDATE offers SET json=? WHERE id=?").run(
          JSON.stringify(offer),
          String(row.id),
        );
      }
    }
    audit(
      viewer,
      status === "suspended" ? "Suspend account" : "Reactivate account",
      email,
      String(target.status) + " → " + status,
    );
    return {};
  }
  if (path === "/api/admin/offer") {
    const id = text(input.id),
      action = text(input.action);
    const row = db
      .prepare(
        "SELECT o.owner,o.json,a.status FROM offers o JOIN accounts a ON a.id=o.owner WHERE o.id=?",
      )
      .get(id);
    requireValue(
      row && ["pause", "resume"].includes(action),
      "Choose an offer and a valid moderation action.",
      404,
    );
    requireValue(
      action === "pause" || row.status === "active",
      "Reactivate the seller account before resuming its offers.",
      409,
    );
    const offer = json<Offer>(row);
    offer.paused = action === "pause";
    offer.version = (offer.version ?? 0) + 1;
    db.prepare("UPDATE offers SET json=? WHERE id=?").run(JSON.stringify(offer), id);
    audit(viewer, action === "pause" ? "Pause offer" : "Resume offer", id, String(row.owner));
    return {};
  }
  if (path === "/api/admin/role") {
    const email = text(input.email),
      role = text(input.role);
    const target = db.prepare("SELECT id,role FROM accounts WHERE email=?").get(email);
    requireValue(
      target && target.role !== "admin" && ["buyer", "seller"].includes(role),
      "Choose a buyer or seller account.",
    );
    db.prepare("UPDATE accounts SET role=? WHERE email=?").run(role, email);
    if (role === "buyer")
      for (const row of db
        .prepare("SELECT id,json FROM offers WHERE owner=?")
        .all(String(target.id))) {
        const offer = json<Offer>(row);
        offer.paused = true;
        offer.version = (offer.version ?? 0) + 1;
        db.prepare("UPDATE offers SET json=? WHERE id=?").run(
          JSON.stringify(offer),
          String(row.id),
        );
      }
    audit(viewer, "Role change", email, target.role + " → " + role);
    return {};
  }
  if (path === "/api/admin/resolve") {
    const row = db.prepare("SELECT json FROM trades WHERE id=?").get(text(input.id));
    const reason = text(input.reason),
      decision = text(input.decision);
    requireValue(
      row &&
        reason.length >= 5 &&
        reason.length <= 1000 &&
        ["release", "refund"].includes(decision),
      "Select a decision and give a reason (5–1,000 characters).",
    );
    const trade = json<SharedTrade>(row);
    requireValue(trade.status === "Disputed", "This dispute has already closed.", 409);
    trade.status = decision === "release" ? "Completed" : "Canceled";
    const time = Date.now();
    if (decision === "release") settle(trade, time);
    trade.messages.push(
      { text: "Staff decision: " + decision + ". " + reason, time },
      { text: "Demo trade status: " + trade.status, time },
    );
    saveTrade(trade);
    audit(viewer, "Dispute " + decision, trade.id, reason);
    return {};
  }
  if (path === "/api/admin/samples") {
    requireValue(
      !db.prepare("SELECT 1 FROM audit WHERE action='Loaded sample history'").get(),
      "Sample history already loaded.",
      409,
    );
    const now = Date.now();
    for (let i = 0; i < 64; i++) {
      const offer = seedOffers[(i * 7) % seedOffers.length],
        amount = 100 + ((i * 71) % 900);
      const status =
        i % 13 === 0
          ? "Disputed"
          : i % 9 === 0
            ? "Expired"
            : i % 7 === 0
              ? "Canceled"
              : "Completed";
      const created = now - ((i * i + 3 * i) % 30) * 86400000 - (i + 1) * 600000;
      const buyer = "sample-buyer-" + i,
        seller = "sample-seller-" + i;
      const trade: SharedTrade = {
        id: "SAMPLE-" + String(i + 1).padStart(3, "0"),
        offerId: offer.id,
        buyer,
        seller,
        offer,
        amount,
        units: unitsFor(amount, offer.price, offer.asset),
        created,
        status,
        simulated: true,
        feedback: {},
        messages: [
          { time: created, text: "Sample trade opened." },
          {
            time: created + (4 + (i % 19)) * 60000,
            text:
              status === "Disputed"
                ? "Demo dispute: Seller requests a payment reference."
                : "Demo trade status: " + status,
          },
        ],
      };
      saveTrade(trade);
      if (status === "Completed") settle(trade, trade.messages[1].time);
    }
    audit(viewer, "Loaded sample history", "Demo dataset", "64 illustrative trades");
    return {};
  }
  throw new Rejection("Unknown staff action.", 404);
}
function mutate(path: string, input: Input, viewer: Session) {
  if (path.startsWith("/api/admin/")) return adminAction(path, input, viewer);
  if (path === "/api/offers/save") return publish(input, viewer);
  if (path === "/api/trades/start") return startTrade(input, viewer);
  if (path === "/api/trades/action") return tradeAction(input, viewer);
  if (path === "/api/offers/manage") {
    const id = text(input.id);
    const record = offerRecord(id);
    requireValue(record?.owner === viewer.id, "Offer not found.", 404);
    if (input.action === "delete") db.prepare("DELETE FROM offers WHERE id=?").run(id);
    else {
      requireValue(input.action === "pause" || input.action === "resume", "Unknown offer action.");
      const offer = {
        ...record.offer,
        paused: input.action === "pause",
        version: (record.offer.version ?? 0) + 1,
      };
      db.prepare("UPDATE offers SET json=? WHERE id=?").run(JSON.stringify(offer), id);
    }
    return {};
  }
  if (path === "/api/profile") {
    const name = text(input.name);
    requireValue(
      name.length > 0 && name.length <= 50,
      "Enter a display name of up to 50 characters.",
    );
    db.prepare("UPDATE sessions SET name=? WHERE id=?").run(name, viewer.id);
    for (const row of db.prepare("SELECT id,json FROM offers WHERE owner=?").all(viewer.id)) {
      const offer = json<Offer>(row);
      offer.name = name;
      offer.initials = name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase();
      db.prepare("UPDATE offers SET json=? WHERE id=?").run(JSON.stringify(offer), String(row.id));
    }
    return {};
  }
  if (path === "/api/withdraw") {
    const asset = assetOf(input.asset);
    const units = digits(input.units);
    requireValue(
      units > (asset === "BTC" ? 0.00001 : 1) &&
        units <= available(viewer.id, asset) &&
        text(input.destination).length > 0,
      "Enter a destination label and an amount within your available demo balance.",
    );
    storeEntry(viewer.id, {
      id: randomUUID(),
      asset,
      units: -units,
      label: "Simulated withdrawal (not broadcast)",
      time: Date.now(),
    });
    return {};
  }
  throw new Rejection("Route not found.", 404);
}

async function readInput(req: IncomingMessage): Promise<Input> {
  requireValue(req.headers["content-type"] === "application/json", "Expected JSON.", 415);
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    requireValue(Buffer.byteLength(raw) <= 8192, "Request is too large.", 413);
  }
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Rejection("Invalid JSON.");
  }
  requireValue(
    input && typeof input === "object" && !Array.isArray(input),
    "Expected a JSON object.",
  );
  return input as Input;
}
function send(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}
const dist = resolve("dist");
const mime: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".png": "image/png",
  ".txt": "text/plain",
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const path = url.pathname;
    if (path === "/api/setup" && req.method === "GET") {
      send(res, 200, setupStatus());
      return;
    }
    if (path.startsWith("/api/") && path !== "/api/setup")
      requireValue(setupStatus().installed, "Finish installation first.", 503);
    if (req.method === "GET" && path === "/api/admin/overview") {
      requireValue(identity.viewer(req).role === "admin", "Administrator access required.", 403);
      const days = Number(url.searchParams.get("days") ?? 30);
      requireValue([7, 30, 90].includes(days), "Unsupported date range.");
      send(res, 200, adminOverview(days));
      return;
    }
    if (path.startsWith("/api/")) {
      if (req.method === "GET" && path === "/api/state") {
        send(res, 200, state(identity.viewer(req)));
        return;
      }
      requireValue(req.method === "POST", "Method not allowed.", 405);
      requireValue(
        allowsOrigin(req.headers.origin, req.headers.host),
        "Wrong request origin.",
        403,
      );
      const input = await readInput(req);
      if (path.startsWith("/api/auth/")) {
        send(res, 200, await identity.auth(path.slice(10), input, req, res));
        return;
      }
      const viewer = identity.viewer(req);
      requireValue(path === "/api/setup" || viewer.role !== "guest", "Sign in to continue.", 401);
      if (path.startsWith("/api/admin/"))
        requireValue(viewer.role === "admin", "Administrator access required.", 403);
      if (path.startsWith("/api/offers/"))
        requireValue(
          viewer.role === "seller" || viewer.role === "admin",
          "Seller access is required to publish or manage offers.",
          403,
        );
      if (path === "/api/setup") {
        authorizeSetup(input);
        if (purchaseRequired) await verifyPurchase(input.purchaseCode);
      }
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = path === "/api/setup" ? install(input) : mutate(path, input, viewer);
        db.exec("COMMIT");
        send(res, 200, result);
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return;
    }
    requireValue(req.method === "GET" || req.method === "HEAD", "Method not allowed.", 405);
    const file = resolve(dist, "." + (path === "/" ? "/index.html" : decodeURIComponent(path)));
    requireValue(
      file.startsWith(dist + sep) && existsSync(file) && statSync(file).isFile(),
      "Not found.",
      404,
    );
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") res.end();
    else createReadStream(file).pipe(res);
  } catch (error) {
    if (error instanceof Rejection) send(res, error.status, { error: error.message });
    else {
      console.error(error);
      send(res, 500, { error: "Marketplace request failed." });
    }
  }
}).listen(config.port, config.bindHost, () => {
  const origin = config.publicOrigin ?? "http://127.0.0.1:" + config.port;
  console.log("Marketplace: " + origin);
  console.log(`Listening on ${config.bindHost}:${config.port}`);
  if (setupKey) console.log("Private setup link: " + origin + "/#install=" + setupKey);
});
