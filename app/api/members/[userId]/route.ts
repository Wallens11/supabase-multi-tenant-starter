import { NextResponse, type NextRequest } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { updateMemberRole, removeTenantMember, getUserTenantRole } from '@/lib/supabase/tenants'

// PATCH /api/members/:userId — update role
export async function PATCH(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { tenantId, role } = await request.json()

  const callerRole = await getUserTenantRole(tenantId)
  if (!callerRole || (callerRole !== 'owner' && callerRole !== 'admin')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    await updateMemberRole(tenantId, params.userId, role)
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}

// DELETE /api/members/:userId — remove member
export async function DELETE(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { tenantId } = await request.json()

  const callerRole = await getUserTenantRole(tenantId)
  if (!callerRole || (callerRole !== 'owner' && callerRole !== 'admin')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    await removeTenantMember(tenantId, params.userId)
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}
