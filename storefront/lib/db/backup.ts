import crypto from "node:crypto"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { createZipBuffer } from "@/lib/zip"

export const EXCLUDED_BACKUP_TABLES = new Set(["PasswordReset", "EmailVerification"])

export const EXCLUDED_SENSITIVE_FIELDS: Record<string, Set<string>> = {
  User: new Set(["passwordHash"]),
  ProductManager: new Set(["passwordHash", "tokenVersion"]),
}

const PAGE_SIZE = 2000

function toDelegateName(modelName: string): string {
  return modelName.charAt(0).toLowerCase() + modelName.slice(1)
}

function serializeCell(val: unknown): string {
  if (val === null || val === undefined) return ""
  if (val instanceof Date) return val.toISOString()
  if (typeof val === "bigint") return val.toString()
  if (typeof val === "object") {
    // Prisma Decimal implements toString()
    if (typeof (val as { toFixed?: unknown }).toFixed === "function") {
      return String(val)
    }
    return JSON.stringify(val)
  }
  return String(val)
}

function escapeCsvCell(raw: string): string {
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`
  }
  return raw
}

export function rowsToCsv(headers: string[], rows: Record<string, unknown>[]): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(",")]
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(serializeCell(row[h]))).join(","))
  }
  // UTF-8 BOM + CRLF for full Unicode compatibility in Excel & CSV parsers
  return "\uFEFF" + lines.join("\r\n")
}

export interface BackupTableSnapshot {
  modelName: string
  headers: string[]
  rows: Record<string, unknown>[]
}

export interface BackupSummary {
  exportedAtUtc: string
  exportedAtIst: string
  schemaVersion: string
  tableCount: number
  totalRecords: number
  durationMs: number
  excludedTables: string[]
  excludedFields: string[]
  tables: Array<{ name: string; rows: number }>
}

export async function collectDatabaseSnapshot(): Promise<{
  tables: BackupTableSnapshot[]
  summary: BackupSummary
}> {
  const start = Date.now()
  const now = new Date()
  const eligibleModels = Prisma.dmmf.datamodel.models.filter(
    (m) => !EXCLUDED_BACKUP_TABLES.has(m.name)
  )

  const snapshots: BackupTableSnapshot[] = []

  await prisma.$transaction(
    async (tx) => {
      for (const model of eligibleModels) {
        const excludedSet = EXCLUDED_SENSITIVE_FIELDS[model.name]
        const scalarFields = model.fields
          .filter((f) => (f.kind === "scalar" || f.kind === "enum") && !excludedSet?.has(f.name))
          .map((f) => f.name)

        if (scalarFields.length === 0) continue

        const select: Record<string, boolean> = {}
        for (const f of scalarFields) select[f] = true

        const delegateName = toDelegateName(model.name)
        const delegate = (tx as unknown as Record<string, { findMany: (args: unknown) => Promise<Record<string, unknown>[]> }>)[
          delegateName
        ]
        if (!delegate || typeof delegate.findMany !== "function") {
          throw new Error(`Missing Prisma delegate for model ${model.name}`)
        }

        const allRows: Record<string, unknown>[] = []
        let skip = 0
        while (true) {
          const batch = await delegate.findMany({
            select,
            skip,
            take: PAGE_SIZE,
          })
          allRows.push(...batch)
          if (batch.length < PAGE_SIZE) break
          skip += PAGE_SIZE
        }

        snapshots.push({
          modelName: model.name,
          headers: scalarFields,
          rows: allRows,
        })
      }
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      maxWait: 10_000,
      timeout: 60_000,
    }
  )

  const totalRecords = snapshots.reduce((sum, t) => sum + t.rows.length, 0)
  const excludedFieldsList: string[] = []
  for (const [tbl, fields] of Object.entries(EXCLUDED_SENSITIVE_FIELDS)) {
    for (const f of fields) excludedFieldsList.push(`${tbl}.${f}`)
  }

  return {
    tables: snapshots,
    summary: {
      exportedAtUtc: now.toISOString(),
      exportedAtIst: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      schemaVersion: Prisma.prismaVersion.client,
      tableCount: snapshots.length,
      totalRecords,
      durationMs: Date.now() - start,
      excludedTables: Array.from(EXCLUDED_BACKUP_TABLES),
      excludedFields: excludedFieldsList,
      tables: snapshots.map((t) => ({ name: t.modelName, rows: t.rows.length })),
    },
  }
}

export async function buildDatabaseBackupZip(): Promise<{
  buffer: Buffer
  filename: string
  summary: BackupSummary
}> {
  const { tables, summary } = await collectDatabaseSnapshot()

  const entries = tables.map((t) => ({
    name: `${t.modelName}.csv`,
    data: rowsToCsv(t.headers, t.rows),
  }))

  const metaHeaders = ["Key", "Value"]
  const metaRows: Record<string, unknown>[] = [
    { Key: "Backup Date (UTC)", Value: summary.exportedAtUtc },
    { Key: "Backup Date (IST)", Value: summary.exportedAtIst },
    { Key: "Prisma Client / Schema Version", Value: summary.schemaVersion },
    { Key: "Total Tables Exported", Value: summary.tableCount },
    { Key: "Total Records Exported", Value: summary.totalRecords },
    { Key: "Excluded Auth Tables", Value: summary.excludedTables.join("; ") },
    { Key: "Excluded Sensitive Fields", Value: summary.excludedFields.join("; ") },
    ...summary.tables.map((t) => ({ Key: `Table: ${t.name}`, Value: t.rows })),
  ]

  entries.unshift({
    name: "_backup_metadata.csv",
    data: rowsToCsv(metaHeaders, metaRows),
  })

  const buffer = createZipBuffer(entries)
  const stamp = summary.exportedAtUtc.replace(/[:.]/g, "-").slice(0, 19)
  return {
    buffer,
    filename: `claspo-db-backup-${stamp}.zip`,
    summary,
  }
}

/* ── Google Sheets Export (Optional, only when configured) ───────────────── */

function cleanEnv(val: string | undefined): string {
  return (val ?? "").trim().replace(/^["']|["']$/g, "").trim()
}

export function isGoogleSheetsBackupConfigured(): boolean {
  const spreadsheetId = cleanEnv(process.env.GOOGLE_SHEETS_SPREADSHEET_ID)
  const email = cleanEnv(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL)
  const key = cleanEnv(process.env.GOOGLE_PRIVATE_KEY)
  return Boolean(spreadsheetId && email && key && !/placeholder|your_/i.test(spreadsheetId))
}

async function getGoogleSheetsAccessToken(email: string, privateKeyPem: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url")
  const payload = Buffer.from(
    JSON.stringify({
      iss: email,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  ).toString("base64url")

  const normalizedKey = privateKeyPem.replace(/\\n/g, "\n")
  const sign = crypto.createSign("RSA-SHA256")
  sign.update(`${header}.${payload}`)
  const signature = sign.sign(normalizedKey, "base64url")

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${payload}.${signature}`,
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || "Failed to authenticate with Google Sheets API.")
  }
  return data.access_token as string
}

