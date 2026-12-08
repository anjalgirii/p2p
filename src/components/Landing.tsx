import { brand } from "../brand";
import { useState } from "react";
import { actionClass, Segmented, Select } from "./Controls";

const options = (values: string[]) => values.map((value) => ({ value, label: value }));
const steps = [
  {
    title: "Find your people.",
    text: "Compare prices, payment methods, and merchant feedback. Pick the offer that feels right.",
    icon: "01",
  },
  {
    title: "Agree. Pay. Stay in touch.",
    text: "See the terms upfront and keep the conversation in your trade room. No jumping between apps.",
    icon: "02",
  },
  {
    title: "Make your next move.",
    text: "Once receipt is confirmed, the trade completes. Your crypto, ready for what’s next.",
    icon: "03",
  },
];
export default function Landing({
  navigate,
  find,
}: {
  navigate: (route: string) => void;
  find: (side: string, asset: string, amount: string, method: string) => void;
}) {
  const [side, setSide] = useState("Buy");
  const [asset, setAsset] = useState("BTC");
  const [amount, setAmount] = useState("250");
  const [method, setMethod] = useState("All payment methods");
  const [faq, setFaq] = useState<number | null>(0);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const faqs = [
    [
      "What is peer-to-peer trading?",
      "You trade directly with another person instead of buying from an exchange. Compare offers by price, payment method, and merchant feedback, then follow the instructions in your trade room.",
    ],
    [
      "Do I need to buy a whole Bitcoin?",
      "No. You can buy a fraction of a Bitcoin. Every offer lists its own minimum and maximum amount, so you can find a size that works for you.",
    ],
    [
      "What payment methods can I explore?",
      "The demo includes bank transfer, Wise, Revolut, and PayPal sample offers. Availability in a real marketplace would depend on your region and each merchant’s terms.",
    ],
    [
      "Can I trade real money here?",
      "Not here. " +
        brand.name +
        " is currently an interactive UI demo. Offers and trade chat are shared through the marketplace. Balances and escrow steps are simulated. Never send real funds.",
    ],
  ];
  return (
    <div>
      <section className="relative grid gap-12 pb-16 pt-5 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16 lg:pb-20 lg:pt-10">
        <div className="min-w-0">
          <h1 className="mb-6 mt-7 text-[clamp(48px,5.8vw,78px)] font-medium leading-[1.04] tracking-[-3.6px] text-[#243b2c]">
            Peer-to-peer crypto marketplace
          </h1>
          <p className="mt-9 max-w-[440px] text-lg leading-8 text-[#5c6758]">
            Browse BTC and USDT offers by price, payment method, and trade limits. Try the full
            trade flow with simulated funds.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              className={`${actionClass} min-h-13 bg-[#263e2d] px-6 text-white hover:bg-[#355139]`}
              onClick={() => navigate("Buy")}
            >
              Explore the marketplace <Arrow />
            </button>
            <button
              className={`${actionClass} min-h-13 text-[#344d35] hover:bg-[#e9eede]`}
              onClick={() =>
                document
                  .getElementById("how-it-works")
                  ?.scrollIntoView({
                    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "instant"
                      : "smooth",
                  })
              }
            >
              See how it works <span aria-hidden="true">↓</span>
            </button>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#58644e]">
            <span>✓ Clear terms, upfront</span>
            <span>✓ Your choice of payment</span>
            <span>✓ No whole coin needed</span>
          </div>
        </div>
        <div className="relative min-w-0 rounded-[28px] bg-[#e9efdf] p-5 md:p-8">
          <div
            aria-hidden="true"
            className="absolute -right-4 -top-5 hidden h-24 w-24 items-center justify-center rounded-full border-[12px] border-[#f7f8f5] bg-[#d7ebac] text-4xl font-medium text-[#466139] md:flex"
          >
            ↗
          </div>
          <form
            className="relative rounded-2xl border border-[#dfe5d6] bg-white p-6 shadow-[0_12px_40px_#30452108] md:p-7"
            onSubmit={(e) => {
              e.preventDefault();
              if (amount && (!Number.isFinite(+amount) || +amount <= 0))
                return setError("Enter an amount above zero, or leave it blank to browse.");
              setError("");
              find(side, asset, amount, method);
            }}
          >
            <div className="mb-5">
              <h2 className="text-xl font-semibold tracking-[-.5px]">
                Your next move starts here.
              </h2>
              <p className="mt-2 text-sm text-slate-600">A few details. The right offers.</p>
            </div>
            <Segmented
              label="Trade direction"
              value={side}
              options={["Buy", "Sell"]}
              onChange={setSide}
            />
            <div className="mb-4 mt-5">
              <p id="landing-asset" className="mb-2 text-sm font-medium">
                I want to {side.toLowerCase()}
              </p>
              <Select
                label="Choose crypto"
                value={asset}
                onChange={setAsset}
                options={[
                  { value: "BTC", label: "Bitcoin", detail: "BTC" },
                  { value: "USDT", label: "Tether", detail: "USDT" },
                ]}
              />
            </div>
            <label className="block text-sm font-medium">
              For this amount
              <div className="mt-2 flex items-center rounded-lg border border-[#dfe3d9] px-4 focus-within:ring-2 focus-within:ring-emerald-700">
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Any amount"
                  type="number"
                  min="0"
                  aria-label="Amount in USD"
                  className="min-h-14 w-full min-w-0 bg-transparent text-xl font-medium outline-none"
                />
                <span className="border-l border-[#e3e7dd] pl-4 text-sm text-slate-600">USD</span>
              </div>
            </label>
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium">Pay with</p>
              <Select
                label="Choose payment method"
                value={method}
                onChange={setMethod}
                options={options([
                  "All payment methods",
                  "Bank transfer",
                  "Wise",
                  "Revolut",
                  "PayPal",
                ])}
              />
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-red-800">
                {error}
              </p>
            )}
            <button
              className={`${actionClass} mt-6 min-h-13 w-full justify-between bg-[#d4ed93] text-[#293e27] hover:bg-[#c7e47c]`}
            >
              Find {side.toLowerCase()} offers <Arrow />
            </button>
            <p className="mt-4 text-center text-xs text-slate-600">
              Browse freely. Sign in to trade with simulated funds.
            </p>
          </form>
          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-[#516444]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#a8bd92]">
              ✓
            </span>
            Review every price and fee before you trade.
          </div>
        </div>
      </section>
      <section
        aria-label="Sample payment methods"
        className="flex flex-wrap items-center justify-between gap-5 border-y border-[#dfe4d8] py-6"
      >
        <div>
          <p className="text-sm font-semibold text-[#35482f]">Your money. Your method.</p>
          <p className="mt-1 text-xs text-slate-600">Pick one to start exploring.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {["Wise", "Revolut", "PayPal", "Bank transfer"].map((m, i) => (
            <button
              key={m}
              aria-pressed={method === m}
              onClick={() => {
                setMethod(m);
                document
                  .querySelector("form")
                  ?.scrollIntoView({
                    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "instant"
                      : "smooth",
                    block: "center",
                  });
              }}
              className={`group flex min-h-13 items-center gap-3 rounded-xl border px-4 text-sm font-semibold transition-[background-color,transform,border-color] duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 motion-reduce:transform-none motion-reduce:transition-none ${method === m ? "border-[#96b377] bg-[#e8f0db]" : "border-[#e1e6d9] bg-white hover:border-[#b5c5a3]"}`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm ${i === 0 ? "bg-[#d7f698] text-[#35472b]" : i === 2 ? "bg-[#e6edf9] text-[#244c8a]" : "bg-[#edf0e8] text-[#3b4b33]"}`}
              >
                {["W", "R", "P", "↔"][i]}
              </span>
              {m}
              <span
                aria-hidden="true"
                className="ml-1 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
              >
                ↗
              </span>
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-600">Demo methods, not integrations</span>
      </section>
      <section id="how-it-works" className="scroll-mt-6 py-16 md:py-20">
        <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-3 flex items-center gap-2 text-xs font-medium tracking-[1.8px] text-[#5c7048]">
              <span className="h-px w-7 bg-[#8eaa6e]" />
              GIVE IT A LITTLE TEST DRIVE
            </p>
            <h2 className="text-3xl font-medium tracking-[-1px] md:text-4xl">
              You’re three steps away.
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-6 text-slate-600">
            Swipe through, or choose a step.
            <br />
            See how your first trade comes together.
          </p>
        </div>
        <div>
          <div
            id="trade-walkthrough"
            aria-label="Trade walkthrough steps"
            className="flex snap-x snap-mandatory gap-8 overflow-x-auto pb-5 [scrollbar-color:#a8ba93_transparent] md:gap-10"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.scrollWidth > el.clientWidth + 10) {
                const first = el.firstElementChild as HTMLElement;
                setStep(Math.min(2, Math.round(el.scrollLeft / (first.offsetWidth + 32))));
              }
            }}
          >
            {steps.map((s, i) => (
              <button
                id={`walkthrough-step-${i}`}
                aria-pressed={step === i}
                key={s.title}
                onClick={(e) => {
                  setStep(i);
                  const el = e.currentTarget;
                  const parent = el.parentElement;
                  if (parent && parent.scrollWidth > parent.clientWidth + 10)
                    parent.scrollTo({
                      left: el.offsetLeft - (parent.firstElementChild as HTMLElement).offsetLeft,
                      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                        ? "instant"
                        : "smooth",
                    });
                }}
                className={`group w-[82%] shrink-0 snap-start border-t-2 py-6 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 motion-reduce:transition-none md:w-[calc((100%_-_80px)/3)] ${step === i ? "border-[#365734]" : "border-[#dbe2d3] hover:border-[#93ab7d]"}`}
              >
                <span className="mb-6 flex items-center justify-between">
                  <span
                    className={`text-sm font-medium ${step === i ? "text-[#365734]" : "text-slate-600"}`}
                  >
                    {s.icon} /
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-xl text-[#5b7049] transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                  >
                    ↗
                  </span>
                </span>
                <span className="block text-xl font-medium tracking-[-.5px]">{s.title}</span>
                <span className="mt-3 block max-w-sm text-sm leading-7 text-slate-600">
                  {s.text}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-5 grid min-w-0 items-center gap-8 border-y border-[#d9e2ce] py-8 md:grid-cols-[.8fr_1.2fr] md:gap-16 md:py-10">
            <div>
              <p className="text-xs font-medium tracking-widest text-[#5a704a]">
                SEE IT IN ACTION · 0{step + 1}
              </p>
              <h3 className="mt-4 text-2xl font-medium tracking-tight">
                {
                  [
                    "An offer that works for you.",
                    "One conversation. All the details.",
                    "Your next chapter starts here.",
                  ][step]
                }
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                An illustrative preview, not a real trade. Explore at your own pace.
              </p>
              <div className="mt-5 flex items-center gap-3">
                <button
                  aria-label="Previous walkthrough step"
                  disabled={step === 0}
                  onClick={() => {
                    setStep(step - 1);
                    const el = document.getElementById(`walkthrough-step-${step - 1}`);
                    const parent = el?.parentElement;
                    if (el && parent)
                      parent.scrollTo({
                        left: el.offsetLeft - (parent.firstElementChild as HTMLElement).offsetLeft,
                        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                          ? "instant"
                          : "smooth",
                      });
                  }}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#c5d1b9] text-lg focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-not-allowed disabled:text-slate-600"
                >
                  ←
                </button>
                <button
                  aria-label="Next walkthrough step"
                  disabled={step === 2}
                  onClick={() => {
                    setStep(step + 1);
                    const el = document.getElementById(`walkthrough-step-${step + 1}`);
                    const parent = el?.parentElement;
                    if (el && parent)
                      parent.scrollTo({
                        left: el.offsetLeft - (parent.firstElementChild as HTMLElement).offsetLeft,
                        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                          ? "instant"
                          : "smooth",
                      });
                  }}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#c5d1b9] text-lg focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-not-allowed disabled:text-slate-600"
                >
                  →
                </button>
                <span className="ml-2 text-xs text-slate-600">{step + 1} of 3</span>
              </div>
            </div>
            <div className="flex min-h-[320px] min-w-0 flex-col justify-center md:px-8">
              <div className="mb-4 flex items-center justify-between text-xs text-[#526347]">
                <span className="font-medium">TRADE PREVIEW</span>
                <span>0{step + 1} / 03</span>
              </div>
              <div className="mb-6 flex gap-1.5" aria-hidden="true">
                {steps.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-[#6d8d4e]" : "bg-[#c7d4b7]"}`}
                  />
                ))}
              </div>
              <div
                key={step}
                className="py-5 motion-safe:animate-[panel-in_300ms_ease-out]"
                aria-live="polite"
              >
                {step === 0 ? (
                  <>
                    <div className="mb-5 flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e7ecdc] text-xs font-semibold">
                        AT
                      </span>
                      <div>
                        <p className="text-sm font-semibold">
                          AtlasTrading <span className="text-[#62804c]">✓</span>
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          Sample merchant · 99% positive
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-between border-y border-[#e7ebdf] py-4">
                      <div>
                        <p className="text-xs text-slate-600">You pay</p>
                        <p className="mt-1 text-xl font-semibold">$250.00</p>
                      </div>
                      <span className="self-center text-xl text-[#6b8057]">⇄</span>
                      <div className="text-right">
                        <p className="text-xs text-slate-600">You explore</p>
                        <p className="mt-1 text-xl font-semibold">Bitcoin</p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm text-slate-600">
                      Bank transfer <span className="float-right">Clear terms, upfront</span>
                    </p>
                  </>
                ) : step === 1 ? (
                  <>
                    <div className="mb-4 flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#6c8f4b]" />
                      <p className="text-sm font-semibold">Your dedicated trade room</p>
                    </div>
                    <div className="mr-8 rounded-xl rounded-tl-none bg-[#edf2e6] p-3 text-sm leading-6">
                      Hi! Ready when you are. Please review the payment instructions first.
                    </div>
                    <div className="ml-9 mt-3 rounded-xl rounded-br-none bg-[#dbe9c4] p-3 text-sm leading-6">
                      Thanks! Everything’s clear.
                    </div>
                    <p className="mt-4 text-xs text-slate-600">
                      Sample conversation · no message sent
                    </p>
                  </>
                ) : (
                  <div className="py-3 text-center">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e4efcf] text-2xl text-[#486738]">
                      ✓
                    </span>
                    <h3 className="mt-4 text-xl font-semibold">All in one place.</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      A completed trade, an updated demo balance, and your next move.
                    </p>
                    <span className="mt-4 inline-flex rounded-full bg-[#edf3e4] px-3 py-1 text-xs text-[#4c683b]">
                      Illustrative preview only
                    </span>
                  </div>
                )}
              </div>
              <button
                onClick={() => navigate("Buy")}
                className="mt-4 inline-flex min-h-11 items-center justify-between gap-3 border-t border-[#d9e2ce] pt-4 text-sm font-semibold text-[#365734] focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Browse offers <Arrow />
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="grid gap-10 py-8 lg:grid-cols-[1.1fr_1fr] lg:gap-24">
        <div className="py-5">
          <h2 className="mt-5 max-w-md text-3xl font-medium leading-tight tracking-[-1px] md:text-[40px]">
            Review an offer before you trade
          </h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-600">
            A price you can compare. A person you can talk to. A clear next step, from first hello
            to completed trade.
          </p>
          <button
            onClick={() => navigate("Buy")}
            className="group mt-6 inline-flex min-h-11 items-center gap-5 border-b border-[#718c57] text-sm font-semibold text-[#34532f] focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            Let’s find your first offer
            <span className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none">
              <Arrow />
            </span>
          </button>
          <p className="mt-3 text-xs text-slate-600">
            Just exploring? That’s exactly what this demo is for.
          </p>
        </div>
        <div>
          {[
            ["Compare with context", "Merchant history and feedback alongside every offer."],
            ["See the full picture", "Rates, limits, and fees before you confirm."],
            ["Keep the conversation together", "A dedicated trade room with a clear next step."],
          ].map(([title, text], i) => (
            <div className="flex gap-5 border-b border-[#dce3d4] py-6 last:border-0" key={title}>
              <span className="mt-1 text-xs text-[#5b7547]">0{i + 1}</span>
              <div>
                <h3 className="text-base font-medium">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-8 pb-8 pt-16 md:grid-cols-[.8fr_1.2fr] md:pt-20">
        <div>
          <p className="mb-3 text-xs tracking-[1.8px] text-[#5c7048]"></p>
          <h2 className="text-3xl font-medium tracking-[-1px]">Frequently asked questions</h2>
          <p className="mt-4 max-w-xs text-sm leading-7 text-slate-600"></p>
        </div>
        <div>
          {faqs.map(([q, a], i) => (
            <div key={q} className="border-b border-[#dfe4d8]">
              <button
                aria-expanded={faq === i}
                aria-controls={`faq-${i}`}
                onClick={() => setFaq(faq === i ? null : i)}
                className="flex min-h-17 w-full items-center justify-between gap-5 py-4 text-left text-sm font-medium focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                {q}
                <span
                  aria-hidden="true"
                  className={`text-xl transition-transform duration-200 motion-reduce:transition-none ${faq === i ? "rotate-45" : ""}`}
                >
                  +
                </span>
              </button>
              <div
                id={`faq-${i}`}
                inert={faq !== i}
                className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${faq === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
              >
                <div className="overflow-hidden">
                  <p className="pb-5 pr-6 text-sm leading-7 text-slate-600">{a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
function Arrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 shrink-0">
      <path
        d="M5 12h14m-5-5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
