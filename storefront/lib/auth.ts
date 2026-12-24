import type { AuthOptions } from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import {
  getUserByEmail,
  getUserByUsername,
  appendUser,
  updateUser,
  logUserActivity,
  type User,
} from "@/lib/sheets"

async function generateUniqueUsername(base: string): Promise<string> {
  const cleanBase = base.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase().slice(0, 24) || "user"
  let candidate = cleanBase
  for (let i = 0; i < 10; i++) {
    const existing = await getUserByUsername(candidate)
    if (!existing) return candidate
    candidate = `${cleanBase}_${Math.random().toString(36).substring(2, 7)}`
  }
  return `${cleanBase}_${Date.now().toString(36)}`
}

let googleSignInLock: Promise<void> = Promise.resolve()
async function withGoogleSignInLock<T>(fn: () => Promise<T>): Promise<T> {
  let release!: () => void
  const prev = googleSignInLock
  googleSignInLock = new Promise<void>((resolve) => {
    release = resolve
  })
  await prev
  try {
    return await fn()
  } finally {
    release()
  }
}

function sanitizeEnvValue(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/^["']|["']$/g, "").trim()
}

function isValidGoogleCredential(value: string): boolean {
  return Boolean(value && !/your_|placeholder|xxxx/i.test(value))
}

function getGoogleOAuthCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = sanitizeEnvValue(process.env.GOOGLE_CLIENT_ID)
  const clientSecret = sanitizeEnvValue(process.env.GOOGLE_CLIENT_SECRET)
  if (!isValidGoogleCredential(clientId) || !isValidGoogleCredential(clientSecret)) {
    return null
  }
  return { clientId, clientSecret }
}

export function isGoogleOAuthConfigured(): boolean {
  return getGoogleOAuthCredentials() !== null
}

