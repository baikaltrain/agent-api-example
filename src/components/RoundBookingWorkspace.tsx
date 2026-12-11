'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  SeatCategory,
  WAGON_COLORS,
  type PublicPrebookingRequest,
  type PublicTour,
  type RoundData,
  type Service,
  type Wagon as WagonType,
  type WagonPlanItem,
} from '@baikaltrain/agent-api'
import { Wagon } from '@baikaltrain/agent-api/react'
import {
  AlertCircle,
  Armchair,
  Baby,
  Bus,
  CheckCircle2,
  Info,
  Lock,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react'
import type { SessionUser } from '@/lib/auth'
import {
  calculatePassengerPrice,
  formatRub,
  getAvailableCategories,
} from '@/lib/pricing'

interface PassengerDraft {
  id: string
  wagonNom: string
  seat: string
  seatType: string
  category: SeatCategory
  fio: string
  birthday: string
  phone: string
  needBus: boolean
  infant: boolean
  infantFIO: string
  infantBirthday: string
  services: string[]
}

function makeDraftId(wagonNom: string, seat: string) {
  return `${wagonNom}::${seat}`
}

function sortWagons(wagons: WagonType[]): WagonType[] {
  return [...wagons].sort((a, b) => {
    const na = Number(a.wagonNom)
    const nb = Number(b.wagonNom)
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb
    return a.wagonNom.localeCompare(b.wagonNom, 'ru')
  })
}

function groupServicesByType(services: Service[]): Array<[string, Service[]]> {
  const map = new Map<string, Service[]>()
  for (const svc of services) {
    const key = svc.type || 'Дополнительные услуги'
    const list = map.get(key) ?? []
    list.push(svc)
    map.set(key, list)
  }
  return Array.from(map.entries())
}

export function RoundBookingWorkspace({
  roundCode,
  round,
  tour,
  user,
}: {
  roundCode: string
  round: RoundData
  tour: PublicTour | null
  user: SessionUser | null
}) {
  const router = useRouter()
  const sortedWagons = useMemo(() => sortWagons(round.wagons), [round.wagons])
  const [activeWagonNom, setActiveWagonNom] = useState<string>(sortedWagons[0]?.wagonNom ?? '')
  const serviceGroups = useMemo(() => groupServicesByType(round.services), [round.services])

  const defaultNoSeatsCategory = useMemo(() => {
    const opts = getAvailableCategories({ round })
    return opts[0]?.category ?? SeatCategory.Adult
  }, [round])

  const [passengers, setPassengers] = useState<PassengerDraft[]>(() => {
    if (round.noSeats && round.allVacantNumberOfSeats > 0) {
      return [
        {
          id: 'noseat-1',
          wagonNom: '',
          seat: '',
          seatType: '',
          category: defaultNoSeatsCategory,
          fio: '',
          birthday: '',
          phone: '',
          needBus: round.busShip,
          infant: false,
          infantFIO: '',
          infantBirthday: '',
          services: [],
        },
      ]
    }
    return []
  })

  const [contactName, setContactName] = useState(user?.displayName ?? '')
  const [contactPhone, setContactPhone] = useState(user?.phone ?? '')
  const [contactEmail, setContactEmail] = useState(user?.email ?? '')
  const [description, setDescription] = useState('')
  const [promo, setPromo] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const activeWagon = useMemo(
    () => sortedWagons.find((w) => w.wagonNom === activeWagonNom) ?? sortedWagons[0] ?? null,
    [sortedWagons, activeWagonNom],
  )

  const wagonByNom = useMemo(
    () => new Map(sortedWagons.map((w) => [w.wagonNom, w])),
    [sortedWagons],
  )

  const selectedSeatsInActiveWagon = useMemo(() => {
    if (!activeWagon) return []
    return passengers
      .filter((p) => p.wagonNom === activeWagon.wagonNom)
      .map((p) => p.seat)
  }, [passengers, activeWagon])

  const handleSeatClick = (seat: string, item: WagonPlanItem) => {
    if (!activeWagon) return
    const id = makeDraftId(activeWagon.wagonNom, seat)
    setPassengers((prev) => {
      const exists = prev.some((p) => p.id === id)
      if (exists) {
        return prev.filter((p) => p.id !== id)
      }
      const categories = getAvailableCategories({ round, wagon: activeWagon, item })
      const defaultCat = categories[0]?.category ?? SeatCategory.Adult
      return [
        ...prev,
        {
          id,
          wagonNom: activeWagon.wagonNom,
          seat,
          seatType: item.seatType,
          category: defaultCat,
          fio: '',
          birthday: '',
          phone: '',
          needBus: round.busShip,
          infant: false,
          infantFIO: '',
          infantBirthday: '',
          services: [],
        },
      ]
    })
    setSubmitError(null)
  }

  const handleNoSeatsCountChange = (delta: number) => {
    setPassengers((prev) => {
      const nextCount = Math.max(1, Math.min(round.allVacantNumberOfSeats, prev.length + delta))
      if (nextCount === prev.length) return prev
      if (nextCount < prev.length) {
        return prev.slice(0, nextCount)
      }
      const next = [...prev]
      while (next.length < nextCount) {
        next.push({
          id: `noseat-${Date.now()}-${next.length + 1}`,
          wagonNom: '',
          seat: '',
          seatType: '',
          category: defaultNoSeatsCategory,
          fio: '',
          birthday: '',
          phone: '',
          needBus: round.busShip,
          infant: false,
          infantFIO: '',
          infantBirthday: '',
          services: [],
        })
      }
      return next
    })
  }

  const updatePassenger = (id: string, patch: Partial<PassengerDraft>) => {
    setPassengers((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  const togglePassengerService = (id: string, serviceNom: string) => {
    setPassengers((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p
        const has = p.services.includes(serviceNom)
        return {
          ...p,
          services: has ? p.services.filter((s) => s !== serviceNom) : [...p.services, serviceNom],
        }
      }),
    )
  }

  const removePassenger = (id: string) => {
    setPassengers((prev) => {
      if (round.noSeats && prev.length <= 1) return prev
      return prev.filter((p) => p.id !== id)
    })
  }

  const fillDemoData = () => {
    const sampleNames = [
      { fio: 'Иванов Иван Иванович', birthday: '1988-05-14', phone: '+79001234567' },
      { fio: 'Иванова Мария Сергеевна', birthday: '1990-09-22', phone: '+79001234568' },
      { fio: 'Иванов Артём Иванович', birthday: '2016-03-10', phone: '+79001234567' },
    ]
    setPassengers((prev) =>
      prev.map((p, idx) => {
        const sample = sampleNames[idx % sampleNames.length]
        return {
          ...p,
          fio: p.fio || sample.fio,
          birthday: p.birthday || sample.birthday,
          phone: p.phone || sample.phone,
        }
      }),
    )
    if (!contactName) setContactName(user?.displayName || 'Петрова Анна')
    if (!contactPhone) setContactPhone(user?.phone || '+79007654321')
    if (!contactEmail) setContactEmail(user?.email || 'agent@example.com')
    if (!description) setDescription('Тестовая заявка из прототипа')
  }

  const passengerCalculations = useMemo(() => {
    return passengers.map((p) => {
      const wagon = round.noSeats ? null : (wagonByNom.get(p.wagonNom) ?? null)
      const item =
        !round.noSeats && wagon
          ? (wagon.wagonSeatsPlan.find((el) => el.seat === p.seat) ?? null)
          : null
      const categories = getAvailableCategories({ round, wagon, item })
      const breakdown = calculatePassengerPrice({
        round,
        tour,
        category: p.category,
        wagon,
        item,
        needBus: p.needBus,
        serviceNoms: p.services,
      })
      return { passenger: p, wagon, item, categories, breakdown }
    })
  }, [passengers, round, tour, wagonByNom])

  const grandTotal = useMemo(
    () => passengerCalculations.reduce((acc, row) => acc + row.breakdown.total, 0),
    [passengerCalculations],
  )

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitError(null)

    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/tours/${roundCode}`)}`)
      return
    }

    if (passengers.length === 0) {
      setSubmitError('Выберите хотя бы одно место для оформления предброни')
      return
    }

    for (let i = 0; i < passengers.length; i++) {
      const p = passengers[i]
      if (!p.fio.trim()) {
        setSubmitError(`Укажите ФИО пассажира #${i + 1}`)
        return
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.birthday)) {
        setSubmitError(`Укажите дату рождения пассажира #${i + 1} в формате ГГГГ-ММ-ДД`)
        return
      }
      if (round.infant && p.infant && (!p.infantFIO.trim() || !p.infantBirthday)) {
        setSubmitError(`Заполните ФИО и дату рождения младенца для пассажира #${i + 1}`)
        return
      }
    }

    const payload: PublicPrebookingRequest = {
      round: roundCode,
      noSeats: round.noSeats,
      count: round.noSeats ? passengers.length : 0,
      description: description.trim(),
      promo: promo.trim(),
      seats: passengers.map((p) => ({
        wagon: round.noSeats ? '' : p.wagonNom,
        seat: round.noSeats ? '' : p.seat,
        ticketID: '',
        isReturn: false,
        category: p.category,
        fio: p.fio.trim(),
        birthday: p.birthday,
        phone: p.phone.trim(),
        needBus: round.busShip ? p.needBus : false,
        infant: round.infant ? p.infant : false,
        infantFIO: round.infant && p.infant ? p.infantFIO.trim() : '',
        infantBirthday: round.infant && p.infant ? p.infantBirthday : '',
        services: p.services,
      })),
      extra: {
        name: contactName.trim(),
        phone: contactPhone.trim(),
        email: contactEmail.trim(),
      },
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?next=${encodeURIComponent(`/tours/${roundCode}`)}`)
          return
        }
        setSubmitError(data?.error?.message || 'Не удалось создать предбронь')
        return
      }

      const bookId = data.bookInfo?.bookID
      if (!bookId) {
        setSubmitError('Сервер не вернул номер созданной заявки')
        return
      }

      router.push(`/bookings/${encodeURIComponent(bookId)}?estimated=${grandTotal}`)
      router.refresh()
    } catch {
      setSubmitError('Ошибка сети при создании предброни')
    } finally {
      setSubmitting(false)
    }
  }

  const activeCaption = useMemo(() => {
    if (!activeWagon) return null
    return activeWagon.wagonSeatsPlan.find((el) => el.isCaption)?.textLabel || null
  }, [activeWagon])

  const activeWagonPrices = useMemo(() => {
    if (!activeWagon) return []
    return round.prices.filter((p) => p.wagonClass === activeWagon.wagonClass)
  }, [activeWagon, round.prices])

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left column: Seat selection / count picker + Passenger forms */}
      <div className="space-y-6 lg:col-span-8">
        {/* Step 1: Seat Selection or No-Seats Counter */}
        {round.noSeats ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  1. Выбор количества пассажиров
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Этот рейс бронируется без выбора конкретных мест на схеме (
                  <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">noSeats: true</code>).
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <button
                  type="button"
                  onClick={() => handleNoSeatsCountChange(-1)}
                  disabled={passengers.length <= 1}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Уменьшить количество пассажиров"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-8 text-center text-lg font-bold text-slate-900">
                  {passengers.length}
                </span>
                <button
                  type="button"
                  onClick={() => handleNoSeatsCountChange(1)}
                  disabled={passengers.length >= round.allVacantNumberOfSeats}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Увеличить количество пассажиров"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {round.prices.length > 0 && (
              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Тарифы рейса
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {round.prices.map((pr, idx) => (
                    <div
                      key={`${pr.wagonClass}-${pr.seatType}-${pr.category}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <span className="text-slate-700">
                        {pr.category}
                        {pr.seatType ? (
                          <span className="ml-1 text-xs text-slate-400">({pr.seatType})</span>
                        ) : null}
                      </span>
                      <span className="font-semibold text-slate-900">{formatRub(pr.price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  1. Выберите вагон и места на схеме
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Нажимайте на свободные синие места, чтобы добавить или убрать пассажиров.
                </p>
              </div>
              <div className="text-sm font-medium text-sky-700">
                Выбрано мест: <strong>{passengers.length}</strong>
              </div>
            </div>

            {/* Wagon Tabs */}
            <div className="mb-4 flex flex-wrap gap-2">
              {sortedWagons.map((w) => {
                const isActive = activeWagon?.wagonNom === w.wagonNom
                const selectedInWagon = passengers.filter((p) => p.wagonNom === w.wagonNom).length
                return (
                  <button
                    key={w.wagonNom}
                    type="button"
                    onClick={() => setActiveWagonNom(w.wagonNom)}
                    className={`flex flex-col items-start rounded-xl border px-4 py-2.5 text-left transition ${
                      isActive
                        ? 'border-sky-600 bg-sky-50 text-sky-900 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span>{w.objectName || `Вагон ${w.wagonNom}`}</span>
                      {selectedInWagon > 0 && (
                        <span className="rounded-full bg-teal-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                          {selectedInWagon}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {w.wagonClass} · свободно {w.wagonVacantNumberOfSeats} из{' '}
                      {w.wagonNumberOfSeats}
                    </div>
                  </button>
                )
              })}
            </div>

            {activeWagon && (
              <div className="space-y-4">
                {(activeCaption || activeWagon.objectDescription) && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    {activeCaption && <div className="font-semibold text-slate-900">{activeCaption}</div>}
                    {activeWagon.objectDescription && (
                      <p className="mt-1 whitespace-pre-line text-xs text-slate-600">
                        {activeWagon.objectDescription.trim()}
                      </p>
                    )}
                  </div>
                )}

                {/* Official <Wagon /> React component from @baikaltrain/agent-api/react */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-3">
                  <div className="min-w-[680px]">
                    <Wagon
                      wagon={activeWagon}
                      selected={selectedSeatsInActiveWagon}
                      onSeatClick={handleSeatClick}
                    />
                  </div>
                </div>

                {/* Color Legend matching WAGON_COLORS */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: WAGON_COLORS.seatVacant }}
                    />
                    Свободно
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: WAGON_COLORS.seatSelected }}
                    />
                    Выбрано вами
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-sm opacity-60"
                      style={{ backgroundColor: WAGON_COLORS.seatOccupied }}
                    />
                    Занято
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: WAGON_COLORS.seatNotForSale }}
                    />
                    Не продаётся
                  </span>
                </div>

                {activeWagonPrices.length > 0 && (
                  <details className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm">
                    <summary className="cursor-pointer font-medium text-slate-700">
                      Справочник цен для «{activeWagon.wagonClass}» ({activeWagonPrices.length})
                    </summary>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {activeWagonPrices.map((pr, idx) => (
                        <div
                          key={`${pr.seatType}-${pr.category}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 text-xs"
                        >
                          <span className="text-slate-600">
                            {pr.seatType} · <strong>{pr.category}</strong>
                          </span>
                          <span className="shrink-0 font-semibold text-slate-900">
                            {formatRub(pr.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </section>
        )}

        {/* Step 2: Passengers Details & Additional Services */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                2. Данные пассажиров и доп. услуги
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Для выпуска билета в 1С обязательны ФИО и дата рождения каждого пассажира.
              </p>
            </div>
            {passengers.length > 0 && (
              <button
                type="button"
                onClick={fillDemoData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Заполнить тестовыми данными
              </button>
            )}
          </div>

          {passengerCalculations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
              <Armchair className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              Выберите хотя бы одно свободное место на схеме вагона выше.
            </div>
          ) : (
            <div className="space-y-5">
              {passengerCalculations.map(({ passenger, categories, breakdown }, index) => (
                <div
                  key={passenger.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">
                        {index + 1}
                      </span>
                      {round.noSeats ? (
                        <span className="text-sm font-semibold text-slate-900">
                          Пассажир #{index + 1} · без выбора места
                        </span>
                      ) : (
                        <span className="text-sm font-semibold text-slate-900">
                          Вагон {passenger.wagonNom}, место {passenger.seat}
                          {passenger.seatType && (
                            <span className="ml-1.5 font-normal text-slate-500">
                              ({passenger.seatType})
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-slate-900">
                        {formatRub(breakdown.total)}
                      </span>
                      {(!round.noSeats || passengers.length > 1) && (
                        <button
                          type="button"
                          onClick={() => removePassenger(passenger.id)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Удалить пассажира"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        ФИО пассажира *
                      </label>
                      <input
                        type="text"
                        required
                        value={passenger.fio}
                        onChange={(e) => updatePassenger(passenger.id, { fio: e.target.value })}
                        placeholder="Иванов Иван Иванович"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Дата рождения *
                      </label>
                      <input
                        type="date"
                        required
                        value={passenger.birthday}
                        onChange={(e) =>
                          updatePassenger(passenger.id, { birthday: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Телефон пассажира
                      </label>
                      <input
                        type="tel"
                        value={passenger.phone}
                        onChange={(e) => updatePassenger(passenger.id, { phone: e.target.value })}
                        placeholder="+79001234567"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Тариф (категория)
                      </label>
                      <select
                        value={passenger.category}
                        onChange={(e) =>
                          updatePassenger(passenger.id, {
                            category: e.target.value as SeatCategory,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                      >
                        {categories.map((opt) => (
                          <option key={opt.category} value={opt.category}>
                            {opt.label} — {formatRub(opt.price)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Bus & Infant toggles */}
                  {(round.busShip || round.infant) && (
                    <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-200 pt-3">
                      {round.busShip && (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={passenger.needBus}
                            onChange={(e) =>
                              updatePassenger(passenger.id, { needBus: e.target.checked })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                          />
                          <Bus className="h-4 w-4 text-sky-600" />
                          <span>
                            Автобусный трансфер (+{formatRub(tour?.busPrice ?? 0)})
                          </span>
                        </label>
                      )}

                      {round.infant && (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={passenger.infant}
                            onChange={(e) =>
                              updatePassenger(passenger.id, { infant: e.target.checked })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                          />
                          <Baby className="h-4 w-4 text-sky-600" />
                          <span>С младенцем без места</span>
                        </label>
                      )}
                    </div>
                  )}

                  {round.infant && passenger.infant && (
                    <div className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-sky-200 bg-sky-50/50 p-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          ФИО младенца *
                        </label>
                        <input
                          type="text"
                          required
                          value={passenger.infantFIO}
                          onChange={(e) =>
                            updatePassenger(passenger.id, { infantFIO: e.target.value })
                          }
                          placeholder="Иванов Петя Иванович"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Дата рождения младенца *
                        </label>
                        <input
                          type="date"
                          required
                          value={passenger.infantBirthday}
                          onChange={(e) =>
                            updatePassenger(passenger.id, { infantBirthday: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* Additional Services (Meals, etc.) */}
                  {serviceGroups.length > 0 && (
                    <div className="mt-4 border-t border-slate-200 pt-3">
                      <details open={index === 0}>
                        <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                          <Utensils className="h-3.5 w-3.5 text-sky-600" />
                          Дополнительные услуги / питание (выбрано: {passenger.services.length})
                        </summary>
                        <div className="mt-3 space-y-3">
                          {serviceGroups.map(([groupName, items]) => (
                            <div key={groupName}>
                              <div className="mb-1.5 text-xs font-semibold text-slate-700">
                                {groupName}
                              </div>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {items.map((svc) => {
                                  const checked = passenger.services.includes(svc.nom)
                                  return (
                                    <label
                                      key={svc.nom}
                                      className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs transition ${
                                        checked
                                          ? 'border-sky-500 bg-sky-50/70'
                                          : 'border-slate-200 bg-white hover:border-slate-300'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          togglePassengerService(passenger.id, svc.nom)
                                        }
                                        className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-baseline justify-between gap-2">
                                          <span className="font-medium text-slate-900">
                                            {svc.namePrint || svc.service}
                                          </span>
                                          <span className="shrink-0 font-semibold text-sky-700">
                                            +{formatRub(svc.price)}
                                          </span>
                                        </div>
                                        {svc.info && (
                                          <p className="mt-0.5 text-[11px] text-slate-500">
                                            {svc.info}
                                          </p>
                                        )}
                                      </div>
                                    </label>
                                  )
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Step 3: Contact Person (extra) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">3. Контактное лицо и комментарий</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Данные передаются в объект <code className="rounded bg-slate-100 px-1 text-xs">extra</code> заявки.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Имя контактного лица *
              </label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Петрова Анна"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Телефон *</label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+79007654321"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="agent@example.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Комментарий к заявке
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Например: Семья Ивановых"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Промокод (опционально)
              </label>
              <input
                type="text"
                value={promo}
                onChange={(e) => setPromo(e.target.value)}
                placeholder=""
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Right column: Sticky Calculation & Submit */}
      <aside className="lg:col-span-4">
        <div className="sticky top-24 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Расчёт стоимости</h2>

          {passengerCalculations.length === 0 ? (
            <p className="text-sm text-slate-500">
              Выберите места, чтобы увидеть детальный расчёт стоимости.
            </p>
          ) : (
            <div className="space-y-3">
              {passengerCalculations.map(({ passenger, breakdown }, idx) => (
                <div
                  key={passenger.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>
                      {round.noSeats
                        ? `Пассажир #${idx + 1}`
                        : `Вагон ${passenger.wagonNom}, место ${passenger.seat}`}
                    </span>
                    <span>{formatRub(breakdown.total)}</span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-slate-600">
                    <div className="flex justify-between">
                      <span>Тариф ({passenger.category})</span>
                      <span>{formatRub(breakdown.basePrice)}</span>
                    </div>
                    {breakdown.servicesSum > 0 && (
                      <div className="flex justify-between">
                        <span>Доп. услуги ({passenger.services.length})</span>
                        <span>+{formatRub(breakdown.servicesSum)}</span>
                      </div>
                    )}
                    {breakdown.busSum > 0 && (
                      <div className="flex justify-between">
                        <span>Автобусный трансфер</span>
                        <span>+{formatRub(breakdown.busSum)}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              <div className="border-t border-slate-200 pt-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-slate-700">Итого к брони</span>
                  <span className="text-2xl font-bold text-slate-900">
                    {formatRub(grandTotal)}
                  </span>
                </div>
                <p className="mt-1 flex items-start gap-1.5 text-[11px] text-slate-500">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  Предварительный расчёт по формуле API; итоговую сумму и комиссию подтверждает 1С
                  в ответе предброни.
                </p>
              </div>
            </div>
          )}

          {submitError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {user ? (
            <button
              type="submit"
              disabled={submitting || passengers.length === 0}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Создаём предбронь...' : 'Создать предбронь'}
            </button>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
              <div className="flex items-start gap-2 text-xs text-amber-900">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>Для создания предброни необходимо войти в учётную запись партнёра.</span>
              </div>
              <Link
                href={`/login?next=${encodeURIComponent(`/tours/${roundCode}`)}`}
                className="inline-flex w-full items-center justify-center rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
              >
                Войти и продолжить
              </Link>
            </div>
          )}
        </div>
      </aside>
    </form>
  )
}
