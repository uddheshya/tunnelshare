const { createCipheriv, createDecipheriv, randomBytes, scryptSync } = require("node:crypto");
const { assertHostname, assertPassphrase } = require("./validation.cjs");

const VERSION = "TS1";
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BYTES = 32;
const MAX_CODE_CHARS = 8_192;

function deriveKey(passphrase, salt) {
  return scryptSync(passphrase, salt, KEY_BYTES, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

function createShareCode(hostnameInput, passphraseInput) {
  const hostname = assertHostname(hostnameInput);
  const passphrase = assertPassphrase(passphraseInput);
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
  const ciphertext = Buffer.concat([cipher.update(hostname, "utf8"), cipher.final()]);
  const payload = {
    salt: salt.toString("base64url"),
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    data: ciphertext.toString("base64url"),
  };
  return `${VERSION}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}`;
}

function openShareCode(codeInput, passphraseInput) {
  if (typeof codeInput !== "string" || codeInput.length > MAX_CODE_CHARS) {
    throw new Error("That connection code is too large or invalid.");
  }
  const [version, encoded, extra] = codeInput.trim().split(".");
  if (version !== VERSION || !encoded || extra !== undefined || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new Error("This is not a supported TunnelShare connection code.");
  }

  const passphrase = assertPassphrase(passphraseInput);
  let payload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    throw new Error("The connection code is damaged or incomplete.");
  }
  if (!payload || typeof payload !== "object" || typeof payload.salt !== "string" || typeof payload.iv !== "string" || typeof payload.tag !== "string" || typeof payload.data !== "string") {
    throw new Error("The connection code is damaged or incomplete.");
  }

  try {
    const salt = Buffer.from(payload.salt, "base64url");
    const iv = Buffer.from(payload.iv, "base64url");
    const tag = Buffer.from(payload.tag, "base64url");
    const ciphertext = Buffer.from(payload.data, "base64url");
    if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || tag.length !== 16 || ciphertext.length < 1 || ciphertext.length > 253) {
      throw new Error("Invalid cryptographic payload.");
    }
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
    decipher.setAuthTag(tag);
    const hostname = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    return assertHostname(hostname);
  } catch {
    throw new Error("The passphrase is incorrect or the connection code was changed.");
  }
}

module.exports = { createShareCode, openShareCode, MAX_CODE_CHARS };
