import crypto from 'node:crypto'
import { cookies } from 'next/headers'

export interface SessionUser {
  username: string
  displayName: string
  role: string
  email: string
  phone: string
}

interface HardcodedUser extends SessionUser {
  password: string
}

export const DEMO_USERS: readonly HardcodedUser[] = [
  {
    username: 'agent',
    password: 'baikal2026',
    displayName: 'Петрова Анна',
    role: 'Менеджер агентства',
    email: 'agent@example.com',
    phone: '+79007654321',
  },
  {
    username: 'manager',
    password: 'demo1234',
    displayName: 'Сидоров Алексей',
    role: 'Старший менеджер',
    email: 'manager@example.com',
    phone: '+79001112233',
  },
] as const

export const SESSION_COOKIE_NAME = 'bt_session'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7 // 7 days

interface SessionPayload {
  user: SessionUser
  exp: number
}

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || 'fallback-dev-secret-change-in-production'
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url')
}

export function createSessionToken(user: SessionUser): string {
  const payload: SessionPayload = {
    user,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = signPayload(encoded)
  return `${encoded}.${sig}`
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [encoded, sig] = parts
  if (!encoded || !sig) return null

  const expectedSig = signPayload(encoded)
  const sigBuf = Buffer.from(sig, 'utf8')
  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  if (sigBuf.length !== expectedBuf.length) return null
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload
    if (!parsed?.user?.username || typeof parsed.exp !== 'number') return null
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null
    return parsed.user
  } catch {
    return null
  }
}

export function authenticateCredentials(username: string, password: string): SessionUser | null {
  const normalized = username.trim().toLowerCase()
  const found = DEMO_USERS.find(
    (u) => u.username.toLowerCase() === normalized && u.password === password,
  )
  if (!found) return null
  return {
    username: found.username,
    displayName: found.displayName,
    role: found.role,
    email: found.email,
    phone: found.phone,
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  return verifySessionToken(token)
}

export function getSessionCookieOptions(isHttps = false) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true' || isHttps,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  }
}
