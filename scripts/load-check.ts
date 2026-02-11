/**
 * Lightweight authenticated load check for launch readiness.
 *
 * Usage:
 *   BASE_URL=http://localhost:5000 LOAD_EMAIL=you@example.com LOAD_PASSWORD=secret npm run load:check
 *
 * Optional:
 *   LOAD_DURATION_SECONDS=60
 *   LOAD_CONCURRENCY=20
 *   LOAD_REQUEST_TIMEOUT_MS=10000
 *   LOAD_DRY_RUN=1
 */

type Endpoint = {
  name: string;
  path: string;
  weight: number;
};

type RunResult = {
  total: number;
  success: number;
  failures: number;
  statusCodes: Record<string, number>;
  latencyMs: number[];
};

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";
const EMAIL = process.env.LOAD_EMAIL || "";
const PASSWORD = process.env.LOAD_PASSWORD || "";
const DURATION_SECONDS = Number(process.env.LOAD_DURATION_SECONDS || 60);
const CONCURRENCY = Number(process.env.LOAD_CONCURRENCY || 20);
const REQUEST_TIMEOUT_MS = Number(process.env.LOAD_REQUEST_TIMEOUT_MS || 10000);
const DRY_RUN = process.env.LOAD_DRY_RUN === "1";
const SIMULATE_IPS = process.env.LOAD_SIMULATE_IPS === "1";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const pickWeighted = (items: Endpoint[]): Endpoint => {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  let cursor = Math.random() * totalWeight;
  for (const item of items) {
    cursor -= item.weight;
    if (cursor <= 0) return item;
  }
  return items[items.length - 1];
};

const parseSessionCookie = (setCookieHeader: string | null): string | null => {
  if (!setCookieHeader) return null;
  const firstCookie = setCookieHeader.split(",")[0]?.trim();
  if (!firstCookie) return null;
  return firstCookie.split(";")[0] || null;
};

const withTimeout = async <T>(
  operation: Promise<T>,
  timeoutMs: number,
): Promise<T> => {
  let timeoutId: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("Request timeout")), timeoutMs);
  });
  try {
    return await Promise.race([operation, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

const percentile = (sortedValues: number[], p: number): number => {
  if (!sortedValues.length) return 0;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1),
  );
  return sortedValues[idx];
};

const randomIp = (): string => {
  const part = () => Math.floor(Math.random() * 254) + 1;
  return `${part()}.${part()}.${part()}.${part()}`;
};

async function loginAndGetCookie(): Promise<string> {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(SIMULATE_IPS ? { "X-Forwarded-For": randomIp() } : {}),
    },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });

  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(
      `Login failed (${response.status}). ${message || "Check credentials."}`,
    );
  }

  const rawSetCookie = response.headers.get("set-cookie");
  const sessionCookie = parseSessionCookie(rawSetCookie);
  if (!sessionCookie) {
    throw new Error("No session cookie returned from login.");
  }
  return sessionCookie;
}

async function resolveEndpoints(cookie: string): Promise<Endpoint[]> {
  const listPath = "/api/projects?limit=50&offset=0";
  const listResponse = await fetch(`${BASE_URL}${listPath}`, {
    headers: {
      Cookie: cookie,
      ...(SIMULATE_IPS ? { "X-Forwarded-For": randomIp() } : {}),
    },
  });
  if (!listResponse.ok) {
    throw new Error(
      `Warmup failed for ${listPath}: ${listResponse.status} ${listResponse.statusText}`,
    );
  }

  const projects = (await listResponse.json()) as Array<{ id: number }>;
  const sampleProjectId = projects?.[0]?.id;
  const endpoints: Endpoint[] = [
    { name: "projects-list", path: listPath, weight: 60 },
    { name: "sse-stats", path: "/api/sse/stats", weight: 30 },
  ];

  if (sampleProjectId) {
    endpoints.push({
      name: "project-dashboard",
      path: `/api/projects/${sampleProjectId}/dashboard`,
      weight: 10,
    });
  }

  return endpoints;
}

