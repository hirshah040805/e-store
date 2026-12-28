import { getTodayBusinessAnalytics } from "@/lib/sheets"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canExportDatabaseBackup } from "@/lib/pm-roles"
import AnalyticsDashboardClient from "./AnalyticsDashboardClient"

export const dynamic = "force-dynamic"

export default async function ProductManagerHomePage() {
  const [initialAnalytics, session] = await Promise.all([
    getTodayBusinessAnalytics(true),
    getProductManagerSession(),
  ])
  const canBackup = canExportDatabaseBackup(session?.roles)

  return <AnalyticsDashboardClient initialAnalytics={initialAnalytics} canBackup={canBackup} />
}
