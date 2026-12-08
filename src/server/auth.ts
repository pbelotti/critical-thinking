import crypto from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

export const FAMILY_COOKIE = "ct_family";
export const PARENT_COOKIE = "ct_parent";
const FAMILY_DAYS = 180;
const PARENT_MINUTES = 30;

export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length;
}

function readSigned(req: FastifyRequest, name: string): string | null {
  const raw = req.cookies[name];
  if (!raw) return null;
  const res = req.unsignCookie(raw);
  return res.valid ? res.value : null;
}

/** Cookie value is "<kind>:<expiresAtMs>", signed with SESSION_SECRET. */
function isValid(value: string | null, kind: string): boolean {
  if (!value) return false;
  const [k, exp] = value.split(":");
  return k === kind && Number(exp) > Date.now();
}

export function hasFamily(req: FastifyRequest): boolean {
  return isValid(readSigned(req, FAMILY_COOKIE), "family");
}

export function hasParent(req: FastifyRequest): boolean {
  return hasFamily(req) && isValid(readSigned(req, PARENT_COOKIE), "parent");
}

export function setFamily(reply: FastifyReply, secure: boolean): void {
  const exp = Date.now() + FAMILY_DAYS * 86400_000;
  reply.setCookie(FAMILY_COOKIE, `family:${exp}`, {
    signed: true,
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: FAMILY_DAYS * 86400,
  });
}

export function setParent(reply: FastifyReply, secure: boolean): void {
  const exp = Date.now() + PARENT_MINUTES * 60_000;
  reply.setCookie(PARENT_COOKIE, `parent:${exp}`, {
    signed: true,
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: PARENT_MINUTES * 60,
  });
}

export function clearCookies(reply: FastifyReply): void {
  reply.clearCookie(FAMILY_COOKIE, { path: "/" });
  reply.clearCookie(PARENT_COOKIE, { path: "/" });
}

/** A small in-memory sliding-window limiter, keyed by IP + bucket name. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private limit: number, private windowMs: number) {}

  allow(key: string): boolean {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
}
