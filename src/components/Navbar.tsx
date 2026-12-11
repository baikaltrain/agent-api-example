import Link from 'next/link'
import { TrainFront, Ticket, User, LogIn } from 'lucide-react'
import { getSessionUser } from '@/lib/auth'
import { LogoutButton } from '@/components/LogoutButton'

export async function Navbar() {
  const user = await getSessionUser()
  const isSandbox = (process.env.BAIKALTRAIN_API_URL || 'sandbox').includes('sandbox')

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
              <TrainFront className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  BaikalTrain Partner
                </span>
                {isSandbox && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    Sandbox
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">Бронирование туров КБЖД</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Каталог рейсов
            </Link>
            <Link
              href="/bookings"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <Ticket className="h-4 w-4 text-sky-600" />
              Мои бронирования
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden text-right md:block">
                <div className="flex items-center justify-end gap-1.5 text-sm font-medium text-slate-900">
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  {user.displayName}
                </div>
                <div className="text-xs text-slate-500">{user.role}</div>
              </div>
              <LogoutButton />
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
            >
              <LogIn className="h-4 w-4" />
              Войти
            </Link>
          )}
        </div>
      </div>

      {/* Mobile navigation */}
      <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2 sm:hidden">
        <Link
          href="/"
          className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Каталог рейсов
        </Link>
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Ticket className="h-3.5 w-3.5 text-sky-600" />
          Мои бронирования
        </Link>
      </div>
    </header>
  )
}
