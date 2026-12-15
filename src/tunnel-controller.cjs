const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { EventEmitter } = require("node:events");
const { openShareCode } = require("./security.cjs");
const { assertHostname, assertPort } = require("./validation.cjs");

class TunnelController extends EventEmitter {
  constructor({ spawnProcess = spawn } = {}) {
    super();
    this.spawnProcess = spawnProcess;
    this.sessions = new Map();
  }

  startHost({ hostname: hostnameInput, port: portInput } = {}) {
    const hostname = assertHostname(hostnameInput);
    const port = assertPort(portInput, "Local service port");
    return this.start("host", ["tunnel", "--hostname", hostname, "--url", `tcp://127.0.0.1:${port}`]);
  }

  startClient({ code, passphrase, port: portInput } = {}) {
    const hostname = openShareCode(code, passphrase);
    const port = assertPort(portInput, "Local listen port");
    return this.start("client", ["access", "tcp", "--hostname", hostname, "--url", `127.0.0.1:${port}`]);
  }

  start(kind, args) {
    const id = randomUUID();
    let child;
    try {
      child = this.spawnProcess("cloudflared", args, {
        shell: false,
        windowsHide: true,
        stdio: "ignore",
      });
    } catch {
      throw new Error("Could not start cloudflared. Install it and make sure it is available on PATH.");
    }

    this.sessions.set(id, { child, kind });
    child.once("spawn", () => this.emit("status", { id, kind, status: "running", message: "Tunnel process started." }));
    child.once("error", (error) => {
      this.sessions.delete(id);
      const message = error && error.code === "ENOENT"
        ? "cloudflared was not found. Install it and make sure it is available on PATH."
        : "The tunnel process could not be started.";
      this.emit("status", { id, kind, status: "error", message });
    });
    child.once("exit", () => {
      this.sessions.delete(id);
      this.emit("status", { id, kind, status: "stopped", message: "Tunnel process stopped." });
    });
    return id;
  }

  stop(id) {
    const session = this.sessions.get(id);
    if (!session) return false;
    session.child.kill();
    this.sessions.delete(id);
    this.emit("status", { id, kind: session.kind, status: "stopped", message: "Tunnel process stopped." });
    return true;
  }

  stopAll() {
    for (const id of [...this.sessions.keys()]) this.stop(id);
  }
}

module.exports = { TunnelController };
