import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type AppRole = "admin" | "manager" | "supervisor" | "user";

export function useRole() {
  const { user } = useAuth();
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setRoles([]);
      setLoading(false);
      return;
    }

    async function fetchRoles() {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.from as any)("user_roles")
        .select("role")
        .eq("user_id", user!.id);

      if (!error && data) {
        setRoles(data.map((r: { role: AppRole }) => r.role));
      }
      setLoading(false);
    }

    fetchRoles();
  }, [user]);

  const hasRole = (role: AppRole) => roles.includes(role);
  const hasAnyRole = (...checkRoles: AppRole[]) => checkRoles.some((r) => roles.includes(r));
  const isAdmin = hasRole("admin");
  const isManager = hasAnyRole("admin", "manager");
  const isSupervisor = hasAnyRole("admin", "manager", "supervisor");

  return { roles, loading, hasRole, hasAnyRole, isAdmin, isManager, isSupervisor };
}
