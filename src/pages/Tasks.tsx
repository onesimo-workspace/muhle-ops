import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Column } from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/useQuery";
import { queryKeys } from "@/lib/query-client-config";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type TaskRow = {
  id: string;
  title: string;
  project_name: string | null;
  status_name: string | null;
  status_color: string | null;
  priority_name: string | null;
  priority_color: string | null;
  assigned_name: string | null;
  equipment_name: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  actual_hours: number | null;
  status_id: string | null;
};

type LookupItem = { id: string; name: string };
type ProfileItem = { id: string; full_name: string };

const PAGE_SIZE = 10;

export default function Tasks() {
  const { toast } = useToast();
  const { isSupervisor } = useRole();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    project_id: "",
    status_id: "",
    priority_id: "",
    assigned_to: "",
    equipment_id: "",
    due_date: "",
    estimated_hours: "",
  });

  // React Query for tasks
  const { data = { rows: [], count: 0 }, isLoading: tasksLoading, error: tasksError } = useQuery({
    queryKey: queryKeys.tasks.list({
      search: debouncedSearch,
      page,
    }),
    queryFn: async () => {
      let query = supabase
        .from("tasks")
        .select(
          `id, title, due_date, estimated_hours, actual_hours, status_id,
          projects(name), task_status(name, color), task_priority(name, color),
          profiles(full_name), equipment(name)`,
          { count: "exact" }
        )
        .eq("is_archived", false);

      if (debouncedSearch) {
        query = query.ilike("title", `%${debouncedSearch}%`);
      }

      const from = (page - 1) * PAGE_SIZE;
      const { data: rows, count, error } = await query
        .range(from, from + PAGE_SIZE - 1)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return {
        rows: (rows ?? []).map((r: Record<string, unknown>) => {
          const project = r.projects as Record<string, unknown> | null;
          const status = r.task_status as Record<string, unknown> | null;
          const priority = r.task_priority as Record<string, unknown> | null;
          const profile = r.profiles as Record<string, unknown> | null;
          const equip = r.equipment as Record<string, unknown> | null;

          return {
            id: r.id as string,
            title: r.title as string,
            project_name: project?.name as string | null,
            status_name: status?.name as string | null,
            status_color: status?.color as string | null,
            priority_name: priority?.name as string | null,
            priority_color: priority?.color as string | null,
            assigned_name: profile?.full_name as string | null,
            equipment_name: equip?.name as string | null,
            due_date: r.due_date as string | null,
            estimated_hours: r.estimated_hours as number | null,
            actual_hours: r.actual_hours as number | null,
            status_id: r.status_id as string | null,
          };
        }),
        count: count ?? 0,
      };
    },
    staleTime: 1000 * 60 * 5,
  });

  // React Query for lookups - cached for 24 hours
  const { data: projectLookup = [] } = useQuery({
    queryKey: [...queryKeys.lookups.all, "projects"],
    queryFn: async () => {
      const { data } = await supabase
        .from("projects")
        .select("id, name")
        .eq("is_archived", false)
        .order("name");
      return (data ?? []) as LookupItem[];
    },
    staleTime: 1000 * 60 * 60 * 24,
  });

  const { data: statusLookup = [] } = useQuery({
    queryKey: [...queryKeys.lookups.all, "task-status"],
    queryFn: async () => {
      const { data } = await supabase
        .from("task_status")
        .select("id, name")
        .order("sort_order");
      return (data ?? []) as LookupItem[];
    },
    staleTime: 1000 * 60 * 60 * 24,
  });

  const { data: priorityLookup = [] } = useQuery({
    queryKey: [...queryKeys.lookups.all, "task-priority"],
    queryFn: async () => {
      const { data } = await supabase
        .from("task_priority")
        .select("id, name")
        .order("sort_order");
      return (data ?? []) as LookupItem[];
    },
    staleTime: 1000 * 60 * 60 * 24,
  });

  const { data: profileLookup = [] } = useQuery({
    queryKey: [...queryKeys.lookups.all, "profiles"],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("is_active", true)
        .order("full_name");
      return (data ?? []) as ProfileItem[];
    },
    staleTime: 1000 * 60 * 60 * 24,
  });

  const { data: equipmentLookup = [] } = useQuery({
    queryKey: [...queryKeys.lookups.all, "equipment"],
    queryFn: async () => {
      const { data } = await supabase
        .from("equipment")
        .select("id, name")
        .eq("is_archived", false)
        .in("status", ["available"])
        .order("name");
      return (data ?? []) as LookupItem[];
    },
    staleTime: 1000 * 60 * 60 * 24,
  });

  // Mutations
  const createTaskMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("tasks").insert({
        title: form.title,
        description: form.description || null,
        project_id: form.project_id,
        status_id: form.status_id || null,
        priority_id: form.priority_id || null,
        assigned_to: form.assigned_to || null,
        equipment_id: form.equipment_id || null,
        due_date: form.due_date || null,
        estimated_hours: form.estimated_hours ? parseFloat(form.estimated_hours) : null,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Task created", description: "New task has been added successfully." });
      // Invalidate tasks query to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.lists() });
      setDialogOpen(false);
      setForm({
        title: "",
        description: "",
        project_id: "",
        status_id: "",
        priority_id: "",
        assigned_to: "",
        equipment_id: "",
        due_date: "",
        estimated_hours: "",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create task",
        variant: "destructive",
      });
    },
  });

  const statusChangeMutation = useMutation({
    mutationFn: async (params: { taskId: string; newStatusId: string }) => {
      const { error } = await supabase
        .from("tasks")
        .update({ status_id: params.newStatusId })
        .eq("id", params.taskId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Status updated" });
      // Invalidate tasks query
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.lists() });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update task status",
        variant: "destructive",
      });
    },
  });

  // Show error toast on query failure
  if (tasksError) {
    toast({
      title: "Error",
      description: "Failed to load tasks. Please try again.",
      variant: "destructive",
    });
  }
  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    await createTaskMutation.mutateAsync();
  };

  const handleStatusChange = async (taskId: string, newStatusId: string) => {
    await statusChangeMutation.mutateAsync({ taskId, newStatusId });
  };

  const columns: Column<TaskRow>[] = [
    { key: "title", label: "Task", sortable: true },
    { key: "project_name", label: "Project" },
    {
      key: "status_name",
      label: "Status",
      render: (row) => (
        <Select value={row.status_id ?? ""} onValueChange={(v) => handleStatusChange(row.id, v)}>
          <SelectTrigger className="h-7 w-[120px] text-xs">
            <SelectValue>
              {row.status_name ? (
                <StatusBadge label={row.status_name} color={row.status_color ?? undefined} />
              ) : (
                "—"
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {statusLookup.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
    {
      key: "priority_name",
      label: "Priority",
      render: (row) =>
        row.priority_name ? (
          <StatusBadge label={row.priority_name} color={row.priority_color ?? undefined} />
        ) : (
          "—"
        ),
    },
    { key: "assigned_name", label: "Assigned To" },
    { key: "equipment_name", label: "Equipment", render: (row) => row.equipment_name ?? "—" },
    { key: "due_date", label: "Due Date" },
    {
      key: "estimated_hours",
      label: "Hours",
      render: (row) => `${row.actual_hours ?? 0}/${row.estimated_hours ?? 0}`,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Tasks"
        description="Track and manage tasks across projects"
        breadcrumbs={[{ label: "Tasks" }]}
        actions={
          isSupervisor ? (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  New Task
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Create Task</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleAddTask} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Title *</Label>
                    <Input
                      value={form.title}
                      onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Project *</Label>
                      <Select
                        value={form.project_id}
                        onValueChange={(v) => setForm((p) => ({ ...p, project_id: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select project" />
                        </SelectTrigger>
                        <SelectContent>
                          {projectLookup.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Status</Label>
                      <Select
                        value={form.status_id}
                        onValueChange={(v) => setForm((p) => ({ ...p, status_id: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          {statusLookup.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Priority</Label>
                      <Select
                        value={form.priority_id}
                        onValueChange={(v) => setForm((p) => ({ ...p, priority_id: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select priority" />
                        </SelectTrigger>
                        <SelectContent>
                          {priorityLookup.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Assigned To</Label>
                      <Select
                        value={form.assigned_to}
                        onValueChange={(v) => setForm((p) => ({ ...p, assigned_to: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select person" />
                        </SelectTrigger>
                        <SelectContent>
                          {profileLookup.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.full_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Equipment</Label>
                      <Select
                        value={form.equipment_id}
                        onValueChange={(v) => setForm((p) => ({ ...p, equipment_id: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Assign equipment" />
                        </SelectTrigger>
                        <SelectContent>
                          {equipmentLookup.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Due Date</Label>
                      <Input
                        type="date"
                        value={form.due_date}
                        onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Estimated Hours</Label>
                      <Input
                        type="number"
                        step="0.5"
                        value={form.estimated_hours}
                        onChange={(e) => setForm((p) => ({ ...p, estimated_hours: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea
                      value={form.description}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                      rows={2}
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={createTaskMutation.isPending}>
                    {createTaskMutation.isPending ? "Saving..." : "Create Task"}
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    Assigning equipment will auto-create allocations when task status changes
                  </p>
                </form>
              </DialogContent>
            </Dialog>
          ) : undefined
        }
      />
      <DataTable
        columns={columns}
        data={data.rows}
        totalCount={data.count}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search tasks..."
        isLoading={tasksLoading}
      />
    </div>
  );
}
