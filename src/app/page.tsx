import Link from 'next/link'
import {
  Calendar,
  MapPin,
  Users,
  Bus,
  Baby,
  Armchair,
  ArrowRight,
  AlertTriangle,
  Clock,
} from 'lucide-react'
import { type PublicTour } from '@baikaltrain/agent-api'
import { getTours } from '@/lib/baikaltrain'
import { formatIrkutskDateTime } from '@/lib/booking-helpers'
import { formatRub } from '@/lib/pricing'

export const dynamic = 'force-dynamic'

function stripHtml(html: string | null | undefined): string {
  if (!html) return ''
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function formatPriceRange(range: { min: number; max: number } | null): string | null {
  if (!range) return null
  if (range.min === range.max) return formatRub(range.min)
  return `${formatRub(range.min)} – ${formatRub(range.max)}`
}

function TourCard({ tour }: { tour: PublicTour }) {
  const description = stripHtml(tour.info?.descriptionHtml)
  const priceItems = [
    { label: 'Взрослый', value: formatPriceRange(tour.prices.adult) },
    { label: 'Детский', value: formatPriceRange(tour.prices.child) },
    { label: 'Пенсионер', value: formatPriceRange(tour.prices.pens) },
    { label: 'Нерезидент', value: formatPriceRange(tour.prices.oversea) },
    { label: 'Единый', value: formatPriceRange(tour.prices.all) },
  ].filter((item): item is { label: string; value: string } => item.value !== null)

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-sky-300 hover:shadow-md">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
            {tour.round}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {tour.noSeats ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                <Users className="h-3.5 w-3.5" />
                Без выбора мест
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
                <Armchair className="h-3.5 w-3.5" />
                Выбор мест на схеме
              </span>
            )}
            {tour.forSale && tour.vacantSeats > 0 ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                Свободно: {tour.vacantSeats}
              </span>
            ) : (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                Продажа закрыта
              </span>
            )}
          </div>
        </div>

        <h2 className="text-lg font-bold text-slate-900">{tour.name}</h2>

        {description && (
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{description}</p>
        )}

        <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <div>
              <span className="font-medium">{formatIrkutskDateTime(tour.departureAt)}</span>
              <span className="ml-1.5 text-xs text-slate-500">(Иркутск, UTC+8)</span>
            </div>
          </div>
          {tour.departureNote && (
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span className="text-slate-600">{tour.departureNote}</span>
            </div>
          )}
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{tour.departurePlace || 'Не указано'}</span>
          </div>
        </dl>

        <div className="mt-4 flex flex-wrap gap-2">
          {tour.busPrice > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700">
              <Bus className="h-3.5 w-3.5 text-sky-600" />
              Трансфер: +{formatRub(tour.busPrice)}
            </span>
          )}
          {tour.infantAllowed && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700">
              <Baby className="h-3.5 w-3.5 text-sky-600" />
              Младенцы без места
            </span>
          )}
        </div>

        {priceItems.length > 0 && (
          <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Тарифы
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {priceItems.map((item) => (
                <div key={item.label} className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-semibold text-slate-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 pt-2">
        <Link
          href={`/tours/${encodeURIComponent(tour.round)}`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
        >
          {tour.noSeats ? 'Перейти к бронированию' : 'Выбрать места в вагоне'}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  )
}

export default async function CatalogPage() {
  let tours: PublicTour[] = []
  let loadError: string | null = null

  try {
    tours = await getTours()
  } catch (err) {
    loadError = err instanceof Error ? err.message : 'Не удалось загрузить каталог туров'
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-sky-700 to-slate-900 p-6 text-white shadow-sm sm:flex-row sm:items-center sm:p-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Каталог туров BaikalTrain
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-sky-100">
            Доступные рейсы из партнёрского API BaikalTrain (песочница). Выберите рейс, чтобы
            посмотреть схему вагонов, дополнительные услуги и оформить предбронь.
          </p>
        </div>
        <div className="shrink-0 rounded-xl bg-white/10 px-4 py-3 text-sm backdrop-blur">
          <div className="text-sky-200">Найдено рейсов</div>
          <div className="text-2xl font-bold">{tours.length}</div>
        </div>
      </div>

      {loadError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h2 className="font-semibold">Ошибка загрузки каталога</h2>
            <p className="mt-1 text-sm">{loadError}</p>
          </div>
        </div>
      ) : tours.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600">
          Нет доступных туров для бронирования.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {tours.map((tour) => (
            <TourCard key={tour.round} tour={tour} />
          ))}
        </div>
      )}
    </div>
  )
}
