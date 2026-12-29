/**
 * Centralized Database Environment Safety Guard.
 * Prevents localhost or Preview from connecting to the Production database,
 * and prevents Production from connecting to a Test/Preview database.
 * Never logs or throws raw credentials or full connection strings.
 */

export type DbEnvironment = "production" | "preview" | "development"

const KNOWN_PRODUCTION_USER_PREFIX = "38135a8aba42"
const KNOWN_NON_PROD_USER_PREFIXES = new Set(["a6a757dd6964"])

function extractSafeDbIdentity(rawUrl: string | undefined): {
  present: boolean
  userPrefix: string
  host: string
} {
  const cleaned = (rawUrl ?? "").trim().replace(/^["']|["']$/g, "")
  if (!cleaned) {
    return { present: false, userPrefix: "", host: "" }
  }
  try {
    const parsed = new URL(cleaned)
    return {
      present: true,
      userPrefix: decodeURIComponent(parsed.username || "").slice(0, 12),
      host: parsed.hostname || "",
    }
  } catch {
    return { present: true, userPrefix: "invalid", host: "invalid" }
  }
}

export function getExpectedDbEnvironment(): DbEnvironment {
  if (process.env.VERCEL === "1") {
    if (process.env.VERCEL_ENV === "production") return "production"
    if (process.env.VERCEL_ENV === "preview") return "preview"
  }
  return "development"
}

export function assertSafeDatabaseConfig(): {
  expectedEnv: DbEnvironment
  dbHost: string
  dbUserPrefix: string
} {
  const expectedEnv = getExpectedDbEnvironment()
  if (typeof window !== "undefined") {
    return { expectedEnv, dbHost: "browser", dbUserPrefix: "browser" }
  }

  const dbId = extractSafeDbIdentity(process.env.DATABASE_URL)
  const directId = extractSafeDbIdentity(process.env.DIRECT_URL)
  const declaredEnv = (process.env.CLASPO_DB_ENV ?? "").trim().toLowerCase()

  if (!dbId.present) {
    throw new Error(
      `[DB Guard] DATABASE_URL is missing for "${expectedEnv}" environment. Configure DATABASE_URL in .env.local (Development/Test DB only).`
    )
  }

  if (dbId.userPrefix === "invalid") {
    throw new Error(
      `[DB Guard] DATABASE_URL is malformed for "${expectedEnv}" environment. Check URL format and special-character encoding.`
    )
  }

  if (declaredEnv && declaredEnv !== expectedEnv) {
    throw new Error(
      `[DB Guard] Environment mismatch: runtime is "${expectedEnv}" but CLASPO_DB_ENV="${declaredEnv}".`
    )
  }

  if (expectedEnv !== "production" && dbId.userPrefix === KNOWN_PRODUCTION_USER_PREFIX) {
    throw new Error(
      `[DB Guard] BLOCKED: "${expectedEnv}" runtime cannot connect to the Production database (userPrefix=${dbId.userPrefix}, host=${dbId.host}).`
    )
  }

  if (expectedEnv !== "production" && directId.present && directId.userPrefix === KNOWN_PRODUCTION_USER_PREFIX) {
    throw new Error(
      `[DB Guard] BLOCKED: "${expectedEnv}" runtime has DIRECT_URL pointing to the Production database.`
    )
  }

  if (expectedEnv === "production" && KNOWN_NON_PROD_USER_PREFIXES.has(dbId.userPrefix)) {
    throw new Error(
      `[DB Guard] BLOCKED: "production" runtime cannot connect to a non-production database (userPrefix=${dbId.userPrefix}).`
    )
  }

  if (directId.present && directId.userPrefix !== "invalid" && directId.userPrefix !== dbId.userPrefix) {
    throw new Error(
      `[DB Guard] BLOCKED: DATABASE_URL (userPrefix=${dbId.userPrefix}) and DIRECT_URL (userPrefix=${directId.userPrefix}) point to different databases.`
    )
  }

  return {
    expectedEnv,
    dbHost: dbId.host,
    dbUserPrefix: dbId.userPrefix,
  }
}
