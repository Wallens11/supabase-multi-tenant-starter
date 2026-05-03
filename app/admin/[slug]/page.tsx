import { requireAuth } from '@/lib/security/guards'
import { getTenantBySlug, getTenantMembers, getUserTenantRole } from '@/lib/supabase/tenants'
import { redirect } from 'next/navigation'
import MembersSection from './MembersSection'
import InviteSection from './InviteSection'

export default async function TenantAdminPage({
  params,
}: {
  params: { slug: string }
}) {
  const user = await requireAuth()
  const tenant = await getTenantBySlug(params.slug)

  if (!tenant) redirect('/dashboard')

  const role = await getUserTenantRole(tenant.id)
  if (!role) redirect('/dashboard')  // not a member

  const members = await getTenantMembers(tenant.id)
  const isAdmin = role === 'owner' || role === 'admin'

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center gap-3">
          <a href="/dashboard" className="text-sm text-gray-500 hover:text-gray-900">
            ← Workspaces
          </a>
          <span className="text-gray-300">/</span>
          <span className="font-semibold text-gray-900">{tenant.name}</span>
          <span className="ml-auto text-xs text-gray-400 capitalize bg-gray-100 px-2 py-0.5 rounded-full">
            {role}
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10 space-y-8">
        {/* Tenant info */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <h1 className="text-xl font-bold text-gray-900">{tenant.name}</h1>
          <p className="text-sm text-gray-400 mt-1">/{tenant.slug}</p>
          <div className="flex gap-4 mt-4 text-sm text-gray-500">
            <span>Plan: <strong className="text-gray-800 capitalize">{tenant.plan}</strong></span>
            <span>Members: <strong className="text-gray-800">{members.length}</strong></span>
          </div>
        </div>

        {/* Members list */}
        <MembersSection
          tenantId={tenant.id}
          members={members}
          currentUserId={user.id}
          currentRole={role}
          isAdmin={isAdmin}
        />

        {/* Invite (admins only) */}
        {isAdmin && (
          <InviteSection tenantId={tenant.id} />
        )}
      </main>
    </div>
  )
}
