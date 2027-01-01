# scop-pod-manager

Browser-based Solid Pod management app for **SCOP v1.1** (*Sovereign Capability & Session Handshake Protocol*).

- **Specification:** [`https://w3id.org/scop/`](https://w3id.org/scop/)
- **Spec Repository:** [`https://github.com/scop-protocol/scop-spec`](https://github.com/scop-protocol/scop-spec)

## Features

- **Solid-OIDC + DPoP Authentication:** Sign in directly from the browser using `@inrupt/solid-client-authn-browser` against any W3C Solid Identity Provider (including local Community Solid Server on `http://localhost:3000`).
- **Gatekeeper Policy Editor (`/profile/gatekeeper.json`):** Manage `currentMode` (`Available`, `FocusWork`, `Traveling`, `EmergencyOnly`), trust tiers (`InnerCircle`, `Business`, `Unknown`), `allowedChannels`, `allowedTools`, `schedulingWindow`, and `guestDevicePolicy`.
- **Social Persona Projections (`/profile/projections/<plugin>.json`):** Manage unlinkable outbound personas (`activitypub-bridge`, `matrix-messaging`, etc.) with `inboundRouting.defaultTier` locked to `"Unknown"`.
- **WebID Discovery & Social Links (`/profile/card#me`):** Inspect and update `<webid> scop:gatekeeper <gatekeeper_uri>` and `<webid> scop:linkedSocialActor <actor_uri>` RDF triples via `@inrupt/solid-client`.
- **Schema Validation:** Every policy and projection payload is validated against `../scop-spec/schemas/*.schema.json` using Ajv Draft 2020-12 before writing to your Pod.

## Prerequisites

- **Node.js** `>= 22.12.0`
- Sibling specification repository checked out at `../scop-spec` (`scop-protocol/scop-spec` v1.1.0).

## Quickstart

```bash
npm install
npm test
npm run dev
```

Open `http://localhost:5173`, enter your Solid Identity Provider (e.g. `http://localhost:3000`), and sign in to manage your SCOP Pod profile.

## License

Apache-2.0 — see [LICENSE](./LICENSE).
