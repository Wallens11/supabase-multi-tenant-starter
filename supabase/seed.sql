-- ============================================================
-- Seed data for local development
-- Run after: supabase db reset
-- ============================================================

-- Note: auth.users rows are created via Supabase Auth.
-- Use the Studio UI or signUp API to create test users.
-- Then run this to create tenants and memberships manually.

-- Example seed (comment out in CI/production):
/*
INSERT INTO tenants (id, name, slug, plan)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Acme Corp',  'acme-corp',  'pro'),
  ('00000000-0000-0000-0000-000000000002', 'Beta Team',  'beta-team',  'free');

-- Replace <user-uuid> with your test user's UUID from auth.users
INSERT INTO user_tenants (user_id, tenant_id, role)
VALUES
  ('<user-uuid>', '00000000-0000-0000-0000-000000000001', 'owner'),
  ('<user-uuid>', '00000000-0000-0000-0000-000000000002', 'member');
*/
