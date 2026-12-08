import { useEffect, useState } from "react";
import { brand } from "../brand";
import App from "../App";
import { request } from "./Operations";

type Site = { installed: boolean; purchaseRequired: boolean; name: string; wordmark: string };
const field = "mt-1 block w-full rounded-md border border-[#afbcab] bg-white px-3 py-2";
const steps = ["Branding", "Administrator", "Starting data"];
export function Install() {
  const [site, setSite] = useState<Site>(),
    [error, setError] = useState(""),
    [step, setStep] = useState(0),
    [busy, setBusy] = useState(false);
  const [name, setName] = useState("Relay"),
    [wordmark, setWordmark] = useState("relay"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const [key, setKey] = useState(() =>
    location.hash.startsWith("#install=") ? location.hash.slice(9) : "",
  );
  const [purchaseCode, setPurchaseCode] = useState("");
  const [samples, setSamples] = useState(false);
  async function load() {
    try {
      const data = await request<Site>("setup");
      Object.assign(brand, { name: data.name, wordmark: data.wordmark });
      document.title = data.name + " · P2P marketplace";
      setSite(data);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  if (!site)
    return (
      <main className="p-8">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={load}>Retry</button>
          </>
        ) : (
          "Loading marketplace…"
        )}
      </main>
    );
  if (site.installed) return <App />;
  return (
    <main className="min-h-screen bg-[#f6f8f2] px-5 py-12 text-[#24392b]">
      <form
        className="mx-auto max-w-lg rounded-2xl border border-[#dce4d4] bg-white p-7 shadow-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          if (step === 1 && password !== confirm) {
            setError("The passwords must match.");
            return;
          }
          if (step < 2) {
            setStep(step + 1);
            return;
          }
          setBusy(true);
          try {
            await request("setup", { key, name, wordmark, email, password, samples, purchaseCode });
            location.replace(location.pathname + "#Admin");
            location.reload();
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        <p className="text-sm">Marketplace installation · {step + 1} of 3</p>
        <h1 className="my-4 text-3xl font-semibold">{steps[step]}</h1>
        <div className="grid gap-4">
          {step === 0 && (
            <>
              <label>
                Marketplace name
                <input
                  className={field}
                  required
                  maxLength={48}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Wordmark
                <input
                  className={field}
                  required
                  maxLength={24}
                  value={wordmark}
                  onChange={(e) => setWordmark(e.target.value)}
                />
              </label>
              <label>
                Setup key
                <input
                  className={field}
                  required
                  type="password"
                  autoComplete="off"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
                <small>The private terminal link fills this in for you.</small>
              </label>
            </>
          )}
          {step === 1 && (
            <>
              <label>
                Administrator email
                <input
                  className={field}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Password (12 characters minimum)
                <input
                  className={field}
                  type="password"
                  required
                  minLength={12}
                  maxLength={200}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label>
                Confirm password
                <input
                  className={field}
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </label>
            </>
          )}
          {step === 2 && (
            <>
              {site.purchaseRequired && (
                <label>
                  Envato purchase code
                  <input
                    className={field}
                    required
                    type="password"
                    autoComplete="off"
                    maxLength={36}
                    value={purchaseCode}
                    onChange={(event) => setPurchaseCode(event.target.value.trim())}
                  />
                  <small>
                    Find the code in your CodeCanyon license certificate. It is sent to the author's
                    verification service.
                  </small>
                </label>
              )}
              <p>
                Install <strong>{name}</strong> with {email} as administrator.
              </p>
              <label>
                <input type="radio" checked={!samples} onChange={() => setSamples(false)} /> Empty
                marketplace
              </label>
              <label>
                <input type="radio" checked={samples} onChange={() => setSamples(true)} /> Add 24
                sample offers and 64 simulated trades
              </label>
            </>
          )}
          {error && (
            <p className="text-red-800" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-between">
            {step > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep(step - 1);
                  setError("");
                }}
              >
                Back
              </button>
            )}
            <button
              className="ml-auto rounded-md bg-[#294331] px-5 py-2 text-white"
              disabled={busy}
            >
              {step < 2 ? "Continue" : "Install marketplace"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