export async function exportDatabaseToGoogleSheets(): Promise<{
  summary: BackupSummary
  spreadsheetId: string
  partialTables: Array<{ name: string; reason: string }>
}> {
  if (!isGoogleSheetsBackupConfigured()) {
    throw new Error(
      "Google Sheets integration is not configured. Set GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, and GOOGLE_PRIVATE_KEY."
    )
  }

  const spreadsheetId = cleanEnv(process.env.GOOGLE_SHEETS_SPREADSHEET_ID)
  const email = cleanEnv(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL)
  const privateKey = cleanEnv(process.env.GOOGLE_PRIVATE_KEY)

  const { tables, summary } = await collectDatabaseSnapshot()
  const token = await getGoogleSheetsAccessToken(email, privateKey)
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`

  const metaRes = await fetch(`${baseUrl}?fields=sheets.properties.title`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const metaJson = await metaRes.json().catch(() => ({}))
  if (!metaRes.ok) {
    throw new Error(metaJson?.error?.message || "Failed to access target Google Spreadsheet.")
  }

  const existingTitles = new Set<string>(
    (metaJson.sheets || []).map((s: any) => s?.properties?.title).filter(Boolean)
  )

  const missingTitles = tables
    .map((t) => t.modelName.slice(0, 100))
    .filter((title) => !existingTitles.has(title))

  if (missingTitles.length > 0) {
    const batchRes = await fetch(`${baseUrl}:batchUpdate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: missingTitles.map((title) => ({ addSheet: { properties: { title } } })),
      }),
    })
    if (!batchRes.ok) {
      const errJson = await batchRes.json().catch(() => ({}))
      throw new Error(errJson?.error?.message || "Failed to create Google Sheets worksheets.")
    }
  }

  const partialTables: Array<{ name: string; reason: string }> = []
  const MAX_CELL_CHARS = 49_000

  for (const tbl of tables) {
    const sheetTitle = tbl.modelName.slice(0, 100)
    const values: string[][] = [tbl.headers]
    let truncatedCell = false

    for (const r of tbl.rows) {
      values.push(
        tbl.headers.map((h) => {
          const s = serializeCell(r[h])
          if (s.length > MAX_CELL_CHARS) {
            truncatedCell = true
            return s.slice(0, MAX_CELL_CHARS)
          }
          return s
        })
      )
    }

    if (truncatedCell) {
      partialTables.push({
        name: tbl.modelName,
        reason: "One or more cells exceeded Google Sheets 50,000-character cell limit.",
      })
    }

    await fetch(`${baseUrl}/values/${encodeURIComponent(sheetTitle)}:clear`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    })

    const updateRes = await fetch(
      `${baseUrl}/values/${encodeURIComponent(sheetTitle)}?valueInputOption=RAW`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ range: sheetTitle, majorDimension: "ROWS", values }),
      }
    )
    if (!updateRes.ok) {
      const errJson = await updateRes.json().catch(() => ({}))
      partialTables.push({
        name: tbl.modelName,
        reason: errJson?.error?.message || "Google Sheets write failed.",
      })
    }
  }

  return { summary, spreadsheetId, partialTables }
}
