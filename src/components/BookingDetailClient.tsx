'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  PortalDocType,
  type BookingInfo,
  type Service,
} from '@baikaltrain/agent-api'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileArchive,
  FileText,
  RefreshCw,
  XCircle,
  User,
  Building2,
} from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import {
  canCancelBooking,
  canConfirmBooking,
  canDownloadDocs,
  formatIrkutskDateTime,
  getPrebookExpiresAt,
} from '@/lib/booking-helpers'
import { formatRub, SEAT_CATEGORY_LABELS } from '@/lib/pricing'

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return '00:00'
  const totalSec = Math.floor(msRemaining / 1000)
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`
}

export function BookingDetailClient({
  initialBooking,
  services,
  estimatedTotal,
}: {
  initialBooking: BookingInfo
  services: Service[]
  estimatedTotal: number | null
}) {
  const router = useRouter()
  const [booking, setBooking] = useState<BookingInfo>(initialBooking)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  const expiresAt = useMemo(() => getPrebookExpiresAt(booking), [booking])
  const isConfirmable = canConfirmBooking(booking)
  const isCancellable = canCancelBooking(booking)
  const isDocsAvailable = canDownloadDocs(booking)

  const serviceByNom = useMemo(
    () => new Map(services.map((s) => [s.nom, s])),
    [services],
  )

  useEffect(() => {
    if (!expiresAt) return
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [expiresAt])

  const msRemaining = expiresAt ? expiresAt.getTime() - nowMs : null
  const isExpired = msRemaining !== null && msRemaining <= 0

  const refreshBooking = async () => {
    setError(null)
    setActionLoading('refresh')
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.bookID)}`, {
        cache: 'no-store',
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error?.message || 'Не удалось обновить заявку')
        return
      }
      setBooking(data.bookInfo)
    } catch {
      setError('Ошибка сети при обновлении заявки')
    } finally {
      setActionLoading(null)
    }
  }

  const handleConfirm = async () => {
    setError(null)
    setSuccessNotice(null)
    setActionLoading('confirm')
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.bookID)}/confirm`, {
        method: 'POST',
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error?.message || 'Не удалось подтвердить бронь')
        return
      }
      setBooking(data.bookInfo)
      setSuccessNotice('Бронь успешно подтверждена и переведена в статус «Оформлена».')
      router.refresh()
    } catch {
      setError('Ошибка сети при подтверждении брони')
    } finally {
      setActionLoading(null)
    }
  }

  const handleCancel = async () => {
    setError(null)
    setSuccessNotice(null)
    setActionLoading('cancel')
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.bookID)}/cancel`, {
        method: 'POST',
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error?.message || 'Не удалось отменить заявку')
        return
      }
      setBooking(data.bookInfo)
      setSuccessNotice('Заявка аннулирована, места освобождены.')
      router.refresh()
    } catch {
      setError('Ошибка сети при отмене заявки')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDownloadDocs = async (
    types: PortalDocType[],
    label: string,
    defaultFilename: string,
  ) => {
    setError(null)
    setSuccessNotice(null)
    setActionLoading(`doc-${types.join(',')}`)
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(booking.bookID)}/docs?download=true`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            docs: types.map((typeDocs) => ({
              typeDocs,
              getDocs: true,
              sendDocs: false,
            })),
          }),
        },
      )

      if (!res.ok) {
        const errData = await res.json().catch(() => null)
        setError(errData?.error?.message || `Не удалось скачать: ${label}`)
        return
      }

      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="([^"]+)"/)
      const filename = match?.[1] || defaultFilename

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setSuccessNotice(`Файл ${filename} загружен (${blob.size} байт).`)
    } catch {
      setError(`Ошибка сети при скачивании: ${label}`)
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-2xl font-bold text-slate-900">
                Заявка {booking.bookID}
              </h1>
              <StatusBadge booking={booking} />
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Рейс <strong>{booking.tourNom}</strong> · Отправление:{' '}
              <strong>{formatIrkutskDateTime(booking.tourDate)}</strong> (Иркутск)
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Статус заявки: <code>{booking.status}</code> · Портальный статус:{' '}
              <code>{booking.portalStatus ?? 'null'}</code> · Создана:{' '}
              {formatIrkutskDateTime(booking.bookDate)}
              {booking.portalEndOrderDate
                ? ` · Подтверждена: ${formatIrkutskDateTime(booking.portalEndOrderDate)}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshBooking}
              disabled={actionLoading !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${actionLoading === 'refresh' ? 'animate-spin' : ''}`}
              />
              Обновить
            </button>

            {isConfirmable && (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={actionLoading !== null || isExpired}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {actionLoading === 'confirm' ? 'Подтверждаем...' : 'Подтвердить бронь'}
              </button>
            )}

            {isCancellable && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={actionLoading !== null}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" />
                {actionLoading === 'cancel' ? 'Отменяем...' : 'Отменить бронь'}
              </button>
            )}
          </div>
        </div>

        {/* Active Draft TTL Banner */}
        {isConfirmable && expiresAt && (
          <div
            className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
              isExpired
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm">
              <Clock className="h-5 w-5 shrink-0" />
              <div>
                <div className="font-semibold">
                  {isExpired
                    ? 'Срок действия предброни истёк'
                    : 'Места удерживаются за предбронью (TTL)'}
                </div>
                <div className="text-xs opacity-80">
                  TTL: {booking.ttlPreBookPortal} сек · Действует до{' '}
                  {formatIrkutskDateTime(expiresAt.toISOString())} (Иркутск)
                </div>
              </div>
            </div>
            <div className="font-mono text-2xl font-bold">
              {msRemaining !== null ? formatCountdown(msRemaining) : '—'}
            </div>
          </div>
        )}

        {/* Pre-calculated estimate comparison banner */}
        {estimatedTotal !== null && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
              estimatedTotal === booking.sumBill
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <span>
              Сверка стоимости: предварительный расчёт{' '}
              <strong>{formatRub(estimatedTotal)}</strong> vs итог API{' '}
              <strong>{formatRub(booking.sumBill)}</strong>
            </span>
            <span className="font-semibold">
              {estimatedTotal === booking.sumBill ? 'Совпадает точно' : 'Есть расхождение'}
            </span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successNotice && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successNotice}</span>
          </div>
        )}
      </div>

      {/* Documents Download Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Документы по заявке</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {isDocsAvailable
                ? 'Доступно скачивание PDF-документов и общего ZIP-архива.'
                : isConfirmable
                  ? 'Подтвердите предбронь, чтобы сформировать и скачать билеты, подтверждение и счёт.'
                  : 'Документы недоступны для аннулированной заявки.'}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!isDocsAvailable || actionLoading !== null}
            onClick={() =>
              handleDownloadDocs(
                [PortalDocType.Tickets],
                'Билеты (PDF)',
                `${booking.bookID}-tickets.pdf`,
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-sky-400 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileText className="h-4 w-4 text-sky-600" />
            Билеты (PDF)
          </button>

          <button
            type="button"
            disabled={!isDocsAvailable || actionLoading !== null}
            onClick={() =>
              handleDownloadDocs(
                [PortalDocType.Confirmation],
                'Подтверждение (PDF)',
                `${booking.bookID}-confirmation.pdf`,
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-sky-400 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-4 w-4 text-sky-600" />
            Подтверждение (PDF)
          </button>

          <button
            type="button"
            disabled={!isDocsAvailable || actionLoading !== null}
            onClick={() =>
              handleDownloadDocs(
                [PortalDocType.Invoice],
                'Счёт (PDF)',
                `${booking.bookID}-invoice.pdf`,
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-sky-400 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileText className="h-4 w-4 text-sky-600" />
            Счёт на оплату (PDF)
          </button>

          <button
            type="button"
            disabled={!isDocsAvailable || actionLoading !== null}
            onClick={() =>
              handleDownloadDocs(
                [PortalDocType.Tickets, PortalDocType.Confirmation, PortalDocType.Invoice],
                'Все документы (ZIP)',
                `${booking.bookID}-documents.zip`,
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileArchive className="h-4 w-4" />
            Скачать всё (ZIP)
          </button>
        </div>
      </section>

      {/* Financial & Metadata Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Building2 className="h-4 w-4 text-sky-600" />
            Финансы и договор
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Сумма заявки</dt>
              <dd className="text-lg font-bold text-slate-900">{formatRub(booking.sumBill)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Комиссия агента</dt>
              <dd className="font-semibold text-emerald-700">{formatRub(booking.commission)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Количество мест</dt>
              <dd className="font-medium text-slate-900">{booking.countSeats}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-2">
              <dt className="text-slate-500">Контрагент</dt>
              <dd className="text-right font-medium text-slate-900">
                {booking.counterparty || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Организация</dt>
              <dd className="text-right font-medium text-slate-900">{booking.org || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Договор</dt>
              <dd className="font-mono text-xs text-slate-700">
                {booking.contractNumberID || '—'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <User className="h-4 w-4 text-sky-600" />
            Контактное лицо и примечания
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Имя</dt>
              <dd className="font-medium text-slate-900">{booking.extra?.name || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Телефон</dt>
              <dd className="font-medium text-slate-900">{booking.extra?.phone || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{booking.extra?.email || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-2">
              <dt className="text-slate-500">Комментарий</dt>
              <dd className="text-right text-slate-800">{booking.description || '—'}</dd>
            </div>
            {booking.ttlInfo?.dateEndTour && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Закрытие продаж рейса</dt>
                <dd className="text-slate-800">
                  {formatIrkutskDateTime(booking.ttlInfo.dateEndTour)}
                </dd>
              </div>
            )}
            {booking.ttlInfo?.dateEndFoodTour && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Закрытие заказа питания</dt>
                <dd className="text-slate-800">
                  {formatIrkutskDateTime(booking.ttlInfo.dateEndFoodTour)}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Passengers Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Пассажиры ({booking.seats?.length ?? booking.countSeats})
          </h2>
        </div>

        {!booking.seats || booking.seats.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">Нет детальных данных по пассажирам.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Место</th>
                  <th className="px-4 py-3">Пассажир</th>
                  <th className="px-4 py-3">Тариф</th>
                  <th className="px-4 py-3">Опции и услуги</th>
                  <th className="px-4 py-3">Статус места</th>
                  <th className="px-4 py-3 text-right">Стоимость</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {booking.seats.map((seat, idx) => (
                  <tr key={seat.ticketID || `${seat.wagon}-${seat.seat}-${idx}`}>
                    <td className="px-4 py-3.5 align-top">
                      {seat.wagon || seat.seat ? (
                        <div>
                          <div className="font-semibold text-slate-900">
                            Вагон {seat.wagon}, место {seat.seat}
                          </div>
                          {seat.seatType && (
                            <div className="text-xs text-slate-500">{seat.seatType}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-indigo-700">
                          Без выбора места
                        </span>
                      )}
                      {seat.ticketID && (
                        <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {seat.ticketID}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium text-slate-900">{seat.fio || '—'}</div>
                      <div className="text-xs text-slate-500">
                        Д.р.: {seat.birthday || '—'}
                        {seat.phone ? ` · ${seat.phone}` : ''}
                      </div>
                      {seat.infant && (
                        <div className="mt-1 text-xs text-sky-700">
                          Младенец: {seat.infantFIO || 'да'}
                          {seat.infantBirthday ? ` (${seat.infantBirthday})` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-slate-700">
                      {SEAT_CATEGORY_LABELS[seat.category] || seat.category}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                      <div className="space-y-1">
                        {seat.needBus && (
                          <span className="inline-block rounded bg-sky-50 px-2 py-0.5 font-medium text-sky-800">
                            Автобусный трансфер
                          </span>
                        )}
                        {seat.services.length > 0 && (
                          <ul className="space-y-0.5">
                            {seat.services.map((nom) => {
                              const svc = serviceByNom.get(nom)
                              return (
                                <li key={nom}>
                                  • {svc ? `${svc.namePrint} (${formatRub(svc.price)})` : nom}
                                </li>
                              )
                            })}
                          </ul>
                        )}
                        {!seat.needBus && seat.services.length === 0 && (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {seat.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <div className="font-semibold text-slate-900">{formatRub(seat.sum)}</div>
                      {seat.commission > 0 && (
                        <div className="text-[11px] text-slate-500">
                          Ком.: {formatRub(seat.commission)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
