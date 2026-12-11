import { NextRequest, NextResponse } from 'next/server'
import { BookingsQuerySchema } from '@baikaltrain/agent-api'
import { queryBookings } from '@/lib/baikaltrain'
import { handleRouteError, requireAuth } from '@/lib/route-utils'

export async function POST(req: NextRequest) {
  const auth = await requireAuth()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const body = await req.json().catch(() => ({}))
    const parsed = BookingsQuerySchema.parse(body)
    const booksInfo = await queryBookings(parsed)
    return NextResponse.json({ booksInfo })
  } catch (err) {
    return handleRouteError(err)
  }
}