const googleCredentials = getGoogleOAuthCredentials()
if (!googleCredentials) {
  console.warn("[Auth][Google] Google OAuth is disabled: missing or invalid server credentials.")
}

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }
        const email = credentials.email.trim().toLowerCase()
        const password = credentials.password

        // Authenticate customer from Users sheet in Google Sheets
        try {
          const user = await getUserByEmail(email)
          if (!user || !user.passwordHash) {
            return null
          }
          const isPasswordValid = await bcrypt.compare(password, user.passwordHash)
          if (!isPasswordValid) {
            return null
          }

          // Log successful login activity
          await logUserActivity(
            user.userId,
            "USER_LOGIN",
            `Customer logged in with email ${user.email}`
          ).catch(() => {})

          return {
            id: user.userId,
            email: user.email,
            name: user.fullName,
            username: user.username,
            image: user.profileImage || null,
          }
        } catch (err) {
          console.error("Customer authorize error:", err)
          return null
        }
      },
    }),
    ...(googleCredentials
      ? [
          GoogleProvider({
            clientId: googleCredentials.clientId,
            clientSecret: googleCredentials.clientSecret,
            authorization: {
              params: {
                prompt: "select_account",
              },
            },
          }),
        ]
      : []),
  ],
  pages: {
    signIn: "/login",
    signOut: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "google") {
        const googleProfile = profile as
          | { email?: string; email_verified?: boolean | string }
          | undefined
        const email = (user.email || googleProfile?.email || "").trim().toLowerCase()

        if (!email) {
          console.error("[Auth][Google] Rejected sign-in: missing email from Google profile.")
          return "/login?error=OAuthCallback"
        }

        const isExplicitlyUnverified =
          googleProfile?.email_verified === false ||
          String(googleProfile?.email_verified).toLowerCase() === "false"

        if (isExplicitlyUnverified) {
          console.warn("[Auth][Google] Rejected sign-in: Google email is explicitly unverified.")
          return "/login?error=EmailNotVerified"
        }

        try {
          return await withGoogleSignInLock(async () => {
            let existing = await getUserByEmail(email)

            if (!existing) {
              const rawBase = user.name ?? email.split("@")[0]
              const uniqueUsername = await generateUniqueUsername(rawBase)
              const userId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
              const now = new Date().toISOString()

              try {
                await appendUser({
                  userId,
                  fullName: user.name || "Customer",
                  username: uniqueUsername,
                  phoneNumber: "",
                  email,
                  passwordHash: "",
                  provider: "google",
                  profileImage: user.image || "",
                  emailVerified: now,
                  createdAt: now,
                  updatedAt: now,
                })

                user.id = userId
                user.email = email
                ;(user as any).username = uniqueUsername

                console.info(`[Auth][Google] Created customer account (${userId}).`)
                await logUserActivity(
                  userId,
                  "USER_REGISTER_GOOGLE",
                  `Created account via Google OAuth (${email})`
                ).catch(() => {})
                return true
              } catch (createErr: any) {
                // Handle concurrent sign-in race where account was created between lookup and insert
                if (createErr?.code === "P2002") {
                  existing = await getUserByEmail(email)
                  if (!existing) {
                    // Username collision: retry once with a guaranteed-unique username
                    const fallbackUsername = `usr_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`
                    await appendUser({
                      userId,
                      fullName: user.name || "Customer",
                      username: fallbackUsername,
                      phoneNumber: "",
                      email,
                      passwordHash: "",
                      provider: "google",
                      profileImage: user.image || "",
                      emailVerified: now,
                      createdAt: now,
                      updatedAt: now,
                    })
                    user.id = userId
                    user.email = email
                    ;(user as any).username = fallbackUsername
                    return true
                  }
                } else {
                  throw createErr
                }
              }
            }

            if (existing) {
              user.id = existing.userId
              user.email = existing.email
              if (existing.fullName) user.name = existing.fullName
              ;(user as any).username = existing.username

              const updates: Partial<User> = {}
              if (user.image && !existing.profileImage) {
                updates.profileImage = user.image
              }
              if (!existing.emailVerified || existing.emailVerified === "false") {
                updates.emailVerified = new Date().toISOString()
              }
              if (Object.keys(updates).length > 0) {
                await updateUser(existing.userId, updates).catch((err) => {
                  console.warn(
                    "[Auth][Google] Non-fatal customer profile update error:",
                    err?.message || err
                  )
                })
              }

              console.info(
                `[Auth][Google] Signed in existing customer (${existing.userId}, provider=${existing.provider}).`
              )
              await logUserActivity(
                existing.userId,
                "USER_LOGIN_GOOGLE",
                `Logged in via Google OAuth (${email})`
              ).catch(() => {})
            }

            return true
          })
        } catch (err: any) {
          console.error("[Auth][Google] Sign-in database error:", {
            code: err?.code,
            message: err?.message || "Unknown error",
          })
          return "/login?error=OAuthCreateAccount"
        }
      }
      return true
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) {
        return `${baseUrl}${url}`
      }
      try {
        if (new URL(url).origin === baseUrl) return url
      } catch {
        // fallback to baseUrl
      }
      return baseUrl
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.username = (user as any).username || ""
        if (user.image) token.picture = user.image
      }

      // If username or userId is missing on initial token, lookup from PostgreSQL
      if ((!token.username || !token.id) && token.email) {
        try {
          const found = await getUserByEmail(token.email)
          if (found) {
            token.id = found.userId
            token.username = found.username
            if (found.fullName) token.name = found.fullName
            if (found.profileImage) token.picture = found.profileImage
          }
        } catch (err) {
          console.error("JWT user lookup error:", err)
        }
      }

      if (trigger === "update" && session) {
        if (session.name) token.name = session.name
        if (session.username) token.username = session.username
        if (session.image) token.picture = session.image
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).username = token.username || "";
        if (token.picture) session.user.image = token.picture as string;
      }
      return session
    },
  },
  secret: process.env.NEXTAUTH_SECRET || "claspo_secure_auth_secret_production_2026",
}
