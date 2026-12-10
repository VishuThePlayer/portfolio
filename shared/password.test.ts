import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordHash, secretsMatch, timingSafeEqual, verifyPassword } from "./password";
import { matchTotp, totpCode, totpStep } from "./totp";

// Few iterations keep the tests fast; the real hash uses DEFAULT_ITERATIONS.
const ITERATIONS = 1000;

describe("password hashing", () => {
  it("verifies the right password and refuses others", async () => {
    const stored = await hashPassword("example-password", "pepper", ITERATIONS);
    expect(isPasswordHash(stored)).toBe(true);
    expect(await verifyPassword("example-password", "pepper", stored)).toBe(true);
    expect(await verifyPassword("example-passwore", "pepper", stored)).toBe(false);
    expect(await verifyPassword("", "pepper", stored)).toBe(false);
  });

  it("depends on the pepper, and salts every hash differently", async () => {
    const stored = await hashPassword("example-password", "pepper", ITERATIONS);
    expect(await verifyPassword("example-password", "another pepper", stored)).toBe(false);
    expect(await hashPassword("example-password", "pepper", ITERATIONS)).not.toBe(stored);
  });

  it("refuses anything that isn't a hash in the expected format", async () => {
    for (const stored of ["", "example-password", "pbkdf2-sha256$10$c2FsdA$aGFzaA", "bcrypt$10$x$y"]) {
      expect(isPasswordHash(stored)).toBe(false);
      expect(await verifyPassword("example-password", "pepper", stored)).toBe(false);
    }
  });
});

describe("comparisons", () => {
  it("timingSafeEqual is true only for equal bytes", () => {
    const bytes = (text: string) => new TextEncoder().encode(text);
    expect(timingSafeEqual(bytes("same"), bytes("same"))).toBe(true);
    expect(timingSafeEqual(bytes("same"), bytes("sane"))).toBe(false);
    expect(timingSafeEqual(bytes("same"), bytes("same and more"))).toBe(false);
    expect(timingSafeEqual(bytes("same and more"), bytes("same"))).toBe(false);
    expect(timingSafeEqual(bytes(""), bytes(""))).toBe(true);
    expect(timingSafeEqual(bytes("a"), bytes(""))).toBe(false);
  });

  it("secretsMatch compares whole strings", async () => {
    expect(await secretsMatch("key", "value", "value")).toBe(true);
    expect(await secretsMatch("key", "value", "valu")).toBe(false);
  });
});

describe("one-time codes", () => {
  // The test secret and codes published in RFC 6238, appendix B ("12345678901234567890" in base32).
  const SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

  it("matches the RFC's published codes", async () => {
    expect(await totpCode(SECRET, totpStep(59_000))).toBe("287082");
    expect(await totpCode(SECRET, totpStep(1111111109_000))).toBe("081804");
    expect(await totpCode(SECRET, totpStep(2000000000_000))).toBe("279037");
  });

  it("accepts the current code and its neighbours, and nothing else", async () => {
    const now = 1111111109_000;
    const step = totpStep(now);
    expect(await matchTotp(SECRET, "081804", now)).toBe(step);
    expect(await matchTotp(SECRET, await totpCode(SECRET, step - 1), now)).toBe(step - 1);
    expect(await matchTotp(SECRET, await totpCode(SECRET, step + 1), now)).toBe(step + 1);
    expect(await matchTotp(SECRET, await totpCode(SECRET, step + 2), now)).toBeNull();
    expect(await matchTotp(SECRET, "000000", now)).toBeNull();
    expect(await matchTotp(SECRET, "", now)).toBeNull();
  });
});
