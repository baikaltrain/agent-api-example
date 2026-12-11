import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, AlertTriangle } from 'lucide-react'
import { type Service } from '@baikaltrain/agent-api'
import { getSessionUser } from '@/lib/auth'
import { getBooking, getRound } from '@/lib/baikaltrain'
import { BookingDetailClient } from '@/components/BookingDetailClient'

export const dynamic = 'force-dynamic'

export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookId: string }>
  searchParams: Promise<{ estimated?: string }>
}) {
  const { bookId: rawBookId } = await params
  const bookId = decodeURIComponent(rawBookId)
  const { estimated } = await searchParams

  const user = await getSessionUser()
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/bookings/${bookId}`)}`)
  }

  let booking
  try {
    booking = await getBooking(bookId)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Заявка не найдена'
    return (
      <div className="space-y-4">
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад к списку заявок
        </Link>
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-lg font-bold">Не удалось открыть заявку {bookId}</h1>
            <p className="mt-1 text-sm">{message}</p>
          </div>
        </div>
      </div>
    )
  }

  // Optionally fetch round services to show friendly names instead of raw service codes
  let services: Service[] = []
  try {
    if (booking.tourNom) {
      const round = await getRound(booking.tourNom)
      services = round.services
    }
  } catch {
    // Non-fatal: fallback to raw service codes
  }

  const parsedEstimated =
    estimated && !Number.isNaN(Number(estimated)) ? Number(estimated) : null

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад к списку заявок
        </Link>
      </div>

      <BookingDetailClient
        initialBooking={booking}
        services={services}
        estimatedTotal={parsedEstimated}
      />
    </div>
  )
}
