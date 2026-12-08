const portValue = process.env.PORT ?? "4220";
const port = Number(portValue);
if (!/^\d+$/.test(portValue) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer from 1 to 65535.");
}

const configuredUrl = process.env.RELAY_PUBLIC_URL?.trim();
let publicOrigin: string | undefined;
if (configuredUrl) {
  const url = new URL(configuredUrl);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash
  ) {
    throw new Error("RELAY_PUBLIC_URL must be an HTTP or HTTPS origin without a path or credentials.");
  }
  publicOrigin = url.origin;
}

const cookieSetting = process.env.RELAY_SECURE_COOKIE?.trim();
if (cookieSetting && cookieSetting !== "0" && cookieSetting !== "1") {
  throw new Error("RELAY_SECURE_COOKIE must be 0 or 1.");
}

export const config = {
  port,
  bindHost: process.env.RELAY_BIND_HOST?.trim() || "127.0.0.1",
  publicOrigin,
  secureCookie: cookieSetting
    ? cookieSetting === "1"
    : publicOrigin?.startsWith("https://") ?? false,
};

export function allowsOrigin(origin: string | undefined, host: string | undefined) {
  if (!origin) return true;
  if (config.publicOrigin) return origin === config.publicOrigin;
  return origin === `http://${host}` || origin === `https://${host}`;
}
