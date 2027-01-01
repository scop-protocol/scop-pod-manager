import { useEffect, useMemo, useState } from "react";
import {
  getDefaultSession,
  handleIncomingRedirect,
  login,
  logout,
} from "@inrupt/solid-client-authn-browser";
import {
  createDefaultGatekeeperPolicy,
  createDefaultSocialProjection,
  derivePodRootFromWebId,
  listContainerResources,
  loadGatekeeperPolicy,
  loadSocialProjection,
  loadWebIdProfile,
  saveGatekeeperPolicy,
  saveSocialProjection,
  saveWebIdScopLinks,
} from "./pod/solidPodService.ts";
import { validateGatekeeperPolicy, validateSocialProjection } from "./schemas/validator.ts";
import type {
  GuestCategory,
  SCOPGatekeeperPolicy,
  SCOPMode,
  SCOPSocialPersonaProjection,
  SCOPTier,
  WebIdScopProfile,
} from "./types.ts";

type TabId = "policy" | "projections" | "webid";

const MODES: SCOPMode[] = ["Available", "FocusWork", "Traveling", "EmergencyOnly"];
const TIERS: SCOPTier[] = ["InnerCircle", "Business", "Unknown"];
const GUEST_CATEGORIES: GuestCategory[] = [
  "social_bridge",
  "messaging",
  "transport",
  "mcp_tools",
  "intake",
];

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function joinLines(items: string[]): string {
  return items.join("\n");
}

