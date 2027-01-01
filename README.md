<p align="center">
  <img src="./public/scop-icon.svg" alt="SCOP Logo" width="72" height="72" />
</p>

# SCOP Pod Manager

[![Protocol](https://img.shields.io/badge/SCOP-v1.1.0-4f8cff?style=flat-square)](https://w3id.org/scop/)
[![License](https://img.shields.io/badge/License-Apache--2.0-22c55e?style=flat-square)](./LICENSE)
[![Spec](https://img.shields.io/badge/Spec-scop--protocol%2Fscop--spec-1e293b?style=flat-square)](https://github.com/scop-protocol/scop-spec)

**The Principal's self-sovereign control plane for [SCOP v1.1](https://w3id.org/scop/)** (*Sovereign Capability & Session Handshake Protocol*).

`scop-pod-manager` is a client-side Solid application that lets a Principal authenticate directly against their W3C Solid Pod and manage their SCOP policies, unlinkable social persona projections, and WebID discovery links—with strict JSON Schema validation before any byte is written to the Pod.

---

## Why `scop-pod-manager`?

In SCOP, your **W3C Solid Pod** is the passive source of truth for who can reach you, under which availability mode, and with which tools—while your **Trusted Gatekeeper** (`scop-gatekeeper`) enforces those rules at runtime. `scop-pod-manager` gives Principals a clean, zero-backend UI so they never have to hand-edit JSON or RDF Turtle files:

- **Gatekeeper Policy Editor (`/profile/gatekeeper.json`):**
  - Switch `currentMode` (`Available`, `FocusWork`, `Traveling`, `EmergencyOnly`) and configure `maxOfflinePolicyStalenessSeconds` (`30–3600s`).
  - Manage trust tiers (`InnerCircle`, `Business`, `Unknown`), member WebIDs, `allowedChannels`, `allowedTools`, and `schedulingWindow`.
  - Configure `guestDevicePolicy` (`maxSessionTtlSeconds`, `permittedCategories`, `suppressedTiers`, `allowedSocialProjections`) with `allowPersistentStorage` locked to `false`.
- **Social Persona Projections (`/profile/projections/<plugin>.json`):**
  - Create and update unlinkable outbound personas (`activitypub-bridge`, `matrix-messaging`, etc.) with `inboundRouting.defaultTier` locked to `"Unknown"`.
- **WebID Discovery & Social Links (`/profile/card#me`):**
  - Inspect `solid:oidcIssuer` and update `<webid> scop:gatekeeper <gatekeeper_uri>` and `<webid> scop:linkedSocialActor <actor_uri>` RDF triples directly via `@inrupt/solid-client`.
- **Pre-Flight Schema Validation:**
  - Every policy and projection is validated in-browser against `../scop-spec/schemas/*.schema.json` using **Ajv (JSON Schema Draft 2020-12)**—blocking invalid writes or Unicode Bidi/control-character injection before `PUT`.

---

## Architecture & Multi-Platform Vision

Because `scop-pod-manager` is built as a pure client-side **Vite + React + TypeScript** application using standard **Solid-OIDC + DPoP** (`@inrupt/solid-client-authn-browser`) and `@inrupt/solid-client`, it requires **no intermediary backend** and talks directly to any W3C Solid Pod.

| Target Platform | Status | Packaging / Auth Path |
| :--- | :--- | :--- |
| **Web App (SPA / PWA)** | **Available (v0.1)** | Static bundle (`vite build`) + Solid-OIDC browser redirect |
| **Desktop (Windows / macOS / Linux)** | **Planned** | Tauri / Electron wrapper with local loopback OIDC redirect |
| **Mobile (Android / iOS)** | **Planned** | Capacitor / React Native wrapper with deep-link OIDC PKCE + DPoP |

---

## Prerequisites

- **Node.js** `>= 22.12.0`
- Sibling specification repository checked out at `../scop-spec` (`scop-protocol/scop-spec` v1.1.0)

## Quickstart

```bash
npm install
npm test
npm run dev
```

1. Start a local Community Solid Server (for example via `docker compose up -d` in `../scop-gatekeeper` on `http://localhost:3000`).
2. Open `http://localhost:5173`.
3. Enter your Solid Identity Provider URL (e.g., `http://localhost:3000`) and click **Sign in with Solid-OIDC**.
4. Edit your policy, social projections, or WebID `scop:gatekeeper` link and click **Save to Pod**.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server on `http://localhost:5173` |
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript (`tsc --noEmit`) |
| `npm test` | Run the Vitest unit & schema validation suite |

---

## Related Repositories

- [`scop-protocol/scop-spec`](https://github.com/scop-protocol/scop-spec) — Normative SCOP v1.1 specification, JSON Schemas, and conformance vectors (`https://w3id.org/scop/`).
- [`scop-protocol/scop-gatekeeper`](https://github.com/scop-protocol/scop-gatekeeper) — TypeScript reference Trusted Gatekeeper Node & stateless MCP server.

## License

Apache-2.0 — see [LICENSE](./LICENSE).
