-- ============================================================
-- Migration: Create core multi-tenant tables
-- ============================================================

-- 1. Tenants
CREATE TABLE tenants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  slug        text NOT NULL UNIQUE,
  plan        text NOT NULL DEFAULT 'free'
                CHECK (plan IN ('free', 'pro', 'enterprise')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tenants_slug ON tenants(slug);

-- 2. User ↔ Tenant junction (many-to-many with role)
CREATE TABLE user_tenants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role        text NOT NULL DEFAULT 'member'
                CHECK (role IN ('owner', 'admin', 'member', 'guest', 'supporter')),
  joined_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, tenant_id)  -- prevent duplicate memberships
);

CREATE INDEX idx_user_tenants_user_id   ON user_tenants(user_id);
CREATE INDEX idx_user_tenants_tenant_id ON user_tenants(tenant_id);

-- 3. Invitations
CREATE TABLE tenant_invitations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email       text NOT NULL,
  role        text NOT NULL DEFAULT 'member'
                CHECK (role IN ('admin', 'member', 'guest')),
  token       text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by  uuid NOT NULL REFERENCES auth.users(id),
  expires_at  timestamptz NOT NULL DEFAULT now() + interval '7 days',
  used_at     timestamptz,
  used_by     uuid REFERENCES auth.users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tenant_invitations_token     ON tenant_invitations(token);
CREATE INDEX idx_tenant_invitations_tenant_id ON tenant_invitations(tenant_id);

-- 4. Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER tenants_updated_at
  BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 5. Enable RLS on all tables
ALTER TABLE tenants            ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_tenants       ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_invitations ENABLE ROW LEVEL SECURITY;

-- 6. GRANTs
GRANT SELECT, INSERT, UPDATE, DELETE ON tenants            TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_tenants       TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_invitations TO authenticated;
