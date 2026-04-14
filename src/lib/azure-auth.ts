/**
 * Azure Authentication Service
 * 
 * Provides multiple authentication strategies:
 * 1. Azure AD B2C (recommended for enterprise, requires additional setup)
 * 2. Hybrid mode (Supabase auth with Azure AD B2C ready for migration)
 * 3. Pure Supabase (legacy, for backward compatibility)
 * 
 * This service abstracts auth complexity and allows gradual migration.
 */

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

// Import Supabase client for legacy mode
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

// ============================================================================
// Type Definitions
// ============================================================================

type AuthProvider = "supabase" | "azure-adb2c" | "azure-app-service";

interface AuthConfig {
  provider: AuthProvider;
  azureB2C?: {
    instance: string;
    tenantId: string;
    clientId: string;
    redirectUri: string;
    scopes: string[];
  };
}

export interface AuthUser {
  id: string;
  email: string | null;
  fullName?: string | null;
  provider: AuthProvider;
}

export interface AuthSession {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
}

export interface AuthContextType {
  user: AuthUser | null;
  session: AuthSession | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  signInWithAzure: () => Promise<{ error: string | null }>;
  isAuthenticated: boolean;
}

// ============================================================================
// Azure Auth Configuration
// ============================================================================

const getAuthConfig = (): AuthConfig => {
  const provider = (import.meta.env.VITE_AUTH_PROVIDER as AuthProvider) || "supabase";

  if (provider === "azure-adb2c") {
    return {
      provider,
      azureB2C: {
        instance: import.meta.env.VITE_AZURE_B2C_INSTANCE || "https://muhleopsb2c.b2clogin.com",
        tenantId: import.meta.env.VITE_AZURE_B2C_TENANT_ID || "",
        clientId: import.meta.env.VITE_AZURE_B2C_CLIENT_ID || "",
        redirectUri: import.meta.env.VITE_AZURE_B2C_REDIRECT_URI || window.location.origin,
        scopes: ["openid", "profile", "email"],
      },
    };
  }

  return { provider };
};

// ============================================================================
// Authentication Context
// ============================================================================

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  error: null,
  signIn: async () => ({ error: "Not implemented" }),
  signUp: async () => ({ error: "Not implemented" }),
  signOut: async () => {},
  signInWithAzure: async () => ({ error: "Not implemented" }),
  isAuthenticated: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const authConfig = getAuthConfig();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ========================================================================
  // Supabase Authentication (Legacy & Hybrid Mode)
  // ========================================================================

  const initializeSupabaseAuth = async () => {
    try {
      const { data: { session: sbSession } } = await supabase.auth.getSession();
      
      if (sbSession?.user) {
        const sbUser = sbSession.user;
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("user_id", sbUser.id)
          .single();

        const authUser: AuthUser = {
          id: sbUser.id,
          email: sbUser.email || null,
          fullName: profile?.full_name || null,
          provider: "supabase",
        };

        setUser(authUser);
        setSession({
          user: authUser,
          accessToken: sbSession.access_token,
          refreshToken: sbSession.refresh_token || null,
        });
      }

      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auth initialization failed");
      setLoading(false);
    }
  };

  // ========================================================================
  // Azure AD B2C Authentication
  // ========================================================================

  const initializeAzureAuth = async () => {
    // TODO: Implement MSAL (Microsoft Authentication Library) integration
    // This requires @azure/msal-browser package
    // For now, provide placeholder and guidance
    console.warn(
      "Azure AD B2C authentication not yet implemented. " +
      "To enable, install @azure/msal-browser and configure MSAL client."
    );
    setLoading(false);
  };

  // ========================================================================
  // Initialize Authentication
  // ========================================================================

  useEffect(() => {
    if (authConfig.provider === "supabase") {
      initializeSupabaseAuth();

      // Subscribe to auth state changes
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (_event, sbSession) => {
          if (sbSession?.user) {
            const authUser: AuthUser = {
              id: sbSession.user.id,
              email: sbSession.user.email || null,
              provider: "supabase",
            };
            setUser(authUser);
            setSession({
              user: authUser,
              accessToken: sbSession.access_token,
              refreshToken: sbSession.refresh_token || null,
            });
          } else {
            setUser(null);
            setSession(null);
          }
        }
      );

      return () => subscription?.unsubscribe();
    } else if (authConfig.provider === "azure-adb2c") {
      initializeAzureAuth();
    }
  }, []);

  // ========================================================================
  // Supabase Sign In / Sign Up
  // ========================================================================

  const signIn = async (email: string, password: string) => {
    try {
      setError(null);
      const { error: sbError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (sbError) {
        setError(sbError.message);
        return { error: sbError.message };
      }

      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign in failed";
      setError(message);
      return { error: message };
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      setError(null);
      const { error: sbError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (sbError) {
        setError(sbError.message);
        return { error: sbError.message };
      }

      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign up failed";
      setError(message);
      return { error: message };
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
      setError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign out failed";
      setError(message);
    }
  };

  // ========================================================================
  // Azure Sign In
  // ========================================================================

  const signInWithAzure = async () => {
    if (authConfig.provider === "azure-adb2c") {
      // TODO: Implement Azure AD B2C sign-in flow
      return { error: "Azure AD B2C sign-in not yet implemented" };
    }
    return { error: "Azure authentication not configured" };
  };

  // ========================================================================
  // Context Value
  // ========================================================================

  const value: AuthContextType = {
    user,
    session,
    loading,
    error,
    signIn,
    signUp,
    signOut,
    signInWithAzure,
    isAuthenticated: user !== null,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

// ============================================================================
// Migration Guide
// ============================================================================

/**
 * MIGRATION GUIDE: From Supabase to Azure AD B2C
 * 
 * Phase 1 (Current): Supabase authentication
 * - Set VITE_AUTH_PROVIDER=supabase
 * - No additional setup required
 * 
 * Phase 2 (Next): Azure AD B2C with MSAL
 * 1. Install MSAL: npm install @azure/msal-browser
 * 2. Set environment variables:
 *    - VITE_AUTH_PROVIDER=azure-adb2c
 *    - VITE_AZURE_B2C_INSTANCE=https://muhleopsb2c.b2clogin.com
 *    - VITE_AZURE_B2C_TENANT_ID=your-tenant-id
 *    - VITE_AZURE_B2C_CLIENT_ID=your-client-id
 *    - VITE_AZURE_B2C_REDIRECT_URI=https://2026GRP29.azurewebsites.net/signin-callback
 * 3. Implement MSAL initialization in initializeAzureAuth()
 * 4. Test Azure AD B2C flow
 * 5. Migrate users to Azure (via bulk user import)
 * 
 * Phase 3: Deprecate Supabase Auth
 * - Remove Supabase auth calls
 * - Use Azure AD B2C exclusively
 */
