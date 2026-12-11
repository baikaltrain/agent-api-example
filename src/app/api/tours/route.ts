import { NextResponse } from 'next/server'
import { getTours } from '@/lib/baikaltrain'
import { handleRouteError } from '@/lib/route-utils'

export async function GET() {
  try {
    const tours = await getTours()
    return NextResponse.json({ data: tours })
  } catch (err) {
    return handleRouteError(err)
  }
}
