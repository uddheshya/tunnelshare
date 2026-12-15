const { isIP } = require("node:net");
const { domainToASCII } = require("node:url");

function assertHostname(value) {
  if (typeof value !== "string") throw new Error("Enter the public TCP hostname from your Cloudflare setup.");
  const trimmed = value.trim().replace(/\.$/, "");
  if (!trimmed || trimmed.length > 253 || /[/:?#@\s]/.test(trimmed)) {
    throw new Error("Enter a hostname only, for example tcp.example.com.");
  }

  const hostname = domainToASCII(trimmed.toLowerCase());
  if (!hostname || isIP(hostname) !== 0 || !hostname.includes(".")) {
    throw new Error("Use a domain hostname, not an IP address or Quick Tunnel URL.");
  }
  if (hostname === "trycloudflare.com" || hostname.endsWith(".trycloudflare.com")) {
    throw new Error("Quick Tunnel hostnames do not support this raw TCP flow. Use a configured Cloudflare hostname.");
  }

  const labels = hostname.split(".");
  const labelPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (labels.some((label) => !labelPattern.test(label))) {
    throw new Error("The hostname contains an invalid DNS label.");
  }
  return hostname;
}

function assertPort(value, label = "Port") {
  const port = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`${label} must be an integer from 1 to 65535.`);
  }
  return port;
}

function assertPassphrase(value) {
  if (typeof value !== "string" || Array.from(value).length < 12 || value.length > 256) {
    throw new Error("Use a passphrase between 12 and 256 characters.");
  }
  return value;
}

module.exports = { assertHostname, assertPort, assertPassphrase };
