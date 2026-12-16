import crypto from "crypto"
import Razorpay from "razorpay"

function cleanEnv(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/^["']|["']$/g, "").trim()
}

function isNonPlaceholder(val: string): boolean {
  return Boolean(val && !/your_|placeholder|xxxx/i.test(val))
}

export interface RazorpayConfig {
  configured: boolean
  keyId: string
  keySecret: string
  webhookSecret: string
  mode: "live" | "test" | "unknown"
}

export function getRazorpayConfig(): RazorpayConfig {
  const serverKeyId = cleanEnv(process.env.RAZORPAY_KEY_ID)
  const publicKeyId = cleanEnv(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)
  const keySecret = cleanEnv(process.env.RAZORPAY_KEY_SECRET)
  const webhookSecret = cleanEnv(process.env.RAZORPAY_WEBHOOK_SECRET) || keySecret

  if (
    isNonPlaceholder(serverKeyId) &&
    isNonPlaceholder(publicKeyId) &&
    serverKeyId !== publicKeyId
  ) {
    console.warn(
      "[Razorpay] RAZORPAY_KEY_ID and NEXT_PUBLIC_RAZORPAY_KEY_ID differ. Using RAZORPAY_KEY_ID on the server."
    )
  }

  const keyId = isNonPlaceholder(serverKeyId) ? serverKeyId : publicKeyId
  const configured = isNonPlaceholder(keyId) && isNonPlaceholder(keySecret)
  const mode: "live" | "test" | "unknown" = keyId.startsWith("rzp_live_")
    ? "live"
    : keyId.startsWith("rzp_test_")
      ? "test"
      : "unknown"

  return {
    configured,
    keyId: configured ? keyId : "",
    keySecret: configured ? keySecret : "",
    webhookSecret: isNonPlaceholder(webhookSecret) ? webhookSecret : "",
    mode,
  }
}

export function createRazorpayClient(): { client: Razorpay; config: RazorpayConfig } {
  const config = getRazorpayConfig()
  if (!config.configured) {
    throw new Error("Razorpay payment gateway is not configured on this server.")
  }
  return {
    client: new Razorpay({
      key_id: config.keyId,
      key_secret: config.keySecret,
    }),
    config,
  }
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"))
  } catch {
    return false
  }
}

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex")
  return timingSafeHexEqual(expected, signature)
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  webhookSecret: string
): boolean {
  if (!rawBody || !signature || !webhookSecret) return false
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex")
  return timingSafeHexEqual(expected, signature)
}
