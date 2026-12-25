import Header from "@/components/Header"
import Footer from "@/components/Footer"
import RevealObserver from "@/components/RevealObserver"
import NewsletterPopup from "@/components/NewsletterPopup"
import StoreNavigationTracker from "@/components/StoreNavigationTracker"
import { Suspense } from "react"
import { unstable_cache } from "next/cache"
import { getHeaderConfig } from "@/lib/db/header-config"

const getCachedHeaderConfig = unstable_cache(
  async () => getHeaderConfig(),
  ["store-header-config"],
  { revalidate: 60, tags: ["header-config"] }
)

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const headerConfig = await getCachedHeaderConfig()

  return (
    <>
      <Suspense fallback={null}>
        <StoreNavigationTracker />
      </Suspense>
      <Header headerConfig={headerConfig} />
      <main>{children}</main>
      <Footer />
      <NewsletterPopup />
      <RevealObserver />
    </>
  )
}
