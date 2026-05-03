'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { TenantRole } from '@/lib/supabase/database.types'

type Member = {
  user_id: string
  role: TenantRole
  joined_at: string
}

const ROLE_BADGE: Record<TenantRole, string> = {
  owner: 'bg-purple-100 text-purple-700',
  admin: 'bg-blue-100 text-blue-700',
  member: 'bg-gray-100 text-gray-600',
  guest: 'bg-yellow-100 text-yellow-700',
}

export default function MembersSection({
  tenantId,
  members,
  currentUserId,
  currentRole,
  isAdmin,
}: {
  tenantId: string
  members: Member[]
  currentUserId: string
  currentRole: TenantRole
  isAdmin: boolean
}) {
  const [loading, setLoading] = useState<string | null>(null)
  const router = useRouter()

  async function handleRemove(userId: string) {
    if (!confirm('Remove this member?')) return
    setLoading(userId)

    await fetch(`/api/members/${userId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId }),
    })

    setLoading(null)
    router.refresh()
  }

  async function handleRoleChange(userId: string, newRole: string) {
    setLoading(userId)

    await fetch(`/api/members/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, role: newRole }),
    })

    setLoading(null)
    router.refresh()
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-900">Members</h2>
      </div>

      <ul className="divide-y divide-gray-50">
        {members.map((m) => (
          <li
            key={m.user_id}
            className="flex items-center justify-between px-6 py-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-medium text-gray-600">
                {m.user_id.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {m.user_id === currentUserId ? 'You' : m.user_id.slice(0, 8) + '…'}
                </p>
                <p className="text-xs text-gray-400">
                  Joined {new Date(m.joined_at).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Role badge or selector */}
              {isAdmin && m.role !== 'owner' && m.user_id !== currentUserId ? (
                <select
                  value={m.role}
                  onChange={e => handleRoleChange(m.user_id, e.target.value)}
                  disabled={loading === m.user_id}
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1
                             focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="admin">admin</option>
                  <option value="member">member</option>
                  <option value="guest">guest</option>
                </select>
              ) : (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_BADGE[m.role as TenantRole]}`}>
                  {m.role}
                </span>
              )}

              {/* Remove button (admins, not self, not owner) */}
              {isAdmin && m.role !== 'owner' && m.user_id !== currentUserId && (
                <button
                  onClick={() => handleRemove(m.user_id)}
                  disabled={loading === m.user_id}
                  className="text-xs text-red-500 hover:text-red-700 disabled:opacity-40"
                >
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
