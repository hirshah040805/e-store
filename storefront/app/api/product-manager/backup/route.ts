import { NextResponse } from "next/server"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canExportDatabaseBackup } from "@/lib/pm-roles"
import { logUserActivity } from "@/lib/db/users"
import {
  buildDatabaseBackupZip,
  exportDatabaseToGoogleSheets,
  isGoogleSheetsBackupConfigured,
} from "@/lib/db/backup"

export const dynamic = "force-dynamic"

let backupInFlight = false

export async function GET() {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!canExportDatabaseBackup(session.roles)) {
    return NextResponse.json(
      { error: "Forbidden: Only Main Admin (Full Access) can export database backups." },
      { status: 403 }
    )
  }
  if (backupInFlight) {
    return NextResponse.json(
      { error: "A database backup is already in progress. Please wait for it to finish." },
      { status: 409 }
    )
  }

  backupInFlight = true
  try {
    const { buffer, filename, summary } = await buildDatabaseBackupZip()

    await logUserActivity(
      session.managerId,
      "DB_BACKUP_CSV",
      `Downloaded full CSV ZIP backup (${summary.tableCount} tables, ${summary.totalRecords} records in ${summary.durationMs}ms)`,
      undefined,
      {
        customerEmail: session.email,
        customerName: session.email,
        action: "Exported",
      }
    ).catch(() => {})

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, max-age=0",
        "X-Backup-Tables": String(summary.tableCount),
        "X-Backup-Records": String(summary.totalRecords),
        "X-Backup-Duration-Ms": String(summary.durationMs),
      },
    })
  } catch (err: any) {
    console.error("[PM] GET /api/product-manager/backup error:", err?.message || err)
    return NextResponse.json(
      { error: "Failed to generate CSV database backup." },
      { status: 500 }
    )
  } finally {
    backupInFlight = false
  }
}

export async function POST() {
  const session = await getProductManagerSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!canExportDatabaseBackup(session.roles)) {
    return NextResponse.json(
      { error: "Forbidden: Only Main Admin (Full Access) can export database backups." },
      { status: 403 }
    )
  }
  if (!isGoogleSheetsBackupConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "Google Sheets export is not configured. Set GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, and GOOGLE_PRIVATE_KEY in environment variables.",
      },
      { status: 400 }
    )
  }
  if (backupInFlight) {
    return NextResponse.json(
      { error: "A database backup is already in progress. Please wait for it to finish." },
      { status: 409 }
    )
  }

  backupInFlight = true
  try {
    const result = await exportDatabaseToGoogleSheets()

    await logUserActivity(
      session.managerId,
      "DB_BACKUP_SHEETS",
      `Exported database to Google Sheets (${result.summary.tableCount} tables, ${result.summary.totalRecords} records, ${result.partialTables.length} partial)`,
      undefined,
      {
        customerEmail: session.email,
        customerName: session.email,
        action: "Exported",
      }
    ).catch(() => {})

    return NextResponse.json({
      success: true,
      summary: result.summary,
      partialTables: result.partialTables,
    })
  } catch (err: any) {
    console.error("[PM] POST /api/product-manager/backup error:", err?.message || err)
    return NextResponse.json(
      { error: err?.message || "Failed to export database to Google Sheets." },
      { status: 500 }
    )
  } finally {
    backupInFlight = false
  }
}
