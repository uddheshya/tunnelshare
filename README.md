<div align="center">

# TunnelShare

### Share a Minecraft Java server over Cloudflare Access TCP.

![CI](https://github.com/uddheshya/tunnelshare/actions/workflows/ci.yml/badge.svg)
![Electron](https://img.shields.io/badge/Electron-45.7-47848f?logo=electron&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-43853d?logo=node.js&logoColor=white)

</div>

> **Project status:** AI-assisted prototype based on the supplied TunnelShare report and concept deck. The original source code was not available, so this is a reimplementation rather than a verified release of the academic project.

TunnelShare explores the “play together without router port forwarding” idea from the concept deck. This Electron prototype starts a Cloudflare TCP tunnel for a service that is already configured in Cloudflare Access, then shares the hostname in an encrypted connection code. A friend opens that code with a separately shared passphrase; the app decrypts the hostname in Electron's main process and starts `cloudflared access tcp` without returning the hostname to renderer JavaScript.

For Minecraft Java Edition, the default dedicated-server port is `25565`. The prototype does not discover the temporary port created by Minecraft's **Open to LAN** feature; use a server bound to the port entered below. The joining player points Minecraft to the local listen address shown by the app.

## What works in this prototype

- Host mode starts a `cloudflared tunnel` process for a configured TCP hostname and local service port.
- Join mode opens a `cloudflared access tcp` local listener from a connection code.
- Connection codes use AES-256-GCM with a fresh random salt and IV per code. A passphrase is required; no fixed secret is embedded in the application.
- The passphrase is not written to disk or logged. Send it to the peer through a separate channel.
- Electron uses context isolation, a sandboxed renderer, a narrow preload bridge, validated IPC inputs, and child processes with `shell: false`.
- Tests cover encryption round trips, wrong passphrases, tampering, input validation, exact tunnel arguments, and session stopping.

## Concept deck and implementation scope

The supplied presentation describes an anonymous, one-click Minecraft sharing experience. This repository implements a smaller desktop proof of concept; the table below marks where the two differ.

| Concept-deck idea | Prototype status |
| --- | --- |
| Host and join a TCP game service through Cloudflare | Host and join commands are wired to `cloudflared`, when the domain, TCP hostname, and Access policy are already configured. |
| Avoid exposing a home IP directly to game peers or opening router ports | The host connection is outbound through Cloudflare Tunnel. This is not an anonymity guarantee: Cloudflare and the identity provider still participate, and Access requires users to authenticate under the configured policy. |
| AES-256-GCM packet encryption | **Not implemented.** AES-256-GCM protects only the hostname stored in the share code. The app does not add end-to-end encryption to Minecraft or other service traffic. |
| Six-digit PINs, Firebase accounts, profiles, and connection notifications | **Not implemented.** Share codes are encrypted payloads, not short PINs; there is no Firebase backend or identity/profile UI. |
| Low-ping gaming | **Not measured or guaranteed.** Latency depends on the players' networks, Cloudflare routing, and the Access TCP/WebSocket path. |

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
  Tunnel -->|outbound Cloudflare Tunnel transport| Edge[Cloudflare edge]
  Access -->|local TCP listener| App[Peer's local application]
  Edge -->|configured TCP hostname| HostService[Host's local TCP service]
```

The connection-code encryption is separate from the network transport. Cloudflare Tunnel encrypts traffic between `cloudflared` and Cloudflare; this app does not encrypt game packets end to end.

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
