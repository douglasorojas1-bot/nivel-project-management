import crypto from "node:crypto";

export type AuditChainInput = {
  userId: number | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValue: string | null;
  newValue: string | null;
  prevHash: string | null;
  chainVersion: number;
};

type CanonicalValue =
  | null
  | boolean
  | number
  | string
  | CanonicalValue[]
  | { [key: string]: CanonicalValue };

const canonicalize = (value: unknown): CanonicalValue => {
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "number" ||
    typeof value === "string"
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((entry) => canonicalize(entry));
  }

  if (typeof value === "object") {
    const sorted: Record<string, CanonicalValue> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = canonicalize((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }

  return String(value);
};

const normalizeJsonString = (value: string | null): string | null => {
  if (value == null) return null;
  try {
    const parsed = JSON.parse(value);
    return JSON.stringify(canonicalize(parsed));
  } catch {
    // Preserve plain string payloads in a deterministic wrapper.
    return JSON.stringify({ _raw: value });
  }
};

export const computeAuditEntryHash = (input: AuditChainInput): string => {
  const normalizedPayload = {
    userId: input.userId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    oldValue: normalizeJsonString(input.oldValue),
    newValue: normalizeJsonString(input.newValue),
    prevHash: input.prevHash,
    chainVersion: input.chainVersion,
  };

  const serialized = JSON.stringify(canonicalize(normalizedPayload));
  return crypto.createHash("sha256").update(serialized).digest("hex");
};
