import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  createDefaultGatekeeperPolicy,
  createDefaultSocialProjection,
  derivePodRootFromWebId,
  getGatekeeperPolicyUrl,
  getSocialProjectionUrl,
  loadGatekeeperPolicy,
  loadSocialProjection,
  saveGatekeeperPolicy,
  saveSocialProjection,
} from "../src/pod/solidPodService.ts";
import { validateGatekeeperPolicy, validateSocialProjection } from "../src/schemas/validator.ts";
import type { SCOPGatekeeperPolicy } from "../src/types.ts";

function loadSpecPolicyFixture(): SCOPGatekeeperPolicy {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const vecPath = path.resolve(
    testDir,
    "..",
    "..",
    "scop-spec",
    "vectors",
    "handshake-conformance-vectors.json"
  );
  const suite = JSON.parse(fs.readFileSync(vecPath, "utf8")) as {
    policy_fixture: SCOPGatekeeperPolicy;
  };
  return suite.policy_fixture;
}

describe("SCOP Pod Manager Validators & Service", () => {
  it("validates spec policy_fixture and default template against gatekeeper-policy.schema.json", () => {
    const fixtureRes = validateGatekeeperPolicy(loadSpecPolicyFixture());
    expect(fixtureRes.errors).toEqual([]);
    expect(fixtureRes.valid).toBe(true);

    const defaultRes = validateGatekeeperPolicy(
      createDefaultGatekeeperPolicy("https://sergio.example/profile/card#me")
    );
    expect(defaultRes.errors).toEqual([]);
    expect(defaultRes.valid).toBe(true);
  });

  it("rejects gatekeeper policy with Bidi override in allowedTools or allowPersistentStorage=true", () => {
    const bad = createDefaultGatekeeperPolicy("https://sergio.example/profile/card#me");
    bad.tiers.InnerCircle.allowedTools.push("bad\u202etool");
    const res = validateGatekeeperPolicy(bad);
    expect(res.valid).toBe(false);
  });

  it("validates default social projection and rejects non-Unknown defaultTier", () => {
    const proj = createDefaultSocialProjection("activitypub-bridge");
    expect(validateSocialProjection(proj).valid).toBe(true);

    const invalid = {
      ...proj,
      inboundRouting: { ...proj.inboundRouting, defaultTier: "InnerCircle" },
    };
    expect(validateSocialProjection(invalid).valid).toBe(false);
  });

  it("derives Pod root and resource URLs safely", () => {
    expect(derivePodRootFromWebId("http://localhost:3000/sergio/profile/card#me")).toBe(
      "http://localhost:3000/sergio/"
    );
    expect(getGatekeeperPolicyUrl("http://localhost:3000/sergio/")).toBe(
      "http://localhost:3000/sergio/profile/gatekeeper.json"
    );
    expect(getSocialProjectionUrl("http://localhost:3000/sergio", "matrix-messaging")).toBe(
      "http://localhost:3000/sergio/profile/projections/matrix-messaging.json"
    );
    expect(() => getSocialProjectionUrl("http://localhost:3000/sergio/", "../escape")).toThrow();
  });

  it("loads and saves gatekeeper.json and social projections via fetch", async () => {
    const store = new Map<string, string>();
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";
      if (method === "PUT") {
        store.set(url, String(init?.body ?? ""));
        return new Response(null, { status: 205 });
      }
      const val = store.get(url);
      if (!val) return new Response(null, { status: 404 });
      return new Response(val, {
        status: 200,
        headers: { "Content-Type": "application/json", ETag: '"v1"' },
      });
    };

    const podRoot = "http://localhost:3000/sergio/";
    const policy = loadSpecPolicyFixture();
    await saveGatekeeperPolicy(podRoot, policy, mockFetch);
    const loaded = await loadGatekeeperPolicy(podRoot, mockFetch);
    expect(loaded.policy.principalWebId).toBe(policy.principalWebId);
    expect(loaded.etag).toBe('"v1"');

    const proj = createDefaultSocialProjection("activitypub-bridge");
    await saveSocialProjection(podRoot, proj, mockFetch);
    const loadedProj = await loadSocialProjection(podRoot, "activitypub-bridge", mockFetch);
    expect(loadedProj.plugin).toBe("activitypub-bridge");
  });
});

