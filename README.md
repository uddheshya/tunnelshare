<div align="center">

# TunnelShare

### Passphrase-protected connection codes for Cloudflare TCP tunnels.

![CI](https://github.com/uddheshya/tunnelshare/actions/workflows/ci.yml/badge.svg)
![Electron](https://img.shields.io/badge/Electron-45.7-47848f?logo=electron&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-43853d?logo=node.js&logoColor=white)

</div>

> **Project status:** AI-assisted reimplementation from a supplied TunnelShare security report. The original source code was not available. This repo is a prototype, not a verified release of the original academic project.

TunnelShare is a small Electron desktop prototype for starting a Cloudflare TCP tunnel and sharing its hostname as an encrypted code. The receiver enters the code and a passphrase shared separately; the app decrypts the hostname in Electron's main process and launches `cloudflared access tcp` without returning the hostname to renderer JavaScript.

## What works in this prototype

- Host mode starts a `cloudflared tunnel` process for a configured TCP hostname and local service port.
- Join mode opens a `cloudflared access tcp` local listener from a connection code.
- Connection codes use AES-256-GCM with a fresh random salt and IV per code. A passphrase is required; no fixed secret is embedded in the application.
- The passphrase is not written to disk or logged. Send it to the peer through a separate channel.
- Electron uses context isolation, a sandboxed renderer, a narrow preload bridge, validated IPC inputs, and child processes with `shell: false`.
- Tests cover encryption round trips, wrong passphrases, tampering, input validation, exact tunnel arguments, and session stopping.

## Important Cloudflare setup

This prototype targets **Cloudflare Access TCP with a configured hostname**. The host must have `cloudflared` installed and authenticated, a Cloudflare-managed domain and TCP hostname route, and an Access policy. The client also needs `cloudflared` and may need to complete the Access login flow.

Quick Tunnels create temporary `trycloudflare.com` URLs for local **HTTP** testing. They do not provide the raw-TCP flow used here. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) · [Cloudflare arbitrary TCP setup](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/non-http/cloudflared-authentication/arbitrary-tcp/).

## Run locally

Requirements: Node.js 22+ (Node 24 is used by CI), pnpm 11, and `cloudflared` on your `PATH`.

```bash
pnpm install
pnpm test
pnpm start
```

To use host mode, set up the hostname and Access policy in Cloudflare first, start the local TCP service, then enter its hostname and port. To use join mode, enter the connection code and the passphrase from the host; point your client application to the chosen local listen port.

## Architecture

```mermaid
flowchart LR
  Host[Host mode UI] -->|validated hostname + passphrase| Main[Electron main process]
  Main -->|random salt + IV; AES-256-GCM| Code[Opaque TS1 connection code]
  Host -->|code and passphrase sent separately| Peer[Peer]
  Peer -->|code + passphrase| Main
  Main -->|decrypt hostname; do not return it to renderer| Access[cloudflared access tcp]
  Main -->|fixed args; shell disabled| Tunnel[cloudflared tunnel]
  Tunnel -->|outbound encrypted tunnel| Edge[Cloudflare edge]
  Access -->|local TCP listener| App[Peer's local application]
  Edge -->|configured TCP hostname| HostService[Host's local TCP service]
```

## Security boundaries and known limits

- AES-GCM protects the hostname inside a connection code only while the passphrase remains secret. Anyone with both the code and passphrase can recover the hostname; the code does not authenticate a peer.
- Share the passphrase out-of-band. If the code and passphrase travel together, interception of both defeats the protection.
- A compromised desktop or a reverse-engineered binary is outside this prototype's protection boundary. No client-side encryption scheme can hide a secret from the local user who possesses it.
- Cloudflare account setup, DNS routing, and Access policies are configured outside the app. This repo has no account credentials, vendor token, or live public TCP endpoint.
- The app does not configure your firewall, start the local service, verify that a peer is trusted, or persist tunnel sessions.
- Use this only for services you own or have permission to share. Exposing a local service to a public hostname can create real security risk.

## Checks

```bash
pnpm test
pnpm run check
```

## License

MIT
