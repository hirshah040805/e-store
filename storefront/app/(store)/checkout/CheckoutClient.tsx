"use client"

/**
 * @file CheckoutClient.tsx
 * @description Manages the checkout form, user input validation, and Razorpay payment integration.
 * 
 * Logic Highlights:
 * 1. Zod Validation: Ensures all fields (firstName, email, etc.) are properly filled before submission.
 * 2. Local Storage (Save Info): Allows users to save their address for future checkouts via localStorage.
 * 3. Razorpay Integration: Instead of trusting the cart prices from the frontend (which can be manipulated), 
 *    it sends only the product IDs (handles) and quantities to the server. The server fetches the real 
 *    prices from Google Sheets and creates a secure Razorpay order.
 */

import { useState, useCallback, useEffect, useRef, useMemo } from "react"
import type { ChangeEvent, FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { z } from "zod"
import { useCart, type CartItem, type CartPriceChange } from "@/context/cart-context"
import { formatPrice } from "@/lib/format"
import { CHECKOUT_PHONE_REGEX, sanitizePhoneDigits } from "@/lib/sanitize"
import { isValidGstin, sanitizeGstin } from "@/lib/gst-invoice"
import { calculateCouponDiscount } from "@/lib/coupons"
import { ADDRESS_TYPES, type AddressType, type CustomerAddressRecord } from "@/lib/db/addresses"
import { calculateOrderLineGst } from "@/lib/pricing"
import { buildLoginUrl, getCurrentRequestedPath } from "@/lib/auth-redirect"
import Script from "next/script"
import BackButton from "@/components/BackButton"
import ClaspoLoader from "@/components/ClaspoLoader"
import FreeShippingBanner from "@/components/FreeShippingBanner"
import GoogleMapsAddressPicker, { type ResolvedMapAddress } from "@/components/GoogleMapsAddressPicker"

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance
  }
}

interface RazorpayOptions {
  key: string
  amount: number
  currency: string
  name: string
  description?: string
  order_id?: string
  handler: (response: RazorpayResponse) => void | Promise<void>
  prefill?: { name?: string; email?: string; contact?: string }
  theme?: { color?: string }
  modal?: { ondismiss?: () => void }
  config?: {
    display?: {
      blocks?: Record<string, unknown>
      sequence?: string[]
      preferences?: { show_default_blocks?: boolean }
    }
  }
}
interface RazorpayInstance {
  open(): void
  on(event: string, callback: (response: any) => void): void
}
interface RazorpayResponse {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false)
    if ((window as any).Razorpay) return resolve(true)

    const existing = document.querySelector('script[src*="checkout.razorpay.com"]')
    if (existing) {
      if ((window as any).Razorpay) return resolve(true)
      existing.addEventListener("load", () => resolve(true))
      existing.addEventListener("error", () => resolve(false))
      let attempts = 0
      const interval = setInterval(() => {
        attempts++
        if ((window as any).Razorpay) {
          clearInterval(interval)
          resolve(true)
        } else if (attempts > 30) {
          clearInterval(interval)
          resolve(false)
        }
      }, 100)
      return
    }

    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

interface FormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  address1: string
  address2: string
  city: string
  province: string
  postalCode: string
  gstNumber: string
}

interface ShippingAddressForm {
  shippingAddress1: string
  shippingAddress2: string
  shippingCity: string
  shippingProvince: string
  shippingPostalCode: string
}

const checkoutSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required.").max(50),
  lastName: z.string().trim().min(1, "Last name is required.").max(50),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  phone: z
    .string()
    .trim()
    .regex(CHECKOUT_PHONE_REGEX, "Please enter a valid 10-digit phone number."),
  address1: z.string().trim().min(3, "Enter house / flat no. and building name.").max(200),
  address2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2, "Billing city is required.").max(100),
  province: z.string().trim().min(2, "Billing state is required.").max(100),
  postalCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit billing PIN code."),
  gstNumber: z
    .string()
    .transform((v) => sanitizeGstin(v))
    .refine((v) => isValidGstin(v), {
      message: "Please enter a valid 15-character GSTIN (e.g. 24ABCDE1234F1Z5).",
    }),
})

const shippingAddressSchema = z.object({
  shippingAddress1: z.string().trim().min(3, "Enter house / flat no. and building name.").max(200),
  shippingAddress2: z.string().trim().max(200).optional().default(""),
  shippingCity: z.string().trim().min(2, "Shipping city is required.").max(100),
  shippingProvince: z.string().trim().min(2, "Shipping state is required.").max(100),
  shippingPostalCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit delivery PIN code."),
})

const EMPTY_FORM: FormData = {
  firstName: "", lastName: "", email: "", phone: "",
  address1: "", address2: "", city: "", province: "", postalCode: "",
  gstNumber: "",
}

const EMPTY_SHIPPING_FORM: ShippingAddressForm = {
  shippingAddress1: "",
  shippingAddress2: "",
  shippingCity: "",
  shippingProvince: "",
  shippingPostalCode: "",
}

