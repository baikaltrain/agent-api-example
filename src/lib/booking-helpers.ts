import {
  BookingStatus,
  PortalStatus,
  type BookingInfo,
} from '@baikaltrain/agent-api'

export type DerivedBookingState =
  | 'active_draft'
  | 'confirmed'
  | 'closed'
  | 'cancelled_draft'
  | 'cancelled_confirmed'
  | 'other'

/**
 * Status precedence rule from BaikalTrain docs:
 * ALWAYS check `booking.status` BEFORE `booking.portalStatus`,
 * because cancelling a draft sets status="Аннулирована" while keeping portalStatus="Черновик".
 */
export function deriveBookingState(booking: Pick<BookingInfo, 'status' | 'portalStatus'>): DerivedBookingState {
  if (booking.status === BookingStatus.Cancelled) {
    return booking.portalStatus === PortalStatus.Confirmed
      ? 'cancelled_confirmed'
      : 'cancelled_draft'
  }
  if (booking.status === BookingStatus.Closed) {
    return 'closed'
  }
  if (booking.status === BookingStatus.InProgress) {
    if (booking.portalStatus === PortalStatus.Draft) return 'active_draft'
    if (booking.portalStatus === PortalStatus.Confirmed) return 'confirmed'
  }
  return 'other'
}

export function getBookingStateBadge(booking: Pick<BookingInfo, 'status' | 'portalStatus'>): {
  label: string
  tone: 'amber' | 'emerald' | 'slate' | 'rose'
} {
  const state = deriveBookingState(booking)
  switch (state) {
    case 'active_draft':
      return { label: 'Предбронь (черновик)', tone: 'amber' }
    case 'confirmed':
      return { label: 'Оформлена', tone: 'emerald' }
    case 'closed':
      return { label: 'Закрыта', tone: 'slate' }
    case 'cancelled_draft':
      return { label: 'Аннулирована (черновик)', tone: 'rose' }
    case 'cancelled_confirmed':
      return { label: 'Аннулирована', tone: 'rose' }
    default:
      return {
        label: booking.portalStatus
          ? `${booking.status} / ${booking.portalStatus}`
          : booking.status,
        tone: 'slate',
      }
  }
}

export function canConfirmBooking(booking: Pick<BookingInfo, 'status' | 'portalStatus'>): boolean {
  return deriveBookingState(booking) === 'active_draft'
}

export function canCancelBooking(booking: Pick<BookingInfo, 'status' | 'portalStatus'>): boolean {
  const state = deriveBookingState(booking)
  return state === 'active_draft' || state === 'confirmed'
}

export function canDownloadDocs(booking: Pick<BookingInfo, 'status' | 'portalStatus'>): boolean {
  const state = deriveBookingState(booking)
  return state === 'confirmed' || state === 'closed'
}

/**
 * Exact TTL expiration calculation from BaikalTrain docs:
 * ttlPreBookPortal seconds from `portalPreOrderDate ?? bookDate`.
 */
export function getPrebookExpiresAt(booking: BookingInfo): Date | null {
  if (!canConfirmBooking(booking)) return null
  if (!booking.ttlPreBookPortal || booking.ttlPreBookPortal <= 0) return null
  const start = booking.portalPreOrderDate ?? booking.bookDate
  if (!start) return null

  const startMs = Date.parse(start)
  if (Number.isNaN(startMs)) return null
  return new Date(startMs + booking.ttlPreBookPortal * 1000)
}

export function formatIrkutskDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Irkutsk',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function formatIrkutskDate(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return '—'
  const value = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)
    ? `${isoOrDate}T00:00:00+08:00`
    : isoOrDate
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return isoOrDate
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Irkutsk',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return dateStr
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}
