'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  BOOKING_STATUSES,
  type BookingInfo,
  type BookingStatus,
} from '@baikaltrain/agent-api'
import {
  AlertCircle,
  Calendar,
  Filter,
  RefreshCw,
  ArrowRight,
  Ticket,
} from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { addDaysToDateString, formatIrkutskDateTime } from '@/lib/booking-helpers'
import { formatRub } from '@/lib/pricing'

function getTodayIrkutsk(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Irkutsk',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function BookingsListClient({
  initialBookings,
  initialError,
}: {
  initialBookings: BookingInfo[]
  initialError: string | null
}) {
  const today = getTodayIrkutsk()
  const [bookings, setBookings] = useState<BookingInfo[]>(initialBookings)
  const [error, setError] = useState<string | null>(initialError)
  const [loading, setLoading] = useState(false)

  const [dateFilter, setDateFilter] = useState(false)
  const [dateFrom, setDateFrom] = useState(today)
  const [dateToInclusive, setDateToInclusive] = useState(today)
  const [statuses, setStatuses] = useState<BookingStatus[]>([...BOOKING_STATUSES])
  const [onlyMy, setOnlyMy] = useState(true)
  const [firstCount, setFirstCount] = useState<string>('50')

  const toggleStatus = (status: BookingStatus) => {
    setStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status],
    )
  }

  const runQuery = async (e?: FormEvent) => {
    e?.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const parsedCount = Number(firstCount)
      const body = {
        filter: {
          ...(parsedCount > 0 ? { firstCount: Math.floor(parsedCount) } : {}),
          dateFilter,
          ...(dateFilter && dateFrom ? { dateFrom } : {}),
          // API uses half-open interval [dateFrom, dateTo), so inclusive UI end date adds +1 day
          ...(dateFilter && dateToInclusive
            ? { dateTo: addDaysToDateString(dateToInclusive, 1) }
            : {}),
          onlyMy,
          status: statuses.length > 0 ? statuses : [...BOOKING_STATUSES],
        },
      }

      const res = await fetch('/api/bookings/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error?.message || 'Ошибка загрузки списка заявок')
        return
      }
      setBookings(data.booksInfo ?? [])
    } catch {
      setError('Ошибка сети при загрузке заявок')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Filter Form */}
      <form
        onSubmit={runQuery}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Filter className="h-4 w-4 text-sky-600" />
            Фильтры заявок
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Загрузка...' : 'Применить'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Date filter */}
          <div className="space-y-2 md:col-span-5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={dateFilter}
                onChange={(e) => setDateFilter(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
              <Calendar className="h-4 w-4 text-slate-400" />
              Фильтровать по дате создания (Иркутск, UTC+8)
            </label>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-slate-500">С даты (вкл.)</label>
                <input
                  type="date"
                  disabled={!dateFilter}
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">По дату (вкл.)</label>
                <input
                  type="date"
                  disabled={!dateFilter}
                  value={dateToInclusive}
                  onChange={(e) => setDateToInclusive(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Statuses */}
          <div className="space-y-2 md:col-span-4">
            <div className="text-sm font-medium text-slate-700">Статусы заявок</div>
            <div className="flex flex-wrap gap-2">
              {BOOKING_STATUSES.map((st) => {
                const checked = statuses.includes(st)
                return (
                  <label
                    key={st}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      checked
                        ? 'border-sky-500 bg-sky-50 text-sky-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStatus(st)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                    />
                    {st}
                  </label>
                )
              })}
            </div>
          </div>

          {/* Limit & OnlyMy */}
          <div className="space-y-2 md:col-span-3">
            <label className="block text-sm font-medium text-slate-700">
              Лимит записей
              <input
                type="number"
                min={1}
                max={200}
                value={firstCount}
                onChange={(e) => setFirstCount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={onlyMy}
                onChange={(e) => setOnlyMy(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
              />
              Только мои заявки (onlyMy)
            </label>
          </div>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Ticket className="mx-auto mb-3 h-8 w-8 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-900">Заявок не найдено</h2>
          <p className="mt-1 text-sm text-slate-500">
            Попробуйте изменить фильтры или оформите новое бронирование из каталога рейсов.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700"
          >
            Перейти в каталог рейсов
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Заявка</th>
                  <th className="px-4 py-3">Рейс / Дата тура</th>
                  <th className="px-4 py-3">Создана</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3 text-right">Мест</th>
                  <th className="px-4 py-3 text-right">Сумма</th>
                  <th className="px-4 py-3 text-right">Действие</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.bookID} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono font-semibold text-slate-900">
                      <Link
                        href={`/bookings/${encodeURIComponent(b.bookID)}`}
                        className="text-sky-700 hover:underline"
                      >
                        {b.bookID}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">{b.tourNom}</div>
                      <div className="text-xs text-slate-500">
                        {formatIrkutskDateTime(b.tourDate)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatIrkutskDateTime(b.bookDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge booking={b} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-slate-800">
                      {b.countSeats}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="font-semibold text-slate-900">{formatRub(b.sumBill)}</div>
                      {b.commission > 0 && (
                        <div className="text-[11px] text-slate-500">
                          Ком.: {formatRub(b.commission)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/bookings/${encodeURIComponent(b.bookID)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                      >
                        Открыть
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
