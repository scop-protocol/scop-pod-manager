export type SCOPMode = "Available" | "FocusWork" | "Traveling" | "EmergencyOnly";
export type SCOPTier = "InnerCircle" | "Business" | "Unknown";
export type GuestCategory =
  | "social_bridge"
  | "messaging"
  | "transport"
  | "mcp_tools"
  | "intake";

export type DayOfWeek = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";

export interface SchedulingWindow {
  timezone: string;
  days: DayOfWeek[];
  startLocalTime: string;
  endLocalTime: string;
  enforcementScope?: "handshake" | "calendar_slots" | "both";
}

export interface TierRule {
  members: string[];
  allowedChannels: string[];
  allowedTools: string[];
  schedulingWindow?: SchedulingWindow;
  autoApproveScheduling?: boolean;
}

export interface ModeRule {
  suppressedChannels?: string[];
  allowedChannels?: string[];
  deniedTiers?: Array<"Business" | "Unknown">;
}

export interface GuestDevicePolicy {
  maxSessionTtlSeconds: number;
  allowPersistentStorage: false;
  permittedCategories: GuestCategory[];
  suppressedTiers?: Array<"InnerCircle" | "Business">;
  allowedSocialProjections: string[];
}

export interface SCOPGatekeeperPolicy {
  principalWebId: string;
  currentMode: SCOPMode;
  maxOfflinePolicyStalenessSeconds?: number;
  tiers: {
    InnerCircle: TierRule;
    Business: TierRule;
    Unknown: TierRule;
  };
  modeOverrides?: Partial<Record<SCOPMode, ModeRule>>;
  guestDevicePolicy?: GuestDevicePolicy;
}

export interface SCOPSocialPersonaProjection {
  plugin: string;
  enabled: boolean;
  projectedIdentity: {
    displayName: string;
    handle: string;
    avatarUrl?: string;
    bio?: string;
  };
  outboundPermissions: string[];
  inboundRouting: {
    defaultTier: "Unknown";
    allowDirectMessagesFrom: SCOPTier[];
  };
}

export interface WebIdScopProfile {
  webid: string;
  podRoots: string[];
  oidcIssuers: string[];
  gatekeeperUris: string[];
  linkedSocialActors: string[];
}

