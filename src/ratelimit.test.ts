import { expect, test } from "bun:test";
import { rateLimiter } from "./ratelimit";

test("allows `limit` hits per window, per key", () => {
    const allow = rateLimiter(2, 1000);
    expect([allow("a", 0), allow("a", 10), allow("a", 20)]).toEqual([true, true, false]);
    expect(allow("b", 20)).toBe(true); // other addresses are unaffected
    expect(allow("a", 1005)).toBe(true); // the first hit has left the window
});

test("0 means unlimited", () => {
    const allow = rateLimiter(0, 1000);
    expect(Array.from({ length: 100 }, () => allow("a")).every(Boolean)).toBe(true);
});
