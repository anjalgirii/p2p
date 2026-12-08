import { useEffect, useRef, useState } from "react";
import { brand } from "../brand";

export async function request<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Request failed.");
  return result;
}
const field = "min-h-11 rounded-lg border border-[#ccd7c3] bg-white px-3 text-sm";
const button =
  "min-h-11 rounded-lg bg-[#294331] px-4 text-sm font-semibold text-white disabled:opacity-50";
export function SignIn({ done }: { done: () => void }) {
  const [register, setRegister] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        setBusy(true);
        setError("");
        try {
          await request("auth/" + (register ? "register" : "login"), values);
          done();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {register && (
        <label className="grid gap-1">
          Display name
          <input name="name" required maxLength={50} className={field} />
        </label>
      )}
      <label className="grid gap-1">
        Email
        <input type="email" name="email" required autoComplete="username" className={field} />
      </label>
      <label className="grid gap-1">
        Password
        <input
          name="password"
          type="password"
          required
          minLength={register ? 12 : 1}
          autoComplete={register ? "new-password" : "current-password"}
          className={field}
        />
      </label>
      {register && (
        <p className="text-sm text-slate-600">
          Use at least 12 characters. New accounts can buy. An administrator can enable selling.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className={button}>
        {register ? "Create buyer account" : "Sign in"}
      </button>
      <button
        type="button"
        onClick={() => {
          setRegister(!register);
          setError("");
        }}
      >
        {register ? "Already registered? Sign in" : "Create an account"}
      </button>
    </form>
  );
}
type User = { email: string; name: string; role: string; status: "active" | "suspended" };
type AdminOffer = {
  id: string;
  owner: string;
  name: string;
  asset: string;
  side: string;
  price: number;
  min: number;
  max: number;
  capacity: number;
  method: string;
  paused: boolean;
};
type Trade = {
  id: string;
  created: number;
  amount: number;
  currency: string;
  method: string;
  status: string;
  asset: string;
  messages: { text: string; time: number; from: string }[];
};
type Stats = {
  count: number;
  completed: number;
  volume: number;
  rate: number | null;
  median: number | null;
  buckets: { day: string; count: number; usd: number }[];
  methods: Record<string, number>;
  outcomes: Record<string, number>;
};
type Data = {
  stats: Stats;
  users: User[];
  trades: Trade[];
  offers: AdminOffer[];
  tradingEnabled: boolean;
  audit: { at: number; actor: string; action: string; subject: string; detail: string }[];
};
const usd = (v: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(v);
const date = (v: number) => new Date(v).toLocaleString();
const panel = "rounded-xl border border-[#dfe5d8] bg-white p-5";
function exportCsv(filename: string, rows: string[][]) {
  const escape = (value: string) => {
    const safe = /^[\s\uFEFF]*[=+@\-]/.test(value) ? "'" + value : value;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const csv = rows.map((row) => row.map((value) => escape(String(value))).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
function Bars({
  title,
  values,
  money = false,
}: {
  title: string;
  values: Record<string, number>;
  money?: boolean;
}) {
  const rows = Object.entries(values).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, r) => sum + r[1], 0);
  return (
    <section className={panel}>
      <h2 className="mb-4 font-semibold">{title}</h2>
      {!rows.length && <p>No activity in this period.</p>}
      {rows.map(([key, n]) => (
        <div key={key} className="mb-3">
          <p className="flex justify-between text-sm">
            <span>{key}</span>
            <strong>{money ? usd(n) : n}</strong>
          </p>
          <progress
            aria-label={key + " share of " + title}
            className="h-2 w-full accent-emerald-800"
            value={n}
            max={total || 1}
          />
        </div>
      ))}
    </section>
  );
}
export function Operations({ leave }: { leave: () => void }) {
  const [page, setPage] = useState("Overview"),
    [days, setDays] = useState(30),
    [data, setData] = useState<Data>(),
    [error, setError] = useState(""),
    [revision, reload] = useState(0),
    [busy, setBusy] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [query, search] = useState(""),
    [selected, select] = useState(""),
    [decision, decide] = useState("refund"),
    [reason, explain] = useState("");
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (selected) reviewHeading.current?.focus();
  }, [selected]);
  const [metric, setMetric] = useState<"usd" | "count">("usd");
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const value = await request<Data>("admin/overview?days=" + days);
        if (alive) {
          setData(value);
          setError("");
        }
      } catch (e) {
        if (alive) {
          setError((e as Error).message);
          setData(undefined);
        }
      }
    }
    void load();
    const timer = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [days, revision]);
  async function change(path: string, body: object) {
    setBusy(true);
    try {
      await request("admin/" + path, body);
      reload((v) => v + 1);
      explain("");
      select("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const s = data?.stats,
    cases = data?.trades.filter((t) => t.status === "Disputed") ?? [],
    active = cases.find((t) => t.id === selected);
  const series = s?.buckets ?? [],
    peak = Math.max(1, ...series.map((d) => d[metric]));
  const rows = page === "Disputes" ? cases : (data?.trades ?? []);
  const visibleRows = rows.filter((t) =>
    (t.id + t.status + t.asset).toLowerCase().includes(query.toLowerCase()),
  );
  const visibleUsers =
    data?.users.filter((u) => (u.name + u.email).toLowerCase().includes(query.toLowerCase())) ?? [];
  const pages = [
    "Overview",
    "Trades",
    "Disputes",
    "Accounts",
    "Offers",
    "Market controls",
    "Audit log",
  ];
  const goTo = (item: string) => {
    setPage(item);
    search("");
    select("");
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <main className="mx-auto max-w-7xl px-4 py-5 pb-28 text-[#243b2c] md:px-8 md:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <strong className="text-xl">{brand.name} / Operations</strong>
        <button className={field} onClick={leave}>
          Marketplace
        </button>
      </header>
      <nav
        className="sticky top-0 z-20 my-4 hidden gap-2 overflow-x-auto border-b border-[#dfe5d8] bg-[#f8faf5] py-2 sm:flex"
        aria-label="Administration"
      >
        {pages.map((item) => (
          <button
            aria-current={page === item ? "page" : undefined}
            className={`relative shrink-0 whitespace-nowrap px-3 py-3 text-sm font-medium ${page === item ? "text-[#294331]" : "text-slate-600 hover:text-[#294331]"}`}
            key={item}
            onClick={() => goTo(item)}
          >
            {item}
            {item === "Disputes" && cases.length ? " · " + cases.length : ""}
            <span
              className={`absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#536b42] transition-transform duration-200 ${page === item ? "scale-x-100" : "scale-x-0"}`}
            />
          </button>
        ))}
      </nav>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">{page}</h1>
        {page === "Overview" && (
          <label>
            Period{" "}
            <select className={field} value={days} onChange={(e) => setDays(+e.target.value)}>
              {[7, 30, 90].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && (
        <p role="alert" className="mb-3 text-red-800">
          {error}
        </p>
      )}
      {!data && !error && <p>Loading operations…</p>}
      {data && s && page === "Overview" && (
        <div className="space-y-5">
          <p className="text-sm text-slate-600">
            Trades opened during the selected UTC dates. Volume includes completed trades at the
            demo USD conversion rate.
          </p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Completed volume", usd(s.volume)],
              ["Trades opened", s.count],
              ["Completed / opened", s.rate === null ? "—" : (s.rate * 100).toFixed(1) + "%"],
              ["Median time to completion", s.median === null ? "—" : s.median.toFixed(1) + " min"],
            ].map(([k, v]) => (
              <div className={panel} key={k}>
                <p className="text-sm text-slate-600">{k}</p>
                <strong className="text-2xl">{v}</strong>
              </div>
            ))}
          </div>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Daily activity</h2>
              <select
                aria-label="Chart measure"
                className={field}
                value={metric}
                onChange={(e) => setMetric(e.target.value as typeof metric)}
              >
                <option value="usd">Completed volume (USD)</option>
                <option value="count">Trades opened</option>
              </select>
            </div>
            <p className="mt-4 text-xs">
              Peak{" "}
              {metric === "usd"
                ? usd(peak === 1 && !s.volume ? 0 : peak)
                : Math.max(0, ...series.map((b) => b.count))}
            </p>
            <svg
              role="img"
              aria-label="Daily activity bar chart. Exact values in the table below."
              className="h-40 w-full border-b"
              viewBox={"0 0 " + series.length * 10 + " 100"}
              preserveAspectRatio="none"
            >
              {series.map((b, i) => (
                <rect
                  key={b.day}
                  x={10 * i}
                  y={100 - (100 * b[metric]) / peak}
                  width="8"
                  height={(100 * b[metric]) / peak}
                  fill="#41684a"
                >
                  <title>
                    {b.day} · {metric === "usd" ? usd(b.usd) : b.count}
                  </title>
                </rect>
              ))}
            </svg>
            <p className="flex justify-between text-xs">
              <span>{series[0]?.day}</span>
              <span>{series[series.length - 1]?.day}</span>
            </p>
            <details className="mt-3">
              <summary>Daily figures</summary>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th>UTC date</th>
                    <th>Trades</th>
                    <th>Completed USD</th>
                  </tr>
                </thead>
                <tbody>
                  {series.map((b) => (
                    <tr key={b.day}>
                      <td>{b.day}</td>
                      <td>{b.count}</td>
                      <td>{usd(b.usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            <Bars title="Trade outcomes" values={s.outcomes} />
            <Bars title="Completed volume by payment method" values={s.methods} money />
          </div>
          {!data.trades.some((t) => t.id.startsWith("SAMPLE-")) && (
            <button className={field} disabled={busy} onClick={() => change("samples", {})}>
              Load 64 labeled sample trades
            </button>
          )}
        </div>
      )}
      {data && page === "Accounts" && (
        <section className={panel}>
          <div className="mb-4 flex flex-wrap justify-between gap-3">
            <input
              className={`${field} w-full min-w-0 sm:w-auto sm:flex-1`}
              aria-label="Search accounts"
              placeholder="Search name or email"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button
              className={field}
              onClick={() =>
                exportCsv("relay-accounts.csv", [
                  ["Name", "Email", "Role", "Status"],
                  ...visibleUsers.map((u) => [u.name, u.email, u.role, u.status]),
                ])
              }
            >
              Export visible accounts
            </button>
          </div>
          {!visibleUsers.length && <p className="py-4">No matching accounts.</p>}
          {visibleUsers.map((u) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b py-4"
              key={u.email}
            >
              <div>
                <strong>{u.name}</strong>
                <p>
                  {u.email} · {u.status}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span>{u.role}</span>
                {u.role !== "admin" && (
                  <>
                    <button
                      className={field}
                      disabled={busy || u.status === "suspended"}
                      onClick={() =>
                        change("role", {
                          email: u.email,
                          role: u.role === "buyer" ? "seller" : "buyer",
                        })
                      }
                    >
                      {u.role === "buyer" ? "Enable selling" : "Revoke selling"}
                    </button>
                    <button
                      className={u.status === "suspended" ? button : field}
                      disabled={busy}
                      onClick={() =>
                        change("account-status", {
                          email: u.email,
                          status: u.status === "active" ? "suspended" : "active",
                        })
                      }
                    >
                      {u.status === "active" ? "Suspend account" : "Reactivate"}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </section>
      )}
      {data && page === "Offers" && (
        <section className={panel}>
          <div className="mb-4 flex flex-wrap justify-between gap-3">
            <input
              className={`${field} w-full min-w-0 sm:w-auto sm:flex-1`}
              aria-label="Search offers"
              placeholder="Search offer, seller, asset or payment"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button
              className={field}
              onClick={() =>
                exportCsv("relay-offers.csv", [
                  [
                    "Offer ID",
                    "Seller",
                    "Name",
                    "Asset",
                    "Side",
                    "Price",
                    "Min",
                    "Max",
                    "Capacity",
                    "Payment",
                    "Status",
                  ],
                  ...data.offers
                    .filter((o) =>
                      (o.id + o.owner + o.name + o.asset + o.method)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((o) => [
                      o.id,
                      o.owner,
                      o.name,
                      o.asset,
                      o.side,
                      o.price.toFixed(2),
                      o.min.toFixed(2),
                      o.max.toFixed(2),
                      o.capacity.toString(),
                      o.method,
                      o.paused ? "Paused" : "Live",
                    ]),
                ])
              }
            >
              Export visible offers
            </button>
          </div>
          {data.offers
            .filter((o) =>
              (o.id + o.owner + o.name + o.asset + o.method)
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .map((o) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b py-4"
                key={o.id}
              >
                <div className="min-w-0">
                  <strong>
                    {o.asset} · {o.side} · {o.price.toLocaleString()} USD
                  </strong>
                  <p className="break-all text-xs">
                    {o.name} · {o.owner} · {o.method} · limits {usd(o.min)}–{usd(o.max)} ·{" "}
                    {o.capacity} available
                  </p>
                  <small>{o.id}</small>
                </div>
                <button
                  className={o.paused ? button : field}
                  disabled={busy}
                  onClick={() =>
                    change("offer", { id: o.id, action: o.paused ? "resume" : "pause" })
                  }
                >
                  {o.paused ? "Resume offer" : "Pause offer"}
                </button>
              </div>
            ))}
          {!data.offers.length && (
            <p>No seller offers yet. Sample offers are illustrative and cannot be moderated.</p>
          )}
        </section>
      )}
      {data && page === "Market controls" && (
        <section className={panel}>
          <h2 className="text-lg font-semibold">New trade starts</h2>
          <p className="my-2 text-sm text-slate-600">
            {data.tradingEnabled
              ? "Buyers can start new trades."
              : "New trade starts are paused. Existing trades remain available to finish or dispute."}
          </p>
          <button
            className={data.tradingEnabled ? field : button}
            disabled={busy}
            onClick={() => change("trading", { enabled: !data.tradingEnabled })}
          >
            {data.tradingEnabled ? "Pause new trades" : "Resume new trades"}
          </button>
          <h2 className="mt-8 text-lg font-semibold">Operator safeguards</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
            <li>Suspended accounts lose active sessions and their offers are paused.</li>
            <li>
              Reactivation does not automatically restore offers; review and resume them from
              Offers.
            </li>
            <li>
              Every staff action is recorded in the audit log with actor, subject, and reason where
              supplied.
            </li>
          </ul>
        </section>
      )}
      {data && ["Trades", "Disputes"].includes(page) && (
        <section className={panel}>
          <div className="mb-4 flex flex-wrap justify-between gap-3">
            <input
              className={`${field} w-full min-w-0 sm:w-auto sm:flex-1`}
              aria-label="Search trades"
              placeholder="Trade ID, status or asset"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button
              className={field}
              onClick={() =>
                exportCsv("relay-" + page.toLowerCase() + ".csv", [
                  [
                    "Trade ID",
                    "Status",
                    "Asset",
                    "Amount",
                    "Currency",
                    "Payment method",
                    "Created",
                  ],
                  ...visibleRows.map((t) => [
                    t.id,
                    t.status,
                    t.asset,
                    t.amount.toFixed(2),
                    t.currency,
                    t.method,
                    date(t.created),
                  ]),
                ])
              }
            >
              Export visible trades
            </button>
          </div>
          {visibleRows.map((t) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b py-3"
              key={t.id}
            >
              <div>
                <strong>
                  {t.asset} · {t.amount.toFixed(2)} {t.currency}
                </strong>
                <p className="break-all text-xs">
                  {t.id} · {date(t.created)}
                </p>
              </div>
              <span>
                {t.method} · {t.status}
              </span>
              {page === "Disputes" && (
                <button
                  className={field}
                  onClick={() => {
                    select(t.id);
                    explain("");
                  }}
                >
                  Review
                </button>
              )}
            </div>
          ))}
          {!visibleRows.length && (
            <p className="py-4">{query ? "No matching trades." : "No trades in this queue."}</p>
          )}
          {active && (
            <form
              className="mt-5 grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void change("resolve", { id: active.id, decision, reason });
              }}
            >
              <h2 ref={reviewHeading} tabIndex={-1} className="break-all font-semibold">
                Review {active.id}
              </h2>
              {active.messages.map((m, i) => (
                <p key={i} className="break-words text-sm">
                  {m.from} · {date(m.time)} · {m.text}
                </p>
              ))}
              <label>
                Settlement{" "}
                <select className={field} value={decision} onChange={(e) => decide(e.target.value)}>
                  <option value="refund">Refund seller</option>
                  <option value="release">Release to buyer</option>
                </select>
              </label>
              <label className="grid">
                Decision reason
                <textarea
                  className={field}
                  required
                  minLength={5}
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => explain(e.target.value)}
                />
              </label>
              <button className={button} disabled={busy}>
                Confirm {decision} and close dispute
              </button>
            </form>
          )}
        </section>
      )}
      {data && page === "Audit log" && (
        <section className={panel}>
          <div className="mb-4 flex flex-wrap justify-between gap-3">
            <p className="text-sm">Latest 100 staff actions</p>
            <button
              className={field}
              onClick={() =>
                exportCsv("relay-audit.csv", [
                  ["Time", "Actor", "Action", "Subject", "Details"],
                  ...data.audit.map((a) => [date(a.at), a.actor, a.action, a.subject, a.detail]),
                ])
              }
            >
              Export audit log
            </button>
          </div>
          {data.audit.map((a, i) => (
            <article key={i} className="border-b py-3">
              <strong>
                {a.action} · {a.subject}
              </strong>
              <p>{a.detail}</p>
              <small>
                {date(a.at)} · {a.actor}
              </small>
            </article>
          ))}
          {!data.audit.length && <p>No staff actions recorded yet.</p>}
        </section>
      )}
      <button
        className="fixed inset-x-0 bottom-0 z-30 flex min-h-16 items-center justify-between border-t border-[#d8e1d1] bg-white px-5 pb-[env(safe-area-inset-bottom)] text-left shadow-[0_-6px_24px_rgba(34,52,36,0.12)] sm:hidden"
        aria-expanded={mobileNavOpen}
        aria-controls="mobile-admin-navigation"
        onClick={() => setMobileNavOpen((v) => !v)}
      >
        <span>
          <span className="block text-[11px] uppercase tracking-wide text-slate-500">
            Operations menu
          </span>
          <strong className="text-sm">{page}</strong>
        </span>
        <span
          aria-hidden="true"
          className={`text-lg transition-transform ${mobileNavOpen ? "rotate-180" : ""}`}
        >
          ⌃
        </span>
      </button>
      <div
        className={`fixed inset-0 z-40 sm:hidden ${mobileNavOpen ? "pointer-events-auto" : "pointer-events-none"}`}
        aria-hidden={!mobileNavOpen}
      >
        <button
          aria-label="Close navigation"
          tabIndex={mobileNavOpen ? 0 : -1}
          className={`absolute inset-0 h-full w-full bg-black/30 transition-opacity duration-200 ${mobileNavOpen ? "opacity-100" : "opacity-0"}`}
          onClick={() => setMobileNavOpen(false)}
        />
        <section
          id="mobile-admin-navigation"
          role="dialog"
          aria-modal="true"
          aria-label="Operations navigation"
          className={`absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-[#d8e1d1] bg-[#fbfcf9] px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 shadow-xl transition-transform duration-200 motion-reduce:transition-none ${mobileNavOpen ? "translate-y-0" : "translate-y-full"}`}
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#c9d2c3]" />
          <div className="mb-3 flex items-center justify-between">
            <strong>Go to</strong>
            <button className={field} onClick={() => setMobileNavOpen(false)}>
              Close
            </button>
          </div>
          <nav aria-label="Administration" className="grid grid-cols-2 gap-2">
            {pages.map((item) => (
              <button
                tabIndex={mobileNavOpen ? 0 : -1}
                aria-current={page === item ? "page" : undefined}
                className={`${page === item ? button : field} text-left`}
                key={item}
                onClick={() => goTo(item)}
              >
                {item}
                {item === "Disputes" && cases.length ? " · " + cases.length : ""}
              </button>
            ))}
          </nav>
        </section>
      </div>
    </main>
  );
}
