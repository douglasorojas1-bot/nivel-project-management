import { z } from "zod";

const DATABASE_PROTOCOLS = new Set(["postgres:", "postgresql:"]);

type EnvSource = Readonly<Record<string, string | undefined>>;

const isValidDatabaseUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return DATABASE_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
};

const databaseUrlSchema = z
  .string({ required_error: "DATABASE_URL is required" })
  .trim()
  .min(1, "DATABASE_URL is required")
  .refine(isValidDatabaseUrl, {
    message:
      "DATABASE_URL must be a valid postgres:// or postgresql:// connection string",
  });

const securityEnvSchema = z.object({
  DATABASE_URL: databaseUrlSchema,
  SESSION_SECRET: z.string().optional(),
  NODE_ENV: z.string().optional(),
  REPL_DEPLOYMENT: z.string().optional(),
});

const formatZodIssues = (error: z.ZodError): string =>
  error.issues
    .map((issue) => issue.message)
    .filter(Boolean)
    .join("; ");

export type ValidatedSecurityEnvironment = {
  databaseUrl: string;
  sessionSecret: string | null;
  hasValidSessionSecret: boolean;
  isProductionEnv: boolean;
};

export const getValidatedDatabaseUrl = (
  source: EnvSource = process.env,
): string => {
  const parsed = databaseUrlSchema.safeParse(source.DATABASE_URL);
  if (!parsed.success) {
    throw new Error(formatZodIssues(parsed.error));
  }
  return parsed.data;
};

export const validateSecurityEnvironment = (
  source: EnvSource = process.env,
): ValidatedSecurityEnvironment => {
  const parsed = securityEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(formatZodIssues(parsed.error));
  }

  const isProductionEnv =
    parsed.data.NODE_ENV === "production" || parsed.data.REPL_DEPLOYMENT === "1";
  const sessionSecret = parsed.data.SESSION_SECRET?.trim() || null;
  const hasValidSessionSecret = Boolean(
    sessionSecret && sessionSecret.length >= 32,
  );

  if (isProductionEnv && !hasValidSessionSecret) {
    throw new Error(
      "SESSION_SECRET must be set and at least 32 characters in production",
    );
  }

  return {
    databaseUrl: parsed.data.DATABASE_URL,
    sessionSecret,
    hasValidSessionSecret,
    isProductionEnv,
  };
};
