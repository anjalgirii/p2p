import { Rejection } from "./accounts.ts";

export async function verifyPurchase(input: unknown) {
  if (typeof input !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(input)) {
    throw new Rejection("Enter the purchase code from your CodeCanyon license certificate.", 400);
  }

  let url: URL;
  try {
    url = new URL(process.env.RELAY_ENVATO_VERIFIER_URL ?? "");
    const local = url.protocol === "http:" && url.hostname === "127.0.0.1";
    if (
      (!local && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error("Invalid verifier URL");
    }
  } catch {
    throw new Rejection(
      "The Envato verification service is not configured. Contact the author.",
      503,
    );
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purchaseCode: input.toLowerCase() }),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new Rejection("The Envato verification service is unavailable. Try again.", 503);
  }
  if (response.status === 204) return;
  if (response.status === 422) {
    throw new Rejection("This purchase code could not be verified for this item.", 422);
  }
  throw new Rejection("The Envato verification service is unavailable. Try again.", 503);
}
