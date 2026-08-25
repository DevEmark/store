/**
 * The one password rule, shared by the browser and the server.
 *
 * Its own module because ./password reaches for node:crypto, which cannot be
 * imported into a client component — and the sign-in form has to state the same
 * minimum the API enforces, or someone gets told "at least 8 characters" by a
 * server that wanted 10.
 */

/** The shortest password worth calling one. */
export const MIN_PASSWORD = 8;

/** A ceiling, so nobody can post a novel to be scrypt-hashed. */
export const MAX_PASSWORD = 200;

/** Null when the password is acceptable, otherwise what to tell the customer. */
export function passwordProblem(password: string): string | null {
  const p = String(password ?? "");
  if (p.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (p.length > MAX_PASSWORD) return "That password is too long.";
  // Length is the only rule. Composition rules ("one capital, one symbol")
  // reliably produce worse passwords and a forgotten one a month later.
  return null;
}
