import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "crypto";
import { promisify } from "util";

/**
 * Password hashing. Server-only.
 *
 * scrypt from Node's own crypto — memory-hard, in the standard library, and so
 * no third-party dependency sits between E-MARK and its customers' passwords.
 *
 * The stored form carries its own parameters:
 *
 *     scrypt$16384$8$1$<salt-b64>$<hash-b64>
 *
 * so N can be raised in a year's time without a migration: old hashes keep
 * verifying under the parameters they were written with, and each one is
 * rewritten at the new cost the next time its owner signs in successfully.
 */

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem?: number }
) => Promise<Buffer>;

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;
// scrypt's default maxmem (32MB) is below what 16384/8 asks for.
const MAXMEM = 64 * 1024 * 1024;

// The rule itself lives in ./password-rules, which the sign-in form can import
// without dragging node:crypto into the browser bundle.
export { MIN_PASSWORD, MAX_PASSWORD, passwordProblem } from "./password-rules";

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/**
 * Constant-time check against a stored hash. False for anything malformed —
 * a corrupt row must read as "wrong password", never as "no password needed".
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [scheme, n, r, p, saltB64, hashB64] = String(stored ?? "").split("$");
    if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;

    const salt = Buffer.from(saltB64, "base64");
    const expected = Buffer.from(hashB64, "base64");
    if (salt.length === 0 || expected.length === 0) return false;

    const actual = await scrypt(password, salt, expected.length, {
      N: Number(n) || N,
      r: Number(r) || R,
      p: Number(p) || P,
      maxmem: MAXMEM,
    });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** True when a hash was written at cost parameters we have since moved past. */
export function needsRehash(stored: string): boolean {
  const [scheme, n, r, p] = String(stored ?? "").split("$");
  return scheme !== "scrypt" || Number(n) !== N || Number(r) !== R || Number(p) !== P;
}