async function runLoad(cookie: string, endpoints: Endpoint[]): Promise<RunResult> {
  const result: RunResult = {
    total: 0,
    success: 0,
    failures: 0,
    statusCodes: {},
    latencyMs: [],
  };
  const endAt = Date.now() + DURATION_SECONDS * 1000;

  const worker = async () => {
    while (Date.now() < endAt) {
      const endpoint = pickWeighted(endpoints);
      const start = Date.now();
      try {
        const response = await withTimeout(
          fetch(`${BASE_URL}${endpoint.path}`, {
            headers: {
              Cookie: cookie,
              ...(SIMULATE_IPS ? { "X-Forwarded-For": randomIp() } : {}),
            },
          }),
          REQUEST_TIMEOUT_MS,
        );
        const latency = Date.now() - start;
        result.total += 1;
        result.latencyMs.push(latency);
        const codeKey = String(response.status);
        result.statusCodes[codeKey] = (result.statusCodes[codeKey] || 0) + 1;
        if (response.ok) result.success += 1;
        else result.failures += 1;
      } catch {
        const latency = Date.now() - start;
        result.total += 1;
        result.latencyMs.push(latency);
        result.failures += 1;
        result.statusCodes["timeout_or_network"] =
          (result.statusCodes["timeout_or_network"] || 0) + 1;
      }
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  return result;
}

async function main() {
  if (!Number.isFinite(DURATION_SECONDS) || DURATION_SECONDS <= 0) {
    throw new Error("LOAD_DURATION_SECONDS must be > 0");
  }
  if (!Number.isFinite(CONCURRENCY) || CONCURRENCY <= 0) {
    throw new Error("LOAD_CONCURRENCY must be > 0");
  }

  if (DRY_RUN) {
    console.log("✅ Dry run config");
    console.log(
      JSON.stringify(
        {
          baseUrl: BASE_URL,
          durationSeconds: DURATION_SECONDS,
          concurrency: CONCURRENCY,
          requestTimeoutMs: REQUEST_TIMEOUT_MS,
          simulateIps: SIMULATE_IPS,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (!EMAIL || !PASSWORD) {
    throw new Error(
      "Missing LOAD_EMAIL / LOAD_PASSWORD. Set credentials for an existing user.",
    );
  }

  console.log(`🔐 Logging in to ${BASE_URL}...`);
  const cookie = await loginAndGetCookie();
  const endpoints = await resolveEndpoints(cookie);
  console.log("🎯 Endpoints:");
  for (const e of endpoints) {
    console.log(`  - ${e.name}: ${e.path} (weight ${e.weight})`);
  }

  console.log(
    `🚦 Running load check for ${DURATION_SECONDS}s at concurrency ${CONCURRENCY}...`,
  );
  const result = await runLoad(cookie, endpoints);
  const sortedLatency = result.latencyMs.slice().sort((a, b) => a - b);
  const p50 = percentile(sortedLatency, 50);
  const p95 = percentile(sortedLatency, 95);
  const successRate =
    result.total > 0 ? ((result.success / result.total) * 100).toFixed(2) : "0.00";
  const rps = (result.total / DURATION_SECONDS).toFixed(2);

  console.log("\n📊 Load Check Result");
  console.log(`  Total requests: ${result.total}`);
  console.log(`  Success: ${result.success}`);
  console.log(`  Failures: ${result.failures}`);
  console.log(`  Success rate: ${successRate}%`);
  console.log(`  Throughput: ${rps} req/sec`);
  console.log(`  p50 latency: ${p50}ms`);
  console.log(`  p95 latency: ${p95}ms`);
  console.log(`  Status codes: ${JSON.stringify(result.statusCodes)}`);

  // Exit non-zero on unhealthy result so CI / launch check can fail fast.
  if (result.failures > 0 || p95 > 1500) {
    console.error(
      "\n❌ Launch gate failed: non-zero failures or p95 latency > 1500ms.",
    );
    process.exit(1);
  }

  console.log("\n✅ Launch gate passed.");
  await sleep(10);
}

main().catch((error) => {
  console.error("Load check failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
