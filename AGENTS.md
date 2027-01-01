# AGENTS.md — SCOP Solid Pod Manager Guide

## 1. Purpose & Specification Authority
This repository (`scop-protocol/scop-pod-manager`) is a browser-based Solid web application for managing **SCOP v1.1** (*Sovereign Capability & Session Handshake Protocol*) profiles in a Principal's W3C Solid Pod:

- `/profile/gatekeeper.json` (`SCOPGatekeeperPolicy`)
- `/profile/projections/<plugin>.json` (`SCOPSocialPersonaProjection`)
- WebID RDF triples (`scop:gatekeeper`, `scop:linkedSocialActor`) on `/profile/card#me`

- **Single Source of Truth:** The sibling repository [`../scop-spec`](../scop-spec) (`scop-protocol/scop-spec`, v1.1.0) is the normative specification and schema source of truth.
- **Read-Only Spec:** Treat `../scop-spec` as strictly read-only. Do **NOT** copy `SPEC.md` or `schemas/*.json` into `scop-pod-manager`.
- **Mandatory Invariants:**
  - Validate every policy and social projection payload against `../scop-spec/schemas/gatekeeper-policy.schema.json` and `../scop-spec/schemas/social-projection.schema.json` (Ajv Draft 2020-12) before writing to the Solid Pod.
  - Never introduce an Address Registration Server (ARS). Discovery is strictly via WebID RDF (`https://w3id.org/scop/ns#gatekeeper`) or `/.well-known/scop`.
  - Enforce `guestDevicePolicy.allowPersistentStorage === false` and `inboundRouting.defaultTier === "Unknown"`.
  - All commits must include a `Signed-off-by:` trailer (`git commit -s`).

