import Ajv2020, { type ErrorObject } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import gatekeeperPolicySchema from "@scop-schemas/gatekeeper-policy.schema.json";
import socialProjectionSchema from "@scop-schemas/social-projection.schema.json";
import type { SCOPGatekeeperPolicy, SCOPSocialPersonaProjection } from "../types.ts";

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  errors: string[];
}

function formatErrors(errors: ErrorObject[] | null | undefined): string[] {
  if (!errors || errors.length === 0) return [];
  return errors.map((e) => `${e.instancePath || "/"} ${e.message ?? "invalid"}`.trim());
}

const ajv = new Ajv2020({
  allErrors: true,
  strict: false,
  validateFormats: true,
});
addFormats(ajv);

const validatePolicyFn = ajv.compile<SCOPGatekeeperPolicy>(
  gatekeeperPolicySchema as Record<string, unknown>
);
const validateProjectionFn = ajv.compile<SCOPSocialPersonaProjection>(
  socialProjectionSchema as Record<string, unknown>
);

export function validateGatekeeperPolicy(
  payload: unknown
): ValidationResult<SCOPGatekeeperPolicy> {
  if (validatePolicyFn(payload)) {
    return { valid: true, data: payload, errors: [] };
  }
  return { valid: false, errors: formatErrors(validatePolicyFn.errors) };
}

export function validateSocialProjection(
  payload: unknown
): ValidationResult<SCOPSocialPersonaProjection> {
  if (validateProjectionFn(payload)) {
    return { valid: true, data: payload, errors: [] };
  }
  return { valid: false, errors: formatErrors(validateProjectionFn.errors) };
}
