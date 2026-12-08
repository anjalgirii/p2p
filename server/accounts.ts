import { config } from "./config.ts";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { DatabaseSync } from "node:sqlite";
import type { IncomingMessage, ServerResponse } from "node:http";

export type Role = "buyer" | "seller" | "admin";
export type Viewer = { id: string; name: string; role: Role | "guest"; email?: string };
export class Rejection extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
const derive = promisify(scrypt);
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const cookie = (req: IncomingMessage, name: string) =>
  req.headers.cookie
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(name + "="))
    ?.slice(name.length + 1) ?? "";
const attributes =
  "; Path=/; HttpOnly; SameSite=Strict" +
  (config.secureCookie ? "; Secure" : "");
export function accounts(db: DatabaseSync, allowBootstrap = true) {
  db.exec(`CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,role TEXT NOT NULL,salt TEXT NOT NULL,digest TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS logins(token TEXT PRIMARY KEY,account TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS audit(at INTEGER NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,subject TEXT NOT NULL,detail TEXT NOT NULL);`);
  // Additive migration for installs created by earlier script versions.
  const columns = db.prepare("PRAGMA table_info(accounts)").all() as { name: string }[];
  if (!columns.some((column) => column.name === "status"))
    db.exec("ALTER TABLE accounts ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  const adminEmail = process.env.RELAY_ADMIN_EMAIL?.trim().toLowerCase();
  const secret = process.env.RELAY_ADMIN_PASSWORD;
  if (
    allowBootstrap &&
    adminEmail &&
    secret &&
    !db.prepare("SELECT 1 FROM accounts WHERE role='admin'").get()
  ) {
    if (secret.length < 12 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail))
      throw Error("Use a valid admin email and at least 12 password characters.");
    const salt = randomBytes(16).toString("hex"),
      id = randomUUID();
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare("INSERT INTO sessions VALUES (?,?)").run(id, "Administrator");
      db.prepare("INSERT INTO accounts(id,email,role,salt,digest) VALUES (?,?,?,?,?)").run(
        id,
        adminEmail,
        "admin",
        salt,
        scryptSync(secret, salt, 64).toString("hex"),
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function viewer(req: IncomingMessage): Viewer {
    const row = db
      .prepare(
        "SELECT a.id,a.email,a.role,s.name FROM logins l JOIN accounts a ON a.id=l.account JOIN sessions s ON s.id=a.id WHERE l.token=? AND l.expires>? AND a.status='active'",
      )
      .get(hash(cookie(req, "relay_login")), Date.now());
    if (row)
      return {
        id: String(row.id),
        name: String(row.name),
        role: row.role as Role,
        email: String(row.email),
      };
    const legacy = db
      .prepare("SELECT id,name FROM sessions WHERE id=? AND id NOT IN (SELECT id FROM accounts)")
      .get(cookie(req, "relay_market"));
    return {
      id: String(legacy?.id ?? "anonymous"),
      name: String(legacy?.name ?? "Guest"),
      role: "guest",
    };
  }
  const attempts = new Map<string, { count: number; until: number }>();
  async function auth(
    path: string,
    input: Record<string, unknown>,
    req: IncomingMessage,
    res: ServerResponse,
  ) {
    if (path === "logout") {
      db.prepare("DELETE FROM logins WHERE token=?").run(hash(cookie(req, "relay_login")));
      res.setHeader("Set-Cookie", "relay_login=; Max-Age=0" + attributes);
      return {};
    }
    if (path !== "register" && path !== "login")
      throw new Rejection("Unknown account action.", 404);
    const ip = req.socket.remoteAddress ?? "";
    const now = Date.now();
    const attempt = attempts.get(ip);
    if (!attempt || attempt.until <= now) attempts.set(ip, { count: 0, until: now + 60000 });
    if (++attempts.get(ip)!.count > 30)
      throw new Rejection("Too many attempts. Try again in a minute.", 429);
    const email = String(input.email ?? "")
        .trim()
        .toLowerCase(),
      password = input.password;
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" ||
      password.length > 200
    )
      throw new Rejection("Enter a valid email and password.");
    let row = db.prepare("SELECT * FROM accounts WHERE email=?").get(email);
    const salt =
      path === "register"
        ? randomBytes(16).toString("hex")
        : String(row?.salt ?? "00000000000000000000000000000000");
    const digest = (await derive(password, salt, 64)) as Buffer;
    if (path === "register") {
      const name = String(input.name ?? "").trim();
      if (!name || name.length > 50 || password.length < 12)
        throw new Rejection("Enter a display name and a password of at least 12 characters.");
      if (db.prepare("SELECT 1 FROM accounts WHERE email=?").get(email))
        throw new Rejection("This email is unavailable.", 409);
      const old = viewer(req),
        id = old.role === "guest" && old.id !== "anonymous" ? old.id : randomUUID();
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare(
          "INSERT INTO sessions VALUES (?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name",
        ).run(id, name);
        db.prepare("INSERT INTO accounts(id,email,role,salt,digest) VALUES (?,?,?,?,?)").run(
          id,
          email,
          "buyer",
          salt,
          digest.toString("hex"),
        );
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      row = { id };
    } else if (!row || !timingSafeEqual(digest, Buffer.from(String(row.digest), "hex")))
      throw new Rejection("Email or password is incorrect.", 401);
    else if (row.status === "suspended")
      throw new Rejection("This account is suspended. Contact the marketplace team.", 403);
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM logins WHERE expires<=? OR token=?").run(
      now,
      hash(cookie(req, "relay_login")),
    );
    db.prepare("INSERT INTO logins VALUES (?,?,?)").run(
      hash(token),
      String(row.id),
      now + 7 * 86400000,
    );
    res.setHeader("Set-Cookie", [
      "relay_login=" + token + "; Max-Age=604800" + attributes,
      "relay_market=; Max-Age=0" + attributes,
    ]);
    return {};
  }
  return { viewer, auth };
}
