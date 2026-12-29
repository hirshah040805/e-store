// Strips emoji and pictographic symbols from a string.
// \p{Extended_Pictographic} covers all visual emoji (emoticons, symbols,
// transport, flags, etc.) without false-positives on ASCII digits or letters.
export const stripEmoji = (str: string): string =>
  str.replace(/\p{Extended_Pictographic}/gu, "").trim()

export const CHECKOUT_PHONE_REGEX = /^[0-9]{10}$/

export const sanitizePhoneDigits = (str: string): string =>
  str.replace(/\D/g, "").slice(0, 10)

export const normalizeFullName = (str: string): string =>
  str.trim().replace(/\s+/g, " ")

const FULL_NAME_CHAR_REGEX = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u
const KEYBOARD_MASH_REGEX =
  /(?:qwer|wert|erty|rtyu|tyui|yuio|uiop|asdf|adsf|sdfg|dfgh|fghj|ghjk|hjkl|zxcv|xcvb|cvbn|vbnm|qazw|wsxe|edcr)/i
const LATIN_WORD_REGEX = /^[a-zA-Z]+$/

export function validateFullName(raw: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizeFullName(raw)
  if (!normalized) {
    return { valid: false, normalized, error: "Full name is required." }
  }
  if (normalized.length < 2 || normalized.length > 60) {
    return { valid: false, normalized, error: "Full name must be between 2 and 60 characters." }
  }
  if (!FULL_NAME_CHAR_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Full name can only contain letters, spaces, hyphens, and apostrophes.",
    }
  }

  const lettersOnly = normalized.replace(/[ '\u2019-]/g, "").toLowerCase()
  if (new Set(lettersOnly).size < 2) {
    return { valid: false, normalized, error: "Please enter a valid full name." }
  }

  const words = normalized.split(/[ '\u2019-]+/)
  for (const word of words) {
    if (/(.)\1{2,}/iu.test(word)) {
      return { valid: false, normalized, error: "Please enter a valid full name." }
    }
    if (LATIN_WORD_REGEX.test(word)) {
      if (KEYBOARD_MASH_REGEX.test(word)) {
        return { valid: false, normalized, error: "Please enter a valid full name." }
      }
      if (word.length >= 3 && !/[aeiouy]/i.test(word)) {
        return { valid: false, normalized, error: "Please enter a valid full name." }
      }
      if (/[bcdfghjklmnpqrstvwxz]([bcdfghjklmnpqrstvwxz])\1$/i.test(word)) {
        return { valid: false, normalized, error: "Please enter a valid full name." }
      }
      if (/[bcdfghjklmnpqrstvwxz]{5,}/i.test(word)) {
        return { valid: false, normalized, error: "Please enter a valid full name." }
      }
    }
  }

  return { valid: true, normalized }
}
