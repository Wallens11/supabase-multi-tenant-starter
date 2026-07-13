/**
 * Generated types for the Supabase database schema.
 * Run `npm run supabase:gen-types` to regenerate from a live local instance.
 */
export type Database = {
  public: {
    Tables: {
      tenants: {
        Row: {
          id: string
          name: string
          slug: string
          plan: 'free' | 'pro' | 'enterprise'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          plan?: 'free' | 'pro' | 'enterprise'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          plan?: 'free' | 'pro' | 'enterprise'
          updated_at?: string
        }
      }
      user_tenants: {
        Row: {
          id: string
          user_id: string
          tenant_id: string
          role: 'owner' | 'admin' | 'member' | 'guest'
          joined_at: string
        }
        Insert: {
          id?: string
          user_id: string
          tenant_id: string
          role?: 'owner' | 'admin' | 'member' | 'guest'
          joined_at?: string
        }
        Update: {
          role?: 'owner' | 'admin' | 'member' | 'guest'
        }
      }
      tenant_invitations: {
        Row: {
          id: string
          tenant_id: string
          email: string
          role: 'admin' | 'member' | 'guest'
          token: string
          invited_by: string
          expires_at: string
          used_at: string | null
          used_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          email: string
          role?: 'admin' | 'member' | 'guest'
          token?: string
          invited_by: string
          expires_at?: string
          used_at?: string | null
          used_by?: string | null
          created_at?: string
        }
        Update: {
          used_at?: string | null
          used_by?: string | null
        }
      }
    }
    Views: {}
    Functions: {
      get_user_tenant_ids: {
        Args: { user_id: string }
        Returns: string[]
      }
      is_user_tenant_owner_or_admin: {
        Args: { user_id: string; tenant_id: string }
        Returns: boolean
      }
      get_user_tenant_role: {
        Args: { user_id: string; tenant_id: string }
        Returns: 'owner' | 'admin' | 'member' | 'guest' | null
      }
      create_tenant_with_owner: {
        Args: { tenant_name: string; tenant_slug: string }
        Returns: Database['public']['Tables']['tenants']['Row']
      }
      accept_tenant_invitation: {
        Args: { invitation_token: string }
        Returns: string
      }
    }
    Enums: {}
  }
}

// Convenient type aliases
export type Tenant = Database['public']['Tables']['tenants']['Row']
export type UserTenant = Database['public']['Tables']['user_tenants']['Row']
export type TenantInvitation = Database['public']['Tables']['tenant_invitations']['Row']
export type TenantRole = UserTenant['role']
