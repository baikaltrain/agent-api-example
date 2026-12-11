import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  authenticateCredentials,
  createSessionToken,
  getSessionCookieOptions,
} from '@/lib/auth'

const LoginSchema = z.object({
  username: z.string().min(1, 'Введите логин'),
  password: z.string().min(1, 'Введите пароль'),
})

export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { error: { code: 'validation_error', message: 'Некорректный JSON' } },
      { status: 400 },
    )
  }

  const parsed = LoginSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'validation_error',
          message: parsed.error.issues[0]?.message || 'Введите логин и пароль',
        },
      },
      { status: 400 },
    )
  }

  const user = authenticateCredentials(parsed.data.username, parsed.data.password)
  if (!user) {
    return NextResponse.json(
      { error: { code: 'invalid_credentials', message: 'Неверный логин или пароль' } },
      { status: 401 },
    )
  }

  const token = createSessionToken(user)
  const isHttps = req.headers.get('x-forwarded-proto') === 'https'
  const response = NextResponse.json({ user })
  response.cookies.set({
    ...getSessionCookieOptions(isHttps),
    value: token,
  })
  return response
}
