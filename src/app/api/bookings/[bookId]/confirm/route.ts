import { NextRequest, NextResponse } from 'next/server'
import { confirmBooking } from '@/lib/baikaltrain'
import { handleRouteError, requireAuth } from '@/lib/route-utils'

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ bookId: string }> },
) {
  const auth = await requireAuth()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const { bookId } = await context.params
    const bookInfo = await confirmBooking(bookId)
    return NextResponse.json({ bookInfo })
  } catch (err) {
    return handleRouteError(err)
  }
}
