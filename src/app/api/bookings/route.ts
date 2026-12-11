import { NextRequest, NextResponse } from 'next/server'
import { PublicPrebookingSchema } from '@baikaltrain/agent-api'
import { createOrUpdatePrebooking } from '@/lib/baikaltrain'
import { handleRouteError, requireAuth } from '@/lib/route-utils'

export async function POST(req: NextRequest) {
  const auth = await requireAuth()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const body = await req.json()
    const parsed = PublicPrebookingSchema.parse(body)
    const bookInfo = await createOrUpdatePrebooking(parsed)
    return NextResponse.json({ bookInfo }, { status: 201 })
  } catch (err) {
    return handleRouteError(err)
  }
}
