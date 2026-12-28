import test from "node:test";
import assert from "node:assert/strict";
import { trustedProxyAddress } from "../src/lib/proxy-identity.ts";

test("only a configured proxy header with a valid IP contributes identity", () => {
  const headers = new Headers({
    "x-forwarded-for": "198.51.100.7",
    "x-vercel-forwarded-for": "203.0.113.8, 10.0.0.1",
  });
  assert.equal(trustedProxyAddress(headers), "unknown");
  assert.equal(trustedProxyAddress(headers, "x-vercel-forwarded-for"), "203.0.113.8");
  assert.equal(trustedProxyAddress(headers, "x-forwarded-for"), "198.51.100.7");
});

test("missing, malformed, and spoofed unconfigured headers fail closed", () => {
  assert.equal(trustedProxyAddress(new Headers({ "x-forwarded-for": "203.0.113.9" })), "unknown");
  assert.equal(trustedProxyAddress(new Headers({ "x-vercel-forwarded-for": "not-an-ip" }), "x-vercel-forwarded-for"), "unknown");
  assert.equal(trustedProxyAddress(new Headers({ "x-vercel-forwarded-for": "203.0.113.9" }), "bad header"), "unknown");
});
