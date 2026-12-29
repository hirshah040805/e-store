"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useSession } from "next-auth/react"
import { customerSignOut } from "@/lib/logout"
import { useCart } from "@/context/cart-context"
import { useWishlist } from "@/context/wishlist-context"
import { DEFAULT_CLASPO_CATEGORIES } from "@/lib/categories"
import type { HeaderConfigData } from "@/lib/db/header-config"

function IcoBurger({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      {open ? (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      ) : (
        <>
          <line x1="3" y1="7" x2="21" y2="7" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="17" x2="21" y2="17" />
        </>
      )}
    </svg>
  )
}

function IcoSearch() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

function IcoHeart() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  )
}

function IcoBag() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  )
}

function IcoUser() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

export default function Header({
  headerConfig,
}: {
  headerConfig?: HeaderConfigData | null
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { items } = useCart()
  const { wishlistCount } = useWishlist()
  const { data: session, status } = useSession()

  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [bgMediaError, setBgMediaError] = useState(false)

  const mediaType = headerConfig?.mediaType || "none"
  const mediaUrl = headerConfig?.mediaUrl || ""
  const mediaPosX = typeof headerConfig?.mediaPosX === "number" ? headerConfig.mediaPosX : 50
  const mediaPosY = typeof headerConfig?.mediaPosY === "number" ? headerConfig.mediaPosY : 50
  const mediaZoom = typeof headerConfig?.mediaZoom === "number" ? headerConfig.mediaZoom : 1
  const mediaFit = headerConfig?.mediaFit === "contain" ? "contain" : "cover"
  const headerTextColor =
    headerConfig?.textColor && /^#[0-9a-fA-F]{6}$/.test(headerConfig.textColor)
      ? headerConfig.textColor
      : "#ffffff"
  const showBgMedia = mediaType !== "none" && Boolean(mediaUrl) && !bgMediaError
  const bgMediaStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: mediaFit,
    objectPosition: `${mediaPosX}% ${mediaPosY}%`,
    transform: mediaZoom !== 1 ? `scale(${mediaZoom})` : undefined,
    transformOrigin: `${mediaPosX}% ${mediaPosY}%`,
    display: "block",
  }

  useEffect(() => {
    setBgMediaError(false)
  }, [mediaUrl, mediaType])

  const userMenuRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    setUserMenuOpen(false)
    setSearchOpen(false)
  }, [pathname])

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40)
    }
  }, [searchOpen])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      setSearchOpen(false)
      setMenuOpen(false)
      router.push(`/products?q=${encodeURIComponent(searchQuery.trim())}`)
    }
  }

  return (
    <>
      <header
        className="claspo-ref-header"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          background: "#e11024",
          color: headerTextColor,
          borderBottom: "1px solid rgba(255, 255, 255, 0.26)",
          ["--claspo-header-text" as string]: headerTextColor,
        }}
      >
        {showBgMedia && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              overflow: "hidden",
              zIndex: 0,
              pointerEvents: "none",
            }}
          >
            {mediaType === "video" ? (
              <video
                key={mediaUrl}
                src={mediaUrl}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                onError={() => setBgMediaError(true)}
                style={bgMediaStyle}
              />
            ) : (
              <img
                key={mediaUrl}
                src={mediaUrl}
                alt=""
                onError={() => setBgMediaError(true)}
                style={bgMediaStyle}
              />
            )}
          </div>
        )}
        <div className="claspo-ref-header-inner">
          {/* Left Navigation */}
          <nav aria-label="Main" className="claspo-ref-nav">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Close shop menu" : "Open shop menu"}
              className="claspo-ref-shop-btn"
            >
              <IcoBurger open={menuOpen} />
              <span>Shop</span>
            </button>

            <Link href="/blog" className="claspo-ref-nav-link">
              Blog
            </Link>
            <Link href="/" className="claspo-ref-nav-link claspo-ref-nav-wide">
              Home
            </Link>

            {/* Search */}
            <button
              type="button"
              onClick={() => setSearchOpen((o) => !o)}
              aria-label="Search products"
              title="Search products"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                height: 36,
                minWidth: 145,
                padding: "0 16px 0 12px",
                borderRadius: 9999,
                background: "#f3f3f3",
                color: "#17191c",
                fontSize: 13.5,
                fontWeight: 500,
                border: "1px solid rgba(0, 0, 0, 0.08)",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <IcoSearch />
              <span>Search</span>
            </button>
          </nav>

          {/* Center Brand Logo */}
          <Link href="/" className="claspo-ref-logo" aria-label="CLASPO Home">
            <img
              src="https://res.cloudinary.com/kqy4zinu/image/upload/v1798436423/claspo/brand/claspo-latest-logo-white_288f4bc9.png"
              alt="CLASPO"
              width={140}
              height={44}
              className="claspo-ref-logo-img"
            />
          </Link>

          {/* Right Tools */}
          <div className="claspo-ref-tools">
            {/* Wishlist */}
            <Link href="/wishlist" aria-label="Wishlist" title="Wishlist" className="claspo-ref-icon-btn">
              <IcoHeart />
              {wishlistCount > 0 && <span className="claspo-ref-badge">{wishlistCount}</span>}
            </Link>

            {/* Shopping Bag */}
            <Link href="/cart" aria-label="Shopping bag" title="Shopping bag" className="claspo-ref-icon-btn">
              <IcoBag />
              <span className="claspo-ref-badge">{items.length}</span>
            </Link>

            {/* Account */}
            <div ref={userMenuRef} style={{ position: "relative" }}>
              {status === "authenticated" && session?.user ? (
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  aria-label="User Account"
                  title={session.user.name || session.user.email || "Account"}
                  className="claspo-ref-icon-btn"
                >
                  <IcoUser />
                </button>
              ) : (
                <Link
                  href="/login"
                  aria-label="Sign In / Register"
                  title="Sign In / Register"
                  className="claspo-ref-icon-btn"
                >
                  <IcoUser />
                </Link>
              )}

              {userMenuOpen && status === "authenticated" && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 10px)",
                    right: 0,
                    width: 224,
                    background: "#FFFFFF",
                    color: "#211c1d",
                    borderRadius: 10,
                    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.16)",
                    border: "1px solid #eadfe0",
                    padding: "8px 0",
                    zIndex: 220,
                  }}
                >
                  <div style={{ padding: "10px 16px", borderBottom: "1px solid #f0e6e7" }}>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{session?.user?.name || "Customer"}</div>
                    <div style={{ fontSize: 11.5, color: "#70625a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {session?.user?.email}
                    </div>
                  </div>
                  <Link href="/account" onClick={() => setUserMenuOpen(false)} className="claspo-user-dd-item">
                    My Account
                  </Link>
                  <Link href="/track-order" onClick={() => setUserMenuOpen(false)} className="claspo-user-dd-item">
                    Track Order
                  </Link>
                  <Link href="/wallet" onClick={() => setUserMenuOpen(false)} className="claspo-user-dd-item">
                    CLASPO Wallet
                  </Link>
                  <div style={{ height: 1, background: "#f0e6e7", margin: "6px 0" }} />
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false)
                      void customerSignOut({
                        userId: (session?.user as any)?.id || session?.user?.email?.toLowerCase(),
                        callbackUrl: "/login",
                      })
                    }}
                    className="claspo-user-dd-item"
                    style={{ color: "#d40027", width: "100%", textAlign: "left" }}
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Search Bar Overlay */}
        {searchOpen && (
          <div
            style={{
              background: "#FFFFFF",
              borderTop: "1px solid #eadfe0",
              borderBottom: "1px solid #eadfe0",
              padding: "14px 24px",
              color: "#211c1d",
              boxShadow: "0 10px 24px rgba(0, 0, 0, 0.08)",
            }}
          >
            <form
              onSubmit={handleSearchSubmit}
              style={{ maxWidth: 680, margin: "0 auto", display: "flex", gap: 10, alignItems: "center" }}
            >
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search CLASPO products, categories, SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  flex: 1,
                  padding: "11px 16px",
                  borderRadius: 6,
                  border: "1px solid #eadfe0",
                  background: "#fff8f8",
                  fontSize: 14.5,
                  color: "#211c1d",
                  outline: "none",
                }}
              />
              <button
                type="submit"
                style={{
                  background: "#d40027",
                  color: "#ffffff",
                  padding: "11px 22px",
                  borderRadius: 6,
                  fontWeight: 700,
                  fontSize: 14,
                }}
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                style={{ padding: "8px 10px", fontSize: 18, color: "#70625a" }}
              >
                ✕
              </button>
            </form>
          </div>
        )}

        {/* Slide-over Shop by Category Drawer */}
        {menuOpen && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(33, 28, 29, 0.55)",
              zIndex: 250,
              backdropFilter: "blur(3px)",
            }}
            onClick={() => setMenuOpen(false)}
          >
            <div
              style={{
                width: "86%",
                maxWidth: 360,
                height: "100%",
                background: "#ffffff",
                color: "#211c1d",
                padding: "24px 22px",
                display: "flex",
                flexDirection: "column",
                overflowY: "auto",
                boxShadow: "0 0 36px rgba(0, 0, 0, 0.25)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingBottom: 16,
                  marginBottom: 18,
                  borderBottom: "1px solid #eadfe0",
                }}
              >
                <span style={{ fontSize: 18, fontWeight: 800, color: "#211c1d" }}>Shop by category</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    background: "#fff4f5",
                    color: "#211c1d",
                    fontSize: 15,
                  }}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSearchSubmit} style={{ marginBottom: 18 }}>
                <input
                  type="text"
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: 6,
                    border: "1px solid #eadfe0",
                    background: "#fff8f8",
                    fontSize: 14,
                    color: "#211c1d",
                  }}
                />
              </form>

              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 20 }}>
                <Link href="/products" onClick={() => setMenuOpen(false)} className="claspo-drawer-link">
                  Shop All Products
                </Link>
                {DEFAULT_CLASPO_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    href={`/products?category=${encodeURIComponent(cat.slug)}`}
                    onClick={() => setMenuOpen(false)}
                    className="claspo-drawer-link"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>

              <div style={{ height: 1, background: "#eadfe0", margin: "4px 0 16px" }} />

              <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                <Link href="/contact" onClick={() => setMenuOpen(false)} className="claspo-drawer-sublink">
                  Contact Us
                </Link>
                <Link href="/blog" onClick={() => setMenuOpen(false)} className="claspo-drawer-sublink">
                  Blog
                </Link>
                <Link href="/" onClick={() => setMenuOpen(false)} className="claspo-drawer-sublink">
                  Home
                </Link>
                <Link href="/track-order" onClick={() => setMenuOpen(false)} className="claspo-drawer-sublink">
                  Track Order
                </Link>
                <Link href="/#faq" onClick={() => setMenuOpen(false)} className="claspo-drawer-sublink">
                  Help &amp; FAQs
                </Link>
              </div>

              <div style={{ paddingTop: 18, borderTop: "1px solid #eadfe0", display: "flex", flexDirection: "column", gap: 8 }}>
                {status === "authenticated" && session?.user ? (
                  <>
                    <Link
                      href="/account"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        padding: "11px 14px",
                        borderRadius: 6,
                        background: "#d40027",
                        color: "#ffffff",
                        fontWeight: 700,
                        textAlign: "center",
                        fontSize: 14,
                      }}
                    >
                      My Account
                    </Link>
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    style={{
                      padding: "11px 14px",
                      borderRadius: 6,
                      background: "#d40027",
                      color: "#ffffff",
                      fontWeight: 700,
                      textAlign: "center",
                      fontSize: 14,
                    }}
                  >
                    Sign In / Register
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  )
}
