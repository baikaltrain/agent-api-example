import { redirect } from 'next/navigation'
import { BOOKING_STATUSES, type BookingInfo } from '@baikaltrain/agent-api'
import { getSessionUser } from '@/lib/auth'
import { queryBookings } from '@/lib/baikaltrain'
import { BookingsListClient } from '@/components/BookingsListClient'

export const dynamic = 'force-dynamic'

export default async function BookingsPage() {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login?next=/bookings')
  }

  let initialBookings: BookingInfo[] = []
  let initialError: string | null = null

  try {
    initialBookings = await queryBookings({
      filter: {
        firstCount: 50,
        dateFilter: false,
        onlyMy: true,
        status: [...BOOKING_STATUSES],
      },
    })
  } catch (err) {
    initialError = err instanceof Error ? err.message : 'Не удалось загрузить список заявок'
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Мои бронирования</h1>
        <p className="mt-1 text-sm text-slate-600">
          Список заявок из партнёрского API BaikalTrain с фильтрацией по датам и статусам.
        </p>
      </div>

      <BookingsListClient initialBookings={initialBookings} initialError={initialError} />
    </div>
  )
}
