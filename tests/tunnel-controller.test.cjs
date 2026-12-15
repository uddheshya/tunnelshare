const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createShareCode } = require("../src/security.cjs");
const { TunnelController } = require("../src/tunnel-controller.cjs");

function fakeSpawner(calls) {
  return (...args) => {
    calls.push(args);
    const child = new EventEmitter();
    child.kill = () => true;
    return child;
  };
}

test("host command uses validated fixed args and never a shell", () => {
  const calls = [];
  const controller = new TunnelController({ spawnProcess: fakeSpawner(calls) });
  const id = controller.startHost({ hostname: "tcp.example.com", port: 25565 });
  assert.ok(id);
  assert.equal(calls[0][0], "cloudflared");
  assert.deepEqual(calls[0][1], ["tunnel", "--hostname", "tcp.example.com", "--url", "tcp://127.0.0.1:25565"]);
  assert.equal(calls[0][2].shell, false);
  assert.throws(() => controller.startHost({ hostname: "tcp.example.com;whoami", port: 25565 }), /invalid DNS label/);
  assert.throws(() => controller.startHost({ hostname: "abc.trycloudflare.com", port: 25565 }), /Quick Tunnel hostnames/);
});

test("client decrypts in the main process and starts Access TCP", () => {
  const calls = [];
  const controller = new TunnelController({ spawnProcess: fakeSpawner(calls) });
  const code = createShareCode("tcp.example.com", "correct-horse-battery-staple");
  const id = controller.startClient({ code, passphrase: "correct-horse-battery-staple", port: 9210 });
  assert.ok(id);
  assert.deepEqual(calls[0][1], ["access", "tcp", "--hostname", "tcp.example.com", "--url", "127.0.0.1:9210"]);
  assert.throws(() => controller.startClient({ code, passphrase: "wrong-passphrase-long", port: 9210 }));
});

test("stop only terminates known sessions", () => {
  const calls = [];
  const controller = new TunnelController({ spawnProcess: fakeSpawner(calls) });
  const id = controller.startHost({ hostname: "tcp.example.com", port: 25565 });
  assert.equal(controller.stop("missing"), false);
  assert.equal(controller.stop(id), true);
  assert.equal(controller.stop(id), false);
});
