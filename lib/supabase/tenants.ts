import { createServerSupabaseClient } from './server'
import type { Tenant, TenantRole, TenantInvitation } from './database.types'
import { randomBytes } from 'crypto'

// ─── Read ────────────────────────────────────────────────────────────────────

/**
 * Get all tenants the current user belongs to, with their role.
 */
export async function getCurrentUserTenants() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data } = await supabase
    .from('user_tenants')
    .select(`
      role,
      joined_at,
      tenants (
        id,
        name,
        slug,
        plan
      )
    `)
    .eq('user_id', user.id)
    .order('joined_at', { ascending: true })

  return data ?? []
}

/**
 * Get a single tenant by slug. Returns null if the current user is not a member.
 */
export async function getTenantBySlug(slug: string) {
  const supabase = await createServerSupabaseClient()

  const { data } = await supabase
    .from('tenants')
    .select('*')
    .eq('slug', slug)
    .single()

  return data
}

/**
 * Get all members of a tenant. Excludes internal/support roles.
 * Only accessible to members of that tenant (enforced by RLS).
 */
export async function getTenantMembers(tenantId: string) {
  const supabase = await createServerSupabaseClient()

  const { data } = await supabase
    .from('user_tenants')
    .select('user_id, role, joined_at')
    .eq('tenant_id', tenantId)
    .neq('role', 'supporter')  // exclude internal role
    .order('joined_at', { ascending: true })

  return data ?? []
}

/**
 * Get the current user's role in a specific tenant.
 * Returns null if not a member.
 */
export async function getUserTenantRole(tenantId: string): Promise<TenantRole | null> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase
    .from('user_tenants')
    .select('role')
    .eq('user_id', user.id)
    .eq('tenant_id', tenantId)
    .maybeSingle()  // not an error if not a member

  return (data?.role as TenantRole) ?? null
}

// ─── Write ───────────────────────────────────────────────────────────────────

/**
 * Create a new tenant and make the current user its owner.
 */
export async function createTenant(name: string): Promise<Tenant> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const slug = name
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 50)

  // Create tenant
  const { data: tenant, error: tenantError } = await supabase
    .from('tenants')
    .insert({ name, slug: `${slug}-${Date.now().toString(36)}` })
    .select()
    .single()

  if (tenantError) throw tenantError

  // Make creator the owner
  await supabase.from('user_tenants').insert({
    user_id: user.id,
    tenant_id: tenant.id,
    role: 'owner',
  })

  return tenant
}

/**
 * Invite a user to a tenant by email.
 * Generates a token valid for 7 days.
 * Re-uses existing pending invite if one already exists for this email+tenant.
 */
export async function inviteTenantMember(
  tenantId: string,
  email: string,
  role: 'admin' | 'member' | 'guest' = 'member'
): Promise<TenantInvitation> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  // Check for existing pending invite
  const { data: existing } = await supabase
    .from('tenant_invitations')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('email', email)
    .is('used_at', null)
    .maybeSingle()

  if (existing) return existing

  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  const { data: invite, error } = await supabase
    .from('tenant_invitations')
    .insert({
      tenant_id: tenantId,
      email,
      role,
      token,
      invited_by: user.id,
      expires_at: expiresAt,
    })
    .select()
    .single()

  if (error) throw error
  return invite
}

/**
 * Accept an invite by token. Adds current user to the tenant.
 * Handles:
 * - Expired tokens
 * - Already-member case (Postgres 23505 unique violation)
 */
export async function acceptTenantInvitation(
  token: string
): Promise<{ success: boolean; alreadyMember?: boolean; tenantId?: string }> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: invite } = await supabase
    .from('tenant_invitations')
    .select('*')
    .eq('token', token)
    .maybeSingle()

  if (!invite) throw new Error('Invite not found or already used')

  if (new Date(invite.expires_at) < new Date()) {
    throw new Error('Invite link has expired')
  }

  // Add to tenant — handle duplicate gracefully
  try {
    await supabase.from('user_tenants').insert({
      user_id: user.id,
      tenant_id: invite.tenant_id,
      role: invite.role,
    })
  } catch (err: any) {
    if (err?.code === '23505') {
      // Already a member — not an error
      return { success: true, alreadyMember: true, tenantId: invite.tenant_id }
    }
    throw err
  }

  // Mark invite as used
  await supabase
    .from('tenant_invitations')
    .update({ used_at: new Date().toISOString(), used_by: user.id })
    .eq('token', token)

  return { success: true, tenantId: invite.tenant_id }
}

/**
 * Update a member's role. Only owners/admins can do this (enforced by RLS).
 * Owners cannot be demoted.
 */
export async function updateMemberRole(
  tenantId: string,
  targetUserId: string,
  newRole: 'admin' | 'member' | 'guest'
) {
  const supabase = await createServerSupabaseClient()

  // Check target is not owner
  const { data: existing } = await supabase
    .from('user_tenants')
    .select('role')
    .eq('tenant_id', tenantId)
    .eq('user_id', targetUserId)
    .single()

  if (existing?.role === 'owner') {
    throw new Error('Cannot change owner role')
  }

  const { error } = await supabase
    .from('user_tenants')
    .update({ role: newRole })
    .eq('tenant_id', tenantId)
    .eq('user_id', targetUserId)

  if (error) throw error
}

/**
 * Remove a member from a tenant. Cannot remove the owner.
 */
export async function removeTenantMember(tenantId: string, targetUserId: string) {
  const supabase = await createServerSupabaseClient()

  const { data: existing } = await supabase
    .from('user_tenants')
    .select('role')
    .eq('tenant_id', tenantId)
    .eq('user_id', targetUserId)
    .single()

  if (existing?.role === 'owner') {
    throw new Error('Cannot remove tenant owner')
  }

  const { error } = await supabase
    .from('user_tenants')
    .delete()
    .eq('tenant_id', tenantId)
    .eq('user_id', targetUserId)

  if (error) throw error
}
