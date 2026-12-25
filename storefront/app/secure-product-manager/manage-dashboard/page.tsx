import Link from "next/link"
import { redirect } from "next/navigation"
import { getProductManagerSession } from "@/lib/pm-auth"
import { canAccessPMPath } from "@/lib/pm-roles"
import { listHeroBanners } from "@/lib/db/hero-banner"
import { getHeaderConfig } from "@/lib/db/header-config"
import {
  listClaspoInAction,
  listHomepageProductCards,
  listShopByProducts,
} from "@/lib/db/manage-sections"

export const dynamic = "force-dynamic"

export default async function ManageDashboardHubPage() {
  const session = await getProductManagerSession()
  if (!session) redirect("/secure-product-login")
  if (!canAccessPMPath(session.roles, "/secure-product-manager/manage-dashboard")) {
    redirect("/secure-product-manager")
  }

  const [banners, shopBy, cards, inAction, headerConfig] = await Promise.all([
    listHeroBanners().catch(() => []),
    listShopByProducts().catch(() => []),
    listHomepageProductCards().catch(() => []),
    listClaspoInAction().catch(() => []),
    getHeaderConfig().catch(() => null),
  ])

  const headerCustomized = Boolean(
    headerConfig && (headerConfig.mediaType !== "none" || headerConfig.textColor !== "#ffffff")
  )

  const sections = [
    {
      title: "Hero Image",
      href: "/secure-product-manager/manage-dashboard/hero-image",
      description:
        "Manage homepage Hero Banners, Cloudinary images, four editable text lines, colours, and Shop button settings.",
      count: `${banners.length} banner${banners.length === 1 ? "" : "s"}`,
      activeCount: banners.filter((b) => b.isActive).length,
    },
    {
      title: "Shop by Products",
      href: "/secure-product-manager/manage-dashboard/shop-by-products",
      description:
        "Manage circular Shop by Product shortcuts, Cloudinary images, display names, destination links, and display order.",
      count: `${shopBy.length} entr${shopBy.length === 1 ? "y" : "ies"}`,
      activeCount: shopBy.filter((s) => s.isActive).length,
    },
    {
      title: "Product Card",
      href: "/secure-product-manager/manage-dashboard/product-card",
      description:
        "Select existing catalog products for the homepage Product Card grid, set display order, badges, and visibility.",
      count: `${cards.length} card${cards.length === 1 ? "" : "s"}`,
      activeCount: cards.filter((c) => c.isActive).length,
    },
    {
      title: "CLASPO in Action",
      href: "/secure-product-manager/manage-dashboard/claspo-in-action",
      description:
        "Manage CLASPO in Action showcase videos and images, captions, Cloudinary uploads, display order, and status.",
      count: `${inAction.length} item${inAction.length === 1 ? "" : "s"}`,
      activeCount: inAction.filter((a) => a.isActive).length,
    },
    {
      title: "Header Customization",
      href: "/secure-product-manager/manage-dashboard/header",
      description:
        "Customize the storefront header background with an image, animated GIF, or video and set a global Header Text Colour.",
      count: headerConfig?.mediaType && headerConfig.mediaType !== "none" ? headerConfig.mediaType.toUpperCase() : "Default",
      activeCount: headerCustomized ? 1 : 0,
    },
  ]

  return (
    <div style={{ width: "100%", maxWidth: 1200, padding: "24px 20px 56px", boxSizing: "border-box" }}>
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: "0.08em",
            color: "#d40027",
            textTransform: "uppercase",
          }}
        >
          STOREFRONT APPEARANCE
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 900, color: "#111827", margin: "4px 0 6px" }}>
          User Dashboard Design
        </h1>
        <p style={{ fontSize: 14, color: "#6b7280", margin: 0, maxWidth: 640 }}>
          Choose a homepage section below to manage its banners, shortcuts, featured product cards, or showcase media.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(270px, 100%), 1fr))",
          gap: 18,
        }}
      >
        {sections.map((sec) => (
          <Link
            key={sec.href}
            href={sec.href}
            className="pm-card"
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: 22,
              textDecoration: "none",
              color: "inherit",
              border: "1px solid #e5e7eb",
              borderRadius: 14,
              background: "#ffffff",
              transition: "border-color 0.15s ease, box-shadow 0.15s ease",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#065f46",
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    padding: "3px 10px",
                    borderRadius: 999,
                  }}
                >
                  {sec.activeCount} Active
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: "#6b7280" }}>
                  {sec.count}
                </span>
              </div>

              <h2 style={{ fontSize: 18, fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
                {sec.title}
              </h2>
              <p style={{ fontSize: 13.5, color: "#6b7280", lineHeight: 1.55, margin: "0 0 20px" }}>
                {sec.description}
              </p>
            </div>

            <div>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "9px 16px",
                  borderRadius: 8,
                  background: "#d40027",
                  color: "#ffffff",
                  fontSize: 13.5,
                  fontWeight: 700,
                }}
              >
                Manage →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
