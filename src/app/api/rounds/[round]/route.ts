import { NextRequest, NextResponse } from 'next/server'
import { getRound } from '@/lib/baikaltrain'
import { handleRouteError } from '@/lib/route-utils'

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ round: string }> },
) {
  try {
    const { round } = await context.params
    const data = await getRound(round)
    return NextResponse.json(data)
  } catch (err) {
    return handleRouteError(err)
  }
}
