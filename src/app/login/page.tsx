import { redirect } from 'next/navigation'
import { DEMO_USERS, getSessionUser } from '@/lib/auth'
import { LoginForm } from '@/components/LoginForm'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const user = await getSessionUser()
  const { next } = await searchParams
  const nextPath = next && next.startsWith('/') ? next : '/'

  if (user) {
    redirect(nextPath)
  }

  return (
    <LoginForm
      nextPath={nextPath}
      demoAccounts={DEMO_USERS.map((u) => ({
        username: u.username,
        password: u.password,
        displayName: u.displayName,
        role: u.role,
      }))}
    />
  )
}
