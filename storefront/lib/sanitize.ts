// Strips emoji and pictographic symbols from a string.
// \p{Extended_Pictographic} covers all visual emoji (emoticons, symbols,
// transport, flags, etc.) without false-positives on ASCII digits or letters.
export const stripEmoji = (str: string): string =>
  str.replace(/\p{Extended_Pictographic}/gu, "").trim()

export const CHECKOUT_PHONE_REGEX = /^[0-9]{10}$/

export const sanitizePhoneDigits = (str: string): string =>
  str.replace(/\D/g, "").slice(0, 10)

export const FULL_NAME_MAX_LENGTH = 50

export function validateFullName(raw: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = (raw ?? "").trim()
  if (!normalized) {
    return { valid: false, normalized, error: "Full name is required." }
  }
  if (normalized.length > FULL_NAME_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Full name must be ${FULL_NAME_MAX_LENGTH} characters or fewer.`,
    }
  }
  return { valid: true, normalized }
}

const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/
const ALLOWED_PHONE_CHARS_REGEX = /^[+\d\s()-]+$/

export function validateIndianPhoneNumber(raw: string): {
  valid: boolean
  normalized: string
  error?: string
} {
  const trimmed = (raw ?? "").trim()
  if (!trimmed) {
    return { valid: true, normalized: "" }
  }
  if (!ALLOWED_PHONE_CHARS_REGEX.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      error: "Phone number can only contain digits, spaces, hyphens, parentheses, and +91.",
    }
  }

  let digits = trimmed.replace(/\D/g, "")
  if (trimmed.startsWith("+")) {
    if (!trimmed.startsWith("+91")) {
      return {
        valid: false,
        normalized: trimmed,
        error: "Please enter a valid 10-digit Indian mobile number (with or without +91).",
      }
    }
    digits = digits.slice(2)
  } else if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2)
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1)
  }

  if (!INDIAN_MOBILE_REGEX.test(digits)) {
    return {
      valid: false,
      normalized: trimmed,
      error: "Please enter a valid 10-digit Indian mobile number starting with 6–9.",
    }
  }

  return { valid: true, normalized: digits }
}