export default function CheckoutClient({ mapsApiKey = "" }: { mapsApiKey?: string }) {
  const {
    items: cartItems,
    subtotal: cartSubtotal,
    clearCart,
    syncCart,
    syncing: cartSyncing,
    priceChanges: cartPriceChanges,
    hasUnavailableItems: cartHasUnavailableItems,
    priceChangeConfirmed: cartPriceChangeConfirmed,
    confirmPriceChanges: cartConfirmPriceChanges,
  } = useCart()
  const router = useRouter()
  const { data: session, status } = useSession()
  const [isDirectMode, setIsDirectMode] = useState(false)
  const [modeReady, setModeReady] = useState(false)
  const [directItems, setDirectItems] = useState<CartItem[]>([])
  const [directSyncing, setDirectSyncing] = useState(false)
  const [directPriceChanges, setDirectPriceChanges] = useState<CartPriceChange[]>([])
  const [directPriceChangeConfirmed, setDirectPriceChangeConfirmed] = useState(true)
  const directItemsRef = useRef<CartItem[]>([])
  directItemsRef.current = directItems

  const [form, setForm] = useState<FormData>(EMPTY_FORM)
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true)
  const [shippingForm, setShippingForm] = useState<ShippingAddressForm>(EMPTY_SHIPPING_FORM)
  const [savedBillingAddresses, setSavedBillingAddresses] = useState<CustomerAddressRecord[]>([])
  const [savedDeliveryAddresses, setSavedDeliveryAddresses] = useState<CustomerAddressRecord[]>([])
  const [selectedBillingType, setSelectedBillingType] = useState<AddressType | null>(null)
  const [selectedDeliveryType, setSelectedDeliveryType] = useState<AddressType | null>(null)
  const [savingAddressSlot, setSavingAddressSlot] = useState<"billing" | "delivery" | null>(null)
  const [addressFeedback, setAddressFeedback] = useState<{
    scope: "billing" | "delivery"
    type: "success" | "error"
    text: string
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const [confirmingOrder, setConfirmingOrder] = useState(false)
  const isSubmitting = useRef(false)
  const phoneEditedRef = useRef(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(""), 5000)
    return () => clearTimeout(timer)
  }, [error])
  const [paymentNotice, setPaymentNotice] = useState<{
    type: "cancelled" | "failed"
    title: string
    message: string
  } | null>(null)
  const [qrSession, setQrSession] = useState<{
    qrId: string
    imageUrl: string
    closeBy: number
    orderId: string
    amount: number
    currency: string
    keyId: string
    contact: string
    customerName: string
    email: string
    orderDetails: any
    status: "pending" | "checking" | "expired" | "failed"
    error?: string
  } | null>(null)
  const [qrSecondsLeft, setQrSecondsLeft] = useState(0)
  const [isMobileDevice, setIsMobileDevice] = useState(false)

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setIsMobileDevice(/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ""))
    }
  }, [])
  const [phoneTouched, setPhoneTouched] = useState(false)
  const [gstTouched, setGstTouched] = useState(false)
  const [saveInfo, setSaveInfo] = useState(false)
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [locationConfirmed, setLocationConfirmed] = useState(false)
  const [couponInput, setCouponInput] = useState("")
  const [appliedCoupon, setAppliedCoupon] = useState<{
    couponCode: string
    discountPercentage: number
  } | null>(null)
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState("")

  const sanitizedGst = sanitizeGstin(form.gstNumber)
  const gstError =
    gstTouched && sanitizedGst && !isValidGstin(sanitizedGst)
      ? "Please enter a valid 15-character GSTIN (e.g. 24ABCDE1234F1Z5)."
      : undefined

  // Delhivery Shipping Calculation State
  const [shippingCharge, setShippingCharge] = useState<number | null>(null)
  const [shippingLoading, setShippingLoading] = useState(false)
  const [shippingError, setShippingError] = useState<string | null>(null)
  const [shippingDetails, setShippingDetails] = useState<{
    chargeableWeightGrams?: number
    dimensions?: { length: number; width: number; height: number }
  } | null>(null)

  // CLASPO Wallet State
  const [walletBalance, setWalletBalance] = useState<number>(0)
  const [walletLoading, setWalletLoading] = useState<boolean>(false)
  const [useWallet, setUseWallet] = useState<boolean>(false)
  const [walletInputAmount, setWalletInputAmount] = useState<string>("")

  useEffect(() => {
    if (typeof window === "undefined") return
    const direct = new URLSearchParams(window.location.search).get("mode") === "direct"
    setIsDirectMode(direct)
    if (direct) {
      try {
        const raw = sessionStorage.getItem("claspo_direct_checkout")
        if (raw) {
          const parsed = JSON.parse(raw)
          if (parsed && typeof parsed === "object" && parsed.id) {
            setDirectItems([parsed as CartItem])
          }
        }
      } catch {}
    }
    setModeReady(true)
  }, [])

  const syncDirectItems = useCallback(async () => {
    const target = directItemsRef.current
    if (!target || target.length === 0) {
      setDirectPriceChanges([])
      setDirectPriceChangeConfirmed(true)
      return
    }
    setDirectSyncing(true)
    try {
      const res = await fetch("/api/cart/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: target.map((i) => ({
            id: i.id,
            productId: i.productId,
            price: i.price,
            quantity: i.quantity,
            selectedColor: i.selectedColor ?? null,
            selectedPack: i.selectedPack ?? null,
          })),
        }),
      })
      if (!res.ok) return
      const data = await res.json()
      if (!Array.isArray(data.items)) return

      const changes: CartPriceChange[] = []
      const updated: CartItem[] = target.map((existing, idx) => {
        const match = data.items[idx]
        if (!match) return existing
        if (match.priceChanged && match.found) {
          changes.push({
            id: match.id,
            productId: match.productId,
            name: match.name || existing.name,
            previousPrice: match.previousPrice,
            newPrice: match.newPrice,
          })
        }
        if (!match.found) {
          return { ...existing, inStock: false, stock: 0, unavailableReason: "deleted" }
        }
        return {
          ...existing,
          id: match.id,
          productId: match.productId,
          name: match.name,
          category: match.category,
          imageUrl: match.imageUrl || existing.imageUrl,
          regularPrice: match.regularPrice,
          discountPrice: match.discountPrice,
          price: match.price,
          gstRate: match.gstRate ?? existing.gstRate,
          stock: match.stock,
          inStock: match.available,
          selectedColor: match.selectedColor !== undefined ? match.selectedColor : existing.selectedColor,
          selectedPack: match.selectedPack !== undefined ? match.selectedPack : existing.selectedPack,
          unavailableReason: match.unavailableReason ?? null,
          quantity: match.stockAdjusted ? match.adjustedQuantity : existing.quantity,
        }
      })

      setDirectItems(updated)
      try {
        if (updated[0]) {
          sessionStorage.setItem("claspo_direct_checkout", JSON.stringify(updated[0]))
        }
      } catch {}
      if (changes.length > 0) {
        setDirectPriceChanges(changes)
        setDirectPriceChangeConfirmed(false)
      }
    } catch {
      // Keep existing direct item if offline
    } finally {
      setDirectSyncing(false)
    }
  }, [])

  const items = isDirectMode ? directItems : cartItems
  const { taxableSubtotal, totalGstAmount, subtotal } = useMemo(() => {
    const activeItems = items.filter((i) => i.inStock !== false)
    let taxable = 0
    let gst = 0
    let totalWithGst = 0
    for (const item of activeItems) {
      const calc = calculateOrderLineGst({
        unitSellingPrice: item.price,
        quantity: item.quantity,
        gstRate: item.gstRate ?? 0,
      })
      taxable += calc.taxableAmount
      gst += calc.gstAmount
      totalWithGst += calc.finalProductAmount
    }
    return {
      taxableSubtotal: Math.round(taxable * 100) / 100,
      totalGstAmount: Math.round(gst * 100) / 100,
      subtotal: Math.round(totalWithGst * 100) / 100,
    }
  }, [items])
  const syncing = isDirectMode ? directSyncing : cartSyncing
  const priceChanges = isDirectMode ? directPriceChanges : cartPriceChanges
  const hasUnavailableItems = isDirectMode
    ? directItems.some((i) => i.inStock === false || Boolean(i.unavailableReason))
    : cartHasUnavailableItems
  const priceChangeConfirmed = isDirectMode ? directPriceChangeConfirmed : cartPriceChangeConfirmed
  const confirmPriceChanges = useCallback(() => {
    if (isDirectMode) {
      setDirectPriceChangeConfirmed(true)
    } else {
      cartConfirmPriceChanges()
    }
  }, [cartConfirmPriceChanges, isDirectMode])
  const syncActiveCheckout = useCallback(async () => {
    if (isDirectMode) {
      await syncDirectItems()
    } else {
      await syncCart()
    }
  }, [isDirectMode, syncCart, syncDirectItems])

  // Redirect to login if not authenticated, otherwise sync latest prices/stock
  useEffect(() => {
    if (!modeReady) return
    if (status === "unauthenticated") {
      const callbackPath = getCurrentRequestedPath(
        isDirectMode ? "/checkout?mode=direct" : "/checkout"
      )
      router.push(
        buildLoginUrl(
          callbackPath,
          "Please log in to your CLASPO account to complete checkout."
        )
      )
    } else if (status === "authenticated") {
      void syncActiveCheckout()
    }
  }, [status, router, modeReady, isDirectMode, syncActiveCheckout])

  const userStorageScope = (session?.user as any)?.id || session?.user?.email?.toLowerCase() || null
  const savedInfoStorageKey = userStorageScope ? `claspo_saved_checkout_${userStorageScope}` : null

  // Load saved address or prefill from user session & prefill delivery pincode from Cart
  useEffect(() => {
    try {
      const savedPincode = sessionStorage.getItem("claspo_delivery_pincode") || localStorage.getItem("claspo_delivery_pincode") || ""
      const saved = savedInfoStorageKey ? localStorage.getItem(savedInfoStorageKey) : null
      // Clean up legacy unscoped saved checkout info so it never leaks across accounts
      if (localStorage.getItem("clientStore_savedInfo")) {
        localStorage.removeItem("clientStore_savedInfo")
      }
      if (saved) {
        const parsed = JSON.parse(saved)
        const savedPhone = sanitizePhoneDigits(String(parsed.phone || ""))
        setForm({
          ...parsed,
          phone: CHECKOUT_PHONE_REGEX.test(savedPhone) ? savedPhone : "",
          postalCode: parsed.postalCode || savedPincode,
        })
        const restoredSame =
          typeof parsed.billingSameAsShipping === "boolean"
            ? parsed.billingSameAsShipping
            : typeof parsed.sameAsBilling === "boolean"
              ? parsed.sameAsBilling
              : true
        setBillingSameAsShipping(restoredSame)
        setShippingForm({
          shippingAddress1: String(parsed.shippingAddress1 || parsed.address1 || ""),
          shippingAddress2: String(parsed.shippingAddress2 || parsed.address2 || ""),
          shippingCity: String(parsed.shippingCity || parsed.city || ""),
          shippingProvince: String(parsed.shippingProvince || parsed.province || ""),
          shippingPostalCode: String(parsed.shippingPostalCode || parsed.postalCode || savedPincode || ""),
        })
        if (
          typeof parsed.deliveryLatitude === "number" &&
          typeof parsed.deliveryLongitude === "number"
        ) {
          setDeliveryCoords({ lat: parsed.deliveryLatitude, lng: parsed.deliveryLongitude })
          setLocationConfirmed(true)
        }
        setSaveInfo(true)
      } else {
        const fullName = session?.user?.name || ""
        const parts = fullName.trim().split(/\s+/).filter(Boolean)
        setForm((prev) => ({
          ...prev,
          firstName: prev.firstName || parts[0] || "",
          lastName: prev.lastName || parts.slice(1).join(" ") || "",
          email: prev.email || session?.user?.email || "",
        }))
        if (savedPincode) {
          setShippingForm((prev) => ({
            ...prev,
            shippingPostalCode: prev.shippingPostalCode || savedPincode,
          }))
        }
      }
    } catch {}
  }, [session, savedInfoStorageKey])

  // Auto-fetch registered phone number and CLASPO Wallet balance from authenticated customer's profile
  useEffect(() => {
    if (status !== "authenticated") return
    let active = true
    fetch("/api/customer/profile", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || phoneEditedRef.current) return
        const profilePhone = sanitizePhoneDigits(String(data.phoneNumber || ""))
        if (!CHECKOUT_PHONE_REGEX.test(profilePhone)) return
        setForm((prev) => {
          if (phoneEditedRef.current || CHECKOUT_PHONE_REGEX.test(prev.phone)) {
            return prev
          }
          return { ...prev, phone: profilePhone }
        })
      })
      .catch(() => {})

    setWalletLoading(true)
    fetch("/api/wallet", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        const bal = Math.max(0, Math.round((Number(data.availableBalance) || 0) * 100) / 100)
        setWalletBalance(bal)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setWalletLoading(false)
      })

    fetch("/api/customer/addresses", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        const billingList: CustomerAddressRecord[] = Array.isArray(data.billing) ? data.billing : []
        const deliveryList: CustomerAddressRecord[] = Array.isArray(data.delivery) ? data.delivery : []
        setSavedBillingAddresses(billingList)
        setSavedDeliveryAddresses(deliveryList)

        const preferredBilling = billingList.find((a) => a.isDefault) || billingList[0]
        const preferredDelivery = deliveryList.find((a) => a.isDefault) || deliveryList[0]

        if (preferredDelivery) {
          const matchedDeliveryType = ADDRESS_TYPES.find((t) => t.toLowerCase() === preferredDelivery.label.toLowerCase()) || null
          if (matchedDeliveryType) setSelectedDeliveryType(matchedDeliveryType)
          setShippingForm((prev) => {
            if (prev.shippingAddress1.trim()) return prev
            return {
              shippingAddress1: preferredDelivery.addressLine1,
              shippingAddress2: preferredDelivery.addressLine2 || "",
              shippingCity: preferredDelivery.city,
              shippingProvince: preferredDelivery.state,
              shippingPostalCode: preferredDelivery.pincode,
            }
          })
          if (typeof preferredDelivery.latitude === "number" && typeof preferredDelivery.longitude === "number") {
            setDeliveryCoords({ lat: preferredDelivery.latitude, lng: preferredDelivery.longitude })
            setLocationConfirmed(true)
          }
        }

        if (preferredBilling) {
          const matchedType = ADDRESS_TYPES.find((t) => t.toLowerCase() === preferredBilling.label.toLowerCase()) || null
          if (matchedType) setSelectedBillingType(matchedType)
          setForm((prev) => {
            if (prev.address1.trim()) return prev
            return {
              ...prev,
              address1: preferredBilling.addressLine1,
              address2: preferredBilling.addressLine2 || "",
              city: preferredBilling.city,
              province: preferredBilling.state,
              postalCode: preferredBilling.pincode,
            }
          })
          if (!preferredDelivery) {
            setBillingSameAsShipping(false)
          } else if (preferredBilling.id !== preferredDelivery.id) {
            const billingSig = `${preferredBilling.addressLine1}|${preferredBilling.pincode}`.toLowerCase()
            const deliverySig = `${preferredDelivery.addressLine1}|${preferredDelivery.pincode}`.toLowerCase()
            if (billingSig !== deliverySig) {
              setBillingSameAsShipping(false)
            }
          }
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [status])

  const applySavedAddress = (addr: CustomerAddressRecord, isBilling: boolean) => {
    const matchedType = ADDRESS_TYPES.find((t) => t.toLowerCase() === addr.label.toLowerCase()) || "Other"
    if (isBilling) {
      setSelectedBillingType(matchedType)
      setForm((prev) => ({
        ...prev,
        address1: addr.addressLine1,
        address2: addr.addressLine2 || "",
        city: addr.city,
        province: addr.state,
        postalCode: addr.pincode,
      }))
      if (billingSameAsShipping && typeof addr.latitude === "number" && typeof addr.longitude === "number") {
        setDeliveryCoords({ lat: addr.latitude, lng: addr.longitude })
        setLocationConfirmed(true)
      }
      setAddressFeedback({ scope: "billing", type: "success", text: `Selected ${matchedType} billing address.` })
    } else {
      setSelectedDeliveryType(matchedType)
      setShippingForm({
        shippingAddress1: addr.addressLine1,
        shippingAddress2: addr.addressLine2 || "",
        shippingCity: addr.city,
        shippingProvince: addr.state,
        shippingPostalCode: addr.pincode,
      })
      if (typeof addr.latitude === "number" && typeof addr.longitude === "number") {
        setDeliveryCoords({ lat: addr.latitude, lng: addr.longitude })
        setLocationConfirmed(true)
      }
      setAddressFeedback({ scope: "delivery", type: "success", text: `Selected ${matchedType} delivery address.` })
    }
  }

  const saveCurrentAddressToSlot = async (isBilling: boolean, label: AddressType) => {
    if (status !== "authenticated") return
    const scope = isBilling ? "billing" : "delivery"
    const addressLine1 = (isBilling ? form.address1 : shippingForm.shippingAddress1).trim()
    const addressLine2 = (isBilling ? form.address2 : shippingForm.shippingAddress2).trim()
    const city = (isBilling ? form.city : shippingForm.shippingCity).trim()
    const state = (isBilling ? form.province : shippingForm.shippingProvince).trim()
    const pincode = (isBilling ? form.postalCode : shippingForm.shippingPostalCode).trim()
    const fullName = `${form.firstName} ${form.lastName}`.trim() || session?.user?.name || "Customer"

    if (addressLine1.length < 3 || city.length < 2 || state.length < 2 || !/^[1-9][0-9]{5}$/.test(pincode)) {
      setAddressFeedback({
        scope,
        type: "error",
        text: "Enter a valid PIN code, city, state, and street address before saving.",
      })
      return
    }

    const list = isBilling ? savedBillingAddresses : savedDeliveryAddresses
    const existing = list.find((a) => a.label.toLowerCase() === label.toLowerCase())

    setSavingAddressSlot(scope)
    setAddressFeedback(null)
    try {
      const res = await fetch("/api/customer/addresses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: existing?.id,
          label,
          isBilling,
          fullName,
          phoneNumber: form.phone,
          addressLine1,
          addressLine2,
          city,
          state,
          pincode,
          latitude: !isBilling ? deliveryCoords?.lat ?? null : null,
          longitude: !isBilling ? deliveryCoords?.lng ?? null : null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setAddressFeedback({ scope, type: "error", text: data.error || "Failed to save address." })
        return
      }
      if (Array.isArray(data.billing)) setSavedBillingAddresses(data.billing)
      if (Array.isArray(data.delivery)) setSavedDeliveryAddresses(data.delivery)
      if (isBilling) setSelectedBillingType(label)
      else setSelectedDeliveryType(label)
      setAddressFeedback({
        scope,
        type: "success",
        text: `${existing ? "Updated" : "Saved"} ${label} ${isBilling ? "billing" : "delivery"} address.`,
      })
    } catch {
      setAddressFeedback({ scope, type: "error", text: "Network error while saving address." })
    } finally {
      setSavingAddressSlot(null)
    }
  }

  // Keep billing address autofilled from shipping address whenever billingSameAsShipping is checked
  useEffect(() => {
    if (!billingSameAsShipping) return
    setForm((prev) => ({
      ...prev,
      address1: shippingForm.shippingAddress1,
      address2: shippingForm.shippingAddress2,
      city: shippingForm.shippingCity,
      province: shippingForm.shippingProvince,
      postalCode: shippingForm.shippingPostalCode,
    }))
  }, [
    billingSameAsShipping,
    shippingForm.shippingAddress1,
    shippingForm.shippingAddress2,
    shippingForm.shippingCity,
    shippingForm.shippingProvince,
    shippingForm.shippingPostalCode,
  ])

  const effectiveShippingPostalCode = shippingForm.shippingPostalCode.trim()

  // Auto-fill Shipping City & State from Shipping Postal Code (independent of shipping/DB)
  useEffect(() => {
    const cleanPin = shippingForm.shippingPostalCode.trim()
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) return

    let active = true
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(cleanPin)}`)
        if (!res.ok || !active) return
        const data = await res.json()
        const postOffice = Array.isArray(data) ? data[0]?.PostOffice?.[0] : null
        if (!postOffice || !active) return
        const resolvedCity = String(postOffice.District || postOffice.Block || "").trim()
        const resolvedState = String(postOffice.State || "").trim()
        if (resolvedCity || resolvedState) {
          setShippingForm((prev) => ({
            ...prev,
            shippingCity: resolvedCity || prev.shippingCity,
            shippingProvince: resolvedState || prev.shippingProvince,
          }))
        }
      } catch {
        // Non-blocking lookup
      }
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [shippingForm.shippingPostalCode])

  // Auto-fill Billing City & State when using a separate Billing Postal Code
  useEffect(() => {
    if (billingSameAsShipping) return
    const cleanPin = form.postalCode.trim()
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) return

    let active = true
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(cleanPin)}`)
        if (!res.ok || !active) return
        const data = await res.json()
        const postOffice = Array.isArray(data) ? data[0]?.PostOffice?.[0] : null
        if (!postOffice || !active) return
        const resolvedCity = String(postOffice.District || postOffice.Block || "").trim()
        const resolvedState = String(postOffice.State || "").trim()
        if (resolvedCity || resolvedState) {
          setForm((prev) => ({
            ...prev,
            city: resolvedCity || prev.city,
            province: resolvedState || prev.province,
          }))
        }
      } catch {
        // Non-blocking lookup
      }
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [billingSameAsShipping, form.postalCode])

  // Live Delhivery rate calculation when a valid 6-digit PIN code is present
  useEffect(() => {
    const cleanPin = effectiveShippingPostalCode
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      setShippingCharge(null)
      setShippingError(null)
      setShippingDetails(null)
      return
    }

    if (items.length === 0 || subtotal <= 0) {
      setShippingCharge(null)
      setShippingError(null)
      setShippingDetails(null)
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      setShippingLoading(true)
      setShippingError(null)

      try {
        const res = await fetch("/api/shipping/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pincode: cleanPin,
            couponCode: appliedCoupon?.couponCode,
            items: items.map((i) => ({
              productId: i.productId || i.id,
              handle: i.id,
              quantity: i.quantity,
              selectedPack: i.selectedPack
                ? { id: i.selectedPack.id, quantity: i.selectedPack.quantity, label: i.selectedPack.label }
                : null,
            })),
          }),
        })

        const data = await res.json()
        if (!active) return

        if (!res.ok || !data.success) {
          setShippingCharge(null)
          setShippingDetails(null)
          setShippingError(data.error || "Unable to calculate shipping charges. Please try again.")
        } else {
          setShippingCharge(data.shippingCharge)
          setShippingDetails({
            chargeableWeightGrams: data.chargeableWeightGrams,
            dimensions: data.dimensions,
          })
          setShippingError(null)
          if (data.city || data.state) {
            setShippingForm((prev) => ({
              ...prev,
              shippingCity: data.city || prev.shippingCity,
              shippingProvince: data.state || prev.shippingProvince,
            }))
          }
          try {
            sessionStorage.setItem("claspo_delivery_pincode", cleanPin)
            localStorage.setItem("claspo_delivery_pincode", cleanPin)
          } catch {}
        }
      } catch {
        if (!active) return
        setShippingCharge(null)
        setShippingDetails(null)
        setShippingError("Unable to calculate shipping charges. Please try again.")
      } finally {
        if (active) setShippingLoading(false)
      }
    }, 400)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [effectiveShippingPostalCode, items, subtotal, appliedCoupon?.couponCode])

  const setShipping = (field: keyof ShippingAddressForm) => (e: ChangeEvent<HTMLInputElement>) => {
    setShippingForm((prev) => ({ ...prev, [field]: e.target.value }))
  }



  const set = (field: keyof FormData) => (e: ChangeEvent<HTMLInputElement>) => {
    if (field === "phone") {
      phoneEditedRef.current = true
    }
    const value = field === "phone" ? sanitizePhoneDigits(e.target.value) : e.target.value
    setForm((f) => ({ ...f, [field]: value }))
  }

  const phoneError =
    form.phone.length > 0 && !CHECKOUT_PHONE_REGEX.test(form.phone)
      ? "Enter a valid 10-digit phone number (digits 0-9 only)."
      : phoneTouched && form.phone.length === 0
      ? "Phone number is required (10 digits)."
      : undefined

  const { discountAmount: couponDiscountAmount, discountedSubtotal } = useMemo(() => {
    if (!appliedCoupon) {
      return { discountAmount: 0, discountedSubtotal: subtotal }
    }
    return calculateCouponDiscount(subtotal, appliedCoupon.discountPercentage)
  }, [subtotal, appliedCoupon])

  const handleApplyCoupon = useCallback(async () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) {
      setCouponError("Please enter a coupon code.")
      return
    }
    setCouponLoading(true)
    setCouponError("")
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ couponCode: code, subtotal }),
      })
      const data = await res.json()
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null)
        setCouponError(data.error || "Invalid coupon code.")
      } else {
        setAppliedCoupon({
          couponCode: data.couponCode,
          discountPercentage: data.discountPercentage,
        })
        setCouponInput(data.couponCode)
        setCouponError("")
      }
    } catch {
      setCouponError("Unable to validate coupon right now. Please try again.")
    } finally {
      setCouponLoading(false)
    }
  }, [couponInput, subtotal])

  const handleRemoveCoupon = useCallback(() => {
    setAppliedCoupon(null)
    setCouponInput("")
    setCouponError("")
  }, [])

  const grossTotal = Math.round((discountedSubtotal + (shippingCharge ?? 0)) * 100) / 100
  const maxApplicableWallet = Math.max(0, Math.min(walletBalance, grossTotal))
  const parsedWalletInput = walletInputAmount.trim() === "" ? maxApplicableWallet : Number(walletInputAmount)
  const walletApplied =
    useWallet && walletBalance > 0
      ? Math.max(0, Math.min(Number.isFinite(parsedWalletInput) ? parsedWalletInput : maxApplicableWallet, maxApplicableWallet))
      : 0
  const cleanWalletApplied = Math.round(walletApplied * 100) / 100
  const payableTotal = Math.max(0, Math.round((grossTotal - cleanWalletApplied) * 100) / 100)

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      if (items.length === 0 || isSubmitting.current || syncing || hasUnavailableItems || !priceChangeConfirmed) return

      isSubmitting.current = true
      setLoading(true)
      setError("")
      setPaymentNotice(null)

      try {
        const parsedShipping = shippingAddressSchema.safeParse(shippingForm)
        if (!parsedShipping.success) {
          setError(parsedShipping.error.issues[0]?.message ?? "Please check your shipping address details.")
          setLoading(false)
          isSubmitting.current = false
          return
        }
        const validatedShipping = parsedShipping.data

        const effectiveBillingInput = billingSameAsShipping
          ? {
              ...form,
              address1: validatedShipping.shippingAddress1,
              address2: validatedShipping.shippingAddress2,
              city: validatedShipping.shippingCity,
              province: validatedShipping.shippingProvince,
              postalCode: validatedShipping.shippingPostalCode,
            }
          : form

        const parsed = checkoutSchema.safeParse(effectiveBillingInput)
        if (!parsed.success) {
          setPhoneTouched(true)
          setGstTouched(true)
          setError(parsed.error.issues[0]?.message ?? "Please check your details.")
          setLoading(false)
          isSubmitting.current = false
          return
        }

        const details = parsed.data

        if (savedInfoStorageKey) {
          if (saveInfo) {
            localStorage.setItem(
              savedInfoStorageKey,
              JSON.stringify({
                ...details,
                billingSameAsShipping,
                ...validatedShipping,
                deliveryLatitude: deliveryCoords?.lat ?? null,
                deliveryLongitude: deliveryCoords?.lng ?? null,
              })
            )
          } else {
            localStorage.removeItem(savedInfoStorageKey)
          }
        }

        if (shippingLoading) {
          setError("Please wait while Delhivery shipping charges are calculated.")
          setLoading(false)
          isSubmitting.current = false
          return
        }

        if (shippingCharge === null || shippingError) {
          setError(shippingError || "Please enter a valid serviceable 6-digit delivery PIN code to calculate shipping.")
          setLoading(false)
          isSubmitting.current = false
          return
        }

        const fullBillingAddress = [
          details.address1,
          details.address2,
          details.city,
          details.province,
          details.postalCode,
          "India",
        ]
          .filter(Boolean)
          .join(", ")

        const fullShippingAddress = [
          validatedShipping.shippingAddress1,
          validatedShipping.shippingAddress2,
          validatedShipping.shippingCity,
          validatedShipping.shippingProvince,
          validatedShipping.shippingPostalCode,
          "India",
        ]
          .filter(Boolean)
          .join(", ")

        const expectedTotal = payableTotal

        const res = await fetch("/api/razorpay/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            checkoutSource: isDirectMode ? "direct" : "cart",
            useWallet,
            walletAmountRequested: cleanWalletApplied,
            couponCode: appliedCoupon?.couponCode,
            customerName: `${details.firstName} ${details.lastName}`,
            email: details.email,
            deliveryPincode: validatedShipping.shippingPostalCode,
            deliveryLatitude: deliveryCoords?.lat ?? null,
            deliveryLongitude: deliveryCoords?.lng ?? null,
            billingAddress: fullBillingAddress,
            shippingAddress: fullShippingAddress,
            customerGstin: details.gstNumber || undefined,
            phoneNumber: details.phone,
            expectedTotal,
            // Send product IDs/handles + quantities so the server resolves
            // live prices, dimensions, and stock from Google Sheets.
            items: items.map((i) => ({
              handle: i.id,
              productId: i.productId,
              name: i.name,
              quantity: i.quantity,
              selectedColor: i.selectedColor ?? null,
              selectedPack: i.selectedPack
                ? { id: i.selectedPack.id, quantity: i.selectedPack.quantity, label: i.selectedPack.label }
                : null,
            })),
          }),
        })
        const rawCreateText = await res.text()
        let data: any = {}
        try {
          data = JSON.parse(rawCreateText)
        } catch {
          throw new Error("Payment service returned an invalid response. Please try again.")
        }
        if (res.status === 409 && data.code === "PRICE_CHANGED") {
          await syncActiveCheckout()
          throw new Error(data.error || "Prices or wallet balance have changed. Please review your updated total.")
        }
        if (!res.ok) throw new Error(data.error || "Failed to initialize checkout")

        if (data.paidByWallet) {
          setConfirmingOrder(true)
          if (data.invoiceToken) {
            sessionStorage.setItem("invoice_token", data.invoiceToken)
          }
          await new Promise((resolve) => setTimeout(resolve, 1800))
          if (isDirectMode) {
            try {
              sessionStorage.removeItem("claspo_direct_checkout")
            } catch {}
            window.location.href = `/order-confirmed?payment_id=${data.paymentId}&mode=direct`
          } else {
            clearCart()
            window.location.href = `/order-confirmed?payment_id=${data.paymentId}`
          }
          return
        }

        const isLoaded = await loadRazorpayScript()
        if (!isLoaded) {
          throw new Error("Unable to load Razorpay payment gateway. Please check your internet connection.")
        }

        let pollTimer: number | null = null
        let finalized = false

        const stopPolling = () => {
          if (pollTimer !== null) {
            window.clearInterval(pollTimer)
            pollTimer = null
          }
        }

        const finalizePaidOrder = async (
          rzpOrderId: string,
          rzpPaymentId: string,
          rzpSignature?: string
        ) => {
          if (finalized) return
          finalized = true
          stopPolling()
          try {
            setLoading(true)
            setConfirmingOrder(true)
            const verifyPayload = JSON.stringify({
              razorpay_order_id: rzpOrderId,
              razorpay_payment_id: rzpPaymentId,
              ...(rzpSignature ? { razorpay_signature: rzpSignature } : {}),
              orderDetails: data.orderDetails,
            })

            const [firstRes] = await Promise.all([
              fetch("/api/razorpay/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: verifyPayload,
              }),
              new Promise((resolve) => setTimeout(resolve, 1800)),
            ])

            let verifyRes = firstRes
            if (verifyRes.status === 409 || verifyRes.status === 502) {
              await new Promise((resolve) => setTimeout(resolve, 2000))
              verifyRes = await fetch("/api/razorpay/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: verifyPayload,
              })
            }

            const verifyData = await verifyRes.json()
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || "Payment verification failed. Please contact support.")
            }

            if (verifyData.invoiceToken) {
              sessionStorage.setItem("invoice_token", verifyData.invoiceToken)
            }
            if (isDirectMode) {
              try {
                sessionStorage.removeItem("claspo_direct_checkout")
              } catch {}
              window.location.href = `/order-confirmed?payment_id=${rzpPaymentId}&mode=direct`
            } else {
              clearCart()
              window.location.href = `/order-confirmed?payment_id=${rzpPaymentId}`
            }
          } catch (vErr: any) {
            finalized = false
            setConfirmingOrder(false)
            const errMsg = vErr.message || "Payment verification failed."
            setError(errMsg)
            setPaymentNotice({
              type: "failed",
              title: "Order Confirmation Issue",
              message: errMsg,
            })
            window.scrollTo({ top: 0, behavior: "smooth" })
            setLoading(false)
            isSubmitting.current = false
          }
        }

        const checkOrderPaid = async (): Promise<string | null> => {
          try {
            const res = await fetch(
              `/api/razorpay/check-order?orderId=${encodeURIComponent(data.orderId)}`,
              { cache: "no-store" }
            )
            if (!res.ok) return null
            const statusData = await res.json()
            return statusData?.paid && statusData?.paymentId ? String(statusData.paymentId) : null
          } catch {
            return null
          }
        }

        const options: RazorpayOptions = {
          key: data.keyId,
          amount: data.amount,
          currency: data.currency || "INR",
          name: "CLASPO",
          description: "Smart Home Solutions Order",
          order_id: data.orderId,
          prefill: {
            name: `${details.firstName} ${details.lastName}`,
            email: details.email,
            contact: details.phone || "",
          },
          theme: {
            color: "#d40027",
          },
          handler: async function (response: RazorpayResponse) {
            await finalizePaidOrder(
              response.razorpay_order_id,
              response.razorpay_payment_id,
              response.razorpay_signature
            )
          },
          modal: {
            ondismiss: async function () {
              stopPolling()
              const capturedPaymentId = await checkOrderPaid()
              if (capturedPaymentId) {
                await finalizePaidOrder(data.orderId, capturedPaymentId)
                return
              }
              setLoading(false)
              isSubmitting.current = false
              setPaymentNotice({
                type: "cancelled",
                title: "Payment Cancelled",
                message:
                  "You closed the payment window before completing payment. No amount was deducted, and your cart & delivery details are saved so you can retry whenever you're ready.",
              })
              fetch("/api/activity", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  activityType: "PAYMENT_CANCELLED",
                  description: `Customer cancelled Razorpay checkout for order ${data.orderId}`,
                }),
              }).catch(() => {})
            },
          },
        }

        const rzp = new window.Razorpay(options)
        rzp.on("payment.failed", async function (failResp: any) {
          stopPolling()
          const capturedPaymentId = await checkOrderPaid()
          if (capturedPaymentId) {
            await finalizePaidOrder(data.orderId, capturedPaymentId)
            return
          }
          const reason = failResp?.error?.description || "Payment failed. Please try another payment method."
          setError(reason)
          setPaymentNotice({
            type: "failed",
            title: "Payment Not Completed",
            message: `${reason} No order was placed and no stock or wallet balance was deducted. Please retry with UPI, card, or another method.`,
          })
          fetch("/api/activity", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              activityType: "PAYMENT_FAILED",
              description: `Razorpay payment failed (${data.orderId}): ${reason}`,
            }),
          }).catch(() => {})
          setLoading(false)
          isSubmitting.current = false
        })

        // Poll Razorpay order status while modal is open so UPI QR expiry/delay still redirects on capture
        pollTimer = window.setInterval(async () => {
          if (finalized) {
            stopPolling()
            return
          }
          const capturedPaymentId = await checkOrderPaid()
          if (capturedPaymentId) {
            try {
              ;(rzp as any).close?.()
            } catch {}
            await finalizePaidOrder(data.orderId, capturedPaymentId)
          }
        }, 4000)

        rzp.open()
      } catch (err: any) {
        const msg = err.message || "Something went wrong. Please try again."
        setError(msg)
        setPaymentNotice({
          type: "failed",
          title: "Payment Initialization Failed",
          message: msg,
        })
        setLoading(false)
        isSubmitting.current = false
      }
    },
    [items, form, clearCart, saveInfo, syncing, hasUnavailableItems, priceChangeConfirmed, payableTotal, useWallet, cleanWalletApplied, syncActiveCheckout, shippingCharge, shippingLoading, shippingError, isDirectMode, savedInfoStorageKey]
  )

  const checkQrPaymentStatus = useCallback(
    async (manual = false) => {
      if (!qrSession) return
      if (manual) {
        setQrSession((prev) => (prev ? { ...prev, status: "checking", error: undefined } : null))
      }
      try {
        const res = await fetch("/api/razorpay/qr-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qrId: qrSession.qrId,
            razorpayOrderId: qrSession.orderId,
            orderDetails: qrSession.orderDetails,
          }),
        })
        const rawText = await res.text()
        let data: any = {}
        try {
          data = JSON.parse(rawText)
        } catch {
          if (manual) {
            setQrSession((prev) =>
              prev ? { ...prev, status: "pending", error: "Unable to check payment status right now." } : null
            )
          }
          return
        }

        if (data.status === "paid" && data.paymentId) {
          setQrSession(null)
          setConfirmingOrder(true)
          if (data.invoiceToken) {
            sessionStorage.setItem("invoice_token", data.invoiceToken)
          }
          if (isDirectMode) {
            try {
              sessionStorage.removeItem("claspo_direct_checkout")
            } catch {}
            window.location.href = `/order-confirmed?payment_id=${data.paymentId}&mode=direct`
          } else {
            clearCart()
            window.location.href = `/order-confirmed?payment_id=${data.paymentId}`
          }
          return
        }

        if (data.status === "failed") {
          setQrSession((prev) =>
            prev
              ? {
                  ...prev,
                  status: "failed",
                  error: data.error || "UPI payment failed. Please try again.",
                }
              : null
          )
          return
        }

        if (data.status === "expired") {
          setQrSession((prev) =>
            prev
              ? {
                  ...prev,
                  status: "expired",
                  error: data.error || "QR code expired. Please generate a new QR code.",
                }
              : null
          )
          return
        }

        if (manual) {
          setQrSession((prev) =>
            prev
              ? {
                  ...prev,
                  status: "pending",
                  error: "Payment not received yet. If you just paid, please wait a few seconds.",
                }
              : null
          )
        }
      } catch {
        if (manual) {
          setQrSession((prev) =>
            prev
              ? { ...prev, status: "pending", error: "Network error checking payment status." }
              : null
          )
        }
      }
    },
    [qrSession, isDirectMode, clearCart]
  )

  // Countdown timer & automatic 3-second polling for active UPI QR session
  useEffect(() => {
    if (!qrSession) return
    const updateRemaining = () => {
      const left = Math.max(0, qrSession.closeBy - Math.floor(Date.now() / 1000))
      setQrSecondsLeft(left)
      if (left === 0 && qrSession.status === "pending") {
        setQrSession((prev) =>
          prev
            ? {
                ...prev,
                status: "expired",
                error: "This UPI QR code has expired. Please generate a new QR code to pay.",
              }
            : null
        )
      }
    }
    updateRemaining()
    const tick = setInterval(updateRemaining, 1000)
    return () => clearInterval(tick)
  }, [qrSession?.qrId, qrSession?.closeBy, qrSession?.status])

  useEffect(() => {
    if (!qrSession || qrSession.status !== "pending") return
    const poll = setInterval(() => {
      checkQrPaymentStatus(false)
    }, 3500)
    const handleReturn = () => {
      if (document.visibilityState === "visible") {
        checkQrPaymentStatus(false)
      }
    }
    window.addEventListener("focus", handleReturn)
    document.addEventListener("visibilitychange", handleReturn)
    return () => {
      clearInterval(poll)
      window.removeEventListener("focus", handleReturn)
      document.removeEventListener("visibilitychange", handleReturn)
    }
  }, [qrSession?.qrId, qrSession?.status, checkQrPaymentStatus])

  const openMobileUpiApp = async (overrideSession?: typeof qrSession) => {
    const active = overrideSession || qrSession
    if (!active) return
    const loaded = await loadRazorpayScript()
    if (!loaded) {
      setQrSession((prev) =>
        prev
          ? {
              ...prev,
              error: "Unable to load UPI app selector. You can scan the QR code below to pay.",
            }
          : null
      )
      return
    }
    const options: RazorpayOptions = {
      key: active.keyId,
      amount: active.amount,
      currency: active.currency || "INR",
      name: "CLASPO",
      description: `Order ${active.orderId}`,
      order_id: active.orderId,
      prefill: {
        name: active.customerName,
        email: active.email,
        contact: active.contact,
      },
      theme: { color: "#d40027" },
      config: {
        display: {
          blocks: {
            upi: {
              name: "Pay via UPI App",
              instruments: [{ method: "upi", flows: ["intent", "qr"] }],
            },
          },
          sequence: ["block.upi"],
          preferences: { show_default_blocks: false },
        },
      },
      handler: async (response: RazorpayResponse) => {
        try {
          setConfirmingOrder(true)
          const rawVerifyRes = await fetch("/api/razorpay/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderDetails: active.orderDetails,
            }),
          })
          const rawText = await rawVerifyRes.text()
          let verifyData: any = {}
          try {
            verifyData = JSON.parse(rawText)
          } catch {
            throw new Error("Unable to parse payment verification response.")
          }
          if (!rawVerifyRes.ok || !verifyData.success) {
            throw new Error(verifyData.error || "Payment verification failed.")
          }
          setQrSession(null)
          if (verifyData.invoiceToken) {
            sessionStorage.setItem("invoice_token", verifyData.invoiceToken)
          }
          if (isDirectMode) {
            try {
              sessionStorage.removeItem("claspo_direct_checkout")
            } catch {}
            window.location.href = `/order-confirmed?payment_id=${response.razorpay_payment_id}&mode=direct`
          } else {
            clearCart()
            window.location.href = `/order-confirmed?payment_id=${response.razorpay_payment_id}`
          }
        } catch (err: any) {
          setConfirmingOrder(false)
          setQrSession((prev) =>
            prev ? { ...prev, status: "failed", error: err?.message || "Payment verification failed." } : null
          )
        }
      },
      modal: {
        ondismiss: () => {
          checkQrPaymentStatus(false)
        },
      },
    }
    try {
      const rzp = new window.Razorpay(options)
      rzp.on("payment.failed", (failResp: any) => {
        const reason = failResp?.error?.description || "UPI payment failed. Please retry."
        setQrSession((prev) => (prev ? { ...prev, status: "failed", error: reason } : null))
        fetch("/api/activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            activityType: "PAYMENT_FAILED",
            description: `Razorpay UPI Intent failed (${active.orderId}): ${reason}`,
          }),
        }).catch(() => {})
      })
      rzp.open()
    } catch {
      setQrSession((prev) =>
        prev
          ? {
              ...prev,
              error: "Browser blocked UPI app launch. Please scan the QR code or tap Open UPI App.",
            }
          : null
      )
    }
  }

  if (confirmingOrder) {
    return (
      <div
        className="checkout-page"
        style={{
          minHeight: "82vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "40px 20px",
          background: "#FAFAFA",
        }}
      >
        <div
          style={{
            maxWidth: 520,
            width: "100%",
            background: "#FFFFFF",
            borderRadius: 20,
            border: "1px solid #E5E7EB",
            boxShadow: "0 14px 40px rgba(0, 0, 0, 0.06)",
            padding: "40px 32px",
            textAlign: "center",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
            <ClaspoLoader size={190} />
          </div>

          <div
            style={{
              display: "inline-block",
              background: "#FFF5EE",
              color: "#d40027",
              border: "1px solid #f5c2c7",
              fontSize: 11.5,
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              padding: "5px 14px",
              borderRadius: 9999,
              marginBottom: 14,
            }}
          >
            Payment Received • Finalizing Order
          </div>

          <h1
            style={{
              fontSize: 24,
              fontWeight: 900,
              color: "#17191C",
              margin: "0 0 12px",
              letterSpacing: "-0.02em",
            }}
          >
            Please Do Not Leave This Page
          </h1>

          <p
            style={{
              fontSize: 14.5,
              color: "#4B5563",
              lineHeight: 1.65,
              margin: "0 0 22px",
            }}
          >
            Thank you for shopping with <strong>CLASPO</strong>! We are securely verifying your payment,
            confirming your order, and preparing your GST tax invoice. Please do not close, refresh, or
            navigate away from this window.
          </p>

          <div
            style={{
              background: "#FFF9F5",
              border: "1px solid #f5c2c7",
              borderRadius: 10,
              padding: "12px 16px",
              fontSize: 13,
              fontWeight: 600,
              color: "#ac081b",
            }}
          >
            Redirecting you to your order confirmation &amp; invoice shortly…
          </div>
        </div>
      </div>
    )
  }

  if (status === "loading" || !modeReady) {
    return <ClaspoLoader fullScreen message="Loading checkout…" />
  }

  if (status === "unauthenticated") {
    return null
  }

  if (items.length === 0) {
    return (
      <div className="checkout-page">
        <div className="W" style={{ textAlign: "center" }}>
          <p style={{ color: "var(--text2)", marginBottom: 16 }}>
            {isDirectMode ? "No product selected for direct checkout." : "Your cart is empty."}
          </p>
          <Link href="/products" className="btn bp">
            Browse Products
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="checkout-page">
      <div className="W">
        <div style={{ marginBottom: 20 }}>
          <BackButton fallbackRoute={isDirectMode && items[0]?.id ? `/products/${items[0].id}` : "/cart"} />
        </div>

        <div style={{ marginBottom: 48 }}>
          <div className="lbl" style={{ marginBottom: 16 }}>SECURE CHECKOUT</div>
          <h1 className="D3">Complete Your Order</h1>
        </div>

        {paymentNotice && (
          <div
            role="status"
            style={{
              marginBottom: 24,
              padding: "16px 20px",
              borderRadius: 12,
              background: paymentNotice.type === "cancelled" ? "#fff8f8" : "#FEF2F2",
              border: `1.5px solid ${paymentNotice.type === "cancelled" ? "#f5c2c7" : "#FCA5A5"}`,
              color: paymentNotice.type === "cancelled" ? "#ac081b" : "#991B1B",
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 4 }}>
                {paymentNotice.title}
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
                {paymentNotice.message}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPaymentNotice(null)}
              aria-label="Dismiss notice"
              style={{
                background: "transparent",
                border: "none",
                color: "inherit",
                fontSize: 18,
                fontWeight: 700,
                cursor: "pointer",
                lineHeight: 1,
                padding: "2px 6px",
              }}
            >
              ×
            </button>
          </div>
        )}

        {priceChanges.length > 0 && !priceChangeConfirmed && (
          <div
            role="alert"
            style={{
              marginBottom: 24,
              padding: "16px 20px",
              borderRadius: 12,
              background: "#fff4f5",
              border: "1.5px solid #d40027",
              color: "#17191C",
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 15, color: "#ac081b", marginBottom: 6 }}>
              Prices Updated Since Adding to Cart
            </div>
            <ul style={{ margin: "0 0 12px 18px", padding: 0, fontSize: 14, lineHeight: 1.6 }}>
              {priceChanges.map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong>: updated from {formatPrice(c.previousPrice)} to{" "}
                  <strong style={{ color: "#d40027" }}>{formatPrice(c.newPrice)}</strong>.
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={confirmPriceChanges}
              style={{
                padding: "9px 18px",
                borderRadius: 8,
                border: "none",
                background: "#d40027",
                color: "#FFFFFF",
                fontSize: 13.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Confirm Updated Total ({formatPrice(subtotal + (shippingCharge ?? 0))})
            </button>
          </div>
        )}

        {hasUnavailableItems && (
          <div
            role="alert"
            style={{
              marginBottom: 24,
              padding: "14px 18px",
              borderRadius: 10,
              background: "#FEF2F2",
              border: "1px solid #FCA5A5",
              color: "#DC2626",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {isDirectMode
              ? "This product or selected pack is currently unavailable or out of stock. Please return to the product page."
              : "Some items in your cart are unavailable or out of stock. Please return to your cart to remove them before paying."}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="checkout-layout" style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 64, alignItems: "start" }}>

            {/* ── Details form ─────────────────────────────────────────── */}
            <div>
              <h2 style={{ fontFamily: "var(--font-sora)", fontSize: 20, fontWeight: 700, marginBottom: 28 }}>
                Your Details
              </h2>

              <div className="fields-2col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
                <Field label="First Name" placeholder="John" value={form.firstName} onChange={set("firstName")} required maxLength={50} />
                <Field label="Last Name" placeholder="Smith" value={form.lastName} onChange={set("lastName")} required maxLength={50} />
              </div>

              <div className="fields-2col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
                <Field label="Email Address" type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} required maxLength={254} />
                <Field
                  label="Phone Number"
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  title="Please enter a 10-digit phone number"
                  placeholder="1234567890"
                  value={form.phone}
                  onChange={set("phone")}
                  onBlur={() => setPhoneTouched(true)}
                  error={phoneError}
                  required
                  maxLength={10}
                />
              </div>

              <div style={{ marginTop: 8, marginBottom: 14, paddingBottom: 8, borderBottom: "1px solid var(--border)" }}>
                <span style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text)" }}>
                  Shipping Address
                </span>
              </div>

              {status === "authenticated" && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 8 }}>
                    {ADDRESS_TYPES.map((type) => {
                      const saved = savedDeliveryAddresses.find((a) => a.label.toLowerCase() === type.toLowerCase())
                      const isSelected = selectedDeliveryType === type
                      return (
                        <button
                          key={`delivery-slot-${type}`}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedDeliveryType(null)
                              setAddressFeedback((prev) => (prev?.scope === "delivery" ? null : prev))
                              return
                            }
                            if (saved) {
                              applySavedAddress(saved, false)
                            } else {
                              setSelectedDeliveryType(type)
                              setAddressFeedback({
                                scope: "delivery",
                                type: "success",
                                text: `Enter delivery details below and click Save as ${type}.`,
                              })
                            }
                          }}
                          style={{
                            padding: "7px 12px",
                            borderRadius: 8,
                            border: isSelected ? "1.5px solid #d40027" : "1px solid var(--border)",
                            background: isSelected ? "#FEF2F2" : "#FFFFFF",
                            color: isSelected ? "#d40027" : "var(--text)",
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span>{saved ? type : `+ Add ${type}`}</span>
                          {isSelected && <span style={{ fontSize: 11, fontWeight: 800 }}>• Selected</span>}
                        </button>
                      )
                    })}

                    <button
                      type="button"
                      disabled={savingAddressSlot === "delivery"}
                      onClick={() => saveCurrentAddressToSlot(false, selectedDeliveryType || "Home")}
                      style={{
                        marginLeft: "auto",
                        padding: "7px 12px",
                        borderRadius: 8,
                        border: "1px solid #111827",
                        background: "#111827",
                        color: "#FFFFFF",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: savingAddressSlot === "delivery" ? "not-allowed" : "pointer",
                      }}
                    >
                      {savingAddressSlot === "delivery"
                        ? "Saving…"
                        : `Save as ${selectedDeliveryType || "Home"}`}
                    </button>
                  </div>
                  {addressFeedback?.scope === "delivery" && (
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: addressFeedback.type === "error" ? "#DC2626" : "#15803D",
                      }}
                    >
                      {addressFeedback.text}
                    </div>
                  )}
                </div>
              )}

              <div className="fields-3col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 18, marginBottom: 18 }}>
                <div>
                  <Field
                    label="Shipping Postal Code"
                    placeholder="380008"
                    value={shippingForm.shippingPostalCode}
                    onChange={setShipping("shippingPostalCode")}
                    inputMode="numeric"
                    maxLength={6}
                    required
                  />
                  {shippingLoading && /^[1-9][0-9]{5}$/.test(shippingForm.shippingPostalCode.trim()) && (
                    <div style={{ fontSize: 11.5, color: "#6B7280", marginTop: 4 }}>
                      Detecting city &amp; state…
                    </div>
                  )}
                </div>
                <Field
                  label="Shipping City"
                  placeholder="Ahmedabad"
                  value={shippingForm.shippingCity}
                  onChange={setShipping("shippingCity")}
                  required
                  maxLength={100}
                />
                <Field
                  label="Shipping State / Province"
                  placeholder="Gujarat"
                  value={shippingForm.shippingProvince}
                  onChange={setShipping("shippingProvince")}
                  required
                  maxLength={100}
                />
              </div>

              <div className="fields-2col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 20 }}>
                <Field
                  label="House / Flat No., Building Name"
                  placeholder="e.g. B-204, Shanti Niketan Residency"
                  value={shippingForm.shippingAddress1}
                  onChange={setShipping("shippingAddress1")}
                  required
                  maxLength={200}
                />
                <Field
                  label="Street, Area, Landmark"
                  placeholder="e.g. Maninagar Cross Road, Near Railway Station"
                  value={shippingForm.shippingAddress2}
                  onChange={setShipping("shippingAddress2")}
                  maxLength={200}
                />
              </div>

              <GoogleMapsAddressPicker
                apiKey={mapsApiKey}
                addressQuery={[
                  shippingForm.shippingAddress2.trim(),
                  /^[1-9][0-9]{5}$/.test(shippingForm.shippingPostalCode.trim())
                    ? shippingForm.shippingPostalCode.trim()
                    : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
                initialLat={deliveryCoords?.lat ?? null}
                initialLng={deliveryCoords?.lng ?? null}
                confirmed={locationConfirmed}
                onAddressResolved={(resolved: ResolvedMapAddress) => {
                  setDeliveryCoords({ lat: resolved.lat, lng: resolved.lng })
                  setLocationConfirmed(false)
                  setShippingForm((prev) => ({
                    shippingAddress1: prev.shippingAddress1,
                    shippingAddress2: resolved.addressLine || prev.shippingAddress2,
                    shippingCity: resolved.city || prev.shippingCity,
                    shippingProvince: resolved.state || prev.shippingProvince,
                    shippingPostalCode: resolved.postalCode,
                  }))
                }}
                onConfirmLocation={(coords) => {
                  setDeliveryCoords({ lat: coords.lat, lng: coords.lng })
                  setLocationConfirmed(true)
                }}
              />

              <div style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 10, border: "1px solid var(--border)", backgroundColor: "var(--surface2, #F9FAFB)" }}>
                <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={billingSameAsShipping}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setBillingSameAsShipping(checked)
                      if (checked) {
                        setForm((prev) => ({
                          ...prev,
                          address1: shippingForm.shippingAddress1,
                          address2: shippingForm.shippingAddress2,
                          city: shippingForm.shippingCity,
                          province: shippingForm.shippingProvince,
                          postalCode: shippingForm.shippingPostalCode,
                        }))
                      }
                    }}
                    style={{ accentColor: "var(--acc)", width: 16, height: 16 }}
                  />
                  <span style={{ fontSize: 14, color: "var(--text)", fontWeight: 600 }}>
                    Billing address is the same as shipping address
                  </span>
                </label>
              </div>

              <div style={{ marginBottom: 14, paddingBottom: 8, borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text)" }}>
                  Billing Address
                </span>
                {billingSameAsShipping && (
                  <span style={{ fontSize: 12, color: "var(--text2)", fontWeight: 500 }}>
                    Autofilled from shipping address
                  </span>
                )}
              </div>

              {status === "authenticated" && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 8 }}>
                    {ADDRESS_TYPES.map((type) => {
                      const saved = savedBillingAddresses.find((a) => a.label.toLowerCase() === type.toLowerCase())
                      const isSelected = selectedBillingType === type
                      return (
                        <button
                          key={`billing-slot-${type}`}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedBillingType(null)
                              setAddressFeedback((prev) => (prev?.scope === "billing" ? null : prev))
                              return
                            }
                            if (billingSameAsShipping) {
                              setBillingSameAsShipping(false)
                            }
                            if (saved) {
                              applySavedAddress(saved, true)
                            } else {
                              setSelectedBillingType(type)
                              setAddressFeedback({
                                scope: "billing",
                                type: "success",
                                text: `Enter details below and click Save as ${type} Billing.`,
                              })
                            }
                          }}
                          style={{
                            padding: "7px 12px",
                            borderRadius: 8,
                            border: isSelected ? "1.5px solid #d40027" : "1px solid var(--border)",
                            background: isSelected ? "#FEF2F2" : "#FFFFFF",
                            color: isSelected ? "#d40027" : "var(--text)",
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span>{saved ? type : `+ Add ${type}`}</span>
                          {isSelected && <span style={{ fontSize: 11, fontWeight: 800 }}>• Selected</span>}
                        </button>
                      )
                    })}

                    <button
                      type="button"
                      disabled={savingAddressSlot === "billing"}
                      onClick={() => saveCurrentAddressToSlot(true, selectedBillingType || "Home")}
                      style={{
                        marginLeft: "auto",
                        padding: "7px 12px",
                        borderRadius: 8,
                        border: "1px solid #111827",
                        background: "#111827",
                        color: "#FFFFFF",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: savingAddressSlot === "billing" ? "not-allowed" : "pointer",
                      }}
                    >
                      {savingAddressSlot === "billing"
                        ? "Saving…"
                        : `Save as ${selectedBillingType || "Home"}`}
                    </button>
                  </div>
                  {addressFeedback?.scope === "billing" && (
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: addressFeedback.type === "error" ? "#DC2626" : "#15803D",
                      }}
                    >
                      {addressFeedback.text}
                    </div>
                  )}
                </div>
              )}

              <div className="fields-3col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 18, marginBottom: 18 }}>
                <Field
                  label="Billing Postal Code"
                  placeholder="380008"
                  value={billingSameAsShipping ? shippingForm.shippingPostalCode : form.postalCode}
                  onChange={set("postalCode")}
                  inputMode="numeric"
                  maxLength={6}
                  required={!billingSameAsShipping}
                  disabled={billingSameAsShipping}
                />
                <Field
                  label="Billing City"
                  placeholder="Ahmedabad"
                  value={billingSameAsShipping ? shippingForm.shippingCity : form.city}
                  onChange={set("city")}
                  required={!billingSameAsShipping}
                  disabled={billingSameAsShipping}
                  maxLength={100}
                />
                <Field
                  label="Billing State / Province"
                  placeholder="Gujarat"
                  value={billingSameAsShipping ? shippingForm.shippingProvince : form.province}
                  onChange={set("province")}
                  required={!billingSameAsShipping}
                  disabled={billingSameAsShipping}
                  maxLength={100}
                />
              </div>

              <div className="fields-2col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
                <Field
                  label="House / Flat No., Building Name"
                  placeholder="e.g. B-204, Shanti Niketan Residency"
                  value={billingSameAsShipping ? shippingForm.shippingAddress1 : form.address1}
                  onChange={set("address1")}
                  required={!billingSameAsShipping}
                  disabled={billingSameAsShipping}
                  maxLength={200}
                />
                <Field
                  label="Street, Area, Landmark"
                  placeholder="e.g. Maninagar Cross Road, Near Railway Station"
                  value={billingSameAsShipping ? shippingForm.shippingAddress2 : form.address2}
                  onChange={set("address2")}
                  disabled={billingSameAsShipping}
                  maxLength={200}
                />
              </div>

              <div style={{ marginBottom: 22 }}>
                <Field
                  label="GST Number (Optional)"
                  placeholder="Enter GST Number"
                  value={form.gstNumber}
                  onChange={(e) => setForm((prev) => ({ ...prev, gstNumber: e.target.value.toUpperCase() }))}
                  onBlur={() => setGstTouched(true)}
                  error={gstError}
                  maxLength={15}
                />
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", marginBottom: 32 }}>
                <input type="checkbox" checked={saveInfo} onChange={(e) => setSaveInfo(e.target.checked)} style={{ accentColor: "var(--acc)", width: 16, height: 16 }} />
                <span style={{ fontSize: 14, color: "var(--text2)", fontWeight: 500 }}>Save this information for next time</span>
              </label>

              {error && (
                <div style={{ marginTop: 20, padding: "14px 18px", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12, color: "#ef4444", fontSize: 14 }}>
                  {error}
                </div>
              )}
            </div>

            {/* ── Order summary ─────────────────────────────────────────── */}
            <div className="checkout-summary" style={{ background: "var(--cBg)", border: "1px solid var(--bd)", borderRadius: "var(--rL)", padding: 32, position: "sticky", top: 100 }}>
              <div style={{ fontFamily: "var(--font-sora)", fontSize: 14, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 16, color: "var(--text2)" }}>
                Order Summary
              </div>

              <FreeShippingBanner variant="checkout" eligibleAmount={subtotal} />

              {items.map((item) => (
                <div key={`${item.productId || item.id}::${item.selectedColor?.name || ""}::${item.selectedPack?.id || ""}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12, fontSize: 14 }}>
                  <span style={{ color: "var(--text2)", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span>{item.name}</span>
                    {item.selectedPack && (
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: "#ac081b", background: "#FFF5EE", border: "1px solid #f5c2c7", padding: "1px 7px", borderRadius: 999 }}>
                        {item.selectedPack.label}
                      </span>
                    )}
                    {item.selectedColor && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: "#374151", background: "#F3F4F6", padding: "1px 7px", borderRadius: 999 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: "50%",
                            backgroundColor: item.selectedColor.hex,
                            border: "1px solid #D1D5DB",
                            display: "inline-block",
                          }}
                        />
                        {item.selectedColor.name}
                      </span>
                    )}
                    <span>× {item.quantity}</span>
                  </span>
                  <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: 13, color: "var(--text2)" }}>
                <span>Taxable Subtotal</span>
                <span style={{ fontWeight: 600, color: "var(--text)" }}>{formatPrice(taxableSubtotal)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6, fontSize: 13, color: "var(--text2)" }}>
                <span>GST</span>
                <span style={{ fontWeight: 600, color: "var(--text)" }}>{formatPrice(totalGstAmount)}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12, fontSize: 13, color: "var(--text2)", marginTop: 8 }}>
                <span style={{ flexShrink: 0 }}>
                  Shipping {shippingCharge !== null ? "" : ""}
                </span>
                <span style={{ textAlign: "right" }}>
                  {shippingLoading ? (
                    <span style={{ fontStyle: "italic" }}>Calculating shipping…</span>
                  ) : shippingCharge !== null ? (
                    <div>
                      {shippingCharge === 0 ? (
                        <span style={{ fontWeight: 700, color: "#16a34a" }}>Free Shipping</span>
                      ) : (
                        <span style={{ fontWeight: 700, color: "var(--text)" }}>{formatPrice(shippingCharge)}</span>
                      )}
                      {shippingDetails?.chargeableWeightGrams && (
                        <div style={{ fontSize: 10.5, color: "var(--text2)", marginTop: 2 }}>
                          Chargeable: {(shippingDetails.chargeableWeightGrams / 1000).toFixed(2)} kg
                        </div>
                      )}
                    </div>
                  ) : shippingError ? (
                    <span style={{ color: "#DC2626", fontWeight: 600, fontSize: 12 }}>
                      {shippingError}
                    </span>
                  ) : (
                    <span style={{ fontStyle: "italic", fontSize: 12 }}>
                      Enter delivery PIN code to calculate shipping.
                    </span>
                  )}
                </span>
              </div>

              {/* Coupon Code */}
              <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 10, background: "#F9FAFB", border: "1px solid #E5E7EB" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#17191C", marginBottom: 8 }}>
                  Have a Coupon Code?
                </div>
                {appliedCoupon ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, background: "#ECFDF5", border: "1px solid #A7F3D0", padding: "8px 10px", borderRadius: 8 }}>
                    <div>
                      <span style={{ fontFamily: "monospace", fontWeight: 800, fontSize: 13.5, color: "#065F46", letterSpacing: "0.06em" }}>
                        {appliedCoupon.couponCode}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#059669", marginLeft: 8 }}>
                        ({appliedCoupon.discountPercentage}% OFF)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      style={{ background: "transparent", border: "none", color: "#DC2626", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      type="text"
                      placeholder="Enter 9-char code"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase())
                        if (couponError) setCouponError("")
                      }}
                      maxLength={16}
                      style={{
                        flex: 1,
                        padding: "8px 10px",
                        borderRadius: 6,
                        border: "1px solid #D1D5DB",
                        fontSize: 13,
                        fontFamily: "monospace",
                        textTransform: "uppercase",
                        background: "#FFFFFF",
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={couponLoading}
                      style={{
                        background: "#d40027",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: 6,
                        padding: "8px 14px",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {couponLoading ? "Applying..." : "Apply"}
                    </button>
                  </div>
                )}
                {couponError && (
                  <div style={{ marginTop: 6, fontSize: 12, fontWeight: 600, color: "#DC2626" }}>
                    {couponError}
                  </div>
                )}
              </div>

              {appliedCoupon && couponDiscountAmount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: 13.5, color: "#059669", fontWeight: 700 }}>
                  <span>Coupon ({appliedCoupon.couponCode} • {appliedCoupon.discountPercentage}% OFF)</span>
                  <span>-{formatPrice(couponDiscountAmount)}</span>
                </div>
              )}

              {/* CLASPO Wallet Integration */}
              <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 10, background: "#FFF8F3", border: "1px solid #f5c2c7" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#17191C" }}>CLASPO Wallet</span>
                  <span style={{ fontSize: 13, fontWeight: 800, color: "#ac081b" }}>
                    {walletLoading ? "Loading…" : formatPrice(walletBalance)}
                  </span>
                </div>
                {walletBalance > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13, color: "#374151" }}>
                      <input
                        type="checkbox"
                        checked={useWallet}
                        onChange={(e) => {
                          setUseWallet(e.target.checked)
                          if (e.target.checked && walletInputAmount === "") {
                            setWalletInputAmount(String(maxApplicableWallet))
                          }
                        }}
                        style={{ accentColor: "#d40027", width: 15, height: 15 }}
                      />
                      <span>Apply wallet balance to this order</span>
                    </label>
                    {useWallet && (
                      <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                        <label htmlFor="wallet-apply-amount" style={{ fontSize: 12, color: "#4B5563", whiteSpace: "nowrap" }}>
                          Amount (₹):
                        </label>
                        <input
                          id="wallet-apply-amount"
                          type="number"
                          min={0}
                          max={maxApplicableWallet}
                          step="0.01"
                          value={walletInputAmount}
                          onChange={(e) => setWalletInputAmount(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "6px 10px",
                            borderRadius: 6,
                            border: "1px solid #D1D5DB",
                            fontSize: 13,
                            background: "#FFFFFF",
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {cleanWalletApplied > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: 13.5, color: "#059669", fontWeight: 700 }}>
                  <span>Wallet Applied</span>
                  <span>-{formatPrice(cleanWalletApplied)}</span>
                </div>
              )}

              <div style={{ borderTop: "1px solid var(--bd)", marginTop: 16, paddingTop: 16, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div>
                  <span style={{ fontFamily: "var(--font-sora)", fontWeight: 700 }}>Total</span>
                  {shippingCharge === null && (
                    <div style={{ fontSize: 10.5, color: "var(--text2)", marginTop: 2 }}>
                      *Shipping not calculated yet
                    </div>
                  )}
                </div>
                <span style={{ fontFamily: "var(--font-sora)", fontWeight: 800, fontSize: 20, color: "var(--acc)" }}>
                  {formatPrice(payableTotal)}
                </span>
              </div>

              <div
                style={{
                  marginTop: 20,
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1.5px solid #d40027",
                  background: "#fff8f8",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: "#17191C" }}>
                    Razorpay Secure Checkout
                  </div>
                  <div style={{ fontSize: 11.5, color: "#6B7280", marginTop: 2 }}>
                    Pay with UPI, UPI QR, Cards, Netbanking, or Wallets
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: "#ac081b",
                    background: "#fff4f5",
                    padding: "4px 8px",
                    borderRadius: 6,
                    whiteSpace: "nowrap",
                  }}
                >
                  All Modes
                </span>
              </div>

              <button
                type="submit"
                className="btn bp"
                disabled={
                  loading ||
                  syncing ||
                  hasUnavailableItems ||
                  !priceChangeConfirmed ||
                  shippingLoading ||
                  shippingCharge === null ||
                  Boolean(shippingError)
                }
                style={{
                  width: "100%",
                  justifyContent: "center",
                  marginTop: 16,
                  opacity:
                    loading ||
                    syncing ||
                    hasUnavailableItems ||
                    !priceChangeConfirmed ||
                    shippingLoading ||
                    shippingCharge === null ||
                    Boolean(shippingError)
                      ? 0.55
                      : 1,
                }}
              >
                {syncing
                  ? "Syncing Prices…"
                  : loading
                  ? "Opening Payment…"
                  : !priceChangeConfirmed
                  ? "Confirm Updated Total Above"
                  : shippingLoading
                  ? "Calculating Shipping…"
                  : shippingError
                  ? "Shipping Unavailable"
                  : shippingCharge === null
                  ? "Enter 6-Digit Delivery PIN"
                  : payableTotal === 0
                  ? `Place Order (${formatPrice(0)} via Wallet)`
                  : `Pay ${formatPrice(payableTotal)}`}
              </button>

              <p style={{ textAlign: "center", marginTop: 12, fontSize: 12, color: "var(--textM)" }}>
                Secured by Razorpay
              </p>
            </div>
          </div>
        </form>

        {qrSession && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="UPI QR Code Payment"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(17, 24, 39, 0.58)",
              backdropFilter: "blur(3px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: 480,
                maxHeight: "92vh",
                overflowY: "auto",
                background: "#FFFFFF",
                borderRadius: 16,
                border: "1px solid #E5E7EB",
                borderTop: "4px solid #d40027",
                boxShadow: "0 24px 48px rgba(0,0,0,0.22)",
                padding: "clamp(16px, 4vw, 24px)",
                textAlign: "center",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: "#17191C" }}>
                  Scan &amp; Pay via UPI QR
                </span>
                <button
                  type="button"
                  onClick={() => setQrSession(null)}
                  aria-label="Close QR payment window"
                  style={{
                    background: "transparent",
                    border: "none",
                    fontSize: 22,
                    lineHeight: 1,
                    color: "#6B7280",
                    cursor: "pointer",
                  }}
                >
                  ×
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  background: "#fff8f8",
                  borderRadius: 10,
                  marginBottom: 14,
                  fontSize: 13,
                }}
              >
                <div style={{ textAlign: "left" }}>
                  <div style={{ color: "#6B7280", fontSize: 11 }}>Order Ref</div>
                  <div style={{ fontWeight: 700, color: "#17191C", fontFamily: "monospace", fontSize: 12 }}>
                    {qrSession.orderId}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ color: "#6B7280", fontSize: 11 }}>Payable Amount</div>
                  <div style={{ fontWeight: 800, color: "#d40027", fontSize: 16 }}>
                    {formatPrice(qrSession.amount / 100)}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E5E7EB",
                  borderRadius: 14,
                  width: "min(82vw, 350px)",
                  height: "min(82vw, 350px)",
                  overflow: "hidden",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 14px",
                }}
              >
                <img
                  src={qrSession.imageUrl}
                  alt={`UPI QR Code for Order ${qrSession.orderId}`}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "50% 45.5%",
                    display: "block",
                    background: "#FFFFFF",
                    opacity: qrSession.status === "expired" ? 0.35 : 1,
                  }}
                />
              </div>

              <div style={{ fontSize: 12.5, color: "#4B5563", marginBottom: 10 }}>
                {qrSession.status === "pending" || qrSession.status === "checking" ? (
                  <>
                    Waiting for payment • Expires in{" "}
                    <strong style={{ color: "#17191C" }}>
                      {Math.floor(qrSecondsLeft / 60)}:{String(qrSecondsLeft % 60).padStart(2, "0")}
                    </strong>
                  </>
                ) : qrSession.status === "expired" ? (
                  <span style={{ color: "#DC2626", fontWeight: 700 }}>QR Code Expired</span>
                ) : (
                  <span style={{ color: "#DC2626", fontWeight: 700 }}>Payment Failed</span>
                )}
              </div>

              {qrSession.error && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "#FEF2F2",
                    border: "1px solid #FECACA",
                    color: "#B91C1C",
                    fontSize: 12.5,
                    fontWeight: 600,
                    marginBottom: 12,
                  }}
                >
                  {qrSession.error}
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {(qrSession.status === "pending" || qrSession.status === "checking") && (
                  <>
                    <button
                      type="button"
                      onClick={() => checkQrPaymentStatus(true)}
                      disabled={qrSession.status === "checking"}
                      style={{
                        width: "100%",
                        padding: "10px 16px",
                        borderRadius: 8,
                        border: "none",
                        background: "#d40027",
                        color: "#FFFFFF",
                        fontSize: 13.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {qrSession.status === "checking" ? "Verifying Payment…" : "I've Paid — Verify Status"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openMobileUpiApp()}
                      style={{
                        width: "100%",
                        padding: "10px 16px",
                        borderRadius: 8,
                        border: "1px solid #d40027",
                        background: "#fff8f8",
                        color: "#ac081b",
                        fontSize: 13.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {isMobileDevice ? "Select & Open UPI App (GPay / PhonePe / Paytm)" : "Open UPI App"}
                    </button>
                  </>
                )}

                {(qrSession.status === "expired" || qrSession.status === "failed") && (
                  <button
                    type="button"
                    onClick={() => {
                      setQrSession(null)
                    }}
                    style={{
                      width: "100%",
                      padding: "10px 16px",
                      borderRadius: 8,
                      border: "none",
                      background: "#d40027",
                      color: "#FFFFFF",
                      fontSize: 13.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Retry &amp; Generate New QR Code
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      </div>
    </div>
  )
}

// ── Reusable field ─────────────────────────────────────────────────────────────
function Field({
  label,
  placeholder,
  value,
  onChange,
  onBlur,
  type = "text",
  inputMode,
  pattern,
  title,
  error,
  required = false,
  disabled = false,
  maxLength,
}: {
  label: string
  placeholder?: string
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  onBlur?: () => void
  type?: string
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  pattern?: string
  title?: string
  error?: string
  required?: boolean
  disabled?: boolean
  maxLength?: number
}) {
  return (
    <div className="form-field">
      <label className="form-label">{label}</label>
      <input
        type={type}
        inputMode={inputMode}
        pattern={pattern}
        title={title}
        className="form-input"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        required={required}
        disabled={disabled}
        maxLength={maxLength}
        autoComplete="on"
        aria-invalid={Boolean(error)}
        style={disabled ? { opacity: 0.72, cursor: "not-allowed", backgroundColor: "#F9FAFB" } : undefined}
      />
      {error && (
        <span style={{ display: "block", marginTop: 6, fontSize: 12, fontWeight: 600, color: "#DC2626" }}>
          {error}
        </span>
      )}
    </div>
  )
}
