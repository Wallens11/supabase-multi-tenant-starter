import { requireAuth } from '@/lib/security/guards'
import { getCurrentUserTenants, createTenant } from '@/lib/supabase/tenants'
import CreateTenantForm from './CreateTenantForm'
import TenantCard from './TenantCard'

export default async function DashboardPage() {
  const user = await requireAuth()
  const memberships = await getCurrentUserTenants()

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-semibold text-gray-900">Multi-Tenant App</span>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">{user.email}</span>
            <a
              href="/api/auth/signout"
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Sign out
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Your workspaces</h1>
          <p className="text-gray-500 text-sm mt-1">
            Select a workspace or create a new one.
          </p>
        </div>

        {/* Tenant list */}
        {memberships.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-lg font-medium">No workspaces yet</p>
            <p className="text-sm mt-1">Create one below to get started.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 mb-10">
            {memberships.map((m) => (
              <TenantCard
                key={(m.tenants as any)?.id}
                tenant={m.tenants as any}
                role={m.role}
              />
            ))}
          </div>
        )}

        {/* Create new tenant */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 max-w-md">
          <h2 className="font-semibold text-gray-900 mb-4">Create workspace</h2>
          <CreateTenantForm />
        </div>
      </main>
    </div>
  )
}
