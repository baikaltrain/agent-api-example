import { NextRequest, NextResponse } from 'next/server'
import { getBooking } from '@/lib/baikaltrain'
import { handleRouteError, requireAuth } from '@/lib/route-utils'

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ bookId: string }> },
) {
  const auth = await requireAuth()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const { bookId } = await context.params
    const bookInfo = await getBooking(bookId)
    return NextResponse.json({ bookInfo })
  } catch (err) {
    return handleRouteError(err)
  }
}
