import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getSessionUser, type SessionUser } from '@/lib/auth'
import { BaikalTrainApiError } from '@/lib/baikaltrain'

export async function requireAuth(): Promise<
  { user: SessionUser; errorResponse?: undefined } | { user?: undefined; errorResponse: NextResponse }
> {
  const user = await getSessionUser()
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: { code: 'unauthorized', message: 'Требуется авторизация' } },
        { status: 401 },
      ),
    }
  }
  return { user }
}

export function handleRouteError(err: unknown): NextResponse {
  if (err instanceof BaikalTrainApiError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      },
      { status: err.status },
    )
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: 'validation_error',
          message: 'Ошибка валидации данных запроса',
          details: err.issues,
        },
      },
      { status: 400 },
    )
  }

  return NextResponse.json(
    {
      error: {
        code: 'internal_error',
        message: err instanceof Error ? err.message : 'Внутренняя ошибка сервера',
      },
    },
    { status: 500 },
  )
}
