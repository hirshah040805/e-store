import { getProductManagerSession } from "@/lib/pm-auth"
import { canSendAdminNotifications } from "@/lib/pm-roles"
import NotificationsClient from "./NotificationsClient"

export const metadata = {
  title: "Notifications – CLASPO Product Manager",
}

export default async function PmNotificationsPage() {
  const session = await getProductManagerSession()
  const canSend = canSendAdminNotifications(session?.roles)
  return <NotificationsClient canSend={canSend} />
}
