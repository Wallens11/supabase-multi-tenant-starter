'use client'

import { useState } from 'react'

export default function InviteSection({ tenantId }: { tenantId: string }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'member' | 'guest'>('member')
  const [loading, setLoading] = useState(false)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setInviteLink(null)

    const res = await fetch('/api/tenants/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, email, role }),
    })

    const data = await res.json()

    if (!res.ok) {
      setError(data.error ?? 'Failed to send invite')
    } else {
      setInviteLink(data.inviteUrl)
      setEmail('')
    }

    setLoading(false)
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6">
      <h2 className="font-semibold text-gray-900 mb-4">Invite member</h2>

      <form onSubmit={handleInvite} className="flex gap-2 flex-wrap">
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          placeholder="colleague@company.com"
          className="flex-1 min-w-48 rounded-lg border border-gray-300 px-3 py-2 text-sm
                     focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <select
          value={role}
          onChange={e => setRole(e.target.value as any)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm
                     focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="admin">Admin</option>
          <option value="member">Member</option>
          <option value="guest">Guest</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium
                     hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? '…' : 'Send invite'}
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      {inviteLink && (
        <div className="mt-4 rounded-lg bg-green-50 border border-green-200 p-3">
          <p className="text-xs text-green-700 font-medium mb-1">Invite link (valid 7 days)</p>
          <div className="flex items-center gap-2">
            <code className="text-xs text-green-800 flex-1 truncate">{inviteLink}</code>
            <button
              onClick={() => navigator.clipboard.writeText(inviteLink)}
              className="text-xs text-green-700 hover:text-green-900 font-medium shrink-0"
            >
              Copy
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
