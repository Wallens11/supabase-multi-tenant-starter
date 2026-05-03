import { createServerSupabaseClient } from '@/lib/supabase/server'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * OAuth / magic link callback handler.
 * Also handles invite token acceptance post-signup.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const inviteToken = searchParams.get('invite')
  const next = searchParams.get('next') ?? '/dashboard'

  if (code) {
    const supabase = await createServerSupabaseClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      // Accept invite if token present
      if (inviteToken) {
        try {
          const res = await fetch(`${origin}/api/tenants/invite/accept`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: inviteToken }),
          })
          const { tenantId } = await res.json()
          if (tenantId) {
            return NextResponse.redirect(`${origin}/dashboard?tenant=${tenantId}`)
          }
        } catch {
          // Invite acceptance failed — still redirect to dashboard
        }
      }

      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/auth/login?error=callback_failed`)
}
