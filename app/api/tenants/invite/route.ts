import { NextResponse, type NextRequest } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { inviteTenantMember, getUserTenantRole } from '@/lib/supabase/tenants'

// POST /api/tenants/invite — send invite, return invite URL
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { tenantId, email, role = 'member' } = await request.json()

  if (!tenantId || !email) {
    return NextResponse.json({ error: 'tenantId and email are required' }, { status: 400 })
  }

  // Only admins/owners can invite
  const callerRole = await getUserTenantRole(tenantId)
  if (!callerRole || (callerRole !== 'owner' && callerRole !== 'admin')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const invite = await inviteTenantMember(tenantId, email, role)
    const origin = request.headers.get('origin') ?? 'http://localhost:3000'
    const inviteUrl = `${origin}/auth/signup?invite=${invite.token}`

    return NextResponse.json({ inviteUrl, token: invite.token })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
