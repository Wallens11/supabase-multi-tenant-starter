import { redirect } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { getUserTenantRole } from '@/lib/supabase/tenants'
import type { TenantRole } from '@/lib/supabase/database.types'

/**
 * Require authenticated user. Redirects to /auth/login if not.
 * Use at the top of Server Components for protected pages.
 */
export async function requireAuth() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  return user
}

/**
 * Require user to be a member of a specific tenant.
 * Optionally enforce a minimum role level.
 *
 * Role hierarchy: owner > admin > member > guest
 */
const ROLE_RANK: Record<TenantRole, number> = {
  owner: 4,
  admin: 3,
  member: 2,
  guest: 1,
}

export async function requireTenantAccess(
  tenantId: string,
  minimumRole: TenantRole = 'guest'
) {
  const user = await requireAuth()
  const role = await getUserTenantRole(tenantId)

  if (!role) {
    redirect('/dashboard')  // not a member
  }

  if (ROLE_RANK[role] < ROLE_RANK[minimumRole]) {
    redirect('/dashboard')  // insufficient role
  }

  return { user, role }
}

/**
 * Require owner or admin role for a tenant.
 * Convenience wrapper for requireTenantAccess.
 */
export async function requireTenantAdmin(tenantId: string) {
  return requireTenantAccess(tenantId, 'admin')
}
