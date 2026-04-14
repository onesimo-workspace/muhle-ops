import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useMutationWithToast } from "@/hooks/useQuery";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shield, UserPlus, Trash2, CheckCircle, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Navigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

type UserWithRoles = {
  id: string;
  user_id: string;
  full_name: string;
  email: string | null;
  roles: string[];
  is_approved: boolean;
  created_at: string;
};

const ROLES = ["admin", "manager", "supervisor", "user"] as const;

const roleColor: Record<string, string> = {
  admin: "#ef4444",
  manager: "#3b82f6",
  supervisor: "#f59e0b",
  user: "#6b7280",
};

export default function AdminRoles() {
  const { isAdmin, loading: roleLoading } = useRole();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [addingRole, setAddingRole] = useState<string | null>(null);
  const [newRole, setNewRole] = useState<string>("");

  const fetchUserRoles = async () => {
    const [profilesRes, rolesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, user_id, full_name, email, is_approved, created_at")
        .eq("is_active", true)
        .order("full_name"),
      (supabase.from as any)("user_roles").select("user_id, role"),
    ]);

    if (profilesRes.error) throw profilesRes.error;
    if (rolesRes.error) throw rolesRes.error;

    const roleMap: Record<string, string[]> = {};
    (rolesRes.data ?? []).forEach((r: { user_id: string; role: string }) => {
      if (!roleMap[r.user_id]) roleMap[r.user_id] = [];
      roleMap[r.user_id].push(r.role);
    });

    return (profilesRes.data ?? []).map((p: Record<string, unknown>) => ({
      id: p.id as string,
      user_id: p.user_id as string,
      full_name: p.full_name as string,
      email: p.email as string | null,
      roles: roleMap[p.user_id as string] ?? [],
      is_approved: (p.is_approved as boolean) ?? false,
      created_at: p.created_at as string,
    }));
  };

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ["adminRoles"],
    queryFn: fetchUserRoles,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });

  const addRoleMutation = useMutationWithToast(
    async ({ userId, role }: { userId: string; role: string }) => {
      const { error } = await (supabase.from as any)("user_roles").insert({ user_id: userId, role });
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Role assigned",
      onSuccess: () => queryClient.invalidateQueries(["adminRoles"]),
    }
  );

  const removeRoleMutation = useMutationWithToast(
    async ({ userId, role }: { userId: string; role: string }) => {
      const { error } = await (supabase.from as any)("user_roles")
        .delete()
        .eq("user_id", userId)
        .eq("role", role);
      if (error) throw error;
      return true;
    },
    {
      successMessage: "Role removed",
      onSuccess: () => queryClient.invalidateQueries(["adminRoles"]),
    }
  );

  const approveMutation = useMutationWithToast(
    async (u: UserWithRoles) => {
      const { error } = await supabase
        .from("profiles")
        .update({
          is_approved: true,
          approved_by: user?.id,
          approved_at: new Date().toISOString(),
        })
        .eq("id", u.id);
      if (error) throw error;
      return u;
    },
    {
      successMessage: "User approved",
      onSuccess: () => queryClient.invalidateQueries(["adminRoles"]),
    }
  );

  const rejectMutation = useMutationWithToast(
    async (u: UserWithRoles) => {
      const { error } = await supabase.functions.invoke("reject-user", {
        body: { user_id: u.user_id },
      });
      if (error) throw error;
      return u;
    },
    {
      successMessage: "User rejected",
      onSuccess: () => queryClient.invalidateQueries(["adminRoles"]),
    }
  );

  const handleAddRole = async (userId: string) => {
    if (!newRole) return;
    await addRoleMutation.mutateAsync({ userId, role: newRole });
    setAddingRole(null);
    setNewRole("");
  };

  const handleRemoveRole = async (userId: string, role: string) => {
    await removeRoleMutation.mutateAsync({ userId, role });
  };

  const handleApprove = async (u: UserWithRoles) => {
    await approveMutation.mutateAsync(u);
  };

  const handleReject = async (u: UserWithRoles) => {
    await rejectMutation.mutateAsync(u);
  };

  if (roleLoading) return <div className="flex items-center justify-center min-h-[50vh]"><Skeleton className="h-8 w-8" /></div>;
  if (!isAdmin) return <Navigate to="/" replace />;

  const approvedUsers = users.filter((u) => u.is_approved);
  const pendingUsers = users.filter((u) => !u.is_approved);

  return (
    <div className="space-y-6">
      <PageHeader title="Role Management" description="Assign roles and manage user approvals"
        breadcrumbs={[{ label: "Admin" }, { label: "Roles" }]} />

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">
            Active Users
            <Badge variant="secondary" className="ml-2">{approvedUsers.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="pending">
            Pending Approval
            {pendingUsers.length > 0 && (
              <Badge variant="destructive" className="ml-2">{pendingUsers.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
          ) : approvedUsers.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No active users found.</p>
          ) : (
            <div className="space-y-3">
              {approvedUsers.map((u) => (
                <Card key={u.id}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <p className="font-medium">{u.full_name}</p>
                        <p className="text-sm text-muted-foreground">{u.email}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {u.roles.map((role) => (
                          <div key={role} className="flex items-center gap-1">
                            <StatusBadge label={role} color={roleColor[role]} />
                            <Button variant="ghost" size="icon" className="h-6 w-6"
                              onClick={() => handleRemoveRole(u.user_id, role)}>
                              <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                            </Button>
                          </div>
                        ))}
                        {addingRole === u.user_id ? (
                          <div className="flex items-center gap-2">
                            <Select value={newRole} onValueChange={setNewRole}>
                              <SelectTrigger className="w-32 h-8"><SelectValue placeholder="Role" /></SelectTrigger>
                              <SelectContent>
                                {ROLES.filter(r => !u.roles.includes(r)).map(r => (
                                  <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button size="sm" onClick={() => handleAddRole(u.user_id)}>Add</Button>
                            <Button size="sm" variant="outline" onClick={() => { setAddingRole(null); setNewRole(""); }}>Cancel</Button>
                          </div>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => setAddingRole(u.user_id)}>
                            <UserPlus className="mr-1 h-3 w-3" /> Assign Role
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="pending" className="mt-4">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
          ) : pendingUsers.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No pending approvals.</p>
          ) : (
            <div className="space-y-3">
              {pendingUsers.map((u) => (
                <Card key={u.id}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <p className="font-medium">{u.full_name || "No name provided"}</p>
                        <p className="text-sm text-muted-foreground">{u.email}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Registered: {new Date(u.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => handleApprove(u)} className="gap-1">
                          <CheckCircle className="h-4 w-4" /> Approve
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleReject(u)} className="gap-1">
                          <XCircle className="h-4 w-4" /> Reject
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
