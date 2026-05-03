-- ============================================================
-- Migration: RLS policies with SECURITY DEFINER helpers
--
-- Pattern: Use SECURITY DEFINER functions to avoid circular RLS
-- references. Policies on user_tenants cannot directly query
-- user_tenants (infinite recursion). SECURITY DEFINER functions
-- run as the function owner, bypassing RLS entirely.
-- ============================================================

-- ─── SECURITY DEFINER Helper Functions ──────────────────────

-- Returns array of tenant_ids the user belongs to.
-- Used in policies to avoid circular RLS on user_tenants.
CREATE OR REPLACE FUNCTION get_user_tenant_ids(user_id uuid)
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public  -- prevent search_path injection
AS $$
  SELECT ARRAY(
    SELECT tenant_id
    FROM user_tenants
    WHERE user_tenants.user_id = $1
  )
$$;

-- Returns true if user is owner or admin of a tenant.
CREATE OR REPLACE FUNCTION is_user_tenant_owner_or_admin(user_id uuid, tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_tenants
    WHERE user_tenants.user_id = $1
      AND user_tenants.tenant_id = $2
      AND role IN ('owner', 'admin')
  )
$$;

-- Returns the user's role in a tenant (or NULL if not a member).
CREATE OR REPLACE FUNCTION get_user_tenant_role(user_id uuid, tenant_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM user_tenants
  WHERE user_tenants.user_id = $1
    AND user_tenants.tenant_id = $2
  LIMIT 1
$$;

-- ─── Tenants Policies ────────────────────────────────────────

-- Members can read their tenants
CREATE POLICY "tenants_select"
ON tenants FOR SELECT
USING (
  id = ANY(get_user_tenant_ids(auth.uid()))
);

-- Any authenticated user can create a tenant
-- (they become owner via application code)
CREATE POLICY "tenants_insert"
ON tenants FOR INSERT
WITH CHECK (true);

-- Only owners/admins can update tenant settings
CREATE POLICY "tenants_update"
ON tenants FOR UPDATE
USING (
  is_user_tenant_owner_or_admin(auth.uid(), id)
);

-- ─── User Tenants Policies ───────────────────────────────────

-- Members can see other members of their shared tenants
-- NOTE: Uses SECURITY DEFINER function to avoid circular reference
CREATE POLICY "user_tenants_select"
ON user_tenants FOR SELECT
USING (
  tenant_id = ANY(get_user_tenant_ids(auth.uid()))
);

-- Application inserts memberships (e.g., createTenant, acceptInvite)
-- Allow insert when inserting own user_id OR when caller is admin of the tenant
CREATE POLICY "user_tenants_insert"
ON user_tenants FOR INSERT
WITH CHECK (
  user_id = auth.uid()
  OR is_user_tenant_owner_or_admin(auth.uid(), tenant_id)
);

-- Only owners/admins can update roles
CREATE POLICY "user_tenants_update"
ON user_tenants FOR UPDATE
USING (
  is_user_tenant_owner_or_admin(auth.uid(), tenant_id)
  AND role != 'owner'  -- cannot modify owner role
);

-- Only owners/admins can remove members. Members can remove themselves.
CREATE POLICY "user_tenants_delete"
ON user_tenants FOR DELETE
USING (
  user_id = auth.uid()
  OR (
    is_user_tenant_owner_or_admin(auth.uid(), tenant_id)
    AND role != 'owner'  -- cannot remove owner
  )
);

-- ─── Tenant Invitations Policies ─────────────────────────────

-- Members of a tenant can see its invitations
CREATE POLICY "invitations_select"
ON tenant_invitations FOR SELECT
USING (
  tenant_id = ANY(get_user_tenant_ids(auth.uid()))
);

-- Only admins/owners can create invitations
CREATE POLICY "invitations_insert"
ON tenant_invitations FOR INSERT
WITH CHECK (
  is_user_tenant_owner_or_admin(auth.uid(), tenant_id)
  AND invited_by = auth.uid()
);

-- Allow marking invite as used (any authenticated user with the token)
-- Token access is verified at application layer
CREATE POLICY "invitations_update_used"
ON tenant_invitations FOR UPDATE
USING (used_at IS NULL)  -- can only update unused invites
WITH CHECK (used_by = auth.uid());
