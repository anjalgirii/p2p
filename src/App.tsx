import { Operations, SignIn, request } from "./components/Operations";
import { brand } from "./brand";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Landing from "./components/Landing";
import { actionClass, Select, Segmented } from "./components/Controls";

import { conversions, initialBalance, isFinished, tradeWindow, unitsFor } from "./market";
import type { Asset, Currency, Offer, Store } from "./market";

async function api<T>(path: string, payload?: object): Promise<T> {
  const response = await fetch(
    "/api/" + path,
    payload === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Marketplace request failed.");
  return result;
}

function currentRoute() {
  try {
    return decodeURIComponent(location.hash.slice(1)) || "Home";
  } catch {
    return "Home";
  }
}
const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(
    n,
  );
const crypto = (n: number, asset: Asset) => `${n.toFixed(asset === "BTC" ? 8 : 2)} ${asset}`;
const button = actionClass;
const field =
  "min-h-12 w-full rounded-lg border border-[#dfe3df] bg-white px-3 text-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-[#b7c4ab] focus:ring-2 focus:ring-emerald-700 motion-reduce:transition-none";
const defaultDraft = {
  side: "Buy",
  asset: "BTC",
  currency: "USD",
  method: "Bank transfer",
  margin: "1",
  min: "50",
  max: "5000",
  available: "1",
  window: "30",
  terms: "",
};
const choices = (values: string[]) => values.map((value) => ({ value, label: value }));
function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  const paths: Record<string, string> = {
    arrow: "M5 12h14m-5-5 5 5-5 5",
    down: "m6 9 6 6 6-6",
    swap: "M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4",
    check: "m5 12 4 4L19 5",
    shield: "M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z m-4 9 3 3 5-6",
    globe: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18",
    plus: "M12 5v14M5 12h14",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2",
    close: "m6 6 12 12M6 18 18 6",
    search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-2 4 6 6",
    wallet: "M3 6h16v14H3zM3 6l13-3v3m-1 5h6v5h-6z",
    external: "M7 17 17 7M7 7h10v10",
    star: "m12 3 3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z",
    menu: "M4 6h16M4 12h16M4 18h16",
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} shrink-0`}
      aria-hidden="true"
    >
      <path d={paths[name] || paths.arrow} />
    </svg>
  );
}
function Coin({ asset, small = false }: { asset: Asset; small?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${asset === "BTC" ? "bg-[#f49b32]" : "bg-[#299c7c]"} ${small ? "h-6 w-6 text-sm" : "h-10 w-10 text-xl"}`}
    >
      {asset === "BTC" ? "₿" : "₮"}
    </span>
  );
}
function Avatar({ offer }: { offer: Offer }) {
  return (
    <span
      style={{ background: offer.color }}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-slate-700"
    >
      {offer.initials}
      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-600" />
    </span>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const node = ref.current;
    node?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const list = node?.querySelectorAll<HTMLElement>(
          'button,input,select,textarea,[tabindex="0"]',
        );
        if (!list?.length) return;
        const first = list[0],
          last = list[list.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-2xl bg-[#fcfdfb] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl outline-none max-sm:motion-safe:animate-[market-sheet-in_180ms_ease-out] sm:rounded-3xl sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="dialog-title" className="text-xl font-semibold">
            {title}
          </h2>
          <button aria-label="Close dialog" className={`${button} px-3`} onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{text}</span>
      {children}
    </label>
  );
}
function Status({ value }: { value: string }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${value === "Completed" ? "bg-emerald-100 text-emerald-800" : ["Canceled", "Expired", "Disputed"].includes(value) ? "bg-orange-100 text-orange-900" : "bg-[#edf0e8] text-[#4d6140]"}`}
    >
      {value}
    </span>
  );
}

export default function App() {
  const [store, setStore] = useState<Store>({
    offers: [],
    trades: [],
    entries: [],
    name: "Alex Morgan",
  });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const reading = useRef(false);
  const revision = useRef(0);
  const [route, setRoute] = useState(currentRoute);
  const [notice, setNotice] = useState("");
  const [asset, setAsset] = useState<Asset>("BTC");
  const [currency, setCurrency] = useState("USD");
  const [method, setMethod] = useState("All payment methods");
  const [amount, setAmount] = useState("");
  const [sort, setSort] = useState("Recommended");
  const [applied, setApplied] = useState("");
  const [modal, setModal] = useState<string | null>(null);
  const [selected, setSelected] = useState<Offer | null>(null);
  const [quoteAmount, setQuoteAmount] = useState("250");
  const quoteRequest = useRef("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState("Active");
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(Date.now());
  const [draft, setDraft] = useState(defaultDraft);
  const [editId, setEditId] = useState<string | null>(null);
  const [walletAsset, setWalletAsset] = useState<Asset>("BTC");
  const [withdraw, setWithdraw] = useState({ address: "", amount: "", network: "Bitcoin" });
  const [reason, setReason] = useState("");
  const [name, setName] = useState(store.name);
  const navigate = (to: string) => {
    location.hash = encodeURI(to);
    setRoute(to);
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  useEffect(() => {
    const cb = () => setRoute(currentRoute());
    window.addEventListener("hashchange", cb);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.removeEventListener("hashchange", cb);
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    let active = true;
    async function poll() {
      if (writing.current || reading.current) return;
      reading.current = true;
      const stamp = revision.current;
      try {
        const next = await api<Store>("state");
        if (active && stamp === revision.current) {
          setStore(next);
          setReady(true);
        }
      } catch {
        if (active) setNotice("Marketplace unavailable. Reconnecting…");
      } finally {
        reading.current = false;
      }
    }
    const first = window.setTimeout(poll, 0);
    const pollTimer = window.setInterval(poll, 2000);
    return () => {
      active = false;
      clearTimeout(first);
      clearInterval(pollTimer);
    };
  }, []);

  async function save<T>(path: string, payload: object, apply?: (result: T) => void) {
    if (writing.current || !ready) return;
    writing.current = true;
    revision.current += 1;
    setBusy(true);
    setError("");
    try {
      const result = await api<T>(path, payload);
      apply?.(result);
      try {
        setStore(await api<Store>("state"));
      } catch {
        setNotice("Saved. Waiting for the marketplace to refresh.");
      }
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "Marketplace request failed.";
      if (modal) setError(message);
      else setNotice(message);
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(t);
  }, [notice]);
  const activeTrade = store.trades.find((t) => route === `trade/${t.id}`);
  const balance = (a: Asset) =>
    initialBalance(a) +
    store.entries.filter((e) => e.asset === a).reduce((sum, e) => sum + e.units, 0);
  const reserved = (a: Asset) =>
    store.trades
      .filter((t) => t.offer.asset === a && t.offer.side === "Sell" && !isFinished(t.status))
      .reduce((s, t) => s + t.units, 0);
  const side = route === "Sell" ? "Sell" : "Buy";
  const conversion = conversions[currency as Currency];
  const filtered = store.offers
    .filter(
      (o) =>
        !o.paused &&
        o.asset === asset &&
        o.side === side &&
        (method === "All payment methods" || o.method === method) &&
        (!applied || (+applied >= o.min * conversion && +applied <= o.max * conversion)),
    )
    .sort((a, b) =>
      sort === "Most trades"
        ? b.trades - a.trades
        : sort === "Highest rating"
          ? b.rating - a.rating
          : side === "Buy"
            ? a.price - b.price
            : b.price - a.price,
    );
  const close = () => {
    setModal(null);
    setError("");
  };
  const openQuote = (offer: Offer) => {
    if (!store.role || store.role === "guest") {
      setModal("auth");
      return;
    }
    if (offer.side === "Sell" && store.role === "buyer") {
      setNotice("Ask an administrator to enable selling for your account.");
      return;
    }
    if (offer.own) {
      navigate("My offers");
      return;
    }
    const min = Math.ceil(offer.min * conversion * 100 - 1e-8) / 100;
    const max = Math.floor(offer.max * conversion * 100 + 1e-8) / 100;
    setSelected({ ...offer, price: offer.price * conversion, min, max, currency });
    setQuoteAmount(String(Math.min(max, Math.max(min, Number(applied) || 250))));
    quoteRequest.current = globalThis.crypto.randomUUID();
    setAccepted(false);
    setError("");
    setModal("quote");
  };
  function startTrade() {
    if (!selected || !accepted) {
      setError("Please accept the offer terms.");
      return;
    }
    void save<{ id: string }>(
      "trades/start",
      {
        id: selected.id,
        version: selected.version,
        amount: quoteAmount,
        currency: selected.currency,
        accepted,
        requestId: quoteRequest.current,
      },
      ({ id }) => {
        close();
        navigate(`trade/${id}`);
      },
    );
  }

  function tradeAction(action: string, details: object = {}, done = close) {
    if (activeTrade) void save("trades/action", { id: activeTrade.id, action, ...details }, done);
  }

  function createOffer() {
    if (!store.role || store.role === "guest") {
      setModal("auth");
      return;
    }
    if (store.role === "buyer") {
      setNotice("Ask an administrator to enable selling for your account.");
      return;
    }
    setEditId(null);
    setDraft(defaultDraft);
    setModal("offer");
  }

  function publish() {
    void save("offers/save", { ...draft, id: editId }, () => {
      close();
      navigate("My offers");
      setNotice("Offer saved to the shared demo marketplace.");
    });
  }

  const isBuyer = activeTrade?.offer.side === "Buy";
  const canActAsBuyer = !!isBuyer || !!activeTrade?.simulated;
  const canActAsSeller = !isBuyer || !!activeTrade?.simulated;
  const visibleTrades = store.trades.filter(
    (t) =>
      isFinished(t.status) === (history === "History") &&
      `${t.id} ${t.offer.name}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const isMarket = route === "Buy" || route === "Sell";
  const formError = error && (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
      {error}
    </p>
  );
  const mobileRoutes = [
    ["Discover", "Home"],
    ["Buy", "Buy"],
    ["Sell", "Sell"],
    ["My trades", "My trades"],
    ["My offers", "My offers"],
    ["Wallet", "Wallet"],
    ...(store.role === "admin" ? [["Administration", "Admin"]] : []),
  ];
  const guest = !store.role || store.role === "guest";
  if (route === "Admin" && store.role === "admin")
    return <Operations leave={() => navigate("Home")} />;
  if (route === "Admin" && guest)
    return (
      <main className="mx-auto max-w-md px-5 py-12">
        <h1 className="mb-5 text-2xl font-semibold">Administration sign-in</h1>
        {ready && <SignIn done={() => location.reload()} />}
        <button className="mt-4" onClick={() => navigate("Home")}>
          Marketplace
        </button>
      </main>
    );
  if (route === "Admin" && !guest)
    return (
      <main className="p-8">
        Administrator access required. <button onClick={() => navigate("Home")}>Marketplace</button>
      </main>
    );
  return (
    <div className="min-h-screen overflow-x-hidden pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-0 bg-[#f7f8f5] font-sans text-[#202c25]">
      <header className="border-b border-[#e2e6de] bg-white">
        <div className="mx-auto flex min-h-22 max-w-[1440px] flex-wrap items-center gap-3 px-5 xl:gap-7 py-3 md:px-10">
          <button
            onClick={() => navigate("Home")}
            aria-label={brand.name + " home"}
            className="group flex min-h-11 items-center gap-2.5 rounded-lg text-[30px] font-bold tracking-[-1.6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#263e2d] text-[#d6ef9d] transition-transform duration-300 group-hover:-rotate-6 motion-reduce:transition-none">
              <Icon name="swap" className="h-6 w-6" />
            </span>
            {brand.wordmark}
            <span className="-ml-2 text-[#638447]">.</span>
          </button>
          <nav
            aria-label="Main navigation"
            className="order-3 hidden w-full items-center gap-2 overflow-x-auto sm:flex py-1 text-sm xl:order-none xl:w-auto"
          >
            <div className="relative isolate grid shrink-0 grid-cols-3 rounded-full border border-[#e3e8dc] bg-[#f3f5ee] p-1">
              {["Home", "Buy", "Sell"].includes(route) && (
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translateX(${["Home", "Buy", "Sell"].indexOf(route) * 100}%)`,
                  }}
                  className="absolute inset-y-1 left-1 -z-10 w-[calc((100%_-_8px)/3)] rounded-full bg-[#294331] shadow-sm transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none"
                />
              )}
              {["Home", "Buy", "Sell"].map((n) => (
                <button
                  key={n}
                  onClick={() => navigate(n)}
                  aria-current={route === n ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 motion-reduce:transition-none ${route === n ? "text-white" : "text-[#51604a] hover:bg-[#e7ecdf]"}`}
                >
                  <Icon
                    name={n === "Home" ? "globe" : "swap"}
                    className="hidden h-4 w-4 md:block"
                  />
                  {n === "Home" ? "Discover" : n}
                </button>
              ))}
            </div>
            <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-[#dfe5d7]" />
            {["My trades", "Wallet"].map((n) => (
              <button
                key={n}
                onClick={() => navigate(n)}
                aria-current={route === n ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3 font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${route === n ? "bg-[#e8efdc] text-[#294331]" : "text-[#52604b] hover:bg-[#f0f3e9]"}`}
              >
                <Icon name={n === "Wallet" ? "wallet" : "clock"} className="h-4 w-4" />
                {n}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            {store.role === "admin" && (
              <button
                className={`${button} hidden sm:inline-flex`}
                onClick={() => navigate("Admin")}
              >
                Administration
              </button>
            )}
            <span className="hidden rounded-full border border-[#dce3d6] bg-[#f7f9f2] px-3 py-1.5 text-xs font-medium text-[#566343] sm:block">
              Demo · no real funds
            </span>
            <button
              onClick={createOffer}
              className={`${button} hidden border border-[#d8dfd3] md:inline-flex`}
            >
              <Icon name="plus" className="h-4 w-4" />
              Create offer
            </button>
            <button
              onClick={() => {
                setName(store.name);
                setModal(guest ? "auth" : "profile");
              }}
              aria-label={guest ? "Sign in" : "Open account settings"}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-[#e9eddf] text-sm font-semibold focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              {guest
                ? "Sign in"
                : store.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1360px] px-5 pb-12 pt-9 md:px-10 md:pt-11">
        {route === "Home" && (
          <Landing
            navigate={navigate}
            find={(direction, coin, value, payment) => {
              setAsset(coin as Asset);
              setCurrency("USD");
              setAmount(value);
              setApplied(value);
              setMethod(payment);
              navigate(direction);
            }}
          />
        )}
        {isMarket && (
          <>
            <header className="mb-8">
              <h1 className="text-4xl font-semibold tracking-tight">{side} crypto</h1>
              <p className="mt-3 text-sm text-slate-600">
                Compare offers by price, payment method, and trade limits.
              </p>
            </header>
            <section className="mb-9 rounded-2xl border border-[#dde3d7] bg-white p-5 shadow-[0_4px_20px_#24302404] md:p-6">
              <div className="mb-6 w-full max-w-64">
                <Segmented
                  label="Trade direction"
                  value={side}
                  options={["Buy", "Sell"]}
                  onChange={navigate}
                />
              </div>
              <div className="grid items-end gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1.45fr_1.5fr_auto]">
                <div className="space-y-2">
                  <p className="text-sm font-medium">I want to {side.toLowerCase()}</p>
                  <div className="flex min-h-14 items-center gap-3 rounded-lg border border-[#dfe3df] bg-white px-3">
                    <Coin asset={asset} small />
                    <div className="min-w-0 flex-1">
                      <Select
                        compact
                        label="Cryptocurrency"
                        value={asset}
                        onChange={(v) => setAsset(v as Asset)}
                        options={[
                          { value: "BTC", label: "Bitcoin BTC" },
                          { value: "USDT", label: "Tether USDT" },
                        ]}
                      />
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">For this amount</p>
                  <div className="flex min-h-14 items-center rounded-lg border border-[#dfe3df] bg-white px-4 focus-within:ring-2 focus-within:ring-emerald-700">
                    <input
                      aria-label="Fiat amount"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Enter amount"
                      type="number"
                      min="0"
                      className="min-h-12 w-full min-w-0 text-sm outline-none"
                    />
                    <Select
                      compact
                      label="Fiat currency"
                      value={currency}
                      onChange={setCurrency}
                      options={choices(["USD", "EUR", "GBP"])}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Pay with</p>
                  <Select
                    label="Payment method"
                    value={method}
                    onChange={setMethod}
                    options={choices([
                      "All payment methods",
                      "Bank transfer",
                      "Wise",
                      "PayPal",
                      "Revolut",
                    ])}
                  />
                </div>
                <button
                  onClick={() => {
                    setApplied(amount);
                    setNotice("Offer results updated. All rates are illustrative.");
                  }}
                  className={`${button} min-h-14 bg-[#d5ef87] px-7 text-[#253b25]`}
                >
                  Find offers
                  <Icon name="arrow" className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Icon name="shield" className="h-3.5 w-3.5" /> Escrow-style demo flow
                </span>
                <span className="flex items-center gap-1.5">
                  <Icon name="globe" className="h-3.5 w-3.5" /> Global payment options
                </span>
                <span>Illustrative rates · not a live market</span>
              </div>
            </section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-semibold tracking-[-.5px]">
                  Offers to {side.toLowerCase()} {asset === "BTC" ? "Bitcoin" : "Tether"}
                </h2>
                <span className="rounded-full border border-[#dfe4da] bg-white px-2.5 py-1 text-xs text-slate-600">
                  {filtered.length} offers
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <span>Sort by</span>
                <Select
                  compact
                  label="Sort offers"
                  value={sort}
                  onChange={setSort}
                  options={choices(["Recommended", "Best price", "Most trades", "Highest rating"])}
                />
              </div>
            </div>
            <section className="overflow-hidden rounded-2xl border border-[#dfe4d9] bg-white">
              <div className="hidden grid-cols-[1.45fr_1.1fr_1.2fr_1fr_auto] gap-5 border-b border-[#e8ebe3] bg-[#fafbf8] px-6 py-4 text-xs font-medium text-slate-600 lg:grid">
                <span>Merchant</span>
                <span>Price / {asset}</span>
                <span>Order limits</span>
                <span>Payment method</span>
                <span className="w-24 text-right">Trade</span>
              </div>
              {filtered.map((o, i) => (
                <div
                  key={o.id}
                  className="grid gap-5 border-b border-[#edf0e8] p-5 last:border-0 md:grid-cols-2 lg:grid-cols-[1.45fr_1.1fr_1.2fr_1fr_auto] lg:items-center lg:px-6 lg:py-6"
                >
                  <button
                    onClick={() => {
                      setSelected(o);
                      setModal("merchant");
                    }}
                    className="flex min-h-11 items-center gap-3 text-left focus-visible:ring-2 focus-visible:ring-emerald-700"
                  >
                    <Avatar offer={o} />
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-semibold">
                        {o.name}
                        <Icon name="shield" className="h-3.5 w-3.5 text-[#4f7958]" />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        {o.own ? "Your offer" : `${o.trades.toLocaleString()} trades`}{" "}
                        <span className="mx-1 text-[#a6b09d]">·</span>{" "}
                        <span className="text-[#426a45]">↗ {o.rating}%</span>
                      </p>
                    </div>
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-lg font-semibold tracking-[-.5px]">
                        {money(o.price * conversion, currency)}
                      </p>
                      {i === 0 && ["Recommended", "Best price"].includes(sort) && (
                        <span className="rounded bg-[#edf4e3] px-1.5 py-1 text-xs font-medium text-[#486333]">
                          Best price
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {((o.price / (asset === "BTC" ? 67000 : 1) - 1) * 100).toFixed(2)}% above demo
                      market
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {money(o.min * conversion, currency)} – {money(o.max * conversion, currency)}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600">
                      Available: {crypto(o.max / o.price, asset)}
                    </p>
                  </div>
                  <div>
                    <span className="border-l-[3px] border-[#83a67a] pl-2.5 text-sm">
                      {o.method}
                    </span>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
                      <Icon name="clock" className="h-3.5 w-3.5" />~ {i % 2 ? "5" : "3"} min ·
                      sample
                    </p>
                  </div>
                  <button
                    onClick={() => openQuote(o)}
                    className={`${button} bg-[#edf3e3] text-[#355331] lg:w-24`}
                  >
                    {o.own ? "Manage" : side} <Icon name="arrow" className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {!ready && <p className="p-12 text-center text-sm text-slate-600">Loading offers…</p>}
              {ready && !filtered.length && (
                <div className="p-12 text-center">
                  <h3 className="font-semibold">No offers match just yet</h3>
                  <p className="mt-2 text-sm text-slate-600">
                    Try another amount or payment method.
                  </p>
                  <button
                    className={`${button} mt-4 bg-[#d5ef87]`}
                    onClick={() => {
                      setAmount("");
                      setApplied("");
                      setMethod("All payment methods");
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </section>
            <div className="my-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="flex items-center gap-2">
                <Icon name="shield" className="h-4 w-4" />
                Keep communication and payment confirmation inside your trade.
              </span>
              <span>Showing {filtered.length} offers</span>
            </div>
            <section className="mt-9 grid gap-6 rounded-2xl border border-[#e0e5d9] bg-[#eef2e8] p-6 md:grid-cols-[1.15fr_1fr_1fr_1fr] md:p-7">
              <div>
                <h2 className="text-xl font-semibold tracking-[-.5px]">How a demo trade works</h2>
              </div>
              {[
                [
                  "01",
                  "Choose an offer",
                  "Choose an offer that works for your currency and payment method.",
                ],
                [
                  "02",
                  "Follow the payment steps",
                  "Follow the trade instructions and confirm your payment.",
                ],
                [
                  "03",
                  "Check your demo balance",
                  "Your demo balance updates when the trade is completed.",
                ],
              ].map(([n, title, desc]) => (
                <div key={n}>
                  <span className="mb-3 inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#d2dcc7] text-xs font-medium">
                    {n}
                  </span>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{desc}</p>
                </div>
              ))}
            </section>
          </>
        )}
        {!isMarket &&
          route !== "Home" &&
          !activeTrade &&
          (ready || !route.startsWith("trade/")) && (
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="mb-2 text-xs tracking-widest text-[#587247]">YOUR RELAY WORKSPACE</p>
                <h1 className="text-4xl font-semibold tracking-[-1.3px]">
                  {route.startsWith("trade/") ? "Trade not found" : route}
                </h1>
              </div>
              <button
                onClick={() => navigate("Buy")}
                className={`${button} border border-[#dfe4d9] bg-white`}
              >
                Explore offers <Icon name="arrow" />
              </button>
            </div>
          )}
        {route === "My trades" && (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div role="tablist" className="flex gap-2">
                {["Active", "History"].map((t) => (
                  <button
                    role="tab"
                    aria-selected={history === t}
                    onClick={() => setHistory(t)}
                    className={`${button} ${history === t ? "bg-[#d5ef87]" : "bg-white"}`}
                    key={t}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                className={`${field} max-w-xs`}
                aria-label="Search trades"
                placeholder="Search trade ID or merchant"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="space-y-3">
              {visibleTrades.map((t) => (
                <button
                  key={t.id}
                  onClick={() => navigate(`trade/${t.id}`)}
                  className="flex min-h-24 w-full flex-wrap items-center gap-5 rounded-2xl border border-[#dfe4d9] bg-white p-5 text-left focus-visible:ring-2 focus-visible:ring-emerald-700"
                >
                  <Coin asset={t.offer.asset} />
                  <div className="flex-1">
                    <p className="font-semibold">
                      {t.offer.side} {t.offer.asset} · {t.offer.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 break-all">
                      {t.id} · {new Date(t.created).toLocaleString()}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{money(t.amount, t.offer.currency)}</span>
                  <Status value={t.status} />
                  <Icon name="arrow" />
                </button>
              ))}
              {!visibleTrades.length && (
                <Empty
                  title={`No ${history.toLowerCase()} trades`}
                  text="Find an offer, create a demo trade, and follow its progress here."
                  action={() => navigate("Buy")}
                />
              )}
            </div>
          </>
        )}
        {activeTrade && (
          <>
            <div className="mb-7 flex flex-wrap items-center gap-4">
              <button
                aria-label="Back to trades"
                onClick={() => navigate("My trades")}
                className={`${button} bg-white`}
              >
                ← Back
              </button>
              <div className="flex-1">
                <h1 className="text-2xl font-semibold">
                  {activeTrade.offer.side} {activeTrade.offer.asset}
                </h1>
                <p className="mt-1 text-sm text-slate-600 break-all">
                  {activeTrade.id} · Demo trade
                </p>
              </div>
              <Status value={activeTrade.status} />
            </div>
            <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
              <section className="space-y-5 rounded-2xl border border-[#dfe4d9] bg-white p-6">
                <div className="flex items-center gap-3">
                  <Avatar offer={activeTrade.offer} />
                  <div>
                    <p className="font-semibold">{activeTrade.offer.name}</p>
                    <p className="text-xs text-slate-600">
                      {activeTrade.offer.rating}% positive feedback
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 rounded-xl bg-[#f5f7f0] p-5">
                  <div>
                    <p className="text-xs text-slate-600">
                      You {activeTrade.offer.side === "Buy" ? "pay" : "receive"}
                    </p>
                    <p className="mt-2 text-2xl font-semibold">
                      {money(activeTrade.amount, activeTrade.offer.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">
                      {activeTrade.offer.side === "Buy"
                        ? "You receive (after fee)"
                        : "Crypto to sell"}
                    </p>
                    <p className="mt-2 text-lg font-semibold">
                      {crypto(
                        activeTrade.units * (activeTrade.offer.side === "Buy" ? 0.995 : 1),
                        activeTrade.offer.asset,
                      )}
                    </p>
                  </div>
                  <p className="col-span-2 text-xs text-slate-600">
                    Rate: {money(activeTrade.offer.price, activeTrade.offer.currency)} ·{" "}
                    {activeTrade.offer.side === "Buy" ? "0.5% crypto fee" : "No seller fee"}
                  </p>
                </div>
                <h2 className="text-xl font-semibold">
                  {activeTrade.status === "Completed"
                    ? "A good trade. Nicely done."
                    : activeTrade.status === "Awaiting escrow"
                      ? "First, fund the demo escrow"
                      : activeTrade.status === "Awaiting payment"
                        ? "Ready for the payment step"
                        : activeTrade.status === "Payment sent"
                          ? "Waiting for receipt confirmation"
                          : `Trade ${activeTrade.status.toLowerCase()}`}
                </h2>
                <p className="text-sm leading-7 text-slate-600">
                  This is a simulation. Do not send real money. Sample payment method:{" "}
                  {activeTrade.offer.method}. Receipt screenshots and chat messages do not prove
                  payment finality.
                </p>
                {["Awaiting escrow", "Awaiting payment"].includes(activeTrade.status) && (
                  <p className="flex items-center gap-2 text-sm text-[#526442]">
                    <Icon name="clock" />
                    Payment window:{" "}
                    {Math.max(0, Math.floor((activeTrade.created + tradeWindow - now) / 60000))} min
                    remaining
                  </p>
                )}
                {activeTrade.status === "Awaiting escrow" && canActAsSeller && (
                  <button
                    className={`${button} w-full bg-[#d5ef87]`}
                    disabled={busy}
                    onClick={() => tradeAction("fund")}
                  >
                    Demo: {activeTrade.offer.side === "Buy" ? "counterparty funds" : "fund"} escrow{" "}
                    <Icon name="arrow" />
                  </button>
                )}
                {activeTrade.status === "Awaiting payment" && canActAsBuyer && (
                  <button
                    className={`${button} w-full bg-[#d5ef87]`}
                    disabled={busy}
                    onClick={() => tradeAction("paid")}
                  >
                    {activeTrade.offer.side === "Buy"
                      ? "Demo: I have sent payment"
                      : "Demo: counterparty marks payment sent"}
                  </button>
                )}
                {activeTrade.status === "Payment sent" && (
                  <>
                    {canActAsSeller && (
                      <button
                        className={`${button} w-full bg-[#d5ef87]`}
                        onClick={() => setModal("release")}
                      >
                        {activeTrade.offer.side === "Buy"
                          ? "Demo: seller confirms receipt"
                          : "Confirm receipt & release demo crypto"}
                      </button>
                    )}
                    <button
                      className={`${button} w-full border border-orange-200 text-orange-900`}
                      onClick={() => {
                        setReason("");
                        setModal("dispute");
                      }}
                    >
                      Open a demo dispute
                    </button>
                  </>
                )}
                {!activeTrade.simulated &&
                  ((activeTrade.status === "Awaiting escrow" && isBuyer) ||
                    (activeTrade.status === "Awaiting payment" && !isBuyer) ||
                    (activeTrade.status === "Payment sent" && isBuyer)) && (
                    <p className="text-sm text-slate-600">Waiting for your trade partner.</p>
                  )}
                {["Awaiting escrow", "Awaiting payment"].includes(activeTrade.status) && (
                  <button
                    onClick={() => setModal("cancel")}
                    className={`${button} w-full text-slate-600`}
                  >
                    Cancel demo trade
                  </button>
                )}
                {activeTrade.status === "Completed" && (
                  <div>
                    <p className="mb-3 text-sm">How was this trade?</p>
                    {activeTrade.feedback ? (
                      <p className="text-sm text-emerald-800">
                        Feedback saved: {activeTrade.feedback}
                      </p>
                    ) : (
                      <div className="flex gap-3">
                        {["Positive", "Negative"].map((f) => (
                          <button
                            key={f}
                            className={`${button} border border-[#dfe4d9]`}
                            disabled={busy}
                            onClick={() => tradeAction("feedback", { value: f })}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
              <section className="flex min-h-[500px] flex-col rounded-2xl border border-[#dfe4d9] bg-white">
                <div className="border-b border-[#edf0e8] p-5">
                  <h2 className="font-semibold">Trade conversation</h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Keep every detail in one place · shared demo chat
                  </p>
                </div>
                <div className="max-h-[440px] flex-1 space-y-4 overflow-y-auto p-5">
                  {activeTrade.messages.map((m, i) => (
                    <div
                      key={i}
                      className={`${m.own ? "ml-8 bg-[#edf3e3]" : "mr-8 bg-[#f4f5f1]"} rounded-xl p-3`}
                    >
                      <p className="text-sm leading-6">{m.text}</p>
                      <p className="mt-2 text-xs text-slate-600">
                        {m.own === undefined ? "Demo system" : m.own ? "You" : "Trade partner"} ·{" "}
                        {new Date(m.time).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!message.trim()) return;
                    tradeAction("message", { message }, () => setMessage(""));
                  }}
                  className="flex gap-2 border-t border-[#edf0e8] p-4"
                >
                  <input
                    aria-label="Message"
                    placeholder="Write a message…"
                    className={field}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                  <button
                    aria-label="Send message"
                    disabled={busy}
                    className={`${button} bg-[#d5ef87] px-4`}
                  >
                    <Icon name="arrow" />
                  </button>
                </form>
              </section>
            </div>
          </>
        )}
        {route === "Wallet" && (
          <>
            <div className="mb-6 rounded-2xl bg-[#243b2c] p-7 text-white">
              <p className="text-sm text-slate-300">Total demo portfolio · illustrative USD</p>
              <p className="my-4 text-4xl font-semibold tracking-tight">
                {money(balance("BTC") * 67000 + balance("USDT"))}
              </p>
              <p className="text-sm text-slate-300">
                No real funds. Balances reflect only your demo activity.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {(["BTC", "USDT"] as Asset[]).map((a) => (
                <section key={a} className="rounded-2xl border border-[#dfe4d9] bg-white p-6">
                  <div className="flex items-center gap-3">
                    <Coin asset={a} />
                    <h2 className="font-semibold">{a === "BTC" ? "Bitcoin" : "Tether"}</h2>
                  </div>
                  <p className="mb-2 mt-5 text-2xl font-semibold">
                    {crypto(balance(a) - reserved(a), a)}
                  </p>
                  <p className="text-sm text-slate-600">
                    Available · {crypto(reserved(a), a)} reserved
                  </p>
                  <div className="mt-6 flex gap-3">
                    {["Deposit", "Withdraw"].map((action) => (
                      <button
                        key={action}
                        className={`${button} ${action === "Deposit" ? "bg-[#d5ef87]" : "border border-[#dfe4d9]"}`}
                        onClick={() => {
                          setWalletAsset(a);
                          setWithdraw({
                            address: "",
                            amount: "",
                            network: a === "BTC" ? "Bitcoin" : "Ethereum",
                          });
                          setModal(action);
                        }}
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <h2 className="mb-4 mt-8 text-xl font-semibold">Activity</h2>
            <div className="space-y-3">
              {store.entries.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center gap-4 rounded-xl border border-[#dfe4d9] bg-white p-5"
                >
                  <Coin asset={e.asset} small />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{e.label}</p>
                    <p className="mt-1 text-xs text-slate-600">
                      {new Date(e.time).toLocaleString()}
                    </p>
                  </div>
                  <p className="text-sm font-semibold">
                    {e.units > 0 ? "+" : ""}
                    {crypto(e.units, e.asset)}
                  </p>
                </div>
              ))}
              {!store.entries.length && (
                <p className="rounded-xl border border-dashed border-[#ccd7c3] p-8 text-center text-sm text-slate-600">
                  Completed demo trades and simulated withdrawals will appear here.
                </p>
              )}
            </div>
          </>
        )}
        {route === "My offers" && (
          <>
            <button className={`${button} mb-6 bg-[#d5ef87]`} onClick={createOffer}>
              <Icon name="plus" />
              Create offer
            </button>
            <div className="space-y-4">
              {store.offers
                .filter((o) => o.own)
                .map((o) => (
                  <section
                    key={o.id}
                    className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#dfe4d9] bg-white p-5"
                  >
                    <Coin asset={o.asset} />
                    <div className="flex-1">
                      <p className="font-semibold">
                        {o.side === "Buy" ? "Sell" : "Buy"} {o.asset} · {o.method}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {money(o.min)} – {money(o.max)} · {money(o.price)} / {o.asset}
                      </p>
                    </div>
                    <Status value={o.paused ? "Paused" : "Published"} />
                    <button
                      className={`${button} border border-[#dfe4d9]`}
                      aria-pressed={!!o.paused}
                      onClick={() =>
                        save("offers/manage", { id: o.id, action: o.paused ? "resume" : "pause" })
                      }
                    >
                      {o.paused ? "Resume" : "Pause"}
                    </button>
                    <button
                      className={button}
                      onClick={() => {
                        setEditId(o.id);
                        setDraft({
                          ...draft,
                          side: o.side === "Buy" ? "Sell" : "Buy",
                          asset: o.asset,
                          method: o.method,
                          min: String(o.min),
                          max: String(o.max),
                          available: String(o.capacity ?? o.max / o.price),
                          terms: o.terms || "",
                          margin: String(
                            Number(
                              ((o.price / (o.asset === "BTC" ? 67000 : 1) - 1) * 100).toFixed(6),
                            ),
                          ),
                        });
                        setModal("offer");
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className={`${button} text-red-800`}
                      onClick={() => {
                        setEditId(o.id);
                        setModal("delete");
                      }}
                    >
                      Delete
                    </button>
                  </section>
                ))}
              {!store.offers.some((o) => o.own) && (
                <Empty
                  title="Your terms. Your offer."
                  text="Publish an offer so other demo sessions can trade with you."
                  action={createOffer}
                />
              )}
            </div>
          </>
        )}
        {route.startsWith("trade/") && !ready && <p>Loading trade…</p>}
        {route.startsWith("trade/") && ready && !activeTrade && (
          <Empty
            title="Trade unavailable"
            text="Only participants can open a trade. Return to offers to start a new one."
            action={() => navigate("Buy")}
          />
        )}
        {!isMarket &&
          !["Home", "Wallet", "My offers", "My trades"].includes(route) &&
          !route.startsWith("trade/") && (
            <Empty
              title="Let's get you back to the market"
              text="This page isn't available."
              action={() => navigate("Buy")}
            />
          )}
        <footer className="mt-16 border-t border-[#d6dfcd] pt-12 text-[#33472d]">
          <div className="grid gap-10 pb-10 md:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <button
                onClick={() => navigate("Home")}
                aria-label={brand.name + " home"}
                className="min-h-11 rounded text-4xl font-bold tracking-[-2px] focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                {brand.wordmark}
                <span className="text-[#69874d]">.</span>
              </button>
              <p className="mt-4 max-w-64 text-sm leading-7 text-slate-600">
                A more human way to crypto.
                <br />
                Your people. Your payment. Your pace.
              </p>
              <button
                onClick={() =>
                  window.scrollTo({
                    top: 0,
                    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "instant"
                      : "smooth",
                  })
                }
                className="mt-5 inline-flex min-h-11 items-center gap-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Back to the top <span aria-hidden="true">↑</span>
              </button>
            </div>
            <nav aria-label="Footer marketplace">
              <h2 className="mb-3 text-xs font-semibold tracking-[1.5px] text-[#5a7049]">
                Marketplace
              </h2>
              {[
                ["Buy crypto", "Buy"],
                ["Sell crypto", "Sell"],
                ["Create an offer", "offer"],
              ].map(([label, target]) => (
                <button
                  key={target}
                  onClick={() => (target === "offer" ? createOffer() : navigate(target))}
                  className="group flex min-h-11 items-center gap-3 text-sm text-slate-600 transition-colors hover:text-[#284429] focus-visible:ring-2 focus-visible:ring-emerald-700"
                >
                  {label}
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                  >
                    ↗
                  </span>
                </button>
              ))}
            </nav>
            <nav aria-label="Footer workspace">
              <h2 className="mb-3 text-xs font-semibold tracking-[1.5px] text-[#5a7049]">
                Account and trades
              </h2>
              {[
                ["My trades", "My trades"],
                ["My offers", "My offers"],
                ["Demo wallet", "Wallet"],
                ["How it works", "help"],
              ].map(([label, target]) => (
                <button
                  key={target}
                  onClick={() => (target === "help" ? setModal("help") : navigate(target))}
                  className="flex min-h-11 items-center text-sm text-slate-600 transition-colors hover:text-[#284429] focus-visible:ring-2 focus-visible:ring-emerald-700"
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-4 border-t border-[#dce3d4] py-6">
            <p className="text-xs text-slate-600">
              © {new Date().getFullYear()} {brand.name} demo. People-powered possibilities.
            </p>
            <p className="max-w-md text-xs leading-6 text-slate-600">
              <span className="font-medium text-[#415a34]">
                Just a demo. Never send real funds.
              </span>
              <br />
              Trades and balances are simulated and saved on the marketplace server.
            </p>
            <span className="flex items-center gap-2 text-xs text-slate-600">
              <Icon name="globe" className="h-4 w-4" />
              English · USD demo
            </span>
          </div>
        </footer>
      </main>
      <nav
        aria-label="Mobile marketplace navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#dce3d6] bg-white px-2 pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        {mobileRoutes.slice(0, 3).map(([label, target]) => (
          <button
            key={target}
            onClick={() => navigate(target)}
            aria-current={route === target ? "page" : undefined}
            className={`min-h-14 border-t-2 text-sm ${route === target ? "border-[#536b42] font-semibold text-[#294331]" : "border-transparent text-slate-600"}`}
          >
            {label}
          </button>
        ))}
        <button
          className="min-h-14 text-sm font-semibold"
          aria-haspopup="dialog"
          onClick={() => setModal("navigation")}
        >
          More ↑
        </button>
      </nav>
      {notice && (
        <div
          role="status"
          className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-1/2 sm:bottom-5 z-[60] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 rounded-xl bg-[#243b2c] px-5 py-4 text-sm text-white shadow-lg"
        >
          {notice}
        </div>
      )}
      {modal && (
        <Modal
          key={modal}
          title={
            modal === "navigation"
              ? "Marketplace menu"
              : modal === "auth"
                ? "Account access"
                : modal === "quote"
                  ? `${selected?.side} ${selected?.asset}`
                  : modal === "merchant"
                    ? "Meet your merchant"
                    : modal === "offer"
                      ? `${editId ? "Edit" : "Create"} a demo offer`
                      : modal === "release"
                        ? "Confirm demo release"
                        : modal === "profile"
                          ? "Your " + brand.name
                          : modal === "dispute"
                            ? "Open a demo dispute"
                            : modal === "reset"
                              ? "Start a new demo session?"
                              : modal === "cancel"
                                ? "Cancel this trade?"
                                : modal === "delete"
                                  ? "Delete this offer?"
                                  : modal === "help"
                                    ? "How trading works"
                                    : `${modal} · simulation`
          }
          close={close}
        >
          {modal === "navigation" && (
            <nav aria-label="Marketplace menu" className="grid grid-cols-2 gap-2">
              {mobileRoutes.map(([label, target]) => (
                <button
                  key={target}
                  aria-current={route === target ? "page" : undefined}
                  className={`${button} border border-[#d8dfd3] ${route === target ? "bg-[#e8efdc]" : ""}`}
                  onClick={() => {
                    close();
                    navigate(target);
                  }}
                >
                  {label}
                </button>
              ))}
              <button className={button} onClick={createOffer}>
                Create offer
              </button>
              <button
                className={button}
                onClick={() => {
                  setName(store.name);
                  setModal(guest ? "auth" : "profile");
                }}
              >
                {guest ? "Sign in" : "Account settings"}
              </button>
            </nav>
          )}
          {modal === "auth" && (
            <SignIn
              done={() => {
                window.location.reload();
              }}
            />
          )}
          {modal === "quote" && selected && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <Avatar offer={selected} />
                <div>
                  <p className="font-semibold">{selected.name}</p>
                  <p className="text-xs text-slate-600">{selected.method} · 30-minute window</p>
                </div>
              </div>
              <Label text={`Amount (${selected.currency})`}>
                <input
                  className={field}
                  type="number"
                  value={quoteAmount}
                  onChange={(e) => setQuoteAmount(e.target.value)}
                />
              </Label>
              <p className="text-xs text-slate-600">
                Limits: {money(selected.min, selected.currency)} –{" "}
                {money(selected.max, selected.currency)}
              </p>
              <div className="space-y-3 rounded-xl bg-[#f0f4e8] p-4 text-sm">
                <p className="flex justify-between">
                  <span>Rate</span>
                  <strong>{money(selected.price, selected.currency)}</strong>
                </p>
                <p className="flex justify-between">
                  <span>Fee</span>
                  <span>{selected.side === "Buy" ? "0.5% of crypto" : "No seller fee"}</span>
                </p>
                <p className="flex justify-between gap-2 border-t border-[#d8e0ce] pt-3">
                  <span>You {selected.side === "Buy" ? "receive" : "sell"}</span>
                  <strong>
                    {crypto(
                      unitsFor(Math.max(0, +quoteAmount || 0), selected.price, selected.asset) *
                        (selected.side === "Buy" ? 0.995 : 1),
                      selected.asset,
                    )}
                  </strong>
                </p>
              </div>
              <p className="text-sm leading-6 text-slate-600">
                {selected.terms ||
                  "Use your own payment account. Follow the trade instructions. Never release crypto until payment receipt is confirmed independently."}
              </p>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  className="h-5 w-5 accent-emerald-800"
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                />
                I accept these terms. This is a demo, not a real trade.
              </label>
              {formError}
              <button
                className={`${button} w-full bg-[#d5ef87]`}
                disabled={busy || !ready}
                onClick={startTrade}
              >
                Start demo trade <Icon name="arrow" />
              </button>
            </div>
          )}
          {modal === "merchant" && selected && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <Avatar offer={selected} />
                <div>
                  <h3 className="text-xl font-semibold">{selected.name}</h3>
                  <p className="text-sm text-slate-600">
                    {selected.version ? "Marketplace participant" : "Sample merchant"}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f0f4e8] p-5">
                <div>
                  <p className="text-2xl font-semibold">{selected.trades.toLocaleString()}</p>
                  <p className="text-sm text-slate-600">Completed trades</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold">{selected.rating}%</p>
                  <p className="text-sm text-slate-600">Positive feedback</p>
                </div>
              </div>
              <h3 className="font-semibold">Available offers</h3>
              {store.offers
                .filter(
                  (o) =>
                    (o.merchantId ?? o.name) === (selected.merchantId ?? selected.name) &&
                    !o.paused &&
                    o.side === side,
                )
                .map((o) => (
                  <button
                    key={o.id}
                    className="flex min-h-14 w-full items-center gap-3 border-b border-[#e0e5d9] py-3 text-left text-sm"
                    onClick={() => openQuote(o)}
                  >
                    <Coin asset={o.asset} small />
                    <span className="flex-1">
                      {o.asset} · {o.method}
                    </span>
                    <span>{money(o.price * conversion, currency)}</span>
                    <Icon name="arrow" className="h-4 w-4" />
                  </button>
                ))}
            </div>
          )}
          {modal === "offer" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                publish();
              }}
            >
              <p className="text-sm text-slate-600">
                Publish to the shared demo marketplace. Prices and limits are in USD.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {[
                  ["side", "I want to", ["Buy", "Sell"]],
                  ["asset", "Crypto", ["BTC", "USDT"]],
                  ["method", "Payment method", ["Bank transfer", "Wise", "PayPal", "Revolut"]],
                ].map(([key, label, options]) => (
                  <Label key={String(key)} text={String(label)}>
                    <select
                      className={field}
                      value={draft[key as keyof typeof draft]}
                      onChange={(e) => setDraft({ ...draft, [String(key)]: e.target.value })}
                    >
                      {(options as string[]).map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </Label>
                ))}
                {[
                  ["margin", "Price margin (%)"],
                  ["min", "Minimum (USD)"],
                  ["max", "Maximum (USD)"],
                  ["available", "Available crypto"],
                ].map(([key, label]) => (
                  <Label key={key} text={label}>
                    <input
                      className={field}
                      type="number"
                      step="any"
                      value={draft[key as keyof typeof draft]}
                      onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    />
                  </Label>
                ))}
              </div>
              <Label text="Trade terms">
                <textarea
                  className={`${field} min-h-24 py-3`}
                  value={draft.terms}
                  onChange={(e) => setDraft({ ...draft, terms: e.target.value })}
                  placeholder="Explain your payment requirements…"
                />
              </Label>
              <div className="rounded-xl bg-[#f0f4e8] p-4 text-sm">
                Offer preview: {draft.side} {draft.asset} at{" "}
                <strong>
                  {money((draft.asset === "BTC" ? 67000 : 1) * (1 + +draft.margin / 100))}
                </strong>{" "}
                per {draft.asset}
                <p className="mt-2 text-xs text-slate-600">
                  Payment window: 30 minutes · sample USD market
                </p>
              </div>
              {formError}
              <button disabled={busy || !ready} className={`${button} w-full bg-[#d5ef87]`}>
                Save demo offer
              </button>
            </form>
          )}
          {modal === "profile" && (
            <div className="space-y-5">
              <p className="text-sm text-slate-600">
                Signed in as {store.email} · {store.role}
              </p>
              <Label text="Display name">
                <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
              </Label>
              <button
                className={`${button} w-full bg-[#d5ef87]`}
                onClick={() => {
                  if (!name.trim()) return setError("Enter a display name.");
                  void save("profile", { name }, () => {
                    close();
                    setNotice("Profile saved.");
                  });
                }}
              >
                Save profile
              </button>
              {formError}
              <button
                className={`${button} w-full border border-[#dfe4d9]`}
                onClick={() => {
                  close();
                  navigate("My offers");
                }}
              >
                Manage my offers
              </button>
              <button
                className={button}
                onClick={async () => {
                  try {
                    await request("auth/logout", {});
                    location.hash = "Home";
                    location.reload();
                  } catch {
                    setError("Sign-out failed. Try again.");
                  }
                }}
              >
                Sign out
              </button>
            </div>
          )}
          {modal === "Deposit" && (
            <div className="space-y-5">
              <Coin asset={walletAsset} />
              <p className="text-sm leading-7 text-slate-600">
                Real deposits are not connected. No deposit address is generated, and you should not
                send funds to this demo.
              </p>
              <div className="rounded-xl border border-dashed border-[#cbd8bf] p-6 text-center text-sm">
                Demo network: {walletAsset === "BTC" ? "Bitcoin" : "Ethereum"}
                <p className="mt-2 font-semibold">No real deposit address</p>
              </div>
              <button className={`${button} w-full bg-[#d5ef87]`} onClick={close}>
                Got it
              </button>
            </div>
          )}
          {modal === "Withdraw" && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Simulated withdrawal only. No transaction will be broadcast.
              </p>
              <Label text="Network">
                <select
                  className={field}
                  value={withdraw.network}
                  onChange={(e) => setWithdraw({ ...withdraw, network: e.target.value })}
                >
                  <option>{walletAsset === "BTC" ? "Bitcoin" : "Ethereum"}</option>
                </select>
              </Label>
              <Label text="Demo destination label">
                <input
                  className={field}
                  value={withdraw.address}
                  onChange={(e) => setWithdraw({ ...withdraw, address: e.target.value })}
                  placeholder="e.g. My sample wallet"
                />
              </Label>
              <Label text={`Amount (${walletAsset})`}>
                <input
                  className={field}
                  type="number"
                  step="any"
                  value={withdraw.amount}
                  onChange={(e) => setWithdraw({ ...withdraw, amount: e.target.value })}
                />
              </Label>
              <p className="text-sm text-slate-600">
                Demo fee: {crypto(walletAsset === "BTC" ? 0.00001 : 1, walletAsset)}
                <br />
                Net received:{" "}
                {crypto(
                  Math.max(0, (+withdraw.amount || 0) - (walletAsset === "BTC" ? 0.00001 : 1)),
                  walletAsset,
                )}
              </p>
              {formError}
              <button
                className={`${button} w-full bg-[#d5ef87]`}
                onClick={() => {
                  const n = +withdraw.amount;
                  if (
                    !withdraw.address.trim() ||
                    !Number.isFinite(n) ||
                    n <= (walletAsset === "BTC" ? 0.00001 : 1) ||
                    n > balance(walletAsset) - reserved(walletAsset)
                  )
                    return setError(
                      "Enter a destination label and a valid amount above the fee, within your available balance.",
                    );
                  setModal("withdraw-confirm");
                }}
              >
                Review simulated withdrawal
              </button>
            </div>
          )}
          {modal === "withdraw-confirm" && (
            <div className="space-y-5">
              <p className="text-sm leading-7">
                Simulate withdrawing {crypto(+withdraw.amount, walletAsset)} to “{withdraw.address}”
                on {withdraw.network}? This changes only your demo balance.
              </p>
              {formError}
              <button
                className={`${button} w-full bg-[#d5ef87]`}
                onClick={() => {
                  void save(
                    "withdraw",
                    { asset: walletAsset, units: withdraw.amount, destination: withdraw.address },
                    () => {
                      close();
                      setNotice("Simulated withdrawal recorded.");
                    },
                  );
                }}
              >
                Confirm simulation
              </button>
            </div>
          )}
          {modal === "dispute" && (
            <div className="space-y-4">
              <p className="text-sm leading-6 text-slate-600">
                Describe the issue for this simulation. No support team will be contacted and no
                real case will be opened.
              </p>
              <Label text="Reason">
                <textarea
                  className={`${field} min-h-28 py-3`}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Label>
              {formError}
              <button
                className={`${button} w-full bg-[#d5ef87]`}
                onClick={() =>
                  reason.trim()
                    ? tradeAction("dispute", { reason })
                    : setError("Please describe the issue.")
                }
              >
                Save demo dispute
              </button>
            </div>
          )}
          {["release", "cancel", "reset", "delete"].includes(modal) && (
            <div className="space-y-5">
              <p className="text-sm leading-7 text-slate-600">
                {modal === "release"
                  ? "Confirm that the simulated seller has independently checked receipt. This completes the demo trade and updates the local wallet. It cannot be undone in the trade."
                  : modal === "cancel"
                    ? "Cancel before payment is marked sent? Any reserved demo funds will become available again."
                    : modal === "reset"
                      ? "This browser will switch to a fresh demo session. Existing offers and trades remain on the marketplace, but you will lose access to manage them from this browser."
                      : "This removes the offer from the shared marketplace. Existing trades remain available."}
              </p>
              {formError}
              <button
                className={`${button} w-full bg-[#d5ef87]`}
                onClick={() => {
                  if (modal === "release") tradeAction("complete");
                  else if (modal === "cancel") tradeAction("cancel");
                  else if (modal === "reset") {
                    void save("session/new", {}, () => {
                      close();
                      navigate("Buy");
                    });
                  } else void save("offers/manage", { id: editId, action: "delete" }, close);
                }}
                disabled={busy}
              >
                Confirm{" "}
                {modal === "release" ? "demo release" : modal === "cancel" ? "cancellation" : modal}
              </button>
              <button className={`${button} w-full`} onClick={close}>
                Go back
              </button>
            </div>
          )}
          {modal === "help" && (
            <div className="space-y-5">
              {[
                ["Find an offer", "Compare merchants, payment methods, prices, and limits."],
                [
                  "Follow the trade",
                  "Read the terms, start a demo trade, and follow the step-by-step simulation.",
                ],
                [
                  "Confirm completion",
                  "Payment receipt must be independently confirmed before release. Never treat a screenshot as proof.",
                ],
              ].map(([t, d], i) => (
                <div key={t}>
                  <h3 className="font-semibold">
                    {i + 1}. {t}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{d}</p>
                </div>
              ))}
              <p className="rounded-xl bg-[#f0f4e8] p-4 text-sm">
                Demo offers and trades are shared through the marketplace server. All payments and
                balances are simulated.
              </p>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
function Empty({ title, text, action }: { title: string; text: string; action: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ccd7c3] bg-white p-12 text-center">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#edf3e3]">
        <Icon name="swap" />
      </div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-600">{text}</p>
      <button className={`${button} mt-6 bg-[#d5ef87]`} onClick={action}>
        Get started <Icon name="arrow" />
      </button>
    </div>
  );
}
