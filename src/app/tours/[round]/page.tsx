import Link from 'next/link'
import { ArrowLeft, AlertTriangle, Calendar, MapPin, Bus, Baby, Users } from 'lucide-react'
import { getSessionUser } from '@/lib/auth'
import { getRound, getTours } from '@/lib/baikaltrain'
import { formatIrkutskDateTime } from '@/lib/booking-helpers'
import { formatRub } from '@/lib/pricing'
import { RoundBookingWorkspace } from '@/components/RoundBookingWorkspace'

export const dynamic = 'force-dynamic'

export default async function TourDetailPage({
  params,
}: {
  params: Promise<{ round: string }>
}) {
  const { round: rawRound } = await params
  const roundCode = decodeURIComponent(rawRound)

  const [sessionUser, toursResult, roundResult] = await Promise.allSettled([
    getSessionUser(),
    getTours(),
    getRound(roundCode),
  ])

  const user = sessionUser.status === 'fulfilled' ? sessionUser.value : null
  const tours = toursResult.status === 'fulfilled' ? toursResult.value : []
  const tour = tours.find((t) => t.round === roundCode) ?? null

  if (roundResult.status === 'rejected') {
    const message =
      roundResult.reason instanceof Error
        ? roundResult.reason.message
        : 'Не удалось загрузить данные рейса'

    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад в каталог рейсов
        </Link>
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-lg font-bold">Рейс {roundCode} недоступен</h1>
            <p className="mt-1 text-sm">{message}</p>
          </div>
        </div>
      </div>
    )
  }

  const roundData = roundResult.value

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад в каталог рейсов
        </Link>
      </div>

      {/* Round Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
            {roundCode}
          </span>
          {roundData.noSeats ? (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              Без выбора мест (по количеству)
            </span>
          ) : (
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
              Интерактивная схема вагонов
            </span>
          )}
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            Свободных мест: {roundData.allVacantNumberOfSeats}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          {tour?.name || `Рейс ${roundCode}`}
        </h1>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
          {tour?.departureAt && (
            <div className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-sky-600" />
              <span>
                {formatIrkutskDateTime(tour.departureAt)}{' '}
                <span className="text-xs text-slate-400">(Иркутск)</span>
              </span>
            </div>
          )}
          {tour?.departurePlace && (
            <div className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-slate-400" />
              <span>{tour.departurePlace}</span>
            </div>
          )}
          {roundData.busShip && (
            <div className="inline-flex items-center gap-1.5">
              <Bus className="h-4 w-4 text-sky-600" />
              <span>
                Автобус оплачивается отдельно:{' '}
                <strong>{formatRub(tour?.busPrice ?? 0)}</strong>
              </span>
            </div>
          )}
          {roundData.infant && (
            <div className="inline-flex items-center gap-1.5">
              <Baby className="h-4 w-4 text-sky-600" />
              <span>Можно добавить младенца без места</span>
            </div>
          )}
          {!roundData.noSeats && (
            <div className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-slate-400" />
              <span>Вагонов: {roundData.wagons.length}</span>
            </div>
          )}
        </div>
      </div>

      <RoundBookingWorkspace
        roundCode={roundCode}
        round={roundData}
        tour={tour}
        user={user}
      />
    </div>
  )
}
