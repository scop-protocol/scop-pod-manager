import {
  addUrl,
  getContainedResourceUrlAll,
  getIriAll,
  getPodUrlAll,
  getSolidDataset,
  getThing,
  removeUrl,
  saveSolidDatasetAt,
  setThing,
} from "@inrupt/solid-client";
import { validateGatekeeperPolicy, validateSocialProjection } from "../schemas/validator.ts";
import type {
  SCOPGatekeeperPolicy,
  SCOPSocialPersonaProjection,
  WebIdScopProfile,
} from "../types.ts";

export const SCOP_NS = "https://w3id.org/scop/ns#";
export const SCOP_GATEKEEPER_PREDICATE = `${SCOP_NS}gatekeeper`;
export const SCOP_LINKED_SOCIAL_ACTOR_PREDICATE = `${SCOP_NS}linkedSocialActor`;
export const SOLID_OIDC_ISSUER_PREDICATE = "http://www.w3.org/ns/solid/terms#oidcIssuer";

export function derivePodRootFromWebId(webid: string): string {
  const url = new URL(webid);
  const idx = url.pathname.indexOf("/profile/");
  if (idx !== -1) {
    return `${url.origin}${url.pathname.slice(0, idx)}/`;
  }
  return `${url.origin}/`;
}

export function getGatekeeperPolicyUrl(podRoot: string): string {
  const base = podRoot.endsWith("/") ? podRoot : `${podRoot}/`;
  return `${base}profile/gatekeeper.json`;
}

export function getSocialProjectionUrl(podRoot: string, plugin: string): string {
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(plugin)) {
    throw new Error(`Invalid plugin identifier '${plugin}'.`);
  }
  const base = podRoot.endsWith("/") ? podRoot : `${podRoot}/`;
  return `${base}profile/projections/${plugin}.json`;
}

export function createDefaultGatekeeperPolicy(principalWebId: string): SCOPGatekeeperPolicy {
  const normalizedWebId = principalWebId.startsWith("https://")
    ? principalWebId
    : "https://sergio.example/profile/card#me";

  return {
    principalWebId: normalizedWebId,
    currentMode: "Available",
    maxOfflinePolicyStalenessSeconds: 300,
    tiers: {
      InnerCircle: {
        members: [],
        allowedChannels: ["mcp-2026-07-28", "webrtc-video", "webrtc-audio"],
        allowedTools: ["read_free_busy", "propose_meeting", "book_slot"],
        autoApproveScheduling: true,
      },
      Business: {
        members: [],
        allowedChannels: ["mcp-2026-07-28", "matrix-messaging", "webrtc-audio"],
        allowedTools: ["read_free_busy", "propose_meeting"],
        schedulingWindow: {
          timezone: "UTC",
          days: ["TUE", "WED", "THU"],
          startLocalTime: "14:00",
          endLocalTime: "17:00",
          enforcementScope: "calendar_slots",
        },
        autoApproveScheduling: false,
      },
      Unknown: {
        members: [],
        allowedChannels: ["sandboxed-intake-form"],
        allowedTools: [],
      },
    },
    guestDevicePolicy: {
      maxSessionTtlSeconds: 900,
      allowPersistentStorage: false,
      permittedCategories: ["social_bridge", "messaging", "intake"],
      suppressedTiers: ["InnerCircle"],
      allowedSocialProjections: ["activitypub-bridge", "matrix-messaging"],
    },
  };
}

export function createDefaultSocialProjection(plugin: string): SCOPSocialPersonaProjection {
  return {
    plugin,
    enabled: true,
    projectedIdentity: {
      displayName: "Principal Persona",
      handle: `@principal@${plugin}.example`,
      bio: "Managed via SCOP Solid Pod Manager.",
    },
    outboundPermissions: ["publish_note", "reply"],
    inboundRouting: {
      defaultTier: "Unknown",
      allowDirectMessagesFrom: ["InnerCircle", "Business"],
    },
  };
}

export async function loadGatekeeperPolicy(
  podRoot: string,
  fetchFn: typeof fetch
): Promise<{ policy: SCOPGatekeeperPolicy; etag?: string }> {
  const url = getGatekeeperPolicyUrl(podRoot);
  const res = await fetchFn(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (res.status === 404) {
    throw new Error(`Policy not found at ${url} (404).`);
  }
  if (!res.ok) {
    throw new Error(`Failed to load policy from ${url}: HTTP ${res.status}`);
  }
  const raw = (await res.json()) as unknown;
  const check = validateGatekeeperPolicy(raw);
  if (!check.valid || !check.data) {
    throw new Error(`Invalid gatekeeper.json in Pod: ${check.errors.join("; ")}`);
  }
  return {
    policy: check.data,
    etag: res.headers.get("etag") ?? undefined,
  };
}

export async function saveGatekeeperPolicy(
  podRoot: string,
  policy: SCOPGatekeeperPolicy,
  fetchFn: typeof fetch
): Promise<void> {
  const check = validateGatekeeperPolicy(policy);
  if (!check.valid) {
    throw new Error(`Cannot save invalid gatekeeper.json: ${check.errors.join("; ")}`);
  }
  const url = getGatekeeperPolicyUrl(podRoot);
  const res = await fetchFn(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(policy, null, 2),
  });
  if (!res.ok) {
    throw new Error(`Failed to save policy to ${url}: HTTP ${res.status}`);
  }
}

