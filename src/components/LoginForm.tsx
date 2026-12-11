'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Lock, User, AlertCircle, Sparkles } from 'lucide-react'

interface DemoAccount {
  username: string
  password: string
  displayName: string
  role: string
}

export function LoginForm({
  nextPath,
  demoAccounts,
}: {
  nextPath: string
  demoAccounts: readonly DemoAccount[]
}) {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error?.message || 'Не удалось войти')
        return
      }
      const target = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/'
      router.push(target)
      router.refresh()
    } catch {
      setError('Ошибка сети при попытке входа')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-slate-900">Вход для партнёров</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Авторизуйтесь, чтобы оформлять предброни и управлять заявками
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-slate-700">
              Логин
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="agent"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
              Пароль
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Выполняется вход...' : 'Войти'}
          </button>
        </form>
      </div>

      {/* Credentials hint right on the login screen */}
      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-sky-900">
          <Sparkles className="h-4 w-4 text-sky-600" />
          Тестовые учётные записи (демо-вход)
        </div>
        <div className="space-y-2.5">
          {demoAccounts.map((acc) => (
            <div
              key={acc.username}
              className="flex items-center justify-between gap-3 rounded-xl border border-sky-100 bg-white px-3.5 py-2.5 text-sm"
            >
              <div>
                <div className="font-medium text-slate-900">
                  {acc.displayName}{' '}
                  <span className="text-xs font-normal text-slate-500">({acc.role})</span>
                </div>
                <div className="mt-0.5 font-mono text-xs text-slate-600">
                  Логин: <strong>{acc.username}</strong> · Пароль: <strong>{acc.password}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUsername(acc.username)
                  setPassword(acc.password)
                  setError(null)
                }}
                className="shrink-0 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 transition hover:bg-sky-100"
              >
                Подставить
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
