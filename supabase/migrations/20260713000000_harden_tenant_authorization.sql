-- ============================================================
-- Security hardening: tenant ownership and invitation acceptance
-- ============================================================

-- Tenant creation and first-owner assignment must be one atomic operation.
-- Direct table writes cannot establish ownership safely because RLS cannot
-- distinguish a new tenant from an unrelated tenant ID supplied by a caller.
DROP POLICY "tenants_insert" ON public.tenants;
DROP POLICY "user_tenants_insert" ON public.user_tenants;

REVOKE INSERT ON public.tenants FROM authenticated;
REVOKE INSERT ON public.user_tenants FROM authenticated;

CREATE OR REPLACE FUNCTION public.create_tenant_with_owner(
  tenant_name text,
  tenant_slug text
)
RETURNS public.tenants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  created_tenant public.tenants;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF btrim(tenant_name) = '' OR btrim(tenant_slug) = '' THEN
    RAISE EXCEPTION 'Tenant name and slug are required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.tenants (name, slug)
  VALUES (btrim(tenant_name), tenant_slug)
  RETURNING * INTO created_tenant;

  INSERT INTO public.user_tenants (user_id, tenant_id, role)
  VALUES (caller_id, created_tenant.id, 'owner');

  RETURN created_tenant;
END;
$$;

REVOKE ALL ON FUNCTION public.create_tenant_with_owner(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_tenant_with_owner(text, text) TO authenticated;

-- Invitation recipients cannot read the invitation table before joining.
-- Resolve and consume a token in one SECURITY DEFINER transaction instead.
DROP POLICY "invitations_select" ON public.tenant_invitations;
DROP POLICY "invitations_update_used" ON public.tenant_invitations;

CREATE POLICY "invitations_select_admin"
ON public.tenant_invitations FOR SELECT
USING (
  public.is_user_tenant_owner_or_admin(auth.uid(), tenant_id)
);

REVOKE UPDATE ON public.tenant_invitations FROM authenticated;

CREATE OR REPLACE FUNCTION public.accept_tenant_invitation(invitation_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  caller_email text;
  invitation public.tenant_invitations;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT email INTO caller_email
  FROM auth.users
  WHERE id = caller_id;

  IF caller_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user has no email' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO invitation
  FROM public.tenant_invitations
  WHERE token = invitation_token
    AND used_at IS NULL
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite not found, expired, or already used' USING ERRCODE = '22023';
  END IF;

  IF lower(invitation.email) <> lower(caller_email) THEN
    RAISE EXCEPTION 'Invite email does not match authenticated user' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_tenants (user_id, tenant_id, role)
  VALUES (caller_id, invitation.tenant_id, invitation.role)
  ON CONFLICT (user_id, tenant_id) DO NOTHING;

  UPDATE public.tenant_invitations
  SET used_at = now(), used_by = caller_id
  WHERE id = invitation.id;

  RETURN invitation.tenant_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_tenant_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_tenant_invitation(text) TO authenticated;

-- Make the existing intent explicit: no direct role transition may create an owner.
DROP POLICY "user_tenants_update" ON public.user_tenants;

CREATE POLICY "user_tenants_update"
ON public.user_tenants FOR UPDATE
USING (
  public.is_user_tenant_owner_or_admin(auth.uid(), tenant_id)
  AND role != 'owner'
)
WITH CHECK (
  public.is_user_tenant_owner_or_admin(auth.uid(), tenant_id)
  AND role != 'owner'
);