export async function loadSocialProjection(
  podRoot: string,
  plugin: string,
  fetchFn: typeof fetch
): Promise<SCOPSocialPersonaProjection> {
  const url = getSocialProjectionUrl(podRoot, plugin);
  const res = await fetchFn(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (res.status === 404) {
    throw new Error(`Projection '${plugin}' not found at ${url} (404).`);
  }
  if (!res.ok) {
    throw new Error(`Failed to load projection from ${url}: HTTP ${res.status}`);
  }
  const raw = (await res.json()) as unknown;
  const check = validateSocialProjection(raw);
  if (!check.valid || !check.data) {
    throw new Error(`Invalid projection JSON: ${check.errors.join("; ")}`);
  }
  return check.data;
}

export async function saveSocialProjection(
  podRoot: string,
  projection: SCOPSocialPersonaProjection,
  fetchFn: typeof fetch
): Promise<void> {
  const check = validateSocialProjection(projection);
  if (!check.valid) {
    throw new Error(`Cannot save invalid projection: ${check.errors.join("; ")}`);
  }
  const url = getSocialProjectionUrl(podRoot, projection.plugin);
  const res = await fetchFn(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(projection, null, 2),
  });
  if (!res.ok) {
    throw new Error(`Failed to save projection to ${url}: HTTP ${res.status}`);
  }
}

export async function listContainerResources(
  containerUrl: string,
  fetchFn: typeof fetch
): Promise<string[]> {
  const normalized = containerUrl.endsWith("/") ? containerUrl : `${containerUrl}/`;
  const dataset = await getSolidDataset(normalized, { fetch: fetchFn });
  return getContainedResourceUrlAll(dataset);
}

export async function loadWebIdProfile(
  webid: string,
  fetchFn: typeof fetch
): Promise<WebIdScopProfile> {
  const dataset = await getSolidDataset(webid, { fetch: fetchFn });
  const thing = getThing(dataset, webid);
  let podRoots: string[] = [];
  try {
    podRoots = await getPodUrlAll(webid, { fetch: fetchFn });
  } catch {
    podRoots = [];
  }
  if (podRoots.length === 0) {
    podRoots = [derivePodRootFromWebId(webid)];
  }

  return {
    webid,
    podRoots,
    oidcIssuers: thing ? getIriAll(thing, SOLID_OIDC_ISSUER_PREDICATE) : [],
    gatekeeperUris: thing ? getIriAll(thing, SCOP_GATEKEEPER_PREDICATE) : [],
    linkedSocialActors: thing ? getIriAll(thing, SCOP_LINKED_SOCIAL_ACTOR_PREDICATE) : [],
  };
}

export async function saveWebIdScopLinks(
  webid: string,
  updates: {
    gatekeeperUri?: string;
    linkedSocialActors: string[];
  },
  fetchFn: typeof fetch
): Promise<WebIdScopProfile> {
  const dataset = await getSolidDataset(webid, { fetch: fetchFn });
  let thing = getThing(dataset, webid);
  if (!thing) {
    throw new Error(`WebID subject <${webid}> not found in profile document.`);
  }

  for (const existingGk of getIriAll(thing, SCOP_GATEKEEPER_PREDICATE)) {
    thing = removeUrl(thing, SCOP_GATEKEEPER_PREDICATE, existingGk);
  }
  if (updates.gatekeeperUri && updates.gatekeeperUri.trim().length > 0) {
    thing = addUrl(thing, SCOP_GATEKEEPER_PREDICATE, updates.gatekeeperUri.trim());
  }

  for (const existingActor of getIriAll(thing, SCOP_LINKED_SOCIAL_ACTOR_PREDICATE)) {
    thing = removeUrl(thing, SCOP_LINKED_SOCIAL_ACTOR_PREDICATE, existingActor);
  }
  for (const actor of updates.linkedSocialActors) {
    const trimmed = actor.trim();
    if (trimmed) {
      thing = addUrl(thing, SCOP_LINKED_SOCIAL_ACTOR_PREDICATE, trimmed);
    }
  }

  const updatedDataset = setThing(dataset, thing);
  const docUrl = webid.split("#")[0] ?? webid;
  await saveSolidDatasetAt(docUrl, updatedDataset, { fetch: fetchFn });
  return loadWebIdProfile(webid, fetchFn);
}

