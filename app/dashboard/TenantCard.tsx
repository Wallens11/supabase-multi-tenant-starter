import type { Tenant, TenantRole } from '@/lib/supabase/database.types'

const ROLE_BADGE: Record<TenantRole, string> = {
  owner: 'bg-purple-100 text-purple-700',
  admin: 'bg-blue-100 text-blue-700',
  member: 'bg-gray-100 text-gray-600',
  guest: 'bg-yellow-100 text-yellow-700',
}

export default function TenantCard({
  tenant,
  role,
}: {
  tenant: Tenant
  role: TenantRole
}) {
  return (
    <a
      href={`/admin/${tenant.slug}`}
      className="block bg-white border border-gray-200 rounded-2xl p-5
                 hover:border-blue-300 hover:shadow-sm transition-all"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900">{tenant.name}</p>
          <p className="text-xs text-gray-400 mt-0.5">{tenant.slug}</p>
        </div>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded-full ${ROLE_BADGE[role]}`}
        >
          {role}
        </span>
      </div>
      <div className="mt-3">
        <span className="text-xs text-gray-400 capitalize">{tenant.plan} plan</span>
      </div>
    </a>
  )
}
