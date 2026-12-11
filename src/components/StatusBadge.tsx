import type { BookingInfo } from '@baikaltrain/agent-api'
import { getBookingStateBadge } from '@/lib/booking-helpers'

const TONE_CLASSES = {
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
} as const

export function StatusBadge({
  booking,
}: {
  booking: Pick<BookingInfo, 'status' | 'portalStatus'>
}) {
  const { label, tone } = getBookingStateBadge(booking)
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  )
}
