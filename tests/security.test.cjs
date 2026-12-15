const test = require("node:test");
const assert = require("node:assert/strict");
const { createShareCode, openShareCode } = require("../src/security.cjs");

test("connection codes round-trip with a separate passphrase", () => {
  const code = createShareCode("TCP.Example.com", "correct-horse-battery-staple");
  assert.equal(openShareCode(code, "correct-horse-battery-staple"), "tcp.example.com");
  assert.match(code, /^TS1\./);
});

test("different codes use fresh salts and IVs", () => {
  const first = createShareCode("tcp.example.com", "correct-horse-battery-staple");
  const second = createShareCode("tcp.example.com", "correct-horse-battery-staple");
  assert.notEqual(first, second);
});

test("wrong passphrase and tampering fail closed", () => {
  const code = createShareCode("tcp.example.com", "correct-horse-battery-staple");
  assert.throws(() => openShareCode(code, "wrong-passphrase-long"), /incorrect or the connection code was changed/);
  const [version, encoded] = code.split(".");
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  const ciphertext = Buffer.from(payload.data, "base64url");
  ciphertext[0] ^= 1;
  payload.data = ciphertext.toString("base64url");
  const changed = `${version}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}`;
  assert.throws(() => openShareCode(changed, "correct-horse-battery-staple"));
});

test("short passphrases are rejected", () => {
  assert.throws(() => createShareCode("tcp.example.com", "short"), /12 and 256 characters/);
});
