# Supabase Multi-Tenant Starter

Next.js + Supabase starter for workspace-based SaaS or internal business tools.

This project demonstrates a practical multi-tenant foundation: authenticated routes, tenant membership, role-based access, invitations, Supabase RLS policies, and server-side data access patterns.

## What It Includes

- Supabase Auth with protected Next.js routes
- Workspace / tenant dashboard
- Tenant membership table with owner, admin, member, guest, and supporter roles
- Invitation flow with expiring tokens
- Row Level Security policies for tenants, memberships, and invitations
- `SECURITY DEFINER` helper functions to avoid circular RLS policy references
- Server-side Supabase clients for App Router pages and route handlers
- Middleware-based session refresh using `@supabase/ssr`

## Stack

- Next.js 14 App Router
- React 18
- TypeScript
- Supabase Auth, Postgres, and RLS
- Tailwind CSS

## Project Structure

```text
app/
  admin/[slug]/        Tenant admin screen
  api/                 Auth, tenant, invite, and member routes
  auth/                Login, signup, and callback pages
  dashboard/           Workspace list and tenant creation
lib/
  security/            Auth guards
  supabase/            Server/client clients and tenant data helpers
supabase/
  migrations/          Tenant schema and RLS policies
  seed.sql             Local seed notes
middleware.ts          Supabase session refresh and route protection
```

## Getting Started

```bash
npm install
cp .env.local.example .env.local
npm run supabase:start
npm run supabase:reset
npm run dev
```

The local Supabase project uses the default local URL:

```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

After Supabase starts, copy the local anon key and service role key from the Supabase CLI output into `.env.local`.

## RLS Pattern

The project uses `SECURITY DEFINER` helper functions such as `get_user_tenant_ids` and `is_user_tenant_owner_or_admin`.

This avoids recursive RLS lookups on the `user_tenants` membership table while keeping tenant data isolated by membership and role.

Tenant creation and invitation acceptance use atomic database RPCs. Direct client writes cannot create a tenant owner, assign memberships, or consume an invitation.

## Security Regression Checks

Run the RLS regression suite with Docker available:

```bash
npm test
```

It uses an isolated PostgreSQL container with no network access and verifies that:

- a user cannot self-join an unrelated tenant as `owner`;
- the tenant-creation RPC creates exactly one owner for the caller; and
- only the invited email can consume an invitation.

## Notes

This is a starter foundation, not a production SaaS template. Before using it in production, add email delivery for invites, audit logging, stronger role transition checks, rate limiting, and application-specific domain tables.