export function App() {
  const [oidcIssuer, setOidcIssuer] = useState("http://localhost:3000");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [webId, setWebId] = useState<string>("");
  const [podRoot, setPodRoot] = useState<string>("http://localhost:3000/sergio/");
  const [activeTab, setActiveTab] = useState<TabId>("policy");
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [policy, setPolicy] = useState<SCOPGatekeeperPolicy>(() =>
    createDefaultGatekeeperPolicy("https://sergio.example/profile/card#me")
  );
  const [pluginName, setPluginName] = useState("activitypub-bridge");
  const [projection, setProjection] = useState<SCOPSocialPersonaProjection>(() =>
    createDefaultSocialProjection("activitypub-bridge")
  );
  const [webIdProfile, setWebIdProfile] = useState<WebIdScopProfile | null>(null);
  const [gkUriInput, setGkUriInput] = useState("https://gk.sergio.example/scop/access");
  const [socialActorsInput, setSocialActorsInput] = useState("");
  const [podFiles, setPodFiles] = useState<string[]>([]);

  async function refreshPodBrowser(targetRoot: string, fetchFn: typeof fetch) {
    const base = targetRoot.endsWith("/") ? targetRoot : `${targetRoot}/`;
    const collected: string[] = [];
    try {
      const profileItems = await listContainerResources(`${base}profile/`, fetchFn);
      collected.push(...profileItems);
    } catch {
      // /profile/ may not exist or be readable yet
    }
    try {
      const projItems = await listContainerResources(`${base}profile/projections/`, fetchFn);
      collected.push(...projItems);
    } catch {
      // /profile/projections/ may not exist yet
    }
    setPodFiles(collected);
  }

  useEffect(() => {
    void (async () => {
      try {
        await handleIncomingRedirect({ restorePreviousSession: true });
        const session = getDefaultSession();
        if (session.info.isLoggedIn && session.info.webId) {
          setIsLoggedIn(true);
          setWebId(session.info.webId);
          let resolvedRoot = derivePodRootFromWebId(session.info.webId);
          setPodRoot(resolvedRoot);
          try {
            const profile = await loadWebIdProfile(session.info.webId, session.fetch);
            setWebIdProfile(profile);
            if (profile.podRoots[0]) {
              resolvedRoot = profile.podRoots[0];
              setPodRoot(resolvedRoot);
            }
            if (profile.gatekeeperUris[0]) setGkUriInput(profile.gatekeeperUris[0]);
            setSocialActorsInput(joinLines(profile.linkedSocialActors));
          } catch {
            // Profile might not be readable yet; keep derived root
          }
          try {
            const { policy: loaded } = await loadGatekeeperPolicy(resolvedRoot, session.fetch);
            setPolicy(loaded);
          } catch {
            // gatekeeper.json may not exist yet
          }
          await refreshPodBrowser(resolvedRoot, session.fetch);
        }
      } catch (err) {
        setStatusMsg({
          kind: "err",
          text: err instanceof Error ? err.message : "Solid-OIDC redirect handling failed.",
        });
      }
    })();
  }, []);

  const policyValidation = useMemo(() => validateGatekeeperPolicy(policy), [policy]);
  const projectionValidation = useMemo(() => validateSocialProjection(projection), [projection]);

  const activeFetch: typeof fetch = isLoggedIn
    ? getDefaultSession().fetch
    : globalThis.fetch.bind(globalThis);

  async function handleLogin() {
    setStatusMsg(null);
    await login({
      oidcIssuer: oidcIssuer.trim(),
      redirectUrl: window.location.href,
      clientName: "SCOP Solid Pod Manager",
    });
  }

  async function handleLogout() {
    await logout();
    setIsLoggedIn(false);
    setWebId("");
    setWebIdProfile(null);
    setStatusMsg({ kind: "ok", text: "Signed out of Solid session." });
  }

  async function onLoadPolicy() {
    setBusy(true);
    setStatusMsg(null);
    try {
      const { policy: loaded } = await loadGatekeeperPolicy(podRoot, activeFetch);
      setPolicy(loaded);
      await refreshPodBrowser(podRoot, activeFetch);
      setStatusMsg({ kind: "ok", text: `Loaded gatekeeper.json from ${podRoot}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load gatekeeper.json.";
      setStatusMsg({
        kind: "err",
        text: msg.includes("401") && !isLoggedIn
          ? "401 Unauthorized — Sign in with Solid-OIDC first to read private Pod resources."
          : msg,
      });
    } finally {
      setBusy(false);
    }
  }

  async function onSavePolicy() {
    setBusy(true);
    setStatusMsg(null);
    try {
      await saveGatekeeperPolicy(podRoot, policy, activeFetch);
      await refreshPodBrowser(podRoot, activeFetch);
      setStatusMsg({ kind: "ok", text: `Saved validated gatekeeper.json to ${podRoot}` });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to save gatekeeper.json.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onLoadProjection() {
    setBusy(true);
    setStatusMsg(null);
    try {
      const loaded = await loadSocialProjection(podRoot, pluginName.trim(), activeFetch);
      setProjection(loaded);
      setStatusMsg({ kind: "ok", text: `Loaded projection '${loaded.plugin}' from Pod.` });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to load social projection.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onSaveProjection() {
    setBusy(true);
    setStatusMsg(null);
    try {
      await saveSocialProjection(podRoot, projection, activeFetch);
      setStatusMsg({ kind: "ok", text: `Saved projection '${projection.plugin}' to Pod.` });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to save social projection.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onLoadWebId() {
    if (!webId) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const profile = await loadWebIdProfile(webId, activeFetch);
      setWebIdProfile(profile);
      setGkUriInput(profile.gatekeeperUris[0] ?? "");
      setSocialActorsInput(joinLines(profile.linkedSocialActors));
      setStatusMsg({ kind: "ok", text: "Loaded WebID RDF profile." });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to load WebID RDF profile.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onSaveWebIdLinks() {
    if (!webId) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const updated = await saveWebIdScopLinks(
        webId,
        {
          gatekeeperUri: gkUriInput,
          linkedSocialActors: splitLines(socialActorsInput),
        },
        activeFetch
      );
      setWebIdProfile(updated);
      setStatusMsg({ kind: "ok", text: "Updated scop:gatekeeper and scop:linkedSocialActor on WebID." });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to save WebID RDF triples.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <header className="header">
        <div className="title" style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <img src="/scop-icon.svg" alt="SCOP Logo" width={44} height={44} />
          <div>
            <h1>SCOP Solid Pod Manager</h1>
            <p>
              Manage <code>/profile/gatekeeper.json</code>,{" "}
              <code>/profile/projections/*.json</code>, and <code>scop:gatekeeper</code> WebID
              triples (SCOP v1.1).
            </p>
          </div>
        </div>
        <div>
          {isLoggedIn ? (
            <button className="secondary" onClick={handleLogout}>
              Sign out
            </button>
          ) : null}
        </div>
      </header>

      <section className="card">
        <div className="row">
          {!isLoggedIn ? (
            <>
              <div className="col">
                <label htmlFor="oidc-issuer">Solid Identity Provider (OIDC Issuer)</label>
                <input
                  id="oidc-issuer"
                  type="url"
                  value={oidcIssuer}
                  onChange={(e) => setOidcIssuer(e.target.value)}
                  placeholder="http://localhost:3000"
                />
              </div>
              <div>
                <button onClick={handleLogin}>Sign in with Solid-OIDC</button>
              </div>
            </>
          ) : (
            <div className="col">
              <label>Authenticated WebID</label>
              <div>
                <code>{webId}</code>
              </div>
            </div>
          )}
          <div className="col">
            <label htmlFor="pod-root">Target Pod Root URL</label>
            <input
              id="pod-root"
              type="url"
              value={podRoot}
              onChange={(e) => setPodRoot(e.target.value)}
              placeholder="http://localhost:3000/sergio/"
            />
          </div>
        </div>
        {podFiles.length > 0 ? (
          <div style={{ marginTop: 12 }}>
            <label>Pod Profile Resources ({podFiles.length})</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {podFiles.map((fileUrl) => (
                <code
                  key={fileUrl}
                  style={{
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                    padding: "4px 8px",
                    fontSize: "0.78rem",
                  }}
                >
                  {fileUrl}
                </code>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {statusMsg ? (
        <div className={`status-bar ${statusMsg.kind}`}>{statusMsg.text}</div>
      ) : null}

      <div className="tabs">
        <button
          className={`tab ${activeTab === "policy" ? "active" : ""}`}
          onClick={() => setActiveTab("policy")}
        >
          Gatekeeper Policy
        </button>
        <button
          className={`tab ${activeTab === "projections" ? "active" : ""}`}
          onClick={() => setActiveTab("projections")}
        >
          Social Projections
        </button>
        <button
          className={`tab ${activeTab === "webid" ? "active" : ""}`}
          onClick={() => setActiveTab("webid")}
        >
          WebID Discovery &amp; Links
        </button>
      </div>

      {activeTab === "policy" && (
        <section>
          <div className="card">
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span className={`badge ${policyValidation.valid ? "ok" : "err"}`}>
                  {policyValidation.valid
                    ? "Schema Valid (gatekeeper-policy.schema.json)"
                    : `Schema Invalid (${policyValidation.errors.length} error(s))`}
                </span>
              </div>
              <div className="row">
                <button className="secondary" disabled={busy} onClick={onLoadPolicy}>
                  Load from Pod
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    setPolicy(
                      createDefaultGatekeeperPolicy(
                        webId.startsWith("https://") ? webId : policy.principalWebId
                      )
                    )
                  }
                >
                  Reset Template
                </button>
                <button disabled={busy || !policyValidation.valid} onClick={onSavePolicy}>
                  Save to Pod
                </button>
              </div>
            </div>

            {!policyValidation.valid ? (
              <ul style={{ color: "#f87171", marginTop: 10 }}>
                {policyValidation.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            ) : null}

            <div className="row" style={{ marginTop: 14 }}>
              <div className="col">
                <label htmlFor="principal-webid">principalWebId (https://)</label>
                <input
                  id="principal-webid"
                  type="url"
                  value={policy.principalWebId}
                  onChange={(e) => setPolicy({ ...policy, principalWebId: e.target.value })}
                />
              </div>
              <div className="col">
                <label htmlFor="current-mode">currentMode</label>
                <select
                  id="current-mode"
                  value={policy.currentMode}
                  onChange={(e) =>
                    setPolicy({ ...policy, currentMode: e.target.value as SCOPMode })
                  }
                >
                  {MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col">
                <label htmlFor="staleness">maxOfflinePolicyStalenessSeconds (30–3600)</label>
                <input
                  id="staleness"
                  type="number"
                  min={30}
                  max={3600}
                  value={policy.maxOfflinePolicyStalenessSeconds ?? 300}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      maxOfflinePolicyStalenessSeconds: Number(e.target.value) || 300,
                    })
                  }
                />
              </div>
            </div>
          </div>

          <div className="tier-grid">
            {TIERS.map((tier) => {
              const rule = policy.tiers[tier];
              return (
                <div className="card" key={tier}>
                  <h3 style={{ marginTop: 0 }}>{tier}</h3>
                  <label>members (one https:// WebID per line)</label>
                  <textarea
                    value={joinLines(rule.members)}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        tiers: {
                          ...policy.tiers,
                          [tier]: { ...rule, members: splitLines(e.target.value) },
                        },
                      })
                    }
                  />
                  <label style={{ marginTop: 10 }}>allowedChannels (one protocol per line)</label>
                  <textarea
                    value={joinLines(rule.allowedChannels)}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        tiers: {
                          ...policy.tiers,
                          [tier]: { ...rule, allowedChannels: splitLines(e.target.value) },
                        },
                      })
                    }
                  />
                  <label style={{ marginTop: 10 }}>allowedTools (one capability per line)</label>
                  <textarea
                    value={joinLines(rule.allowedTools)}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        tiers: {
                          ...policy.tiers,
                          [tier]: { ...rule, allowedTools: splitLines(e.target.value) },
                        },
                      })
                    }
                  />
                </div>
              );
            })}
          </div>

          {policy.guestDevicePolicy ? (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Ephemeral Guest Device Policy</h3>
              <div className="row">
                <div className="col">
                  <label>maxSessionTtlSeconds (30–3600)</label>
                  <input
                    type="number"
                    min={30}
                    max={3600}
                    value={policy.guestDevicePolicy.maxSessionTtlSeconds}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        guestDevicePolicy: {
                          ...policy.guestDevicePolicy!,
                          maxSessionTtlSeconds: Number(e.target.value) || 900,
                        },
                      })
                    }
                  />
                </div>
                <div className="col">
                  <label>allowPersistentStorage (locked false)</label>
                  <input type="text" value="false" disabled />
                </div>
              </div>
              <label style={{ marginTop: 10 }}>permittedCategories</label>
              <div className="checkbox-row">
                {GUEST_CATEGORIES.map((cat) => {
                  const checked = policy.guestDevicePolicy!.permittedCategories.includes(cat);
                  return (
                    <label key={cat}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...policy.guestDevicePolicy!.permittedCategories, cat]
                            : policy.guestDevicePolicy!.permittedCategories.filter((c) => c !== cat);
                          setPolicy({
                            ...policy,
                            guestDevicePolicy: {
                              ...policy.guestDevicePolicy!,
                              permittedCategories: next,
                            },
                          });
                        }}
                      />
                      {cat}
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="card">
            <label>JSON Preview (/profile/gatekeeper.json)</label>
            <pre>{JSON.stringify(policy, null, 2)}</pre>
          </div>
        </section>
      )}

      {activeTab === "projections" && (
        <section className="card">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <span className={`badge ${projectionValidation.valid ? "ok" : "err"}`}>
              {projectionValidation.valid
                ? "Schema Valid (social-projection.schema.json)"
                : `Schema Invalid (${projectionValidation.errors.length} error(s))`}
            </span>
            <div className="row">
              <button className="secondary" disabled={busy} onClick={onLoadProjection}>
                Load Projection
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => setProjection(createDefaultSocialProjection(pluginName.trim()))}
              >
                Reset Template
              </button>
              <button disabled={busy || !projectionValidation.valid} onClick={onSaveProjection}>
                Save Projection
              </button>
            </div>
          </div>

          <div className="row" style={{ marginTop: 14 }}>
            <div className="col">
              <label>Plugin Identifier</label>
              <input
                type="text"
                value={pluginName}
                onChange={(e) => {
                  setPluginName(e.target.value);
                  setProjection({ ...projection, plugin: e.target.value });
                }}
              />
            </div>
            <div className="col">
              <label>Display Name</label>
              <input
                type="text"
                value={projection.projectedIdentity.displayName}
                onChange={(e) =>
                  setProjection({
                    ...projection,
                    projectedIdentity: {
                      ...projection.projectedIdentity,
                      displayName: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div className="col">
              <label>Handle</label>
              <input
                type="text"
                value={projection.projectedIdentity.handle}
                onChange={(e) =>
                  setProjection({
                    ...projection,
                    projectedIdentity: {
                      ...projection.projectedIdentity,
                      handle: e.target.value,
                    },
                  })
                }
              />
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <label>Bio</label>
            <input
              type="text"
              value={projection.projectedIdentity.bio ?? ""}
              onChange={(e) =>
                setProjection({
                  ...projection,
                  projectedIdentity: {
                    ...projection.projectedIdentity,
                    bio: e.target.value,
                  },
                })
              }
            />
          </div>

          <div className="row" style={{ marginTop: 12 }}>
            <div className="col">
              <label>outboundPermissions (one per line)</label>
              <textarea
                value={joinLines(projection.outboundPermissions)}
                onChange={(e) =>
                  setProjection({ ...projection, outboundPermissions: splitLines(e.target.value) })
                }
              />
            </div>
            <div className="col">
              <label>inboundRouting.defaultTier (locked to Unknown)</label>
              <input type="text" value="Unknown" disabled />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <label>JSON Preview (/profile/projections/{projection.plugin}.json)</label>
            <pre>{JSON.stringify(projection, null, 2)}</pre>
          </div>
        </section>
      )}

      {activeTab === "webid" && (
        <section className="card">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>WebID RDF Discovery &amp; Social Links</h3>
            <div className="row">
              <button className="secondary" disabled={busy || !isLoggedIn} onClick={onLoadWebId}>
                Reload WebID RDF
              </button>
              <button disabled={busy || !isLoggedIn} onClick={onSaveWebIdLinks}>
                Save WebID Triples
              </button>
            </div>
          </div>
          {!isLoggedIn ? (
            <p style={{ color: "var(--muted)" }}>
              Sign in with Solid-OIDC above to read and update your WebID RDF profile.
            </p>
          ) : null}
          <div style={{ marginTop: 12 }}>
            <label>solid:oidcIssuer (read-only)</label>
            <input
              type="text"
              value={webIdProfile?.oidcIssuers.join(", ") ?? ""}
              disabled
            />
          </div>
          <div style={{ marginTop: 12 }}>
            <label>scop:gatekeeper (https://w3id.org/scop/ns#gatekeeper)</label>
            <input
              type="url"
              value={gkUriInput}
              onChange={(e) => setGkUriInput(e.target.value)}
              placeholder="https://gk.sergio.example/scop/access"
            />
          </div>
          <div style={{ marginTop: 12 }}>
            <label>scop:linkedSocialActor (one URI per line)</label>
            <textarea
              value={socialActorsInput}
              onChange={(e) => setSocialActorsInput(e.target.value)}
              placeholder="https://social.example/users/sergio"
            />
          </div>
        </section>
      )}
    </div>
  );
}

